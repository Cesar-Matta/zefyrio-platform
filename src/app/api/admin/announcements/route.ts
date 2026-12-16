import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isMissingTableError, writeAuditLog } from '@/lib/admin/audit';
import type { AdminAnnouncementItem, AnnouncementTone } from '@/lib/admin/types';

export const dynamic = 'force-dynamic';

const VALID_TONES = new Set<AnnouncementTone>(['info', 'success', 'warning']);

export async function GET() {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ ready: false, announcements: [] });

  const { data, error } = await admin
    .from('global_announcements')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ ready: true, tableReady: false, announcements: [] });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const announcements: AdminAnnouncementItem[] = (data ?? []).map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    tone: (a.tone as AnnouncementTone) || 'info',
    active: Boolean(a.active),
    startsAt: a.starts_at ?? null,
    endsAt: a.ends_at ?? null,
    createdBy: a.created_by ?? null,
    createdAt: a.created_at,
  }));

  return NextResponse.json({ ready: true, tableReady: true, announcements });
}

export async function POST(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });

  let body: {
    title?: string;
    body?: string;
    tone?: AnnouncementTone;
    active?: boolean;
    endsAt?: string | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const title = String(body.title || '').trim().slice(0, 120);
  const text = String(body.body || '').trim().slice(0, 500);
  if (!title || !text) {
    return NextResponse.json({ error: 'Título y mensaje son obligatorios.' }, { status: 400 });
  }
  const tone: AnnouncementTone = body.tone && VALID_TONES.has(body.tone) ? body.tone : 'info';

  const { data, error } = await admin
    .from('global_announcements')
    .insert({
      title,
      body: text,
      tone,
      active: Boolean(body.active),
      ends_at: body.endsAt || null,
      created_by: auth.email,
    })
    .select('id')
    .single();

  if (error) {
    const missing = isMissingTableError(error);
    return NextResponse.json(
      { error: missing ? 'Falta aplicar la migración 0009_superadmin_platform.sql en Supabase.' : error.message },
      { status: missing ? 409 : 500 },
    );
  }

  await writeAuditLog(admin, auth.email, 'create_announcement', null, null, { id: data?.id, title, active: Boolean(body.active) });
  return NextResponse.json({ ok: true, id: data?.id, message: 'Comunicado creado.' });
}

export async function PATCH(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });

  let body: { id?: string; active?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }
  if (!body.id) return NextResponse.json({ error: 'Falta id.' }, { status: 400 });

  const { error } = await admin
    .from('global_announcements')
    .update({ active: Boolean(body.active) })
    .eq('id', body.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await writeAuditLog(admin, auth.email, 'toggle_announcement', null, null, { id: body.id, active: Boolean(body.active) });
  return NextResponse.json({ ok: true, message: body.active ? 'Comunicado activado.' : 'Comunicado pausado.' });
}

export async function DELETE(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Falta id.' }, { status: 400 });

  const { error } = await admin.from('global_announcements').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await writeAuditLog(admin, auth.email, 'delete_announcement', null, null, { id });
  return NextResponse.json({ ok: true, message: 'Comunicado eliminado.' });
}
