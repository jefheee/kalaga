'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Search,
} from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { PROGRESS_CARDS_12 } from '@/lib/data/static-game-knowledge';
import type { OfflineEntityRecord } from '@/lib/dexie/db';
import { EntityDetailSheet } from '@/components/catalog/EntityDetailView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const PAGE_SIZE = 40;

const VEHICLE_AIRCRAFT_RE =
  /\b(jet|heli|helicopter|plane|chopper|maverick|buzzard|hydra|lazer|cargobob|besra|shamal|luxor|dodo|seabreeze|blimp|mallard|velum|frogger|swift|valkyrie|caça|helicóptero|avião)\b/i;
const VEHICLE_WATER_RE =
  /\b(boat|yacht|jet ?ski|seashark|dinghy|speeder|marquis|squalo|tropic|suntrap|longfin|sub|kraken|tug|barco|lancha|iate|navio)\b/i;
const VEHICLE_MOTO_RE =
  /\b(bike|moto|motorcycle|manchez|sanchez|bati|pcj|faggio|hakuchou|akuma|blazer|quad|bmx|cruiser|scorcher|trike|atv|chopper|vespa|bicicleta|quadriciclo)\b/i;
const VEHICLE_SERVICE_RE =
  /\b(police|sheriff|ambulance|fire|taxi|bus|truck|van|boxville|mule|benson|phantom|hauler|tow|trash|utility|tractor|forklift|dozer|ambulance|polícia|caminhão|ônibus|ambulância)\b/i;

const WEAPON_MELEE_RE =
  /\b(knife|bat|machete|crowbar|hammer|wrench|axe|hatchet|spade|shovel|golf|pool|knuckle|bottle|blade|sword|melee|faca|taco|machado|martelo|pá|pé de cabra)\b/i;
const WEAPON_EXPLOSIVE_RE =
  /\b(grenade|molotov|c4|mine|rpg|launcher|rocket|pipe|sticky|flare|minigun|railgun|granada|lançador|explosiv|bomba)\b/i;

const ANIMAL_MAMMAL_RE = /\b(deer|boar|bear|panther|cougar|raccoon|fox|rabbit|hog|pig|cow|horse|squirrel|otter|skunk|cervo|javali|urso|pantera|guaxinim)\b/i;
const ANIMAL_PET_RE = /\b(dog|cat|pug|husky|retriever|shepherd|poodle|rottweiler|cão|cachorro|gato)\b/i;
const ANIMAL_REPTILE_RE = /\b(gator|alligator|croc|snake|python|iguana|lizard|turtle|frog|toad|jacaré|cobra|iguana|tartaruga|sapo)\b/i;
const ANIMAL_BIRD_RE = /\b(bird|eagle|hawk|owl|pelican|heron|flamingo|crow|seagull|gull|duck|parrot|macaw|vulture|águia|coruja|pelicano|gaivota|pássaro|ave)\b/i;
const ANIMAL_AQUATIC_RE = /\b(shark|dolphin|whale|manatee|ray|stingray|crab|lobster|fish|bass|tarpon|snook|marlin|tuna|tubarão|golfinho|peixe|peixe-boi)\b/i;

function filterBySubTab(
  cardSlug: string,
  subSlug: string,
  items: OfflineEntityRecord[],
): OfflineEntityRecord[] {
  const txt = (e: OfflineEntityRecord) =>
    `${e.name_en} ${e.name_pt_br} ${e.summary_pt_br} ${String(e.attributes?.vehicle_class ?? '')}`;

  if (cardSlug === 'veiculos') {
    if (subSlug === 'distintos') {
      return items.filter((e) => e.category_slug === 'distinct-vehicles');
    }
    if (subSlug === 'aeronaves') return items.filter((e) => VEHICLE_AIRCRAFT_RE.test(txt(e)));
    if (subSlug === 'aquaticos') return items.filter((e) => VEHICLE_WATER_RE.test(txt(e)));
    if (subSlug === 'motos-outros') return items.filter((e) => VEHICLE_MOTO_RE.test(txt(e)));
    if (subSlug === 'servico') return items.filter((e) => VEHICLE_SERVICE_RE.test(txt(e)));
    if (subSlug === 'carros') {
      return items.filter(
        (e) =>
          !VEHICLE_AIRCRAFT_RE.test(txt(e)) &&
          !VEHICLE_WATER_RE.test(txt(e)) &&
          !VEHICLE_MOTO_RE.test(txt(e)) &&
          !VEHICLE_SERVICE_RE.test(txt(e)),
      );
    }
  }

  if (cardSlug === 'armas') {
    if (subSlug === 'variantes') {
      return items.filter(
        (e) =>
          e.category_slug === 'weapon-notable-variants' ||
          /\b(legendary|custom|variant|assassin|early game|special|gold|unique)\b/i.test(txt(e)),
      );
    }
    if (subSlug === 'corpo-a-corpo') return items.filter((e) => WEAPON_MELEE_RE.test(txt(e)));
    if (subSlug === 'explosivos') return items.filter((e) => WEAPON_EXPLOSIVE_RE.test(txt(e)));
    if (subSlug === 'armas') {
      return items.filter(
        (e) => !WEAPON_MELEE_RE.test(txt(e)) && !WEAPON_EXPLOSIVE_RE.test(txt(e)),
      );
    }
  }

  if (cardSlug === 'animais') {
    if (subSlug === 'caca') return items.filter((e) => e.category_slug === 'ext-hunting' || /hunt|caça/i.test(txt(e)));
    if (subSlug === 'pesca') return items.filter((e) => e.category_slug === 'fish-species' || e.category_slug === 'ext-fishing' || /fish|pesca/i.test(txt(e)));
    if (subSlug === 'mamiferos') {
      const m = items.filter((e) => ANIMAL_MAMMAL_RE.test(txt(e)));
      return m.length > 0 ? m : items.filter((e) => e.category_slug === 'ext-hunting');
    }
    if (subSlug === 'caes-gatos') return items.filter((e) => ANIMAL_PET_RE.test(txt(e)));
    if (subSlug === 'repteis-anfibios') return items.filter((e) => ANIMAL_REPTILE_RE.test(txt(e)));
    if (subSlug === 'aves') return items.filter((e) => ANIMAL_BIRD_RE.test(txt(e)));
    if (subSlug === 'aquaticos') {
      const m = items.filter((e) => ANIMAL_AQUATIC_RE.test(txt(e)));
      return m.length > 0 ? m : items.filter((e) => e.category_slug === 'ext-fishing');
    }
    return items;
  }

  if (cardSlug === 'colecoes') {
    if (subSlug === 'kenton') {
      return items.filter((e) =>
        ['kenton-treasures', 'ext-treasure', 'ext-doubloons'].includes(e.category_slug),
      );
    }
    if (subSlug === 'cartas') return items.filter((e) => e.category_slug === 'collector-card-sets');
    if (subSlug === 'waink') {
      return items.filter((e) => ['waink-signs', 'waink-pois', 'ext-waink'].includes(e.category_slug));
    }
    if (subSlug === 'exploracao') {
      return items.filter((e) =>
        [
          'flamingo-statues',
          'submerged-caches',
          'underwater-wrecks',
          'ext-meteorites',
          'ext-meteorite',
          'ext-magazine',
          'ext-ahol-street-art',
          'ext-streetart',
          'ext-easter-eggs',
          'drone-targets',
        ].includes(e.category_slug),
      );
    }
  }

  if (cardSlug === 'atividades') {
    if (subSlug === 'esportes') {
      return items.filter((e) =>
        ['basketball-courts', 'ext-hoop', 'meditation-spots', 'fighting-styles'].includes(
          e.category_slug,
        ),
      );
    }
    if (subSlug === 'corridas') {
      return items.filter((e) => ['street-races', 'notable-races', 'ext-race'].includes(e.category_slug));
    }
    if (subSlug === 'desafios-corrida') return items.filter((e) => e.category_slug === 'race-challenges');
    if (subSlug === 'estandes') {
      return items.filter((e) =>
        ['shooting-ranges', 'shooting-ranges-unlocked', 'shooting-range-medals'].includes(
          e.category_slug,
        ),
      );
    }
    if (subSlug === 'jogos') {
      return items.filter((e) =>
        ['ext-arcade', 'ext-pool', 'ext-bars-clubs', 'nightlife-venues', 'random-events', 'ext-event'].includes(
          e.category_slug,
        ),
      );
    }
    if (subSlug === 'acrobacias') {
      return items.filter((e) =>
        ['stunt-jumps', 'acrobatic-stunt-jumps', 'ext-stunt', 'ext-bridge', 'ext-knife'].includes(
          e.category_slug,
        ),
      );
    }
    if (subSlug === 'drones') {
      return items.filter((e) => ['drone-targets', 'ext-drone'].includes(e.category_slug));
    }
  }

  if (cardSlug === 'resumo-historia') {
    const chMatch = /^cap-(\d)$/.exec(subSlug);
    if (chMatch) {
      const ch = Number(chMatch[1]);
      return items.filter((e) => e.min_chapter === ch);
    }
  }

  return items;
}

export default function ProgressoCardDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const card = PROGRESS_CARDS_12.find((c) => c.slug === slug);

  const {
    categories,
    entities,
    pins,
    progressMap,
    protagonists,
    spoilerChapterCap,
    toggleEntityProgress,
  } = useKalaga();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState(card?.subTabs[0]?.slug ?? 'todos');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedEntity, setSelectedEntity] = useState<OfflineEntityRecord | null>(null);

  const categoryBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c])),
    [categories],
  );
  const pinEntityIds = useMemo(
    () => new Set(pins.map((p) => p.entity_id)),
    [pins],
  );
  const categories100 = useMemo(
    () => categories.filter((c) => c.counts_for_100),
    [categories],
  );

  const completedByCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entities) {
      if (progressMap.get(e.id)?.status === 'completed') {
        m.set(e.category_slug, (m.get(e.category_slug) ?? 0) + 1);
      }
    }
    return m;
  }, [entities, progressMap]);

  const cardEntities = useMemo(() => {
    if (!card) return [];
    const allowedCats = new Set(card.categorySlugs);
    const q = search.trim().toLowerCase();
    return entities.filter((e) => {
      if (!allowedCats.has(e.category_slug)) return false;
      if (e.min_chapter > spoilerChapterCap) return false;
      if (q.length >= 2) {
        const district = String(e.attributes?.district_name ?? '').toLowerCase();
        return (
          e.name_pt_br.toLowerCase().includes(q) ||
          e.name_en.toLowerCase().includes(q) ||
          district.includes(q)
        );
      }
      return true;
    });
  }, [card, entities, search, spoilerChapterCap]);

  const subTabItems = useMemo(() => {
    if (!card) return [];
    return filterBySubTab(card.slug, activeTab, cardEntities);
  }, [card, activeTab, cardEntities]);

  if (!card) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-sm text-[var(--text-secondary)]">Cartão não encontrado.</p>
        <Link href="/progresso" className="mt-4 inline-block text-sm text-[var(--accent-coral)]">
          Voltar para Progresso
        </Link>
      </div>
    );
  }

  const pagedItems = subTabItems.slice(0, visibleLimit);
  const totalCompletedGlobal = [...progressMap.values()].filter((m) => m.status === 'completed').length;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 px-3 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <Link
            href="/progresso"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-coral)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Progresso ({card.index}/12)
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-wider uppercase">
            {card.index}. {card.namePtBr}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {spoilerChapterCap >= 5 ? card.descriptionPtBr : card.descriptionSafePtBr}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-muted)]" />
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            placeholder={`Filtrar em ${card.namePtBr}...`}
            className="pl-9"
          />
        </div>
      </div>

      {/* Sub-Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v);
          setVisibleLimit(PAGE_SIZE);
        }}
        className="space-y-4"
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-[var(--bg-surface)] p-1">
          {card.subTabs.map((st) => {
            const tabCount =
              card.slug === 'estatisticas'
                ? null
                : filterBySubTab(card.slug, st.slug, cardEntities).length;
            return (
              <TabsTrigger
                key={st.slug}
                value={st.slug}
                className="text-xs data-[state=active]:bg-[var(--accent-coral)] data-[state=active]:text-[#110E17]"
              >
                {st.labelPtBr}
                {tabCount !== null && (
                  <span className="ml-1.5 tabular-nums opacity-75">({tabCount})</span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {/* Special Views for Card 1: Estatísticas */}
        {card.slug === 'estatisticas' ? (
          <>
            <TabsContent value="geral" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Itens Concluídos</div>
                <div className="mt-1 font-display text-3xl font-bold tabular-nums text-[#22C55E]">
                  {totalCompletedGlobal.toLocaleString('pt-BR')}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Catálogo Ativo (Cap. {spoilerChapterCap})</div>
                <div className="mt-1 font-display text-3xl font-bold tabular-nums">
                  {entities.filter((e) => e.min_chapter <= spoilerChapterCap).length.toLocaleString('pt-BR')}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Requisitos 100%</div>
                <div className="mt-1 font-display text-3xl font-bold tabular-nums">
                  {categories100.length}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Pinos no Mapa</div>
                <div className="mt-1 font-display text-3xl font-bold tabular-nums">
                  {pins.length.toLocaleString('pt-BR')}
                </div>
              </div>
            </TabsContent>

            {(['jason', 'lucia'] as const).map((pSlug) => {
              const st = protagonists[pSlug];
              return (
                <TabsContent key={pSlug} value={pSlug}>
                  <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {[
                      ['Perfil Criminal', st?.criminal_profile ?? 'Não sincronizado'],
                      ['Dinheiro Vivo', `$${Number(st?.cash_on_hand_usd ?? 0).toLocaleString('pt-BR')}`],
                      ['Força', `Nível ${st?.strength_level ?? 1}`],
                      ['Cárdio', `Nível ${st?.cardio_level ?? 1}`],
                      ['Foco', `Nível ${st?.focus_level ?? 1}`],
                      ['Veículo Favorito', st?.favorite_vehicle || '—'],
                      ['Arma Favorita', st?.favorite_weapon || '—'],
                    ].map(([label, val]) => (
                      <div key={label} className="flex items-center justify-between px-4 py-3 text-sm">
                        <span className="font-display tracking-wider uppercase text-[var(--text-secondary)]">
                          {label}
                        </span>
                        <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                          {val}
                        </span>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              );
            })}

            <TabsContent value="100-por-cento" className="space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {categories100.map((cat) => {
                  const done = completedByCat.get(cat.slug) ?? 0;
                  const req = cat.required_for_100 ?? cat.total_in_game;
                  const slack = Math.max(0, cat.total_in_game - req);
                  const pct = req > 0 ? Math.min(100, Math.round((done / req) * 100)) : 0;
                  return (
                    <div
                      key={cat.slug}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {cat.name_pt_br}
                        </span>
                        {cat.is_all_or_nothing ? (
                          <Badge className="shrink-0 bg-[#F59E0B]/20 text-[10px] text-[#F59E0B]">
                            Exige 100%
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="shrink-0 text-[10px]">
                            Folga +{slack}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs tabular-nums text-[var(--text-secondary)]">
                        <span>
                          {done} / {req} (no jogo: {cat.total_in_game})
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <Progress value={pct} className="mt-1.5 h-1.5" />
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          </>
        ) : (
          card.subTabs.map((st) => (
            <TabsContent key={st.slug} value={st.slug} className="space-y-3">
              {subTabItems.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
                  Nenhum item nesta sub-aba para o capítulo atual ({spoilerChapterCap}) ou termo buscado.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="tabular-nums">
                      Exibindo {pagedItems.length} de {subTabItems.length.toLocaleString('pt-BR')} itens
                    </span>
                    <span>Toque em um item para abrir a ficha completa</span>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {pagedItems.map((ent) => {
                      const done = progressMap.get(ent.id)?.status === 'completed';
                      const district =
                        typeof ent.attributes?.district_name === 'string'
                          ? ent.attributes.district_name
                          : null;
                      const setName =
                        typeof ent.attributes?.set_name === 'string'
                          ? ent.attributes.set_name
                          : null;
                      const hasPin = pinEntityIds.has(ent.id);

                      return (
                        <div
                          key={ent.id}
                          className="flex items-center justify-between gap-2.5 px-3.5 py-3 transition-colors hover:bg-[var(--bg-elevated)]/60 sm:px-4"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedEntity(ent)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                {ent.name_pt_br}
                              </span>
                              {ent.is_missable && (
                                <Badge className="bg-[#F59E0B]/15 text-[10px] text-[#F59E0B]">
                                  <AlertTriangle className="mr-1 h-3 w-3" />
                                  Perdível
                                </Badge>
                              )}
                              {setName && (
                                <Badge variant="outline" className="text-[10px]">
                                  {setName}
                                </Badge>
                              )}
                            </div>

                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                              {ent.name_en && ent.name_en !== ent.name_pt_br && (
                                <span className="truncate">{ent.name_en}</span>
                              )}
                              {district && (
                                <span className="truncate text-[var(--text-secondary)]">
                                  · {district}
                                </span>
                              )}
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {hasPin && (
                              <Link
                                href={`/mapa?pin=${encodeURIComponent(ent.id)}`}
                                aria-label={`Ver ${ent.name_pt_br} no mapa`}
                                className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
                              >
                                <MapPin className="h-4 w-4" />
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => void toggleEntityProgress(ent.id)}
                              className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                                done
                                  ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                                  : 'border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-coral)]'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">{done ? 'Feito' : 'Marcar'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedEntity(ent)}
                              aria-label="Abrir ficha completa"
                              className="hidden h-9 w-7 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] sm:flex"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {subTabItems.length > visibleLimit && (
                    <div className="flex justify-center pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                        className="h-10 px-6 text-xs"
                      >
                        Carregar mais ({subTabItems.length - visibleLimit} restantes)
                      </Button>
                    </div>
                  )}
                </>
              )}
            </TabsContent>
          ))
        )}
      </Tabs>

      {/* Rich Entity Detail Sheet */}
      <EntityDetailSheet
        entity={selectedEntity}
        category={selectedEntity ? categoryBySlug.get(selectedEntity.category_slug) : null}
        hasPin={selectedEntity ? pinEntityIds.has(selectedEntity.id) : false}
        onClose={() => setSelectedEntity(null)}
      />
    </div>
  );
}
