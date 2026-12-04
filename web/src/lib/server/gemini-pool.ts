import { GoogleGenAI } from '@google/genai';

const MODEL_CHAIN = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Fail-closed sliding-window rate limiter per user/IP to prevent LLM wallet-draining.
 */
export function checkServerRateLimit(
  bucketKey: string,
  maxRequests = 15,
  windowMs = 60_000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const current = rateBuckets.get(bucketKey);

  if (!current || current.resetAt <= now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function getServerGeminiKeys(): string[] {
  const raw = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    ...(process.env.GEMINI_API_KEYS?.split(',') ?? []),
  ]
    .map((k) => k?.trim())
    .filter((k): k is string => Boolean(k && k.length > 10));

  return [...new Set(raw)];
}

export function getServerModelChain(): string[] {
  const preferred = process.env.GEMINI_MODEL?.trim();
  if (!preferred || preferred === 'gemini-2.5-flash') {
    return [...MODEL_CHAIN];
  }
  return [preferred, ...MODEL_CHAIN.filter((m) => m !== preferred)];
}

function isQuotaOrTransient(msg: string): boolean {
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('UNAVAILABLE') ||
    /rate limit/i.test(msg)
  );
}

export async function runStructuredGeminiInteraction<T>(params: {
  systemInstruction: string;
  input: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mime_type: string }
    | { type: 'audio'; data: string; mime_type: string }
  >;
  schema: Record<string, unknown>;
  parse: (raw: unknown) => T;
}): Promise<{ data: T; modelUsed: string }> {
  const keys = getServerGeminiKeys();
  if (keys.length === 0) {
    throw new Error('Server Gemini API keys not configured');
  }

  const models = getServerModelChain();
  let lastError: unknown;

  for (const model of models) {
    for (const apiKey of keys) {
      const client = new GoogleGenAI({ apiKey });
      try {
        const interaction = await client.interactions.create({
          model,
          store: false,
          system_instruction: params.systemInstruction,
          input: params.input,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: params.schema,
          },
        });

        const text = interaction.output_text;
        if (!text) {
          throw new Error('Empty model response');
        }
        const parsed = params.parse(JSON.parse(text));
        return { data: parsed, modelUsed: model };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (!isQuotaOrTransient(msg)) {
          break;
        }
      }
    }
  }

  throw new Error(
    `Gemini Vision/NLP fallback exhausted: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}
