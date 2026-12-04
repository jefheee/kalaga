'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Database,
  Map as MapIcon,
  Mic,
  ShieldAlert,
  Users,
} from 'lucide-react';
import CountUp from '@/components/CountUp';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

export default function HomeHubPage() {
  const {
    user,
    catalogReady,
    catalogVersion,
    categories,
    entities,
    pins,
    progressMap,
    spoilerChapterCap,
    openVisionDialog,
    openNaturalDialog,
    openAuthDialog,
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

  const allOrNothingCount = categories100.filter((c) => c.is_all_or_nothing).length;
  const pct100 =
    categories100.length > 0
      ? Math.round((bucketsMet / categories100.length) * 1000) / 10
      : 0;

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-6 sm:px-6">
      {/* Top Operational Summary */}
      <section className="grid gap-6 border-b border-[var(--border-hairline)] pb-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <h1 className="font-display text-4xl font-bold tracking-tight text-[var(--text-primary)] uppercase sm:text-5xl">
            Enciclopédia Viva & Tracker 100% de Leonida
          </h1>
          <p className="max-w-2xl text-base text-[var(--text-secondary)]">
            Consulte instantaneamente o mapa completo de Grand Theft Auto VI, códigos de cofres, biometria de Jason e Lucia e os 35 requisitos oficiais de 100% sem paywall e pronto para uso offline.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              asChild
              className="h-11 bg-[#F45B69] px-5 font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
            >
              <Link href="/mapa">
                <MapIcon className="mr-2 h-4 w-4" />
                Abrir Mapa de Leonida
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-11 border-[var(--border-strong)] px-5"
            >
              <Link href="/progresso">
                <Award className="mr-2 h-4 w-4" />
                Painel 100% (12 Cartões)
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openVisionDialog()}
              className="h-11 border-[var(--border-hairline)] px-4"
            >
              <Camera className="mr-2 h-4 w-4 text-[#F45B69]" />
              Ler Foto PS5 (OCR)
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openNaturalDialog()}
              className="h-11 border-[var(--border-hairline)] px-4"
            >
              <Mic className="mr-2 h-4 w-4 text-[#F45B69]" />
              Atualizar por Voz
            </Button>
          </div>
        </div>

        {/* Live Telemetry Strip */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Conclusão 100%
            </h2>
            <span className="tabular-nums text-3xl font-bold text-[var(--text-primary)]">
              <CountUp to={pct100} decimals={1} suffix="%" duration={0.8} />
            </span>
          </div>
          <Progress value={pct100} className="h-2 bg-[var(--bg-elevated)]" />

          <div className="grid grid-cols-3 gap-3 border-t border-[var(--border-hairline)] pt-4 text-xs">
            <div>
              <div className="text-[var(--text-muted)]">Entidades</div>
              <div className="mt-0.5 tabular-nums text-lg font-bold">
                <CountUp to={entities.length} separator="." duration={0.7} />
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">Pinos no Mapa</div>
              <div className="mt-0.5 tabular-nums text-lg font-bold">
                <CountUp to={pins.length} separator="." duration={0.7} />
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">Marcados</div>
              <div className="mt-0.5 tabular-nums text-lg font-bold text-[#22C55E]">
                <CountUp to={completedIds.size} separator="." duration={0.5} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-[#22C55E]" />
              {catalogReady
                ? `Offline IndexedDB (${catalogVersion || 'local'})`
                : 'Sincronizando catálogo...'}
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" />
              Cortina: {spoilerChapterCap === 6 ? 'Pós-Jogo' : `Cap. ${spoilerChapterCap}`}
            </span>
          </div>
        </div>
      </section>

      {/* 4 Official GTA VI Pause Hub Destinations (Proportional Split List) */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold tracking-wide uppercase">
          Menu do Jogo (PT-BR)
        </h2>

        <div className="grid gap-3 md:grid-cols-2">
          <Link
            href="/jason-lucia"
            className="group flex items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[#F45B69]/70 hover:bg-[var(--bg-elevated)]"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[#F45B69]" />
                <h3 className="font-display text-xl font-bold uppercase tracking-wide">
                  JASON E LUCIA
                </h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Relacionamento (1–4), Poupança Familiar BuckMe ($2M), Perfil Criminal, Força/Cárdio/Foco e 8 Impulsos Secretos.
              </p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[#F45B69]" />
          </Link>

          <Link
            href="/mapa"
            className="group flex items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[#F45B69]/70 hover:bg-[var(--bg-elevated)]"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <MapIcon className="h-5 w-5 text-[#F45B69]" />
                <h3 className="font-display text-xl font-bold uppercase tracking-wide">
                  MAPA DE LEONIDA
                </h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Grade 32.768m² em WebGL (MapLibre GL), alternância Mapa Completo / Meu Progresso, 8 grupos de filtros e 19.836 pinos.
              </p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[#F45B69]" />
          </Link>

          <Link
            href="/registro"
            className="group flex items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[#F45B69]/70 hover:bg-[var(--bg-elevated)]"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-[#F45B69]" />
                <h3 className="font-display text-xl font-bold uppercase tracking-wide">
                  REGISTRO & 15 SAVES
                </h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Gestão dos 15 slots manuais do PS5, log de auditoria com Rollback e importador client-side JSON.
              </p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[#F45B69]" />
          </Link>

          <Link
            href="/progresso"
            className="group flex items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[#F45B69]/70 hover:bg-[var(--bg-elevated)]"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <Award className="h-5 w-5 text-[#F45B69]" />
                <h3 className="font-display text-xl font-bold uppercase tracking-wide">
                  PROGRESSO (12 CARTÕES)
                </h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                35 requisitos de 100% ({allOrNothingCount} tudo-ou-nada), veículos, armas, animais, 480 cartas e 9 gangues.
              </p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[#F45B69]" />
          </Link>
        </div>
      </section>

      {/* Bottom Operational Notice */}
      {!user && (
        <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Modo Visitante Ativo (até 10 marcações offline)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Quando quiser sincronizar seus dados entre celular e PC ou usar OCR de capturas, crie sua conta gratuita com 1 clique.
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={() => openAuthDialog()}
            className="h-10 shrink-0 bg-[#F45B69] px-4 text-xs font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
          >
            Criar Conta Gratuita
          </Button>
        </section>
      )}
    </div>
  );
}
