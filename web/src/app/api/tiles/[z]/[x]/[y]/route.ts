import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse, type NextRequest } from 'next/server';

// 1x1 PNG filled with #2C67A4 (gtadb open sea ocean color) so empty sea tiles return 200 OK with zero 404 noise
const OCEAN_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mMs6ljzHwAFegKMMW2h0wAAAABJRU5ErkJggg==',
  'base64',
);

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ z: string; x: string; y: string }> },
) {
  const { z: zRaw, x: xRaw, y: yRaw } = await context.params;
  const mapZoom = Number(zRaw);
  const tx = Number(xRaw);
  const ty = Number(yRaw.replace(/\.\w+$/, ''));

  const gz = mapZoom - 2;
  if (
    !Number.isInteger(gz) ||
    gz < 0 ||
    gz > 6 ||
    !Number.isInteger(tx) ||
    !Number.isInteger(ty) ||
    tx < 0 ||
    ty < 0
  ) {
    return new NextResponse(OCEAN_PIXEL_PNG, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  const fileName = `${gz},${ty},${tx}.jpg`;
  const localPath = path.join(
    process.cwd(),
    'public',
    'tiles',
    'day',
    String(gz),
    fileName,
  );

  try {
    const fileBuf = await fs.readFile(localPath);
    return new NextResponse(fileBuf, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    // Fallback to Supabase Storage public bucket for z <= 4 when deployed on Vercel
    const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supaUrl && gz <= 4) {
      try {
        const remote = await fetch(
          `${supaUrl}/storage/v1/object/public/map-tiles/day/${gz}/${fileName}`,
          { next: { revalidate: 86400 } },
        );
        if (remote.ok) {
          const buf = Buffer.from(await remote.arrayBuffer());
          return new NextResponse(buf, {
            status: 200,
            headers: {
              'Content-Type': 'image/jpeg',
              'Cache-Control': 'public, max-age=31536000, immutable',
            },
          });
        }
      } catch {
        // Fall through to ocean pixel
      }
    }

    return new NextResponse(OCEAN_PIXEL_PNG, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }
}
