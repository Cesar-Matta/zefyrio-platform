import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

export interface ServiceHealthItem {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'down';
  detail: string;
}

async function pingUrl(url: string, timeoutMs = 3500): Promise<{ ok: boolean; ms: number; status: number }> {
  const t0 = Date.now();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ac.signal, cache: 'no-store' });
    return { ok: res.ok, ms: Date.now() - t0, status: res.status };
  } catch {
    return { ok: false, ms: Date.now() - t0, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const auth = await requireSuperadmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const services: ServiceHealthItem[] = [];

  // 1. Supabase Service Role
  const admin = createServiceRoleClient();
  if (!admin) {
    services.push({ id: 'supabase', label: 'Supabase Admin', status: 'warn', detail: 'Falta SUPABASE_SERVICE_ROLE_KEY' });
  } else {
    const t0 = Date.now();
    const { error } = await admin.from('pilot_profiles').select('user_id').limit(1);
    const ms = Date.now() - t0;
    services.push({
      id: 'supabase',
      label: 'Supabase DB',
      status: error ? 'down' : 'ok',
      detail: error ? error.message.slice(0, 50) : `OK · ${ms} ms`,
    });
  }

  // 2. Open-Meteo weather API
  const om = await pingUrl('https://api.open-meteo.com/v1/forecast?latitude=4.71&longitude=-74.07&current=temperature_2m');
  services.push({
    id: 'weather',
    label: 'Clima (Open-Meteo)',
    status: om.ok ? 'ok' : 'down',
    detail: om.ok ? `OK · ${om.ms} ms` : `Error ${om.status || 'timeout'}`,
  });

  // 3. OpenAIP key configured
  const hasOpenAip = Boolean(process.env.OPENAIP_API_KEY);
  services.push({
    id: 'openaip',
    label: 'Espacio aéreo (OpenAIP)',
    status: hasOpenAip ? 'ok' : 'warn',
    detail: hasOpenAip ? 'Clave activa' : 'Sin clave configurada',
  });

  // 4. Web Push VAPID
  const hasVapid = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  services.push({
    id: 'push',
    label: 'Notificaciones Push',
    status: hasVapid ? 'ok' : 'warn',
    detail: hasVapid ? 'VAPID configurado' : 'Sin claves VAPID',
  });

  return NextResponse.json({ checkedAt: new Date().toISOString(), services });
}
