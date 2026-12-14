// Fechas AIRAC y datos de la fuente oficial (AIP) que comparten el servidor
// y el navegador.

/** Fuente oficial que devuelve /api/notams cuando usa el respaldo del AIP. */
export interface AipBackupInfo {
  country: string;       // ISO 3166-1 alfa-2
  countryName: string;   // para mostrar
  authority: string;     // p. ej. AHAC
  airac: string;         // AAAA-MM-DD, fecha efectiva de la edición
  url: string;           // página oficial de ENR 5.1
  /** Texto propio cuando la fuente no es un AIP (p. ej. el visor UAS de la Aerocivil). */
  label?: string;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2025-03-20" (o "2025-03-20T12:00:00Z") → "20 mar 2025" */
export function formatAirac(airac: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(airac);
  if (!m) return airac;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/** "AIP Honduras · AIRAC 20 mar 2025" */
export function aipLabel(b: AipBackupInfo): string {
  if (b.label) return b.label;
  return `AIP ${b.countryName} · AIRAC ${formatAirac(b.airac)}`;
}
