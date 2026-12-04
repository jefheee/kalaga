import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command } from 'commander';
import dotenv from 'dotenv';
import pLimit from 'p-limit';
import {
  assignDeterministicTargetPaths,
  loadVisionCache,
  materializeOrganizedFiles,
  saveVisionCache,
  writeConsolidatedOutputs,
  type CaptureRecord,
} from './consolidator.js';
import {
  GeminiVisionPool,
  loadGeminiApiKeys,
  resolveModelChain,
} from './gemini.js';
import {
  preprocessImageForVision,
  scanCapturesRecursive,
} from './preprocess.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });

interface CliOptions {
  dryRun?: boolean;
  copy?: boolean;
  move?: boolean;
  resume?: boolean;
  input: string;
  organized: string;
  output: string;
  concurrency: number;
  limit?: number;
}

const program = new Command();

program
  .name('vision-ui-mapper')
  .description(
    'Audita, classifica, renomeia e estrutura capturas do GTA VI (PS5/Xbox) via Gemini Vision API.',
  )
  .version('0.1.0')
  .option('--dry-run', 'Gera plano de renomeação e JSON sem copiar/mover arquivos')
  .option('--copy', 'Copia capturas para organized_captures/ preservando raw_captures/ (padrão)')
  .option('--move', 'Move capturas de raw_captures/ para organized_captures/')
  .option('--resume', 'Reutiliza .vision-cache.json (SHA-256) para pular imagens já processadas')
  .option(
    '-i, --input <dir>',
    'Diretório de entrada com capturas brutas',
    process.env.VISION_INPUT_DIR ?? path.resolve(__dirname, '..', '..', 'data', 'raw_captures'),
  )
  .option(
    '-o, --organized <dir>',
    'Diretório de saída com capturas organizadas',
    process.env.VISION_ORGANIZED_DIR ??
      path.resolve(__dirname, '..', '..', 'data', 'organized_captures'),
  )
  .option(
    '-d, --output <dir>',
    'Diretório de saída para game_ui_structure.json e audit_report.md',
    process.env.VISION_OUTPUT_DIR ?? path.resolve(__dirname, '..', '..', 'data', 'output'),
  )
  .option('-c, --concurrency <number>', 'Concorrência de chamadas à API', (v) => Number(v), 3)
  .option('-l, --limit <number>', 'Limita a quantidade de imagens processadas', (v) => Number(v))
  .action(async (opts: CliOptions) => {
    const mode: 'dry-run' | 'copy' | 'move' = opts.dryRun
      ? 'dry-run'
      : opts.move
        ? 'move'
        : 'copy';

    const inputDir = path.resolve(opts.input);
    const organizedDir = path.resolve(opts.organized);
    const outputDir = path.resolve(opts.output);
    const cachePath = path.join(outputDir, '.vision-cache.json');

    console.log(`[vision-ui-mapper] Modo: ${mode}`);
    console.log(`[vision-ui-mapper] Input: ${inputDir}`);

    const discoveredAll = await scanCapturesRecursive(inputDir);
    const captures = opts.limit ? discoveredAll.slice(0, opts.limit) : discoveredAll;

    if (captures.length === 0) {
      console.log('Nenhuma imagem suportada encontrada em raw_captures/.');
      return;
    }

    const cache = opts.resume ? await loadVisionCache(cachePath) : { version: 1, entries: {} };
    const missingFromCache = captures.filter((c) => !cache.entries[c.sha256]);
    console.log(
      `[vision-ui-mapper] ${captures.length} captura(s) encontrada(s); ${
        captures.length - missingFromCache.length
      } em cache, ${missingFromCache.length} para classificar.`,
    );

    if (missingFromCache.length > 0) {
      const apiKeys = loadGeminiApiKeys();
      const models = resolveModelChain();
      const pool = new GeminiVisionPool(apiKeys, models);
      const limit = pLimit(Math.max(1, opts.concurrency || 3));

      let completed = 0;
      let cacheWriteChain = Promise.resolve();

      await Promise.all(
        missingFromCache.map((capture) =>
          limit(async () => {
            const prepared = await preprocessImageForVision(capture.absolutePath);
            const { extraction, modelUsed } = await pool.extractCapture(
              prepared.base64,
              capture.fileName,
            );

            const record: CaptureRecord = {
              sha256: capture.sha256,
              source_relative_path: capture.relativePath,
              target_relative_path: '',
              model_used: modelUsed,
              processed_at: new Date().toISOString(),
              extraction,
            };

            cache.entries[capture.sha256] = record;
            completed += 1;
            console.log(
              `[${completed}/${missingFromCache.length}] ${capture.fileName} -> ${extraction.screen_family} (${extraction.confidence.toFixed(2)}) [${modelUsed}]`,
            );

            cacheWriteChain = cacheWriteChain.then(() =>
              saveVisionCache(cachePath, cache),
            );
            await cacheWriteChain;
          }),
        ),
      );
    }

    const matchedItems = captures
      .map((capture) => {
        const record = cache.entries[capture.sha256];
        return record ? { capture, record } : null;
      })
      .filter((x): x is { capture: (typeof captures)[number]; record: CaptureRecord } =>
        Boolean(x),
      );

    const planned = assignDeterministicTargetPaths(matchedItems);
    await saveVisionCache(cachePath, cache);
    await materializeOrganizedFiles(planned, organizedDir, mode);

    const { structurePath, auditPath } = await writeConsolidatedOutputs(
      planned.map((p) => p.record),
      outputDir,
      mode,
    );

    console.log(`[vision-ui-mapper] Concluído!`);
    console.log(`  - JSON consolidado: ${structurePath}`);
    console.log(`  - Auditoria:        ${auditPath}`);
  });

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error('[vision-ui-mapper] Erro fatal:', err);
  process.exit(1);
});
