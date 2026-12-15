import { NextResponse } from 'next/server';
import { requireSuperadmin } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

/** Returns { isAdmin } for the current signed-in session without leaking allowlists. */
export async function GET() {
  const auth = await requireSuperadmin();
  if (!auth.ok) {
    return NextResponse.json({ isAdmin: false }, { status: 200 });
  }
  return NextResponse.json({ isAdmin: true, email: auth.email }, { status: 200 });
}
