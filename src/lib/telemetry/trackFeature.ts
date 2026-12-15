// Lightweight fire-and-forget feature usage tracker (never blocks UI, ignores /admin).

export type TrackableFeature =
  | 'tab_vuelo'
  | 'tab_clima'
  | 'tab_mapa'
  | 'tab_bitacora'
  | 'tab_windy'
  | 'tool_profile'
  | 'tool_drones'
  | 'tool_batteries'
  | 'tool_spots'
  | 'tool_passport'
  | 'tool_carnet'
  | 'tool_courses'
  | 'tool_quotes'
  | 'tool_settings'
  | 'tool_support'
  | 'action_new_flight'
  | 'action_mission_pdf'
  | 'action_location_search'
  | 'onboarding_completed';

const lastSent = new Map<string, number>();

export function trackFeature(feature: TrackableFeature): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;
  const now = Date.now();
  const prev = lastSent.get(feature) ?? 0;
  if (now - prev < 20_000) return; // 20s dedupe per feature
  lastSent.set(feature, now);

  fetch('/api/telemetry/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ feature }),
    keepalive: true,
  }).catch(() => {});
}
