-- ============================================================================
-- Migration 0003: Tracker Schema (Multi-User Playthroughs, Biometrics, Saves)
-- Kalaga — GTA VI Living Encyclopedia & 100% Tracker
-- ============================================================================

BEGIN;

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS tracker.user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Jogador de Leonida' CHECK (length(btrim(display_name)) > 0),
  locale TEXT NOT NULL DEFAULT 'pt-BR' CHECK (length(btrim(locale)) > 0),
  platform TEXT NOT NULL DEFAULT 'ps5' CHECK (platform IN ('ps5', 'xbox')),
  psn_online_id TEXT,
  preferred_map_mode TEXT NOT NULL DEFAULT 'full' CHECK (preferred_map_mode IN ('full', 'progress')),
  hide_completed_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Playthroughs (Multiple isolated campaigns per user)
CREATE TABLE IF NOT EXISTS tracker.playthroughs (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Campanha Principal' CHECK (length(btrim(name)) > 0),
  spoiler_chapter_cap SMALLINT NOT NULL DEFAULT 1 CHECK (spoiler_chapter_cap BETWEEN 1 AND 6),
  relationship_tier SMALLINT NOT NULL DEFAULT 2 CHECK (relationship_tier BETWEEN 1 AND 4),
  family_savings_usd BIGINT NOT NULL DEFAULT 0 CHECK (family_savings_usd >= 0),
  abe_fee_paid BOOLEAN NOT NULL DEFAULT false,
  playtime_minutes INTEGER NOT NULL DEFAULT 0 CHECK (playtime_minutes >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

COMMENT ON TABLE tracker.playthroughs IS 'Campaign slots per user; controls spoiler_chapter_cap, relationship_tier (1..4), and shared family savings.';

-- 3. Protagonist States (Jason & Lucia Biometrics + Fitness App + Loadout)
CREATE TABLE IF NOT EXISTS tracker.protagonist_states (
  playthrough_id UUID NOT NULL REFERENCES tracker.playthroughs(id) ON DELETE CASCADE,
  character_slug TEXT NOT NULL CHECK (character_slug IN ('jason', 'lucia')),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  criminal_profile TEXT NOT NULL DEFAULT 'professional' CHECK (
    criminal_profile IN ('professional', 'hardened', 'brutal', 'violent', 'psycho', 'irredeemable')
  ),
  cash_on_hand_usd BIGINT NOT NULL DEFAULT 0 CHECK (cash_on_hand_usd >= 0),
  height_cm SMALLINT CHECK (height_cm IS NULL OR height_cm BETWEEN 100 AND 230),
  weight_kg NUMERIC(5,2) CHECK (weight_kg IS NULL OR weight_kg BETWEEN 30 AND 250),
  sleep_state TEXT NOT NULL DEFAULT 'Descansado',
  nutrition_state TEXT NOT NULL DEFAULT 'Equilibrada',
  calories_state TEXT NOT NULL DEFAULT 'Normal',
  physique_state TEXT NOT NULL DEFAULT 'Atlético',
  musculature_state TEXT NOT NULL DEFAULT 'Média',
  body_fat_state TEXT NOT NULL DEFAULT 'Média',
  strength_level SMALLINT NOT NULL DEFAULT 1 CHECK (strength_level BETWEEN 1 AND 5),
  cardio_level SMALLINT NOT NULL DEFAULT 1 CHECK (cardio_level BETWEEN 1 AND 4),
  focus_level SMALLINT NOT NULL DEFAULT 1 CHECK (focus_level BETWEEN 1 AND 4),
  heat_notes TEXT NOT NULL DEFAULT '',
  equipped_loadout JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(equipped_loadout) = 'object'),
  perm_boosts_done JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(perm_boosts_done) = 'array'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (playthrough_id, character_slug)
);

COMMENT ON COLUMN tracker.protagonist_states.strength_level IS '1..5 scale (Lucia can reach tier 5 in Chapter 4).';

-- 4. PS5 / Xbox 15 Manual Save Slots Tracker
CREATE TABLE IF NOT EXISTS tracker.save_slots (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  playthrough_id UUID NOT NULL REFERENCES tracker.playthroughs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slot_number SMALLINT NOT NULL CHECK (slot_number BETWEEN 1 AND 15),
  chapter_num SMALLINT NOT NULL DEFAULT 1 CHECK (chapter_num BETWEEN 1 AND 5),
  label TEXT NOT NULL DEFAULT 'Save Manual' CHECK (length(btrim(label)) > 0),
  is_critical_checkpoint BOOLEAN NOT NULL DEFAULT false,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_save_slots_playthrough_slot UNIQUE (playthrough_id, slot_number)
);

-- 5. User Progress Checklist (Entity-level, protected by ON DELETE RESTRICT on catalog.entities)
CREATE TABLE IF NOT EXISTS tracker.user_progress (
  playthrough_id UUID NOT NULL REFERENCES tracker.playthroughs(id) ON DELETE CASCADE,
  entity_id UUID NOT NULL REFERENCES catalog.entities(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('discovered', 'in_progress', 'completed', 'skipped')),
  numeric_value NUMERIC(12,2),
  protagonist_attributed TEXT CHECK (protagonist_attributed IS NULL OR protagonist_attributed IN ('jason', 'lucia', 'both')),
  sync_source TEXT NOT NULL DEFAULT 'manual' CHECK (sync_source IN ('manual', 'vlm_ocr', 'natural_input', 'psn_api', 'ps5_save')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (playthrough_id, entity_id)
);

-- 6. Stat Snapshots (OCR metrics read from Progress > Stats before item-by-item tracking)
CREATE TABLE IF NOT EXISTS tracker.stat_snapshots (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  playthrough_id UUID NOT NULL REFERENCES tracker.playthroughs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('general', 'jason', 'lucia')),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metrics_json) = 'object'),
  source TEXT NOT NULL DEFAULT 'vlm_ocr' CHECK (source IN ('manual', 'vlm_ocr', 'ps5_save')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 7. Sync Audit Logs (Supports undo/rollback of OCR, NLP, or save-import mutations)
CREATE TABLE IF NOT EXISTS tracker.sync_audit_logs (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  playthrough_id UUID NOT NULL REFERENCES tracker.playthroughs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sync_source TEXT NOT NULL CHECK (sync_source IN ('manual', 'vlm_ocr', 'natural_input', 'psn_api', 'ps5_save')),
  diff_payload JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(diff_payload) = 'object'),
  rolled_back_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Indexes on all Foreign Keys and hot query patterns
CREATE INDEX IF NOT EXISTS ix_playthroughs_user_active ON tracker.playthroughs (user_id, is_active);
CREATE INDEX IF NOT EXISTS ix_protagonist_states_user_id ON tracker.protagonist_states (user_id);
CREATE INDEX IF NOT EXISTS ix_save_slots_user_id ON tracker.save_slots (user_id);
CREATE INDEX IF NOT EXISTS ix_user_progress_user_entity ON tracker.user_progress (user_id, entity_id);
CREATE INDEX IF NOT EXISTS ix_user_progress_entity_id ON tracker.user_progress (entity_id);
CREATE INDEX IF NOT EXISTS ix_user_progress_playthrough_status ON tracker.user_progress (playthrough_id, status);
CREATE INDEX IF NOT EXISTS ix_stat_snapshots_playthrough_captured ON tracker.stat_snapshots (playthrough_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS ix_stat_snapshots_user_id ON tracker.stat_snapshots (user_id);
CREATE INDEX IF NOT EXISTS ix_sync_audit_logs_playthrough_created ON tracker.sync_audit_logs (playthrough_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_sync_audit_logs_user_id ON tracker.sync_audit_logs (user_id);

-- Triggers for updated_at
DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON tracker.user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON tracker.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_playthroughs_updated_at ON tracker.playthroughs;
CREATE TRIGGER trg_playthroughs_updated_at
  BEFORE UPDATE ON tracker.playthroughs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_protagonist_states_updated_at ON tracker.protagonist_states;
CREATE TRIGGER trg_protagonist_states_updated_at
  BEFORE UPDATE ON tracker.protagonist_states
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_save_slots_updated_at ON tracker.save_slots;
CREATE TRIGGER trg_save_slots_updated_at
  BEFORE UPDATE ON tracker.save_slots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_progress_updated_at ON tracker.user_progress;
CREATE TRIGGER trg_user_progress_updated_at
  BEFORE UPDATE ON tracker.user_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Grants: authenticated users only (RLS enforces row ownership); anon has zero access
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA tracker TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA tracker TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA tracker GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA tracker GRANT ALL ON TABLES TO service_role;

COMMIT;
