// Mission data model and pre/post-flight checklists for Zefyrio Mission Reports.
// Stored inside FlightSessionRow.conditions.mission (JSONB) for zero-migration
// compatibility with both Supabase and offline localStorage.

export interface MissionData {
  // Flight order
  orderedBy?: string;
  company?: string;
  contractNumber?: string;
  missionSummary?: string;
  flightMethod?: string;

  // Mission timing / stopwatch milestones
  arrivedAt?: string;
  checklistStartedAt?: string;
  missionMinutes?: number;

  // Pre-flight & post-flight checklists
  preflightChecks?: Record<string, boolean>;
  postflightChecks?: Record<string, boolean>;

  // Execution & media counts
  flightsCount?: number;
  photosCount?: number;
  videosCount?: number;
  evidencePhotos?: string[];
  incidentPhotos?: string[];

  // Pre-flight Risk Matrix & Mission Area Radius
  missionRadiusM?: number;
  riskEnvironment?: 'rural' | 'suburban' | 'urban';
  riskCrowd?: 'none' | 'few' | 'crowd';
  riskComplexity?: 'vlos' | 'obstacles' | 'night';
  riskLevel?: 'BAJO' | 'MEDIO' | 'ALTO';

  // Imported drone log / photo metadata label
  importedFrom?: string;
}

export function computeRiskLevel(
  env?: 'rural' | 'suburban' | 'urban',
  crowd?: 'none' | 'few' | 'crowd',
  complexity?: 'vlos' | 'obstacles' | 'night',
): 'BAJO' | 'MEDIO' | 'ALTO' {
  const e = env === 'urban' ? 3 : env === 'suburban' ? 2 : 1;
  const c = crowd === 'crowd' ? 3 : crowd === 'few' ? 2 : 1;
  const x = complexity === 'night' ? 3 : complexity === 'obstacles' ? 2 : 1;
  const score = e + c + x; // 3..9
  if (score >= 7 || crowd === 'crowd') return 'ALTO';
  if (score >= 5) return 'MEDIO';
  return 'BAJO';
}

export interface ChecklistItem {
  id: string;
  label: string;
  hint: string;
}

export const PREFLIGHT_ITEMS: ChecklistItem[] = [
  { id: 'airspace', label: 'Espacio aéreo y permisos', hint: 'Zonas restringidas, NOTAMs y autorización revisados' },
  { id: 'weather',  label: 'Clima y viento aptos',     hint: 'Ráfagas, lluvia, visibilidad y Kp dentro de límites' },
  { id: 'airframe', label: 'Estructura y hélices',     hint: 'Brazos, hélices, motores y cámara sin holguras ni daños' },
  { id: 'batteries', label: 'Baterías verificadas',    hint: 'Carga completa, firmeza y sin hinchazón en dron y control' },
  { id: 'storage',  label: 'Memoria / tarjeta SD',     hint: 'Tarjeta instalada con espacio suficiente' },
  { id: 'rth',      label: 'RTH y punto Home',         hint: 'Altura segura de retorno y señal GNSS lista' },
  { id: 'area',     label: 'Zona despejada',           hint: 'Despegue libre de obstáculos, cables y personas' },
  { id: 'briefing', label: 'Briefing de seguridad',    hint: 'Roles, comunicaciones y emergencia claros con el equipo' },
];

/** Pre-flight items about the aircraft itself: all of them make the log's "dron revisado". */
export const DRONE_CHECKS = ['airframe', 'batteries', 'storage', 'rth'] as const;

export const POSTFLIGHT_ITEMS: ChecklistItem[] = [
  { id: 'airframe_post',  label: 'Revisión post-vuelo',   hint: 'Sin daños en hélices, chasis ni sobrecalentamiento' },
  { id: 'batteries_post', label: 'Estado de baterías',    hint: 'Nivel final y temperatura revisados antes de guardar' },
  { id: 'media_backup',   label: 'Respaldo de archivos',  hint: 'Fotos, videos y registros confirmados en memoria' },
  { id: 'area_clean',     label: 'Área entregada limpia', hint: 'Zona despejada y sin afectaciones a terceros' },
  { id: 'log_review',     label: 'Incidentes revisados',  hint: 'Novedades, alertas o incidentes anotados' },
  { id: 'storage_pack',   label: 'Equipo en transporte',  hint: 'Dron apagado, protector de gimbal y estuche cerrado' },
];

export function countChecked(map: Record<string, boolean> | undefined, items: ChecklistItem[]): number {
  if (!map) return 0;
  return items.filter((it) => map[it.id] === true).length;
}
