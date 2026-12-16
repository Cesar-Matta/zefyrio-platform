// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Cryptographic Mission Report Verification (HMAC-SHA256)
//
// Produces a tamper-evident verification token embedded in the Cover Page
// QR code of every Mission Report PDF. Any client or aviation authority
// scanning the QR opens /verify?t=<token> and gets instant confirmation
// that the report was issued by Zefyrio and has not been altered.
// ═══════════════════════════════════════════════════════════════════

export interface VerifiedMissionPayload {
  /** Official folio, assigned by the server per issued report, e.g. ZEF-20261215-1A2B3C4D (pre-2026-12-17: ZEF-20261215-8C95) */
  folio: string;
  /** ISO timestamp of flight takeoff */
  startedAt: string;
  /** ISO timestamp of flight landing (optional) */
  endedAt?: string;
  /** Place name */
  place: string;
  /** Formatted GPS coordinates */
  coords: string;
  /** Pilot in command */
  pilot: string;
  /** RPAS license summary */
  license: string;
  /** Aircraft / drone name + reg/serial */
  drone: string;
  /** Client / company */
  client?: string;
  /** Contract / work order */
  contract?: string;
  /** Formatted flight duration */
  duration: string;
  /** Max altitude string */
  maxAlt: string;
  /** Flights & batteries summary */
  flightsBat: string;
  /** Media captures summary */
  media: string;
  /** Weather snapshot summary */
  weather: string;
  /** Airspace verdict summary */
  airspace: string;
  /** Pre-flight risk level (BAJO / MEDIO / ALTO) */
  risk?: string;
  /** Mission radius in meters */
  radiusM?: number;
  /** Checklists completion summary, e.g. "Pre 8/8 · Post 6/6" */
  checklists: string;
  /** Whether any incident was reported */
  hasIncident: boolean;
  /** ISO timestamp when report was issued */
  issuedAt: string;
}
