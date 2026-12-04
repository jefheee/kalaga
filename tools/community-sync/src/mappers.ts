import type { CategoryGroupSlug } from './schemas.js';

export interface MappedCategorySpec {
  kalagaSlug: string;
  namePtBr: string;
  nameEn: string;
  groupSlug: CategoryGroupSlug;
  uiSectionSlug: string;
  iconKey: string;
  colorHex: string;
  defaultMapVisible: boolean;
  dedupeRadiusMeters: number;
}

/**
 * Maps upstream gta6help / gtadb / open-gta6-map categories into Kalaga's canonical categories.
 * Core 35 100% categories are preserved; non-100% upstream layers map to clean encyclopedia_only categories.
 */
const UPSTREAM_TO_KALAGA: Record<string, MappedCategorySpec> = {
  // 100% Tracked Categories (already seeded in 001 + 0005)
  'cocaine-flamingos': {
    kalagaSlug: 'flamingo-statues',
    namePtBr: 'Flamingos de Leonida',
    nameEn: 'Flamingos',
    groupSlug: 'discovery',
    uiSectionSlug: 'collections-exploracao',
    iconKey: 'cat_flamingo',
    colorHex: '#EC4899',
    defaultMapVisible: true,
    dedupeRadiusMeters: 20,
  },
  underwater: {
    kalagaSlug: 'submerged-caches',
    namePtBr: 'Descobertas Subaquáticas',
    nameEn: 'Underwater Discoveries',
    groupSlug: 'discovery',
    uiSectionSlug: 'collections-exploracao',
    iconKey: 'cat_submerged',
    colorHex: '#0284C7',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  'waink-scans': {
    kalagaSlug: 'waink-signs',
    namePtBr: 'WAINK (Sinais & Arte)',
    nameEn: 'WAINK Scans',
    groupSlug: 'discovery',
    uiSectionSlug: 'collections-waink',
    iconKey: 'cat_waink',
    colorHex: '#DB2777',
    defaultMapVisible: true,
    dedupeRadiusMeters: 20,
  },
  meditations: {
    kalagaSlug: 'meditation-spots',
    namePtBr: 'Pontos de Meditação',
    nameEn: 'Meditations',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-esportes',
    iconKey: 'cat_meditation',
    colorHex: '#0D9488',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  'stunt-jumps': {
    kalagaSlug: 'stunt-jumps',
    namePtBr: 'Acrobacias e Saltos',
    nameEn: 'Stunt Jumps',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-acrobacias',
    iconKey: 'cat_stunt',
    colorHex: '#E11D48',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  'under-the-bridge': {
    kalagaSlug: 'stunt-jumps',
    namePtBr: 'Acrobacias e Saltos',
    nameEn: 'Under the Bridge',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-acrobacias',
    iconKey: 'cat_stunt',
    colorHex: '#E11D48',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  'knife-flights': {
    kalagaSlug: 'stunt-jumps',
    namePtBr: 'Acrobacias e Saltos',
    nameEn: 'Knife Flights',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-acrobacias',
    iconKey: 'cat_stunt',
    colorHex: '#E11D48',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  'base-jumps': {
    kalagaSlug: 'stunt-jumps',
    namePtBr: 'Acrobacias e Saltos',
    nameEn: 'Base Jumps',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-acrobacias',
    iconKey: 'cat_stunt',
    colorHex: '#E11D48',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  'drone-races': {
    kalagaSlug: 'drone-targets',
    namePtBr: 'Drones Abatidos',
    nameEn: 'Drones',
    groupSlug: 'discovery',
    uiSectionSlug: 'activities-drones',
    iconKey: 'cat_drone',
    colorHex: '#2563EB',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  races: {
    kalagaSlug: 'street-races',
    namePtBr: 'Corridas',
    nameEn: 'Races',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-corridas',
    iconKey: 'cat_race',
    colorHex: '#2563EB',
    defaultMapVisible: true,
    dedupeRadiusMeters: 30,
  },
  'race-challenges': {
    kalagaSlug: 'race-challenges',
    namePtBr: 'Desafios de Corrida',
    nameEn: 'Race Challenges',
    groupSlug: 'encyclopedia_only',
    uiSectionSlug: 'activities-desafios-corrida',
    iconKey: 'cat_race_challenge',
    colorHex: '#3B82F6',
    defaultMapVisible: true,
    dedupeRadiusMeters: 30,
  },
  'random-events': {
    kalagaSlug: 'random-events',
    namePtBr: 'Eventos Aleatórios de Leonida',
    nameEn: 'Random Events',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'progress-07-atividades',
    iconKey: 'cat_event',
    colorHex: '#F59E0B',
    defaultMapVisible: false,
    dedupeRadiusMeters: 35,
  },
  basketball: {
    kalagaSlug: 'basketball-courts',
    namePtBr: 'Basquete de Rua',
    nameEn: 'Basketball',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-esportes',
    iconKey: 'cat_basketball',
    colorHex: '#D97706',
    defaultMapVisible: true,
    dedupeRadiusMeters: 25,
  },
  'shooting-ranges': {
    kalagaSlug: 'shooting-ranges',
    namePtBr: 'Estandes de Tiro',
    nameEn: 'Shooting Ranges',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'activities-estandes',
    iconKey: 'cat_range',
    colorHex: '#B91C1C',
    defaultMapVisible: true,
    dedupeRadiusMeters: 30,
  },
  banks: {
    kalagaSlug: 'bank-robberies',
    namePtBr: 'Assaltos a Bancos',
    nameEn: 'Banks',
    groupSlug: 'story_tasks',
    uiSectionSlug: 'progress-10-roubos',
    iconKey: 'cat_bank',
    colorHex: '#15803D',
    defaultMapVisible: true,
    dedupeRadiusMeters: 35,
  },
  'payday-loans': {
    kalagaSlug: 'payday-loans',
    namePtBr: 'Empréstimos Payday',
    nameEn: 'Payday Loans',
    groupSlug: 'story_tasks',
    uiSectionSlug: 'progress-10-roubos',
    iconKey: 'cat_payday',
    colorHex: '#16A34A',
    defaultMapVisible: true,
    dedupeRadiusMeters: 30,
  },
  'illegal-operations': {
    kalagaSlug: 'gang-operations',
    namePtBr: 'Operações de Gangues',
    nameEn: 'Gang Operations',
    groupSlug: 'story_tasks',
    uiSectionSlug: 'progress-09-gangues',
    iconKey: 'cat_gang',
    colorHex: '#DC2626',
    defaultMapVisible: true,
    dedupeRadiusMeters: 35,
  },
  contacts: {
    kalagaSlug: 'strangers-freaks',
    namePtBr: 'Contatos e Missões Secundárias',
    nameEn: 'Contacts',
    groupSlug: 'story_tasks',
    uiSectionSlug: 'progress-08-contatos',
    iconKey: 'cat_contact',
    colorHex: '#7C3AED',
    defaultMapVisible: true,
    dedupeRadiusMeters: 30,
  },
  'pawn-shops': {
    kalagaSlug: 'fence-deals',
    namePtBr: 'Transações no Receptador',
    nameEn: 'Pawn Shops & Fences',
    groupSlug: 'exploration_activities',
    uiSectionSlug: 'progress-05-equipamento',
    iconKey: 'cat_fence',
    colorHex: '#854D0E',
    defaultMapVisible: true,
    dedupeRadiusMeters: 30,
  },
  safehouses: {
    kalagaSlug: 'safehouses-unlocked',
    namePtBr: 'Esconderijos Desbloqueados',
    nameEn: 'Safehouses',
    groupSlug: 'story_tasks',
    uiSectionSlug: 'progress-12-resumo-historia',
    iconKey: 'cat_safehouse',
    colorHex: '#1D4ED8',
    defaultMapVisible: true,
    dedupeRadiusMeters: 40,
  },
  'convenience-stores': {
    kalagaSlug: 'convenience-stores',
    namePtBr: 'Lojas de Conveniência',
    nameEn: 'Convenience Stores',
    groupSlug: 'encyclopedia_only',
    uiSectionSlug: 'progress-10-roubos',
    iconKey: 'cat_convenience',
    colorHex: '#059669',
    defaultMapVisible: true,
    dedupeRadiusMeters: 30,
  },
  'standout-vehicles': {
    kalagaSlug: 'distinct-vehicles',
    namePtBr: 'Veículos Distintos',
    nameEn: 'Standout Vehicles',
    groupSlug: 'encyclopedia_only',
    uiSectionSlug: 'vehicles-distintos',
    iconKey: 'cat_vehicle_distinct',
    colorHex: '#64748B',
    defaultMapVisible: false,
    dedupeRadiusMeters: 25,
  },
  safes: {
    kalagaSlug: 'community-safes',
    namePtBr: 'Cofres de Leonida',
    nameEn: 'Safes',
    groupSlug: 'encyclopedia_only',
    uiSectionSlug: 'progress-10-roubos',
    iconKey: 'cat_safe',
    colorHex: '#0F766E',
    defaultMapVisible: false,
    dedupeRadiusMeters: 20,
  },
  'kenton-treasures': {
    kalagaSlug: 'kenton-treasures',
    namePtBr: 'Tesouros do Kenton',
    nameEn: 'Kenton Treasures',
    groupSlug: 'encyclopedia_only',
    uiSectionSlug: 'collections-kenton',
    iconKey: 'cat_kenton',
    colorHex: '#CA8A04',
    defaultMapVisible: true,
    dedupeRadiusMeters: 20,
  },
  'gun-stores': {
    kalagaSlug: 'ammu-nations',
    namePtBr: 'Ammu-Nations & Lojas de Armas',
    nameEn: 'Gun Stores',
    groupSlug: 'encyclopedia_only',
    uiSectionSlug: 'map-filter-ammu-nations',
    iconKey: 'cat_weapon',
    colorHex: '#B91C1C',
    defaultMapVisible: true,
    dedupeRadiusMeters: 35,
  },
};

export function mapUpstreamCategory(
  rawSlug: string,
  rawName: string,
  rawGroup: string,
): MappedCategorySpec {
  const normSlug = rawSlug.trim().toLowerCase();
  const mapped = UPSTREAM_TO_KALAGA[normSlug];
  if (mapped) {
    return mapped;
  }

  // Collector cards sets (all 18 cards-* sets belong to collector-card-sets)
  if (normSlug.startsWith('cards-') || normSlug.includes('card')) {
    return {
      kalagaSlug: 'collector-card-sets',
      namePtBr: 'Sets de Cartas Colecionáveis (480 Cartas)',
      nameEn: 'Collectible Cards',
      groupSlug: 'discovery',
      uiSectionSlug: 'collections-cartas',
      iconKey: 'cat_cards',
      colorHex: '#CA8A04',
      defaultMapVisible: false,
      dedupeRadiusMeters: 15,
    };
  }

  const groupLower = rawGroup.toLowerCase();
  const isLandmark =
    normSlug.startsWith('landmark') || groupLower.includes('landmark');
  const isVehicle =
    groupLower.includes('car') ||
    normSlug.includes('gas') ||
    normSlug.includes('pay-n-spray') ||
    normSlug.includes('mod-shop') ||
    normSlug.includes('garage');
  const isFood = groupLower.includes('food');
  const isStyle =
    groupLower.includes('cloth') ||
    normSlug === 'barbers' ||
    normSlug === 'tattoos';

  const uiSectionSlug = isFood
    ? 'map-filter-comidas-bebidas'
    : isStyle
      ? 'map-filter-estilo'
      : isVehicle
        ? 'map-filter-veiculos'
        : isLandmark
          ? 'map-filter-exploracao'
          : 'map-filter-exploracao';

  const colorHex = isFood
    ? '#EA580C'
    : isStyle
      ? '#EC4899'
      : isVehicle
        ? '#3B82F6'
        : isLandmark
          ? '#64748B'
          : '#0D9488';

  const safeSlug = `ext-${normSlug.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')}`;
  return {
    kalagaSlug: safeSlug,
    namePtBr: rawName || rawSlug,
    nameEn: rawName || rawSlug,
    groupSlug: 'encyclopedia_only',
    uiSectionSlug,
    iconKey: isFood
      ? 'cat_food'
      : isStyle
        ? 'cat_style'
        : isVehicle
          ? 'cat_vehicle'
          : isLandmark
            ? 'cat_landmark'
            : 'cat_pin',
    colorHex,
    defaultMapVisible: !isLandmark && normSlug !== 'bus-stops' && normSlug !== 'atms',
    dedupeRadiusMeters: isLandmark ? 40 : 22,
  };
}
