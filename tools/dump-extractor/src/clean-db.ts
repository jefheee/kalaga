import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
dotenv.config({ path: path.join(REPO_ROOT, '.env') });

const NOISE_CATEGORY_SLUGS = new Set([
  'ext-landmark-real',
  'ext-landmark-unnamed',
  'ext-l1',
  'ext-l4',
  'ext-l6',
  'ext-l7',
  'ext-l8',
  'ext-pink',
  'ext-unconfirmed',
  'ext-demolished',
  'ext-may-not-exist',
  'ext-todo',
  'ext-reused',
  'ext-construction',
  'ext-industrial',
  'ext-natural',
]);

const INTERACTIVE_POI_LABELS_PT: Record<string, string> = {
  'ext-enterable': 'Interior Acessível',
  'ext-restaurant': 'Restaurante',
  'ext-retail': 'Loja / Comércio',
  'ext-shop': 'Loja',
  'ext-food': 'Alimentação / Café',
  'ext-hair': 'Barbearia / Salão',
  'ext-marina': 'Marina / Cais',
  'ext-public': 'Espaço Público',
  'ext-government': 'Prédio Governamental',
  'ext-leisure': 'Lazer',
  'ext-transportation': 'Transporte',
  'ext-utilities': 'Infraestrutura',
  'ext-landmark': 'Ponto de Referência',
};

const CATEGORY_PT_TRANSLATIONS: Record<string, string> = {
  'ext-payday': 'Empréstimo Payday',
  'ext-smash': "Invasão Rápida (Smash 'n' Grab)",
  'ext-race': 'Corrida',
  'ext-vehicle': 'Ponto de Veículo',
  'ext-weapon': 'Arma Coletável',
  'ext-stunt': 'Salto Acrobático',
  'ext-bottle': 'Mensagem na Garrafa',
  'ext-safe': 'Cofre',
  'ext-meteorite': 'Meteorito',
  'ext-meteorites': 'Fragmentos de Meteorito',
  'ext-treasure': 'Tesouro',
  'ext-basejump': 'Salto BASE',
  'ext-hoop': 'Cesta de Basquete',
  'ext-bookswap': 'Troca de Livros',
  'ext-drone': 'Corrida / Alvo de Drone',
  'ext-knife': 'Voo de Faca',
  'ext-magazine': 'Revista Colecionável',
  'ext-mural': 'Mural 1010',
  'ext-playlist': 'Playlist Única',
  'ext-range': 'Estande de Tiro',
  'ext-towatm': 'Caixa Eletrônico Rebocável',
  'ext-bridge': 'Sob a Ponte',
  'ext-waink': 'Curiosidade WAINK',
  'ext-hunting': 'Caça',
  'ext-other': 'Encontro / Outros',
  'ext-meditation': 'Ponto de Meditação',
  'ext-streetart': 'Arte Urbana Ahol',
  'ext-flamingo': 'Flamingo de Cocaína',
  'ext-shop': 'Lojas e Comércios',
  'ext-food': 'Restaurantes e Cafés',
  'ext-event': 'Eventos Aleatórios',
  'ext-package': 'Pacotes e Saques',
  'ext-scoop-containers': 'Contêineres SCOOP',
  'ext-enterable': 'Interiores Acessíveis',
  'ext-restaurant': 'Restaurantes',
  'ext-retail': 'Comércio Varejista',
  'ext-marina': 'Marinas e Docas',
  'ext-hair': 'Barbearias e Salões',
  'ext-public': 'Locais Públicos',
  'ext-government': 'Governo e Serviços',
  'ext-leisure': 'Lazer e Entretenimento',
  'ext-transportation': 'Transporte',
  'ext-utilities': 'Infraestrutura',
  'ext-landmark-named': 'Pontos de Referência Nomeados',
};

function isBrokenName(name: string | null | undefined): boolean {
  const s = (name ?? '').trim();
  if (!s) return true;
  if (s === '?' || /^[\?\s\-\._]+$/.test(s)) return true;
  if (/^(unknown|unnamed|unnamed building|tbd|todo|untitled|\?+.*)$/i.test(s)) return true;
  return false;
}

function extractCleanRealPlaceTitle(realPlace: unknown): string | null {
  if (typeof realPlace !== 'string') return null;
  const trimmed = realPlace.trim();
  if (!trimmed) return null;
  const firstPart = trimmed.split(',')[0]?.trim() ?? '';
  // Reject bare street addresses starting with numbers (e.g. "200 Ocean Dr")
  if (!firstPart || /^\d+\s/.test(firstPart) || firstPart.length < 3) return null;
  return firstPart;
}

function extractDistrictFromSummary(summary: string | null | undefined): string | null {
  if (!summary) return null;
  // Pattern: "?, Tequesta, Vice City"
  const cleaned = summary.replace(/^\?\s*,\s*/, '').trim();
  if (!cleaned || cleaned === '?') return null;
  return cleaned;
}

export async function runDatabaseCleanup(): Promise<{
  categoriesTranslated: number;
  entitiesScanned: number;
  reclassifiedCount: number;
  deprecatedCount: number;
  remainingQuestionMarks: number;
}> {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Fetch & translate English-only ext-* categories
  const { data: categories, error: catErr } = await supabase
    .schema('catalog')
    .from('categories')
    .select('id, slug, name_en, name_pt_br');
  if (catErr) throw catErr;

  const catById = new Map<string, { id: string; slug: string; name_en: string; name_pt_br: string }>();
  let categoriesTranslated = 0;

  for (const c of categories ?? []) {
    catById.set(c.id, c);
    const ptTarget = CATEGORY_PT_TRANSLATIONS[c.slug];
    if (ptTarget && c.name_pt_br !== ptTarget) {
      const { error } = await supabase
        .schema('catalog')
        .from('categories')
        .update({ name_pt_br: ptTarget })
        .eq('id', c.id);
      if (error) throw error;
      categoriesTranslated++;
    }
  }

  // 2. Scan all active entities
  const entities: Array<{
    id: string;
    canonical_key: string;
    category_id: string;
    name_en: string;
    name_pt_br: string;
    summary_pt_br: string | null;
    confidence: string;
    attributes: Record<string, unknown> | null;
  }> = [];

  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('entities')
      .select('id, canonical_key, category_id, name_en, name_pt_br, summary_pt_br, confidence, attributes')
      .eq('is_active', true)
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    entities.push(...(data as typeof entities));
    if (data.length < 1000) break;
  }

  const toDeprecateIds: string[] = [];
  const toReclassify: Array<Record<string, unknown>> = [];

  for (const ent of entities) {
    const brokenPt = isBrokenName(ent.name_pt_br);
    const brokenEn = isBrokenName(ent.name_en);
    if (!brokenPt && !brokenEn) continue;

    // Never touch editorial entries
    if (ent.confidence === 'editorial') continue;

    const catSlug = catById.get(ent.category_id)?.slug ?? '';
    const attrs = ent.attributes ?? {};

    // Pure scenery / unconfirmed / speculation noise -> soft-deprecate
    if (NOISE_CATEGORY_SLUGS.has(catSlug)) {
      toDeprecateIds.push(ent.id);
      continue;
    }

    // If EN is valid and only PT is broken, copy EN as fallback (enrich.ts will translate further)
    if (!brokenEn && brokenPt) {
      toReclassify.push({
        id: ent.id,
        canonical_key: ent.canonical_key,
        category_id: ent.category_id,
        name_en: ent.name_en,
        name_pt_br: ent.name_en,
        attributes: attrs,
      });
      continue;
    }

    // Both broken: check if it's an interactive POI with a clean real_place or district
    const basePtLabel = INTERACTIVE_POI_LABELS_PT[catSlug];
    const cleanRealPlace = extractCleanRealPlaceTitle(attrs.real_place);
    const district = extractDistrictFromSummary(ent.summary_pt_br) ??
      (typeof attrs.area === 'string' && attrs.area.trim() ? attrs.area.trim() : null);

    if (basePtLabel && cleanRealPlace) {
      toReclassify.push({
        id: ent.id,
        canonical_key: ent.canonical_key,
        category_id: ent.category_id,
        name_en: cleanRealPlace,
        name_pt_br: `${basePtLabel} — ${cleanRealPlace}`,
        summary_pt_br: district ? `Localizado em ${district}.` : null,
        attributes: {
          ...attrs,
          ...(district ? { district_name: district } : {}),
          reclassified_from_question_mark: true,
        },
      });
    } else if (catSlug === 'ext-enterable' && district) {
      toReclassify.push({
        id: ent.id,
        canonical_key: ent.canonical_key,
        category_id: ent.category_id,
        name_en: `Enterable Interior (${district})`,
        name_pt_br: `Interior Acessível — ${district}`,
        summary_pt_br: `Interior explorável localizado em ${district}.`,
        attributes: {
          ...attrs,
          district_name: district,
          reclassified_from_question_mark: true,
        },
      });
    } else {
      // No actionable name or POI info -> soft-deprecate
      toDeprecateIds.push(ent.id);
    }
  }

  // 3. Apply soft-deprecations in batches
  const BATCH = 500;
  for (let i = 0; i < toDeprecateIds.length; i += BATCH) {
    const ids = toDeprecateIds.slice(i, i + BATCH);
    const { error } = await supabase
      .schema('catalog')
      .from('entities')
      .update({ is_active: false })
      .in('id', ids);
    if (error) throw error;
  }

  // 4. Apply reclassifications in batches
  for (let i = 0; i < toReclassify.length; i += BATCH) {
    const chunk = toReclassify.slice(i, i + BATCH);
    const { error } = await supabase
      .schema('catalog')
      .from('entities')
      .upsert(chunk, { onConflict: 'id' });
    if (error) throw error;
  }

  // 5. Verify zero active '?' remaining
  const { count: remainingQ, error: verErr } = await supabase
    .schema('catalog')
    .from('entities')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true)
    .or('name_pt_br.eq.?,name_en.eq.?,name_pt_br.eq.,name_en.eq.');
  if (verErr) throw verErr;

  await supabase.schema('catalog').from('sync_runs').insert({
    source_name: 'kalaga_sprint1_db_cleanup',
    status: 'succeeded',
    inserted_count: 0,
    updated_count: toReclassify.length + categoriesTranslated,
    deprecated_count: toDeprecateIds.length,
    finished_at: new Date().toISOString(),
  });

  return {
    categoriesTranslated,
    entitiesScanned: entities.length,
    reclassifiedCount: toReclassify.length,
    deprecatedCount: toDeprecateIds.length,
    remainingQuestionMarks: remainingQ ?? 0,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runDatabaseCleanup()
    .then((res) => console.log('[clean-db] Result:', JSON.stringify(res, null, 2)))
    .catch((err) => {
      console.error('[clean-db] Fatal error:', err);
      process.exit(1);
    });
}
