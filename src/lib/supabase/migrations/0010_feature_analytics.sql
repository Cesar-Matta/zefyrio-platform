-- Migration 0010: Feature & Page Usage Analytics for Superadmin
-- Strict RLS: only server-side service_role routes can read or write.

CREATE TABLE IF NOT EXISTS public.feature_events (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  event_day DATE NOT NULL DEFAULT (TIMEZONE('utc'::text, NOW()))::date,
  user_id UUID,
  feature TEXT NOT NULL,
  device TEXT NOT NULL DEFAULT 'desktop' CHECK (device IN ('mobile', 'desktop')),
  country TEXT
);

CREATE INDEX IF NOT EXISTS idx_feature_events_day
  ON public.feature_events (event_day DESC);
CREATE INDEX IF NOT EXISTS idx_feature_events_feature_day
  ON public.feature_events (feature, event_day DESC);
CREATE INDEX IF NOT EXISTS idx_feature_events_user
  ON public.feature_events (user_id, occurred_at DESC);

ALTER TABLE public.feature_events ENABLE ROW LEVEL SECURITY;
