import { after, NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient, isSuperadminEmail } from '@/lib/admin/auth';
import { isMissingTableError, writeAuditLog } from '@/lib/admin/audit';
import type { PlanId } from '@/lib/admin/types';
import { cleanupAccountData, deleteAccountData } from '@/lib/accountDeletion';

// Room for the background cleanup after deleting a user.
export const maxDuration = 60;

export const dynamic = 'force-dynamic';

const VALID_PLANS = new Set<PlanId>(['free', 'trial', 'pro_monthly', 'pro_yearly', 'vip', 'enterprise']);

type AdminActionBody =
  | { action: 'save_note'; targetUserId: string; targetEmail?: string; note: string }
  | { action: 'send_recovery'; targetUserId?: string; targetEmail: string }
  | { action: 'resend_confirmation'; targetUserId?: string; targetEmail: string }
  | { action: 'confirm_email'; targetUserId: string; targetEmail?: string }
  | { action: 'suspend_user'; targetUserId: string; targetEmail?: string; reason?: string }
  | { action: 'reactivate_user'; targetUserId: string; targetEmail?: string }
  | { action: 'sign_out_user'; targetUserId: string; targetEmail?: string }
  | { action: 'update_plan_tags'; targetUserId: string; targetEmail?: string; plan: PlanId; planExpiresAt?: string | null; tags?: string[] }
  | { action: 'invite_user'; email: string; plan?: PlanId }
  | { action: 'delete_user'; targetUserId: string; targetEmail: string; confirmEmail: string }
  | { action: 'sign_out_all_users' }
  | { action: 'impersonate_user'; targetUserId: string; targetEmail: string; reason: string }
  | { action: 'sign_file'; targetUserId: string; targetEmail?: string; path: string };

export async function POST(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const admin = createServiceRoleClient();
  if (!admin) {
    return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY en el servidor.' }, { status: 503 });
  }

  let body: AdminActionBody;
  try {
    body = await req.json() as AdminActionBody;
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  // 1. Save internal support note
  if (body.action === 'save_note') {
    const userId = String(body.targetUserId || '').trim();
    if (!userId) return NextResponse.json({ error: 'Falta targetUserId.' }, { status: 400 });
    const note = String(body.note ?? '').slice(0, 1500);
    const { error } = await admin
      .from('admin_user_notes')
      .upsert(
        {
          user_id: userId,
          note,
          updated_by: auth.email,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );

    if (error) {
      const missingTable = isMissingTableError(error);
      return NextResponse.json(
        {
          error: missingTable
            ? 'Falta aplicar la migración 0009_superadmin_platform.sql en Supabase.'
            : error.message,
          needsMigration: missingTable,
        },
        { status: missingTable ? 409 : 500 },
      );
    }

    await writeAuditLog(admin, auth.email, 'save_note', userId, body.targetEmail ?? null, { length: note.length });
    return NextResponse.json({ ok: true, message: 'Nota de soporte guardada.' });
  }

  // 2. Send password recovery email
  if (body.action === 'send_recovery') {
    const email = String(body.targetEmail || '').trim().toLowerCase();
    if (!email.includes('@')) return NextResponse.json({ error: 'Correo inválido.' }, { status: 400 });
    const origin = new URL(req.url).origin;
    const { error } = await admin.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback`,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await writeAuditLog(admin, auth.email, 'send_recovery', body.targetUserId ?? null, email);
    return NextResponse.json({ ok: true, message: `Correo de recuperación enviado a ${email}.` });
  }

  // 3. Resend signup confirmation email
  if (body.action === 'resend_confirmation') {
    const email = String(body.targetEmail || '').trim().toLowerCase();
    if (!email.includes('@')) return NextResponse.json({ error: 'Correo inválido.' }, { status: 400 });
    const { error } = await admin.auth.resend({ type: 'signup', email });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await writeAuditLog(admin, auth.email, 'resend_confirmation', body.targetUserId ?? null, email);
    return NextResponse.json({ ok: true, message: `Correo de confirmación reenviado a ${email}.` });
  }

  // 4. Confirm email manually
  if (body.action === 'confirm_email') {
    const userId = String(body.targetUserId || '').trim();
    if (!userId) return NextResponse.json({ error: 'Falta targetUserId.' }, { status: 400 });
    const { error } = await admin.auth.admin.updateUserById(userId, { email_confirm: true });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await writeAuditLog(admin, auth.email, 'confirm_email', userId, body.targetEmail ?? null);
    return NextResponse.json({ ok: true, message: 'Correo confirmado manualmente.' });
  }

  // 5. Suspend account (cannot self-suspend or suspend another superadmin)
  if (body.action === 'suspend_user') {
    const userId = String(body.targetUserId || '').trim();
    if (!userId) return NextResponse.json({ error: 'Falta targetUserId.' }, { status: 400 });
    if (userId === auth.userId || isSuperadminEmail(body.targetEmail)) {
      return NextResponse.json({ error: 'No puedes suspender una cuenta de Superadministrador.' }, { status: 400 });
    }
    const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: '876000h' });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await writeAuditLog(admin, auth.email, 'suspend_user', userId, body.targetEmail ?? null, {
      reason: String(body.reason ?? '').slice(0, 300),
    });
    return NextResponse.json({ ok: true, message: 'Cuenta suspendida correctamente.' });
  }

  // 6. Reactivate suspended account
  if (body.action === 'reactivate_user') {
    const userId = String(body.targetUserId || '').trim();
    if (!userId) return NextResponse.json({ error: 'Falta targetUserId.' }, { status: 400 });
    const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: 'none' });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await writeAuditLog(admin, auth.email, 'reactivate_user', userId, body.targetEmail ?? null);
    return NextResponse.json({ ok: true, message: 'Cuenta reactivada correctamente.' });
  }

  // 7. Force sign-out active sessions
  if (body.action === 'sign_out_user') {
    const userId = String(body.targetUserId || '').trim();
    if (!userId) return NextResponse.json({ error: 'Falta targetUserId.' }, { status: 400 });
    const { data: revoked, error } = await admin.rpc('revoke_pilot_sessions', { p_user_id: userId });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await writeAuditLog(admin, auth.email, 'sign_out_user', userId, body.targetEmail ?? null);
    return NextResponse.json({ ok: true, revoked, message: 'Sesiones revocadas. El usuario debe volver a identificarse con correo.' });
  }

  // 8. Update user plan, expiration and tags
  if (body.action === 'update_plan_tags') {
    const userId = String(body.targetUserId || '').trim();
    if (!userId) return NextResponse.json({ error: 'Falta targetUserId.' }, { status: 400 });
    if (!VALID_PLANS.has(body.plan)) {
      return NextResponse.json({ error: 'Plan inválido.' }, { status: 400 });
    }
    const cleanTags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
      : undefined;

    const payload: Record<string, unknown> = {
      user_id: userId,
      plan: body.plan,
      plan_expires_at: body.planExpiresAt || null,
      updated_by: auth.email,
      updated_at: new Date().toISOString(),
    };
    if (cleanTags !== undefined) payload.tags = cleanTags;

    const { error } = await admin
      .from('admin_user_meta')
      .upsert(payload, { onConflict: 'user_id' });

    if (error) {
      const missingTable = isMissingTableError(error);
      return NextResponse.json(
        {
          error: missingTable
            ? 'Falta aplicar la migración 0009_superadmin_platform.sql en Supabase.'
            : error.message,
          needsMigration: missingTable,
        },
        { status: missingTable ? 409 : 500 },
      );
    }

    await writeAuditLog(admin, auth.email, 'update_plan_tags', userId, body.targetEmail ?? null, {
      plan: body.plan,
      planExpiresAt: body.planExpiresAt || null,
      tags: cleanTags,
    });
    return NextResponse.json({ ok: true, message: 'Plan y etiquetas actualizados.' });
  }

  // 9. Invite new user by email
  if (body.action === 'invite_user') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email.includes('@')) return NextResponse.json({ error: 'Correo inválido.' }, { status: 400 });
    const origin = new URL(req.url).origin;
    const { data: invited, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${origin}/auth/callback`,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (invited?.user?.id && body.plan && VALID_PLANS.has(body.plan) && body.plan !== 'free') {
      await admin.from('admin_user_meta').upsert(
        {
          user_id: invited.user.id,
          plan: body.plan,
          updated_by: auth.email,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
    }

    await writeAuditLog(admin, auth.email, 'invite_user', invited?.user?.id ?? null, email, {
      plan: body.plan ?? 'free',
    });
    return NextResponse.json({ ok: true, message: `Invitación enviada a ${email}.` });
  }

  // 10. Delete user permanently (strict double confirmation + anti-self-delete)
  if (body.action === 'delete_user') {
    const userId = String(body.targetUserId || '').trim();
    const targetEmail = String(body.targetEmail || '').trim().toLowerCase();
    const confirmEmail = String(body.confirmEmail || '').trim().toLowerCase();
    if (!userId || !targetEmail) {
      return NextResponse.json({ error: 'Faltan datos del usuario.' }, { status: 400 });
    }
    // Act on the account's real email, never on what the request claims.
    const { data: target, error: targetError } = await admin.auth.admin.getUserById(userId);
    const realEmail = target?.user?.email?.toLowerCase() ?? '';
    if (targetError || !target?.user) return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    // Accounts without email (demo, phone) are confirmed with the panel's placeholder text.
    if (confirmEmail !== targetEmail || (realEmail && targetEmail !== realEmail)) {
      return NextResponse.json({ error: 'El correo de confirmación no coincide.' }, { status: 400 });
    }
    if (userId === auth.userId || isSuperadminEmail(realEmail)) {
      return NextResponse.json({ error: 'No puedes eliminar una cuenta de Superadministrador.' }, { status: 400 });
    }

    // Same full erasure as the pilot's own "delete account" (files and unlinked rows too).
    const result = await deleteAccountData(admin, userId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 500 });
    after(() => cleanupAccountData(admin, userId, realEmail || null));

    await writeAuditLog(admin, auth.email, 'delete_user', userId, realEmail || null);
    return NextResponse.json({ ok: true, message: `Cuenta ${realEmail || userId} eliminada permanentemente.` });
  }

  // 11. Revoke every session, including the initiating administrator.
  if (body.action === 'sign_out_all_users') {
    const { data: revoked, error } = await admin.rpc('revoke_pilot_sessions', { p_user_id: null });
    if (error) return NextResponse.json({ error: error.message }, { status: 503 });
    await writeAuditLog(admin, auth.email, 'sign_out_all_users', null, null, { revoked });
    return NextResponse.json({
      ok: true,
      revoked,
      message: 'Todas las sesiones fueron revocadas, incluida la tuya. Vuelve a identificarte con correo.',
    });
  }

  // 12. Impersonate user (generates 1-time magic link for incognito support session)
  if (body.action === 'impersonate_user') {
    const email = String(body.targetEmail || '').trim().toLowerCase();
    const reason = String(body.reason || '').trim().slice(0, 240);
    if (!email.includes('@')) return NextResponse.json({ error: 'Correo inválido.' }, { status: 400 });
    if (reason.length < 3) {
      return NextResponse.json({ error: 'Escribe un motivo breve para auditoría.' }, { status: 400 });
    }
    if (isSuperadminEmail(email)) {
      return NextResponse.json({ error: 'No puedes generar acceso de soporte para otro Superadmin.' }, { status: 400 });
    }
    const origin = new URL(req.url).origin;
    const { data: linkData, error } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });
    const hashedToken = linkData?.properties?.hashed_token;
    if (error || !hashedToken) {
      return NextResponse.json({ error: error?.message || 'No se pudo generar el enlace de acceso.' }, { status: 500 });
    }
    const supportLink = `${origin}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=magiclink&next=/`;
    await writeAuditLog(admin, auth.email, 'impersonate_user', body.targetUserId ?? null, email, { reason });
    return NextResponse.json({
      ok: true,
      link: supportLink,
      message: 'Enlace temporal de 1 solo uso generado. Ábrelo en ventana incógnito.',
    });
  }

  // 13. Generate 5-minute signed URL to view a pilot document scan for support
  if (body.action === 'sign_file') {
    const filePath = String(body.path || '').trim();
    if (!filePath) return NextResponse.json({ error: 'Ruta de archivo inválida.' }, { status: 400 });
    const { data: signed, error } = await admin.storage
      .from('pilot-files')
      .createSignedUrl(filePath, 300);
    if (error || !signed?.signedUrl) {
      return NextResponse.json({ error: error?.message || 'No se pudo abrir el archivo.' }, { status: 500 });
    }
    await writeAuditLog(admin, auth.email, 'view_pilot_document', body.targetUserId ?? null, body.targetEmail ?? null, {
      path: filePath,
    });
    return NextResponse.json({ ok: true, url: signed.signedUrl });
  }

  return NextResponse.json({ error: 'Acción no soportada.' }, { status: 400 });
}
