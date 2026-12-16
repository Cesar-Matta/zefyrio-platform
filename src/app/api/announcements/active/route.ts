import { NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

/** Public read-only endpoint returning the latest active global announcement (if any). */
export async function GET() {
  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ announcement: null });

  try {
    const nowIso = new Date().toISOString();
    const { data, error } = await admin
      .from('global_announcements')
      .select('id, title, body, tone, starts_at, ends_at')
      .eq('active', true)
      .order('created_at', { ascending: false })
      .limit(5);

    if (error || !data || data.length === 0) {
      return NextResponse.json({ announcement: null });
    }

    const active = data.find((a) => {
      if (a.starts_at && a.starts_at > nowIso) return false;
      if (a.ends_at && a.ends_at < nowIso) return false;
      return true;
    });

    if (!active) return NextResponse.json({ announcement: null });
    return NextResponse.json({
      announcement: {
        id: active.id,
        title: active.title,
        body: active.body,
        tone: active.tone || 'info',
      },
    });
  } catch {
    return NextResponse.json({ announcement: null });
  }
}
