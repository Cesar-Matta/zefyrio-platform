import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/admin/auth';
import { isMissingTableError } from '@/lib/admin/audit';
import type { TicketCategory } from '@/lib/admin/types';
import { hitDurable, ipBucket, refundDurable, secondsToReset } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set<TicketCategory>(['support', 'access', 'billing', 'feature', 'enterprise']);

export async function POST(req: Request) {
  const admin = createServiceRoleClient();
  if (!admin) {
    return NextResponse.json(
      { error: 'Servicio de soporte no configurado aún. Escríbenos a support@nodyt.com.' },
      { status: 503 },
    );
  }

  let body: {
    email?: string;
    name?: string;
    phone?: string;
    category?: TicketCategory;
    subject?: string;
    message?: string;
    route?: string;
    lang?: string;
    website?: string; // honeypot
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Datos inválidos.' }, { status: 400 });
  }

  // Honeypot anti-spam
  if (body.website && String(body.website).trim().length > 0) {
    return NextResponse.json({ ok: true, ticketId: 0 });
  }

  let userId: string | null = null;
  let sessionEmail: string | null = null;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user && !user.is_anonymous) {
        userId = user.id;
        sessionEmail = user.email ?? null;
      }
    }
  } catch {
    // Allow unauthenticated contact form from /login
  }

  const email = String(body.email || sessionEmail || '').trim().toLowerCase();
  const subject = String(body.subject || '').trim().slice(0, 140);
  const message = String(body.message || '').trim().slice(0, 2500);
  const category: TicketCategory = body.category && VALID_CATEGORIES.has(body.category)
    ? body.category
    : 'support';

  if (!email.includes('@') || email.length < 5) {
    return NextResponse.json({ error: 'Correo inválido.' }, { status: 400 });
  }
  if (subject.length < 3 || message.length < 6) {
    return NextResponse.json({ error: 'Por favor escribe asunto y detalle del mensaje.' }, { status: 400 });
  }

  // Only well-formed submissions count (failed saves are refunded), so typos never lock anyone out.
  const ticketBucket = userId ? `ticket:user:${userId}` : ipBucket(req, 'ticket');
  // Signed-out senders share their network's allowance (offices, mobile carriers).
  if (!(await hitDurable(ticketBucket, userId ? 10 : 40, 3600))) {
    const wait = secondsToReset(3600);
    const minutes = Math.ceil(wait / 60);
    const tooMany = body.lang === 'en'
      ? `You have sent several messages in a row. Please try again in ${minutes} min or write to support@nodyt.com.`
      : body.lang === 'pt'
        ? `Você enviou várias mensagens seguidas. Tente novamente em ${minutes} min ou escreva para support@nodyt.com.`
        : `Has enviado varios mensajes seguidos. Inténtalo de nuevo en ${minutes} min o escríbenos a support@nodyt.com.`;
    return NextResponse.json(
      { error: tooMany },
      { status: 429, headers: { 'Retry-After': String(wait) } },
    );
  }

  const ua = req.headers.get('user-agent') ?? '';
  const device = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? 'mobile' : 'desktop';
  const country = (req.headers.get('x-vercel-ip-country') ?? '').trim().toUpperCase().slice(0, 2) || null;

  const { data, error } = await admin
    .from('support_tickets')
    .insert({
      user_id: userId,
      email,
      name: body.name ? String(body.name).trim().slice(0, 100) : null,
      phone: body.phone ? String(body.phone).trim().slice(0, 40) : null,
      category,
      priority: category === 'access' || category === 'billing' ? 'high' : 'normal',
      status: 'new',
      subject,
      message,
      meta: {
        device,
        country,
        route: typeof body.route === 'string' ? body.route.slice(0, 80) : '/',
        lang: typeof body.lang === 'string' ? body.lang.slice(0, 10) : 'es',
      },
    })
    .select('id')
    .single();

  if (error) {
    await refundDurable(ticketBucket, 3600);
    const missing = isMissingTableError(error);
    return NextResponse.json(
      { error: missing ? 'Bandeja de soporte en configuración. Escríbenos a support@nodyt.com.' : 'No se pudo enviar el mensaje.' },
      { status: missing ? 503 : 500 },
    );
  }

  return NextResponse.json({ ok: true, ticketId: data?.id ?? 0 });
}
