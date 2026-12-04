import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';

export async function publishOfflineSnapshots(
  supabase: SupabaseClient,
  localPublicSnapshotsDir: string,
): Promise<{
  versionTag: string;
  entityCount: number;
  pinCount: number;
}> {
  const versionTag = `v${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;

  // Fetch active entities & pins in paginated 1000-row chunks
  const entities: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('v_active_entities')
      .select(
        'id, canonical_key, category_id, category_slug, region_slug, parent_set_id, name_en, name_pt_br, summary_pt_br, guide_notes_pt_br, min_chapter, expires_chapter, is_missable, protagonist_req, confidence, attributes, media_refs',
      )
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    entities.push(...data);
    if (data.length < 1000) break;
  }

  const pins: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('v_active_map_pins')
      .select(
        'pin_id, entity_id, category_slug, icon_key, color_hex, counts_for_100, name_pt_br, name_en, min_chapter, is_missable, protagonist_req, x_meters, y_meters, real_lat, real_lng',
      )
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    pins.push(...data);
    if (data.length < 1000) break;
  }

  const { data: categories, error: catErr } = await supabase
    .schema('catalog')
    .from('categories')
    .select(
      'id, slug, group_slug, name_en, name_pt_br, counts_for_100, required_for_100, total_in_game, is_all_or_nothing, icon_key, color_hex, default_map_visible',
    );
  if (catErr) throw catErr;

  const { data: uiSections, error: uiErr } = await supabase
    .schema('catalog')
    .from('ui_sections')
    .select('slug, parent_slug, hub_tab, display_order, name_pt_br, name_en, card_index, icon_key')
    .order('display_order', { ascending: true });
  if (uiErr) throw uiErr;

  const coreCatalogObj = {
    version: versionTag,
    generated_at: new Date().toISOString(),
    categories: categories ?? [],
    ui_sections: uiSections ?? [],
    entities,
  };

  const mapPinsObj = {
    version: versionTag,
    generated_at: new Date().toISOString(),
    pins,
  };

  const ptBrStringsObj: Record<string, { pt_br: string; en: string }> = {};
  for (const e of entities) {
    ptBrStringsObj[String(e.canonical_key)] = {
      pt_br: String(e.name_pt_br),
      en: String(e.name_en),
    };
  }

  const artifacts: Array<{
    name: 'core-catalog.json' | 'map-pins.json' | 'pt-br-strings.json';
    content: string;
  }> = [
    { name: 'core-catalog.json', content: JSON.stringify(coreCatalogObj) },
    { name: 'map-pins.json', content: JSON.stringify(mapPinsObj) },
    { name: 'pt-br-strings.json', content: JSON.stringify(ptBrStringsObj) },
  ];

  await fs.mkdir(localPublicSnapshotsDir, { recursive: true });
  const manifestFiles: Record<string, { path: string; sha256: string; bytes: number }> = {};

  for (const art of artifacts) {
    const sha256 = crypto.createHash('sha256').update(art.content).digest('hex');
    const storagePath = `${versionTag}/${art.name}`;

    const { error: upErr } = await supabase.storage
      .from('catalog-snapshots')
      .upload(storagePath, Buffer.from(art.content, 'utf8'), {
        contentType: 'application/json',
        cacheControl: '31536000',
        upsert: true,
      });
    if (upErr) throw upErr;

    const byteSize = Buffer.byteLength(art.content, 'utf8');
    await supabase
      .schema('catalog')
      .from('snapshot_releases')
      .update({ is_current: false })
      .eq('bundle_name', art.name)
      .eq('is_current', true);

    const { error: relErr } = await supabase
      .schema('catalog')
      .from('snapshot_releases')
      .upsert(
        {
          version: versionTag,
          bundle_name: art.name,
          storage_path: storagePath,
          sha256,
          byte_size: byteSize,
          is_current: true,
        },
        { onConflict: 'version,bundle_name' },
      );
    if (relErr) throw relErr;

    await fs.writeFile(path.join(localPublicSnapshotsDir, art.name), art.content, 'utf8');
    manifestFiles[art.name] = {
      path: `/snapshots/${art.name}`,
      sha256,
      bytes: byteSize,
    };
  }

  const manifestObj = {
    version: versionTag,
    generated_at: new Date().toISOString(),
    entity_count: entities.length,
    pin_count: pins.length,
    files: manifestFiles,
  };
  const manifestJson = JSON.stringify(manifestObj, null, 2);
  await fs.writeFile(
    path.join(localPublicSnapshotsDir, 'catalog-manifest.json'),
    manifestJson,
    'utf8',
  );
  await supabase.storage
    .from('catalog-snapshots')
    .upload('latest/catalog-manifest.json', Buffer.from(manifestJson, 'utf8'), {
      contentType: 'application/json',
      cacheControl: '60',
      upsert: true,
    });

  return {
    versionTag,
    entityCount: entities.length,
    pinCount: pins.length,
  };
}
