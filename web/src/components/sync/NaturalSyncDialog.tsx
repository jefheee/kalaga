'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Mic, MicOff, Send, X } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Database } from '@/types/database';

interface NaturalSyncDialogProps {
  openRef: React.MutableRefObject<() => void>;
}

interface ParsedNaturalActions {
  summary_pt_br: string;
  entity_queries: Array<{
    search_term: string;
    category_hint: string | null;
    target_status: 'discovered' | 'in_progress' | 'completed';
    count_hint: number;
    protagonist: 'jason' | 'lucia' | 'both' | null;
  }>;
  protagonist_stat_updates: Array<{
    character_slug: 'jason' | 'lucia';
    field: string;
    numeric_value: number | null;
    text_value: string | null;
  }>;
}

export function NaturalSyncDialog({ openRef }: NaturalSyncDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const {
    user,
    playthrough,
    entities,
    toggleEntityProgress,
    openAuthDialog,
    refreshPlaythrough,
  } = useKalaga();

  const [utterance, setUtterance] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposed, setProposed] = useState<ParsedNaturalActions | null>(null);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    openRef.current = () => {
      setError(null);
      setProposed(null);
      setApplied(false);
      dialogRef.current?.showModal();
    };
  }, [openRef]);

  function handleClose() {
    const dlg = dialogRef.current;
    if (!dlg) return;
    dlg.close();
    dlg.returnValue = '';
  }

  function handleVoice() {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Reconhecimento de voz não suportado neste navegador; digite abaixo.');
      return;
    }

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    setListening(true);
    setError(null);
    rec.onresult = (ev) => {
      const txt = ev.results[0]?.[0]?.transcript ?? '';
      setUtterance(txt);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      handleClose();
      openAuthDialog();
      return;
    }
    if (utterance.trim().length < 3) return;

    setBusy(true);
    setError(null);
    setProposed(null);
    setApplied(false);

    try {
      const res = await fetch('/api/natural-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ utterance }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        plan?: {
          actions?: Array<{
            action_type:
              | 'mark_category_increment'
              | 'mark_entity_query'
              | 'update_protagonist_stat'
              | 'update_chapter_cap';
            protagonist: 'jason' | 'lucia' | 'both' | 'none';
            target_slug_or_query: string;
            delta_or_value: number | null;
            summary_pt_br: string;
          }>;
        };
      };
      if (!res.ok || !json.plan?.actions) {
        throw new Error(json.error ?? 'Falha ao interpretar comando.');
      }
      const allowedStatFields = new Set([
        'strength_level',
        'cardio_level',
        'focus_level',
        'cash_on_hand_usd',
      ]);
      const actions = json.plan.actions;
      const mapped: ParsedNaturalActions = {
        summary_pt_br:
          actions.map((a) => a.summary_pt_br).join(' · ') ||
          'Nenhuma ação executável identificada.',
        entity_queries: actions
          .filter(
            (a) =>
              a.action_type === 'mark_category_increment' ||
              a.action_type === 'mark_entity_query',
          )
          .map((a) => ({
            search_term: a.target_slug_or_query,
            category_hint:
              a.action_type === 'mark_category_increment'
                ? a.target_slug_or_query
                : null,
            target_status: 'completed' as const,
            count_hint: Math.max(
              1,
              Math.min(25, Math.round(a.delta_or_value ?? 1)),
            ),
            protagonist: a.protagonist === 'none' ? null : a.protagonist,
          })),
        protagonist_stat_updates: actions
          .filter(
            (a) =>
              a.action_type === 'update_protagonist_stat' &&
              (a.protagonist === 'jason' || a.protagonist === 'lucia') &&
              allowedStatFields.has(a.target_slug_or_query),
          )
          .map((a) => ({
            character_slug: a.protagonist as 'jason' | 'lucia',
            field: a.target_slug_or_query,
            numeric_value: a.delta_or_value,
            text_value: null,
          })),
      };
      setProposed(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro na análise.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!user || !playthrough || !proposed) return;
    setBusy(true);
    setError(null);
    try {
      const matchedIds: string[] = [];

      for (const q of proposed.entity_queries) {
        const term = q.search_term.toLowerCase();
        const found = entities
          .filter(
            (e) =>
              e.name_pt_br.toLowerCase().includes(term) ||
              e.name_en.toLowerCase().includes(term) ||
              e.category_slug.toLowerCase().includes(term),
          )
          .slice(0, q.count_hint);

        for (const ent of found) {
          await toggleEntityProgress(ent.id, q.target_status, q.protagonist);
          matchedIds.push(ent.id);
        }
      }

      for (const stat of proposed.protagonist_stat_updates) {
        const val = stat.numeric_value ?? stat.text_value;
        if (val == null) continue;
        await supabase
          .schema('tracker')
          .from('protagonist_states')
          .update({ [stat.field]: val } as Database['tracker']['Tables']['protagonist_states']['Update'])
          .eq('playthrough_id', playthrough.id)
          .eq('character_slug', stat.character_slug)
          .eq('user_id', user.id);
      }

      await supabase.schema('tracker').from('sync_audit_logs').insert({
        playthrough_id: playthrough.id,
        user_id: user.id,
        sync_source: 'natural_input',
        diff_payload: {
          utterance,
          matched_entities: matchedIds.length,
          stat_updates: proposed.protagonist_stat_updates.length,
        },
      });

      await refreshPlaythrough();
      setApplied(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao aplicar ações.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="natural-sync-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
      }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h1
              id="natural-sync-title"
              className="font-display text-2xl font-bold tracking-wide uppercase"
            >
              Atualizar Rápido (Voz ou Texto)
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Ex.: &ldquo;Zerei a operação dos Kingfishers, achei 2 flamingos e a Lucia subiu Força pro nível 3&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar input rápido"
            className="flex h-10 w-10 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleAnalyze} className="mt-4 flex gap-2">
          <Input
            autoFocus
            value={utterance}
            onChange={(e) => setUtterance(e.target.value)}
            placeholder="Descreva o que você acabou de concluir..."
            className="h-11 flex-1"
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleVoice}
            aria-label="Ditar por voz"
            className="h-11 w-11 shrink-0 p-0"
          >
            {listening ? (
              <MicOff className="h-4 w-4 text-[#F45B69]" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
          <Button
            type="submit"
            disabled={busy || utterance.trim().length < 3}
            className="h-11 bg-[#F45B69] px-4 font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>

        {error && (
          <div className="mt-3 rounded-md border border-[#F45B69]/40 bg-[#F45B69]/10 px-3 py-2 text-xs text-[#FDA4AF]">
            {error}
          </div>
        )}

        {proposed && (
          <div className="mt-4 space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <div className="text-sm font-semibold">{proposed.summary_pt_br}</div>
            <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
              {proposed.entity_queries.map((q, idx) => (
                <li key={idx}>
                  • Marcar {q.count_hint}× <strong>{q.search_term}</strong> como{' '}
                  {q.target_status}
                </li>
              ))}
              {proposed.protagonist_stat_updates.map((s, idx) => (
                <li key={`s-${idx}`}>
                  • Atualizar <strong>{s.character_slug}</strong> ({s.field}) ={' '}
                  {s.numeric_value ?? s.text_value}
                </li>
              ))}
            </ul>

            {applied ? (
              <div className="flex items-center gap-2 rounded bg-[#22C55E]/10 px-3 py-2 text-xs text-[#86EFAC]">
                <Check className="h-4 w-4" />
                Progresso atualizado!
              </div>
            ) : (
              <Button
                type="button"
                disabled={busy}
                onClick={handleConfirm}
                className="h-11 w-full bg-[#F45B69] font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
              >
                Aplicar Agora
              </Button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
