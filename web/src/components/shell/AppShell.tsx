'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Award,
  BookOpen,
  Camera,
  Cloud,
  EyeOff,
  Map as MapIcon,
  Mic,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { AuthDialog } from '@/components/auth/AuthDialog';
import { GlobalSearchDialog } from '@/components/search/GlobalSearchDialog';
import { VisionSyncDialog } from '@/components/sync/VisionSyncDialog';
import { NaturalSyncDialog } from '@/components/sync/NaturalSyncDialog';

const PRIMARY_TABS = [
  { href: '/jason-lucia', label: 'JASON E LUCIA', icon: Users },
  { href: '/mapa', label: 'MAPA', icon: MapIcon },
  { href: '/registro', label: 'REGISTRO', icon: BookOpen },
  { href: '/progresso', label: 'PROGRESSO', icon: Award },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    guestMarkingCount,
    spoilerChapterCap,
    setSpoilerChapterCap,
    registerDialogTriggers,
  } = useKalaga();

  const authRef = useRef<() => void>(() => {});
  const searchRef = useRef<() => void>(() => {});
  const visionRef = useRef<() => void>(() => {});
  const naturalRef = useRef<() => void>(() => {});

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
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="flex items-center gap-2 font-display text-xl font-bold tracking-wider uppercase text-[var(--text-primary)]"
            >
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#F45B69]" />
              KALAGA
            </Link>

            <nav aria-label="Navegação Principal" className="hidden items-center gap-1 md:flex">
              {PRIMARY_TABS.map((tab) => {
                const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`border-b-2 px-3 py-4 font-display text-sm font-semibold tracking-wider transition-colors ${
                      active
                        ? 'border-[#F45B69] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Global Spoiler Chapter Curtain */}
            <label className="flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--text-secondary)]">
              <EyeOff className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span className="sr-only">Cortina Anti-Spoiler</span>
              <select
                aria-label="Cortina Anti-Spoiler por Capítulo"
                value={spoilerChapterCap}
                onChange={(e) => void setSpoilerChapterCap(Number(e.target.value))}
                className="bg-transparent font-medium text-[var(--text-primary)] outline-none"
              >
                <option value={1} className="bg-[#16151B]">Cap. 1</option>
                <option value={2} className="bg-[#16151B]">Cap. 2</option>
                <option value={3} className="bg-[#16151B]">Cap. 3</option>
                <option value={4} className="bg-[#16151B]">Cap. 4</option>
                <option value={5} className="bg-[#16151B]">Cap. 5</option>
                <option value={6} className="bg-[#16151B]">100% / Tudo</option>
              </select>
            </label>

            {/* Quick Search */}
            <button
              type="button"
              onClick={() => searchRef.current()}
              aria-label="Buscar na enciclopédia"
              className="flex h-9 items-center gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Buscar</span>
              <kbd className="hidden rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] lg:inline">
                Ctrl+K
              </kbd>
            </button>

            {/* Zero-Friction Sync Triggers */}
            <button
              type="button"
              onClick={() => visionRef.current()}
              aria-label="Importar captura por OCR"
              title="Enviar foto do PS5 (OCR)"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors hover:border-[#F45B69] hover:text-[var(--text-primary)]"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => naturalRef.current()}
              aria-label="Atualizar rápido por voz ou texto"
              title="Atualizar por Voz / Texto"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors hover:border-[#F45B69] hover:text-[var(--text-primary)]"
            >
              <Mic className="h-4 w-4" />
            </button>

            {/* Auth / Cloud Sync Pill */}
            <button
              type="button"
              onClick={() => authRef.current()}
              className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                user
                  ? 'border border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'
                  : 'bg-[#F45B69] text-[#0E0D11] hover:bg-[#FF6E7B]'
              }`}
            >
              {user ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Nuvem</span>
                </>
              ) : (
                <>
                  <Cloud className="h-3.5 w-3.5" />
                  <span className="tabular-nums">
                    {guestMarkingCount > 0 ? `${guestMarkingCount}/10` : 'Entrar'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={isMapRoute ? 'flex-1 pb-16 md:pb-0' : 'flex-1 pb-20 md:pb-8'}>
        {children}
      </main>

      {/* Mobile Thumb Bottom Navigation (>= 44x44 tap targets) */}
      <nav
        aria-label="Navegação Mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm md:hidden"
      >
        {PRIMARY_TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold tracking-wider transition-colors ${
                active ? 'text-[#F45B69]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate font-display text-[11px]">{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Native <dialog> Modals */}
      <AuthDialog openRef={authRef} />
      <GlobalSearchDialog openRef={searchRef} />
      <VisionSyncDialog openRef={visionRef} />
      <NaturalSyncDialog openRef={naturalRef} />
    </div>
  );
}
