-- ============================================================================
-- Migration 0001: Extensions, Isolated Schemas, and Shared Trigger Helpers
-- Kalaga — GTA VI Living Encyclopedia & 100% Tracker
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS tracker;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

-- Public read-only catalog schema; authenticated-only private tracker schema
GRANT USAGE ON SCHEMA catalog TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA tracker TO authenticated, service_role;
REVOKE ALL ON SCHEMA tracker FROM anon;

-- Ensure extensions schema is readable by roles that use extension operators/types
GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;

-- Shared updated_at trigger helper (single definition, safe search_path)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := timezone('utc', now());
  RETURN NEW;
END;
$$;

COMMENT ON SCHEMA catalog IS 'Global read-only GTA VI encyclopedia, map coordinates, and 100% catalog.';
COMMENT ON SCHEMA tracker IS 'Multi-user playthrough state, protagonist biometrics, and 100% checklist progress protected by RLS.';
COMMENT ON FUNCTION public.set_updated_at() IS 'Shared trigger function updating updated_at in UTC.';

COMMIT;
