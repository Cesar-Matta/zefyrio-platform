// Server-only HMAC-SHA256 signing & verification for Mission Reports.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type { VerifiedMissionPayload } from './reportVerify';

function getSecret(): string {
  // Uses dedicated env secret in production, falling back to Supabase service key or deterministic server secret
  return (
    process.env.REPORT_VERIFY_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'zefyrio-rpas-report-verify-v1'
  );
}

function hmacHex(data: string): string {
  return crypto.createHmac('sha256', getSecret()).update(data).digest('hex');
}

const isPlaceholder = (v?: string) => !v || v === '—' || v === '-';

function compactPayload(p: VerifiedMissionPayload): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {
    f: p.folio,
    s: p.startedAt,
  };
  if (!isPlaceholder(p.endedAt)) out.e = p.endedAt!;
  if (!isPlaceholder(p.place)) out.p = p.place;
  if (!isPlaceholder(p.coords)) out.c = p.coords;
  if (!isPlaceholder(p.pilot)) out.pi = p.pilot;
  if (!isPlaceholder(p.license)) out.l = p.license;
  if (!isPlaceholder(p.drone)) out.d = p.drone;
  if (!isPlaceholder(p.client)) out.cl = p.client!;
  if (!isPlaceholder(p.contract)) out.ct = p.contract!;
  if (!isPlaceholder(p.duration)) out.du = p.duration;
  if (!isPlaceholder(p.maxAlt)) out.ma = p.maxAlt;
  if (!isPlaceholder(p.flightsBat)) out.fb = p.flightsBat;
  if (!isPlaceholder(p.media)) out.md = p.media;
  if (!isPlaceholder(p.weather)) out.w = p.weather.slice(0, 120);
  if (!isPlaceholder(p.airspace)) out.a = p.airspace.slice(0, 100);
  if (!isPlaceholder(p.risk)) out.r = p.risk!;
  if (typeof p.radiusM === 'number' && Number.isFinite(p.radiusM)) out.rm = Math.round(p.radiusM);
  if (!isPlaceholder(p.checklists)) out.ch = p.checklists;
  if (p.hasIncident) out.hi = true;
  if (!isPlaceholder(p.issuedAt)) out.ia = p.issuedAt;
  return out;
}

function expandPayload(c: Record<string, unknown>): VerifiedMissionPayload {
  const str = (k: string, fallback = '—') => (typeof c[k] === 'string' && c[k] ? (c[k] as string) : fallback);
  return {
    folio: str('f', ''),
    startedAt: str('s', ''),
    ...(typeof c.e === 'string' && c.e ? { endedAt: c.e } : {}),
    place: str('p', ''),
    coords: str('c', ''),
    pilot: str('pi', ''),
    license: str('l', ''),
    drone: str('d', ''),
    ...(typeof c.cl === 'string' && c.cl ? { client: c.cl } : {}),
    ...(typeof c.ct === 'string' && c.ct ? { contract: c.ct } : {}),
    duration: str('du'),
    maxAlt: str('ma'),
    flightsBat: str('fb'),
    media: str('md'),
    weather: str('w'),
    airspace: str('a'),
    ...(typeof c.r === 'string' && c.r ? { risk: c.r } : {}),
    ...(typeof c.rm === 'number' && Number.isFinite(c.rm) ? { radiusM: c.rm } : {}),
    checklists: str('ch'),
    hasIncident: Boolean(c.hi),
    issuedAt: str('ia', ''),
  };
}

export function signMissionReport(payload: VerifiedMissionPayload): { token: string; sigShort: string } {
  // v2: compact keys + raw deflate cuts QR payload ~70% so the QR code stays low-density and scans instantly
  const compactJson = JSON.stringify(compactPayload(payload));
  const compressed = zlib.deflateRawSync(Buffer.from(compactJson, 'utf8'), { level: 9 }).toString('base64url');
  const fullSig = hmacHex(`z.${compressed}`);
  const sig = fullSig.slice(0, 16);
  return {
    token: `z.${compressed}.${sig}`,
    sigShort: sig.slice(0, 8).toUpperCase(),
  };
}

export function verifyMissionReportToken(token: string):
  | { valid: true; sigShort: string; payload: VerifiedMissionPayload }
  | { valid: false; reason: 'malformed' | 'invalid_signature' } {
  const parts = (token || '').trim().split('.');

  // v2 compressed format: z.<deflateRawBase64Url>.<16hexSig>
  if (parts.length === 3 && parts[0] === 'z' && parts[1] && parts[2]) {
    const [, compressed, sig] = parts;
    const expected = hmacHex(`z.${compressed}`).slice(0, 16);
    if (sig.length !== expected.length) {
      return { valid: false, reason: 'invalid_signature' };
    }
    if (!crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'))) {
      return { valid: false, reason: 'invalid_signature' };
    }
    try {
      const json = zlib.inflateRawSync(Buffer.from(compressed, 'base64url')).toString('utf8');
      const payload = expandPayload(JSON.parse(json) as Record<string, unknown>);
      if (!payload?.folio || !payload?.startedAt) {
        return { valid: false, reason: 'malformed' };
      }
      return { valid: true, sigShort: sig.slice(0, 8).toUpperCase(), payload };
    } catch {
      return { valid: false, reason: 'malformed' };
    }
  }

  // Legacy v1 uncompressed format: <base64url>.<24hexSig>
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'malformed' };
  }
  const [b64, sig] = parts;
  const expected = hmacHex(b64).slice(0, 24);
  if (sig.length !== expected.length) {
    return { valid: false, reason: 'invalid_signature' };
  }
  const ok = crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'));
  if (!ok) {
    return { valid: false, reason: 'invalid_signature' };
  }
  try {
    const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as VerifiedMissionPayload;
    if (!payload?.folio || !payload?.startedAt) {
      return { valid: false, reason: 'malformed' };
    }
    return { valid: true, sigShort: sig.slice(0, 8).toUpperCase(), payload };
  } catch {
    return { valid: false, reason: 'malformed' };
  }
}
