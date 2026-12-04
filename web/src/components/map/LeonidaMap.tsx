'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  KeyRound,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import {
  LEONIDA_GRID,
  mapLibreLngLatToWorld,
  worldToMapLibreLngLat,
} from '@/lib/coords';
import {
  MAP_SPRITE_BASE_PATH,
  resolveEntityAsset,
  resolveIconAsset,
} from '@/lib/assets';
import type { OfflineEntityRecord, OfflinePinRecord } from '@/lib/dexie/db';
import { MAP_FILTER_GROUPS } from '@/lib/data/static-game-knowledge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

interface LeonidaMapProps {
  initialEntityId?: string | null;
}

type MapPresetId =
  | 'essenciais'
  | 'cem_por_cento'
  | 'colecionaveis'
  | 'roubos_gangues'
  | 'lojas_servicos'
  | 'custom'
  | 'limpar';

const PRESETS: ReadonlyArray<{ id: Exclude<MapPresetId, 'custom'>; label: string }> = [
  { id: 'essenciais', label: 'Essenciais' },
  { id: 'cem_por_cento', label: '100%' },
  { id: 'colecionaveis', label: 'Colecionáveis' },
  { id: 'roubos_gangues', label: 'Roubos & Gangues' },
  { id: 'lojas_servicos', label: 'Lojas & Serviços' },
  { id: 'limpar', label: 'Limpar Tudo' },
];

const ESSENTIAL_SLUGS = new Set([
  'story-missions',
  'safehouses-unlocked',
  'properties-acquired',
  'gang-operations',
  'gang-factions',
  'bank-robberies',
  'large-safes',
  'payday-loans',
  'smash-n-grabs',
  'shooting-ranges',
  'street-races',
  'race-challenges',
  'meditation-spots',
  'kenton-treasures',
  'submerged-caches',
  'drone-targets',
  'flamingo-statues',
  'waink-signs',
  'strangers-freaks',
  'ammu-nations',
  'fence-deals',
]);

const COLLECTIBLE_SLUGS = new Set([
  'collector-card-sets',
  'waink-signs',
  'ext-waink',
  'flamingo-statues',
  'submerged-caches',
  'underwater-wrecks',
  'kenton-treasures',
  'ext-treasure',
  'ext-doubloons',
  'ext-meteorites',
  'ext-meteorite',
  'ext-magazine',
  'ext-ahol-street-art',
  'ext-streetart',
  'drone-targets',
  'ext-drone',
  'ext-easter-eggs',
]);

const ROBBERY_GANG_SLUGS = new Set([
  'gang-operations',
  'gang-factions',
  'bank-robberies',
  'ext-bank',
  'large-safes',
  'community-safes',
  'payday-loans',
  'smash-n-grabs',
  'convenience-stores',
  'armored-trucks',
  'maritime-heists',
  'ext-towable-atms',
  'ext-towatm',
  'ext-package',
]);

const SHOP_SERVICE_SLUGS = new Set([
  'ammu-nations',
  'fence-deals',
  'stores-visited',
  'convenience-stores',
  'ext-shop',
  'ext-food',
  'ext-cafes',
  'ext-bars-clubs',
  'ext-street-food',
  'ext-gas-stations',
  'ext-ev-chargers',
  'ext-hair',
  'ext-marina',
]);

function classifyFilterGroup(categorySlug: string): string {
  if (
    categorySlug.includes('mission') ||
    categorySlug.includes('story') ||
    categorySlug.includes('stranger') ||
    categorySlug.includes('bret') ||
    categorySlug.includes('bounty')
  ) {
    return 'historia';
  }
  if (
    categorySlug.includes('bank') ||
    categorySlug.includes('safe') ||
    categorySlug.includes('payday') ||
    categorySlug.includes('smash') ||
    categorySlug.includes('robber') ||
    categorySlug.includes('armored') ||
    categorySlug.includes('maritime') ||
    categorySlug.includes('convenience') ||
    categorySlug.includes('gang') ||
    categorySlug.includes('atm')
  ) {
    return 'roubos';
  }
  if (
    categorySlug.includes('vehicle') ||
    categorySlug.includes('gas') ||
    categorySlug.includes('pay-n-spray') ||
    categorySlug.includes('mod-shop') ||
    categorySlug.includes('garage') ||
    categorySlug.includes('ev-charger')
  ) {
    return 'veiculos';
  }
  if (
    categorySlug.includes('ammu') ||
    categorySlug.includes('gun') ||
    categorySlug.includes('weapon') ||
    categorySlug.includes('shooting')
  ) {
    return 'ammu-nations';
  }
  if (
    categorySlug.includes('casual') ||
    categorySlug.includes('sportswear') ||
    categorySlug.includes('formal') ||
    categorySlug.includes('footwear') ||
    categorySlug.includes('barber') ||
    categorySlug.includes('hair') ||
    categorySlug.includes('tattoo') ||
    categorySlug.includes('thrift') ||
    categorySlug.includes('shop')
  ) {
    return 'estilo';
  }
  if (
    categorySlug.includes('food') ||
    categorySlug.includes('cafe') ||
    categorySlug.includes('bar') ||
    categorySlug.includes('restaurant')
  ) {
    return 'comidas-bebidas';
  }
  if (categorySlug.includes('safehouse') || categorySlug.includes('property')) {
    return 'pessoal';
  }
  return 'exploracao';
}

function isCleanPinName(name: string | null | undefined): boolean {
  const s = (name ?? '').trim();
  return s.length > 0 && s !== '?' && !/^[\?\s\-\.]+$/.test(s);
}

export function LeonidaMap({ initialEntityId }: LeonidaMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const {
    categories,
    entities,
    pins,
    progressMap,
    spoilerChapterCap,
    toggleEntityProgress,
  } = useKalaga();

  const [activePreset, setActivePreset] = useState<MapPresetId>('essenciais');
  const [mapMode, setMapMode] = useState<'full' | 'progress'>('full');
  const [only100, setOnly100] = useState(false);
  const [protagonistFilter, setProtagonistFilter] = useState<'all' | 'jason' | 'lucia'>('all');
  const [activeGroups, setActiveGroups] = useState<Set<string>>(
    () => new Set(MAP_FILTER_GROUPS.map((g) => g.slug)),
  );
  const [searchText, setSearchText] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<OfflineEntityRecord | null>(null);
  const [selectedPin, setSelectedPin] = useState<OfflinePinRecord | null>(null);
  const [cursorMeters, setCursorMeters] = useState<{ x: number; y: number } | null>(null);

  const entityById = useMemo(
    () => new Map(entities.map((e) => [e.id, e])),
    [entities],
  );
  const categoryBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c])),
    [categories],
  );

  // Refs for latest lookup inside MapLibre click callbacks without recreating the map instance
  const entityByIdRef = useRef(entityById);
  entityByIdRef.current = entityById;
  const pinsRef = useRef(pins);
  pinsRef.current = pins;

  // Deep-link to ?pin=<id> or ?entity=<id>
  useEffect(() => {
    if (!initialEntityId || entities.length === 0) return;
    const ent = entityById.get(initialEntityId);
    if (!ent) return;
    setSelectedEntity(ent);
    const pin = pins.find((p) => p.entity_id === ent.id) ?? null;
    setSelectedPin(pin);
    if (pin && mapRef.current) {
      mapRef.current.flyTo({
        center: worldToMapLibreLngLat({
          xMeters: pin.x_meters,
          yMeters: pin.y_meters,
        }),
        zoom: 6,
        duration: 750,
      });
    }
  }, [initialEntityId, entities.length, entityById, pins]);

  // Real counts per filter group (spoiler-respecting, clean names only)
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of pins) {
      if (p.min_chapter > spoilerChapterCap) continue;
      if (!isCleanPinName(p.name_pt_br)) continue;
      const g = classifyFilterGroup(p.category_slug);
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    return counts;
  }, [pins, spoilerChapterCap]);

  const filteredPins = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (activePreset === 'limpar' && q.length < 2) return [];

    const out: OfflinePinRecord[] = [];
    for (const pin of pins) {
      if (pin.min_chapter > spoilerChapterCap) continue;
      if (!isCleanPinName(pin.name_pt_br)) continue;
      if (only100 && !pin.counts_for_100) continue;
      if (
        protagonistFilter !== 'all' &&
        pin.protagonist_req !== protagonistFilter &&
        pin.protagonist_req !== 'both'
      ) {
        continue;
      }

      if (mapMode === 'progress' && progressMap.get(pin.entity_id)?.status === 'completed') {
        continue;
      }

      // If user is actively searching (>=2 chars), search across all clean pins regardless of preset
      if (q.length >= 2) {
        const ent = entityById.get(pin.entity_id);
        const safeCode = String(ent?.attributes?.safe_code ?? '').toLowerCase();
        const district = String(ent?.attributes?.district_name ?? '').toLowerCase();
        const hit =
          pin.name_pt_br.toLowerCase().includes(q) ||
          pin.name_en.toLowerCase().includes(q) ||
          pin.category_slug.toLowerCase().includes(q) ||
          safeCode.includes(q) ||
          district.includes(q);
        if (!hit) continue;
        out.push(pin);
        continue;
      }

      // Preset filtering (prevents 13k-pin overload on open)
      if (activePreset === 'essenciais') {
        if (!ESSENTIAL_SLUGS.has(pin.category_slug) && !pin.counts_for_100) continue;
      } else if (activePreset === 'cem_por_cento') {
        if (!pin.counts_for_100) continue;
      } else if (activePreset === 'colecionaveis') {
        if (!COLLECTIBLE_SLUGS.has(pin.category_slug)) continue;
      } else if (activePreset === 'roubos_gangues') {
        if (!ROBBERY_GANG_SLUGS.has(pin.category_slug)) continue;
      } else if (activePreset === 'lojas_servicos') {
        if (!SHOP_SERVICE_SLUGS.has(pin.category_slug)) continue;
      } else if (activePreset === 'custom') {
        const grp = classifyFilterGroup(pin.category_slug);
        if (!activeGroups.has(grp)) continue;
      }

      out.push(pin);
    }
    return out;
  }, [
    pins,
    spoilerChapterCap,
    only100,
    protagonistFilter,
    activePreset,
    activeGroups,
    mapMode,
    progressMap,
    searchText,
    entityById,
  ]);

  const geoJsonData = useMemo(
    (): GeoJSON.FeatureCollection<GeoJSON.Point> => ({
      type: 'FeatureCollection',
      features: filteredPins.map((p) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: worldToMapLibreLngLat({
            xMeters: p.x_meters,
            yMeters: p.y_meters,
          }),
        },
        properties: {
          pin_id: p.pin_id,
          entity_id: p.entity_id,
          name: p.name_pt_br,
          icon_key: p.icon_key || 'cat_pin',
          done: progressMap.get(p.entity_id)?.status === 'completed' ? 1 : 0,
          counts_for_100: p.counts_for_100 ? 1 : 0,
        },
      })),
    }),
    [filteredPins, progressMap],
  );

  // Initialize MapLibre GL JS once with official Sprite Sheet
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
    const origin = window.location.origin;

    const map = new maplibregl.Map({
      container: el,
      minZoom: 2,
      maxZoom: 7,
      center: worldToMapLibreLngLat({ xMeters: -2400, yMeters: -800 }),
      zoom: 3.4,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      renderWorldCopies: false,
      transformRequest: (url) => {
        const match = /\/kalaga-tile\/(\d+)\/(\d+)\/(\d+)$/.exec(url);
        if (!match) return { url };
        const z = Number(match[1]) - 2;
        const x = Number(match[2]);
        const y = Number(match[3]);
        if (z < 0 || z > 5) {
          return { url: '/icons/icon-192.svg' };
        }
        if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
          return { url: `/tiles/day/${z}/${z},${y},${x}.jpg` };
        }
        if (supabaseUrl && z <= 4) {
          return {
            url: `${supabaseUrl}/storage/v1/object/public/map-tiles/day/${z}/${z},${y},${x}.jpg`,
          };
        }
        return { url: `/tiles/day/${z}/${z},${y},${x}.jpg` };
      },
      style: {
        version: 8,
        sprite: `${origin}${MAP_SPRITE_BASE_PATH}`,
        sources: {
          'leonida-raster': {
            type: 'raster',
            tiles: [`${origin}/kalaga-tile/{z}/{x}/{y}`],
            tileSize: LEONIDA_GRID.TILE_SIZE_PX,
            minzoom: 2,
            maxzoom: 7,
          },
          'leonida-pins': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
            cluster: true,
            clusterMaxZoom: 4,
            clusterRadius: 36,
          },
        },
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: { 'background-color': '#101824' },
          },
          {
            id: 'leonida-base',
            type: 'raster',
            source: 'leonida-raster',
          },
          {
            id: 'clusters',
            type: 'circle',
            source: 'leonida-pins',
            filter: ['has', 'point_count'],
            paint: {
              'circle-color': '#181422',
              'circle-opacity': 0.92,
              'circle-radius': ['step', ['get', 'point_count'], 14, 30, 18, 120, 22],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#EE5D88',
            },
          },
          {
            id: 'cluster-count',
            type: 'symbol',
            source: 'leonida-pins',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-size': 11,
            },
            paint: {
              'text-color': '#F7F5FA',
            },
          },
          {
            id: 'unclustered-pin',
            type: 'symbol',
            source: 'leonida-pins',
            filter: ['!', ['has', 'point_count']],
            layout: {
              'icon-image': ['coalesce', ['image', ['get', 'icon_key']], ['image', 'cat_pin']],
              'icon-size': [
                'interpolate',
                ['linear'],
                ['zoom'],
                2,
                0.55,
                4,
                0.8,
                6,
                1.0,
                7,
                1.15,
              ],
              'icon-allow-overlap': false,
              'icon-ignore-placement': false,
            },
            paint: {
              'icon-opacity': ['case', ['==', ['get', 'done'], 1], 0.42, 1.0],
            },
          },
        ],
      },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('mousemove', (e) => {
      const world = mapLibreLngLatToWorld(e.lngLat.lng, e.lngLat.lat);
      setCursorMeters({
        x: Math.round(world.xMeters),
        y: Math.round(world.yMeters),
      });
    });

    map.on('click', 'clusters', async (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const src = map.getSource('leonida-pins') as maplibregl.GeoJSONSource | undefined;
      if (!src) return;
      const clusterId = Number(feat.properties?.cluster_id);
      const expansionZoom = await src.getClusterExpansionZoom(clusterId);
      const coords = (feat.geometry as GeoJSON.Point).coordinates as [number, number];
      map.easeTo({ center: coords, zoom: Math.min(7, expansionZoom + 0.5) });
    });

    map.on('click', 'unclustered-pin', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const entId = String(feat.properties?.entity_id ?? '');
      const pinId = String(feat.properties?.pin_id ?? '');
      const ent = entityByIdRef.current.get(entId) ?? null;
      const pin = pinsRef.current.find((p) => p.pin_id === pinId) ?? null;
      setSelectedEntity(ent);
      setSelectedPin(pin);
    });

    map.on('mouseenter', 'clusters', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'clusters', () => {
      map.getCanvas().style.cursor = '';
    });
    map.on('mouseenter', 'unclustered-pin', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'unclustered-pin', () => {
      map.getCanvas().style.cursor = '';
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Keep GeoJSON source updated when filters/progress change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyData = () => {
      const src = map.getSource('leonida-pins') as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData(geoJsonData);
      }
    };

    if (map.isStyleLoaded()) {
      applyData();
    } else {
      map.once('load', applyData);
    }
  }, [geoJsonData]);

  function toggleGroup(slug: string) {
    setActivePreset('custom');
    setActiveGroups((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  const selectedCat = selectedEntity
    ? categoryBySlug.get(selectedEntity.category_slug)
    : null;
  const selectedDone = selectedEntity
    ? progressMap.get(selectedEntity.id)?.status === 'completed'
    : false;
  const selectedAttrs = (selectedEntity?.attributes ?? {}) as Record<string, unknown>;
  const selectedDistrict =
    typeof selectedAttrs.district_name === 'string' && selectedAttrs.district_name
      ? selectedAttrs.district_name
      : selectedEntity?.region_slug ?? null;
  const selectedSafeCode =
    typeof selectedAttrs.safe_code === 'string' && selectedAttrs.safe_code
      ? selectedAttrs.safe_code
      : null;
  const selectedUnlockHint =
    typeof selectedAttrs.unlock_hint === 'string' && selectedAttrs.unlock_hint
      ? selectedAttrs.unlock_hint
      : null;
  const selectedIconRes = selectedCat?.icon_key ? resolveIconAsset(selectedCat.icon_key) : null;
  const selectedThumb = selectedEntity
    ? resolveEntityAsset(selectedEntity.name_en) ??
      (selectedIconRes?.isOfficialDump ? selectedIconRes.src : null)
    : null;

  const filterPanelBody = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1.5">
        <button
          type="button"
          onClick={() => setMapMode('full')}
          className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded text-xs font-semibold tracking-wide uppercase transition-colors ${
            mapMode === 'full'
              ? 'bg-[var(--accent-coral)] text-[#110E17]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          Todos
        </button>
        <button
          type="button"
          onClick={() => setMapMode('progress')}
          className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded text-xs font-semibold tracking-wide uppercase transition-colors ${
            mapMode === 'progress'
              ? 'bg-[var(--accent-coral)] text-[#110E17]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <EyeOff className="h-3.5 w-3.5" />
          Faltantes
        </button>
      </div>

      <label className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3 py-2.5 text-xs">
        <span className="font-medium text-[var(--text-primary)]">Apenas requisitos 100%</span>
        <Switch checked={only100} onCheckedChange={setOnly100} />
      </label>

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]">
          Protagonista
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['all', 'jason', 'lucia'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setProtagonistFilter(p)}
              className={`h-8 rounded border text-xs font-medium capitalize transition-colors ${
                protagonistFilter === p
                  ? 'border-[var(--accent-coral)] bg-[var(--accent-coral)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 text-[var(--text-secondary)]'
              }`}
            >
              {p === 'all' ? 'Todos' : p}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]">
            Grupos de Categorias
          </span>
          <button
            type="button"
            onClick={() => {
              setActivePreset('custom');
              setActiveGroups(new Set(MAP_FILTER_GROUPS.map((g) => g.slug)));
            }}
            className="text-[11px] text-[var(--accent-coral)] hover:underline"
          >
            Todos
          </button>
        </div>

        <div className="space-y-1">
          {MAP_FILTER_GROUPS.map((grp) => {
            const on = activePreset === 'custom' && activeGroups.has(grp.slug);
            const count = groupCounts.get(grp.slug) ?? 0;
            return (
              <button
                key={grp.slug}
                type="button"
                onClick={() => toggleGroup(grp.slug)}
                className={`flex h-9 w-full items-center justify-between rounded-md border px-3 text-xs transition-colors ${
                  on
                    ? 'border-[var(--accent-coral)]/60 bg-[var(--accent-coral)]/12 text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="truncate font-medium">{grp.labelPtBr}</span>
                <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                  {count.toLocaleString('pt-BR')}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-7.1rem)] w-full overflow-hidden md:h-[calc(100dvh-3.5rem)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-76 shrink-0 flex-col overflow-y-auto border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 p-4 md:flex">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="font-display text-lg font-bold tracking-wider uppercase">
            Mapa de Leonida
          </h1>
          <Badge variant="outline" className="tabular-nums text-[11px]">
            {filteredPins.length.toLocaleString('pt-BR')} pinos
          </Badge>
        </div>
        {filterPanelBody}
      </aside>

      {/* Interactive Map Canvas */}
      <div className="relative flex-1">
        <div ref={containerRef} className="h-full w-full" />

        {/* Floating Top Bar: Search + Preset Pills (Mobile & Desktop, never overlaps header) */}
        <div className="pointer-events-none absolute top-2.5 right-2.5 left-2.5 z-20 flex flex-col gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]" />
              <Input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar local, bairro, código..."
                className="h-9 border-[var(--border-strong)] bg-[#14101D]/92 pl-9 text-xs backdrop-blur-md"
              />
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              aria-label="Abrir filtros do mapa"
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[#14101D]/92 px-3 text-xs font-semibold text-[var(--text-primary)] backdrop-blur-md md:hidden"
            >
              <Filter className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
              <span className="tabular-nums">{filteredPins.length.toLocaleString('pt-BR')}</span>
            </button>
          </div>

          {/* Preset Quick Pills */}
          <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {PRESETS.map((preset) => {
              const isActive = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setActivePreset(preset.id)}
                  className={`h-7 shrink-0 rounded-full border px-3 text-[11px] font-semibold transition-colors backdrop-blur-md ${
                    isActive
                      ? 'border-[var(--accent-coral)] bg-[var(--accent-coral)] text-[#110E17]'
                      : 'border-[var(--border-hairline)] bg-[#14101D]/88 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Coordinates HUD */}
        {cursorMeters && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden rounded bg-[#14101D]/85 px-2.5 py-1 text-[11px] tabular-nums text-[var(--text-secondary)] backdrop-blur-xs md:block">
            X: {cursorMeters.x}m · Y: {cursorMeters.y}m
          </div>
        )}

        {/* Selected Pin Rich Drawer */}
        {selectedEntity && (
          <div className="absolute right-2.5 bottom-2.5 left-2.5 z-30 mx-auto max-w-md rounded-xl border border-[var(--border-strong)] bg-[#161221]/96 p-4 shadow-2xl backdrop-blur-md md:right-14 md:bottom-4 md:left-auto md:w-96">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                {selectedThumb && (
                  <img
                    src={selectedThumb}
                    alt={selectedEntity.name_pt_br}
                    className="h-11 w-11 shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] object-cover"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedCat && (
                      <Badge variant="outline" className="text-[10px]">
                        {selectedCat.name_pt_br}
                      </Badge>
                    )}
                    {selectedCat?.counts_for_100 && (
                      <Badge className="bg-[var(--accent-coral)]/20 text-[10px] text-[var(--accent-coral)]">
                        100%
                      </Badge>
                    )}
                    {selectedEntity.is_missable && (
                      <Badge className="bg-[#F59E0B]/20 text-[10px] text-[#F59E0B]">
                        <AlertTriangle className="mr-1 h-3 w-3" />
                        Perdível
                      </Badge>
                    )}
                  </div>
                  <h2 className="mt-1 truncate font-display text-xl font-bold tracking-wide text-[var(--text-primary)]">
                    {selectedEntity.name_pt_br}
                  </h2>
                  {selectedEntity.name_en &&
                    selectedEntity.name_en !== selectedEntity.name_pt_br && (
                      <div className="truncate text-xs text-[var(--text-muted)]">
                        {selectedEntity.name_en}
                      </div>
                    )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedEntity(null);
                  setSelectedPin(null);
                }}
                aria-label="Fechar detalhes do pino"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Region / Safe Code / Unlock Hint */}
            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
              {selectedDistrict && (
                <span className="inline-flex items-center gap-1 rounded bg-white/5 px-2 py-0.5 text-[var(--text-secondary)]">
                  <MapPin className="h-3 w-3 text-[var(--accent-coral)]" />
                  {selectedDistrict}
                </span>
              )}
              {selectedSafeCode && (
                <span className="inline-flex items-center gap-1 rounded bg-[#F59E0B]/15 px-2 py-0.5 font-mono font-semibold text-[#F59E0B]">
                  <KeyRound className="h-3 w-3" />
                  Código: {selectedSafeCode}
                </span>
              )}
              {selectedUnlockHint && (
                <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">
                  <Sparkles className="h-3 w-3" />
                  {selectedUnlockHint}
                </span>
              )}
            </div>

            {selectedEntity.summary_pt_br && (
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {selectedEntity.summary_pt_br}
              </p>
            )}

            {selectedPin && (
              <div className="mt-2 text-[11px] tabular-nums text-[var(--text-muted)]">
                Coord.: {Math.round(selectedPin.x_meters)}m, {Math.round(selectedPin.y_meters)}m
              </div>
            )}

            <div className="mt-3.5 flex gap-2">
              <Button
                type="button"
                onClick={() => void toggleEntityProgress(selectedEntity.id)}
                className={`h-10 flex-1 gap-1.5 text-xs font-semibold ${
                  selectedDone
                    ? 'bg-[#22C55E] text-[#110E17] hover:bg-[#4ADE80]'
                    : 'bg-[var(--accent-coral)] text-[#110E17] hover:bg-[var(--accent-coral-hover)]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {selectedDone ? 'Concluído' : 'Marcar Concluído'}
              </Button>
              <Button asChild variant="outline" className="h-10 shrink-0 gap-1.5 px-3 text-xs">
                <Link href={`/item/${encodeURIComponent(selectedEntity.id)}`}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ficha
                </Link>
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Collapsible Filter Bottom Sheet */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-xs md:hidden"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
            className="max-h-[82dvh] w-full overflow-y-auto rounded-t-2xl border-t border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h2 className="font-display text-lg font-bold tracking-wider uppercase">
                Filtros do Mapa ({filteredPins.length.toLocaleString('pt-BR')})
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Fechar filtros"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {filterPanelBody}
          </div>
        </div>
      )}
    </div>
  );
}
