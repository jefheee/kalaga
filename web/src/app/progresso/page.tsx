'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { PROGRESS_CARDS_12 } from '@/lib/data/static-game-knowledge';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

export default function ProgressoHubPage() {
  const { categories, entities, progressMap } = useKalaga();

  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const completedCountByCat = new Map<string, number>();

  for (const ent of entities) {
    if (progressMap.get(ent.id)?.status === 'completed') {
      completedCountByCat.set(
        ent.category_slug,
        (completedCountByCat.get(ent.category_slug) ?? 0) + 1,
      );
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
            Progresso — 12 Cartões Oficiais
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Estrutura fiel ao menu de pausa PT-BR do PS5. Toque em qualquer cartão para navegar pelas sub-abas e marcar itens.
          </p>
        </div>

        <Link
          href="/enciclopedia"
          className="inline-flex h-10 items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold uppercase tracking-wider hover:border-[#F45B69]"
        >
          <BookOpen className="h-4 w-4 text-[#F45B69]" />
          Enciclopédia Completa
        </Link>
      </div>

      {/* 12 Official GTA VI Progress Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {PROGRESS_CARDS_12.map((card) => {
          let doneTotal = 0;
          let targetTotal = 0;
          let hasAllOrNothing = false;

          for (const slug of card.categorySlugs) {
            const cat = catBySlug.get(slug);
            doneTotal += completedCountByCat.get(slug) ?? 0;
            if (cat) {
              targetTotal += cat.required_for_100 ?? cat.total_in_game;
              if (cat.is_all_or_nothing) hasAllOrNothing = true;
            }
          }

          const pct =
            targetTotal > 0 ? Math.min(100, Math.round((doneTotal / targetTotal) * 100)) : 0;

          return (
            <Link
              key={card.slug}
              href={`/progresso/${card.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[#F45B69]/70 hover:bg-[var(--bg-elevated)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums text-xs font-semibold text-[var(--text-muted)]">
                    {card.index} / 12
                  </span>
                  {hasAllOrNothing && (
                    <Badge className="bg-[#F59E0B]/15 text-[#F59E0B]">
                      Tudo-ou-Nada
                    </Badge>
                  )}
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-[var(--text-primary)]">
                  {card.index}. {card.namePtBr}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {card.descriptionPtBr}
                </p>
              </div>

              <div className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[var(--text-secondary)]">
                    {card.subTabs.length} sub-aba(s)
                  </span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {doneTotal} / {targetTotal || '—'}
                  </span>
                </div>
                <Progress value={pct} className="h-1.5 bg-[var(--bg-canvas)]" />
                <div className="flex items-center justify-end text-xs font-medium text-[#F45B69]">
                  Abrir
                  <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
