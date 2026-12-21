// Durable request limits: one counter in Supabase shared by every server
// instance, for actions that write data or cost money and for public lookups
// that must not be enumerated (verify folios). Other public reads rely on the
// Vercel CDN cache instead (see Cache-Control on those routes).
import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/admin/auth';

/** First 4 groups (/64) of an IPv6 address, expanding '::' so compressed forms group correctly. */
function ipv6Prefix(addr: string): string {
  const [head, tail = ''] = addr.split('%')[0].split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const groups = addr.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return groups.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':') + '::/64';
}

/**
 * Caller network, only from headers Vercel's edge sets itself (clients can't forge
 * them there). Off Vercel there is no trustworthy source, so IP limits are skipped.
 * IPv6 is reduced to its /64, since one subscriber usually controls a whole /64.
 */
export function clientIp(req: Request): string | null {
  if (!process.env.VERCEL) return null;
  let raw = (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || '').split(',')[0].trim();
  raw = raw.replace(/^\[([^\]]+)\](?::\d+)?$/, '$1').replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1');
  if (!raw) return null;
  const mapped = raw.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  return raw.includes(':') ? ipv6Prefix(raw) : raw;
}

/** Durable bucket for the caller's network (keyed hash, never the IP itself); null when unknown. */
export function ipBucket(req: Request, name: string): string | null {
  const ip = clientIp(req);
  if (!ip) return null;
  const key = process.env.RATE_LIMIT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'local-dev';
  return `${name}:ip:${createHmac('sha256', key).update(ip).digest('hex').slice(0, 32)}`;
}

/** Bucket used by hitUserLimit/refundUserLimit. */
function userLimitBucket(req: Request, user: { id: string; is_anonymous?: boolean }, name: string): string | null {
  return user.is_anonymous ? ipBucket(req, name) : `${name}:user:${user.id}`;
}

/**
 * Durable per-user limit. Anonymous demo accounts are free to create, so they count
 * per network instead, with room for a whole classroom or event on one Wi-Fi.
 */
export function hitUserLimit(
  req: Request, user: { id: string; is_anonymous?: boolean }, name: string, limit: number, windowSeconds: number,
): Promise<boolean> {
  return hitDurable(userLimitBucket(req, user, name), user.is_anonymous ? limit * 20 : limit, windowSeconds);
}

/** Gives back a hitUserLimit hit for an action that then failed. */
export function refundUserLimit(
  req: Request, user: { id: string; is_anonymous?: boolean }, name: string, windowSeconds: number,
): Promise<boolean> {
  return refundDurable(userLimitBucket(req, user, name), windowSeconds);
}

let lastErrorLog = 0;

/** Fails open (allows) if the database can't be reached: availability beats strictness here. */
export async function hitDurable(
  bucket: string | null, limit: number, windowSeconds: number, cost = 1,
): Promise<boolean> {
  if (!bucket) return true;
  const admin = createServiceRoleClient();
  if (!admin) return true;
  // A slow database must not stall the request: give up after 1.5 s and allow it.
  const { data, error } = await admin
    .rpc('rate_limit_hit', { p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds, p_cost: cost })
    .abortSignal(AbortSignal.timeout(1500));
  if (error) {
    if (Date.now() - lastErrorLog > 60_000) {
      lastErrorLog = Date.now();
      console.error('[rateLimit] durable check failed (limits are OFF)', error.code, error.message);
    }
    return true;
  }
  return data !== false;
}

/** Gives back a hit counted for an action that then failed, so failures never use up the allowance. */
export function refundDurable(bucket: string | null, windowSeconds: number): Promise<boolean> {
  return hitDurable(bucket, Number.MAX_SAFE_INTEGER, windowSeconds, -1);
}

/** Seconds until the current fixed window (aligned like rate_limit_hit's) resets. */
export function secondsToReset(windowSeconds: number): number {
  return Math.max(1, windowSeconds - (Math.floor(Date.now() / 1000) % windowSeconds));
}

export function tooManyRequests(windowSeconds: number): NextResponse {
  const retryAfterSeconds = secondsToReset(windowSeconds);
  return NextResponse.json(
    // valid/reason let the public /verify page say "try later" instead of "forged".
    { error: 'Too many requests', valid: false, reason: 'rate_limited' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  );
}
