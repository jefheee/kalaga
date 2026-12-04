'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  MAX_GUEST_MARKINGS,
  canCreateGuestMarking,
  kalagaOfflineDb,
  type LocalGuestMarking,
  type OfflineCategoryRecord,
  type OfflineEntityRecord,
  type OfflinePinRecord,
  type OfflineUiSectionRecord,
} from '@/lib/dexie/db';
import type { Database, Json } from '@/types/database';

export type ProgressRow = Database['tracker']['Tables']['user_progress']['Row'];
export type PlaythroughRow = Database['tracker']['Tables']['playthroughs']['Row'];
export type ProtagonistRow =
  Database['tracker']['Tables']['protagonist_states']['Row'];
export type SaveSlotRow = Database['tracker']['Tables']['save_slots']['Row'];
export type AuditLogRow =
  Database['tracker']['Tables']['sync_audit_logs']['Row'];

interface CatalogManifest {
  version: string;
  entity_count: number;
  pin_count: number;
}

interface KalagaContextValue {
  user: User | null;
  authLoading: boolean;
  catalogReady: boolean;
  catalogSource: 'dexie' | 'hydrating';
  manifestVersion: string | null;
  catalogVersion: string;
  categories: OfflineCategoryRecord[];
  uiSections: OfflineUiSectionRecord[];
  entities: OfflineEntityRecord[];
  pins: OfflinePinRecord[];
  spoilerChapterCap: number;
  setSpoilerChapterCap: (chapter: number) => Promise<void>;
  playthrough: PlaythroughRow | null;
  protagonists: Record<'jason' | 'lucia', ProtagonistRow | null>;
  saveSlots: SaveSlotRow[];
  auditLogs: AuditLogRow[];
  progressMap: Map<string, LocalGuestMarking>;
  guestMarkingCount: number;
  maxGuestMarkings: number;
  toggleEntityProgress: (
    entityId: string,
    nextStatus?: LocalGuestMarking['status'],
    protagonist?: 'jason' | 'lucia' | 'both' | null,
  ) => Promise<boolean>;
  batchApplyProgress: (
    items: Array<{
      entity_id: string;
      status: LocalGuestMarking['status'];
      protagonist_attributed?: 'jason' | 'lucia' | 'both' | null;
    }>,
    syncSource: Database['tracker']['Tables']['user_progress']['Row']['sync_source'],
    diffSummary: Record<string, unknown>,
  ) => Promise<void>;
  updateProtagonistState: (
    slug: 'jason' | 'lucia',
    patch: Partial<ProtagonistRow>,
  ) => Promise<void>;
  updatePlaythrough: (patch: Partial<PlaythroughRow>) => Promise<void>;
  upsertSaveSlot: (
    slotNumber: number,
    patch: {
      chapter_num: number;
      label: string;
      is_critical_checkpoint: boolean;
      notes: string;
    },
  ) => Promise<void>;
  rollbackAuditLog: (logId: string) => Promise<void>;
  exportBackupJson: () => void;
  refreshTrackerFromCloud: () => Promise<void>;
  refreshPlaythrough: () => Promise<void>;
  registerDialogTriggers: (triggers: {
    auth: () => void;
    search: () => void;
    vision: () => void;
    natural: () => void;
  }) => void;
  signOut: () => Promise<void>;
  openAuthDialog: (reason?: string) => void;
  openSearchDialog: () => void;
  openVisionDialog: () => void;
  openNaturalDialog: () => void;
  authDialogRef: React.RefObject<HTMLDialogElement | null>;
  searchDialogRef: React.RefObject<HTMLDialogElement | null>;
  visionDialogRef: React.RefObject<HTMLDialogElement | null>;
  naturalDialogRef: React.RefObject<HTMLDialogElement | null>;
  authPromptReason: string | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const KalagaContext = createContext<KalagaContextValue | null>(null);

const SPOILER_STORAGE_KEY = 'kalaga_guest_spoiler_cap';

export function KalagaProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  const authDialogRef = useRef<HTMLDialogElement | null>(null);
  const searchDialogRef = useRef<HTMLDialogElement | null>(null);
  const visionDialogRef = useRef<HTMLDialogElement | null>(null);
  const naturalDialogRef = useRef<HTMLDialogElement | null>(null);
  const dialogTriggersRef = useRef<{
    auth?: () => void;
    search?: () => void;
    vision?: () => void;
    natural?: () => void;
  }>({});

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [catalogReady, setCatalogReady] = useState(false);
  const [catalogSource, setCatalogSource] = useState<'dexie' | 'hydrating'>(
    'hydrating',
  );
  const [manifestVersion, setManifestVersion] = useState<string | null>(null);

  const [categories, setCategories] = useState<OfflineCategoryRecord[]>([]);
  const [uiSections, setUiSections] = useState<OfflineUiSectionRecord[]>([]);
  const [entities, setEntities] = useState<OfflineEntityRecord[]>([]);
  const [pins, setPins] = useState<OfflinePinRecord[]>([]);

  const [spoilerChapterCap, setSpoilerState] = useState<number>(1);
  const [playthrough, setPlaythrough] = useState<PlaythroughRow | null>(null);
  const [protagonists, setProtagonists] = useState<
    Record<'jason' | 'lucia', ProtagonistRow | null>
  >({ jason: null, lucia: null });
  const [saveSlots, setSaveSlots] = useState<SaveSlotRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [progressMap, setProgressMap] = useState<Map<string, LocalGuestMarking>>(
    () => new Map(),
  );

  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  const openAuthDialog = useCallback((reason?: string) => {
    setAuthPromptReason(reason ?? null);
    if (dialogTriggersRef.current.auth) dialogTriggersRef.current.auth();
    else authDialogRef.current?.showModal();
  }, []);

  const openSearchDialog = useCallback(() => {
    if (dialogTriggersRef.current.search) dialogTriggersRef.current.search();
    else searchDialogRef.current?.showModal();
  }, []);

  const openVisionDialog = useCallback(() => {
    if (dialogTriggersRef.current.vision) dialogTriggersRef.current.vision();
    else visionDialogRef.current?.showModal();
  }, []);

  const openNaturalDialog = useCallback(() => {
    if (dialogTriggersRef.current.natural) dialogTriggersRef.current.natural();
    else naturalDialogRef.current?.showModal();
  }, []);

  const registerDialogTriggers = useCallback(
    (triggers: {
      auth: () => void;
      search: () => void;
      vision: () => void;
      natural: () => void;
    }) => {
      dialogTriggersRef.current = triggers;
    },
    [],
  );

  // Register Service Worker for offline PWA shell
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    const savedSpoiler = window.localStorage.getItem(SPOILER_STORAGE_KEY);
    if (savedSpoiler) {
      const n = Number(savedSpoiler);
      if (n >= 1 && n <= 6) setSpoilerState(n);
    }
  }, []);

  // Global Cmd/Ctrl + K search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (searchDialogRef.current?.open) {
          searchDialogRef.current.close();
        } else {
          searchDialogRef.current?.showModal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Hydrate offline catalog from Dexie immediately (<100ms), then sync snapshot updates in background
  useEffect(() => {
    let cancelled = false;

    async function loadFromDexie() {
      let verMetaValue: string | undefined;
      let existingEntityCount = 0;

      try {
        const [cats, ui, ents, pinRows, markings, verMeta] = await Promise.all([
          kalagaOfflineDb.categories.toArray(),
          kalagaOfflineDb.uiSections.toArray(),
          kalagaOfflineDb.entities.toArray(),
          kalagaOfflineDb.pins.toArray(),
          kalagaOfflineDb.guestMarkings.toArray(),
          kalagaOfflineDb.syncMeta.get('catalog_version'),
        ]);

        if (cancelled) return;

        verMetaValue = verMeta?.value;
        existingEntityCount = ents.length;

        if (cats.length > 0 && ents.length > 0) {
          const sortedUi = [...ui].sort((a, b) => a.display_order - b.display_order);
          setCategories(cats);
          setUiSections(sortedUi);
          setEntities(ents);
          setPins(pinRows);
          setManifestVersion(verMeta?.value ?? null);
          setCatalogSource('dexie');
          setCatalogReady(true);
        }

        if (markings.length > 0) {
          setProgressMap(new Map(markings.map((m) => [m.entity_id, m])));
        }
      } catch {
        // IndexedDB read failure; fall through to network snapshot hydration
      }

      // Check manifest for newer version
      try {
        const manRes = await fetch('/snapshots/catalog-manifest.json', {
          cache: 'no-store',
        });
        if (!manRes.ok) {
          if (!cancelled) setCatalogReady(true);
          return;
        }
        const manifest = (await manRes.json()) as CatalogManifest;
        if (cancelled) return;

        if (verMetaValue === manifest.version && existingEntityCount > 0) {
          return;
        }

        const [coreRes, pinsRes] = await Promise.all([
          fetch('/snapshots/core-catalog.json'),
          fetch('/snapshots/map-pins.json'),
        ]);
        if (!coreRes.ok || !pinsRes.ok) {
          if (!cancelled) setCatalogReady(true);
          return;
        }

        const coreJson = (await coreRes.json()) as {
          categories: OfflineCategoryRecord[];
          ui_sections: OfflineUiSectionRecord[];
          entities: Array<
            Omit<OfflineEntityRecord, 'icon_key'> & {
              media_refs?: { icon_key?: string };
            }
          >;
        };
        const pinsJson = (await pinsRes.json()) as {
          pins: OfflinePinRecord[];
        };

        if (cancelled) return;

        const sortedSections = [...(coreJson.ui_sections ?? [])].sort(
          (a, b) => a.display_order - b.display_order,
        );

        const normalizedEntities: OfflineEntityRecord[] = (
          coreJson.entities ?? []
        ).map((e) => ({
          id: e.id,
          canonical_key: e.canonical_key,
          category_id: e.category_id,
          category_slug: e.category_slug,
          region_slug: e.region_slug ?? null,
          parent_set_id: e.parent_set_id ?? null,
          name_pt_br: e.name_pt_br,
          name_en: e.name_en,
          summary_pt_br: e.summary_pt_br ?? '',
          guide_notes_pt_br: e.guide_notes_pt_br ?? '',
          min_chapter: e.min_chapter ?? 1,
          expires_chapter: e.expires_chapter ?? null,
          is_missable: Boolean(e.is_missable),
          protagonist_req: e.protagonist_req ?? 'any',
          confidence: e.confidence ?? 'community',
          attributes: e.attributes ?? {},
          icon_key: e.media_refs?.icon_key ?? 'cat_pin',
        }));

        if (cancelled) return;
        setCategories(coreJson.categories ?? []);
        setUiSections(sortedSections);
        setEntities(normalizedEntities);
        setPins(pinsJson.pins ?? []);
        setManifestVersion(manifest.version);
        setCatalogSource('dexie');
        setCatalogReady(true);

        try {
          await kalagaOfflineDb.transaction(
            'rw',
            [
              kalagaOfflineDb.categories,
              kalagaOfflineDb.uiSections,
              kalagaOfflineDb.entities,
              kalagaOfflineDb.pins,
              kalagaOfflineDb.syncMeta,
            ],
            async () => {
              await kalagaOfflineDb.categories.clear();
              await kalagaOfflineDb.categories.bulkPut(coreJson.categories ?? []);
              await kalagaOfflineDb.uiSections.clear();
              await kalagaOfflineDb.uiSections.bulkPut(sortedSections);
              await kalagaOfflineDb.entities.clear();
              await kalagaOfflineDb.entities.bulkPut(normalizedEntities);
              await kalagaOfflineDb.pins.clear();
              await kalagaOfflineDb.pins.bulkPut(pinsJson.pins ?? []);
              await kalagaOfflineDb.syncMeta.put({
                key: 'catalog_version',
                value: manifest.version,
                updated_at: new Date().toISOString(),
              });
            },
          );
        } catch {
          // Ignore IDB quota/privacy errors after state is already hydrated
        }
      } catch {
        // Offline or snapshot unavailable; keep Dexie state if present
        if (!cancelled) setCatalogReady(true);
      }
    }

    void loadFromDexie();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadTrackerForUser = useCallback(
    async (activeUser: User) => {
      // Load active playthrough
      const { data: ptList } = await supabase
        .schema('tracker')
        .from('playthroughs')
        .select('*')
        .eq('user_id', activeUser.id)
        .eq('is_active', true)
        .limit(1);

      let pt = (ptList?.[0] as PlaythroughRow | undefined) ?? null;

      if (!pt) {
        const { data: insertedPt } = await supabase
          .schema('tracker')
          .from('playthroughs')
          .insert({
            user_id: activeUser.id,
            name: 'Campanha Principal',
            is_active: true,
          })
          .select('*')
          .single();
        pt = (insertedPt as PlaythroughRow | null) ?? null;
      }

      if (!pt) return;
      setPlaythrough(pt);
      setSpoilerState(pt.spoiler_chapter_cap);

      // Migrate unsynced guest Dexie markings to Supabase on login
      const localUnsynced = await kalagaOfflineDb.guestMarkings
        .filter((m) => !m.synced_to_cloud)
        .toArray();

      if (localUnsynced.length > 0) {
        await supabase
          .schema('tracker')
          .from('user_progress')
          .upsert(
            localUnsynced.map((m) => ({
              playthrough_id: pt!.id,
              entity_id: m.entity_id,
              user_id: activeUser.id,
              status: m.status,
              protagonist_attributed: m.protagonist_attributed,
              sync_source: 'manual' as const,
            })),
            { onConflict: 'playthrough_id,entity_id' },
          );
        await kalagaOfflineDb.guestMarkings.bulkPut(
          localUnsynced.map((m) => ({ ...m, synced_to_cloud: true })),
        );
        showToast(
          `${localUnsynced.length} marcação(ões) locais migradas para sua conta.`,
        );
      }

      const [protRes, slotsRes, logsRes, progRes] = await Promise.all([
        supabase
          .schema('tracker')
          .from('protagonist_states')
          .select('*')
          .eq('playthrough_id', pt.id),
        supabase
          .schema('tracker')
          .from('save_slots')
          .select('*')
          .eq('playthrough_id', pt.id)
          .order('slot_number', { ascending: true }),
        supabase
          .schema('tracker')
          .from('sync_audit_logs')
          .select('*')
          .eq('playthrough_id', pt.id)
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .schema('tracker')
          .from('user_progress')
          .select('*')
          .eq('playthrough_id', pt.id),
      ]);

      const protMap: Record<'jason' | 'lucia', ProtagonistRow | null> = {
        jason: null,
        lucia: null,
      };
      for (const p of (protRes.data as ProtagonistRow[] | null) ?? []) {
        protMap[p.character_slug] = p;
      }
      setProtagonists(protMap);
      setSaveSlots((slotsRes.data as SaveSlotRow[] | null) ?? []);
      setAuditLogs((logsRes.data as AuditLogRow[] | null) ?? []);

      const nextProg = new Map<string, LocalGuestMarking>();
      for (const row of (progRes.data as ProgressRow[] | null) ?? []) {
        nextProg.set(row.entity_id, {
          entity_id: row.entity_id,
          status: row.status,
          protagonist_attributed: row.protagonist_attributed,
          updated_at: row.updated_at,
          synced_to_cloud: true,
        });
      }
      setProgressMap(nextProg);
    },
    [showToast, supabase],
  );

  useEffect(() => {
    let mounted = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user ?? null);
      setAuthLoading(false);
      if (data.user) {
        void loadTrackerForUser(data.user);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        void loadTrackerForUser(nextUser);
      } else {
        setPlaythrough(null);
        setProtagonists({ jason: null, lucia: null });
        setSaveSlots([]);
        setAuditLogs([]);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadTrackerForUser, supabase]);

  const setSpoilerChapterCap = useCallback(
    async (chapter: number) => {
      const clamped = Math.max(1, Math.min(6, Math.round(chapter)));
      setSpoilerState(clamped);
      window.localStorage.setItem(SPOILER_STORAGE_KEY, String(clamped));
      if (user && playthrough) {
        setPlaythrough((p) =>
          p ? { ...p, spoiler_chapter_cap: clamped } : p,
        );
        await supabase
          .schema('tracker')
          .from('playthroughs')
          .update({ spoiler_chapter_cap: clamped })
          .eq('id', playthrough.id);
      }
    },
    [playthrough, supabase, user],
  );

  const toggleEntityProgress = useCallback(
    async (
      entityId: string,
      nextStatus?: LocalGuestMarking['status'],
      protagonist: 'jason' | 'lucia' | 'both' | null = null,
    ): Promise<boolean> => {
      const existing = progressMap.get(entityId);
      const targetStatus: LocalGuestMarking['status'] | 'remove' =
        nextStatus ?? (existing?.status === 'completed' ? 'remove' : 'completed');

      if (!user) {
        if (targetStatus !== 'remove') {
          const allowed = await canCreateGuestMarking(entityId);
          if (!allowed) {
            openAuthDialog(
              `Você atingiu o limite de ${MAX_GUEST_MARKINGS} marcações locais. Crie uma conta gratuita para sincronizar todo o seu progresso de 100%.`,
            );
            return false;
          }
        }
      }

      // Optimistic local state + Dexie update
      const now = new Date().toISOString();
      setProgressMap((prev) => {
        const next = new Map(prev);
        if (targetStatus === 'remove') {
          next.delete(entityId);
        } else {
          next.set(entityId, {
            entity_id: entityId,
            status: targetStatus,
            protagonist_attributed: protagonist,
            updated_at: now,
            synced_to_cloud: Boolean(user),
          });
        }
        return next;
      });

      if (targetStatus === 'remove') {
        await kalagaOfflineDb.guestMarkings.delete(entityId);
      } else {
        await kalagaOfflineDb.guestMarkings.put({
          entity_id: entityId,
          status: targetStatus,
          protagonist_attributed: protagonist,
          updated_at: now,
          synced_to_cloud: Boolean(user),
        });
      }

      if (user && playthrough) {
        if (targetStatus === 'remove') {
          await supabase
            .schema('tracker')
            .from('user_progress')
            .delete()
            .eq('playthrough_id', playthrough.id)
            .eq('entity_id', entityId);
        } else {
          await supabase
            .schema('tracker')
            .from('user_progress')
            .upsert(
              {
                playthrough_id: playthrough.id,
                entity_id: entityId,
                user_id: user.id,
                status: targetStatus,
                protagonist_attributed: protagonist,
                sync_source: 'manual',
              },
              { onConflict: 'playthrough_id,entity_id' },
            );
        }
      }

      return true;
    },
    [openAuthDialog, playthrough, progressMap, supabase, user],
  );

  const batchApplyProgress = useCallback(
    async (
      items: Array<{
        entity_id: string;
        status: LocalGuestMarking['status'];
        protagonist_attributed?: 'jason' | 'lucia' | 'both' | null;
      }>,
      syncSource: ProgressRow['sync_source'],
      diffSummary: Record<string, unknown>,
    ) => {
      if (!user || !playthrough) {
        openAuthDialog('Entre na sua conta gratuita para aplicar sincronizações em lote.');
        return;
      }

      const previousSnapshot = items.map((it) => ({
        entity_id: it.entity_id,
        previous: progressMap.get(it.entity_id) ?? null,
      }));

      if (items.length > 0) {
        await supabase
          .schema('tracker')
          .from('user_progress')
          .upsert(
            items.map((it) => ({
              playthrough_id: playthrough.id,
              entity_id: it.entity_id,
              user_id: user.id,
              status: it.status,
              protagonist_attributed: it.protagonist_attributed ?? null,
              sync_source: syncSource,
            })),
            { onConflict: 'playthrough_id,entity_id' },
          );
      }

      await supabase.schema('tracker').from('sync_audit_logs').insert({
        playthrough_id: playthrough.id,
        user_id: user.id,
        sync_source: syncSource,
        diff_payload: {
          ...diffSummary,
          previous_progress: previousSnapshot as unknown as Json,
          applied_count: items.length,
        },
      });

      await loadTrackerForUser(user);
      showToast(`Sincronização (${syncSource}) aplicada.`);
    },
    [loadTrackerForUser, openAuthDialog, playthrough, progressMap, showToast, supabase, user],
  );

  const updateProtagonistState = useCallback(
    async (slug: 'jason' | 'lucia', patch: Partial<ProtagonistRow>) => {
      if (!user || !playthrough) {
        openAuthDialog('Entre para salvar alterações biométricas na nuvem.');
        return;
      }
      setProtagonists((prev) => ({
        ...prev,
        [slug]: prev[slug] ? { ...prev[slug]!, ...patch } : prev[slug],
      }));
      await supabase
        .schema('tracker')
        .from('protagonist_states')
        .update(patch)
        .eq('playthrough_id', playthrough.id)
        .eq('character_slug', slug);
    },
    [openAuthDialog, playthrough, supabase, user],
  );

  const updatePlaythrough = useCallback(
    async (patch: Partial<PlaythroughRow>) => {
      if (!user || !playthrough) {
        openAuthDialog('Entre para salvar progresso do casal na nuvem.');
        return;
      }
      setPlaythrough((p) => (p ? { ...p, ...patch } : p));
      await supabase
        .schema('tracker')
        .from('playthroughs')
        .update(patch)
        .eq('id', playthrough.id);
    },
    [openAuthDialog, playthrough, supabase, user],
  );

  const upsertSaveSlot = useCallback(
    async (
      slotNumber: number,
      patch: {
        chapter_num: number;
        label: string;
        is_critical_checkpoint: boolean;
        notes: string;
      },
    ) => {
      if (!user || !playthrough) {
        openAuthDialog('Entre para gerenciar seus 15 slots de save.');
        return;
      }
      await supabase
        .schema('tracker')
        .from('save_slots')
        .upsert(
          {
            playthrough_id: playthrough.id,
            user_id: user.id,
            slot_number: slotNumber,
            ...patch,
          },
          { onConflict: 'playthrough_id,slot_number' },
        );
      await loadTrackerForUser(user);
      showToast(`Slot ${slotNumber} salvo.`);
    },
    [loadTrackerForUser, openAuthDialog, playthrough, showToast, supabase, user],
  );

  const rollbackAuditLog = useCallback(
    async (logId: string) => {
      if (!user || !playthrough) return;
      const log = auditLogs.find((l) => l.id === logId);
      if (!log || log.rolled_back_at) return;

      const prevItems = (log.diff_payload?.previous_progress ?? []) as Array<{
        entity_id: string;
        previous: LocalGuestMarking | null;
      }>;

      for (const item of prevItems) {
        if (!item.previous) {
          await supabase
            .schema('tracker')
            .from('user_progress')
            .delete()
            .eq('playthrough_id', playthrough.id)
            .eq('entity_id', item.entity_id);
        } else {
          await supabase
            .schema('tracker')
            .from('user_progress')
            .upsert(
              {
                playthrough_id: playthrough.id,
                entity_id: item.entity_id,
                user_id: user.id,
                status: item.previous.status,
                protagonist_attributed: item.previous.protagonist_attributed,
                sync_source: 'manual',
              },
              { onConflict: 'playthrough_id,entity_id' },
            );
        }
      }

      await supabase
        .schema('tracker')
        .from('sync_audit_logs')
        .update({ rolled_back_at: new Date().toISOString() })
        .eq('id', logId);

      await loadTrackerForUser(user);
      showToast('Sincronização desfeita.');
    },
    [auditLogs, loadTrackerForUser, playthrough, showToast, supabase, user],
  );

  const exportBackupJson = useCallback(() => {
    const payload = {
      exported_at: new Date().toISOString(),
      playthrough,
      protagonists,
      save_slots: saveSlots,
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
  }, [playthrough, progressMap, protagonists, saveSlots]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    showToast('Sessão encerrada.');
  }, [showToast, supabase]);

  const refreshTrackerFromCloud = useCallback(async () => {
    if (user) {
      await loadTrackerForUser(user);
    }
  }, [loadTrackerForUser, user]);

  const value: KalagaContextValue = {
    user,
    authLoading,
    catalogReady,
    catalogSource,
    manifestVersion,
    catalogVersion: manifestVersion ?? 'v2026-offline',
    categories,
    uiSections,
    entities,
    pins,
    spoilerChapterCap,
    setSpoilerChapterCap,
    playthrough,
    protagonists,
    saveSlots,
    auditLogs,
    progressMap,
    guestMarkingCount: progressMap.size,
    maxGuestMarkings: MAX_GUEST_MARKINGS,
    toggleEntityProgress,
    batchApplyProgress,
    updateProtagonistState,
    updatePlaythrough,
    upsertSaveSlot,
    rollbackAuditLog,
    exportBackupJson,
    refreshTrackerFromCloud,
    refreshPlaythrough: refreshTrackerFromCloud,
    registerDialogTriggers,
    signOut,
    openAuthDialog,
    openSearchDialog,
    openVisionDialog,
    openNaturalDialog,
    authDialogRef,
    searchDialogRef,
    visionDialogRef,
    naturalDialogRef,
    authPromptReason,
    toastMessage,
    showToast,
  };

  return (
    <KalagaContext.Provider value={value}>{children}</KalagaContext.Provider>
  );
}

export function useKalaga() {
  const ctx = useContext(KalagaContext);
  if (!ctx) {
    throw new Error('useKalaga must be used within KalagaProvider');
  }
  return ctx;
}
