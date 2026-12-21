import { unzipSync, strFromU8 } from 'fflate';
import { MAX_MISSION_POINTS, missionDistance, routeProblem, validPoint, type MissionPoint } from './missionPlanner';

export interface ImportedRoute { name: string; points: MissionPoint[] }
export class RouteImportError extends Error {
  constructor(public code: 'format' | 'size' | 'empty' | 'points' | 'radius' | 'xml') { super(code); }
}
const MAX_BYTES = 5 * 1024 * 1024;
const elements = (root: Document | Element, tag: string) => Array.from(root.getElementsByTagNameNS('*', tag));

function validated(name: string, points: MissionPoint[]): ImportedRoute {
  if (points.length < 2) throw new RouteImportError('empty');
  if (points.some(p => !validPoint(p))) throw new RouteImportError('points');
  // Only consecutive duplicates and an explicit closing home point are removed.
  // Other vertices are never simplified: narrow zone crossings must be preserved.
  const clean = points.filter((p, i) => i === 0 || missionDistance(p, points[i - 1]) > 0.00001);
  if (clean.length > 2 && missionDistance(clean[0], clean[clean.length - 1]) < 0.00001) clean.pop();
  if (clean.length < 2) throw new RouteImportError('empty');
  const issue = routeProblem(clean);
  if (issue) throw new RouteImportError(issue);
  return { name: name.trim().slice(0, 120), points: clean };
}

export function parseRouteXml(text: string, fileName: string): ImportedRoute[] {
  if (text.length > MAX_BYTES || /<!DOCTYPE|<!ENTITY/i.test(text)) throw new RouteImportError('size');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (elements(doc, 'parsererror').length) throw new RouteImportError('xml');
  const routes: ImportedRoute[] = [];
  const root = doc.documentElement.localName.toLowerCase();
  if (root === 'kml') {
    if (elements(doc, 'NetworkLink').length) throw new RouteImportError('format');
    const paths = [...elements(doc, 'LineString'), ...elements(doc, 'Polygon'), ...elements(doc, 'Track')];
    if (paths.length > 100) throw new RouteImportError('size');
    for (const [index, node] of paths.entries()) {
      let placemark: Element | null = node;
      while (placemark && placemark.localName !== 'Placemark') placemark = placemark.parentElement;
      const name = placemark ? elements(placemark, 'name')[0]?.textContent || fileName : fileName;
      const coordText = node.localName === 'Polygon'
        ? elements(elements(node, 'outerBoundaryIs')[0] ?? node, 'coordinates')[0]?.textContent
        : elements(node, 'coordinates')[0]?.textContent;
      const points = node.localName === 'Track'
        ? elements(node, 'coord').map(n => { const [lon, lat] = (n.textContent ?? '').trim().split(/\s+/).map(Number); return { lat, lon }; })
        : (coordText ?? '').trim().split(/\s+/).filter(Boolean).map(token => {
          const values = token.split(',');
          if (values.length < 2 || !values[0].trim() || !values[1].trim()) return { lat: NaN, lon: NaN };
          return { lat: Number(values[1]), lon: Number(values[0]) };
        });
      routes.push(validated(`${name}${paths.length > 1 ? ` · ${index + 1}` : ''}`, points));
    }
    if (!paths.length) {
      const points = elements(doc, 'Point').map(p => {
        const values = (elements(p, 'coordinates')[0]?.textContent ?? '').trim().split(',');
        return values.length >= 2 && values[0].trim() && values[1].trim() ? { lat: Number(values[1]), lon: Number(values[0]) } : { lat: NaN, lon: NaN };
      });
      if (points.length) routes.push(validated(fileName, points));
    }
  } else if (root === 'gpx') {
    const routesOrTracks = [...elements(doc, 'rte'), ...elements(doc, 'trkseg')];
    for (const [index, node] of routesOrTracks.entries()) {
      const nodes = elements(node, node.localName === 'rte' ? 'rtept' : 'trkpt');
      routes.push(validated(elements(node, 'name')[0]?.textContent || `${fileName} · ${index + 1}`, nodes.map(p => ({ lat: p.getAttribute('lat')?.trim() ? Number(p.getAttribute('lat')) : NaN, lon: p.getAttribute('lon')?.trim() ? Number(p.getAttribute('lon')) : NaN }))));
    }
  } else throw new RouteImportError('format');
  if (!routes.length) throw new RouteImportError('empty');
  return routes;
}

export function kmzDocuments(bytes: Uint8Array): { name: string; text: string }[] {
  if (bytes.length > MAX_BYTES) throw new RouteImportError('size');
  let total = 0, entries = 0;
  const files = unzipSync(bytes, { filter: file => {
    if (++entries > 2000) throw new RouteImportError('size');
    if (!/\.kml$/i.test(file.name)) return false;
    total += file.originalSize;
    if (total > MAX_BYTES || file.originalSize > MAX_BYTES || !Number.isSafeInteger(file.originalSize)) throw new RouteImportError('size');
    return true;
  } });
  return Object.entries(files).map(([name, data]) => ({ name, text: strFromU8(data) }));
}
export async function importMissionRoute(file: File): Promise<ImportedRoute[]> {
  if (file.size > MAX_BYTES) throw new RouteImportError('size');
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'kmz') {
    const docs = kmzDocuments(new Uint8Array(await file.arrayBuffer()));
    const routes = docs.flatMap(doc => parseRouteXml(doc.text, doc.name));
    if (!routes.length) throw new RouteImportError('empty');
    return routes;
  }
  if (extension !== 'kml' && extension !== 'gpx') throw new RouteImportError('format');
  return parseRouteXml(await file.text(), file.name);
}
