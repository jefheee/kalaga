import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { deduplicateCommunityRecords, type RawNormalizedRecord } from './dedupe.js';
import { mapUpstreamCategory, type MappedCategorySpec } from './mappers.js';
import { publishOfflineSnapshots } from './snapshots.js';

const Gta6HelpCategorySchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  group: z.string().default('Explore'),
  count: z.number().optional(),
});

const Gta6HelpPlaceSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  categoryName: z.string().default(''),
  group: z.string().default(''),
  x: z.number().min(-16_384).max(16_384),
  y: z.number().min(-16_384).max(16_384),
  area: z.string().nullable().optional(),
  near: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  realPlace: z.string().nullable().optional(),
  realLat: z.number().min(-90).max(90).nullable().optional(),
  realLng: z.number().min(-180).max(180).nullable().optional(),
  source: z.string().optional(),
});

const OpenGta6ItemSchema = z.object({
  id: z.string().min(1),
  kind: z.string().min(1),
  x: z.number(),
  y: z.number(),
  name: z.string().min(1),
  type: z.string().optional(),
  description: z.string().optional(),
  area: z.string().optional(),
  region: z.string().optional(),
  real_life: z.string().optional(),
});

function openGta6UnitsToMeters(x: number, y: number): { xMeters: number; yMeters: number } {
  return {
    xMeters: Number((x * 32 - 16_384).toFixed(2)),
    yMeters: Number((16_384 - y * 32).toFixed(2)),
  };
}

function isInLeonidaBounds(x: number, y: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y) && x >= -16_384 && x <= 16_384 && y >= -16_384 && y <= 16_384;
}

export async function loadAllCommunitySources(vendorCommunityDir: string): Promise<{
  categorySpecs: Map<string, MappedCategorySpec>;
  rawRecords: RawNormalizedRecord[];
}> {
  const categorySpecs = new Map<string, MappedCategorySpec>();
  const rawRecords: RawNormalizedRecord[] = [];
  const seenKeys = new Set<string>();

  // 1. gta6help categories & places (10,247 places consolidating gtavimap + gtadb + gta6help)
  const g6hDir = path.join(vendorCommunityDir, 'gta6help');
  const g6hCatsRaw = JSON.parse(
    await fs.readFile(path.join(g6hDir, 'categories.json'), 'utf8'),
  ) as { items?: unknown[] };
  for (const item of g6hCatsRaw.items ?? []) {
    const parsed = Gta6HelpCategorySchema.safeParse(item);
    if (!parsed.success) continue;
    const spec = mapUpstreamCategory(
      parsed.data.slug,
      parsed.data.name,
      parsed.data.group,
    );
    if (!categorySpecs.has(spec.kalagaSlug)) {
      categorySpecs.set(spec.kalagaSlug, spec);
    }
  }

  const g6hPlacesRaw = JSON.parse(
    await fs.readFile(path.join(g6hDir, 'places.json'), 'utf8'),
  ) as { items?: unknown[] };
  for (const item of g6hPlacesRaw.items ?? []) {
    const parsed = Gta6HelpPlaceSchema.safeParse(item);
    if (!parsed.success) continue;
    const p = parsed.data;
    const spec = mapUpstreamCategory(p.category, p.categoryName || p.category, p.group);
    if (!categorySpecs.has(spec.kalagaSlug)) {
      categorySpecs.set(spec.kalagaSlug, spec);
    }

    const srcName = p.source === 'gtadb' ? 'gtadb' : p.source === 'gtavimap' ? 'gtavimap' : 'gta6help';
    const dedupSrcKey = `${srcName}::${p.key}`;
    if (seenKeys.has(dedupSrcKey)) continue;
    seenKeys.add(dedupSrcKey);

    rawRecords.push({
      sourceName: srcName,
      externalKey: p.key,
      licenseTag: srcName === 'gtadb' ? 'CC BY 4.0 (gtadb.org)' : 'Community Attribution (gta6help)',
      sourceSha: null,
      kalagaCategorySlug: spec.kalagaSlug,
      upstreamCategorySlug: p.category,
      nameEn: p.name,
      namePtBr: p.name,
      summaryPtBr: [p.note, p.area].filter(Boolean).join(' · '),
      xMeters: p.x,
      yMeters: p.y,
      realLat: p.realLat ?? null,
      realLng: p.realLng ?? null,
      dedupeRadiusMeters: spec.dedupeRadiusMeters,
      attributes: {
        upstream_category: p.category,
        area: p.area ?? null,
        near: p.near ?? null,
        real_place: p.realPlace ?? null,
      },
    });
  }

  // 2. gtadb landmarks.json (CC BY 4.0)
  const gtadbLandmarksPath = path.join(
    vendorCommunityDir,
    'gtadb',
    'map',
    'data',
    '6',
    'landmarks.json',
  );
  try {
    const gtadbRaw = JSON.parse(
      await fs.readFile(gtadbLandmarksPath, 'utf8'),
    ) as Record<string, unknown[]>;
    for (const [extKey, tuple] of Object.entries(gtadbRaw)) {
      if (!Array.isArray(tuple) || typeof tuple[0] !== 'string' || !Array.isArray(tuple[1])) {
        continue;
      }
      const xMeters = Number(tuple[1][0]);
      const yMeters = Number(tuple[1][1]);
      if (!isInLeonidaBounds(xMeters, yMeters)) continue;

      const kindsArr = Array.isArray(tuple[6]) ? (tuple[6] as string[]) : ['landmark-real'];
      const kindSlug = kindsArr[0] || 'landmark-real';
      const spec = mapUpstreamCategory(
        kindSlug === 'hotel' || kindSlug === 'residential' ? 'landmark-real' : kindSlug,
        'Marcos de Leonida',
        'Landmarks',
      );
      if (!categorySpecs.has(spec.kalagaSlug)) {
        categorySpecs.set(spec.kalagaSlug, spec);
      }

      const latLng = Array.isArray(tuple[4]) ? (tuple[4] as number[]) : null;
      const realLat = latLng && typeof latLng[0] === 'number' && Math.abs(latLng[0]) <= 90 ? latLng[0] : null;
      const realLng = latLng && typeof latLng[1] === 'number' && Math.abs(latLng[1]) <= 180 ? latLng[1] : null;

      const rawTitle = tuple[0].split(',')[0]?.trim() || tuple[0].trim();
      const landmarkName = rawTitle.length > 0 ? rawTitle : `Landmark ${extKey}`;

      rawRecords.push({
        sourceName: 'gtadb',
        externalKey: `gtadb:${extKey}`,
        licenseTag: 'CC BY 4.0 (gtadb.org)',
        sourceSha: null,
        kalagaCategorySlug: spec.kalagaSlug,
        upstreamCategorySlug: kindSlug,
        nameEn: landmarkName,
        namePtBr: landmarkName,
        summaryPtBr: tuple[0].trim() || landmarkName,
        xMeters,
        yMeters,
        realLat,
        realLng,
        dedupeRadiusMeters: 40,
        attributes: {
          real_place: typeof tuple[3] === 'string' ? tuple[3] : null,
          gtadb_kinds: kindsArr,
        },
      });
    }
  } catch {
    // Optional if gtadb sparse checkout missing
  }

  // 3. open-gta6-map (fbritoferreira/gta6, CC BY 4.0)
  const ogDataDir = path.join(vendorCommunityDir, 'open-gta6-map', 'public', 'data');
  for (const fileName of ['places.json', 'locations.json']) {
    try {
      const list = JSON.parse(
        await fs.readFile(path.join(ogDataDir, fileName), 'utf8'),
      ) as unknown[];
      for (const rawItem of list) {
        const parsed = OpenGta6ItemSchema.safeParse(rawItem);
        if (!parsed.success) continue;
        const it = parsed.data;
        const { xMeters, yMeters } = openGta6UnitsToMeters(it.x, it.y);
        if (!isInLeonidaBounds(xMeters, yMeters)) continue;

        const spec = mapUpstreamCategory(it.kind, it.type || it.kind, it.kind);
        if (!categorySpecs.has(spec.kalagaSlug)) {
          categorySpecs.set(spec.kalagaSlug, spec);
        }

        rawRecords.push({
          sourceName: 'open_gta6_map',
          externalKey: it.id,
          licenseTag: 'CC BY 4.0 (Open GTA 6 Map)',
          sourceSha: null,
          kalagaCategorySlug: spec.kalagaSlug,
          upstreamCategorySlug: it.kind,
          nameEn: it.name,
          namePtBr: it.name,
          summaryPtBr: [it.description, it.area].filter(Boolean).join(' · '),
          xMeters,
          yMeters,
          realLat: null,
          realLng: null,
          dedupeRadiusMeters: spec.dedupeRadiusMeters,
          attributes: {
            area: it.area ?? null,
            region: it.region ?? null,
            real_place: it.real_life ?? null,
          },
        });
      }
    } catch {
      // Skip if file absent
    }
  }

  return { categorySpecs, rawRecords };
}

export async function runLiveCommunityIngest(options: {
  vendorCommunityDir: string;
  localPublicSnapshotsDir: string;
  dryRun: boolean;
}): Promise<{
  rawCount: number;
  dedupedCount: number;
  insertedOrUpdatedEntities: number;
  insertedPins: number;
  snapshotVersion?: string;
}> {
  const { categorySpecs, rawRecords } = await loadAllCommunitySources(
    options.vendorCommunityDir,
  );
  const merged = deduplicateCommunityRecords(rawRecords);

  console.log(
    `[community-sync] Loaded ${rawRecords.length} raw records -> deduplicated to ${merged.length} canonical entities.`,
  );

  if (options.dryRun) {
    return {
      rawCount: rawRecords.length,
      dedupedCount: merged.length,
      insertedOrUpdatedEntities: 0,
      insertedPins: 0,
    };
  }

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Fetch existing categories & UI sections
  const { data: existingCats, error: catErr } = await supabase
    .schema('catalog')
    .from('categories')
    .select('id, slug');
  if (catErr) throw catErr;
  const catIdBySlug = new Map<string, string>(
    (existingCats ?? []).map((c) => [c.slug as string, c.id as string]),
  );

  const { data: uiSections, error: uiErr } = await supabase
    .schema('catalog')
    .from('ui_sections')
    .select('id, slug');
  if (uiErr) throw uiErr;
  const uiIdBySlug = new Map<string, string>(
    (uiSections ?? []).map((u) => [u.slug as string, u.id as string]),
  );

  // Insert missing encyclopedia_only categories without touching existing 100% categories
  const missingCats = [...categorySpecs.values()].filter(
    (c) => !catIdBySlug.has(c.kalagaSlug),
  );
  if (missingCats.length > 0) {
    const { data: createdCats, error: insCatErr } = await supabase
      .schema('catalog')
      .from('categories')
      .upsert(
        missingCats.map((c) => ({
          slug: c.kalagaSlug,
          group_slug: c.groupSlug,
          ui_section_id: uiIdBySlug.get(c.uiSectionSlug) ?? null,
          name_en: c.nameEn,
          name_pt_br: c.namePtBr,
          counts_for_100: false,
          required_for_100: null,
          total_in_game: 0,
          is_all_or_nothing: false,
          icon_key: c.iconKey,
          color_hex: c.colorHex,
          default_map_visible: c.defaultMapVisible,
        })),
        { onConflict: 'slug' },
      )
      .select('id, slug');
    if (insCatErr) throw insCatErr;
    for (const c of createdCats ?? []) {
      catIdBySlug.set(c.slug as string, c.id as string);
    }
  }

  // Record sync_run start
  const { data: syncRun, error: srErr } = await supabase
    .schema('catalog')
    .from('sync_runs')
    .insert({ source_name: 'community_bundle', status: 'started' })
    .select('id')
    .single();
  if (srErr) throw srErr;

  // Fetch existing external_refs so we NEVER overwrite official_dump / editorial or break UUIDs
  const existingRefMap = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('entity_external_refs')
      .select('source_name, external_key, entity_id')
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const row of data) {
      existingRefMap.set(`${row.source_name}::${row.external_key}`, row.entity_id as string);
    }
    if (data.length < 1000) break;
  }

  // Fetch existing canonical_keys & field_locks/confidence
  const existingEntityMeta = new Map<
    string,
    { id: string; confidence: string; field_locks: Record<string, boolean> }
  >();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('entities')
      .select('id, canonical_key, confidence, field_locks')
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const row of data) {
      existingEntityMeta.set(row.canonical_key as string, {
        id: row.id as string,
        confidence: row.confidence as string,
        field_locks: (row.field_locks as Record<string, boolean>) ?? {},
      });
    }
    if (data.length < 1000) break;
  }

  const BATCH = 500;
  let upsertedEntities = 0;
  let upsertedPins = 0;

  // Resolve entity IDs and batch upsert entities (skipping editorial / official_dump protected rows)
  const toUpsertEntities: Array<Record<string, unknown>> = [];
  const pendingPostEntity = new Map<string, (typeof merged)[number]>();

  for (const item of merged) {
    const catId = catIdBySlug.get(item.categorySlug);
    if (!catId) continue;

    // Check if any external ref already links to an existing UUID
    let matchedId: string | undefined;
    for (const ref of item.externalRefs) {
      matchedId = existingRefMap.get(`${ref.sourceName}::${ref.externalKey}`);
      if (matchedId) break;
    }

    const existing = existingEntityMeta.get(item.canonicalKey);
    if (
      existing &&
      (existing.confidence === 'editorial' || existing.confidence === 'official_dump')
    ) {
      // Do not overwrite higher-authority entity fields
      continue;
    }

    if (matchedId && existing && existing.id !== matchedId) {
      // Skip conflicting canonical key rename
      continue;
    }

    const spec = categorySpecs.get(item.categorySlug);
    const safeNameEn = item.nameEn.trim() || item.canonicalKey;
    const safeNamePtBr = item.namePtBr.trim() || safeNameEn;
    toUpsertEntities.push({
      canonical_key: item.canonicalKey,
      category_id: catId,
      name_en: safeNameEn,
      name_pt_br: safeNamePtBr,
      summary_pt_br: item.summaryPtBr,
      confidence: item.confidence,
      attributes: item.attributes,
      media_refs: {
        icon_key: spec?.iconKey ?? 'cat_pin',
        source_attribution: item.externalRefs.map((r) => r.licenseTag).join('; '),
      },
      is_active: true,
    });
    pendingPostEntity.set(item.canonicalKey, item);
  }

  const canonicalToUuid = new Map<string, string>(
    [...existingEntityMeta.entries()].map(([k, v]) => [k, v.id]),
  );

  const uniqueEntitiesMap = new Map<string, Record<string, unknown>>();
  for (const row of toUpsertEntities) {
    uniqueEntitiesMap.set(String(row.canonical_key), row);
  }
  const dedupedUpsertEntities = [...uniqueEntitiesMap.values()];

  for (let i = 0; i < dedupedUpsertEntities.length; i += BATCH) {
    const chunk = dedupedUpsertEntities.slice(i, i + BATCH);
    const { data, error } = await supabase
      .schema('catalog')
      .from('entities')
      .upsert(chunk, { onConflict: 'canonical_key' })
      .select('id, canonical_key');
    if (error) throw error;
    for (const row of data ?? []) {
      canonicalToUuid.set(row.canonical_key as string, row.id as string);
    }
    upsertedEntities += chunk.length;
  }

  // Upsert entity_external_refs & primary map_pins for entities that don't yet have pins
  const existingPinEntityIds = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('map_pins')
      .select('entity_id')
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const row of data) {
      existingPinEntityIds.add(row.entity_id as string);
    }
    if (data.length < 1000) break;
  }

  const refsMap = new Map<string, Record<string, unknown>>();
  const pinsBatch: Array<Record<string, unknown>> = [];

  for (const [cKey, item] of pendingPostEntity.entries()) {
    const entityId = canonicalToUuid.get(cKey);
    if (!entityId) continue;

    for (const ref of item.externalRefs) {
      refsMap.set(`${ref.sourceName}::${ref.externalKey}`, {
        source_name: ref.sourceName,
        external_key: ref.externalKey,
        entity_id: entityId,
        license_tag: ref.licenseTag,
        source_sha: ref.sourceSha,
      });
    }

    if (!existingPinEntityIds.has(entityId)) {
      pinsBatch.push({
        entity_id: entityId,
        x_meters: item.xMeters,
        y_meters: item.yMeters,
        real_lat: item.realLat,
        real_lng: item.realLng,
        is_primary: true,
        is_active: true,
      });
      existingPinEntityIds.add(entityId);
    }
  }

  const refsBatch = [...refsMap.values()];

  for (let i = 0; i < refsBatch.length; i += BATCH) {
    const chunk = refsBatch.slice(i, i + BATCH);
    const { error } = await supabase
      .schema('catalog')
      .from('entity_external_refs')
      .upsert(chunk, { onConflict: 'source_name,external_key' });
    if (error) throw error;
  }

  for (let i = 0; i < pinsBatch.length; i += BATCH) {
    const chunk = pinsBatch.slice(i, i + BATCH);
    const { error } = await supabase.schema('catalog').from('map_pins').insert(chunk);
    if (error) throw error;
    upsertedPins += chunk.length;
  }

  // Publish offline snapshots
  const snap = await publishOfflineSnapshots(supabase, options.localPublicSnapshotsDir);

  await supabase
    .schema('catalog')
    .from('sync_runs')
    .update({
      status: 'succeeded',
      inserted_count: upsertedEntities,
      updated_count: 0,
      deprecated_count: 0,
      finished_at: new Date().toISOString(),
    })
    .eq('id', syncRun.id);

  return {
    rawCount: rawRecords.length,
    dedupedCount: merged.length,
    insertedOrUpdatedEntities: upsertedEntities,
    insertedPins: upsertedPins,
    snapshotVersion: snap.versionTag,
  };
}
