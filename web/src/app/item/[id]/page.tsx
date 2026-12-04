'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { EntityDetailContent } from '@/components/catalog/EntityDetailView';

export default function ItemDetailPage() {
  const params = useParams<{ id: string }>();
  const rawId = decodeURIComponent(params.id ?? '');
  const { entities, categories, pins, catalogReady } = useKalaga();

  const entity = useMemo(
    () => entities.find((e) => e.id === rawId || e.canonical_key === rawId) ?? null,
    [entities, rawId],
  );

  const category = useMemo(
    () =>
      entity
        ? categories.find((c) => c.slug === entity.category_slug) ?? null
        : null,
    [categories, entity],
  );

  const hasPin = useMemo(
    () => (entity ? pins.some((p) => p.entity_id === entity.id) : false),
    [entity, pins],
  );

  if (!catalogReady) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-[var(--text-secondary)]">
        Carregando ficha do item...
      </div>
    );
  }

  if (!entity) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-12">
        <p className="text-sm text-[var(--text-secondary)]">Item não encontrado no catálogo.</p>
        <Link href="/progresso" className="inline-flex items-center gap-1.5 text-sm text-[var(--accent-coral)]">
          <ArrowLeft className="h-4 w-4" />
          Voltar para Progresso
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-5 sm:px-6 sm:py-8">
      <Link
        href="/progresso"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-coral)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Voltar para Progresso
      </Link>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 p-5 sm:p-6">
        <EntityDetailContent entity={entity} category={category} hasPin={hasPin} />
      </div>
    </div>
  );
}
