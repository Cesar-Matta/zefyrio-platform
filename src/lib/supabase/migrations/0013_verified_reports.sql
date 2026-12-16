-- 0013_verified_reports.sql
-- Short-URL storage for Mission Report QR verification.
-- Keeps QR codes ultra-compact (~52 chars, Version 4, 33x33 modules) so any
-- phone camera scans them instantly, while preserving full cryptographic proof.

CREATE TABLE IF NOT EXISTS public.verified_reports (
  folio TEXT PRIMARY KEY,
  sig_short TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.verified_reports ENABLE ROW LEVEL SECURITY;

-- Only server-side API routes using service_role may read or write rows.
REVOKE ALL ON TABLE public.verified_reports FROM anon, authenticated;
