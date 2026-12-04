import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Command } from 'commander';
import dotenv from 'dotenv';
import { runLiveCommunityIngest } from './ingest.js';
import { COMMUNITY_SOURCES, type CommunitySourceDef } from './sources.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });

interface ProbeResult {
  id: string;
  name: string;
  kind: string;
  reachable: boolean;
  refOrEtag: string | null;
  error?: string;
}

async function probeGitRemote(source: CommunitySourceDef): Promise<ProbeResult> {
  try {
    const branch = source.branch ?? 'HEAD';
    const { stdout } = await execFileAsync(
      'git',
      ['ls-remote', source.url, `refs/heads/${branch}`],
      { timeout: 15_000 },
    );
    const sha = stdout.trim().split(/\s+/)[0] ?? null;
    return {
      id: source.id,
      name: source.name,
      kind: source.kind,
      reachable: Boolean(sha),
      refOrEtag: sha,
    };
  } catch (err) {
    return {
      id: source.id,
      name: source.name,
      kind: source.kind,
      reachable: false,
      refOrEtag: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function probeHttpEtag(source: CommunitySourceDef): Promise<ProbeResult> {
  try {
    const res = await fetch(source.url, { method: 'HEAD' });
    const etag = res.headers.get('etag') ?? res.headers.get('last-modified');
    return {
      id: source.id,
      name: source.name,
      kind: source.kind,
      reachable: res.ok,
      refOrEtag: etag,
      error: res.ok ? undefined : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      id: source.id,
      name: source.name,
      kind: source.kind,
      reachable: false,
      refOrEtag: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

const program = new Command();

program
  .name('community-sync')
  .description(
    'Pipeline incremental custo-zero (git ls-remote + ETag) para fontes comunitárias de GTA VI.',
  )
  .version('0.2.0');

program
  .command('check')
  .description('Sonda commits remotos e ETags sem baixar arquivos pesados')
  .option('--json', 'Emite resultado em JSON')
  .action(async (opts: { json?: boolean }) => {
    const results: ProbeResult[] = [];
    for (const source of COMMUNITY_SOURCES) {
      if (source.optional) {
        results.push({
          id: source.id,
          name: source.name,
          kind: source.kind,
          reachable: true,
          refOrEtag: 'mirrored-via-gta6help',
        });
        continue;
      }
      if (source.kind === 'http_json') {
        results.push(await probeHttpEtag(source));
      } else {
        results.push(await probeGitRemote(source));
      }
    }

    if (opts.json) {
      console.log(JSON.stringify(results, null, 2));
      return;
    }

    for (const r of results) {
      const status = r.reachable ? 'OK' : `WARN (${r.error ?? 'unreachable'})`;
      console.log(`- [${r.id}] ${r.name}: ${status} | ref=${r.refOrEtag ?? 'n/a'}`);
    }
  });

program
  .command('ingest')
  .description('Executa validação, deduplicação espacial e ingestão no Supabase')
  .option('--live', 'Grava no Supabase e publica snapshots no Storage')
  .option('--dry-run', 'Apenas valida e deduplica localmente sem gravar no banco')
  .action(async (opts: { live?: boolean; dryRun?: boolean }) => {
    const dryRun = opts.live ? false : true;
    const vendorDir = path.resolve(__dirname, '..', '..', 'vendor', 'community');
    const snapshotsDir = path.resolve(__dirname, '..', '..', '..', 'web', 'public', 'snapshots');

    const res = await runLiveCommunityIngest({
      vendorCommunityDir: vendorDir,
      localPublicSnapshotsDir: snapshotsDir,
      dryRun,
    });

    console.log('[community-sync] Result:', JSON.stringify(res));
  });

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error('[community-sync] Erro:', err);
  process.exit(1);
});
