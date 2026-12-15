import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

type AdminActionBody =
  | { action: 'save_note'; targetUserId: string; targetEmail?: string; note: string }
  | { action: 'send_recovery'; targetUserId?: string; targetEmail: string }
  | { action: 'resend_confirmation'; targetUserId?: string; targetEmail: string };

async function writeAudit(
  admin: NonNullable<ReturnType<typeof createServiceRoleClient>>,
  adminEmail: string,
  action: string,
  targetUserId: string | null,
  targetEmail: string | null,
  details: Record<string, unknown> = {},
) {
  try {
    await admin.from('admin_audit_logs').insert({
      admin_email: adminEmail,
      action,
      target_user_id: targetUserId,
      target_email: targetEmail,
      details,
    });
  } catch {
    // Best-effort if migration 0008 has not been applied yet.
  }
}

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
      const missingTable = /relation .* does not exist|Could not find the table/i.test(error.message);
      return NextResponse.json(
        {
          error: missingTable
            ? 'Falta aplicar la migración 0008_admin_support.sql en Supabase para guardar notas.'
            : error.message,
          needsMigration: missingTable,
        },
        { status: missingTable ? 409 : 500 },
      );
    }

    await writeAudit(admin, auth.email, 'save_note', userId, body.targetEmail ?? null, { length: note.length });
    return NextResponse.json({ ok: true, message: 'Nota de soporte guardada.' });
  }

  if (body.action === 'send_recovery') {
    const email = String(body.targetEmail || '').trim().toLowerCase();
    if (!email.includes('@')) return NextResponse.json({ error: 'Correo inválido.' }, { status: 400 });
    const origin = new URL(req.url).origin;
    const { error } = await admin.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback`,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    await writeAudit(admin, auth.email, 'send_recovery', body.targetUserId ?? null, email);
    return NextResponse.json({ ok: true, message: `Correo de recuperación enviado a ${email}.` });
  }

  if (body.action === 'resend_confirmation') {
    const email = String(body.targetEmail || '').trim().toLowerCase();
    if (!email.includes('@')) return NextResponse.json({ error: 'Correo inválido.' }, { status: 400 });
    const { error } = await admin.auth.resend({ type: 'signup', email });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    await writeAudit(admin, auth.email, 'resend_confirmation', body.targetUserId ?? null, email);
    return NextResponse.json({ ok: true, message: `Correo de confirmación reenviado a ${email}.` });
  }

  return NextResponse.json({ error: 'Acción no soportada.' }, { status: 400 });
}
