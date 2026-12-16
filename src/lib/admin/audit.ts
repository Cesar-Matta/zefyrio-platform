// Server-only helpers for Superadmin: paginated auth user listing & audit logging.
// Never import this file from client components.

import type { SupabaseClient, User } from '@supabase/supabase-js';

/** Lists all auth.users across pages (removes the 500-user single-page ceiling). */
export async function listAllAuthUsers(admin: SupabaseClient, maxPages = 20): Promise<User[]> {
  const all: User[] = [];
  const perPage = 500;
  for (let page = 1; page <= maxPages; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(error.message);
    const batch = data?.users ?? [];
    all.push(...batch);
    if (batch.length < perPage) break;
  }
  return all;
}

/** Checks if a Supabase error means a migration table hasn't been created yet. */
export function isMissingTableError(error: { message?: string } | null | undefined): boolean {
  if (!error?.message) return false;
  return /relation .* does not exist|Could not find the table|schema cache/i.test(error.message);
}

/** Best-effort audit log writer. Never throws to avoid blocking primary operations. */
export async function writeAuditLog(
  admin: SupabaseClient,
  adminEmail: string,
  action: string,
  targetUserId: string | null,
  targetEmail: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  try {
    await admin.from('admin_audit_logs').insert({
      admin_email: adminEmail,
      action,
      target_user_id: targetUserId,
      target_email: targetEmail,
      details,
    });
  } catch {
    // Best-effort if migration 0008/0009 has not been applied yet.
  }
}

/** Checks whether a Supabase Auth user is currently banned/suspended. */
export function isUserBanned(u: User): { banned: boolean; bannedUntil: string | null } {
  const raw = (u as User & { banned_until?: string | null }).banned_until ?? null;
  if (!raw) return { banned: false, bannedUntil: null };
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return { banned: false, bannedUntil: null };
  return { banned: ms > Date.now(), bannedUntil: raw };
}
