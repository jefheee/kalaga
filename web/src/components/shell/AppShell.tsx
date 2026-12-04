'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Award,
  BookOpen,
  Camera,
  Cloud,
  EyeOff,
  Map as MapIcon,
  Menu,
  Mic,
  Plus,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { AuthDialog } from '@/components/auth/AuthDialog';
import { GlobalSearchDialog } from '@/components/search/GlobalSearchDialog';
import { VisionSyncDialog } from '@/components/sync/VisionSyncDialog';
import { NaturalSyncDialog } from '@/components/sync/NaturalSyncDialog';

const DESKTOP_TABS = [
  { href: '/mapa', label: 'MAPA', icon: MapIcon },
  { href: '/progresso', label: 'PROGRESSO', icon: Award },
  { href: '/jason-lucia', label: 'JASON E LUCIA', icon: Users },
  { href: '/registro', label: 'REGISTRO', icon: BookOpen },
] as const;

const MOBILE_TABS = [
  { href: '/mapa', label: 'Mapa', icon: MapIcon },
  { href: '/progresso', label: 'Progresso', icon: Award },
  { href: '/jason-lucia', label: 'Dupla', icon: Users },
  { href: '/registro', label: 'Registro', icon: BookOpen },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    guestMarkingCount,
    spoilerChapterCap,
    setSpoilerChapterCap,
    registerDialogTriggers,
    toastMessage,
  } = useKalaga();

  const authRef = useRef<() => void>(() => {});
  const searchRef = useRef<() => void>(() => {});
  const visionRef = useRef<() => void>(() => {});
  const naturalRef = useRef<() => void>(() => {});
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);

  useEffect(() => {
    registerDialogTriggers({
      auth: () => authRef.current(),
      search: () => searchRef.current(),
      vision: () => visionRef.current(),
      natural: () => naturalRef.current(),
    });
  }, [registerDialogTriggers]);

  const isMapRoute = pathname === '/mapa';

  return (
    <div className="flex min-h-dvh w-full max-w-[100vw] flex-col overflow-x-clip bg-transparent text-[var(--text-primary)]">
      {/* Top Bar — Ultra-clean, GTA VI inspired */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-hairline)] bg-[#14101D]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-6">
            <Link
              href="/"
              className="shrink-0 font-display text-2xl font-bold tracking-[0.14em] uppercase text-[var(--text-primary)] transition-colors hover:text-[var(--accent-coral)]"
            >
              KALAGA
            </Link>

            <nav aria-label="Navegação Principal" className="hidden items-center gap-1 md:flex">
              {DESKTOP_TABS.map((tab) => {
                const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`border-b-2 px-3 py-4 font-display text-sm font-semibold tracking-[0.08em] transition-colors ${
                      active
                        ? 'border-[var(--accent-coral)] text-[var(--accent-coral)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Controls: exactly 3 compact items on mobile (Chapter, Search, Account/Menu) */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* 1. Chapter Anti-Spoiler Curtain */}
            <label className="flex h-9 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/85 px-2 text-xs text-[var(--text-secondary)]">
              <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--status-amber)]" />
              <span className="sr-only">Cortina Anti-Spoiler</span>
              <select
                aria-label="Cortina Anti-Spoiler por Capítulo"
                value={spoilerChapterCap}
                onChange={(e) => void setSpoilerChapterCap(Number(e.target.value))}
                className="max-w-[78px] bg-transparent text-xs font-medium text-[var(--text-primary)] outline-none sm:max-w-none"
              >
                <option value={1} className="bg-[#181422]">Cap. 1</option>
                <option value={2} className="bg-[#181422]">Cap. 2</option>
                <option value={3} className="bg-[#181422]">Cap. 3</option>
                <option value={4} className="bg-[#181422]">Cap. 4</option>
                <option value={5} className="bg-[#181422]">Cap. 5</option>
                <option value={6} className="bg-[#181422]">Pós-Jogo</option>
              </select>
            </label>

            {/* 2. Global Search */}
            <button
              type="button"
              onClick={() => searchRef.current()}
              aria-label="Buscar no Kalaga"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/85 text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] md:w-auto md:gap-2 md:px-2.5"
            >
              <Search className="h-4 w-4" />
              <span className="hidden text-xs md:inline">Buscar</span>
              <kbd className="hidden rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] lg:inline">
                Ctrl+K
              </kbd>
            </button>

            {/* Desktop-only Quick Update (+ Atualizar) */}
            <button
              type="button"
              onClick={() => setQuickSheetOpen(true)}
              aria-label="Atualizar progresso rapidamente"
              className="hidden h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/85 px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-coral)]/70 md:flex"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
              <span>Atualizar</span>
            </button>

            {/* 3. Mobile Account / Quick Menu Trigger */}
            <button
              type="button"
              onClick={() => setQuickSheetOpen(true)}
              aria-label="Abrir menu rápido e conta"
              className={`flex h-9 w-9 items-center justify-center rounded-md border transition-colors md:hidden ${
                user
                  ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/85 text-[var(--text-primary)]'
              }`}
            >
              {user ? <UserCheck className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            {/* Desktop Account Button */}
            <button
              type="button"
              onClick={() => authRef.current()}
              className={`hidden h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors md:flex ${
                user
                  ? 'border border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'
                  : 'border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-coral)]'
              }`}
            >
              {user ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Nuvem</span>
                </>
              ) : (
                <>
                  <Cloud className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                  <span className="tabular-nums">
                    {guestMarkingCount > 0 ? `${guestMarkingCount}/10` : 'Conta'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content with bottom-nav clearance */}
      <main
        className={
          isMapRoute
            ? 'w-full flex-1 pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0'
            : 'w-full flex-1 pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-10'
        }
      >
        {children}
      </main>

      {/* Fixed Mobile Bottom Navigation (4 proportional items) */}
      <nav
        aria-label="Navegação Mobile"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        className="fixed right-0 bottom-0 left-0 z-50 grid w-full grid-cols-4 border-t border-[var(--border-hairline)] bg-[#14101D]/96 backdrop-blur-md md:hidden"
      >
        {MOBILE_TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`relative flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 transition-colors ${
                active ? 'text-[var(--accent-coral)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              {active && (
                <span className="absolute top-0 right-4 left-4 h-0.5 rounded-full bg-[var(--accent-coral)]" />
              )}
              <Icon className="h-5 w-5 shrink-0" />
              <span className="max-w-full truncate font-display text-[11px] font-semibold tracking-wider uppercase">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Quick Actions & Account Sheet */}
      {quickSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center"
          onClick={() => setQuickSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ações Rápidas e Conta"
            onClick={(e) => e.stopPropagation()}
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h2 className="font-display text-xl font-bold tracking-wider uppercase">
                Atualizar & Conta
              </h2>
              <button
                type="button"
                onClick={() => setQuickSheetOpen(false)}
                aria-label="Fechar menu rápido"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setQuickSheetOpen(false);
                  visionRef.current();
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/80 px-4 py-3.5 text-left transition-colors hover:border-[var(--accent-coral)]/70"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]">
                  <Camera className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Foto da Tela (OCR)
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Lê estatísticas ou menus do jogo (Console / PC)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickSheetOpen(false);
                  naturalRef.current();
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/80 px-4 py-3.5 text-left transition-colors hover:border-[var(--accent-coral)]/70"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]">
                  <Mic className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Áudio / Texto Rápido
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Dite ou escreva o que acabou de concluir
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickSheetOpen(false);
                  authRef.current();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 px-4 py-3.5 text-left transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      user
                        ? 'bg-[#22C55E]/15 text-[#86EFAC]'
                        : 'bg-white/5 text-[var(--text-secondary)]'
                    }`}
                  >
                    {user ? <UserCheck className="h-5 w-5" /> : <Cloud className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {user ? 'Sincronizado na Nuvem' : 'Entrar / Sincronizar Conta'}
                    </div>
                    <div className="truncate text-xs text-[var(--text-secondary)]">
                      {user
                        ? user.email
                        : `${guestMarkingCount}/10 marcações offline locais`}
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed right-4 bottom-20 z-50 max-w-xs rounded-lg border border-[var(--border-strong)] bg-[#1B1528]/95 px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] shadow-lg backdrop-blur-md md:bottom-5"
        >
          {toastMessage}
        </div>
      )}

      {/* Native <dialog> Modals */}
      <AuthDialog openRef={authRef} />
      <GlobalSearchDialog openRef={searchRef} />
      <VisionSyncDialog openRef={visionRef} />
      <NaturalSyncDialog openRef={naturalRef} />
    </div>
  );
}
