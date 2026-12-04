'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Shield, Upload } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { Button } from '@/components/ui/button';

interface ParsedImportPreview {
  completedEntityIds: string[];
  unmatchedKeys: string[];
  rawKeysCount: number;
}

export default function ImportarSavePage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { user, playthrough, entities, openAuthDialog, refreshPlaythrough } = useKalaga();

  const [preview, setPreview] = useState<ParsedImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [done, setDone] = useState(false);

  const entityLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entities) {
      map.set(e.id.toLowerCase(), e.id);
      map.set(e.canonical_key.toLowerCase(), e.id);
      map.set(e.name_en.toLowerCase(), e.id);
      map.set(e.name_pt_br.toLowerCase(), e.id);
    }
    return map;
  }, [entities]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setDone(false);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const candidates: string[] = [];

      // Support Kalaga backup JSON (`progress: { entityId: status }`) or community arrays
      if (parsed.progress && typeof parsed.progress === 'object') {
        for (const [k, v] of Object.entries(parsed.progress as Record<string, unknown>)) {
          if (v === 'completed' || v === true) candidates.push(k);
        }
      }
      if (Array.isArray(parsed.completed)) {
        for (const item of parsed.completed) {
          candidates.push(String(item));
        }
      }
      if (Array.isArray(parsed.found)) {
        for (const item of parsed.found) {
          candidates.push(String(item));
        }
      }

      const matched = new Set<string>();
      const unmatched: string[] = [];
      for (const rawKey of candidates) {
        const hit = entityLookup.get(rawKey.trim().toLowerCase());
        if (hit) matched.add(hit);
        else unmatched.push(rawKey);
      }

      setPreview({
        completedEntityIds: [...matched],
        unmatchedKeys: unmatched.slice(0, 20),
        rawKeysCount: candidates.length,
      });
    } catch {
      setError('Arquivo JSON inválido ou formato não reconhecido.');
    }
  }

  async function handleApplyBatch() {
    if (!user || !playthrough) {
      openAuthDialog();
      return;
    }
    if (!preview || preview.completedEntityIds.length === 0) return;

    setApplying(true);
    setError(null);
    try {
      const rows = preview.completedEntityIds.map((entityId) => ({
        playthrough_id: playthrough.id,
        entity_id: entityId,
        user_id: user.id,
        status: 'completed' as const,
        sync_source: 'ps5_save' as const,
      }));

      for (let i = 0; i < rows.length; i += 250) {
        const { error: upErr } = await supabase
          .schema('tracker')
          .from('user_progress')
          .upsert(rows.slice(i, i + 250), { onConflict: 'playthrough_id,entity_id' });
        if (upErr) throw upErr;
      }

      await supabase.schema('tracker').from('sync_audit_logs').insert({
        playthrough_id: playthrough.id,
        user_id: user.id,
        sync_source: 'ps5_save',
        diff_payload: {
          imported_entities: rows.length,
          unmatched_sample: preview.unmatchedKeys.length,
        },
      });

      await refreshPlaythrough();
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar progresso.');
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <Link
          href="/registro"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[#F45B69]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para Registro
        </Link>
        <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide">
          Importador Read-Only de Save / Backup JSON
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Processamento 100% local no navegador: nenhum arquivo de save é enviado para o servidor.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-xs text-[var(--text-secondary)]">
        <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
        <span>
          Compatível com backups exportados do Kalaga e JSONs estruturados de progresso (chaves <code>progress</code>, <code>completed</code> ou <code>found</code>).
        </span>
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center transition-colors hover:border-[#F45B69]">
        <Upload className="h-6 w-6 text-[#F45B69]" />
        <span className="text-sm font-semibold">Selecionar arquivo .json</span>
        <input
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="sr-only"
        />
      </label>

      {error && (
        <div className="rounded-md border border-[#F45B69]/40 bg-[#F45B69]/10 px-4 py-3 text-sm text-[#FDA4AF]">
          {error}
        </div>
      )}

      {preview && (
        <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <h2 className="font-display text-xl font-bold uppercase">Prévia de Diff</h2>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded bg-[var(--bg-canvas)] p-3">
              <div className="text-[var(--text-muted)]">Chaves lidas</div>
              <div className="mt-1 tabular-nums text-lg font-bold">
                {preview.rawKeysCount}
              </div>
            </div>
            <div className="rounded bg-[var(--bg-canvas)] p-3">
              <div className="text-[var(--text-muted)]">Casadas no catálogo</div>
              <div className="mt-1 tabular-nums text-lg font-bold text-[#22C55E]">
                {preview.completedEntityIds.length}
              </div>
            </div>
            <div className="rounded bg-[var(--bg-canvas)] p-3">
              <div className="text-[var(--text-muted)]">Não reconhecidas</div>
              <div className="mt-1 tabular-nums text-lg font-bold text-[#F59E0B]">
                {preview.unmatchedKeys.length}
              </div>
            </div>
          </div>

          {done ? (
            <div className="flex items-center gap-2 rounded bg-[#22C55E]/10 px-4 py-3 text-sm text-[#86EFAC]">
              <Check className="h-4 w-4" />
              Importação aplicada com sucesso!
            </div>
          ) : (
            <Button
              type="button"
              disabled={applying || preview.completedEntityIds.length === 0}
              onClick={handleApplyBatch}
              className="h-11 w-full bg-[#F45B69] font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
            >
              {applying ? 'Aplicando lote...' : 'Aplicar Progresso em Lote'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
