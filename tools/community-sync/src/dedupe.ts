import type { ConfidenceLevel, ExternalSourceName } from './schemas.js';

export interface RawNormalizedRecord {
  sourceName: ExternalSourceName;
  externalKey: string;
  licenseTag: string;
  sourceSha: string | null;
  kalagaCategorySlug: string;
  upstreamCategorySlug: string;
  nameEn: string;
  namePtBr: string;
  summaryPtBr: string;
  xMeters: number;
  yMeters: number;
  realLat: number | null;
  realLng: number | null;
  dedupeRadiusMeters: number;
  attributes: Record<string, unknown>;
}

export interface MergedStagingEntity {
  canonicalKey: string;
  categorySlug: string;
  nameEn: string;
  namePtBr: string;
  summaryPtBr: string;
  confidence: ConfidenceLevel;
  xMeters: number;
  yMeters: number;
  realLat: number | null;
  realLng: number | null;
  attributes: Record<string, unknown>;
  externalRefs: Array<{
    sourceName: ExternalSourceName;
    externalKey: string;
    licenseTag: string;
    sourceSha: string | null;
  }>;
}

function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function diceSimilarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.85;
  if (na.length < 2 || nb.length < 2) return 0;

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < na.length - 1; i += 1) {
    const bg = na.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) ?? 0) + 1);
  }
  let matches = 0;
  for (let i = 0; i < nb.length - 1; i += 1) {
    const bg = nb.slice(i, i + 2);
    const count = bigramsA.get(bg) ?? 0;
    if (count > 0) {
      matches += 1;
      bigramsA.set(bg, count - 1);
    }
  }
  return (2 * matches) / (na.length - 1 + (nb.length - 1));
}

function slugHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Spatial grid-bucketed deduplication across multiple upstream sources.
 * Uses 15-25m radius for collectibles/safes and 40m for landmarks/buildings,
 * combined with Dice bigram name similarity (>= 0.55) or identical category match.
 */
export function deduplicateCommunityRecords(
  records: RawNormalizedRecord[],
): MergedStagingEntity[] {
  const CELL_SIZE = 50;
  const grid = new Map<string, MergedStagingEntity[]>();
  const merged: MergedStagingEntity[] = [];

  for (const rec of records) {
    const cx = Math.floor(rec.xMeters / CELL_SIZE);
    const cy = Math.floor(rec.yMeters / CELL_SIZE);
    let matchedTarget: MergedStagingEntity | null = null;

    for (let dx = -1; dx <= 1 && !matchedTarget; dx += 1) {
      for (let dy = -1; dy <= 1 && !matchedTarget; dy += 1) {
        const bucket = grid.get(`${cx + dx}:${cy + dy}`);
        if (!bucket) continue;

        for (const candidate of bucket) {
          // Never merge two items from the exact same source + externalKey unless identical key
          const dist = Math.hypot(
            candidate.xMeters - rec.xMeters,
            candidate.yMeters - rec.yMeters,
          );
          if (dist > rec.dedupeRadiusMeters) continue;

          const sameCategory = candidate.categorySlug === rec.kalagaCategorySlug;
          const sim = diceSimilarity(candidate.nameEn, rec.nameEn);
          const sameSource = candidate.externalRefs.some(
            (r) => r.sourceName === rec.sourceName,
          );

          if (!sameSource && (sim >= 0.55 || (sameCategory && dist <= 15))) {
            matchedTarget = candidate;
            break;
          }
        }
      }
    }

    if (matchedTarget) {
      matchedTarget.externalRefs.push({
        sourceName: rec.sourceName,
        externalKey: rec.externalKey,
        licenseTag: rec.licenseTag,
        sourceSha: rec.sourceSha,
      });
      // Two independent sources corroborating the same location elevate confidence
      const distinctSources = new Set(
        matchedTarget.externalRefs.map((r) => r.sourceName),
      );
      if (distinctSources.size >= 2) {
        matchedTarget.confidence = 'corroborated';
      }
      if (!matchedTarget.realLat && rec.realLat) {
        matchedTarget.realLat = rec.realLat;
        matchedTarget.realLng = rec.realLng;
      }
      if (!matchedTarget.summaryPtBr && rec.summaryPtBr) {
        matchedTarget.summaryPtBr = rec.summaryPtBr;
      }
      matchedTarget.attributes = {
        ...rec.attributes,
        ...matchedTarget.attributes,
      };
      continue;
    }

    const baseKey = `${rec.kalagaCategorySlug}:${normalizeName(rec.nameEn).slice(0, 32).replace(/\s+/g, '-')}:${Math.round(rec.xMeters)}_${Math.round(rec.yMeters)}`;
    const canonicalKey = `comm:${baseKey}:${slugHash(`${rec.sourceName}:${rec.externalKey}`)}`;

    const created: MergedStagingEntity = {
      canonicalKey,
      categorySlug: rec.kalagaCategorySlug,
      nameEn: rec.nameEn,
      namePtBr: rec.namePtBr,
      summaryPtBr: rec.summaryPtBr,
      confidence: 'community',
      xMeters: rec.xMeters,
      yMeters: rec.yMeters,
      realLat: rec.realLat,
      realLng: rec.realLng,
      attributes: rec.attributes,
      externalRefs: [
        {
          sourceName: rec.sourceName,
          externalKey: rec.externalKey,
          licenseTag: rec.licenseTag,
          sourceSha: rec.sourceSha,
        },
      ],
    };

    merged.push(created);
    const key = `${cx}:${cy}`;
    const cell = grid.get(key);
    if (cell) {
      cell.push(created);
    } else {
      grid.set(key, [created]);
    }
  }

  return merged;
}
