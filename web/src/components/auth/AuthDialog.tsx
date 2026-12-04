'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, Lock, Mail, Sparkles, X } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface AuthDialogProps {
  openRef: React.MutableRefObject<() => void>;
}

export function AuthDialog({ openRef }: AuthDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { user, guestMarkingCount, signOut } = useKalaga();

  const [mode, setMode] = useState<'login' | 'signup' | 'magic'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    openRef.current = () => {
      setFeedback(null);
      dialogRef.current?.showModal();
    };
  }, [openRef]);

  function handleClose() {
    const dlg = dialogRef.current;
    if (!dlg) return;
    dlg.close();
    dlg.returnValue = '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      if (mode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) throw error;
        setFeedback({
          type: 'ok',
          text: 'Link mágico enviado para seu e-mail. Abra-o neste dispositivo para sincronizar.',
        });
      } else if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setFeedback({
          type: 'ok',
          text: 'Conta criada. Verifique seu e-mail (se exigido) ou entre com suas credenciais.',
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        handleClose();
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Falha na autenticação.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setLoading(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/` },
      });
      if (error) throw error;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'OAuth Google indisponível no momento.',
      });
      setLoading(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="auth-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
      }}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h1
              id="auth-dialog-title"
              className="font-display text-2xl font-bold tracking-wide text-[var(--text-primary)] uppercase"
            >
              {user ? 'Conta & Sincronização' : 'Sincronizar Progresso na Nuvem'}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {user
                ? `Conectado como ${user.email}`
                : guestMarkingCount > 0
                  ? `Você tem ${guestMarkingCount}/10 marcações offline. Crie uma conta gratuita para salvar sem limites.`
                  : 'Consulta aberta para todos. Entre gratuitamente para salvar progresso entre dispositivos.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar janela de conta"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
              <Cloud className="h-5 w-5 text-[var(--status-emerald)]" />
              <div className="text-sm">
                <div className="font-medium text-[var(--text-primary)]">
                  Sincronização ativa (RLS isolado)
                </div>
                <div className="text-[var(--text-secondary)]">
                  Suas marcações locais são enviadas automaticamente para sua campanha.
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={handleClose}>
                Fechar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={async () => {
                  await signOut();
                  handleClose();
                }}
              >
                Sair da conta
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-md bg-[var(--bg-elevated)] p-1">
              {(
                [
                  ['login', 'Entrar'],
                  ['signup', 'Criar Conta'],
                  ['magic', 'Link Mágico'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMode(key);
                    setFeedback(null);
                  }}
                  className={`h-9 rounded text-xs font-semibold uppercase tracking-wider transition-colors ${
                    mode === key
                      ? 'bg-[#F45B69] text-[#0E0D11]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
                  <Input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                    className="pl-9"
                  />
                </div>
              </div>

              {mode !== 'magic' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Senha
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
                    <Input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="pl-9"
                    />
                  </div>
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-md border px-3 py-2 text-xs ${
                    feedback.type === 'ok'
                      ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'
                      : 'border-[#F45B69]/40 bg-[#F45B69]/10 text-[#FDA4AF]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="h-11 w-full bg-[#F45B69] font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
              >
                {loading
                  ? 'Processando...'
                  : mode === 'login'
                    ? 'Entrar e Sincronizar'
                    : mode === 'signup'
                      ? 'Criar Conta Gratuita'
                      : 'Enviar Link Mágico'}
              </Button>
            </form>

            <div className="relative py-1 text-center text-xs text-[var(--text-muted)]">
              <span className="bg-[var(--bg-surface)] px-2">ou</span>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="h-11 w-full gap-2 border-[var(--border-strong)]"
            >
              <Sparkles className="h-4 w-4 text-[#F45B69]" />
              Continuar com Google
            </Button>
          </div>
        )}
      </div>
    </dialog>
  );
}
