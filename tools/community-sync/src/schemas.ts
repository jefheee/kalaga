import { z } from 'zod';

export const ConfidenceLevelSchema = z.enum([
  'editorial',
  'official_dump',
  'corroborated',
  'community',
]);

export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export type CategoryGroupSlug =
  | 'story_tasks'
  | 'exploration_activities'
  | 'discovery'
  | 'encyclopedia_only';

export type ExternalSourceName =
  | 'dump_rage9'
  | 'gtadb'
  | 'gtavimap'
  | 'gta6help'
  | 'open_gta6_map'
  | 'editorial';

export const StagingPinSchema = z.object({
  x_meters: z.number().min(-16_384).max(16_384),
  y_meters: z.number().min(-16_384).max(16_384),
  z_meters: z.number().nullable().optional(),
  real_lat: z.number().min(-90).max(90).nullable().optional(),
  real_lng: z.number().min(-180).max(180).nullable().optional(),
  pin_note_pt_br: z.string().nullable().optional(),
});

export const StagingEntitySchema = z.object({
  source_name: z.enum([
    'dump_rage9',
    'gtadb',
    'gtavimap',
    'gta6help',
    'open_gta6_map',
    'editorial',
  ]),
  external_key: z.string().min(1),
  license_tag: z.string().min(1),
  canonical_key: z.string().min(1),
  category_slug: z.string().min(1),
  name_en: z.string().min(1),
  name_pt_br: z.string().min(1),
  summary_pt_br: z.string().default(''),
  min_chapter: z.number().int().min(1).max(6).default(1),
  protagonist_req: z.enum(['any', 'jason', 'lucia', 'both']).default('any'),
  confidence: ConfidenceLevelSchema,
  attributes: z.record(z.unknown()).default({}),
  pins: z.array(StagingPinSchema).default([]),
});

export type StagingEntity = z.infer<typeof StagingEntitySchema>;

export const SyncDiffSummarySchema = z.object({
  source_name: z.string().min(1),
  commit_sha: z.string().nullable(),
  etag: z.string().nullable(),
  inserted_count: z.number().int().nonnegative(),
  updated_count: z.number().int().nonnegative(),
  deprecated_count: z.number().int().nonnegative(),
});

export type SyncDiffSummary = z.infer<typeof SyncDiffSummarySchema>;
