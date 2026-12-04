'use client';

import Link from 'next/link';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { PROGRESS_CARDS_12 } from '@/lib/data/static-game-knowledge';
import { resolveProgressCardAsset } from '@/lib/assets';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

export default function ProgressoHubPage() {
  const { categories, entities, progressMap, spoilerChapterCap } = useKalaga();
  const showSpoilers = spoilerChapterCap >= 5;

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
    <div className="mx-auto w-full max-w-[1440px] space-y-5 px-3 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-hairline)] pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wider uppercase sm:text-4xl">
            Progresso
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            12 cartões do menu do jogo. Toque em qualquer cartão para filtrar e marcar itens.
          </p>
        </div>

        <Link
          href="/enciclopedia"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold tracking-wider uppercase transition-colors hover:border-[var(--accent-coral)]"
        >
          <BookOpen className="h-4 w-4 text-[var(--accent-coral)]" />
          Enciclopédia
        </Link>
      </div>

      {/* 12 Official GTA VI Progress Cards with WebP Art */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
          const artUrl = resolveProgressCardAsset(card.assetKey);
          const desc = showSpoilers ? card.descriptionPtBr : card.descriptionSafePtBr;

          return (
            <Link
              key={card.slug}
              href={`/progresso/${card.slug}`}
              className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-all hover:border-[var(--accent-coral)]"
            >
              {/* Card Artwork Header */}
              <div className="relative h-28 w-full overflow-hidden bg-[#14101D]">
                {artUrl && (
                  <img
                    src={artUrl}
                    alt={card.namePtBr}
                    loading="lazy"
                    className="h-full w-full object-cover object-center opacity-80 transition-transform duration-300 group-hover:scale-105 group-hover:opacity-95"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#181422] via-[#181422]/30 to-transparent" />
                <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
                  <span className="rounded bg-[#110E17]/80 px-2 py-0.5 tabular-nums text-[11px] font-semibold text-[var(--text-secondary)] backdrop-blur-xs">
                    {card.index} / 12
                  </span>
                  {hasAllOrNothing && (
                    <Badge className="bg-[#F59E0B]/20 text-[11px] text-[#F59E0B] backdrop-blur-xs">
                      Tudo-ou-Nada
                    </Badge>
                  )}
                </div>
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col justify-between p-4 pt-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold tracking-wide uppercase text-[var(--text-primary)]">
                      {card.namePtBr}
                    </h2>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-coral)]" />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {desc}
                  </p>
                </div>

                <div className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[var(--text-muted)]">
                      {card.subTabs.length} sub-aba(s)
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {doneTotal} / {targetTotal || '—'}
                    </span>
                  </div>
                  <Progress value={pct} className="h-1.5 bg-[var(--bg-canvas)]" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
