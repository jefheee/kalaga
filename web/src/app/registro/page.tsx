'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bookmark,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  History,
  Mic,
  Plus,
  RotateCcw,
  Save,
  StickyNote,
  Trash2,
  Upload,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

interface PlayerNote {
  id: string;
  chapter: number;
  text: string;
  createdAt: string;
}

const NOTES_STORAGE_KEY = 'kalaga_player_quick_notes_v1';

export default function RegistroPage() {
  const {
    user,
    entities,
    progressMap,
    saveSlots,
    auditLogs,
    spoilerChapterCap,
    upsertSaveSlot,
    rollbackAuditLog,
    exportBackupJson,
    openVisionDialog,
    openNaturalDialog,
    openAuthDialog,
  } = useKalaga();

  // Quick personal notes (persisted locally for instant offline use)
  const [notes, setNotes] = useState<PlayerNote[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [noteChapter, setNoteChapter] = useState<number>(Math.min(5, spoilerChapterCap));

  // On-demand checkpoints section (collapsible, no wall of 15 empty cards)
  const [checkpointsOpen, setCheckpointsOpen] = useState(false);
  const [addingCheckpoint, setAddingCheckpoint] = useState(false);
  const [draftSlotNum, setDraftSlotNum] = useState(1);
  const [draftChapter, setDraftChapter] = useState<number>(Math.min(5, spoilerChapterCap));
  const [draftLabel, setDraftLabel] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftCritical, setDraftCritical] = useState(false);
  const [savingSlot, setSavingSlot] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PlayerNote[];
        if (Array.isArray(parsed)) setNotes(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    setNoteChapter(Math.min(5, spoilerChapterCap));
    setDraftChapter(Math.min(5, spoilerChapterCap));
  }, [spoilerChapterCap]);

  function persistNotes(next: PlayerNote[]) {
    setNotes(next);
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    const text = noteInput.trim();
    if (!text) return;
    const item: PlayerNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      chapter: noteChapter,
      text,
      createdAt: new Date().toISOString(),
    };
    persistNotes([item, ...notes]);
    setNoteInput('');
  }

  function handleDeleteNote(id: string) {
    persistNotes(notes.filter((n) => n.id !== id));
  }

  // Chronological timeline combining recent entity markings + cloud sync audit logs
  const entityById = useMemo(
    () => new Map(entities.map((e) => [e.id, e])),
    [entities],
  );

  const recentMarkings = useMemo(() => {
    return [...progressMap.values()]
      .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
      .slice(0, 12)
      .map((m) => ({
        ...m,
        entity: entityById.get(m.entity_id) ?? null,
      }));
  }, [entityById, progressMap]);

  const usedSlotNumbers = useMemo(
    () => new Set(saveSlots.map((s) => s.slot_number)),
    [saveSlots],
  );

  function openNewCheckpointForm() {
    if (!user) {
      openAuthDialog('Entre para registrar checkpoints na nuvem.');
      return;
    }
    let nextFree = 1;
    for (let i = 1; i <= 15; i++) {
      if (!usedSlotNumbers.has(i)) {
        nextFree = i;
        break;
      }
    }
    setDraftSlotNum(nextFree);
    setDraftLabel('');
    setDraftNotes('');
    setDraftCritical(false);
    setCheckpointsOpen(true);
    setAddingCheckpoint(true);
  }

  async function handleSaveCheckpoint(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthDialog();
      return;
    }
    setSavingSlot(true);
    try {
      await upsertSaveSlot(draftSlotNum, {
        chapter_num: draftChapter,
        label: draftLabel.trim() || `Checkpoint #${draftSlotNum}`,
        is_critical_checkpoint: draftCritical,
        notes: draftNotes.trim(),
      });
      setAddingCheckpoint(false);
    } finally {
      setSavingSlot(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-3 py-5 sm:px-6 sm:py-6">
      {/* Header */}
      <div className="border-b border-[var(--border-hairline)] pb-4">
        <h1 className="font-display text-3xl font-bold tracking-wider uppercase sm:text-4xl">
          Registro
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Diário de marcações, anotações por capítulo, sincronização e checkpoints opcionais.
        </p>
      </div>

      {/* Sync & Backup Quick Bar */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => openVisionDialog()}
          className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3.5 py-3 text-left transition-colors hover:border-[var(--accent-coral)]/70"
        >
          <Camera className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
              Foto (OCR)
            </div>
            <div className="truncate text-[11px] text-[var(--text-muted)]">
              Capturar tela
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => openNaturalDialog()}
          className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3.5 py-3 text-left transition-colors hover:border-[var(--accent-coral)]/70"
        >
          <Mic className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
              Áudio / Texto
            </div>
            <div className="truncate text-[11px] text-[var(--text-muted)]">
              Atualizar rápido
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={exportBackupJson}
          className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3.5 py-3 text-left transition-colors hover:border-[var(--border-strong)]"
        >
          <Download className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
              Exportar JSON
            </div>
            <div className="truncate text-[11px] text-[var(--text-muted)]">
              Backup local
            </div>
          </div>
        </button>

        <Link
          href="/registro/importar-save"
          className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3.5 py-3 text-left transition-colors hover:border-[var(--border-strong)]"
        >
          <Upload className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
              Importar JSON
            </div>
            <div className="truncate text-[11px] text-[var(--text-muted)]">
              Restaurar dados
            </div>
          </div>
        </Link>
      </section>

      {/* Main Grid: Timeline + Quick Notes */}
      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        {/* Timeline & Rollback */}
        <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wider uppercase">
              <History className="h-5 w-5 text-[var(--accent-coral)]" />
              Diário & Histórico
            </h2>
            <span className="tabular-nums text-xs text-[var(--text-muted)]">
              {progressMap.size} marcação(ões)
            </span>
          </div>

          {/* Cloud Sync Audit Logs with Real Rollback */}
          {auditLogs.length > 0 && (
            <div className="space-y-2">
              <div className="font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-muted)]">
                Sincronizações em Lote
              </div>
              <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
                {auditLogs.map((log) => {
                  const payload = (log.diff_payload ?? {}) as Record<string, unknown>;
                  const summary =
                    typeof payload.summary === 'string'
                      ? payload.summary
                      : typeof payload.utterance === 'string'
                        ? payload.utterance
                        : `Atualização via ${log.sync_source}`;
                  return (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="text-[11px]">
                            {log.sync_source}
                          </Badge>
                          <span className="tabular-nums text-xs text-[var(--text-muted)]">
                            {new Date(log.created_at).toLocaleString('pt-BR')}
                          </span>
                          {log.rolled_back_at && (
                            <Badge className="bg-[#F59E0B]/20 text-[11px] text-[#F59E0B]">
                              Revertido
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                          {summary}
                        </p>
                      </div>
                      {!log.rolled_back_at && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void rollbackAuditLog(log.id)}
                          className="h-8 shrink-0 gap-1.5 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Desfazer
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Markings Timeline */}
          <div className="space-y-2">
            <div className="font-display text-xs font-semibold tracking-wider uppercase text-[var(--text-muted)]">
              Marcações Recentes
            </div>
            {recentMarkings.length === 0 ? (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-4 text-xs text-[var(--text-secondary)]">
                Nenhuma marcação recente ainda. Marque itens no Mapa ou em Progresso para acompanhar sua linha do tempo aqui.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
                {recentMarkings.map((item) => (
                  <div
                    key={item.entity_id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text-primary)]">
                        {item.entity?.name_pt_br ?? item.entity_id}
                      </div>
                      {item.entity && item.entity.name_en !== item.entity.name_pt_br && (
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {item.entity.name_en}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 tabular-nums text-[11px] text-[var(--text-muted)]">
                      {item.updated_at
                        ? new Date(item.updated_at).toLocaleDateString('pt-BR')
                        : 'Concluído'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Quick Notes per Chapter */}
        <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wider uppercase">
            <StickyNote className="h-5 w-5 text-[var(--accent-coral)]" />
            Anotações Rápidas
          </h2>

          <form onSubmit={handleAddNote} className="space-y-2.5">
            <div className="flex gap-2">
              <select
                aria-label="Capítulo da anotação"
                value={noteChapter}
                onChange={(e) => setNoteChapter(Number(e.target.value))}
                className="h-10 shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
              >
                {[1, 2, 3, 4, 5].map((c) => (
                  <option key={c} value={c}>
                    Cap. {c}
                  </option>
                ))}
              </select>
              <Input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Ex.: Voltar ao cofre em Ocean Beach..."
                className="h-10 flex-1 text-sm"
              />
              <Button
                type="submit"
                disabled={!noteInput.trim()}
                className="h-10 shrink-0 bg-[var(--accent-coral)] px-3.5 font-semibold text-[#110E17] hover:bg-[var(--accent-coral-hover)]"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </form>

          {notes.length === 0 ? (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-4 text-xs text-[var(--text-secondary)]">
              Salve lembretes pessoais por capítulo (códigos, lojas, missões pendentes). Salvo automaticamente no dispositivo.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-2.5 px-3.5 py-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        Cap. {n.chapter}
                      </Badge>
                      <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                        {new Date(n.createdAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                    <p className="break-words text-sm text-[var(--text-primary)]">{n.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(n.id)}
                    aria-label="Remover anotação"
                    className="shrink-0 p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--accent-coral)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Collapsible On-Demand Save Checkpoints (max 15 slots, zero wall of empty forms) */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <button
            type="button"
            onClick={() => setCheckpointsOpen((v) => !v)}
            className="flex items-center gap-2 text-left"
          >
            <Bookmark className="h-4 w-4 text-[var(--accent-coral)]" />
            <span className="font-display text-lg font-bold tracking-wider uppercase">
              Checkpoints de Save ({saveSlots.length}/15)
            </span>
            {checkpointsOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>

          {saveSlots.length < 15 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={openNewCheckpointForm}
              className="h-8 gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
              Registrar Checkpoint
            </Button>
          )}
        </div>

        {(checkpointsOpen || addingCheckpoint) && (
          <div className="space-y-4 border-t border-[var(--border-hairline)] p-4 sm:p-5">
            {addingCheckpoint && (
              <form
                onSubmit={handleSaveCheckpoint}
                className="space-y-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]/80 p-4"
              >
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Slot (1–15)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={15}
                      value={draftSlotNum}
                      onChange={(e) => setDraftSlotNum(Number(e.target.value))}
                      className="h-9 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Capítulo
                    </label>
                    <select
                      value={draftChapter}
                      onChange={(e) => setDraftChapter(Number(e.target.value))}
                      className="h-9 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
                    >
                      {[1, 2, 3, 4, 5].map((c) => (
                        <option key={c} value={c}>
                          Cap. {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      Nome do Checkpoint
                    </label>
                    <Input
                      value={draftLabel}
                      onChange={(e) => setDraftLabel(e.target.value)}
                      placeholder="Ex.: Início do Cap. 2"
                      className="h-9"
                    />
                  </div>
                </div>

                <Input
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Observações (opcional)..."
                  className="h-9 text-xs"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Checkbox
                      checked={draftCritical}
                      onCheckedChange={(v) => setDraftCritical(Boolean(v))}
                    />
                    Marcar como checkpoint crítico
                  </label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setAddingCheckpoint(false)}
                      className="h-8 text-xs"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={savingSlot}
                      className="h-8 gap-1.5 bg-[var(--accent-coral)] text-xs font-semibold text-[#110E17] hover:bg-[var(--accent-coral-hover)]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingSlot ? 'Salvando...' : 'Salvar'}
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {saveSlots.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Nenhum checkpoint registrado ainda. Use &ldquo;Registrar Checkpoint&rdquo; quando quiser anotar um slot manual do jogo (Console / PC).
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {saveSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="space-y-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold tabular-nums">
                        SLOT {String(slot.slot_number).padStart(2, '0')} · Cap. {slot.chapter_num}
                      </span>
                      {slot.is_critical_checkpoint && (
                        <Badge className="bg-[#F59E0B]/20 text-[10px] text-[#F59E0B]">
                          <AlertCircle className="mr-1 h-3 w-3" />
                          Crítico
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {slot.label}
                    </div>
                    {slot.notes && (
                      <p className="text-xs text-[var(--text-secondary)]">{slot.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
