'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MapPin, Search } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export default function EnciclopediaPage() {
  const { categories, entities, progressMap, spoilerChapterCap, toggleEntityProgress } =
    useKalaga();
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const res = [];
    for (const ent of entities) {
      if (ent.min_chapter > spoilerChapterCap) continue;
      if (catFilter !== 'all' && ent.category_slug !== catFilter) continue;
      if (q.length >= 2) {
        const hit =
          ent.name_pt_br.toLowerCase().includes(q) ||
          ent.name_en.toLowerCase().includes(q) ||
          ent.summary_pt_br.toLowerCase().includes(q);
        if (!hit) continue;
      }
      res.push(ent);
      if (res.length >= 100) break;
    }
    return res;
  }, [entities, query, catFilter, spoilerChapterCap]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
            Enciclopédia Viva de Leonida
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {entities.length.toLocaleString('pt-BR')} entradas indexadas offline com nomes PT-BR/EN e procedência verificada.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar item, loja, veículo..."
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filtrar por categoria"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
          >
            <option value="all">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name_pt_br}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {filtered.map((ent) => {
          const done = progressMap.get(ent.id)?.status === 'completed';
          return (
            <div
              key={ent.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{ent.name_pt_br}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {ent.confidence}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                  {ent.name_en} {ent.summary_pt_br ? `· ${ent.summary_pt_br}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/mapa?entity=${encodeURIComponent(ent.id)}`}
                  className="flex h-9 w-9 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[#F45B69]"
                  aria-label="Ver no mapa"
                >
                  <MapPin className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => void toggleEntityProgress(ent.id)}
                  className={`flex h-9 items-center gap-1.5 rounded px-3 text-xs font-semibold ${
                    done
                      ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                      : 'border border-[var(--border-strong)] bg-[var(--bg-elevated)]'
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
    </div>
  );
}
