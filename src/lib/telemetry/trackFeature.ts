// Lightweight fire-and-forget feature usage tracker (feeds both feature_events & live activity_logs).

export type TrackableFeature =
  | 'tab_inicio'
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

const FEATURE_ACTION_NAMES: Record<TrackableFeature, string> = {
  tab_inicio: 'Abrió pantalla Inicio',
  tab_vuelo: 'Abrió pestaña Vuelo',
  tab_clima: 'Abrió pestaña Clima',
  tab_mapa: 'Abrió pestaña Mapa',
  tab_bitacora: 'Abrió pestaña Bitácora',
  tab_windy: 'Activó modo Viento (Windy)',
  tool_profile: 'Abrió Mi Perfil',
  tool_drones: 'Abrió Mis Drones',
  tool_batteries: 'Abrió Baterías y Mantenimiento',
  tool_spots: 'Abrió Mis Spots',
  tool_passport: 'Abrió Pasaporte de Piloto',
  tool_carnet: 'Abrió Carnet de Inspección',
  tool_courses: 'Abrió Cursos / Hoja de Vida',
  tool_quotes: 'Abrió Cotizador',
  tool_settings: 'Abrió Configuración y Límites',
  tool_support: 'Abrió Contacto y Soporte',
  action_new_flight: 'Registró nuevo vuelo',
  action_mission_pdf: 'Generó Reporte PDF',
  action_location_search: 'Abrió Buscador de Lugares',
  onboarding_completed: 'Completó perfil inicial (país/nombre)',
};

const lastSent = new Map<string, number>();

export function trackFeature(feature: TrackableFeature): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;
  const now = Date.now();
  const prev = lastSent.get(feature) ?? 0;
  if (now - prev < 20_000) return;
  lastSent.set(feature, now);

  fetch('/api/telemetry/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ feature }),
    keepalive: true,
  }).catch(() => {});

  fetch('/api/telemetry/activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventType: 'feature',
      action: FEATURE_ACTION_NAMES[feature] ?? feature,
      route: window.location.pathname || '/',
    }),
    keepalive: true,
  }).catch(() => {});
}
