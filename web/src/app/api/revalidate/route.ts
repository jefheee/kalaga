import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

const RevalidateBodySchema = z.object({
  paths: z
    .array(z.string().startsWith('/'))
    .min(1)
    .max(10)
    .default(['/', '/mapa', '/progresso', '/enciclopedia']),
});

function hasValidSecret(req: NextRequest): boolean {
  const expected = process.env.REVALIDATE_SECRET;
  const provided =
    req.headers.get('x-revalidate-secret') ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!expected || !provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!hasValidSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let paths = ['/', '/mapa', '/progresso', '/enciclopedia'];
  try {
    const body = await request.json();
    const parsed = RevalidateBodySchema.safeParse(body);
    if (parsed.success) {
      paths = parsed.data.paths;
    }
  } catch {
    // Allow empty body with default paths
  }

  for (const p of paths) {
    revalidatePath(p);
  }

  return NextResponse.json({ revalidated: true, paths });
}
