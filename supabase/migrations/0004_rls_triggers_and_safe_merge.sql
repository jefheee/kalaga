-- ============================================================================
-- Migration 0004: RLS (InitPlan), Onboarding Trigger, Safe Merge & 100% Views
-- Kalaga — GTA VI Living Encyclopedia & 100% Tracker
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. Enable RLS on ALL tables (catalog + tracker)
-- ============================================================================
ALTER TABLE catalog.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.ui_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.map_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.entity_external_refs ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.snapshot_releases ENABLE ROW LEVEL SECURITY;

ALTER TABLE tracker.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracker.playthroughs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracker.protagonist_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracker.save_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracker.user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracker.stat_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracker.sync_audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. Catalog Policies (Public Read-Only; Writes restricted to service_role)
-- ============================================================================
DROP POLICY IF EXISTS "catalog_regions_select" ON catalog.regions;
CREATE POLICY "catalog_regions_select" ON catalog.regions
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "catalog_ui_sections_select" ON catalog.ui_sections;
CREATE POLICY "catalog_ui_sections_select" ON catalog.ui_sections
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "catalog_categories_select" ON catalog.categories;
CREATE POLICY "catalog_categories_select" ON catalog.categories
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "catalog_entities_select" ON catalog.entities;
CREATE POLICY "catalog_entities_select" ON catalog.entities
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS "catalog_map_pins_select" ON catalog.map_pins;
CREATE POLICY "catalog_map_pins_select" ON catalog.map_pins
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS "catalog_external_refs_select" ON catalog.entity_external_refs;
CREATE POLICY "catalog_external_refs_select" ON catalog.entity_external_refs
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "catalog_sync_runs_select" ON catalog.sync_runs;
CREATE POLICY "catalog_sync_runs_select" ON catalog.sync_runs
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "catalog_snapshot_releases_select" ON catalog.snapshot_releases;
CREATE POLICY "catalog_snapshot_releases_select" ON catalog.snapshot_releases
  FOR SELECT TO anon, authenticated USING (true);

-- ============================================================================
-- 3. Tracker Policies (Strict Multi-User Isolation with InitPlan (SELECT auth.uid()))
-- ============================================================================

-- tracker.user_profiles
DROP POLICY IF EXISTS "user_profiles_select_own" ON tracker.user_profiles;
CREATE POLICY "user_profiles_select_own" ON tracker.user_profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_profiles_insert_own" ON tracker.user_profiles;
CREATE POLICY "user_profiles_insert_own" ON tracker.user_profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_profiles_update_own" ON tracker.user_profiles;
CREATE POLICY "user_profiles_update_own" ON tracker.user_profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_profiles_delete_own" ON tracker.user_profiles;
CREATE POLICY "user_profiles_delete_own" ON tracker.user_profiles
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- tracker.playthroughs
DROP POLICY IF EXISTS "playthroughs_select_own" ON tracker.playthroughs;
CREATE POLICY "playthroughs_select_own" ON tracker.playthroughs
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "playthroughs_insert_own" ON tracker.playthroughs;
CREATE POLICY "playthroughs_insert_own" ON tracker.playthroughs
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "playthroughs_update_own" ON tracker.playthroughs;
CREATE POLICY "playthroughs_update_own" ON tracker.playthroughs
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "playthroughs_delete_own" ON tracker.playthroughs;
CREATE POLICY "playthroughs_delete_own" ON tracker.playthroughs
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- tracker.protagonist_states (InitPlan + playthrough ownership verification)
DROP POLICY IF EXISTS "protagonist_states_select_own" ON tracker.protagonist_states;
CREATE POLICY "protagonist_states_select_own" ON tracker.protagonist_states
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "protagonist_states_insert_own" ON tracker.protagonist_states;
CREATE POLICY "protagonist_states_insert_own" ON tracker.protagonist_states
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "protagonist_states_update_own" ON tracker.protagonist_states;
CREATE POLICY "protagonist_states_update_own" ON tracker.protagonist_states
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "protagonist_states_delete_own" ON tracker.protagonist_states;
CREATE POLICY "protagonist_states_delete_own" ON tracker.protagonist_states
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- tracker.save_slots
DROP POLICY IF EXISTS "save_slots_select_own" ON tracker.save_slots;
CREATE POLICY "save_slots_select_own" ON tracker.save_slots
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "save_slots_insert_own" ON tracker.save_slots;
CREATE POLICY "save_slots_insert_own" ON tracker.save_slots
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "save_slots_update_own" ON tracker.save_slots;
CREATE POLICY "save_slots_update_own" ON tracker.save_slots
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "save_slots_delete_own" ON tracker.save_slots;
CREATE POLICY "save_slots_delete_own" ON tracker.save_slots
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- tracker.user_progress
DROP POLICY IF EXISTS "user_progress_select_own" ON tracker.user_progress;
CREATE POLICY "user_progress_select_own" ON tracker.user_progress
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "user_progress_insert_own" ON tracker.user_progress;
CREATE POLICY "user_progress_insert_own" ON tracker.user_progress
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "user_progress_update_own" ON tracker.user_progress;
CREATE POLICY "user_progress_update_own" ON tracker.user_progress
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "user_progress_delete_own" ON tracker.user_progress;
CREATE POLICY "user_progress_delete_own" ON tracker.user_progress
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- tracker.stat_snapshots
DROP POLICY IF EXISTS "stat_snapshots_select_own" ON tracker.stat_snapshots;
CREATE POLICY "stat_snapshots_select_own" ON tracker.stat_snapshots
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "stat_snapshots_insert_own" ON tracker.stat_snapshots;
CREATE POLICY "stat_snapshots_insert_own" ON tracker.stat_snapshots
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "stat_snapshots_update_own" ON tracker.stat_snapshots;
CREATE POLICY "stat_snapshots_update_own" ON tracker.stat_snapshots
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "stat_snapshots_delete_own" ON tracker.stat_snapshots;
CREATE POLICY "stat_snapshots_delete_own" ON tracker.stat_snapshots
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- tracker.sync_audit_logs
DROP POLICY IF EXISTS "sync_audit_logs_select_own" ON tracker.sync_audit_logs;
CREATE POLICY "sync_audit_logs_select_own" ON tracker.sync_audit_logs
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "sync_audit_logs_insert_own" ON tracker.sync_audit_logs;
CREATE POLICY "sync_audit_logs_insert_own" ON tracker.sync_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "sync_audit_logs_update_own" ON tracker.sync_audit_logs;
CREATE POLICY "sync_audit_logs_update_own" ON tracker.sync_audit_logs
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM tracker.playthroughs p
      WHERE p.id = playthrough_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "sync_audit_logs_delete_own" ON tracker.sync_audit_logs;
CREATE POLICY "sync_audit_logs_delete_own" ON tracker.sync_audit_logs
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- 4. Automatic Onboarding Trigger on auth.users
-- ============================================================================
CREATE OR REPLACE FUNCTION tracker.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_playthrough_id UUID;
  v_display_name TEXT;
BEGIN
  v_display_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(btrim(split_part(COALESCE(NEW.email, ''), '@', 1)), ''),
    'Jogador de Leonida'
  );

  INSERT INTO tracker.user_profiles (user_id, display_name)
  VALUES (NEW.id, v_display_name)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO tracker.playthroughs (user_id, name, is_active)
  VALUES (NEW.id, 'Campanha Principal', true)
  RETURNING id INTO v_playthrough_id;

  INSERT INTO tracker.protagonist_states (
    playthrough_id, character_slug, user_id, height_cm, weight_kg
  )
  VALUES
    (v_playthrough_id, 'jason', NEW.id, 185, 86.00),
    (v_playthrough_id, 'lucia', NEW.id, 168, 60.00)
  ON CONFLICT (playthrough_id, character_slug) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION tracker.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION tracker.handle_new_user();

-- ============================================================================
-- 5. Transactional Anti-Breakage Entity Merge (service_role only)
-- ============================================================================
CREATE OR REPLACE FUNCTION catalog.merge_entities(
  p_source_id UUID,
  p_target_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_source_exists BOOLEAN;
  v_target_exists BOOLEAN;
  v_migrated_progress INTEGER := 0;
  v_deleted_dupes INTEGER := 0;
  v_repointed_refs INTEGER := 0;
  v_repointed_pins INTEGER := 0;
BEGIN
  IF p_source_id IS NULL OR p_target_id IS NULL OR p_source_id = p_target_id THEN
    RAISE EXCEPTION 'p_source_id and p_target_id must be distinct non-null UUIDs';
  END IF;

  SELECT EXISTS (SELECT 1 FROM catalog.entities WHERE id = p_source_id) INTO v_source_exists;
  SELECT EXISTS (SELECT 1 FROM catalog.entities WHERE id = p_target_id AND is_active = true) INTO v_target_exists;

  IF NOT v_source_exists THEN
    RAISE EXCEPTION 'Source entity % not found', p_source_id;
  END IF;
  IF NOT v_target_exists THEN
    RAISE EXCEPTION 'Target entity % not found or inactive', p_target_id;
  END IF;

  -- Migrate user_progress without losing any player progress
  INSERT INTO tracker.user_progress (
    playthrough_id, entity_id, user_id, status, numeric_value,
    protagonist_attributed, sync_source, updated_at
  )
  SELECT
    up.playthrough_id, p_target_id, up.user_id, up.status, up.numeric_value,
    up.protagonist_attributed, up.sync_source, up.updated_at
  FROM tracker.user_progress up
  WHERE up.entity_id = p_source_id
  ON CONFLICT (playthrough_id, entity_id) DO NOTHING;

  GET DIAGNOSTICS v_migrated_progress = ROW_COUNT;

  DELETE FROM tracker.user_progress WHERE entity_id = p_source_id;
  GET DIAGNOSTICS v_deleted_dupes = ROW_COUNT;

  -- Repoint crosswalk refs & map pins
  UPDATE catalog.entity_external_refs
  SET entity_id = p_target_id
  WHERE entity_id = p_source_id;
  GET DIAGNOSTICS v_repointed_refs = ROW_COUNT;

  UPDATE catalog.map_pins
  SET entity_id = p_target_id
  WHERE entity_id = p_source_id;
  GET DIAGNOSTICS v_repointed_pins = ROW_COUNT;

  -- Repoint child sets if any
  UPDATE catalog.entities
  SET parent_set_id = p_target_id
  WHERE parent_set_id = p_source_id;

  -- Soft-deprecate source entity (never delete)
  UPDATE catalog.entities
  SET is_active = false,
      merged_into_id = p_target_id
  WHERE id = p_source_id;

  RETURN jsonb_build_object(
    'source_id', p_source_id,
    'target_id', p_target_id,
    'migrated_progress', v_migrated_progress,
    'removed_source_progress_rows', v_deleted_dupes,
    'repointed_external_refs', v_repointed_refs,
    'repointed_pins', v_repointed_pins
  );
END;
$$;

REVOKE ALL ON FUNCTION catalog.merge_entities(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION catalog.merge_entities(UUID, UUID) TO service_role;

-- ============================================================================
-- 6. Frontend-Ready Views (Strictly WITH (security_invoker = true))
-- ============================================================================
CREATE OR REPLACE VIEW catalog.v_active_entities
WITH (security_invoker = true) AS
SELECT
  e.id,
  e.canonical_key,
  e.rage_hash_32,
  e.rage_hash_64,
  e.category_id,
  c.slug AS category_slug,
  e.region_id,
  r.slug AS region_slug,
  e.parent_set_id,
  e.name_en,
  e.name_pt_br,
  e.summary_pt_br,
  e.guide_notes_pt_br,
  e.min_chapter,
  e.expires_chapter,
  e.is_missable,
  e.protagonist_req,
  e.confidence,
  e.attributes,
  e.media_refs
FROM catalog.entities e
JOIN catalog.categories c ON c.id = e.category_id
LEFT JOIN catalog.regions r ON r.id = e.region_id
WHERE e.is_active = true;

CREATE OR REPLACE VIEW catalog.v_active_map_pins
WITH (security_invoker = true) AS
SELECT
  p.id AS pin_id,
  p.entity_id,
  e.canonical_key,
  e.category_id,
  c.slug AS category_slug,
  c.icon_key,
  c.color_hex,
  c.counts_for_100,
  e.name_pt_br,
  e.name_en,
  e.min_chapter,
  e.expires_chapter,
  e.is_missable,
  e.protagonist_req,
  p.x_meters,
  p.y_meters,
  p.z_meters,
  p.real_lat,
  p.real_lng,
  p.pin_note_pt_br,
  p.is_primary
FROM catalog.map_pins p
JOIN catalog.entities e ON e.id = p.entity_id
JOIN catalog.categories c ON c.id = e.category_id
WHERE p.is_active = true
  AND e.is_active = true;

GRANT SELECT ON catalog.v_active_entities, catalog.v_active_map_pins TO anon, authenticated, service_role;

CREATE OR REPLACE VIEW tracker.v_completion_100_summary
WITH (security_invoker = true) AS
SELECT
  pt.id AS playthrough_id,
  pt.user_id,
  c.id AS category_id,
  c.slug AS category_slug,
  c.group_slug,
  c.name_pt_br,
  c.name_en,
  c.icon_key,
  COALESCE(c.required_for_100, c.total_in_game) AS required_for_100,
  c.total_in_game,
  c.is_all_or_nothing,
  GREATEST(c.total_in_game - COALESCE(c.required_for_100, c.total_in_game), 0) AS slack_available,
  COUNT(up.entity_id) FILTER (WHERE up.status = 'completed')::INTEGER AS completed_count,
  LEAST(
    ROUND(
      (
        COUNT(up.entity_id) FILTER (WHERE up.status = 'completed')::NUMERIC
        / NULLIF(COALESCE(c.required_for_100, c.total_in_game), 0)
      ) * 100.0,
      2
    ),
    100.00
  ) AS progress_pct,
  (
    COUNT(up.entity_id) FILTER (WHERE up.status = 'completed')
    >= COALESCE(c.required_for_100, c.total_in_game)
    AND COALESCE(c.required_for_100, c.total_in_game) > 0
  ) AS is_requirement_met
FROM tracker.playthroughs pt
CROSS JOIN catalog.categories c
LEFT JOIN catalog.entities e
  ON e.category_id = c.id
  AND e.is_active = true
LEFT JOIN tracker.user_progress up
  ON up.playthrough_id = pt.id
  AND up.entity_id = e.id
WHERE c.counts_for_100 = true
GROUP BY
  pt.id, pt.user_id, c.id, c.slug, c.group_slug,
  c.name_pt_br, c.name_en, c.icon_key,
  c.required_for_100, c.total_in_game, c.is_all_or_nothing;

GRANT SELECT ON tracker.v_completion_100_summary TO authenticated, service_role;

COMMIT;
