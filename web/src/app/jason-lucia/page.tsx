'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Heart, Save, ShieldCheck } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  BEST_ENDING_CHECKLIST,
  CRIMINAL_PROFILES,
  RELATIONSHIP_TIERS,
  SECRET_PERMANENT_BOOSTS,
} from '@/lib/data/static-game-knowledge';
import { resolveProtagonistPortrait } from '@/lib/assets';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Database } from '@/types/database';

type ProtagonistRow = Database['tracker']['Tables']['protagonist_states']['Row'];

const EMPTY_STATES: Record<'jason' | 'lucia', Partial<ProtagonistRow>> = {
  jason: {
    character_slug: 'jason',
    criminal_profile: 'professional',
    cash_on_hand_usd: 0,
    buckme_earned_usd: 0,
    money_spent_usd: 0,
    height_cm: 186,
    weight_kg: 94,
    sleep_state: 'Descanso Pleno',
    nutrition_state: 'Alimentado',
    calories_state: 'Equilíbrio',
    physique_state: 'Atlético',
    musculature_state: 'Média',
    body_fat_state: 'Baixa',
    strength_level: 1,
    cardio_level: 1,
    focus_level: 1,
    favorite_vehicle: '',
    favorite_weapon: '',
    perm_boosts_done: [],
  },
  lucia: {
    character_slug: 'lucia',
    criminal_profile: 'professional',
    cash_on_hand_usd: 0,
    buckme_earned_usd: 0,
    money_spent_usd: 0,
    height_cm: 168,
    weight_kg: 60,
    sleep_state: 'Descanso Pleno',
    nutrition_state: 'Alimentada',
    calories_state: 'Equilíbrio',
    physique_state: 'Atlética',
    musculature_state: 'Média',
    body_fat_state: 'Baixa',
    strength_level: 1,
    cardio_level: 1,
    focus_level: 1,
    favorite_vehicle: '',
    favorite_weapon: '',
    perm_boosts_done: [],
  },
};

export default function JasonLuciaPage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { user, playthrough, spoilerChapterCap, openAuthDialog, refreshPlaythrough } =
    useKalaga();

  const [relTier, setRelTier] = useState(2);
  const [savings, setSavings] = useState(0);
  const [abePaid, setAbePaid] = useState(false);
  const [states, setStates] = useState(EMPTY_STATES);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [manualRevealEndgame, setManualRevealEndgame] = useState(false);

  const showEndgameSpoilers = spoilerChapterCap >= 5 || manualRevealEndgame;
  const jasonPortrait = resolveProtagonistPortrait('jason');
  const luciaPortrait = resolveProtagonistPortrait('lucia');

  useEffect(() => {
    if (playthrough) {
      setRelTier(playthrough.relationship_tier);
      setSavings(playthrough.family_savings_usd);
      setAbePaid(playthrough.abe_fee_paid);
    }
  }, [playthrough]);

  useEffect(() => {
    if (!user || !playthrough) return;
    supabase
      .schema('tracker')
      .from('protagonist_states')
      .select('*')
      .eq('playthrough_id', playthrough.id)
      .then(({ data }) => {
        if (!data) return;
        setStates((prev) => {
          const next = { ...prev };
          for (const row of data) {
            const slug = row.character_slug as 'jason' | 'lucia';
            if (slug === 'jason' || slug === 'lucia') {
              next[slug] = row;
            }
          }
          return next;
        });
      });
  }, [playthrough, supabase, user]);

  async function saveCoupleMeta() {
    if (!user || !playthrough) {
      openAuthDialog();
      return;
    }
    setSaving(true);
    setSavedNotice(null);
    await supabase
      .schema('tracker')
      .from('playthroughs')
      .update({
        relationship_tier: relTier,
        family_savings_usd: Math.max(0, savings),
        abe_fee_paid: abePaid,
      })
      .eq('id', playthrough.id)
      .eq('user_id', user.id);
    await refreshPlaythrough();
    setSaving(false);
    setSavedNotice('Estado da dupla salvo na nuvem.');
  }

  async function saveCharacter(slug: 'jason' | 'lucia') {
    if (!user || !playthrough) {
      openAuthDialog();
      return;
    }
    setSaving(true);
    setSavedNotice(null);
    const st = states[slug];
    await supabase
      .schema('tracker')
      .from('protagonist_states')
      .update({
        criminal_profile: st.criminal_profile,
        cash_on_hand_usd: Number(st.cash_on_hand_usd ?? 0),
        buckme_earned_usd: Number(st.buckme_earned_usd ?? 0),
        money_spent_usd: Number(st.money_spent_usd ?? 0),
        height_cm: Number(st.height_cm ?? 175),
        weight_kg: Number(st.weight_kg ?? 70),
        sleep_state: st.sleep_state ?? '',
        nutrition_state: st.nutrition_state ?? '',
        calories_state: st.calories_state ?? '',
        physique_state: st.physique_state ?? '',
        musculature_state: st.musculature_state ?? '',
        body_fat_state: st.body_fat_state ?? '',
        strength_level: Number(st.strength_level ?? 1),
        cardio_level: Number(st.cardio_level ?? 1),
        focus_level: Number(st.focus_level ?? 1),
        favorite_vehicle: st.favorite_vehicle ?? '',
        favorite_weapon: st.favorite_weapon ?? '',
        perm_boosts_done: st.perm_boosts_done ?? [],
      })
      .eq('playthrough_id', playthrough.id)
      .eq('character_slug', slug)
      .eq('user_id', user.id);
    setSaving(false);
    setSavedNotice(`Ficha de ${slug === 'jason' ? 'Jason Duval' : 'Lucia Caminos'} salva.`);
  }

  function updateCharField(
    slug: 'jason' | 'lucia',
    field: keyof ProtagonistRow,
    value: unknown,
  ) {
    setStates((prev) => ({
      ...prev,
      [slug]: {
        ...prev[slug],
        [field]: value,
      },
    }));
  }

  function toggleBoost(slug: 'jason' | 'lucia', boostId: string) {
    const current = (states[slug].perm_boosts_done as string[] | undefined) ?? [];
    const next = current.includes(boostId)
      ? current.filter((x) => x !== boostId)
      : [...current, boostId];
    updateCharField(slug, 'perm_boosts_done', next);
  }

  const savingsPct = Math.min(100, Math.round((savings / 2_000_000) * 100));
  const currentRelMeta =
    RELATIONSHIP_TIERS.find((r) => r.tier === relTier) ?? RELATIONSHIP_TIERS[1];
  const combinedCash =
    Number(states.jason.cash_on_hand_usd ?? 0) + Number(states.lucia.cash_on_hand_usd ?? 0);

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5 px-3 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            {jasonPortrait && (
              <img
                src={jasonPortrait}
                alt="Jason Duval"
                className="h-11 w-11 rounded-full border-2 border-[var(--bg-canvas)] object-cover"
              />
            )}
            {luciaPortrait && (
              <img
                src={luciaPortrait}
                alt="Lucia Caminos"
                className="h-11 w-11 rounded-full border-2 border-[var(--bg-canvas)] object-cover"
              />
            )}
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-wider uppercase">
              Jason e Lucia
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Biometria, perfil criminal, atributos e relacionamento da dupla.
            </p>
          </div>
        </div>
        {savedNotice && (
          <div className="flex items-center gap-2 rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-3 py-2 text-xs text-[#86EFAC]">
            <CheckCircle2 className="h-4 w-4" />
            {savedNotice}
          </div>
        )}
      </div>

      <Tabs defaultValue="jason" className="space-y-5">
        <TabsList className="grid w-full max-w-md grid-cols-3 bg-[var(--bg-surface)] p-1">
          <TabsTrigger
            value="jason"
            className="data-[state=active]:bg-[var(--accent-coral)] data-[state=active]:text-[#110E17]"
          >
            Jason Duval
          </TabsTrigger>
          <TabsTrigger
            value="lucia"
            className="data-[state=active]:bg-[var(--accent-coral)] data-[state=active]:text-[#110E17]"
          >
            Lucia Caminos
          </TabsTrigger>
          <TabsTrigger
            value="dupla"
            className="data-[state=active]:bg-[var(--accent-coral)] data-[state=active]:text-[#110E17]"
          >
            Dupla
          </TabsTrigger>
        </TabsList>

        {/* INDIVIDUAL BIOMETRIC SHEETS (Faithful to GTA VI JASON E LUCIA screen) */}
        {(['jason', 'lucia'] as const).map((slug) => {
          const st = states[slug];
          const maxStrength = slug === 'lucia' ? 5 : 4;
          const profileMeta =
            CRIMINAL_PROFILES.find((p) => p.slug === st.criminal_profile) ??
            CRIMINAL_PROFILES[0];
          const boostsDone = (st.perm_boosts_done as string[] | undefined) ?? [];
          const portrait = slug === 'jason' ? jasonPortrait : luciaPortrait;

          return (
            <TabsContent key={slug} value={slug} className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
              <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 p-4 sm:p-5">
                <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] pb-3">
                  {portrait && (
                    <img
                      src={portrait}
                      alt={slug === 'jason' ? 'Jason Duval' : 'Lucia Caminos'}
                      className="h-12 w-12 rounded-full border border-[var(--border-strong)] object-cover"
                    />
                  )}
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-wider uppercase">
                      {slug === 'jason' ? 'Jason Duval' : 'Lucia Caminos'}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Foco: {profileMeta.focusRule}
                    </p>
                  </div>
                </div>

                {/* Primary Profile + Cash */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Perfil Criminal
                    </label>
                    <select
                      value={st.criminal_profile ?? 'professional'}
                      onChange={(e) =>
                        updateCharField(slug, 'criminal_profile', e.target.value)
                      }
                      className="h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                    >
                      {CRIMINAL_PROFILES.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.labelPtBr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Dinheiro Vivo ($)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={st.cash_on_hand_usd ?? 0}
                      onChange={(e) =>
                        updateCharField(slug, 'cash_on_hand_usd', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                </div>

                {/* Core Attributes (Força, Cárdio, Foco) */}
                <div className="grid grid-cols-3 gap-2.5 border-t border-[var(--border-hairline)] pt-4">
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Força (1–{maxStrength})
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={maxStrength}
                      value={st.strength_level ?? 1}
                      onChange={(e) =>
                        updateCharField(slug, 'strength_level', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Cárdio (1–4)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={4}
                      value={st.cardio_level ?? 1}
                      onChange={(e) =>
                        updateCharField(slug, 'cardio_level', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Foco (1–4)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={4}
                      value={st.focus_level ?? 1}
                      onChange={(e) =>
                        updateCharField(slug, 'focus_level', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                </div>

                {/* Real Game Biometrics (Altura, Peso, Sono, Nutrição, Calorias, Porte Físico, Musculatura, Gordura Corporal) */}
                <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Altura (cm)
                    </label>
                    <Input
                      type="number"
                      value={st.height_cm ?? 175}
                      onChange={(e) =>
                        updateCharField(slug, 'height_cm', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Peso (kg)
                    </label>
                    <Input
                      type="number"
                      step="0.1"
                      value={st.weight_kg ?? 70}
                      onChange={(e) =>
                        updateCharField(slug, 'weight_kg', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Sono
                    </label>
                    <Input
                      value={st.sleep_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'sleep_state', e.target.value)
                      }
                      placeholder="Ex.: Descanso Pleno"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Nutrição
                    </label>
                    <Input
                      value={st.nutrition_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'nutrition_state', e.target.value)
                      }
                      placeholder="Ex.: Alimentado"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Calorias
                    </label>
                    <Input
                      value={st.calories_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'calories_state', e.target.value)
                      }
                      placeholder="Ex.: Equilíbrio"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Porte Físico
                    </label>
                    <Input
                      value={st.physique_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'physique_state', e.target.value)
                      }
                      placeholder="Ex.: Atlético"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Musculatura
                    </label>
                    <Input
                      value={st.musculature_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'musculature_state', e.target.value)
                      }
                      placeholder="Ex.: Média"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Gordura Corporal
                    </label>
                    <Input
                      value={st.body_fat_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'body_fat_state', e.target.value)
                      }
                      placeholder="Ex.: Baixa"
                    />
                  </div>
                </div>

                {/* Favorites */}
                <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Veículo Favorito
                    </label>
                    <Input
                      value={st.favorite_vehicle ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'favorite_vehicle', e.target.value)
                      }
                      placeholder="Ex.: Banshee / Cheetah"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                      Arma Favorita
                    </label>
                    <Input
                      value={st.favorite_weapon ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'favorite_weapon', e.target.value)
                      }
                      placeholder="Ex.: Carabina Tática"
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveCharacter(slug)}
                  className="h-11 w-full bg-[var(--accent-coral)] font-semibold text-[#110E17] hover:bg-[var(--accent-coral-hover)]"
                >
                  <Save className="mr-2 h-4 w-4" />
                  Salvar Ficha de {slug === 'jason' ? 'Jason' : 'Lucia'}
                </Button>
              </section>

              <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold tracking-wider uppercase">
                    Impulsos Permanentes
                  </h2>
                  <span className="tabular-nums text-sm font-semibold text-[#22C55E]">
                    {boostsDone.length} / {SECRET_PERMANENT_BOOSTS.length}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
                  {SECRET_PERMANENT_BOOSTS.map((b) => {
                    const checked = boostsDone.includes(b.id);
                    return (
                      <label
                        key={b.id}
                        className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)]">{b.label}</div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            Bônus: {b.attr}
                          </div>
                        </div>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleBoost(slug, b.id)}
                        />
                      </label>
                    );
                  })}
                </div>
              </section>
            </TabsContent>
          );
        })}

        {/* COUPLE VIEW — Anti-Spoiler Compliant */}
        <TabsContent value="dupla" className="grid gap-5 lg:grid-cols-2">
          <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wider uppercase">
                <Heart className="h-5 w-5 text-[var(--accent-coral)]" />
                Relacionamento
              </h2>
              <span className="tabular-nums text-sm font-semibold text-[var(--accent-coral)]">
                {relTier} / 4 · {currentRelMeta.labelPtBr}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {RELATIONSHIP_TIERS.map((r) => (
                <button
                  key={r.tier}
                  type="button"
                  onClick={() => setRelTier(r.tier)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    relTier === r.tier
                      ? 'border-[var(--accent-coral)] bg-[var(--accent-coral)]/12'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70'
                  }`}
                >
                  <div className="tabular-nums text-xs text-[var(--text-muted)]">
                    Nível {r.tier}/4
                  </div>
                  <div className="mt-0.5 text-sm font-semibold">{r.labelPtBr}</div>
                </button>
              ))}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{currentRelMeta.note}</p>

            {/* Combined Cash Summary (Spoiler-Free) */}
            <div className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-4 py-3">
              <span className="font-display text-sm font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                Saldo Combinado em Mãos
              </span>
              <span className="tabular-nums font-display text-xl font-bold text-[#22C55E]">
                ${combinedCash.toLocaleString('pt-BR')}
              </span>
            </div>

            {/* Endgame Finance Fields ONLY when spoilerChapterCap >= 5 or explicitly unlocked */}
            {showEndgameSpoilers && (
              <div className="space-y-4 border-t border-[var(--border-hairline)] pt-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold">
                      Poupança Familiar BuckMe (Meta: $2.000.000)
                    </label>
                    <span className="tabular-nums text-sm font-bold text-[#22C55E]">
                      {savingsPct}%
                    </span>
                  </div>
                  <Progress value={savingsPct} className="h-2" />
                  <Input
                    type="number"
                    min={0}
                    value={savings}
                    onChange={(e) => setSavings(Number(e.target.value))}
                    className="tabular-nums"
                  />
                </div>

                <label className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
                  <span className="text-sm font-medium">Taxa do Abe quitada ($150.000)</span>
                  <Checkbox
                    checked={abePaid}
                    onCheckedChange={(v) => setAbePaid(Boolean(v))}
                  />
                </label>
              </div>
            )}

            <Button
              type="button"
              disabled={saving}
              onClick={saveCoupleMeta}
              className="h-11 w-full bg-[var(--accent-coral)] font-semibold text-[#110E17] hover:bg-[var(--accent-coral-hover)]"
            >
              <Save className="mr-2 h-4 w-4" />
              {user ? 'Salvar Estado da Dupla' : 'Entrar para Salvar na Nuvem'}
            </Button>
          </section>

          {/* Anti-Spoiler Gate for Endgame Checklist */}
          {showEndgameSpoilers ? (
            <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wider uppercase">
                  <ShieldCheck className="h-5 w-5 text-[#22C55E]" />
                  Reta Final (Cap. 5)
                </h2>
                {spoilerChapterCap < 5 && (
                  <button
                    type="button"
                    onClick={() => setManualRevealEndgame(false)}
                    className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Ocultar
                  </button>
                )}
              </div>
              <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
                {BEST_ENDING_CHECKLIST.map((item) => {
                  const ok =
                    (item.id === 'end-savings' && savings >= 2_000_000) ||
                    (item.id === 'end-abe' && abePaid) ||
                    (item.id === 'end-rel' && relTier >= 4);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <span className={ok ? 'text-[#86EFAC]' : 'text-[var(--text-primary)]'}>
                        {item.label}
                      </span>
                      <span
                        className={`shrink-0 text-xs font-semibold ${
                          ok ? 'text-[#22C55E]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {ok ? 'OK' : 'Pendente'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 p-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-display text-lg font-bold tracking-wider uppercase text-[var(--text-secondary)]">
                  <EyeOff className="h-4 w-4 text-[var(--status-amber)]" />
                  Cortina Anti-Spoiler Ativa (Cap. {spoilerChapterCap})
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Objetivos avançados da campanha ficam ocultos automaticamente até você avançar o seletor de capítulo no topo para o Capítulo 5 ou Pós-Jogo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualRevealEndgame(true)}
                className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Eye className="h-3.5 w-3.5" />
                Exibir spoilers de reta final
              </button>
            </section>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
