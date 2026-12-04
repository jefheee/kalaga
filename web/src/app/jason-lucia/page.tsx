'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Heart, Save, ShieldCheck } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  BEST_ENDING_CHECKLIST,
  CRIMINAL_PROFILES,
  RELATIONSHIP_TIERS,
  SECRET_PERMANENT_BOOSTS,
} from '@/lib/data/static-game-knowledge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Database } from '@/types/database';

type ProtagonistRow = Database['tracker']['Tables']['protagonist_states']['Row'];

const DEFAULT_STATES: Record<'jason' | 'lucia', Partial<ProtagonistRow>> = {
  jason: {
    character_slug: 'jason',
    criminal_profile: 'professional',
    cash_on_hand_usd: 48500,
    buckme_earned_usd: 739065,
    money_spent_usd: 630238,
    height_cm: 185,
    weight_kg: 86,
    sleep_state: 'Descansado',
    nutrition_state: 'Equilibrada',
    calories_state: 'Normal',
    physique_state: 'Atlético',
    musculature_state: 'Média',
    body_fat_state: 'Média',
    strength_level: 3,
    cardio_level: 3,
    focus_level: 2,
    favorite_vehicle: '',
    favorite_weapon: '',
    perm_boosts_done: [],
  },
  lucia: {
    character_slug: 'lucia',
    criminal_profile: 'professional',
    cash_on_hand_usd: 52400,
    buckme_earned_usd: 685000,
    money_spent_usd: 412000,
    height_cm: 168,
    weight_kg: 60,
    sleep_state: 'Descansado',
    nutrition_state: 'Equilibrada',
    calories_state: 'Normal',
    physique_state: 'Atlética',
    musculature_state: 'Definida',
    body_fat_state: 'Baixa',
    strength_level: 3,
    cardio_level: 4,
    focus_level: 3,
    favorite_vehicle: '',
    favorite_weapon: '',
    perm_boosts_done: [],
  },
};

export default function JasonLuciaPage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { user, playthrough, openAuthDialog, refreshPlaythrough } = useKalaga();

  const [relTier, setRelTier] = useState(2);
  const [savings, setSavings] = useState(450000);
  const [abePaid, setAbePaid] = useState(false);
  const [states, setStates] = useState(DEFAULT_STATES);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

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
    setSavedNotice('Estado do casal salvo na nuvem.');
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
        sleep_state: st.sleep_state ?? 'Descansado',
        nutrition_state: st.nutrition_state ?? 'Equilibrada',
        calories_state: st.calories_state ?? 'Normal',
        physique_state: st.physique_state ?? 'Atlético',
        musculature_state: st.musculature_state ?? 'Média',
        body_fat_state: st.body_fat_state ?? 'Média',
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

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
            Jason e Lucia — Biometria & Dupla
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Controle de relacionamento, Poupança Familiar BuckMe ($2.000.000), Perfil Criminal e os 8 Impulsos Permanentes.
          </p>
        </div>
        {savedNotice && (
          <div className="flex items-center gap-2 rounded-md border border-[#22C55E]/40 bg-[#22C55E]/10 px-3 py-2 text-xs text-[#86EFAC]">
            <CheckCircle2 className="h-4 w-4" />
            {savedNotice}
          </div>
        )}
      </div>

      <Tabs defaultValue="casal" className="space-y-5">
        <TabsList className="grid w-full max-w-md grid-cols-3 bg-[var(--bg-surface)] p-1">
          <TabsTrigger
            value="casal"
            className="data-[state=active]:bg-[#F45B69] data-[state=active]:text-[#0E0D11]"
          >
            Visão do Casal
          </TabsTrigger>
          <TabsTrigger
            value="jason"
            className="data-[state=active]:bg-[#F45B69] data-[state=active]:text-[#0E0D11]"
          >
            Jason Duval
          </TabsTrigger>
          <TabsTrigger
            value="lucia"
            className="data-[state=active]:bg-[#F45B69] data-[state=active]:text-[#0E0D11]"
          >
            Lucia Caminos
          </TabsTrigger>
        </TabsList>

        {/* COUPLE VIEW */}
        <TabsContent value="casal" className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase">
                <Heart className="h-5 w-5 text-[#F45B69]" />
                Estágio de Relacionamento
              </h2>
              <span className="tabular-nums text-sm font-semibold text-[#F45B69]">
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
                      ? 'border-[#F45B69] bg-[#F45B69]/10'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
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

            <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold">
                  Poupança Familiar BuckMe (Meta Melhor Final: $2.000.000)
                </label>
                <span className="tabular-nums text-sm font-bold text-[#22C55E]">
                  {savingsPct}%
                </span>
              </div>
              <Progress value={savingsPct} className="h-2.5" />
              <Input
                type="number"
                min={0}
                value={savings}
                onChange={(e) => setSavings(Number(e.target.value))}
                className="tabular-nums"
              />
            </div>

            <label className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
              <span className="text-sm font-medium">
                Taxa do Abe quitada ($150.000)
              </span>
              <Checkbox
                checked={abePaid}
                onCheckedChange={(v) => setAbePaid(Boolean(v))}
              />
            </label>

            <Button
              type="button"
              disabled={saving}
              onClick={saveCoupleMeta}
              className="h-11 w-full bg-[#F45B69] font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
            >
              <Save className="mr-2 h-4 w-4" />
              {user ? 'Salvar Visão do Casal' : 'Entrar para Salvar na Nuvem'}
            </Button>
          </section>

          <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase">
              <ShieldCheck className="h-5 w-5 text-[#22C55E]" />
              Checklist do Melhor Final (Pré-Cap. 5)
            </h2>
            <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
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
        </TabsContent>

        {/* INDIVIDUAL BIOMETRIC SHEETS */}
        {(['jason', 'lucia'] as const).map((slug) => {
          const st = states[slug];
          const maxStrength = slug === 'lucia' ? 5 : 4;
          const profileMeta =
            CRIMINAL_PROFILES.find((p) => p.slug === st.criminal_profile) ??
            CRIMINAL_PROFILES[0];
          const boostsDone = (st.perm_boosts_done as string[] | undefined) ?? [];

          return (
            <TabsContent key={slug} value={slug} className="grid gap-6 lg:grid-cols-2">
              <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <h2 className="font-display text-2xl font-bold uppercase">
                  {slug === 'jason' ? 'Jason Duval' : 'Lucia Caminos'} — Finanças & Perfil
                </h2>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Perfil Criminal
                  </label>
                  <select
                    value={st.criminal_profile ?? 'professional'}
                    onChange={(e) =>
                      updateCharField(slug, 'criminal_profile', e.target.value)
                    }
                    className="h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
                  >
                    {CRIMINAL_PROFILES.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.labelPtBr}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    Mecânica de Foco: {profileMeta.focusRule}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Dinheiro Vivo ($)
                    </label>
                    <Input
                      type="number"
                      value={st.cash_on_hand_usd ?? 0}
                      onChange={(e) =>
                        updateCharField(slug, 'cash_on_hand_usd', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Obtido no BuckMe ($)
                    </label>
                    <Input
                      type="number"
                      value={st.buckme_earned_usd ?? 0}
                      onChange={(e) =>
                        updateCharField(slug, 'buckme_earned_usd', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Dinheiro Gasto ($)
                    </label>
                    <Input
                      type="number"
                      value={st.money_spent_usd ?? 0}
                      onChange={(e) =>
                        updateCharField(slug, 'money_spent_usd', Number(e.target.value))
                      }
                      className="tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-[var(--border-hairline)] pt-4">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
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
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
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
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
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

                <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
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
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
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
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Sono
                    </label>
                    <Input
                      value={st.sleep_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'sleep_state', e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Nutrição
                    </label>
                    <Input
                      value={st.nutrition_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'nutrition_state', e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Porte Físico
                    </label>
                    <Input
                      value={st.physique_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'physique_state', e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Musculatura / Gordura
                    </label>
                    <Input
                      value={st.musculature_state ?? ''}
                      onChange={(e) =>
                        updateCharField(slug, 'musculature_state', e.target.value)
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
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
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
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
                  className="h-11 w-full bg-[#F45B69] font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
                >
                  <Save className="mr-2 h-4 w-4" />
                  Salvar Ficha de {slug === 'jason' ? 'Jason' : 'Lucia'}
                </Button>
              </section>

              <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold uppercase">
                    8 Impulsos Permanentes Secretos
                  </h2>
                  <span className="tabular-nums text-sm font-semibold text-[#22C55E]">
                    {boostsDone.length} / 8
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                  {SECRET_PERMANENT_BOOSTS.map((b) => {
                    const checked = boostsDone.includes(b.id);
                    return (
                      <label
                        key={b.id}
                        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div>
                          <div className="font-medium">{b.label}</div>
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
      </Tabs>
    </div>
  );
}
