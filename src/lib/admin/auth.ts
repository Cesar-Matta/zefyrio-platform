// Server-only Superadmin authorization & Supabase service-role helper.
// Never import this file from client components.

import { createClient as createSupabaseAdmin, type SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export function parseSuperadminEmails(raw = process.env.SUPERADMIN_EMAILS ?? ''): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));
}

export function isSuperadminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allow = parseSuperadminEmails();
  if (allow.length === 0) return false;
  return allow.includes(email.trim().toLowerCase());
}

export type AdminAuthResult =
  | { ok: true; email: string; userId: string }
  | { ok: false; status: 401 | 403; reason: string };

/** Verifies the real Supabase session cookie on the server against SUPERADMIN_EMAILS. */
export async function requireSuperadmin(): Promise<AdminAuthResult> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { ok: false, status: 403, reason: 'Supabase no configurado' };
  }

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || !user.email) {
    return { ok: false, status: 401, reason: 'Sesión requerida' };
  }

  if (!isSuperadminEmail(user.email)) {
    return { ok: false, status: 403, reason: 'Acceso denegado' };
  }

  return { ok: true, email: user.email.toLowerCase(), userId: user.id };
}

/** Server-only service-role client for reading auth.users & support counts. */
export function createServiceRoleClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseAdmin(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
