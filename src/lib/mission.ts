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
  /** Seconds the stopwatch was paused; they are not flight time. */
  pausedSeconds?: number;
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
  en?: { label: string; hint: string };
  pt?: { label: string; hint: string };
}

export const PREFLIGHT_ITEMS: ChecklistItem[] = [
  {
    id: 'airspace',
    label: 'Espacio aéreo y permisos',
    hint: 'Zonas restringidas, NOTAMs y autorización revisados',
    en: { label: 'Airspace & permits', hint: 'Restricted zones, NOTAMs and authorization checked' },
    pt: { label: 'Espaço aéreo e autorizações', hint: 'Zonas restritas, NOTAMs e autorização verificados' },
  },
  {
    id: 'weather',
    label: 'Clima y viento aptos',
    hint: 'Ráfagas, lluvia, visibilidad y Kp dentro de límites',
    en: { label: 'Weather & wind suitable', hint: 'Gusts, rain, visibility and Kp within limits' },
    pt: { label: 'Clima e vento adequados', hint: 'Rajadas, chuva, visibilidade e Kp dentro dos limites' },
  },
  {
    id: 'airframe',
    label: 'Estructura y hélices',
    hint: 'Brazos, hélices, motores y cámara sin holguras ni daños',
    en: { label: 'Airframe & propellers', hint: 'Arms, props, motors and camera undamaged and secure' },
    pt: { label: 'Estrutura e hélices', hint: 'Braços, hélices, motores e câmera sem folgas ou danos' },
  },
  {
    id: 'batteries',
    label: 'Baterías verificadas',
    hint: 'Carga completa, firmeza y sin hinchazón en dron y control',
    en: { label: 'Batteries verified', hint: 'Fully charged, latched firmly, no swelling on drone & RC' },
    pt: { label: 'Baterias verificadas', hint: 'Carga completa, bem travadas e sem estufamento no drone e controle' },
  },
  {
    id: 'storage',
    label: 'Memoria / tarjeta SD',
    hint: 'Tarjeta instalada con espacio suficiente',
    en: { label: 'Memory / SD card', hint: 'Card inserted with enough free space' },
    pt: { label: 'Memória / cartão SD', hint: 'Cartão inserido com espaço suficiente' },
  },
  {
    id: 'rth',
    label: 'RTH y punto Home',
    hint: 'Altura segura de retorno y señal GNSS lista',
    en: { label: 'RTH & Home point', hint: 'Safe return altitude set and GNSS lock ready' },
    pt: { label: 'RTH e ponto Home', hint: 'Altitude segura de retorno e sinal GNSS prontos' },
  },
  {
    id: 'area',
    label: 'Zona despejada',
    hint: 'Despegue libre de obstáculos, cables y personas',
    en: { label: 'Takeoff area clear', hint: 'Free of obstacles, wires and bystanders' },
    pt: { label: 'Área de decolagem livre', hint: 'Livre de obstáculos, fios e pessoas' },
  },
  {
    id: 'briefing',
    label: 'Briefing de seguridad',
    hint: 'Roles, comunicaciones y emergencia claros con el equipo',
    en: { label: 'Safety briefing', hint: 'Roles, comms and emergency plan clear with crew' },
    pt: { label: 'Briefing de segurança', hint: 'Funções, comunicação e emergência alinhados com a equipe' },
  },
];

/** Pre-flight items about the aircraft itself: all of them make the log's "dron revisado". */
export const DRONE_CHECKS = ['airframe', 'batteries', 'storage', 'rth'] as const;

export const POSTFLIGHT_ITEMS: ChecklistItem[] = [
  {
    id: 'airframe_post',
    label: 'Revisión post-vuelo',
    hint: 'Sin daños en hélices, chasis ni sobrecalentamiento',
    en: { label: 'Post-flight inspection', hint: 'No damage to props, frame or overheating' },
    pt: { label: 'Inspeção pós-voo', hint: 'Sem danos nas hélices, chassi ou superaquecimento' },
  },
  {
    id: 'batteries_post',
    label: 'Estado de baterías',
    hint: 'Nivel final y temperatura revisados antes de guardar',
    en: { label: 'Battery condition', hint: 'Final charge and temperature checked before storage' },
    pt: { label: 'Estado das baterias', hint: 'Nível final e temperatura verificados antes de guardar' },
  },
  {
    id: 'media_backup',
    label: 'Respaldo de archivos',
    hint: 'Fotos, videos y registros confirmados en memoria',
    en: { label: 'Media backup', hint: 'Photos, videos and flight logs confirmed on storage' },
    pt: { label: 'Backup de arquivos', hint: 'Fotos, vídeos e registros confirmados na memória' },
  },
  {
    id: 'area_clean',
    label: 'Área entregada limpia',
    hint: 'Zona despejada y sin afectaciones a terceros',
    en: { label: 'Site left clear', hint: 'Area clear with no impact to bystanders' },
    pt: { label: 'Área entregue limpa', hint: 'Local livre e sem impactos a terceiros' },
  },
  {
    id: 'log_review',
    label: 'Incidentes revisados',
    hint: 'Novedades, alertas o incidentes anotados',
    en: { label: 'Incidents reviewed', hint: 'Any alerts, anomalies or incidents logged' },
    pt: { label: 'Incidentes revisados', hint: 'Ocorrências, alertas ou incidentes anotados' },
  },
  {
    id: 'storage_pack',
    label: 'Equipo en transporte',
    hint: 'Dron apagado, protector de gimbal y estuche cerrado',
    en: { label: 'Gear packed', hint: 'Drone powered off, gimbal guard on and case closed' },
    pt: { label: 'Equipamento guardado', hint: 'Drone desligado, protetor do gimbal e case fechado' },
  },
];

export function localizeChecklistItem(it: ChecklistItem, locale: 'es' | 'en' | 'pt'): { label: string; hint: string } {
  if (locale === 'en' && it.en) return it.en;
  if (locale === 'pt' && it.pt) return it.pt;
  return { label: it.label, hint: it.hint };
}

export function countChecked(map: Record<string, boolean> | undefined, items: ChecklistItem[]): number {
  if (!map) return 0;
  return items.filter((it) => map[it.id] === true).length;
}
