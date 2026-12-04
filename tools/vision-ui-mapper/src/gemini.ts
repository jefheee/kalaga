import { GoogleGenAI } from '@google/genai';
import {
  VISION_RESPONSE_JSON_SCHEMA,
  VisionExtractionSchema,
  type VisionExtraction,
} from './schema.js';

const DEFAULT_MODEL = 'gemini-3.8-flash';
const MODEL_FALLBACK_CHAIN = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const;

const SYSTEM_PROMPT = `Você é um auditor especialista de UI/UX de Grand Theft Auto VI (PS5 / Xbox Series X|S) em Português do Brasil (PT-BR).
Analise a fotografia/captura da tela da TV/console e extraia a estrutura exata visível na interface.

Regras estritas:
1. Classifique 'screen_family' usando exatamente uma das opções do enum:
   - pause_root: menu de pausa inicial
   - hub_jason_lucia: aba JASON E LUCIA (biometria, perfil criminal, dinheiro, peso/altura, humor/sono/físico)
   - hub_map: aba MAPA (mapa de Leonida, painel lateral de filtros, legenda, marcações)
   - hub_log: aba REGISTRO / LOG (notificações, histórico de missões, diálogos)
   - hub_progress_grid: tela principal da aba PROGRESSO mostrando a grade dos 12 cartões
   - progress_stats_general: 1. Estatísticas -> Geral (aba "Geral" ativa)
   - progress_stats_jason: 1. Estatísticas -> Jason (sub-aba "JASON" ativa, ex.: Tempo de jogo ~23:52:24, Dinheiro obtido no BuckMe, Bem-estar, Crime, Procurado masculino, Favoritos)
   - progress_stats_lucia: 1. Estatísticas -> Lucia (sub-aba "LUCIA" ativa)
   - progress_vehicles: 2. Veículos
   - progress_weapons: 3. Armas
   - progress_animals: 4. Animais
   - progress_gear: 5. Equipamento
   - progress_collectibles: 6. Coleções
   - progress_activities: 7. Atividades
   - progress_contacts: 8. Contatos
   - progress_gangs: 9. Gangues
   - progress_robberies: 10. Roubos
   - progress_challenges: 11. Desafios
   - progress_story_summary: 12. Resumo da História
   - phone_fitness_app: tela do celular in-game (ex.: Fitness App, câmera, contatos do celular)
   - help_manual: aba AJUDA do menu de pausa (Aspectos Básicos, Jason e Lucia, Inventário, Veículos, Pressão e Nível de Procurado, Combate, Dinheiro, Exploração, etc.)
   - other_unknown: qualquer outra tela (gameplay sem menu, save/load, configurações, foto borrada)
2. Extraia 'active_tab_pt_br' e 'sub_section_pt_br' exatamente como aparecem na tela.
3. Se houver um cartão numerado (ex. '3 / 12' ou '1. Estatísticas'), preencha 'progress_card_index' (1..12); senão null.
4. Gere 'suggested_slug' em snake_case ASCII curto e descritivo (sem acentos, sem extensão, ex.: 'jason_duval_biometria' ou 'mapa_filtro_historia').
5. Em 'ui_elements', liste todos os cartões, linhas de estatística, filtros laterais, itens de lista ou métricas visíveis com 'label_pt_br', 'value_raw', 'value_numeric', 'max_numeric', 'unit_or_badge' e 'ui_component_type'.
6. Se a imagem estiver cortada, muito escura, com reflexo forte ou ilegível, marque 'needs_manual_review': true e explique em 'review_reason'.`;

export function loadGeminiApiKeys(): string[] {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,
    process.env.GEMINI_API_KEY_5,
  ]
    .map((k) => k?.trim())
    .filter((k): k is string => Boolean(k && k.length > 10));

  return [...new Set(candidates)];
}

export function resolveModelChain(): string[] {
  const requested = process.env.GEMINI_MODEL?.trim();
  if (!requested || requested === 'gemini-2.5-flash') {
    return [...MODEL_FALLBACK_CHAIN];
  }
  return [requested, ...MODEL_FALLBACK_CHAIN.filter((m) => m !== requested)];
}

function isDailyLimitError(msg: string): boolean {
  return /per day|daily|quota.*day/i.test(msg);
}

function isRateOrTransientError(msg: string): boolean {
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('UNAVAILABLE') ||
    /rate limit/i.test(msg)
  );
}

function parseRetryAfterMs(msg: string): number {
  const match = msg.match(/retry in\s+(\d+)\s*s/i);
  if (match?.[1]) {
    return Math.min(60_000, Number(match[1]) * 1000 + 500);
  }
  return 10_000;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GeminiVisionPool {
  private readonly clients: GoogleGenAI[];
  private readonly models: string[];
  private readonly exhaustedDaily = new Set<string>();
  private readonly cooldownUntil = new Map<string, number>();
  private keyCursor = 0;

  constructor(apiKeys: string[], models: string[]) {
    if (apiKeys.length === 0) {
      throw new Error(
        'Nenhuma GEMINI_API_KEY configurada. Preencha GEMINI_API_KEY ou GEMINI_API_KEY_1..3 no .env.',
      );
    }
    this.clients = apiKeys.map((apiKey) => new GoogleGenAI({ apiKey }));
    this.models = models.length > 0 ? models : [DEFAULT_MODEL];
  }

  async extractCapture(
    imageBase64: string,
    fileName: string,
  ): Promise<{ extraction: VisionExtraction; modelUsed: string }> {
    let lastError: unknown;

    for (const model of this.models) {
      for (let round = 1; round <= 3; round += 1) {
        let triedAnyKeyInRound = false;
        let earliestReadyAt = Infinity;

        for (let offset = 0; offset < this.clients.length; offset += 1) {
          const keyIdx = (this.keyCursor + offset) % this.clients.length;
          const pairId = `${keyIdx}:${model}`;

          if (this.exhaustedDaily.has(pairId)) {
            continue;
          }

          const readyAt = this.cooldownUntil.get(pairId) ?? 0;
          const now = Date.now();
          if (readyAt > now) {
            earliestReadyAt = Math.min(earliestReadyAt, readyAt);
            continue;
          }

          triedAnyKeyInRound = true;
          this.keyCursor = (keyIdx + 1) % this.clients.length;
          const client = this.clients[keyIdx]!;

          try {
            const interaction = await client.interactions.create({
              model,
              store: false,
              system_instruction: SYSTEM_PROMPT,
              input: [
                {
                  type: 'text',
                  text: `Analise a captura de tela "${fileName}" do GTA VI em PT-BR e retorne apenas JSON estruturado conforme o schema.`,
                },
                {
                  type: 'image',
                  data: imageBase64,
                  mime_type: 'image/jpeg',
                },
              ],
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: VISION_RESPONSE_JSON_SCHEMA as unknown as Record<
                  string,
                  unknown
                >,
              },
            });

            const rawText = interaction.output_text;
            if (!rawText) {
              throw new Error('Gemini returned empty output_text');
            }
            const parsedJson: unknown = JSON.parse(rawText);
            const validated = VisionExtractionSchema.parse(parsedJson);
            return { extraction: validated, modelUsed: model };
          } catch (err) {
            lastError = err;
            const msg = err instanceof Error ? err.message : String(err);

            if (isDailyLimitError(msg)) {
              this.exhaustedDaily.add(pairId);
              continue;
            }
            if (isRateOrTransientError(msg)) {
              const waitMs = parseRetryAfterMs(msg);
              this.cooldownUntil.set(pairId, Date.now() + waitMs);
              earliestReadyAt = Math.min(earliestReadyAt, Date.now() + waitMs);
              continue;
            }
            // Non-rate error (e.g. model does not support schema): break to next model
            break;
          }
        }

        const allKeysDailyExhausted = this.clients.every((_, idx) =>
          this.exhaustedDaily.has(`${idx}:${model}`),
        );
        if (allKeysDailyExhausted) {
          break;
        }

        if (!triedAnyKeyInRound && earliestReadyAt < Infinity && round < 3) {
          const waitMs = Math.max(500, Math.min(20_000, earliestReadyAt - Date.now()));
          await sleep(waitMs);
        }
      }
    }

    throw new Error(
      `Falha ao classificar "${fileName}" em todos os modelos (${this.models.join(', ')}): ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`,
    );
  }
}
