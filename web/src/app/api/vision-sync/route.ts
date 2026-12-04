import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import {
  checkServerRateLimit,
  runStructuredGeminiInteraction,
} from '@/lib/server/gemini-pool';

const RequestBodySchema = z.object({
  imageBase64: z.string().min(64).max(4_500_000),
  mimeType: z.enum(['image/webp', 'image/jpeg', 'image/png']).default('image/webp'),
});

export const VisionSyncOutputSchema = z.object({
  detected_screen: z.enum([
    'jason_lucia_biometrics',
    'stats_general',
    'stats_jason',
    'stats_lucia',
    'gangs',
    'collections',
    'activities',
    'completion_100',
    'other',
  ]),
  protagonist: z.enum(['jason', 'lucia', 'both', 'none']),
  confidence: z.number().min(0).max(1),
  protagonist_patch: z
    .object({
      criminal_profile: z
        .enum([
          'professional',
          'hardened',
          'brutal',
          'violent',
          'psycho',
          'irredeemable',
        ])
        .nullable(),
      cash_on_hand_usd: z.number().nonnegative().nullable(),
      money_spent_usd: z.number().nonnegative().nullable(),
      buckme_earned_usd: z.number().nonnegative().nullable(),
      strength_level: z.number().int().min(1).max(5).nullable(),
      cardio_level: z.number().int().min(1).max(4).nullable(),
      focus_level: z.number().int().min(1).max(4).nullable(),
      favorite_vehicle: z.string().nullable(),
      favorite_weapon: z.string().nullable(),
    })
    .nullable(),
  category_counters: z.array(
    z.object({
      category_slug_hint: z.string(),
      label_pt_br: z.string(),
      current_value: z.number(),
      max_value: z.number().nullable(),
    }),
  ),
  raw_metrics: z.array(
    z.object({
      label_pt_br: z.string(),
      value_raw: z.string(),
      numeric_value: z.number().nullable(),
    }),
  ),
});

const VISION_SYNC_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'detected_screen',
    'protagonist',
    'confidence',
    'protagonist_patch',
    'category_counters',
    'raw_metrics',
  ],
  properties: {
    detected_screen: {
      type: 'string',
      enum: [
        'jason_lucia_biometrics',
        'stats_general',
        'stats_jason',
        'stats_lucia',
        'gangs',
        'collections',
        'activities',
        'completion_100',
        'other',
      ],
    },
    protagonist: {
      type: 'string',
      enum: ['jason', 'lucia', 'both', 'none'],
    },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    protagonist_patch: {
      type: ['object', 'null'],
      additionalProperties: false,
      required: [
        'criminal_profile',
        'cash_on_hand_usd',
        'money_spent_usd',
        'buckme_earned_usd',
        'strength_level',
        'cardio_level',
        'focus_level',
        'favorite_vehicle',
        'favorite_weapon',
      ],
      properties: {
        criminal_profile: {
          type: ['string', 'null'],
          enum: [
            'professional',
            'hardened',
            'brutal',
            'violent',
            'psycho',
            'irredeemable',
            null,
          ],
        },
        cash_on_hand_usd: { type: ['number', 'null'] },
        money_spent_usd: { type: ['number', 'null'] },
        buckme_earned_usd: { type: ['number', 'null'] },
        strength_level: { type: ['integer', 'null'] },
        cardio_level: { type: ['integer', 'null'] },
        focus_level: { type: ['integer', 'null'] },
        favorite_vehicle: { type: ['string', 'null'] },
        favorite_weapon: { type: ['string', 'null'] },
      },
    },
    category_counters: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'category_slug_hint',
          'label_pt_br',
          'current_value',
          'max_value',
        ],
        properties: {
          category_slug_hint: { type: 'string' },
          label_pt_br: { type: 'string' },
          current_value: { type: 'number' },
          max_value: { type: ['number', 'null'] },
        },
      },
    },
    raw_metrics: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['label_pt_br', 'value_raw', 'numeric_value'],
        properties: {
          label_pt_br: { type: 'string' },
          value_raw: { type: 'string' },
          numeric_value: { type: ['number', 'null'] },
        },
      },
    },
  },
} as const;

function isAuthorizedTestSecret(req: NextRequest): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  const header = req.headers.get('x-kalaga-dev-secret');
  if (!secret || !header) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(header);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  try {
    const devAuthorized =
      process.env.NODE_ENV !== 'production' && isAuthorizedTestSecret(request);
    const user = devAuthorized ? null : await getAuthenticatedUser();

    if (!devAuthorized && !user) {
      return NextResponse.json(
        { error: 'Autenticação necessária para usar o Vision Sync.' },
        { status: 401 },
      );
    }

    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    const rl = checkServerRateLimit(`vision:${user?.id ?? ip}`, 12, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Limite temporário atingido. Tente em ${rl.retryAfterSec}s.` },
        { status: 429 },
      );
    }

    const rawBody: unknown = await request.json();
    const parsedBody = RequestBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: 'Payload de imagem inválido.' },
        { status: 400 },
      );
    }

    const cleanBase64 = parsedBody.data.imageBase64.replace(
      /^data:image\/[a-zA-Z+]+;base64,/,
      '',
    );

    const { data, modelUsed } = await runStructuredGeminiInteraction({
      systemInstruction: `Você lê capturas do jogo Grand Theft Auto VI em PT-BR (PS5 / Xbox).
Extraia métricas numéricas exatas (dinheiro em USD, contadores X/Y, níveis Força/Cárdio/Foco, Perfil Criminal e favoritos) para revisão antes de gravar no tracker.`,
      input: [
        {
          type: 'text',
          text: 'Extraia os dados estruturados desta captura do GTA VI em JSON conforme o schema.',
        },
        {
          type: 'image',
          data: cleanBase64,
          mime_type: parsedBody.data.mimeType,
        },
      ],
      schema: VISION_SYNC_JSON_SCHEMA as unknown as Record<string, unknown>,
      parse: (raw) => VisionSyncOutputSchema.parse(raw),
    });

    return NextResponse.json({
      ok: true,
      modelUsed,
      extraction: data,
    });
  } catch (err) {
    console.error('[api/vision-sync] error:', err);
    return NextResponse.json(
      { error: 'Não foi possível analisar a captura no momento.' },
      { status: 500 },
    );
  }
}
