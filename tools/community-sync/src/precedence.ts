import type { ConfidenceLevel, StagingEntity } from './schemas.js';

const CONFIDENCE_RANK: Record<ConfidenceLevel, number> = {
  editorial: 4,
  official_dump: 3,
  corroborated: 2,
  community: 1,
};

export interface ExistingCatalogEntitySnapshot {
  id: string;
  canonical_key: string;
  name_en: string;
  name_pt_br: string;
  summary_pt_br: string;
  min_chapter: number;
  protagonist_req: 'any' | 'jason' | 'lucia' | 'both';
  confidence: ConfidenceLevel;
  field_locks: Record<string, boolean>;
}

/**
 * Resolves field-level updates honoring:
 *   editorial > official_dump > corroborated > community
 * and never overwriting any field locked in `field_locks`.
 */
export function computeSafeEntityPatch(
  existing: ExistingCatalogEntitySnapshot,
  incoming: StagingEntity,
): Partial<ExistingCatalogEntitySnapshot> | null {
  const incomingRank = CONFIDENCE_RANK[incoming.confidence];
  const existingRank = CONFIDENCE_RANK[existing.confidence];

  if (incomingRank < existingRank) {
    return null;
  }

  const patch: Partial<ExistingCatalogEntitySnapshot> = {};
  const locks = existing.field_locks ?? {};

  if (!locks.name_en && incoming.name_en !== existing.name_en) {
    patch.name_en = incoming.name_en;
  }
  if (!locks.name_pt_br && incoming.name_pt_br !== existing.name_pt_br) {
    patch.name_pt_br = incoming.name_pt_br;
  }
  if (
    !locks.summary_pt_br &&
    incoming.summary_pt_br &&
    incoming.summary_pt_br !== existing.summary_pt_br
  ) {
    patch.summary_pt_br = incoming.summary_pt_br;
  }
  if (!locks.min_chapter && incoming.min_chapter !== existing.min_chapter) {
    patch.min_chapter = incoming.min_chapter;
  }
  if (
    !locks.protagonist_req &&
    incoming.protagonist_req !== existing.protagonist_req
  ) {
    patch.protagonist_req = incoming.protagonist_req;
  }

  if (Object.keys(patch).length === 0) {
    return null;
  }
  if (incomingRank > existingRank) {
    patch.confidence = incoming.confidence;
  }
  return patch;
}
