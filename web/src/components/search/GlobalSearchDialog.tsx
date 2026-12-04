'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, MapPin, Search, X } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface GlobalSearchDialogProps {
  openRef: React.MutableRefObject<() => void>;
}

export function GlobalSearchDialog({ openRef }: GlobalSearchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { entities, categories, progressMap, spoilerChapterCap } = useKalaga();
  const [query, setQuery] = useState('');

  useEffect(() => {
    openRef.current = () => {
      setQuery('');
      dialogRef.current?.showModal();
    };

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuery('');
        dialogRef.current?.showModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openRef]);

  function handleClose() {
    const dlg = dialogRef.current;
    if (!dlg) return;
    dlg.close();
    dlg.returnValue = '';
  }

  const categoryBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c])),
    [categories],
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return entities.slice(0, 12);

    const hits = [];
    for (const ent of entities) {
      if (ent.min_chapter > spoilerChapterCap) continue;
      if (
        ent.name_pt_br.toLowerCase().includes(q) ||
        ent.name_en.toLowerCase().includes(q) ||
        ent.canonical_key.toLowerCase().includes(q) ||
        ent.category_slug.toLowerCase().includes(q)
      ) {
        hits.push(ent);
        if (hits.length >= 25) break;
      }
    }
    return hits;
  }, [entities, query, spoilerChapterCap]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="global-search-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
      }}
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
          <h1
            id="global-search-title"
            className="font-display text-lg font-bold tracking-wide uppercase"
          >
            Busca Offline da Enciclopédia
          </h1>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar busca"
            className="flex h-9 w-9 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
          <Input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar veículos, armas, gangues, cofres, WAINK, locais..."
            className="h-11 pl-9"
          />
        </div>

        <div className="mt-3 max-h-[55dvh] divide-y divide-[var(--border-hairline)] overflow-y-auto rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          {matches.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--text-secondary)]">
              Nenhum item encontrado até o Capítulo {spoilerChapterCap}.
            </div>
          ) : (
            matches.map((ent) => {
              const cat = categoryBySlug.get(ent.category_slug);
              const done = progressMap.get(ent.id)?.status === 'completed';
              return (
                <button
                  key={ent.id}
                  type="button"
                  onClick={() => {
                    handleClose();
                    router.push(`/mapa?entity=${encodeURIComponent(ent.id)}`);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-elevated)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {ent.name_pt_br}
                      </span>
                      {done && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <span>{cat?.name_pt_br ?? ent.category_slug}</span>
                      {ent.name_en !== ent.name_pt_br && (
                        <span className="text-[var(--text-muted)]">· {ent.name_en}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {cat?.counts_for_100 && (
                      <Badge variant="outline" className="border-[#F45B69]/40 text-[#F45B69]">
                        100%
                      </Badge>
                    )}
                    <MapPin className="h-4 w-4 text-[var(--text-muted)]" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </dialog>
  );
}
