'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Download,
  History,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

interface LocalSlot {
  slot_number: number;
  chapter_num: number;
  label: string;
  is_critical_checkpoint: boolean;
  notes: string;
}

interface AuditLogItem {
  id: string;
  sync_source: string;
  diff_payload: Record<string, unknown>;
  rolled_back_at: string | null;
  created_at: string;
}

const DEFAULT_SLOTS: LocalSlot[] = Array.from({ length: 15 }, (_, idx) => ({
  slot_number: idx + 1,
  chapter_num: Math.min(5, Math.floor(idx / 3) + 1),
  label: idx === 14 ? 'Pré-Clímax Cap. 5 (Melhor Final)' : `Save Manual #${idx + 1}`,
  is_critical_checkpoint: idx === 14 || idx === 11,
  notes: '',
}));

export default function RegistroPage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { user, playthrough, progressMap, openAuthDialog } = useKalaga();

  const [slots, setSlots] = useState<LocalSlot[]>(DEFAULT_SLOTS);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [savingSlot, setSavingSlot] = useState<number | null>(null);

  useEffect(() => {
    if (!user || !playthrough) return;

    supabase
      .schema('tracker')
      .from('save_slots')
      .select('slot_number, chapter_num, label, is_critical_checkpoint, notes')
      .eq('playthrough_id', playthrough.id)
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const byNum = new Map(data.map((s) => [s.slot_number, s]));
        setSlots(
          DEFAULT_SLOTS.map((d) => {
            const found = byNum.get(d.slot_number);
            return found ? (found as LocalSlot) : d;
          }),
        );
      });

    supabase
      .schema('tracker')
      .from('sync_audit_logs')
      .select('id, sync_source, diff_payload, rolled_back_at, created_at')
      .eq('playthrough_id', playthrough.id)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setLogs(data as AuditLogItem[]);
      });
  }, [playthrough, supabase, user]);

  async function saveSlot(slot: LocalSlot) {
    if (!user || !playthrough) {
      openAuthDialog();
      return;
    }
    setSavingSlot(slot.slot_number);
    await supabase.schema('tracker').from('save_slots').upsert(
      {
        playthrough_id: playthrough.id,
        user_id: user.id,
        slot_number: slot.slot_number,
        chapter_num: slot.chapter_num,
        label: slot.label.trim() || `Save Manual #${slot.slot_number}`,
        is_critical_checkpoint: slot.is_critical_checkpoint,
        notes: slot.notes,
      },
      { onConflict: 'playthrough_id,slot_number' },
    );
    setSavingSlot(null);
  }

  async function handleRollback(logId: string) {
    if (!user) return;
    await supabase
      .schema('tracker')
      .from('sync_audit_logs')
      .update({ rolled_back_at: new Date().toISOString() })
      .eq('id', logId)
      .eq('user_id', user.id);
    setLogs((prev) =>
      prev.map((l) =>
        l.id === logId ? { ...l, rolled_back_at: new Date().toISOString() } : l,
      ),
    );
  }

  function exportBackup() {
    const payload = {
      exported_at: new Date().toISOString(),
      playthrough,
      slots,
      progress: [...progressMap.values()],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalaga-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-hairline)] pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
            Registro — 15 Slots de Save & Auditoria
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Como GTA VI não possui Mission Replay direto, catalogue aqui os 15 slots manuais do PS5/Xbox para preservar checkpoints críticos.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={exportBackup}
            className="h-10 gap-2"
          >
            <Download className="h-4 w-4" />
            Exportar Backup JSON
          </Button>
          <Button
            asChild
            className="h-10 gap-2 bg-[#F45B69] font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
          >
            <Link href="/registro/importar-save">
              <Upload className="h-4 w-4" />
              Importar Save / JSON
            </Link>
          </Button>
        </div>
      </div>

      {/* 15 PS5 Save Slots */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold uppercase">
          15 Slots Manuais do Console
        </h2>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {slots.map((slot) => (
            <div
              key={slot.slot_number}
              className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="tabular-nums font-display text-lg font-bold">
                  SLOT {String(slot.slot_number).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-2">
                  {slot.is_critical_checkpoint && (
                    <Badge className="bg-[#F59E0B]/20 text-[#F59E0B]">
                      <AlertCircle className="mr-1 h-3 w-3" />
                      Checkpoint Crítico
                    </Badge>
                  )}
                  <select
                    aria-label={`Capítulo do Slot ${slot.slot_number}`}
                    value={slot.chapter_num}
                    onChange={(e) => {
                      const ch = Number(e.target.value);
                      setSlots((prev) =>
                        prev.map((s) =>
                          s.slot_number === slot.slot_number
                            ? { ...s, chapter_num: ch }
                            : s,
                        ),
                      );
                    }}
                    className="h-8 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    {[1, 2, 3, 4, 5].map((c) => (
                      <option key={c} value={c}>
                        Cap. {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Input
                value={slot.label}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlots((prev) =>
                    prev.map((s) =>
                      s.slot_number === slot.slot_number ? { ...s, label: val } : s,
                    ),
                  );
                }}
                placeholder="Título do ponto salvo"
              />

              <Input
                value={slot.notes}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlots((prev) =>
                    prev.map((s) =>
                      s.slot_number === slot.slot_number ? { ...s, notes: val } : s,
                    ),
                  );
                }}
                placeholder="Missões pendentes / notas rápidas..."
                className="text-xs"
              />

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Checkbox
                    checked={slot.is_critical_checkpoint}
                    onCheckedChange={(checked) =>
                      setSlots((prev) =>
                        prev.map((s) =>
                          s.slot_number === slot.slot_number
                            ? { ...s, is_critical_checkpoint: Boolean(checked) }
                            : s,
                        ),
                      )
                    }
                  />
                  Pré-escolha crítica
                </label>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={savingSlot === slot.slot_number}
                  onClick={() => void saveSlot(slot)}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingSlot === slot.slot_number ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sync Audit Log */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
          <History className="h-5 w-5 text-[#F45B69]" />
          Histórico de Sincronizações & Rollback
        </h2>
        <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {logs.length === 0 ? (
            <div className="p-5 text-sm text-[var(--text-secondary)]">
              Nenhuma sincronização registrada ainda nesta campanha.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{log.sync_source}</Badge>
                    <span className="tabular-nums text-xs text-[var(--text-muted)]">
                      {new Date(log.created_at).toLocaleString('pt-BR')}
                    </span>
                    {log.rolled_back_at && (
                      <Badge className="bg-[#F59E0B]/20 text-[#F59E0B]">
                        Revertido
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-[var(--text-secondary)]">
                    {JSON.stringify(log.diff_payload)}
                  </div>
                </div>
                {!log.rolled_back_at && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleRollback(log.id)}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Desfazer
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
