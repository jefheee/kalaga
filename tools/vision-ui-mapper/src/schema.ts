import { z } from 'zod';

export const SCREEN_FAMILIES = [
  'pause_root',
  'hub_jason_lucia',
  'hub_map',
  'hub_log',
  'hub_progress_grid',
  'progress_stats_general',
  'progress_stats_jason',
  'progress_stats_lucia',
  'progress_vehicles',
  'progress_weapons',
  'progress_animals',
  'progress_gear',
  'progress_collectibles',
  'progress_activities',
  'progress_contacts',
  'progress_gangs',
  'progress_robberies',
  'progress_challenges',
  'progress_story_summary',
  'phone_fitness_app',
  'help_manual',
  'other_unknown',
] as const;

export type ScreenFamily = (typeof SCREEN_FAMILIES)[number];

export const PROTAGONIST_CONTEXTS = [
  'none',
  'general',
  'jason',
  'lucia',
  'both',
] as const;

export const UI_COMPONENT_TYPES = [
  'tab',
  'card',
  'stat_row',
  'filter_toggle',
  'progress_bar',
  'badge',
  'list_item',
  'map_legend',
  'biometric_metric',
  'save_slot',
  'other',
] as const;

export const UiElementSchema = z.object({
  label_pt_br: z.string().min(1),
  value_raw: z.string(),
  value_numeric: z.number().nullable(),
  max_numeric: z.number().nullable(),
  unit_or_badge: z.string().nullable(),
  ui_component_type: z.enum(UI_COMPONENT_TYPES),
});

export const VisionExtractionSchema = z.object({
  screen_family: z.enum(SCREEN_FAMILIES),
  protagonist_context: z.enum(PROTAGONIST_CONTEXTS),
  active_tab_pt_br: z.string(),
  sub_section_pt_br: z.string(),
  progress_card_index: z.number().int().min(1).max(12).nullable(),
  suggested_slug: z.string().min(1),
  ui_elements: z.array(UiElementSchema),
  visual_tokens_observed: z.array(z.string()),
  confidence: z.number().min(0).max(1),
  needs_manual_review: z.boolean(),
  review_reason: z.string().nullable(),
});

export type VisionExtraction = z.infer<typeof VisionExtractionSchema>;
export type UiElement = z.infer<typeof UiElementSchema>;

/**
 * JSON Schema passed directly to Gemini Interactions API `response_format.schema`.
 */
export const VISION_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'screen_family',
    'protagonist_context',
    'active_tab_pt_br',
    'sub_section_pt_br',
    'progress_card_index',
    'suggested_slug',
    'ui_elements',
    'visual_tokens_observed',
    'confidence',
    'needs_manual_review',
    'review_reason',
  ],
  properties: {
    screen_family: {
      type: 'string',
      enum: [...SCREEN_FAMILIES],
    },
    protagonist_context: {
      type: 'string',
      enum: [...PROTAGONIST_CONTEXTS],
    },
    active_tab_pt_br: { type: 'string' },
    sub_section_pt_br: { type: 'string' },
    progress_card_index: { type: ['integer', 'null'] },
    suggested_slug: { type: 'string' },
    ui_elements: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'label_pt_br',
          'value_raw',
          'value_numeric',
          'max_numeric',
          'unit_or_badge',
          'ui_component_type',
        ],
        properties: {
          label_pt_br: { type: 'string' },
          value_raw: { type: 'string' },
          value_numeric: { type: ['number', 'null'] },
          max_numeric: { type: ['number', 'null'] },
          unit_or_badge: { type: ['string', 'null'] },
          ui_component_type: {
            type: 'string',
            enum: [...UI_COMPONENT_TYPES],
          },
        },
      },
    },
    visual_tokens_observed: {
      type: 'array',
      items: { type: 'string' },
    },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    needs_manual_review: { type: 'boolean' },
    review_reason: { type: ['string', 'null'] },
  },
} as const;
