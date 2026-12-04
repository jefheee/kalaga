-- ============================================================================
-- Migration 0002: Catalog Schema (Immutable UUIDs, Anti-Breakage Crosswalk, Sync)
-- Kalaga — GTA VI Living Encyclopedia & 100% Tracker
-- ============================================================================

BEGIN;

-- 1. Regions, Counties, and Districts of Leonida
CREATE TABLE IF NOT EXISTS catalog.regions (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  slug TEXT NOT NULL,
  region_type TEXT NOT NULL CHECK (region_type IN ('county', 'region', 'district')),
  parent_id UUID REFERENCES catalog.regions(id) ON DELETE RESTRICT,
  name_en TEXT NOT NULL CHECK (length(btrim(name_en)) > 0),
  name_pt_br TEXT NOT NULL CHECK (length(btrim(name_pt_br)) > 0),
  bounds_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(bounds_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_regions_slug UNIQUE (slug),
  CONSTRAINT ck_regions_slug_nonempty CHECK (length(btrim(slug)) > 0)
);

COMMENT ON TABLE catalog.regions IS 'Counties, macro-regions, and districts of Leonida with metric bounds.';

-- 2. Official Game UI Sections (mirrors game_ui_structure.json & PS5 tabs)
CREATE TABLE IF NOT EXISTS catalog.ui_sections (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  slug TEXT NOT NULL,
  parent_slug TEXT,
  hub_tab TEXT NOT NULL CHECK (hub_tab IN ('jason_lucia', 'mapa', 'registro', 'progresso')),
  display_order SMALLINT NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  name_pt_br TEXT NOT NULL CHECK (length(btrim(name_pt_br)) > 0),
  name_en TEXT NOT NULL CHECK (length(btrim(name_en)) > 0),
  card_index SMALLINT CHECK (card_index IS NULL OR card_index BETWEEN 1 AND 12),
  icon_key TEXT NOT NULL CHECK (length(btrim(icon_key)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_ui_sections_slug UNIQUE (slug),
  CONSTRAINT ck_ui_sections_slug_nonempty CHECK (length(btrim(slug)) > 0)
);

COMMENT ON TABLE catalog.ui_sections IS 'Official GTA VI pause-menu hierarchy and the 12 Progress cards.';

-- 3. Encyclopedia & 100% Completion Categories
CREATE TABLE IF NOT EXISTS catalog.categories (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  slug TEXT NOT NULL,
  group_slug TEXT NOT NULL CHECK (group_slug IN ('story_tasks', 'exploration_activities', 'discovery', 'encyclopedia_only')),
  ui_section_id UUID REFERENCES catalog.ui_sections(id) ON DELETE RESTRICT,
  name_en TEXT NOT NULL CHECK (length(btrim(name_en)) > 0),
  name_pt_br TEXT NOT NULL CHECK (length(btrim(name_pt_br)) > 0),
  counts_for_100 BOOLEAN NOT NULL DEFAULT false,
  required_for_100 INTEGER CHECK (required_for_100 IS NULL OR required_for_100 >= 0),
  total_in_game INTEGER NOT NULL DEFAULT 0 CHECK (total_in_game >= 0),
  is_all_or_nothing BOOLEAN NOT NULL DEFAULT false,
  icon_key TEXT NOT NULL CHECK (length(btrim(icon_key)) > 0),
  color_hex TEXT NOT NULL DEFAULT '#000000' CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  default_map_visible BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_categories_slug UNIQUE (slug),
  CONSTRAINT ck_categories_slug_nonempty CHECK (length(btrim(slug)) > 0),
  CONSTRAINT ck_categories_100_bounds CHECK (
    required_for_100 IS NULL OR required_for_100 <= total_in_game OR total_in_game = 0
  )
);

COMMENT ON TABLE catalog.categories IS 'Tracked 100% buckets (35 requirements) and non-100% encyclopedia/map layers.';
COMMENT ON COLUMN catalog.categories.is_all_or_nothing IS 'True when 100% requires every single item with zero slack (e.g. 39 gangs, 42 drones).';

-- 4. Encyclopedia Entities (Immutable UUIDs, Soft-Deprecation, Precedence & Field Locks)
CREATE TABLE IF NOT EXISTS catalog.entities (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  canonical_key TEXT NOT NULL,
  rage_hash_32 BIGINT,
  rage_hash_64 TEXT,
  category_id UUID NOT NULL REFERENCES catalog.categories(id) ON DELETE RESTRICT,
  region_id UUID REFERENCES catalog.regions(id) ON DELETE SET NULL,
  parent_set_id UUID REFERENCES catalog.entities(id) ON DELETE RESTRICT,
  name_en TEXT NOT NULL CHECK (length(btrim(name_en)) > 0),
  name_pt_br TEXT NOT NULL CHECK (length(btrim(name_pt_br)) > 0),
  summary_pt_br TEXT NOT NULL DEFAULT '',
  guide_notes_pt_br TEXT NOT NULL DEFAULT '',
  min_chapter SMALLINT NOT NULL DEFAULT 1 CHECK (min_chapter BETWEEN 1 AND 6),
  expires_chapter SMALLINT CHECK (expires_chapter IS NULL OR expires_chapter BETWEEN 1 AND 6),
  is_missable BOOLEAN NOT NULL DEFAULT false,
  protagonist_req TEXT NOT NULL DEFAULT 'any' CHECK (protagonist_req IN ('any', 'jason', 'lucia', 'both')),
  confidence TEXT NOT NULL DEFAULT 'corroborated' CHECK (confidence IN ('editorial', 'official_dump', 'corroborated', 'community')),
  field_locks JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(field_locks) = 'object'),
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  media_refs JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(media_refs) = 'object'),
  is_active BOOLEAN NOT NULL DEFAULT true,
  merged_into_id UUID REFERENCES catalog.entities(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_entities_canonical_key UNIQUE (canonical_key),
  CONSTRAINT ck_entities_canonical_key_nonempty CHECK (length(btrim(canonical_key)) > 0),
  CONSTRAINT ck_entities_chapter_order CHECK (expires_chapter IS NULL OR expires_chapter >= min_chapter),
  CONSTRAINT ck_entities_no_self_merge CHECK (merged_into_id IS NULL OR merged_into_id <> id),
  CONSTRAINT ck_entities_no_self_parent CHECK (parent_set_id IS NULL OR parent_set_id <> id)
);

COMMENT ON TABLE catalog.entities IS 'Canonical GTA VI items, missions, vehicles, weapons, fauna, gangs, and collectibles.';
COMMENT ON COLUMN catalog.entities.min_chapter IS 'Spoiler curtain gate (1-5 story chapters, 6 = post-game).';
COMMENT ON COLUMN catalog.entities.field_locks IS 'JSON map of locked field names protected from automated community-sync overwrites.';

-- 5. Map Pins in Leonida Metric Grid (32768 x 32768 m centered at 0,0)
CREATE TABLE IF NOT EXISTS catalog.map_pins (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  entity_id UUID NOT NULL REFERENCES catalog.entities(id) ON DELETE RESTRICT,
  x_meters DOUBLE PRECISION NOT NULL CHECK (x_meters BETWEEN -16384 AND 16384),
  y_meters DOUBLE PRECISION NOT NULL CHECK (y_meters BETWEEN -16384 AND 16384),
  z_meters DOUBLE PRECISION,
  real_lat DOUBLE PRECISION CHECK (real_lat IS NULL OR real_lat BETWEEN -90 AND 90),
  real_lng DOUBLE PRECISION CHECK (real_lng IS NULL OR real_lng BETWEEN -180 AND 180),
  pin_note_pt_br TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

COMMENT ON TABLE catalog.map_pins IS 'Spatial markers on the 32768x32768m Leonida plane; never cascade-deleted.';

-- 6. Anti-Breakage Crosswalk Table (External Source Keys -> Immutable Entity UUID)
CREATE TABLE IF NOT EXISTS catalog.entity_external_refs (
  source_name TEXT NOT NULL CHECK (source_name IN ('dump_rage9', 'gtadb', 'gtavimap', 'gta6help', 'open_gta6_map', 'editorial')),
  external_key TEXT NOT NULL CHECK (length(btrim(external_key)) > 0),
  entity_id UUID NOT NULL REFERENCES catalog.entities(id) ON DELETE RESTRICT,
  license_tag TEXT NOT NULL CHECK (length(btrim(license_tag)) > 0),
  source_sha TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (source_name, external_key)
);

COMMENT ON TABLE catalog.entity_external_refs IS 'Crosswalk isolating upstream community/dump IDs from user progress UUIDs.';

-- 7. Incremental Community Sync Audit & Zero-Cost Change Detection
CREATE TABLE IF NOT EXISTS catalog.sync_runs (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  source_name TEXT NOT NULL CHECK (length(btrim(source_name)) > 0),
  commit_sha TEXT,
  etag TEXT,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'no_change', 'succeeded', 'failed')),
  inserted_count INTEGER NOT NULL DEFAULT 0 CHECK (inserted_count >= 0),
  updated_count INTEGER NOT NULL DEFAULT 0 CHECK (updated_count >= 0),
  deprecated_count INTEGER NOT NULL DEFAULT 0 CHECK (deprecated_count >= 0),
  error_log TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  finished_at TIMESTAMPTZ
);

-- 8. Offline Snapshot Releases (Published to Supabase Storage for Dexie/PWA)
CREATE TABLE IF NOT EXISTS catalog.snapshot_releases (
  id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  version_tag TEXT NOT NULL CHECK (length(btrim(version_tag)) > 0),
  artifact_name TEXT NOT NULL CHECK (artifact_name IN ('core-catalog.json', 'map-pins.json', 'pt-br-strings.json')),
  storage_path TEXT NOT NULL CHECK (length(btrim(storage_path)) > 0),
  sha256 TEXT NOT NULL CHECK (sha256 ~ '^[0-9a-fA-F]{64}$'),
  entity_count INTEGER NOT NULL DEFAULT 0 CHECK (entity_count >= 0),
  pin_count INTEGER NOT NULL DEFAULT 0 CHECK (pin_count >= 0),
  published_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_snapshot_releases_version_artifact UNIQUE (version_tag, artifact_name)
);

-- Performance Indexes (FKs + Hot-Path Filters + Trigram + GIN)
CREATE INDEX IF NOT EXISTS ix_regions_parent_id ON catalog.regions (parent_id);
CREATE INDEX IF NOT EXISTS ix_categories_ui_section_id ON catalog.categories (ui_section_id);
CREATE INDEX IF NOT EXISTS ix_entities_category_chapter_active
  ON catalog.entities (category_id, min_chapter) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS ix_entities_region_id ON catalog.entities (region_id);
CREATE INDEX IF NOT EXISTS ix_entities_parent_set_id ON catalog.entities (parent_set_id) WHERE parent_set_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_entities_merged_into_id ON catalog.entities (merged_into_id) WHERE merged_into_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_entities_rage_hash_32
  ON catalog.entities (rage_hash_32) WHERE rage_hash_32 IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_entities_attributes_gin
  ON catalog.entities USING GIN (attributes jsonb_path_ops);
CREATE INDEX IF NOT EXISTS ix_entities_name_pt_br_trgm
  ON catalog.entities USING GIN (name_pt_br extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS ix_entities_name_en_trgm
  ON catalog.entities USING GIN (name_en extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS ix_map_pins_entity_id ON catalog.map_pins (entity_id);
CREATE INDEX IF NOT EXISTS ix_map_pins_xy_active
  ON catalog.map_pins (x_meters, y_meters) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS ix_external_refs_entity_id ON catalog.entity_external_refs (entity_id);
CREATE INDEX IF NOT EXISTS ix_sync_runs_source_started ON catalog.sync_runs (source_name, started_at DESC);

-- Triggers for updated_at
DROP TRIGGER IF EXISTS trg_regions_updated_at ON catalog.regions;
CREATE TRIGGER trg_regions_updated_at
  BEFORE UPDATE ON catalog.regions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_ui_sections_updated_at ON catalog.ui_sections;
CREATE TRIGGER trg_ui_sections_updated_at
  BEFORE UPDATE ON catalog.ui_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON catalog.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON catalog.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_entities_updated_at ON catalog.entities;
CREATE TRIGGER trg_entities_updated_at
  BEFORE UPDATE ON catalog.entities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_map_pins_updated_at ON catalog.map_pins;
CREATE TRIGGER trg_map_pins_updated_at
  BEFORE UPDATE ON catalog.map_pins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Grants: Read-only for anon/authenticated, full control for service_role
GRANT SELECT ON ALL TABLES IN SCHEMA catalog TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA catalog TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA catalog GRANT SELECT ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA catalog GRANT ALL ON TABLES TO service_role;

COMMIT;
