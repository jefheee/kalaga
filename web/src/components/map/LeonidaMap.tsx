'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Filter,
  Search,
  X,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import {
  LEONIDA_GRID,
  mapLibreLngLatToWorld,
  worldToMapLibreLngLat,
} from '@/lib/coords';
import type { OfflineEntityRecord, OfflinePinRecord } from '@/lib/dexie/db';
import { MAP_FILTER_GROUPS } from '@/lib/data/static-game-knowledge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

interface LeonidaMapProps {
  initialEntityId?: string | null;
}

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
    categorySlug.includes('convenience')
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
  if (categorySlug.includes('ammu') || categorySlug.includes('gun') || categorySlug.includes('weapon') || categorySlug.includes('shooting')) {
    return 'ammu-nations';
  }
  if (
    categorySlug.includes('casual') ||
    categorySlug.includes('sportswear') ||
    categorySlug.includes('formal') ||
    categorySlug.includes('footwear') ||
    categorySlug.includes('barber') ||
    categorySlug.includes('tattoo') ||
    categorySlug.includes('thrift')
  ) {
    return 'estilo';
  }
  if (
    categorySlug.includes('food') ||
    categorySlug.includes('cafe') ||
    categorySlug.includes('bar')
  ) {
    return 'comidas-bebidas';
  }
  if (categorySlug.includes('safehouse') || categorySlug.includes('property')) {
    return 'pessoal';
  }
  return 'exploracao';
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

  const [mapMode, setMapMode] = useState<'full' | 'progress'>('full');
  const [only100, setOnly100] = useState(false);
  const [protagonistFilter, setProtagonistFilter] = useState<
    'all' | 'jason' | 'lucia'
  >('all');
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

  // Open deep-linked entity if ?entity= is passed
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
      });
    }
  }, [initialEntityId, entities.length, entityById, pins]);

  const filteredPins = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const out: OfflinePinRecord[] = [];

    for (const pin of pins) {
      if (pin.min_chapter > spoilerChapterCap) continue;
      if (only100 && !pin.counts_for_100) continue;
      if (
        protagonistFilter !== 'all' &&
        pin.protagonist_req !== protagonistFilter &&
        pin.protagonist_req !== 'both'
      ) {
        continue;
      }

      const grp = classifyFilterGroup(pin.category_slug);
      if (!activeGroups.has(grp)) continue;

      if (mapMode === 'progress' && progressMap.get(pin.entity_id)?.status === 'completed') {
        continue;
      }

      if (q.length >= 2) {
        const ent = entityById.get(pin.entity_id);
        const safeCode = String(ent?.attributes?.safe_code ?? '').toLowerCase();
        const hit =
          pin.name_pt_br.toLowerCase().includes(q) ||
          pin.name_en.toLowerCase().includes(q) ||
          pin.category_slug.toLowerCase().includes(q) ||
          safeCode.includes(q);
        if (!hit) continue;
      }

      out.push(pin);
    }
    return out;
  }, [
    pins,
    spoilerChapterCap,
    only100,
    protagonistFilter,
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
          color: progressMap.get(p.entity_id)?.status === 'completed' ? '#22C55E' : p.color_hex,
          done: progressMap.get(p.entity_id)?.status === 'completed' ? 1 : 0,
          counts_for_100: p.counts_for_100 ? 1 : 0,
        },
      })),
    }),
    [filteredPins, progressMap],
  );

  // Initialize MapLibre GL JS once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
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
        // Prefer local staged tiles when available; production can serve from Supabase Storage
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
        sources: {
          'leonida-raster': {
            type: 'raster',
            tiles: [`${window.location.origin}/kalaga-tile/{z}/{x}/{y}`],
            tileSize: LEONIDA_GRID.TILE_SIZE_PX,
            minzoom: 2,
            maxzoom: 7,
          },
          'leonida-pins': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
            cluster: true,
            clusterMaxZoom: 5,
            clusterRadius: 42,
          },
        },
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: { 'background-color': '#102030' },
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
              'circle-color': '#16151B',
              'circle-radius': ['step', ['get', 'point_count'], 15, 50, 19, 250, 24],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#F45B69',
            },
          },
          {
            id: 'cluster-count',
            type: 'symbol',
            source: 'leonida-pins',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-size': 12,
              'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            },
            paint: {
              'text-color': '#F4F3F7',
            },
          },
          {
            id: 'unclustered-pin',
            type: 'circle',
            source: 'leonida-pins',
            filter: ['!', ['has', 'point_count']],
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 4.5, 6, 7.5],
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#F4F3F7',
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
      map.easeTo({ center: coords, zoom: expansionZoom });
    });

    map.on('click', 'unclustered-pin', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const entId = String(feat.properties?.entity_id ?? '');
      const pinId = String(feat.properties?.pin_id ?? '');
      const ent = entityById.get(entId) ?? null;
      const pin = pins.find((p) => p.pin_id === pinId) ?? null;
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
  }, [entityById, pins]);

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

  const filterPanelBody = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-2">
        <button
          type="button"
          onClick={() => setMapMode('full')}
          className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded text-xs font-semibold uppercase tracking-wide transition-colors ${
            mapMode === 'full'
              ? 'bg-[#F45B69] text-[#0E0D11]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          Mapa Completo
        </button>
        <button
          type="button"
          onClick={() => setMapMode('progress')}
          className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded text-xs font-semibold uppercase tracking-wide transition-colors ${
            mapMode === 'progress'
              ? 'bg-[#F45B69] text-[#0E0D11]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <EyeOff className="h-3.5 w-3.5" />
          Meu Progresso
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
        <Input
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Filtrar local, código de cofre..."
          className="pl-9"
        />
      </div>

      <div className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5">
        <span className="text-xs font-medium text-[var(--text-primary)]">
          Somente requisitos 100%
        </span>
        <Switch checked={only100} onCheckedChange={setOnly100} />
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-md bg-[var(--bg-elevated)] p-1">
        {(
          [
            ['all', 'Todos'],
            ['jason', 'Só Jason'],
            ['lucia', 'Só Lucia'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setProtagonistFilter(val)}
            className={`h-8 rounded text-[11px] font-semibold uppercase transition-colors ${
              protagonistFilter === val
                ? 'bg-[var(--bg-surface)] text-[#F45B69]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <span>Camadas do Jogo</span>
          <button
            type="button"
            onClick={() =>
              setActiveGroups(
                activeGroups.size === MAP_FILTER_GROUPS.length
                  ? new Set()
                  : new Set(MAP_FILTER_GROUPS.map((g) => g.slug)),
              )
            }
            className="text-[#F45B69] hover:underline"
          >
            {activeGroups.size === MAP_FILTER_GROUPS.length ? 'Limpar' : 'Todas'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          {MAP_FILTER_GROUPS.map((g) => {
            const on = activeGroups.has(g.slug);
            return (
              <button
                key={g.slug}
                type="button"
                onClick={() => toggleGroup(g.slug)}
                className={`flex h-9 items-center justify-between rounded border px-3 text-xs font-medium transition-colors ${
                  on
                    ? 'border-[#F45B69]/50 bg-[#F45B69]/10 text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
              >
                <span>{g.labelPtBr}</span>
                <span>{on ? 'Ativo' : 'Oculto'}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-[var(--border-hairline)] pt-2 text-xs tabular-nums text-[var(--text-secondary)]">
        Exibindo {filteredPins.length.toLocaleString('pt-BR')} de{' '}
        {pins.length.toLocaleString('pt-BR')} pinos
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-3.5rem-3.5rem)] w-full overflow-hidden md:h-[calc(100dvh-3.5rem)]">
      {/* Desktop Vertical Filter Rail */}
      <aside className="hidden w-80 shrink-0 overflow-y-auto border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 md:block">
        {filterPanelBody}
      </aside>

      {/* MapLibre GL Canvas */}
      <div className="relative flex-1">
        <div
          ref={containerRef}
          aria-label="Mapa Interativo de Leonida"
          className="h-full w-full"
        />

        {/* Mobile Floating Controls */}
        <div className="pointer-events-none absolute top-3 right-3 left-3 flex items-center justify-between gap-2 md:hidden">
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-1 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setMapMode('full')}
              className={`h-8 rounded px-2.5 text-[11px] font-semibold uppercase ${
                mapMode === 'full' ? 'bg-[#F45B69] text-[#0E0D11]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Mapa Completo
            </button>
            <button
              type="button"
              onClick={() => setMapMode('progress')}
              className={`h-8 rounded px-2.5 text-[11px] font-semibold uppercase ${
                mapMode === 'progress' ? 'bg-[#F45B69] text-[#0E0D11]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Meu Progresso
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-3 text-xs font-semibold text-[var(--text-primary)] backdrop-blur-sm"
          >
            <Filter className="h-4 w-4 text-[#F45B69]" />
            Filtros
          </button>
        </div>

        {/* Live Leonida Metric Coordinates */}
        {cursorMeters && (
          <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-2.5 py-1 text-[11px] tabular-nums text-[var(--text-secondary)] md:block">
            X {cursorMeters.x}m · Y {cursorMeters.y}m
          </div>
        )}

        {/* Selected Pin Detail Drawer */}
        {selectedEntity && (
          <section
            aria-label="Detalhes do Local"
            className="absolute right-3 bottom-3 left-3 z-20 max-h-[56dvh] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-xl md:right-4 md:left-auto md:w-96"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-wide">
                  {selectedEntity.name_pt_br}
                </h2>
                {selectedEntity.name_en !== selectedEntity.name_pt_br && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {selectedEntity.name_en}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Fechar detalhes"
                onClick={() => {
                  setSelectedEntity(null);
                  setSelectedPin(null);
                }}
                className="flex h-8 w-8 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline">
                {selectedCat?.name_pt_br ?? selectedEntity.category_slug}
              </Badge>
              <Badge variant="outline">Cap. {selectedEntity.min_chapter}+</Badge>
              {selectedCat?.counts_for_100 && (
                <Badge className="bg-[#F45B69]/20 text-[#F45B69]">
                  Conta para 100%
                </Badge>
              )}
              {selectedEntity.is_missable && (
                <Badge className="bg-[#F59E0B]/20 text-[#F59E0B]">
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  Perdível
                </Badge>
              )}
            </div>

            {selectedEntity.summary_pt_br && (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                {selectedEntity.summary_pt_br}
              </p>
            )}

            {typeof selectedEntity.attributes?.real_place === 'string' &&
              selectedEntity.attributes.real_place && (
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Referência real: {selectedEntity.attributes.real_place}
                </p>
              )}

            {selectedPin && (
              <p className="mt-2 text-xs tabular-nums text-[var(--text-muted)]">
                Coordenadas: X {Math.round(selectedPin.x_meters)}m · Y{' '}
                {Math.round(selectedPin.y_meters)}m
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                onClick={() => void toggleEntityProgress(selectedEntity.id)}
                className={`h-11 flex-1 font-semibold ${
                  selectedDone
                    ? 'bg-[#22C55E] text-[#0E0D11] hover:bg-[#4ADE80]'
                    : 'bg-[#F45B69] text-[#0E0D11] hover:bg-[#FF6E7B]'
                }`}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                {selectedDone ? 'Concluído (Desmarcar)' : 'Marcar como Concluído'}
              </Button>
            </div>
          </section>
        )}

        {/* Mobile Bottom Sheet Filters */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/60 md:hidden">
            <div className="max-h-[78dvh] overflow-y-auto rounded-t-2xl border-t border-[var(--border-strong)] bg-[var(--bg-surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold uppercase">
                  Filtros do Mapa
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Fechar filtros"
                  className="flex h-9 w-9 items-center justify-center rounded border border-[var(--border-hairline)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterPanelBody}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
