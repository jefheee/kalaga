import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const FORGE9 = path.join(
  REPO_ROOT,
  'tools',
  'vendor',
  're',
  'forge9',
  'target',
  'release',
  'forge9.exe',
);
const DUMP_DIR =
  process.env.GTA6_DUMP_DIR ?? 'D:\\Jogos\\GTA6.Xbox.v1.0.2.1-CYBERLEEK';

export interface TtpfTextureEntry {
  index: number;
  w: number;
  h: number;
  format: string;
  dxgi: number;
  mips: number;
  tile: number;
  hash64: string;
  resolvedName: string | null;
}

export function listTtpfWithForge9(
  ttpfPath: string,
  h64Map: Record<string, string | [string, string]>,
): TtpfTextureEntry[] {
  const out = execFileSync(FORGE9, ['texture', ttpfPath], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const entries: TtpfTextureEntry[] = [];
  const lineRe =
    /^\s*#(\d+)\s+(\d+)x(\d+)\s+(\S+)\s+\(dxgi (\d+)\)\s+mips\s+(\d+)\s+tile\s+(\d+)\s+hash\s+([0-9a-f]+)/i;
  for (const rawLine of out.split(/\r?\n/)) {
    const m = lineRe.exec(rawLine);
    if (!m || !m[4] || !m[8]) continue;
    const hash64 = m[8].toLowerCase();
    const hit = h64Map[hash64];
    const resolvedName = hit ? (Array.isArray(hit) ? hit[0] : hit) : null;
    entries.push({
      index: Number(m[1]),
      w: Number(m[2]),
      h: Number(m[3]),
      format: m[4],
      dxgi: Number(m[5]),
      mips: Number(m[6]),
      tile: Number(m[7]),
      hash64,
      resolvedName,
    });
  }
  return entries;
}

function summarize(name: string, entries: TtpfTextureEntry[]) {
  const buckets = new Map<string, number>();
  const formats = new Map<string, number>();
  const sizes = new Map<string, number>();
  const named: TtpfTextureEntry[] = [];

  for (const e of entries) {
    if (e.resolvedName) named.push(e);
    const maxDim = Math.max(e.w, e.h);
    const bucket =
      maxDim <= 64
        ? '<=64'
        : maxDim <= 128
          ? '65..128'
          : maxDim <= 256
            ? '129..256'
            : maxDim <= 512
              ? '257..512'
              : maxDim <= 1024
                ? '513..1024'
                : '>1024';
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1);
    formats.set(e.format, (formats.get(e.format) ?? 0) + 1);
    const sz = `${e.w}x${e.h}`;
    sizes.set(sz, (sizes.get(sz) ?? 0) + 1);
  }

  const topSizes = [...sizes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([sz, count]) => `${sz}(${count})`);

  console.log(`\n=== ${name} ===`);
  console.log(`Total: ${entries.length} | Named via joaat_64: ${named.length}`);
  console.log('Buckets:', Object.fromEntries(buckets));
  console.log('Top sizes:', topSizes.join(', '));
  if (named.length > 0) {
    console.log(
      'Sample named:',
      named
        .slice(0, 20)
        .map((n) => `#${n.index} ${n.w}x${n.h} ${n.resolvedName}`)
        .join(' | '),
    );
  }
}

async function main() {
  const dictPath = path.join(REPO_ROOT, 'tools', 'data', 'output', 'joaat_dictionary.json');
  const dictRaw = JSON.parse(await fs.readFile(dictPath, 'utf8')) as {
    hashes_64?: Record<string, string | [string, string]>;
  };
  const h64Map = dictRaw.hashes_64 ?? {};

  const targets = [
    { name: 'ttdb_ui', rel: 'data/ttdb/ui/ttdb_ui.ttpf' },
    { name: 'core_restofworld_ui', rel: 'pack/core_restofworld/data/ttdb/ui/ttdb_ui.ttpf' },
    { name: 'core_restofworld001_ui', rel: 'pack/core_restofworld001/data/ttdb/ui/ttdb_ui.ttpf' },
    { name: 'ttdb_vehicles', rel: 'data/ttdb/vehicles/ttdb_vehicles.ttpf' },
    { name: 'ttdb_weapons', rel: 'data/ttdb/weapons/ttdb_weapons.ttpf' },
  ];

  const catalog: Record<string, { total: number; named: number; entries: TtpfTextureEntry[] }> = {};
  for (const t of targets) {
    const full = path.join(DUMP_DIR, t.rel);
    try {
      await fs.access(full);
    } catch {
      console.log(`[skip] Missing ${full}`);
      continue;
    }
    const entries = listTtpfWithForge9(full, h64Map);
    summarize(t.name, entries);
    catalog[t.name] = {
      total: entries.length,
      named: entries.filter((e) => Boolean(e.resolvedName)).length,
      entries,
    };
  }

  const outPath = path.join(REPO_ROOT, 'tools', 'data', 'output', 'ttpf_catalog.json');
  await fs.writeFile(outPath, JSON.stringify(catalog), 'utf8');
  console.log(`\nSaved full texture catalog with 64-bit hashes to ${outPath}`);
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
