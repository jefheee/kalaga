export type AssetMode = 'private_dump' | 'vector_svg';

export function getAssetMode(): AssetMode {
  return process.env.NEXT_PUBLIC_ASSET_MODE === 'private_dump'
    ? 'private_dump'
    : 'vector_svg';
}

export interface ResolvedAsset {
  mode: AssetMode;
  iconKey: string;
  src: string;
}

/**
 * Maps abstract Kalaga catalog icon_key -> extracted TTPF PNG filename
 * when NEXT_PUBLIC_ASSET_MODE=private_dump is enabled locally.
 */
const PRIVATE_DUMP_ICON_MAP: Record<string, string> = {
  cat_mission: 'ui_mission.png',
  cat_gang: 'ui_gang.png',
  cat_range: 'ui_shooting_range.png',
  cat_drone: 'ui_drone.png',
  cat_submerged: 'ui_underwater.png',
  cat_bank: 'ui_bank.png',
  cat_bret: 'ui_contact.png',
  cat_safe: 'ui_safe.png',
  cat_payday: 'ui_payday.png',
  cat_smash: 'ui_robbery.png',
  cat_waink: 'ui_waink.png',
  cat_basketball: 'ui_basketball.png',
  cat_flamingo: 'ui_flamingo.png',
  cat_weapon: 'ui_weapon.png',
  cat_stunt: 'ui_stunt.png',
  cat_race: 'ui_race.png',
  cat_vehicle: 'ui_vehicle.png',
  cat_store: 'ui_store.png',
  cat_animal: 'ui_animal.png',
  cat_cards: 'ui_cards.png',
  cat_meditation: 'ui_meditation.png',
};

/**
 * Decouples every catalog icon_key from its visual delivery source so
 * the app runs identically with clean vector SVGs or locally extracted dump sprites.
 */
export function resolveIconAsset(iconKey: string): ResolvedAsset {
  const sanitizedKey = iconKey.replace(/[^a-zA-Z0-9_-]/g, '');
  const mode = getAssetMode();
  if (mode === 'private_dump') {
    const file = PRIVATE_DUMP_ICON_MAP[sanitizedKey] ?? `${sanitizedKey}.png`;
    return {
      mode,
      iconKey: sanitizedKey,
      src: `/assets/dump/${file}`,
    };
  }
  return {
    mode,
    iconKey: sanitizedKey,
    src: `/assets/svg/${sanitizedKey}.svg`,
  };
}
