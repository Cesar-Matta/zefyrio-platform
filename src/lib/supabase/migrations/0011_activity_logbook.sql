-- Migration 0011: Real-time Activity Logbook (who enters, leaves, clicks, IP, country, city, device)
-- Strict RLS: only server-side service_role routes can read or write.

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  user_id UUID,
  user_email TEXT,
  event_type TEXT NOT NULL DEFAULT 'click'
    CHECK (event_type IN ('page_enter', 'login', 'logout', 'feature', 'click', 'action')),
  action TEXT NOT NULL,
  route TEXT NOT NULL DEFAULT '/',
  ip TEXT,
  country TEXT,
  city TEXT,
  device TEXT NOT NULL DEFAULT 'desktop' CHECK (device IN ('mobile', 'desktop')),
  user_agent TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
  ON public.activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user
  ON public.activity_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_type_created
  ON public.activity_logs (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_country
  ON public.activity_logs (country, created_at DESC);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
