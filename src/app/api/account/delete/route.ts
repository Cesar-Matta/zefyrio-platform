// POST /api/account/delete — the signed-in pilot permanently deletes their own account.
// Body: { confirmEmail } (must match the account email). Anonymous demo sessions never
// reach here: createClient() only returns active pilot sessions, and they hold no data.
import { after, NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient, isSuperadminEmail } from '@/lib/admin/auth';
import { cleanupAccountData, deleteAccountData } from '@/lib/accountDeletion';
import { hitUserLimit, refundUserLimit, tooManyRequests } from '@/lib/rateLimit';

// Room for the background file/row cleanup that runs after the response.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { confirmEmail?: unknown } | null;
  if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });

  const email = user.email?.toLowerCase() ?? '';
  if (!email || String(body.confirmEmail ?? '').trim().toLowerCase() !== email) {
    return NextResponse.json({ error: 'email_mismatch' }, { status: 400 });
  }
  // Irreversible: require a sign-in from the last 15 minutes, so a borrowed or
  // stolen session alone cannot erase the account.
  const signedInAt = Date.parse(user.last_sign_in_at ?? '');
  if (!Number.isFinite(signedInAt) || Date.now() - signedInAt > 15 * 60_000) {
    return NextResponse.json({ error: 'reauth_required' }, { status: 403 });
  }
  // Keeps the platform from losing its last administrator by accident.
  if (isSuperadminEmail(email)) return NextResponse.json({ error: 'superadmin' }, { status: 403 });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });

  // Counted only once the request could really delete something.
  if (!(await hitUserLimit(req, user, 'account-delete', 5, 3600))) return tooManyRequests(3600);

  const result = await deleteAccountData(admin, user.id);
  if (!result.ok) {
    await refundUserLimit(req, user, 'account-delete', 3600);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }

  after(() => cleanupAccountData(admin, user.id, email));
  await supabase.auth.signOut().catch(() => {});
  return NextResponse.json({ ok: true });
}
