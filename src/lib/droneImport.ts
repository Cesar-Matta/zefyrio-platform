// Client-side parser for drone flight logs (.csv, .srt, .kml, .gpx) and
// JPEG EXIF metadata (photo count, GPS coordinates, altitude, camera/drone).
// Runs 100% locally in the browser — zero dependencies, zero server uploads.

export interface DroneImportResult {
  sourceLabel: string;
  startedAt?: string;       // ISO
  endedAt?: string;         // ISO
  lat?: number;
  lon?: number;
  maxAltitudeFt?: number;
  batteryEndPct?: number;
  photosCount?: number;
  droneHint?: string;
  summary: string;
}

const M_TO_FT = 3.28084;

function validCoord(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (Math.abs(lat) > 0.001 || Math.abs(lon) > 0.001);
}

function parseDateFlexible(raw: string, utc = false): Date | null {
  const s = raw.trim();
  if (!s) return null;
  // EXIF style "2026:12:14 10:25:00"
  const exif = /^(\d{4}):(\d{2}):(\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (exif) {
    const d = new Date(`${exif[1]}-${exif[2]}-${exif[3]}T${exif[4]}:${exif[5]}:${exif[6]}${utc ? 'Z' : ''}`);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  // Standard "YYYY-MM-DD HH:MM:SS" or ISO
  let norm = s.replace(/\//g, '-').replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T');
  // Without an offset JavaScript reads local time, which shifts a UTC column by the pilot's zone.
  if (utc && /T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(norm)) norm += 'Z';
  const d = new Date(norm);
  return Number.isFinite(d.getTime()) ? d : null;
}

// ─── CSV parser (DJI / AirData / Litchi / Autel) ─────────────────────────────
function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === sep && !inQ) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvFlightLog(text: string, fileName: string): DroneImportResult | null {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const headers = splitCsvLine(lines[0], sep).map((h) => h.toLowerCase().replace(/^"|"$/g, ''));

  const findCol = (patterns: RegExp[], exclude?: RegExp) => {
    // Pattern order is preference order (the first pattern that matches any header wins).
    for (const p of patterns) {
      const i = headers.findIndex((h) => p.test(h) && !(exclude && exclude.test(h)));
      if (i !== -1) return i;
    }
    return -1;
  };
  // Height above sea level is not the drone's flight height.
  const SEA = /sea|msl|abs|asl|ellipsoid/;
  const latIdx = findCol([/^latitude$/, /^lat$/, /osd\.latitude/, /gps.*lat/]);
  const lonIdx = findCol([/^longitude$/, /^lon$/, /^lng$/, /osd\.longitude/, /gps.*lon/]);
  const altFtIdx = findCol([/height_above_takeoff\(feet\)/, /height.*f(ee)?t/, /altitude.*f(ee)?t/, /alt.*feet/], SEA);
  const altMIdx = findCol([/height_above_takeoff/, /rel_alt/, /osd\.height/, /height.*m\b/, /altitude.*m\b/, /^height$/], SEA);
  const timeMsIdx = findCol([/time\(millisecond\)/, /time_ms/, /elapsed.*ms/, /flytime/]);
  const dateIdx = findCol([/datetime/, /timestamp/, /custom\.datetime/, /date.*utc/, /^time$/]);
  const dateUtc = dateIdx >= 0 && /utc/.test(headers[dateIdx]);
  const batIdx = findCol([/battery_percent/, /osd\.battery/, /battery.*%/, /battery.*level/, /^battery$/]);

  if (latIdx === -1 && altFtIdx === -1 && altMIdx === -1 && timeMsIdx === -1 && dateIdx === -1) return null;

  let firstLat: number | undefined;
  let firstLon: number | undefined;
  let maxAltFt = -Infinity;
  let minMs = Infinity;
  let maxMs = -Infinity;
  let firstDate: Date | null = null;
  let lastDate: Date | null = null;
  let lastBat: number | undefined;

  // Sample rows if CSV is huge (AirData 10 Hz logs can have 20k+ rows)
  const step = Math.max(1, Math.floor((lines.length - 1) / 3000));
  for (let i = 1; i < lines.length; i += step) {
    const cols = splitCsvLine(lines[i], sep);
    if (latIdx >= 0 && lonIdx >= 0 && firstLat === undefined) {
      const la = parseFloat(cols[latIdx] ?? '');
      const lo = parseFloat(cols[lonIdx] ?? '');
      if (validCoord(la, lo)) { firstLat = la; firstLon = lo; }
    }
    if (altFtIdx >= 0) {
      const v = parseFloat(cols[altFtIdx] ?? '');
      if (Number.isFinite(v) && v >= 0 && v < 20000) maxAltFt = Math.max(maxAltFt, v);
    } else if (altMIdx >= 0) {
      const v = parseFloat(cols[altMIdx] ?? '');
      if (Number.isFinite(v) && v >= 0 && v < 6000) maxAltFt = Math.max(maxAltFt, v * M_TO_FT);
    }
    if (timeMsIdx >= 0) {
      const v = parseFloat(cols[timeMsIdx] ?? '');
      if (Number.isFinite(v) && v >= 0) { minMs = Math.min(minMs, v); maxMs = Math.max(maxMs, v); }
    }
    if (dateIdx >= 0) {
      const d = parseDateFlexible(cols[dateIdx] ?? '', dateUtc);
      if (d) {
        if (!firstDate || d < firstDate) firstDate = d;
        if (!lastDate || d > lastDate) lastDate = d;
      }
    }
    if (batIdx >= 0) {
      const b = parseFloat((cols[batIdx] ?? '').replace('%', ''));
      if (Number.isFinite(b) && b >= 0 && b <= 100) lastBat = Math.round(b);
    }
  }

  const startedAt = firstDate?.toISOString();
  let endedAt = lastDate?.toISOString();
  if (firstDate && (!lastDate || lastDate.getTime() <= firstDate.getTime()) && Number.isFinite(maxMs - minMs) && maxMs > minMs) {
    const durMs = maxMs > 100000 ? (maxMs - minMs) : (maxMs - minMs) * 1000;
    endedAt = new Date(firstDate.getTime() + durMs).toISOString();
  }

  return buildResult({
    sourceLabel: fileName,
    startedAt,
    endedAt,
    lat: firstLat,
    lon: firstLon,
    maxAltitudeFt: Number.isFinite(maxAltFt) && maxAltFt > 0 ? Math.round(maxAltFt) : undefined,
    batteryEndPct: lastBat,
  });
}

// ─── DJI .SRT video subtitle telemetry parser ────────────────────────────────
export function parseSrtFlightLog(text: string, fileName: string): DroneImportResult | null {
  let firstLat: number | undefined;
  let firstLon: number | undefined;
  let maxAltFt = -Infinity;
  let firstDate: Date | null = null;
  let lastDate: Date | null = null;

  const latRe = /latitude\s*[:=]\s*(-?\d+\.\d+)/gi;
  const lonRe = /longitude\s*[:=]\s*(-?\d+\.\d+)/gi;
  const relAltRe = /rel_alt\s*[:=]\s*(-?\d+(?:\.\d+)?)/gi;
  const dateRe = /\b(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})/g;

  const latM = latRe.exec(text);
  const lonM = lonRe.exec(text);
  if (latM && lonM) {
    const la = parseFloat(latM[1]);
    const lo = parseFloat(lonM[1]);
    if (validCoord(la, lo)) { firstLat = la; firstLon = lo; }
  }
  let m: RegExpExecArray | null;
  let maxRelFt = -Infinity;
  while ((m = relAltRe.exec(text)) !== null) {
    const v = parseFloat(m[1]);
    if (Number.isFinite(v) && v >= 0 && v < 6000) maxRelFt = Math.max(maxRelFt, v * M_TO_FT);
  }
  // abs_alt is above sea level: without rel_alt the height stays empty.
  if (Number.isFinite(maxRelFt)) maxAltFt = maxRelFt;
  while ((m = dateRe.exec(text)) !== null) {
    const d = parseDateFlexible(m[1]);
    if (d) {
      if (!firstDate || d < firstDate) firstDate = d;
      if (!lastDate || d > lastDate) lastDate = d;
    }
  }

  if (firstLat === undefined && !Number.isFinite(maxAltFt) && !firstDate) return null;
  return buildResult({
    sourceLabel: fileName,
    startedAt: firstDate?.toISOString(),
    endedAt: lastDate && firstDate && lastDate > firstDate ? lastDate.toISOString() : undefined,
    lat: firstLat,
    lon: firstLon,
    maxAltitudeFt: Number.isFinite(maxAltFt) && maxAltFt > 0 ? Math.round(maxAltFt) : undefined,
  });
}

// ─── KML & GPX parser ────────────────────────────────────────────────────────
export function parseXmlTrack(text: string, fileName: string): DroneImportResult | null {
  let firstLat: number | undefined;
  let firstLon: number | undefined;
  let maxAltM = -Infinity;
  let startAltM: number | undefined;
  let firstDate: Date | null = null;
  let lastDate: Date | null = null;

  // GPX <trkpt lat=".." lon="..">
  const trkRe = /<trkpt[^>]*lat=["'](-?\d+\.\d+)["'][^>]*lon=["'](-?\d+\.\d+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = trkRe.exec(text)) !== null) {
    const la = parseFloat(m[1]);
    const lo = parseFloat(m[2]);
    if (firstLat === undefined && validCoord(la, lo)) { firstLat = la; firstLon = lo; }
  }
  // Heights only from the flown track: planned routes (<rtept>) and waypoints
  // (<wpt>) are not where the drone flew.
  const ptRe = /<trkpt\b[^>]*>([\s\S]*?)<\/trkpt>/gi;
  while ((m = ptRe.exec(text)) !== null) {
    const ele = /<ele>(-?\d+(?:\.\d+)?)<\/ele>/i.exec(m[1]);
    const v = ele ? parseFloat(ele[1]) : NaN;
    if (Number.isFinite(v) && v >= -500 && v < 9000) { startAltM ??= v; maxAltM = Math.max(maxAltM, v); }
  }
  let relativeHeights = false;

  // KML <coordinates>lon,lat[,alt] ...</coordinates>
  const coordBlockRe = /<coordinates>([\s\S]*?)<\/coordinates>/gi;
  while ((m = coordBlockRe.exec(text)) !== null) {
    for (const token of m[1].trim().split(/\s+/)) {
      const parts = token.split(',').map(Number);
      if (parts.length >= 2 && firstLat === undefined && validCoord(parts[1], parts[0])) {
        firstLat = parts[1];
        firstLon = parts[0];
      }
    }
  }
  // KML heights only from the flown line (a Placemark Point can come first),
  // and only when its altitudeMode says what they mean: relativeToGround is
  // already a height, absolute is above sea level, and the default
  // (clampToGround) ignores the value.
  const lineRe = /<LineString\b([\s\S]*?)<\/LineString>/gi;
  while ((m = lineRe.exec(text)) !== null) {
    const mode = /<(?:gx:)?altitudeMode>\s*(\w+)\s*</i.exec(m[1])?.[1] ?? '';
    const coords = /<coordinates>([\s\S]*?)<\/coordinates>/i.exec(m[1])?.[1];
    if (!coords || !/^(absolute|relativeToGround)$/.test(mode)) continue;
    if (mode === 'relativeToGround') relativeHeights = true;
    for (const token of coords.trim().split(/\s+/)) {
      const z = Number(token.split(',')[2]);
      if (Number.isFinite(z) && z >= -500 && z < 9000) { startAltM ??= z; maxAltM = Math.max(maxAltM, z); }
    }
  }

  const timeRe = /<(?:time|when)>([^<]+)<\/(?:time|when)>/gi;
  while ((m = timeRe.exec(text)) !== null) {
    const d = parseDateFlexible(m[1]);
    if (d) {
      if (!firstDate || d < firstDate) firstDate = d;
      if (!lastDate || d > lastDate) lastDate = d;
    }
  }

  if (firstLat === undefined && !Number.isFinite(maxAltM) && !firstDate) return null;
  // Track elevations are above sea level; the flight height is the climb over the first point (takeoff).
  const climbM = relativeHeights ? maxAltM : startAltM !== undefined && Number.isFinite(maxAltM) ? maxAltM - startAltM : NaN;
  return buildResult({
    sourceLabel: fileName,
    startedAt: firstDate?.toISOString(),
    endedAt: lastDate && firstDate && lastDate > firstDate ? lastDate.toISOString() : undefined,
    lat: firstLat,
    lon: firstLon,
    maxAltitudeFt: Number.isFinite(climbM) && climbM > 0 ? Math.round(climbM * M_TO_FT) : undefined,
  });
}

// ─── Minimal binary JPEG EXIF reader (GPS, model, date) ──────────────────────
function readJpegExif(buf: ArrayBuffer): { lat?: number; lon?: number; date?: Date; model?: string } {
  const view = new DataView(buf);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return {};
  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      const len = view.getUint16(offset, false);
      const start = offset + 2;
      if (start + 6 > view.byteLength) return {};
      // "Exif\0\0"
      if (view.getUint32(start, false) !== 0x45786966) { offset += len; continue; }
      const tiff = start + 6;
      const le = view.getUint16(tiff, false) === 0x4949;
      const ifd0 = tiff + view.getUint32(tiff + 4, le);
      const readStr = (pos: number, count: number) => {
        let s = '';
        for (let i = 0; i < count && pos + i < view.byteLength; i++) {
          const c = view.getUint8(pos + i);
          if (c === 0) break;
          s += String.fromCharCode(c);
        }
        return s.trim();
      };
      const readRat = (pos: number) => {
        if (pos + 8 > view.byteLength) return NaN;
        const num = view.getUint32(pos, le);
        const den = view.getUint32(pos + 4, le);
        return den ? num / den : NaN;
      };
      const parseIfd = (base: number) => {
        const tags = new Map<number, { type: number; count: number; valPos: number; val: number }>();
        if (base + 2 > view.byteLength) return tags;
        const n = view.getUint16(base, le);
        for (let i = 0; i < n; i++) {
          const e = base + 2 + i * 12;
          if (e + 12 > view.byteLength) break;
          const tag = view.getUint16(e, le);
          const type = view.getUint16(e + 2, le);
          const count = view.getUint32(e + 4, le);
          const valOffset = view.getUint32(e + 8, le);
          const byteSizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 };
          const totalBytes = count * (byteSizes[type] ?? 1);
          const valPos = totalBytes > 4 ? tiff + valOffset : e + 8;
          tags.set(tag, { type, count, valPos, val: valOffset });
        }
        return tags;
      };

      const root = parseIfd(ifd0);
      const out: { lat?: number; lon?: number; date?: Date; model?: string } = {};
      const makeTag = root.get(0x010f);
      const modelTag = root.get(0x0110);
      const make = makeTag ? readStr(makeTag.valPos, makeTag.count) : '';
      const model = modelTag ? readStr(modelTag.valPos, modelTag.count) : '';
      if (make || model) out.model = [make, model].filter(Boolean).join(' ').trim();

      const dtTag = root.get(0x0132);
      if (dtTag) out.date = parseDateFlexible(readStr(dtTag.valPos, dtTag.count)) ?? undefined;

      const exifPtr = root.get(0x8769);
      if (exifPtr) {
        const exifIfd = parseIfd(tiff + exifPtr.val);
        const orig = exifIfd.get(0x9003);
        if (orig) out.date = parseDateFlexible(readStr(orig.valPos, orig.count)) ?? out.date;
      }

      const gpsPtr = root.get(0x8825);
      if (gpsPtr) {
        const gps = parseIfd(tiff + gpsPtr.val);
        const latRef = gps.get(1) ? readStr(gps.get(1)!.valPos, gps.get(1)!.count) : 'N';
        const latTag = gps.get(2);
        const lonRef = gps.get(3) ? readStr(gps.get(3)!.valPos, gps.get(3)!.count) : 'E';
        const lonTag = gps.get(4);
        if (latTag && lonTag && latTag.count >= 3 && lonTag.count >= 3) {
          const la = readRat(latTag.valPos) + readRat(latTag.valPos + 8) / 60 + readRat(latTag.valPos + 16) / 3600;
          const lo = readRat(lonTag.valPos) + readRat(lonTag.valPos + 8) / 60 + readRat(lonTag.valPos + 16) / 3600;
          const sLa = latRef === 'S' ? -la : la;
          const sLo = lonRef === 'W' ? -lo : lo;
          if (validCoord(sLa, sLo)) { out.lat = sLa; out.lon = sLo; }
        }
      }
      return out;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else {
      if (offset + 2 > view.byteLength) break;
      offset += view.getUint16(offset, false);
    }
  }
  return {};
}

function buildResult(partial: Omit<DroneImportResult, 'summary'>): DroneImportResult {
  const parts: string[] = [];
  if (partial.photosCount) parts.push(`${partial.photosCount} ${partial.photosCount === 1 ? 'foto' : 'fotos'}`);
  if (partial.startedAt && partial.endedAt) {
    const mins = Math.max(1, Math.round((Date.parse(partial.endedAt) - Date.parse(partial.startedAt)) / 60000));
    parts.push(`${mins} min`);
  }
  if (partial.maxAltitudeFt) parts.push(`altura máx. ${partial.maxAltitudeFt} ft`);
  if (partial.batteryEndPct != null) parts.push(`batería final ${partial.batteryEndPct} %`);
  if (partial.lat != null && partial.lon != null) parts.push('coordenadas GPS');
  if (partial.droneHint) parts.push(partial.droneHint);
  return {
    ...partial,
    summary: parts.length ? `Importado (${partial.sourceLabel}): ${parts.join(' · ')}.` : `Archivo leído (${partial.sourceLabel}).`,
  };
}

/** Parses one drone log file (.csv, .srt, .kml, .gpx) or a batch of mission photos (.jpg/.jpeg). */
export async function importDroneFiles(files: FileList | File[]): Promise<DroneImportResult | null> {
  const list = Array.from(files);
  if (!list.length) return null;

  const images = list.filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f.name) || f.type.startsWith('image/'));
  if (images.length > 0) {
    let lat: number | undefined;
    let lon: number | undefined;
    let maxAltM = -Infinity;
    let firstDate: Date | null = null;
    let lastDate: Date | null = null;
    let model: string | undefined;

    // Inspect up to 25 JPEGs for EXIF (keeps mobile instant even if pilot picks 100 photos).
    for (const img of images.slice(0, 25)) {
      if (!/\.jpe?g$/i.test(img.name) && img.type !== 'image/jpeg') continue;
      try {
        const slice = await img.slice(0, 128 * 1024).arrayBuffer();
        const ex = readJpegExif(slice);
        if (lat === undefined && ex.lat != null && ex.lon != null) { lat = ex.lat; lon = ex.lon; }
        // EXIF GPSAltitude is above sea level; DJI's XMP RelativeAltitude is height over takeoff.
        const rel = /RelativeAltitude\s*=\s*"?([+-]?\d+(?:\.\d+)?)/.exec(new TextDecoder('latin1').decode(slice));
        const relM = rel ? parseFloat(rel[1]) : NaN;
        if (Number.isFinite(relM) && relM >= 0 && relM < 6000) maxAltM = Math.max(maxAltM, relM);
        if (ex.model && !model) model = ex.model;
        if (ex.date) {
          if (!firstDate || ex.date < firstDate) firstDate = ex.date;
          if (!lastDate || ex.date > lastDate) lastDate = ex.date;
        }
      } catch { /* ignore unreadable EXIF */ }
    }

    return buildResult({
      sourceLabel: `${images.length} ${images.length === 1 ? 'foto' : 'fotos'}`,
      photosCount: images.length,
      startedAt: firstDate?.toISOString(),
      endedAt: lastDate && firstDate && lastDate > firstDate ? lastDate.toISOString() : undefined,
      lat,
      lon,
      maxAltitudeFt: Number.isFinite(maxAltM) && maxAltM > 0 ? Math.round(maxAltM * M_TO_FT) : undefined,
      droneHint: model,
    });
  }

  const file = list[0];
  const text = await file.text();
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext === 'csv' || ext === 'txt') return parseCsvFlightLog(text, file.name);
  if (ext === 'srt') return parseSrtFlightLog(text, file.name);
  if (ext === 'kml' || ext === 'gpx') return parseXmlTrack(text, file.name);
  return null;
}
