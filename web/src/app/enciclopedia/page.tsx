'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronRight, MapPin, Search } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import type { OfflineEntityRecord } from '@/lib/dexie/db';
import { EntityDetailSheet } from '@/components/catalog/EntityDetailView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const PAGE_SIZE = 50;

export default function EnciclopediaPage() {
  const { categories, entities, pins, progressMap, spoilerChapterCap, toggleEntityProgress } =
    useKalaga();
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedEntity, setSelectedEntity] = useState<OfflineEntityRecord | null>(null);

  const categoryBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c])),
    [categories],
  );
  const pinEntityIds = useMemo(() => new Set(pins.map((p) => p.entity_id)), [pins]);

  // Only show categories that actually have active entities in the dropdown
  const populatedCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entities) {
      if (e.min_chapter <= spoilerChapterCap) {
        counts.set(e.category_slug, (counts.get(e.category_slug) ?? 0) + 1);
      }
    }
    return categories
      .filter((c) => (counts.get(c.slug) ?? 0) > 0)
      .map((c) => ({ ...c, activeCount: counts.get(c.slug) ?? 0 }))
      .sort((a, b) => b.activeCount - a.activeCount);
  }, [categories, entities, spoilerChapterCap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const res: OfflineEntityRecord[] = [];
    for (const ent of entities) {
      if (ent.min_chapter > spoilerChapterCap) continue;
      if (catFilter !== 'all' && ent.category_slug !== catFilter) continue;
      if (q.length >= 2) {
        const district = String(ent.attributes?.district_name ?? '').toLowerCase();
        const hit =
          ent.name_pt_br.toLowerCase().includes(q) ||
          ent.name_en.toLowerCase().includes(q) ||
          ent.summary_pt_br.toLowerCase().includes(q) ||
          district.includes(q);
        if (!hit) continue;
      }
      res.push(ent);
    }
    return res;
  }, [entities, query, catFilter, spoilerChapterCap]);

  const paged = filtered.slice(0, visibleLimit);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 px-3 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wider uppercase">
            Enciclopédia de Leonida
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {filtered.length.toLocaleString('pt-BR')} entradas disponíveis (Cap. {spoilerChapterCap}) em PT-BR com referência EN.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
            <Input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Pesquisar item, bairro, veículo..."
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filtrar por categoria"
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            className="h-10 max-w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
          >
            <option value="all">Todas as categorias ({populatedCategories.length})</option>
            {populatedCategories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name_pt_br} ({c.activeCount})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {paged.map((ent) => {
          const done = progressMap.get(ent.id)?.status === 'completed';
          const cat = categoryBySlug.get(ent.category_slug);
          const district =
            typeof ent.attributes?.district_name === 'string'
              ? ent.attributes.district_name
              : null;
          const hasPin = pinEntityIds.has(ent.id);

          return (
            <div
              key={ent.id}
              className="flex items-center justify-between gap-2.5 px-3.5 py-3 transition-colors hover:bg-[var(--bg-elevated)]/60 sm:px-4"
            >
              <button
                type="button"
                onClick={() => setSelectedEntity(ent)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {ent.name_pt_br}
                  </span>
                  {cat && (
                    <Badge variant="outline" className="text-[10px]">
                      {cat.name_pt_br}
                    </Badge>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)]">
                  {ent.name_en && ent.name_en !== ent.name_pt_br && (
                    <span className="truncate">{ent.name_en}</span>
                  )}
                  {district && (
                    <span className="truncate text-[var(--text-secondary)]">· {district}</span>
                  )}
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                {hasPin && (
                  <Link
                    href={`/mapa?pin=${encodeURIComponent(ent.id)}`}
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
                    aria-label={`Ver ${ent.name_pt_br} no mapa`}
                  >
                    <MapPin className="h-4 w-4" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void toggleEntityProgress(ent.id)}
                  className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                    done
                      ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                      : 'border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-[var(--accent-coral)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{done ? 'Feito' : 'Marcar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEntity(ent)}
                  aria-label="Abrir ficha completa"
                  className="hidden h-9 w-7 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] sm:flex"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length > visibleLimit && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
            className="h-10 px-6 text-xs"
          >
            Carregar mais ({filtered.length - visibleLimit} restantes)
          </Button>
        </div>
      )}

      <EntityDetailSheet
        entity={selectedEntity}
        category={selectedEntity ? categoryBySlug.get(selectedEntity.category_slug) : null}
        hasPin={selectedEntity ? pinEntityIds.has(selectedEntity.id) : false}
        onClose={() => setSelectedEntity(null)}
      />
    </div>
  );
}
