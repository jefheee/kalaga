import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

interface GxtEntry {
  hash_hex: string;
  hash_u32: number;
  key_name: string | null;
  text: string;
}

interface GxtDumpFile {
  entries?: GxtEntry[];
}

function normalizeLabel(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isCleanEntityLabel(text: string): boolean {
  const t = text.trim();
  if (t.length < 3 || t.length > 68) return false;
  if (t.includes('~') || t.includes('<') || t.includes('\n')) return false;
  if (/^[0-9\W]+$/.test(t)) return false;
  return true;
}

export async function runDumpEnrichment(outputDir: string): Promise<{
  gxtPairsLoaded: number;
  entitiesScanned: number;
  enrichedCount: number;
  skippedLocked: number;
}> {
  const ptPath = path.join(outputDir, 'gxt_pt_br.json');
  const enPath = path.join(outputDir, 'gxt_en.json');

  const ptRaw = JSON.parse(await fs.readFile(ptPath, 'utf8')) as GxtDumpFile;
  const enRaw = JSON.parse(await fs.readFile(enPath, 'utf8')) as GxtDumpFile;

  const ptByHash = new Map<number, GxtEntry>();
  for (const e of ptRaw.entries ?? []) {
    if (isCleanEntityLabel(e.text)) {
      if (!ptByHash.has(e.hash_u32) || e.key_name) {
        ptByHash.set(e.hash_u32, e);
      }
    }
  }

  // Build normalized English label -> official PT-BR + RAGE hash lookup
  const enNormToOfficial = new Map<
    string,
    {
      ptBr: string;
      en: string;
      hashU32: number;
      hashHex: string;
      keyName: string | null;
    }
  >();

  for (const enEntry of enRaw.entries ?? []) {
    if (!isCleanEntityLabel(enEntry.text)) continue;
    const ptEntry = ptByHash.get(enEntry.hash_u32);
    if (!ptEntry) continue;

    const norm = normalizeLabel(enEntry.text);
    if (norm.length < 3) continue;

    // Prefer entries with explicit location_* / vehicle / weapon key names
    const existing = enNormToOfficial.get(norm);
    const hasUsefulKey = Boolean(ptEntry.key_name || enEntry.key_name);
    if (!existing || (!existing.keyName && hasUsefulKey)) {
      enNormToOfficial.set(norm, {
        ptBr: ptEntry.text.trim(),
        en: enEntry.text.trim(),
        hashU32: enEntry.hash_u32,
        hashHex: enEntry.hash_hex,
        keyName: ptEntry.key_name ?? enEntry.key_name ?? null,
      });
    }
  }

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Load existing active entities in pages
  const entities: Array<{
    id: string;
    canonical_key: string;
    category_id: string;
    name_en: string;
    name_pt_br: string;
    confidence: string;
    field_locks: Record<string, boolean>;
    attributes: Record<string, unknown>;
    rage_hash_32: number | null;
  }> = [];

  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('entities')
      .select(
        'id, canonical_key, category_id, name_en, name_pt_br, confidence, field_locks, attributes, rage_hash_32',
      )
      .eq('is_active', true)
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    entities.push(...(data as typeof entities));
    if (data.length < 1000) break;
  }

  const updates: Array<Record<string, unknown>> = [];
  let skippedLocked = 0;

  for (const ent of entities) {
    if (ent.confidence === 'editorial') {
      skippedLocked += 1;
      continue;
    }

    const normEn = normalizeLabel(ent.name_en);
    const match = enNormToOfficial.get(normEn);
    if (!match) continue;

    const locks = ent.field_locks ?? {};
    if (locks.name_pt_br) {
      skippedLocked += 1;
      continue;
    }

    const needsUpdate =
      ent.name_pt_br !== match.ptBr ||
      ent.rage_hash_32 !== match.hashU32 ||
      ent.confidence !== 'official_dump';

    if (!needsUpdate) continue;

    updates.push({
      id: ent.id,
      canonical_key: ent.canonical_key,
      category_id: ent.category_id,
      name_en: ent.name_en,
      name_pt_br: match.ptBr,
      rage_hash_32: match.hashU32,
      rage_hash_64: match.hashHex,
      confidence: 'official_dump',
      attributes: {
        ...(ent.attributes ?? {}),
        gxt_key_name: match.keyName,
        gxt_hash_hex: match.hashHex,
      },
    });
  }

  const BATCH = 500;
  for (let i = 0; i < updates.length; i += BATCH) {
    const chunk = updates.slice(i, i + BATCH);
    const { error } = await supabase
      .schema('catalog')
      .from('entities')
      .upsert(chunk, { onConflict: 'id' });
    if (error) throw error;
  }

  await supabase.schema('catalog').from('sync_runs').insert({
    source_name: 'dump_rage9_gxt_psin',
    status: 'succeeded',
    inserted_count: 0,
    updated_count: updates.length,
    deprecated_count: 0,
    finished_at: new Date().toISOString(),
  });

  return {
    gxtPairsLoaded: enNormToOfficial.size,
    entitiesScanned: entities.length,
    enrichedCount: updates.length,
    skippedLocked,
  };
}
