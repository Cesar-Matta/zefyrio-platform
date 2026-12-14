-- Migration 0006 — A fuller flight log: visual observer, client or job,
-- battery left at landing and the two pre-flight checks (aircraft check and
-- airspace / notices check). All optional; older rows stay NULL.
-- Safe to run more than once.

ALTER TABLE public.flight_sessions
  ADD COLUMN IF NOT EXISTS observer_name    TEXT,
  ADD COLUMN IF NOT EXISTS client_job       TEXT,
  ADD COLUMN IF NOT EXISTS battery_end_pct  SMALLINT CHECK (battery_end_pct BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS preflight_done   BOOLEAN,
  ADD COLUMN IF NOT EXISTS airspace_checked BOOLEAN;
