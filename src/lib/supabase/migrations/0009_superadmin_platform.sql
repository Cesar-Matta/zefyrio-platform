-- Migration 0009: Full Superadmin Platform (Analytics, Plans, Payments, Support Inbox, Announcements & Future Organizations Hook)
-- Safe to run standalone or after 0008_admin_support.sql (all statements are idempotent).
-- RLS is enabled on EVERY table with NO client policies: ONLY server-side service_role routes
-- (verified against SUPERADMIN_EMAILS or controlled public intake APIs) can read or write them.

-- 0. Ensure 0008 tables exist
CREATE TABLE IF NOT EXISTS public.admin_user_notes (
  user_id UUID PRIMARY KEY,
  note TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_user_id UUID,
  target_email TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_user
  ON public.admin_audit_logs (target_user_id, created_at DESC);

-- 1. Commercial plan, tags & real visit activity per user
CREATE TABLE IF NOT EXISTS public.admin_user_meta (
  user_id UUID PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'free'
    CHECK (plan IN ('free', 'trial', 'pro_monthly', 'pro_yearly', 'vip', 'enterprise')),
  plan_expires_at TIMESTAMPTZ,
  tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  last_seen_at TIMESTAMPTZ,
  total_visits INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE INDEX IF NOT EXISTS idx_admin_user_meta_plan
  ON public.admin_user_meta (plan);
CREATE INDEX IF NOT EXISTS idx_admin_user_meta_last_seen
  ON public.admin_user_meta (last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_user_meta_expires
  ON public.admin_user_meta (plan_expires_at);

-- 2. Privacy-first platform visits (anonymous + authenticated entries)
CREATE TABLE IF NOT EXISTS public.platform_visits (
  id BIGSERIAL PRIMARY KEY,
  visited_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  visit_day DATE NOT NULL DEFAULT (TIMEZONE('utc'::text, NOW()))::date,
  visitor_hash TEXT NOT NULL,
  user_id UUID,
  route TEXT NOT NULL DEFAULT '/',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  device TEXT NOT NULL DEFAULT 'desktop' CHECK (device IN ('mobile', 'desktop')),
  country TEXT
);

CREATE INDEX IF NOT EXISTS idx_platform_visits_day
  ON public.platform_visits (visit_day DESC);
CREATE INDEX IF NOT EXISTS idx_platform_visits_day_visitor
  ON public.platform_visits (visit_day, visitor_hash);
CREATE INDEX IF NOT EXISTS idx_platform_visits_user
  ON public.platform_visits (user_id, visited_at DESC);

-- 3. Future-ready Organizations / Fleet accounts (B2B hook — UI built in future phase)
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tax_id TEXT,
  country TEXT,
  contact_email TEXT,
  plan TEXT NOT NULL DEFAULT 'business'
    CHECK (plan IN ('trial', 'business', 'enterprise')),
  max_seats INTEGER NOT NULL DEFAULT 5 CHECK (max_seats >= 1),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended')),
  plan_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'pilot'
    CHECK (role IN ('owner', 'ops_manager', 'pilot', 'viewer')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('invited', 'active', 'removed')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  PRIMARY KEY (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_organization_members_user
  ON public.organization_members (user_id);

-- 4. Payments & Billing ledger (manual today + webhook-ready for Stripe / MercadoPago / App Store / Google Play)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  user_email TEXT,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  amount_usd_cents INTEGER NOT NULL DEFAULT 0 CHECK (amount_usd_cents >= 0),
  plan_granted TEXT CHECK (plan_granted IS NULL OR plan_granted IN ('free', 'trial', 'pro_monthly', 'pro_yearly', 'vip', 'enterprise')),
  period_days INTEGER,
  status TEXT NOT NULL DEFAULT 'paid'
    CHECK (status IN ('paid', 'pending', 'failed', 'refunded')),
  provider TEXT NOT NULL DEFAULT 'manual'
    CHECK (provider IN ('manual', 'nequi', 'pse', 'transfer', 'stripe', 'mercadopago', 'apple', 'google')),
  provider_tx_id TEXT UNIQUE,
  reference TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE INDEX IF NOT EXISTS idx_payments_paid_at
  ON public.payments (paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_user_id
  ON public.payments (user_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status
  ON public.payments (status);

-- 5. Support & Contact Inbox (Tickets from in-app & /login)
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID,
  email TEXT NOT NULL,
  name TEXT,
  phone TEXT,
  category TEXT NOT NULL DEFAULT 'support'
    CHECK (category IN ('support', 'access', 'billing', 'feature', 'enterprise')),
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('normal', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  admin_notes TEXT NOT NULL DEFAULT '',
  assigned_to TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_status_created
  ON public.support_tickets (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user
  ON public.support_tickets (user_id, created_at DESC);

-- 6. Global Announcements (in-app banners controlled from /admin)
CREATE TABLE IF NOT EXISTS public.global_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'info' CHECK (tone IN ('info', 'success', 'warning')),
  active BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE INDEX IF NOT EXISTS idx_global_announcements_active
  ON public.global_announcements (active, created_at DESC);

-- 7. Strict RLS lockdown (no client policies; server service_role only)
ALTER TABLE public.admin_user_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_user_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.global_announcements ENABLE ROW LEVEL SECURITY;
