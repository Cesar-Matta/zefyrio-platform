-- Migration 0003 — Drone pilot log: pilot profile, documents, drones, flight
-- details, and a private bucket for photos and document scans.
-- Safe to run more than once. Every table is private to its owner (RLS).

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. pilot_profiles — one row per user
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pilot_profiles (
  user_id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name        TEXT,
  country          TEXT,          -- ISO 3166-1 alpha-2 (CO, HN, US …)
  city             TEXT,
  phone            TEXT,
  doc_type         TEXT,          -- cédula, DNI, pasaporte …
  doc_number       TEXT,
  birth_date       DATE,
  operator_name    TEXT,          -- company or school the pilot flies for
  operator_number  TEXT,          -- operator registration number
  prior_hours      NUMERIC(8,1) NOT NULL DEFAULT 0 CHECK (prior_hours >= 0),
  photo_path       TEXT,          -- path inside the pilot-files bucket
  settings         JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.pilot_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pilot_profiles_own" ON public.pilot_profiles;
CREATE POLICY "pilot_profiles_own" ON public.pilot_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. pilot_documents — license, medical certificate, insurance, ID, other
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pilot_documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('license','medical','insurance','id','operator','other')),
  title       TEXT,
  authority   TEXT,           -- Aerocivil, AHAC, FAA …
  category    TEXT,           -- e.g. license category or medical class
  number      TEXT,
  issued_on   DATE,
  expires_on  DATE,
  file_paths  TEXT[] NOT NULL DEFAULT '{}',
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS pilot_documents_user_idx ON public.pilot_documents (user_id);
ALTER TABLE public.pilot_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pilot_documents_own" ON public.pilot_documents;
CREATE POLICY "pilot_documents_own" ON public.pilot_documents
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. drones — the pilot's aircraft ("Mis drones"), shared by profile and log
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.drones (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname             TEXT,
  manufacturer         TEXT,
  model                TEXT NOT NULL,
  serial_number        TEXT,
  registration         TEXT,
  registration_expires DATE,
  mtow_g               INTEGER CHECK (mtow_g IS NULL OR mtow_g > 0),
  photo_paths          TEXT[] NOT NULL DEFAULT '{}',
  notes                TEXT,
  retired              BOOLEAN NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS drones_user_idx ON public.drones (user_id);
ALTER TABLE public.drones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "drones_own" ON public.drones;
CREATE POLICY "drones_own" ON public.drones
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. flight_sessions — the details a drone pilot logs for each flight
-- ─────────────────────────────────────────────────────────────────────────────
-- A flight entered after the fact has no GO/NO-GO reading of its own.
ALTER TABLE public.flight_sessions ALTER COLUMN status DROP NOT NULL;

ALTER TABLE public.flight_sessions
  ADD COLUMN IF NOT EXISTS drone_id         UUID REFERENCES public.drones(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS drone_label      TEXT,     -- kept if the drone is deleted
  ADD COLUMN IF NOT EXISTS place_name       TEXT,
  ADD COLUMN IF NOT EXISTS pilot_name       TEXT,
  ADD COLUMN IF NOT EXISTS crew_role        TEXT,     -- piloto, observador, instructor …
  ADD COLUMN IF NOT EXISTS operation_type   TEXT,
  ADD COLUMN IF NOT EXISTS max_altitude_ft  INTEGER CHECK (max_altitude_ft IS NULL OR max_altitude_ft >= 0),
  ADD COLUMN IF NOT EXISTS batteries_used   INTEGER CHECK (batteries_used IS NULL OR batteries_used >= 0),
  ADD COLUMN IF NOT EXISTS permit_number    TEXT,
  ADD COLUMN IF NOT EXISTS permit_authority TEXT,
  ADD COLUMN IF NOT EXISTS incidents        TEXT,
  ADD COLUMN IF NOT EXISTS weather_attached BOOLEAN NOT NULL DEFAULT TRUE;

-- Rebuild the helper view so it shows the new columns. security_invoker makes
-- it respect each pilot's row rules; the old view let anyone read every row.
DROP VIEW IF EXISTS public.flight_sessions_recent;
CREATE VIEW public.flight_sessions_recent WITH (security_invoker = true) AS
  SELECT * FROM public.flight_sessions ORDER BY started_at DESC LIMIT 200;
REVOKE ALL ON public.flight_sessions_recent FROM anon;
GRANT SELECT ON public.flight_sessions_recent TO authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Storage — private bucket for profile photo, drone photos, document scans.
--    Each file lives under "<user id>/…", and only that user can read or write it.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('pilot-files', 'pilot-files', FALSE, 10485760,
        ARRAY['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
ON CONFLICT (id) DO UPDATE SET public = FALSE;

DROP POLICY IF EXISTS "pilot_files_select_own" ON storage.objects;
DROP POLICY IF EXISTS "pilot_files_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "pilot_files_update_own" ON storage.objects;
DROP POLICY IF EXISTS "pilot_files_delete_own" ON storage.objects;

CREATE POLICY "pilot_files_select_own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'pilot-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "pilot_files_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'pilot-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "pilot_files_update_own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'pilot-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "pilot_files_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'pilot-files' AND (storage.foldername(name))[1] = auth.uid()::text);
