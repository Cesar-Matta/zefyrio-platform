// Formats the 3-hour Kp block in the viewer's local time, e.g. "Hoy 15:00–18:00".
export function formatKpBlock(iso: string, now: Date = new Date()): string {
  const start = new Date(iso);
  if (Number.isNaN(start.getTime())) return '';
  const end = new Date(start.getTime() + 3 * 3600 * 1000);
  const hm = (d: Date) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false });
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);
  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000);
  const day = sameDay(start, now) ? 'Hoy'
    : sameDay(start, tomorrow) ? 'Mañana'
    : sameDay(start, yesterday) ? 'Ayer'
    : start.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
  return `${day} ${hm(start)}–${hm(end)}`;
}

export const KP_KIND_LABEL: Record<string, string> = {
  observed: 'Medido',
  estimated: 'Estimado',
  predicted: 'Pronóstico',
};
