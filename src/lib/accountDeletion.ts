// Server-only: permanently erases a pilot's account and personal data.
// Search the logs for "FOLLOW UP" to find cleanups that need a manual re-run.
// Used by the pilot's own "delete account" and by the superadmin panel, so both
// erase the same things.
//
// Kept on purpose (disclosed in the privacy policy):
// - payments: accounting/tax records the law requires us to keep.
// - verified_reports: reports already handed to clients keep verifying; they lose the link to the account.
// - admin_audit_logs: security record of administrator actions.
import type { SupabaseClient } from '@supabase/supabase-js';

const BUCKET = 'pilot-files';

// Tables whose rows do not disappear on their own when the auth user is deleted.
const USER_TABLES = [
  'favorite_locations', 'flight_profiles', 'feature_events', 'platform_visits', 'activity_logs',
  'support_tickets', 'admin_user_notes', 'admin_user_meta', 'organization_members',
];
const MISSING_TABLE = ['42P01', 'PGRST205'];

/** Every file under a folder, walking subfolders (entries without an id are folders). */
async function listAll(admin: SupabaseClient, prefix: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(BUCKET).list(prefix, { limit: 1000, offset });
    if (error) {
      // No bucket or no folder simply means no files to erase.
      if (/not.?found/i.test(error.message)) return paths;
      throw new Error(`storage list ${prefix}: ${error.message}`);
    }
    for (const item of data ?? []) {
      const path = `${prefix}/${item.name}`;
      if (item.id) paths.push(path);
      else paths.push(...(await listAll(admin, path)));
    }
    if (!data || data.length < 1000) return paths;
  }
}

async function purgeFiles(admin: SupabaseClient, userId: string): Promise<void> {
  const paths = await listAll(admin, userId);
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (error) throw new Error(`storage remove: ${error.message}`);
  }
}

async function purgeRows(admin: SupabaseClient, userId: string, email: string | null): Promise<void> {
  // Organizations this pilot was the only member of would be left orphaned: remove them.
  const { data: memberships, error: memberError } = await admin
    .from('organization_members').select('organization_id').eq('user_id', userId);
  if (memberError && !MISSING_TABLE.includes(memberError.code ?? '')) throw new Error(`organization_members: ${memberError.message}`);
  for (const { organization_id: orgId } of memberships ?? []) {
    const { count, error: countError } = await admin.from('organization_members')
      .select('user_id', { count: 'exact', head: true }).eq('organization_id', orgId).neq('user_id', userId);
    if (countError) throw new Error(`organization_members count: ${countError.message}`);
    if (count === 0) {
      const { error } = await admin.from('organizations').delete().eq('id', orgId);
      if (error) throw new Error(`organizations: ${error.message}`);
    }
  }

  for (const table of USER_TABLES) {
    const { error } = await admin.from(table).delete().eq('user_id', userId);
    if (error && !MISSING_TABLE.includes(error.code ?? '')) throw new Error(`${table}: ${error.message}`);
  }
  if (email) {
    // Tickets sent from the login form before signing in carry only the email.
    const { error } = await admin.from('support_tickets').delete().eq('email', email.toLowerCase());
    if (error && !MISSING_TABLE.includes(error.code ?? '')) throw new Error(`support_tickets: ${error.message}`);
  }
}

/**
 * Commit point: deleting the auth user also ends its sessions and cascades to
 * profiles, flights, pilot profile, documents, drones and push subscriptions.
 * If it fails nothing has been erased, so the pilot can simply retry.
 * Then run cleanupAccountData (in after()) for files and unlinked rows.
 */
export async function deleteAccountData(
  admin: SupabaseClient, userId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error('[account deletion] failed', userId, error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/**
 * Sweeps files and rows with no automatic link to the deleted account, including
 * anything written while it was being deleted. Retries once; a failure is logged
 * with "FOLLOW UP" so it can be re-run by hand.
 */
export async function cleanupAccountData(admin: SupabaseClient, userId: string, email: string | null): Promise<void> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await purgeFiles(admin, userId);
      await purgeRows(admin, userId, email);
      return;
    } catch (err) {
      console.error(`[account deletion] cleanup attempt ${attempt} failed — FOLLOW UP for user ${userId}`, err);
    }
  }
}
