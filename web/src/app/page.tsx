'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Camera,
  Map as MapIcon,
  Mic,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import {
  resolveProgressCardAsset,
  resolveProtagonistPortrait,
} from '@/lib/assets';
import { Progress } from '@/components/ui/progress';

export default function HomeHubPage() {
  const {
    categories,
    entities,
    pins,
    progressMap,
    spoilerChapterCap,
    openSearchDialog,
    openVisionDialog,
    openNaturalDialog,
  } = useKalaga();

  const categories100 = categories.filter((c) => c.counts_for_100);
  const completedIds = new Set(
    [...progressMap.values()]
      .filter((m) => m.status === 'completed')
      .map((m) => m.entity_id),
  );

  const entityCatById = new Map(entities.map((e) => [e.id, e.category_slug]));
  let bucketsMet = 0;
  for (const cat of categories100) {
    const req = cat.required_for_100 ?? cat.total_in_game;
    if (req <= 0) continue;
    let done = 0;
    for (const id of completedIds) {
      if (entityCatById.get(id) === cat.slug) done += 1;
    }
    if (done >= req) bucketsMet += 1;
  }

  const pct100 =
    categories100.length > 0
      ? Math.round((bucketsMet / categories100.length) * 1000) / 10
      : 0;

  const mapArt = resolveProgressCardAsset('progress_collectibles');
  const progressArt = resolveProgressCardAsset('progress_stats_general');
  const coupleArt = resolveProgressCardAsset('progress_activities');
  const logArt = resolveProgressCardAsset('progress_story_summary');
  const jasonPortrait = resolveProtagonistPortrait('jason');
  const luciaPortrait = resolveProtagonistPortrait('lucia');

  const HUB_CARDS = [
    {
      href: '/mapa',
      title: 'MAPA DE LEONIDA',
      subtitle: `${pins.length > 0 ? pins.length.toLocaleString('pt-BR') : '13.355'} locais interativos`,
      icon: MapIcon,
      image: mapArt,
    },
    {
      href: '/progresso',
      title: 'PROGRESSO',
      subtitle: '12 cartões · Conclusão 100%',
      icon: Award,
      image: progressArt,
    },
    {
      href: '/jason-lucia',
      title: 'JASON E LUCIA',
      subtitle: 'Biometria, perfil e atributos',
      icon: Users,
      image: coupleArt,
      portraits: [jasonPortrait, luciaPortrait].filter(Boolean) as string[],
    },
    {
      href: '/registro',
      title: 'REGISTRO',
      subtitle: 'Diário, histórico e checkpoints',
      icon: BookOpen,
      image: logArt,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5 px-3 py-4 sm:px-6 sm:py-6">
      {/* Quick Search Bar + Compact Status */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openSearchDialog()}
            className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3.5 text-left text-sm text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Search className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
            <span className="truncate">Buscar locais, veículos, armas, missões...</span>
          </button>

          <button
            type="button"
            onClick={() => openVisionDialog()}
            aria-label="Capturar tela do jogo por OCR"
            title="Foto da Tela (OCR)"
            className="hidden h-11 items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-coral)]/70 sm:flex"
          >
            <Camera className="h-4 w-4 text-[var(--accent-coral)]" />
            <span>Foto (OCR)</span>
          </button>

          <button
            type="button"
            onClick={() => openNaturalDialog()}
            aria-label="Atualizar por áudio ou texto"
            title="Áudio / Texto"
            className="hidden h-11 items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-coral)]/70 sm:flex"
          >
            <Mic className="h-4 w-4 text-[var(--accent-coral)]" />
            <span>Áudio / Texto</span>
          </button>
        </div>

        {/* Compact Progress Strip — shown only when user has markings, otherwise minimal spoiler status */}
        {completedIds.size > 0 ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-4 py-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-display text-sm font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
                Seu Progresso · {completedIds.size.toLocaleString('pt-BR')} marcado(s)
              </span>
              <span className="tabular-nums font-display text-base font-bold text-[var(--text-primary)]">
                {pct100.toFixed(1)}%
              </span>
            </div>
            <Progress value={pct100} className="mt-2 h-1.5 bg-[var(--bg-canvas)]" />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5 truncate">
              <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--status-amber)]" />
              <span className="truncate">
                Cortina Anti-Spoiler:{' '}
                <strong className="font-medium text-[var(--text-secondary)]">
                  {spoilerChapterCap === 6 ? 'Pós-Jogo (Tudo visível)' : `Capítulo ${spoilerChapterCap}`}
                </strong>
              </span>
            </span>
            <span className="shrink-0 tabular-nums">
              {entities.length > 0 ? `${entities.length.toLocaleString('pt-BR')} registros` : 'Offline pronto'}
            </span>
          </div>
        )}
      </section>

      {/* 4 Official GTA VI Visual Entry Cards */}
      <section aria-label="Menu do Jogo" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {HUB_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group relative flex aspect-[16/9] w-full flex-col justify-end overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-all hover:border-[var(--accent-coral)] sm:aspect-[4/5]"
            >
              {card.image && (
                <img
                  src={card.image}
                  alt={card.title}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center opacity-75 transition-transform duration-300 group-hover:scale-105 group-hover:opacity-90"
                />
              )}

              {/* Subtle GTA VI plum vignette */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#110E17] via-[#181422]/45 to-transparent" />

              {/* Protagonist portraits badge for Jason e Lucia */}
              {card.portraits && card.portraits.length > 0 && (
                <div className="absolute top-3 left-3 flex -space-x-2">
                  {card.portraits.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt={i === 0 ? 'Jason' : 'Lucia'}
                      loading="lazy"
                      className="h-10 w-10 rounded-full border-2 border-[#14101D] object-cover shadow-md"
                    />
                  ))}
                </div>
              )}

              {/* Bottom translucent strip (faithful to GTA VI pause menu cards) */}
              <div className="relative z-10 flex items-end justify-between gap-2 border-t border-white/10 bg-[#14101D]/82 px-3.5 py-3 backdrop-blur-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
                    <h2 className="truncate font-display text-xl font-bold tracking-wider uppercase text-[var(--text-primary)]">
                      {card.title}
                    </h2>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                    {card.subtitle}
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-coral)]" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
