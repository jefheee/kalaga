import Dexie, { type EntityTable } from 'dexie';

export const MAX_GUEST_MARKINGS = 10;

export interface OfflineCategoryRecord {
  id: string;
  slug: string;
  group_slug: 'story_tasks' | 'exploration_activities' | 'discovery' | 'encyclopedia_only';
  name_en: string;
  name_pt_br: string;
  counts_for_100: boolean;
  required_for_100: number | null;
  total_in_game: number;
  is_all_or_nothing: boolean;
  icon_key: string;
  color_hex: string;
  default_map_visible: boolean;
}

export interface OfflineUiSectionRecord {
  slug: string;
  parent_slug: string | null;
  hub_tab: 'jason_lucia' | 'mapa' | 'registro' | 'progresso' | 'ajuda';
  display_order: number;
  name_pt_br: string;
  name_en: string;
  card_index: number | null;
  icon_key: string;
}

export interface OfflineEntityRecord {
  id: string;
  canonical_key: string;
  category_id: string;
  category_slug: string;
  region_slug: string | null;
  parent_set_id: string | null;
  name_pt_br: string;
  name_en: string;
  summary_pt_br: string;
  guide_notes_pt_br: string;
  min_chapter: number;
  expires_chapter: number | null;
  is_missable: boolean;
  protagonist_req: 'any' | 'jason' | 'lucia' | 'both';
  confidence: 'editorial' | 'official_dump' | 'corroborated' | 'community';
  attributes: Record<string, unknown>;
  icon_key: string;
}

export interface OfflinePinRecord {
  pin_id: string;
  entity_id: string;
  category_slug: string;
  icon_key: string;
  color_hex: string;
  counts_for_100: boolean;
  name_pt_br: string;
  name_en: string;
  min_chapter: number;
  is_missable: boolean;
  protagonist_req: 'any' | 'jason' | 'lucia' | 'both';
  x_meters: number;
  y_meters: number;
  real_lat: number | null;
  real_lng: number | null;
}

export interface LocalGuestMarking {
  entity_id: string;
  status: 'discovered' | 'in_progress' | 'completed' | 'skipped';
  protagonist_attributed: 'jason' | 'lucia' | 'both' | null;
  updated_at: string;
  synced_to_cloud: boolean;
}

export interface SyncMetaRecord {
  key: string;
  value: string;
  updated_at: string;
}

export class KalagaOfflineDatabase extends Dexie {
  categories!: EntityTable<OfflineCategoryRecord, 'slug'>;
  uiSections!: EntityTable<OfflineUiSectionRecord, 'slug'>;
  entities!: EntityTable<OfflineEntityRecord, 'id'>;
  pins!: EntityTable<OfflinePinRecord, 'pin_id'>;
  guestMarkings!: EntityTable<LocalGuestMarking, 'entity_id'>;
  syncMeta!: EntityTable<SyncMetaRecord, 'key'>;

  constructor() {
    super('kalaga-offline-v2');
    this.version(2).stores({
      categories: 'slug, group_slug, counts_for_100',
      uiSections: 'slug, parent_slug, hub_tab, card_index',
      entities: 'id, canonical_key, category_slug, min_chapter, protagonist_req',
      pins: 'pin_id, entity_id, category_slug, min_chapter, counts_for_100',
      guestMarkings: 'entity_id, status, synced_to_cloud, updated_at',
      syncMeta: 'key',
    });
  }
}

export const kalagaOfflineDb = new KalagaOfflineDatabase();

/**
 * Enforces the guest offline trial limit (up to 10 markings) before prompting free account sync.
 */
export async function canCreateGuestMarking(entityId: string): Promise<boolean> {
  const existing = await kalagaOfflineDb.guestMarkings.get(entityId);
  if (existing) {
    return true;
  }
  const currentCount = await kalagaOfflineDb.guestMarkings.count();
  return currentCount < MAX_GUEST_MARKINGS;
}
