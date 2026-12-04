import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { DUMP_TARGETS, isBypassedPath, type DumpTarget } from '../config/targets.js';

export interface ProbedTargetResult {
  relativePath: string;
  role: DumpTarget['role'];
  exists: boolean;
  bypassed: boolean;
  sizeBytes: number;
  headerMagicHex: string | null;
  headerAscii: string | null;
  notes: string;
}

export interface ExtractorToolContract {
  tool: string;
  purpose: string;
  commandTemplate: string;
}

export const RAGE9_TOOL_CONTRACTS: readonly ExtractorToolContract[] = [
  {
    tool: 'forge9 / vicerpf / openrage',
    purpose: 'Extração de chaves TOC a partir de game_scarlett_master.exe e listagem streaming de RPFs.',
    commandTemplate:
      'openrage toc --exe "<GTA6_DUMP_DIR>/game_scarlett_master.exe" --rpf "<GTA6_DUMP_DIR>/data.rpf" --list-only',
  },
  {
    tool: 'rage-tools-vi / SixNG / gta6-explorer',
    purpose: 'Decodificação de metadados PSIN/RBF e placements ODRPz (apenas coordenadas de levels.rpf).',
    commandTemplate:
      'rage-tools-vi parse-odrpz --input "<DUMP_EXTRACT_DIR>/levels/placements" --out "<DUMP_OUTPUT_DIR>/rage9_placements.json"',
  },
  {
    tool: 'Percy6Stars',
    purpose: 'Extração de dicionários GXT2 localizados (PT-BR e EN-US) com preservação de hashes.',
    commandTemplate:
      'Percy6Stars --scan-gxt --lang pt-BR,en-US --input "<GTA6_DUMP_DIR>/common.rpf" --out "<DUMP_OUTPUT_DIR>/gxt_pt_br_en.json"',
  },
  {
    tool: 'ttpf-viewer / bcpack-rs',
    purpose: 'Descompressão seletiva de texturas/ícones UI de data/ttdb/ui/*.ttpf para modo private_dump.',
    commandTemplate:
      'ttpf-viewer extract --input "<GTA6_DUMP_DIR>/data/ttdb/ui/ttdb_ui.ttpf" --out "<DUMP_EXTRACT_DIR>/ui_sprites"',
  },
];

/**
 * Reads only the first 64 bytes via streaming so multi-gigabyte archives (e.g. levels.rpf 76GB)
 * never load into memory.
 */
async function readHeaderMagic(filePath: string): Promise<{ hex: string; ascii: string }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stream = fs.createReadStream(filePath, { start: 0, end: 63 });
    stream.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    stream.on('error', reject);
    stream.on('end', () => {
      const buf = Buffer.concat(chunks);
      const hex = buf.subarray(0, 16).toString('hex');
      const ascii = [...buf.subarray(0, 16)]
        .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
        .join('');
      resolve({ hex, ascii });
    });
  });
}

export async function verifyDumpInPlace(dumpDir: string): Promise<{
  dumpDir: string;
  verifiedAt: string;
  allTargetsPresent: boolean;
  totalTargetBytes: number;
  targets: ProbedTargetResult[];
  bypassedTopLevelDetected: string[];
}> {
  const results: ProbedTargetResult[] = [];
  let totalTargetBytes = 0;

  for (const target of DUMP_TARGETS) {
    if (isBypassedPath(target.relativePath)) {
      results.push({
        relativePath: target.relativePath,
        role: target.role,
        exists: false,
        bypassed: true,
        sizeBytes: 0,
        headerMagicHex: null,
        headerAscii: null,
        notes: 'Bloqueado pela regra de bypass.',
      });
      continue;
    }

    const fullPath = path.join(dumpDir, target.relativePath);
    try {
      const stat = await fsp.stat(fullPath);
      const header = await readHeaderMagic(fullPath);
      totalTargetBytes += stat.size;
      results.push({
        relativePath: target.relativePath,
        role: target.role,
        exists: stat.isFile(),
        bypassed: false,
        sizeBytes: stat.size,
        headerMagicHex: header.hex,
        headerAscii: header.ascii,
        notes: target.notes,
      });
    } catch {
      results.push({
        relativePath: target.relativePath,
        role: target.role,
        exists: false,
        bypassed: false,
        sizeBytes: 0,
        headerMagicHex: null,
        headerAscii: null,
        notes: target.notes,
      });
    }
  }

  const rootEntries = await fsp.readdir(dumpDir, { withFileTypes: true }).catch(() => []);
  const bypassedTopLevelDetected = rootEntries
    .map((e) => e.name)
    .filter((name) => isBypassedPath(name));

  return {
    dumpDir,
    verifiedAt: new Date().toISOString(),
    allTargetsPresent: results.every((r) => r.exists && !r.bypassed),
    totalTargetBytes,
    targets: results,
    bypassedTopLevelDetected,
  };
}
