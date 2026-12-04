'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Search,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { PROGRESS_CARDS_12 } from '@/lib/data/static-game-knowledge';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function ProgressoCardDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const card = PROGRESS_CARDS_12.find((c) => c.slug === slug);

  const { categories, entities, progressMap, spoilerChapterCap, toggleEntityProgress } =
    useKalaga();
  const [search, setSearch] = useState('');

  const categories100 = useMemo(
    () => categories.filter((c) => c.counts_for_100),
    [categories],
  );

  const completedByCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entities) {
      if (progressMap.get(e.id)?.status === 'completed') {
        m.set(e.category_slug, (m.get(e.category_slug) ?? 0) + 1);
      }
    }
    return m;
  }, [entities, progressMap]);

  const cardEntities = useMemo(() => {
    if (!card) return [];
    const allowedCats = new Set(card.categorySlugs);
    const q = search.trim().toLowerCase();
    return entities
      .filter((e) => {
        if (!allowedCats.has(e.category_slug)) return false;
        if (q.length >= 2) {
          return (
            e.name_pt_br.toLowerCase().includes(q) ||
            e.name_en.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 120);
  }, [card, entities, search]);

  if (!card) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-sm text-[var(--text-secondary)]">Cartão não encontrado.</p>
        <Link href="/progresso" className="mt-4 inline-block text-sm text-[#F45B69]">
          Voltar para Progresso
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <Link
            href="/progresso"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[#F45B69]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Progresso ({card.index}/12)
          </Link>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
            {card.index}. {card.namePtBr}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{card.descriptionPtBr}</p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Filtrar em ${card.namePtBr}...`}
            className="pl-9"
          />
        </div>
      </div>

      {/* Special 100% Audit Panel inside 1. Estatísticas */}
      {card.slug === 'estatisticas' && (
        <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold uppercase">
              Auditoria dos 35 Requisitos de 100%
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <Badge className="bg-[#F59E0B]/20 text-[#F59E0B]">
                Tudo-ou-Nada (Zero Folga)
              </Badge>
              <Badge variant="outline">Com Folga Estratégica</Badge>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {categories100.map((cat) => {
              const done = completedByCat.get(cat.slug) ?? 0;
              const req = cat.required_for_100 ?? cat.total_in_game;
              const slack = Math.max(0, cat.total_in_game - req);
              const pct = req > 0 ? Math.min(100, Math.round((done / req) * 100)) : 0;
              return (
                <div
                  key={cat.slug}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {cat.name_pt_br}
                    </span>
                    {cat.is_all_or_nothing ? (
                      <Badge className="shrink-0 bg-[#F59E0B]/20 text-[10px] text-[#F59E0B]">
                        Exige 100%
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        Folga +{slack}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs tabular-nums text-[var(--text-secondary)]">
                    <span>
                      {done} / {req} (no jogo: {cat.total_in_game})
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <Progress value={pct} className="mt-1.5 h-1.5" />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Official PS5 Sub-Tabs */}
      <Tabs defaultValue={card.subTabs[0]?.slug ?? 'todos'} className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-[var(--bg-surface)] p-1">
          {card.subTabs.map((st) => (
            <TabsTrigger
              key={st.slug}
              value={st.slug}
              className="data-[state=active]:bg-[#F45B69] data-[state=active]:text-[#0E0D11]"
            >
              {st.labelPtBr}
            </TabsTrigger>
          ))}
        </TabsList>

        {card.subTabs.map((st) => (
          <TabsContent key={st.slug} value={st.slug} className="space-y-3">
            {cardEntities.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
                Nenhum item nesta visualização (ou filtrado pela Cortina Anti-Spoiler / busca). Consulte também o{' '}
                <Link href="/mapa" className="text-[#F45B69] underline">
                  Mapa Interativo
                </Link>
                .
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                {cardEntities.map((ent) => {
                  const lockedBySpoiler = ent.min_chapter > spoilerChapterCap;
                  const done = progressMap.get(ent.id)?.status === 'completed';

                  return (
                    <div
                      key={ent.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className={lockedBySpoiler ? 'spoiler-blurred min-w-0' : 'min-w-0'}>
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {ent.name_pt_br}
                          </span>
                          {ent.is_missable && (
                            <Badge className="bg-[#F59E0B]/15 text-[#F59E0B]">
                              <AlertTriangle className="mr-1 h-3 w-3" />
                              Perdível
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-[10px]">
                            Cap. {ent.min_chapter}
                          </Badge>
                        </div>
                        {ent.summary_pt_br && (
                          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                            {ent.summary_pt_br}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/mapa?entity=${encodeURIComponent(ent.id)}`}
                          aria-label={`Ver ${ent.name_pt_br} no mapa`}
                          className="flex h-9 w-9 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[#F45B69] hover:text-[#F45B69]"
                        >
                          <MapPin className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => void toggleEntityProgress(ent.id)}
                          className={`flex h-9 items-center gap-1.5 rounded px-3 text-xs font-semibold transition-colors ${
                            done
                              ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                              : 'border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[#F45B69]'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {done ? 'Feito' : 'Marcar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
