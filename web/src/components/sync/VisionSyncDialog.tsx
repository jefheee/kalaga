'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Loader2, Upload, X } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { Database, Json } from '@/types/database';

interface VisionSyncDialogProps {
  openRef: React.MutableRefObject<() => void>;
}

interface VisionExtractionPayload {
  detected_screen: string;
  protagonist_scope: string;
  summary_pt_br: string;
  protagonist_updates: {
    character_slug: 'jason' | 'lucia' | null;
    cash_on_hand_usd: number | null;
    buckme_earned_usd: number | null;
    money_spent_usd: number | null;
    strength_level: number | null;
    cardio_level: number | null;
    focus_level: number | null;
    criminal_profile: string | null;
    favorite_vehicle: string | null;
    favorite_weapon: string | null;
  } | null;
  stat_metrics: Array<{
    label_pt_br: string;
    value_raw: string;
    value_numeric: number | null;
    max_numeric: number | null;
  }>;
  confidence: number;
}

async function resizeImageToWebpBase64(file: File, maxDim = 1400): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.84);
}

export function VisionSyncDialog({ openRef }: VisionSyncDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { user, playthrough, openAuthDialog, refreshPlaythrough } = useKalaga();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VisionExtractionPayload | null>(null);
  const [editableCash, setEditableCash] = useState('');
  const [editableStrength, setEditableStrength] = useState('');
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  useEffect(() => {
    openRef.current = () => {
      setError(null);
      setAppliedMsg(null);
      dialogRef.current?.showModal();
    };
  }, [openRef]);

  function handleClose() {
    const dlg = dialogRef.current;
    if (!dlg) return;
    dlg.close();
    dlg.returnValue = '';
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!user) {
      handleClose();
      openAuthDialog();
      return;
    }

    setBusy(true);
    setError(null);
    setResult(null);
    setAppliedMsg(null);

    try {
      const dataUrl = await resizeImageToWebpBase64(file, 1400);
      const res = await fetch('/api/vision-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/webp',
          fileName: file.name,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        modelUsed?: string;
        error?: string;
        extraction?: {
          detected_screen: string;
          protagonist: 'jason' | 'lucia' | 'both' | 'none';
          confidence: number;
          protagonist_patch: {
            criminal_profile: string | null;
            cash_on_hand_usd: number | null;
            money_spent_usd: number | null;
            buckme_earned_usd: number | null;
            strength_level: number | null;
            cardio_level: number | null;
            focus_level: number | null;
            favorite_vehicle: string | null;
            favorite_weapon: string | null;
          } | null;
          category_counters?: Array<{
            category_slug_hint: string;
            label_pt_br: string;
            current_value: number;
            max_value: number | null;
          }>;
          raw_metrics?: Array<{
            label_pt_br: string;
            value_raw: string;
            numeric_value: number | null;
          }>;
        };
      };
      if (!res.ok || !json.extraction) {
        throw new Error(json.error ?? 'Falha na leitura OCR.');
      }
      const ext = json.extraction;
      const charSlug: 'jason' | 'lucia' | null =
        ext.protagonist === 'jason' || ext.protagonist === 'lucia'
          ? ext.protagonist
          : null;
      const normalized: VisionExtractionPayload = {
        detected_screen: ext.detected_screen,
        protagonist_scope: ext.protagonist,
        summary_pt_br: `Tela detectada: ${ext.detected_screen} (${ext.protagonist}) · modelo ${json.modelUsed ?? 'gemini'}`,
        protagonist_updates: ext.protagonist_patch
          ? {
              ...ext.protagonist_patch,
              character_slug: charSlug,
            }
          : null,
        stat_metrics: [
          ...(ext.raw_metrics ?? []).map((m) => ({
            label_pt_br: m.label_pt_br,
            value_raw: m.value_raw,
            value_numeric: m.numeric_value,
            max_numeric: null,
          })),
          ...(ext.category_counters ?? []).map((c) => ({
            label_pt_br: c.label_pt_br,
            value_raw:
              c.max_value != null
                ? `${c.current_value}/${c.max_value}`
                : String(c.current_value),
            value_numeric: c.current_value,
            max_numeric: c.max_value,
          })),
        ],
        confidence: ext.confidence,
      };
      setResult(normalized);
      setEditableCash(
        normalized.protagonist_updates?.cash_on_hand_usd?.toString() ?? '',
      );
      setEditableStrength(
        normalized.protagonist_updates?.strength_level?.toString() ?? '',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar captura.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCommitDiff() {
    if (!user || !playthrough || !result) return;
    setBusy(true);
    setError(null);
    try {
      const scope: 'general' | 'jason' | 'lucia' =
        result.protagonist_scope === 'jason'
          ? 'jason'
          : result.protagonist_scope === 'lucia'
            ? 'lucia'
            : 'general';

      // 1. Store stat snapshot
      const metricsObj: Record<string, Json> = {};
      for (const m of result.stat_metrics) {
        metricsObj[m.label_pt_br] = m.value_numeric ?? m.value_raw;
      }
      await supabase.schema('tracker').from('stat_snapshots').insert({
        playthrough_id: playthrough.id,
        user_id: user.id,
        scope,
        metrics_json: metricsObj,
        source: 'vlm_ocr',
      });

      // 2. Apply protagonist updates if detected
      const pu = result.protagonist_updates;
      const targetChar =
        pu?.character_slug ?? (scope === 'jason' || scope === 'lucia' ? scope : null);
      if (targetChar) {
        const patch: Database['tracker']['Tables']['protagonist_states']['Update'] = {};
        if (editableCash.trim() !== '' && Number.isFinite(Number(editableCash))) {
          patch.cash_on_hand_usd = Math.max(0, Math.round(Number(editableCash)));
        }
        if (
          editableStrength.trim() !== '' &&
          Number.isFinite(Number(editableStrength))
        ) {
          patch.strength_level = Math.max(
            1,
            Math.min(5, Math.round(Number(editableStrength))),
          );
        }
        if (pu?.buckme_earned_usd != null)
          patch.buckme_earned_usd = Math.round(pu.buckme_earned_usd);
        if (pu?.money_spent_usd != null)
          patch.money_spent_usd = Math.round(pu.money_spent_usd);
        if (pu?.favorite_vehicle) patch.favorite_vehicle = pu.favorite_vehicle;
        if (pu?.favorite_weapon) patch.favorite_weapon = pu.favorite_weapon;
        if (pu?.criminal_profile)
          patch.criminal_profile = pu.criminal_profile as Database['tracker']['Tables']['protagonist_states']['Row']['criminal_profile'];

        if (Object.keys(patch).length > 0) {
          await supabase
            .schema('tracker')
            .from('protagonist_states')
            .update(patch)
            .eq('playthrough_id', playthrough.id)
            .eq('character_slug', targetChar)
            .eq('user_id', user.id);
        }
      }

      // 3. Audit log for rollback support
      await supabase.schema('tracker').from('sync_audit_logs').insert({
        playthrough_id: playthrough.id,
        user_id: user.id,
        sync_source: 'vlm_ocr',
        diff_payload: {
          screen: result.detected_screen,
          metrics_count: result.stat_metrics.length,
          summary: result.summary_pt_br,
        },
      });

      await refreshPlaythrough();
      setAppliedMsg('Dados aplicados ao seu progresso com registro de auditoria.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gravar atualização.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="vision-sync-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
      }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h1
              id="vision-sync-title"
              className="font-display text-2xl font-bold tracking-wide uppercase"
            >
              Capturar Tela do Jogo (OCR)
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Envie uma foto da tela de Estatísticas, Jason e Lucia, Gangues ou Coleções. A imagem é compactada no navegador antes do envio.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar sincronização por foto"
            className="flex h-10 w-10 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex cursor-pointer items-center justify-center gap-3 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 text-sm font-medium transition-colors hover:border-[#F45B69]">
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#F45B69]" />
            ) : (
              <Camera className="h-5 w-5 text-[#F45B69]" />
            )}
            <span>{busy ? 'Analisando captura...' : 'Selecionar ou fotografar tela do jogo (Console / PC)'}</span>
            <Upload className="h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelect}
              className="sr-only"
            />
          </label>

          {error && (
            <div className="rounded-md border border-[#F45B69]/40 bg-[#F45B69]/10 px-3 py-2 text-xs text-[#FDA4AF]">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Revisão antes de aplicar
                </span>
                <Badge variant="outline">
                  {result.detected_screen} · {Math.round(result.confidence * 100)}%
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{result.summary_pt_br}</p>

              {(editableCash !== '' || editableStrength !== '') && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {editableCash !== '' && (
                    <div>
                      <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                        Dinheiro Vivo ($)
                      </label>
                      <Input
                        type="number"
                        value={editableCash}
                        onChange={(e) => setEditableCash(e.target.value)}
                        className="tabular-nums"
                      />
                    </div>
                  )}
                  {editableStrength !== '' && (
                    <div>
                      <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                        Nível de Força (1-5)
                      </label>
                      <Input
                        type="number"
                        min={1}
                        max={5}
                        value={editableStrength}
                        onChange={(e) => setEditableStrength(e.target.value)}
                        className="tabular-nums"
                      />
                    </div>
                  )}
                </div>
              )}

              {result.stat_metrics.length > 0 && (
                <div className="max-h-44 divide-y divide-[var(--border-hairline)] overflow-y-auto rounded border border-[var(--border-hairline)]">
                  {result.stat_metrics.slice(0, 14).map((m, i) => (
                    <div
                      key={`${m.label_pt_br}-${i}`}
                      className="flex items-center justify-between px-3 py-1.5 text-xs"
                    >
                      <span className="text-[var(--text-secondary)]">{m.label_pt_br}</span>
                      <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                        {m.value_raw}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {appliedMsg ? (
                <div className="flex items-center gap-2 rounded bg-[#22C55E]/10 px-3 py-2 text-xs text-[#86EFAC]">
                  <Check className="h-4 w-4" />
                  {appliedMsg}
                </div>
              ) : (
                <Button
                  type="button"
                  disabled={busy}
                  onClick={handleCommitDiff}
                  className="h-11 w-full bg-[#F45B69] font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
                >
                  Confirmar e Gravar Alterações
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
