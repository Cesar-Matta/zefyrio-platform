// Teselas de la carta aeronáutica de OpenAIP. Pasan por aquí para que la
// clave no llegue al navegador; la CDN de Vercel guarda cada tesela un día.
import { NextResponse } from 'next/server';

// Highest zoom checked to answer (Bogotá, diciembre 2026); the map scales it beyond.
const MAX_ZOOM = 16;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ z: string; x: string; y: string }> },
) {
  const { z, x, y } = await params;
  const [zi, xi, yi] = [z, x, y].map((v) => (/^\d+$/.test(v) ? Number(v) : -1));
  if (zi < 0 || zi > MAX_ZOOM || xi < 0 || yi < 0 || xi >= 2 ** zi || yi >= 2 ** zi) {
    return new NextResponse(null, { status: 400 });
  }
  const apiKey = process.env.OPENAIP_API_KEY;
  if (!apiKey) return new NextResponse(null, { status: 503 });

  try {
    const res = await fetch(`https://api.tiles.openaip.net/api/data/openaip/${zi}/${xi}/${yi}.png`, {
      headers: { 'x-openaip-api-key': apiKey },
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store', // la CDN guarda la respuesta; no hace falta duplicarla
    });
    if (!res.ok) return new NextResponse(null, { status: res.status === 404 ? 404 : 502 });
    return new NextResponse(await res.arrayBuffer(), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return new NextResponse(null, { status: 504 });
  }
}
