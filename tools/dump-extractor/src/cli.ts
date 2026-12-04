import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command } from 'commander';
import dotenv from 'dotenv';
import {
  RAGE9_TOOL_CONTRACTS,
  verifyDumpInPlace,
} from './contracts/extractors.js';
import { runDumpEnrichment } from './enrich.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });

const program = new Command();

program
  .name('dump-extractor')
  .description(
    'Validação e contratos streaming para extração seletiva da dump Xbox Scarlett v1.0.2.1 (somente leitura in-place).',
  )
  .version('0.1.0');

program
  .command('verify')
  .description('Verifica in-place os alvos da dump via streaming e gera dump_manifest.json')
  .option(
    '--dump-dir <dir>',
    'Diretório raiz da dump local',
    process.env.GTA6_DUMP_DIR ?? 'D:\\Jogos\\GTA6.Xbox.v1.0.2.1-CYBERLEEK',
  )
  .option(
    '--out <file>',
    'Caminho do manifesto JSON de saída',
    path.resolve(__dirname, '..', '..', '..', 'tools', 'data', 'output', 'dump_manifest.json'),
  )
  .action(async (opts: { dumpDir: string; out: string }) => {
    const manifest = await verifyDumpInPlace(opts.dumpDir);
    await fs.mkdir(path.dirname(opts.out), { recursive: true });
    await fs.writeFile(opts.out, JSON.stringify(manifest, null, 2), 'utf8');

    const foundCount = manifest.targets.filter((t) => t.exists).length;
    console.log(`[dump-extractor] Dump: ${manifest.dumpDir}`);
    console.log(
      `[dump-extractor] Alvos encontrados: ${foundCount}/${manifest.targets.length} | Todos presentes: ${manifest.allTargetsPresent}`,
    );
    console.log(
      `[dump-extractor] Arquivos pesados ignorados na raiz: ${manifest.bypassedTopLevelDetected.join(', ')}`,
    );
    console.log(`[dump-extractor] Manifesto salvo em: ${opts.out}`);

    if (!manifest.allTargetsPresent) {
      const missing = manifest.targets.filter((t) => !t.exists).map((t) => t.relativePath);
      console.error('[dump-extractor] Alvos ausentes:', missing);
      process.exitCode = 1;
    }
  });

program
  .command('plan')
  .description('Imprime os comandos externos previstos (forge9/openrage/rage-tools-vi/Percy6Stars/ttpf-viewer)')
  .action(() => {
    for (const contract of RAGE9_TOOL_CONTRACTS) {
      console.log(`\n=== ${contract.tool} ===`);
      console.log(`Objetivo: ${contract.purpose}`);
      console.log(`Comando:  ${contract.commandTemplate}`);
    }
  });

program
  .command('enrich')
  .description('Enriquece catalog.entities no Supabase com GXT PT-BR oficial e hashes RAGE 9')
  .option(
    '--output-dir <dir>',
    'Diretório contendo gxt_pt_br.json e gxt_en.json',
    path.resolve(__dirname, '..', '..', '..', 'tools', 'data', 'output'),
  )
  .action(async (opts: { outputDir: string }) => {
    const res = await runDumpEnrichment(opts.outputDir);
    console.log('[dump-extractor] Enrich result:', JSON.stringify(res));
  });

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error('[dump-extractor] Erro fatal:', err);
  process.exit(1);
});
