'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Mic, Send, Square, X } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Database } from '@/types/database';

interface NaturalSyncDialogProps {
  openRef: React.MutableRefObject<() => void>;
}

interface ParsedNaturalActions {
  transcript_pt_br: string | null;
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

interface NaturalApiResponse {
  ok?: boolean;
  error?: string;
  transcript?: string | null;
  plan?: {
    transcript_pt_br?: string | null;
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
}

const MAX_RECORD_SECONDS = 30;

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function mapApiResponseToActions(json: NaturalApiResponse): ParsedNaturalActions {
  const allowedStatFields = new Set([
    'strength_level',
    'cardio_level',
    'focus_level',
    'cash_on_hand_usd',
  ]);
  const actions = json.plan?.actions ?? [];
  return {
    transcript_pt_br: json.transcript ?? json.plan?.transcript_pt_br ?? null,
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
          a.action_type === 'mark_category_increment' ? a.target_slug_or_query : null,
        target_status: 'completed' as const,
        count_hint: Math.max(1, Math.min(25, Math.round(a.delta_or_value ?? 1))),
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
}

export function NaturalSyncDialog({ openRef }: NaturalSyncDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposed, setProposed] = useState<ParsedNaturalActions | null>(null);
  const [applied, setApplied] = useState(false);

  const cleanupMedia = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    setRecording(false);
  }, []);

  useEffect(() => {
    openRef.current = () => {
      setError(null);
      setProposed(null);
      setApplied(false);
      setRecordSeconds(0);
      dialogRef.current?.showModal();
    };
  }, [openRef]);

  useEffect(() => {
    return () => cleanupMedia();
  }, [cleanupMedia]);

  function handleClose() {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    cleanupMedia();
    const dlg = dialogRef.current;
    if (!dlg) return;
    dlg.close();
    dlg.returnValue = '';
  }

  async function submitAudioBlob(blob: Blob, mimeType: string) {
    setBusy(true);
    setError(null);
    setProposed(null);
    setApplied(false);

    try {
      const form = new FormData();
      const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
      form.append('audio', blob, `kalaga-voice.${ext}`);

      const res = await fetch('/api/natural-sync', {
        method: 'POST',
        body: form,
      });
      const json = (await res.json()) as NaturalApiResponse;
      if (!res.ok || !json.plan?.actions) {
        throw new Error(json.error ?? 'Falha ao transcrever e interpretar áudio.');
      }
      const mapped = mapApiResponseToActions(json);
      if (mapped.transcript_pt_br) {
        setUtterance(mapped.transcript_pt_br);
      }
      setProposed(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar áudio.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleRecording() {
    if (recording) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      return;
    }

    if (!user) {
      handleClose();
      openAuthDialog('Entre na sua conta gratuita para atualizar por áudio.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('Gravação de áudio indisponível neste navegador; digite abaixo.');
      return;
    }

    setError(null);
    setProposed(null);
    setApplied(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24_000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        cleanupMedia();
        if (blob.size > 200) {
          void submitAudioBlob(blob, finalMime);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS) {
            if (recorderRef.current && recorderRef.current.state !== 'inactive') {
              recorderRef.current.stop();
            }
          }
          return next;
        });
      }, 1000);
    } catch {
      cleanupMedia();
      setError('Permissão de microfone negada ou microfone indisponível.');
    }
  }

  async function handleAnalyzeText(e: React.FormEvent) {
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
      const json = (await res.json()) as NaturalApiResponse;
      if (!res.ok || !json.plan?.actions) {
        throw new Error(json.error ?? 'Falha ao interpretar comando.');
      }
      setProposed(mapApiResponseToActions(json));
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
          .update({
            [stat.field]: val,
          } as Database['tracker']['Tables']['protagonist_states']['Update'])
          .eq('playthrough_id', playthrough.id)
          .eq('character_slug', stat.character_slug)
          .eq('user_id', user.id);
      }

      await supabase.schema('tracker').from('sync_audit_logs').insert({
        playthrough_id: playthrough.id,
        user_id: user.id,
        sync_source: 'natural_input',
        diff_payload: {
          utterance: proposed.transcript_pt_br ?? utterance,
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
        cleanupMedia();
        if (dialogRef.current) dialogRef.current.returnValue = '';
      }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h1
              id="natural-sync-title"
              className="font-display text-2xl font-bold tracking-wider uppercase"
            >
              Atualizar por Áudio ou Texto
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Ex.: &ldquo;Achei 2 flamingos em Ocean Beach e a Lucia subiu Força para nível 3&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar input rápido"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Native MediaRecorder status bar (zero 785MB browser speech downloads) */}
        {recording && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-[var(--accent-coral)]/50 bg-[var(--accent-coral)]/10 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--accent-coral)]" />
              Gravando áudio leve (Opus)... toque no botão para enviar
            </span>
            <span className="tabular-nums font-semibold text-[var(--accent-coral)]">
              00:{String(recordSeconds).padStart(2, '0')} / 00:{MAX_RECORD_SECONDS}
            </span>
          </div>
        )}

        <form onSubmit={handleAnalyzeText} className="mt-4 flex gap-2">
          <Input
            autoFocus
            value={utterance}
            onChange={(e) => setUtterance(e.target.value)}
            placeholder="Descreva ou grave o que você concluiu..."
            disabled={recording || busy}
            className="h-11 flex-1"
          />
          <Button
            type="button"
            variant={recording ? 'default' : 'outline'}
            disabled={busy}
            onClick={() => void handleToggleRecording()}
            aria-label={recording ? 'Parar gravação e analisar' : 'Gravar áudio'}
            className={`h-11 w-11 shrink-0 p-0 ${
              recording
                ? 'bg-[var(--accent-coral)] text-[#110E17] hover:bg-[var(--accent-coral-hover)]'
                : ''
            }`}
          >
            {recording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-4 w-4" />}
          </Button>
          <Button
            type="submit"
            disabled={busy || recording || utterance.trim().length < 3}
            className="h-11 bg-[var(--accent-coral)] px-4 font-semibold text-[#110E17] hover:bg-[var(--accent-coral-hover)]"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>

        {error && (
          <div className="mt-3 rounded-md border border-[var(--accent-coral)]/40 bg-[var(--accent-coral)]/10 px-3 py-2 text-xs text-[#FDA4AF]">
            {error}
          </div>
        )}

        {proposed && (
          <div className="mt-4 space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 p-4">
            {proposed.transcript_pt_br && (
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs italic text-[var(--text-secondary)]">
                &ldquo;{proposed.transcript_pt_br}&rdquo;
              </div>
            )}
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
                className="h-11 w-full bg-[var(--accent-coral)] font-semibold text-[#110E17] hover:bg-[var(--accent-coral-hover)]"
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
