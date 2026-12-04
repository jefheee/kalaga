import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
dotenv.config({ path: path.join(REPO_ROOT, '.env') });

const WEBP_DIR = path.join(REPO_ROOT, 'tools', 'data', 'output', 'webp_assets');
const MANIFEST_OUT = path.join(REPO_ROOT, 'web', 'src', 'lib', 'data', 'asset-manifest.json');
const BUCKET = 'game-assets';

interface ExtractedEntry {
  name: string;
  folder: string;
  file: string;
  w: number;
  h: number;
  bytes: number;
}

interface ExtractionManifest {
  total_extracted: number;
  total_bytes: number;
  by_folder: Record<string, number>;
  assets: ExtractedEntry[];
}

function pickCard(assetsByName: Map<string, string>, preferred: string[], fallbackPrefix: string): string | null {
  for (const p of preferred) {
    const hit = assetsByName.get(p);
    if (hit) return hit;
  }
  for (const [k, v] of assetsByName.entries()) {
    if (k.startsWith(fallbackPrefix)) return v;
  }
  return null;
}

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Ensure public bucket `game-assets` exists
  const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
  if (listErr) throw listErr;
  const exists = (buckets ?? []).some((b) => b.name === BUCKET);
  if (!exists) {
    const { error: createErr } = await supabase.storage.createBucket(BUCKET, {
      public: true,
      allowedMimeTypes: ['image/webp', 'image/png', 'application/json'],
      fileSizeLimit: 2 * 1024 * 1024, // 2MB per asset max
    });
    if (createErr) throw createErr;
    console.log(`[upload-game-assets] Created public bucket '${BUCKET}'`);
  } else {
    console.log(`[upload-game-assets] Bucket '${BUCKET}' already exists`);
  }

  const extraction: ExtractionManifest = JSON.parse(
    await fs.readFile(path.join(WEBP_DIR, 'extraction_manifest.json'), 'utf8'),
  );

  // 2. Upload all WebP assets in batches of 12
  const CONCURRENCY = 12;
  let uploaded = 0;
  const assetsByName = new Map<string, string>();
  const baseUrl = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}`;

  for (let i = 0; i < extraction.assets.length; i += CONCURRENCY) {
    const batch = extraction.assets.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (item) => {
        const localFile = path.join(WEBP_DIR, item.file);
        const buf = await fs.readFile(localFile);
        const { error } = await supabase.storage.from(BUCKET).upload(item.file, buf, {
          contentType: 'image/webp',
          cacheControl: '31536000',
          upsert: true,
        });
        if (error) throw new Error(`Failed uploading ${item.file}: ${error.message}`);
        uploaded++;
        assetsByName.set(item.name, `${baseUrl}/${item.file}`);
      }),
    );
  }

  console.log(
    `[upload-game-assets] Uploaded ${uploaded} WebP assets (${(extraction.total_bytes / 1024 / 1024).toFixed(2)} MB) to '${BUCKET}'`,
  );

  // 3. Build web/src/lib/data/asset-manifest.json
  const progressCards: Record<string, string> = {};
  const cardDefs: Array<[string, string[], string]> = [
    ['progress_stats_general', ['save_game_int_cred_fin_cont', 'weather_bg_sun_clear'], 'grid_sml_l_ch1'],
    ['progress_vehicles', ['grid_sml_l_ch4_mny_car', 'grid_sml_l_ch1_bil_wheel'], 'grid_sml_l_ch4_mny'],
    ['progress_weapons', ['weaponspec_melee_spade_01a', 'grid_sml_l_ch3_rob_bank'], 'weaponspec_'],
    ['progress_animals', ['weather_bg_sun_clouds', 'weather_bg_rain'], 'weather_bg_'],
    ['progress_gear', ['equipment_outfit', 'equipment_armor'], 'equipment_'],
    ['progress_collectibles', ['grid_sml_l_ch2_mtl_cont', 'grid_sml_l_ch1_int_plnsh'], 'grid_sml_l_ch2'],
    ['progress_activities', ['grid_sml_l_ch4_clb_party', 'grid_sml_l_ch2_clb_meet'], 'grid_sml_l_ch4_clb'],
    ['progress_contacts', ['grid_sml_l_ch2_bil_motel', 'grid_sml_l_ch4_clb_promo'], 'grid_sml_l_ch2_bil'],
    ['progress_gangs', ['grid_sml_l_ch1_com_kbos_clean', 'grid_sml_l_ch1_com_kbos_colat'], 'grid_sml_l_ch1_com'],
    ['progress_robberies', ['grid_sml_l_ch3_rob_bank', 'grid_sml_l_ch4_mny_hotel'], 'grid_sml_l_ch3_rob'],
    ['progress_challenges', ['grid_sml_l_ch5_coa_helis', 'grid_sml_l_ch3_ao_show_l_exp'], 'grid_sml_l_ch5'],
    ['progress_story_summary', ['save_game_int_cred_fin_cont', 'grid_sml_l_ch1_int_plnsh'], 'save_game_'],
  ];
  for (const [slug, prefs, fb] of cardDefs) {
    const url = pickCard(assetsByName, prefs, fb);
    if (url) progressCards[slug] = url;
  }

  const protagonists: Record<string, string> = {};
  if (assetsByName.has('contact_jason')) protagonists.jason = assetsByName.get('contact_jason')!;
  if (assetsByName.has('contact_lucia')) protagonists.lucia = assetsByName.get('contact_lucia')!;

  const icons: Record<string, string> = {};
  const iconPairs: Array<[string, string]> = [
    ['cat_mission', 'filter_story'],
    ['cat_weapon', 'filter_weapons'],
    ['cat_weapon_variant', 'filter_weapons'],
    ['cat_store', 'filter_shop'],
    ['cat_convenience', 'filter_shop'],
    ['cat_vehicle', 'filter_vehicles'],
    ['cat_vehicle_distinct', 'vehicle_garage'],
    ['cat_race', 'veh_boost'],
    ['cat_notable_race', 'veh_boost'],
    ['cat_race_challenge', 'trophy'],
    ['cat_stunt', 'veh_engine'],
    ['cat_stunt_jump', 'veh_engine'],
    ['cat_challenge', 'trophy'],
    ['cat_range', 'map_crosshair'],
    ['cat_range_unlocked', 'map_crosshair'],
    ['cat_range_medal', 'trophy'],
    ['cat_basketball', 'filter_activities'],
    ['cat_meditation', 'filter_activities'],
    ['cat_fitness', 'filter_activities'],
    ['cat_styles', 'filter_activities'],
    ['cat_style', 'filter_activities'],
    ['cat_fish', 'equipment_fishing'],
    ['cat_maritime', 'vehicle_anchor'],
    ['cat_submerged', 'vehicle_anchor'],
    ['cat_wreck', 'vehicle_anchor'],
    ['cat_gear', 'equipment_armor'],
    ['cat_safe', 'lock'],
    ['cat_safehouse', 'veh_key'],
    ['cat_property', 'veh_key'],
    ['cat_armored', 'veh_cargo'],
    ['cat_landmark', 'filter_exploration'],
    ['cat_pin', 'filter_exploration'],
    ['cat_contact', 'contact_jason'],
    ['cat_kenton', 'contact_kenton'],
    ['cat_bret', 'contact_brian'],
  ];
  for (const [iconKey, assetName] of iconPairs) {
    const url = assetsByName.get(assetName);
    if (url) icons[iconKey] = url;
  }

  const entities: Record<string, string> = {};
  for (const [name, url] of assetsByName.entries()) {
    entities[name] = url;
  }

  const manifest = {
    version: new Date().toISOString().slice(0, 10),
    generatedAt: new Date().toISOString(),
    bucket: BUCKET,
    baseUrl,
    counts: {
      total: uploaded,
      ...extraction.by_folder,
    },
    protagonists,
    progressCards,
    icons,
    entities,
  };

  await fs.mkdir(path.dirname(MANIFEST_OUT), { recursive: true });
  await fs.writeFile(MANIFEST_OUT, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`[upload-game-assets] Wrote manifest to ${MANIFEST_OUT}`);
}

main().catch((err) => {
  console.error('[upload-game-assets] Fatal error:', err);
  process.exit(1);
});
