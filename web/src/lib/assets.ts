import assetManifest from './data/asset-manifest.json';

export type AssetMode = 'supabase_webp' | 'private_dump' | 'vector_svg';

export interface AssetManifestData {
  version: string;
  generatedAt: string;
  bucket: string;
  baseUrl: string;
  counts: Record<string, number>;
  protagonists: Record<string, string>;
  progressCards: Record<string, string>;
  icons: Record<string, string>;
  entities: Record<string, string>;
}

export const ASSET_MANIFEST: AssetManifestData = assetManifest as AssetManifestData;

/**
 * Base path for the compiled MapLibre GL JS sprite sheet (1x and @2x).
 */
export const MAP_SPRITE_BASE_PATH = '/sprites/kalaga-map';

export function getAssetMode(): AssetMode {
  const configured = process.env.NEXT_PUBLIC_ASSET_MODE;
  if (configured === 'vector_svg') return 'vector_svg';
  if (configured === 'private_dump') return 'private_dump';
  return 'supabase_webp';
}

export interface ResolvedAsset {
  mode: AssetMode;
  iconKey: string;
  src: string;
  isOfficialDump: boolean;
}

/**
 * Decouples every catalog icon_key from its visual delivery source so
 * the app uses official WebP assets hosted on Supabase Storage (`game-assets`)
 * with deterministic fallback to local SVG icons.
 */
export function resolveIconAsset(iconKey: string): ResolvedAsset {
  const sanitizedKey = iconKey.replace(/[^a-zA-Z0-9_-]/g, '');
  const mode = getAssetMode();

  if (mode === 'supabase_webp' || mode === 'private_dump') {
    const officialUrl = ASSET_MANIFEST.icons[sanitizedKey];
    if (officialUrl) {
      return {
        mode,
        iconKey: sanitizedKey,
        src: officialUrl,
        isOfficialDump: true,
      };
    }
  }

  return {
    mode: 'vector_svg',
    iconKey: sanitizedKey,
    src: `/assets/svg/${sanitizedKey}.svg`,
    isOfficialDump: false,
  };
}

/**
 * Resolves the official WebP artwork URL for any of the 12 Progress Cards.
 */
export function resolveProgressCardAsset(cardSlug: string): string | null {
  return ASSET_MANIFEST.progressCards[cardSlug] ?? null;
}

/**
 * Resolves the official WebP portrait URL for Jason or Lucia.
 */
export function resolveProtagonistPortrait(protagonist: 'jason' | 'lucia'): string | null {
  return ASSET_MANIFEST.protagonists[protagonist] ?? null;
}

/**
 * Resolves an official WebP thumbnail/portrait/card URL for an entity slug or texture key.
 */
export function resolveEntityAsset(slugOrKey: string): string | null {
  const normalized = slugOrKey
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return (
    ASSET_MANIFEST.entities[normalized] ??
    ASSET_MANIFEST.entities[`contact_${normalized}`] ??
    ASSET_MANIFEST.entities[`equipment_${normalized}`] ??
    ASSET_MANIFEST.entities[`weapon_${normalized}`] ??
    ASSET_MANIFEST.entities[`weaponspec_${normalized}`] ??
    null
  );
}
