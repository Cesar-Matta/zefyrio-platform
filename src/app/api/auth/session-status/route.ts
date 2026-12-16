import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  const unavailable = error && error.name !== 'AuthSessionMissingError' && error.status !== 401 && error.status !== 403;
  return NextResponse.json({ authenticated: !error && !!user }, {
    status: unavailable ? 503 : error || !user ? 401 : 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
