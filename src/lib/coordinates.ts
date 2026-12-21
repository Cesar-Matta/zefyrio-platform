export type CoordinateFormat = 'decimal' | 'dms';
export type CoordinateAxis = 'lat' | 'lon';

export function parseCoordinate(value: string, axis: CoordinateAxis, format: CoordinateFormat): number | null {
  let text = value.trim().toUpperCase().replaceAll('−', '-').replaceAll(',', '.');
  const letters = text.match(/[NSEWO]/g) ?? [];
  if (letters.length > 1 || (letters[0] && !(axis === 'lat' ? ['N', 'S'] : ['E', 'W', 'O']).includes(letters[0]))) return null;
  const hemisphere = letters[0];
  if (hemisphere) text = text.replace(hemisphere, '').trim();
  let result: number;
  if (format === 'decimal') {
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(text)) return null;
    result = Number(text);
  } else {
    if (/[^\d+\-.\s°º'′"″:]/.test(text)) return null;
    const parts = text.replace(/[°º'′"″:]/g, ' ').trim().split(/\s+/);
    if (parts.length !== 3 || !/^[+-]?\d+$/.test(parts[0]) || !/^\d+$/.test(parts[1]) || !/^\d+(?:\.\d+)?$/.test(parts[2])) return null;
    const [degrees, minutes, seconds] = parts.map(Number);
    if (minutes >= 60 || seconds >= 60) return null;
    result = (Math.abs(degrees) + minutes / 60 + seconds / 3600) * (parts[0].startsWith('-') ? -1 : 1);
  }
  if (hemisphere) {
    const negative = ['S', 'W', 'O'].includes(hemisphere);
    if (text.startsWith('-') && !negative) return null;
    if (text.startsWith('+') && negative) return null;
    result = Math.abs(result) * (negative ? -1 : 1);
  }
  return Number.isFinite(result) && Math.abs(result) <= (axis === 'lat' ? 90 : 180) ? result : null;
}

export function formatCoordinate(value: number, axis: CoordinateAxis, format: CoordinateFormat): string {
  if (format === 'decimal') return value.toFixed(6);
  const total = Math.round(Math.abs(value) * 360000);
  const degrees = Math.floor(total / 360000);
  const minutes = Math.floor(total % 360000 / 6000);
  const seconds = (total % 6000 / 100).toFixed(2).padStart(5, '0');
  const hemisphere = axis === 'lat' ? value < 0 ? 'S' : 'N' : value < 0 ? 'W' : 'E';
  return `${degrees}° ${String(minutes).padStart(2, '0')}' ${seconds}" ${hemisphere}`;
}
