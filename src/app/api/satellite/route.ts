// Satellite cloud layers via RealEarth (SSEC / Univ. Wisconsin–Madison).
// Keyless Web-Mercator XYZ tiles covering BOTH Northern and Southern hemispheres:
//   - geocolor: GOES-19 Full Disk GeoColor (Americas N & S)
//   - ir:       Global Infrared Enhanced Tops (color-coded storm tops, worldwide N & S)
//   - vis:      Global Visible with transparent night (worldwide N & S)
import { NextRequest, NextResponse } from "next/server";

const PRODUCTS: Record<string, { id: string; attribution: string }> = {
  geocolor: { id: "G19-ABI-FD-geo-color", attribution: "GOES-19 GeoColor · NOAA/NESDIS · SSEC RealEarth" },
  ir:       { id: "globalir-ott",         attribution: "Global IR Enhanced · SSEC RealEarth" },
  vis:      { id: "globalvis-tsp",        attribution: "Global Visible · SSEC RealEarth" },
};
const TILE_HOST = "https://realearth.ssec.wisc.edu/api/image";

// "20260616.142022" -> ISO "2026-06-16T14:20:22Z"
function toIso(stamp: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})\.(\d{2})(\d{2})(\d{2})$/.exec(stamp);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}Z`;
}

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("product") ?? "geocolor";
  const spec = PRODUCTS[key] ?? PRODUCTS.geocolor;
  const PRODUCT = spec.id;

  try {
    const res = await fetch(
      `https://realearth.ssec.wisc.edu/api/times?products=${PRODUCT}`,
      { next: { revalidate: 300 } } // refresh latest frame at most every 5 min
    );

    let time: string | null = null;
    if (res.ok) {
      const data = (await res.json()) as Record<string, string[]>;
      const frames = data[PRODUCT];
      if (Array.isArray(frames) && frames.length) time = frames[frames.length - 1];
    }

    const products = time ? `${PRODUCT}.${time}` : PRODUCT;
    const urlTemplate = `${TILE_HOST}?products=${products}&x={x}&y={y}&z={z}`;

    return NextResponse.json({
      product: PRODUCT,
      time,
      iso: time ? toIso(time) : null,
      urlTemplate,
      attribution: spec.attribution,
    });
  } catch (err) {
    console.error("Satellite API error:", err);
    return NextResponse.json({
      product: PRODUCT,
      time: null,
      iso: null,
      urlTemplate: `${TILE_HOST}?products=${PRODUCT}&x={x}&y={y}&z={z}`,
      attribution: spec.attribution,
    });
  }
}
