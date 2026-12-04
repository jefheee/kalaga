'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Eye,
  KeyRound,
  MapPin,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { resolveEntityAsset, resolveIconAsset } from '@/lib/assets';
import type { OfflineCategoryRecord, OfflineEntityRecord } from '@/lib/dexie/db';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface EntityDetailContentProps {
  entity: OfflineEntityRecord;
  category?: OfflineCategoryRecord | null;
  hasPin?: boolean;
  onClose?: () => void;
}

const ATTR_LABELS_PT: Record<string, string> = {
  district_name: 'Região / Bairro',
  area: 'Área',
  region: 'Condado',
  near: 'Referência Próxima',
  set_name: 'Conjunto / Coleção',
  vehicle_manufacturer: 'Fabricante',
  vehicle_class: 'Classe do Veículo',
  safe_code: 'Código do Cofre',
  unlock_hint: 'Dica / Requisito',
  faction_tier: 'Nível da Facção',
  ops_expected: 'Operações Esperadas',
  real_place: 'Inspiração Real',
};

export function EntityDetailContent({
  entity,
  category,
  hasPin = true,
  onClose,
}: EntityDetailContentProps) {
  const { progressMap, toggleEntityProgress } = useKalaga();
  const currentStatus = progressMap.get(entity.id)?.status ?? null;
  const isCompleted = currentStatus === 'completed';
  const isDiscovered = currentStatus === 'discovered';

  const attrs = (entity.attributes ?? {}) as Record<string, unknown>;
  const iconRes = category?.icon_key ? resolveIconAsset(category.icon_key) : null;
  const thumbUrl =
    resolveEntityAsset(entity.name_en) ??
    resolveEntityAsset(entity.canonical_key) ??
    (iconRes?.isOfficialDump ? iconRes.src : null);

  const safeCode =
    typeof attrs.safe_code === 'string' && attrs.safe_code.trim()
      ? attrs.safe_code.trim()
      : null;
  const unlockHint =
    typeof attrs.unlock_hint === 'string' && attrs.unlock_hint.trim()
      ? attrs.unlock_hint.trim()
      : null;
  const weaponStats =
    attrs.weapon_stats && typeof attrs.weapon_stats === 'object'
      ? (attrs.weapon_stats as Record<string, unknown>)
      : null;

  const displayAttrs: Array<{ label: string; value: string }> = [];
  for (const [key, label] of Object.entries(ATTR_LABELS_PT)) {
    if (key === 'safe_code' || key === 'unlock_hint') continue;
    const raw = attrs[key];
    if (raw == null) continue;
    const val = String(raw).trim();
    if (!val || val === '?' || val === 'undefined') continue;
    // Avoid duplicating district_name and area if identical
    if (key === 'area' && attrs.district_name === raw) continue;
    displayAttrs.push({ label, value: val });
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex min-w-0 items-start gap-3">
          {thumbUrl && (
            <img
              src={thumbUrl}
              alt={entity.name_pt_br}
              className="h-14 w-14 shrink-0 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] object-cover"
            />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {category && (
                <Badge variant="outline" className="text-[11px]">
                  {category.name_pt_br}
                </Badge>
              )}
              {category?.counts_for_100 && (
                <Badge className="bg-[var(--accent-coral)]/20 text-[11px] text-[var(--accent-coral)]">
                  Conta para 100%
                </Badge>
              )}
              {entity.is_missable && (
                <Badge className="bg-[#F59E0B]/20 text-[11px] text-[#F59E0B]">
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  Perdível
                </Badge>
              )}
              <Badge variant="outline" className="text-[10px]">
                Cap. {entity.min_chapter}+
              </Badge>
            </div>

            <h2 className="mt-1.5 break-words font-display text-2xl font-bold tracking-wide text-[var(--text-primary)] sm:text-3xl">
              {entity.name_pt_br}
            </h2>
            {entity.name_en && entity.name_en !== entity.name_pt_br && (
              <p className="text-xs text-[var(--text-muted)]">
                Nome original (EN): {entity.name_en}
              </p>
            )}
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ficha"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Special Highlights: Safe Code / Unlock Hint */}
      {(safeCode || unlockHint) && (
        <div className="flex flex-wrap gap-2">
          {safeCode && (
            <div className="flex items-center gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-3 py-2 text-xs font-semibold text-[#F59E0B]">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span className="font-mono">Código: {safeCode}</span>
            </div>
          )}
          {unlockHint && (
            <div className="flex items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-xs text-sky-200">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{unlockHint}</span>
            </div>
          )}
        </div>
      )}

      {/* Summary & Guide Notes */}
      {(entity.summary_pt_br || entity.guide_notes_pt_br) && (
        <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          {entity.summary_pt_br && <p>{entity.summary_pt_br}</p>}
          {entity.guide_notes_pt_br && (
            <p className="border-t border-[var(--border-hairline)] pt-2 text-xs text-[var(--text-primary)]">
              {entity.guide_notes_pt_br}
            </p>
          )}
        </div>
      )}

      {/* Weapon Stats if present */}
      {weaponStats && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4">
          <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
            Especificações de Arma
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {Object.entries(weaponStats).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5">
                <span className="capitalize text-[var(--text-muted)]">{k}</span>
                <span className="font-semibold text-[var(--text-primary)]">{String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Structured Attributes Table */}
      {displayAttrs.length > 0 && (
        <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
          {displayAttrs.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
            >
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <Tag className="h-3 w-3 shrink-0" />
                {row.label}
              </span>
              <span className="text-right font-medium text-[var(--text-primary)]">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Actions: Status + View on Map */}
      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
        <Button
          type="button"
          onClick={() => void toggleEntityProgress(entity.id, isCompleted ? undefined : 'completed')}
          className={`h-11 flex-1 gap-2 text-xs font-semibold ${
            isCompleted
              ? 'bg-[#22C55E] text-[#110E17] hover:bg-[#4ADE80]'
              : 'bg-[var(--accent-coral)] text-[#110E17] hover:bg-[var(--accent-coral-hover)]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          {isCompleted ? 'Concluído (Remover)' : 'Marcar Concluído'}
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() =>
            void toggleEntityProgress(
              entity.id,
              isDiscovered ? undefined : 'discovered',
            )
          }
          className={`h-11 gap-2 text-xs ${
            isDiscovered ? 'border-sky-400/60 bg-sky-400/10 text-sky-300' : ''
          }`}
        >
          <Eye className="h-4 w-4" />
          {isDiscovered ? 'Descoberto' : 'Marcar Descoberto'}
        </Button>

        {hasPin && (
          <Button asChild variant="outline" className="h-11 gap-2 text-xs">
            <Link href={`/mapa?pin=${encodeURIComponent(entity.id)}`} onClick={onClose}>
              <MapPin className="h-4 w-4 text-[var(--accent-coral)]" />
              Ver no Mapa
            </Link>
          </Button>
        )}
      </div>

      {/* Metadata footer */}
      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span className="flex items-center gap-1">
          <Compass className="h-3 w-3" />
          Fonte: {entity.confidence === 'official_dump' ? 'Dados Oficiais do Jogo' : 'Catálogo Comunidade'}
        </span>
        <Link
          href={`/item/${encodeURIComponent(entity.id)}`}
          onClick={onClose}
          className="text-[var(--accent-coral)] hover:underline"
        >
          Link permanente
        </Link>
      </div>
    </div>
  );
}

interface EntityDetailSheetProps {
  entity: OfflineEntityRecord | null;
  category?: OfflineCategoryRecord | null;
  hasPin?: boolean;
  onClose: () => void;
}

export function EntityDetailSheet({
  entity,
  category,
  hasPin = true,
  onClose,
}: EntityDetailSheetProps) {
  if (!entity) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Ficha completa de ${entity.name_pt_br}`}
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        className="max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:rounded-2xl"
      >
        <EntityDetailContent
          entity={entity}
          category={category}
          hasPin={hasPin}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
