// Server-only HMAC-SHA256 signing & verification for Mission Reports.
import crypto from 'node:crypto';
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

export function signMissionReport(payload: VerifiedMissionPayload): { token: string; sigShort: string } {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const fullSig = hmacHex(b64);
  // 24 hex chars (96 bits) keeps the QR code dense-free & fast to scan while being tamper-proof
  const sig = fullSig.slice(0, 24);
  return {
    token: `${b64}.${sig}`,
    sigShort: sig.slice(0, 8).toUpperCase(),
  };
}

export function verifyMissionReportToken(token: string):
  | { valid: true; sigShort: string; payload: VerifiedMissionPayload }
  | { valid: false; reason: 'malformed' | 'invalid_signature' } {
  const parts = (token || '').trim().split('.');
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
