export interface DumpTarget {
  relativePath: string;
  role: 'toc_key_exe' | 'metadata_rpf' | 'placements_rpf' | 'ui_ttpf' | 'catalog_ttpf';
  notes: string;
}

export const DUMP_TARGETS: readonly DumpTarget[] = [
  // Executáveis portadores de chaves TOC
  {
    relativePath: 'game_scarlett_master.exe',
    role: 'toc_key_exe',
    notes: 'Executável principal Xbox Scarlett v1.0.2.1 para derivação de chaves TOC.',
  },
  {
    relativePath: 'early_xmas/game_scarlett_master.exe',
    role: 'toc_key_exe',
    notes: 'Build alternativa para validação cruzada de chaves TOC.',
  },

  // RPFs leves de metadados, scripts e placements (streaming)
  {
    relativePath: 'data.rpf',
    role: 'metadata_rpf',
    notes: 'Definições PSO/RBF globais, estatísticas, veículos, armas e fauna.',
  },
  {
    relativePath: 'common.rpf',
    role: 'metadata_rpf',
    notes: 'Configurações compartilhadas, textos GXT2 e tabelas globais.',
  },
  {
    relativePath: 'script.rpf',
    role: 'metadata_rpf',
    notes: 'Scripts compilados para cruzar flags de missões, capítulos e 100%.',
  },
  {
    relativePath: 'levels.rpf',
    role: 'placements_rpf',
    notes: 'Extração seletiva SOMENTE de placements ODRPz / coordenadas (sem geometria pesada).',
  },
  {
    relativePath: 'packs.rpf',
    role: 'metadata_rpf',
    notes: 'Manifestos de packs e DLCs base.',
  },
  {
    relativePath: 'pack/story000/story000.rpf',
    role: 'metadata_rpf',
    notes: 'Metadados e placements exclusivos da campanha principal.',
  },
  {
    relativePath: 'pack/story000/story000_script.rpf',
    role: 'metadata_rpf',
    notes: 'Scripts de missões, encontros e pré-requisitos de capítulos.',
  },
  {
    relativePath: 'pack/core_restofworld/core_restofworld.rpf',
    role: 'metadata_rpf',
    notes: 'Metadados complementares de mundo aberto.',
  },

  // Pools de UI e catálogos em data/ttdb/
  {
    relativePath: 'data/ttdb/ui/ttdb_ui.ttpf',
    role: 'ui_ttpf',
    notes: 'Sprites, ícones do radar/mapa e elementos de UI.',
  },
  {
    relativePath: 'data/ttdb/ui/platform.ttpf',
    role: 'ui_ttpf',
    notes: 'Ícones específicos de plataforma (PS5/Xbox).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_0_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (0/7).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_1_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (1/7).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_2_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (2/7).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_3_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (3/7).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_4_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (4/7).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_5_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (5/7).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_6_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (6/7).',
  },
  {
    relativePath: 'data/ttdb/maps/ttdb_maps_7_7.ttpf',
    role: 'ui_ttpf',
    notes: 'Tiles e texturas base do mapa de Leonida (7/7).',
  },
  {
    relativePath: 'data/ttdb/vehicles/ttdb_vehicles.ttpf',
    role: 'catalog_ttpf',
    notes: 'Miniaturas e texturas de catálogo dos 277 veículos.',
  },
  {
    relativePath: 'data/ttdb/weapons/ttdb_weapons.ttpf',
    role: 'catalog_ttpf',
    notes: 'Miniaturas e texturas das armas padrão e variantes.',
  },
  {
    relativePath: 'pack/core_restofworld/data/ttdb/ui/ttdb_ui.ttpf',
    role: 'ui_ttpf',
    notes: 'UI pack complementar (core_restofworld).',
  },
  {
    relativePath: 'pack/core_restofworld001/data/ttdb/ui/ttdb_ui.ttpf',
    role: 'ui_ttpf',
    notes: 'UI pack complementar (core_restofworld001).',
  },
];

/**
 * Arquivos explicitamente ignorados (áudio, vídeo, animação, shaders, navmesh, terreno/props pesados).
 */
export const BYPASSED_PREFIXES_OR_FILES: readonly string[] = [
  'audio.rpf',
  'movies.rpf',
  'anim.rpf',
  'shaders.rpf',
  'navmeshes.rpf',
  'ttdb_terrain',
  'ttdb_interiors',
  'ttdb_peds',
  'ttdb_props',
];

export function isBypassedPath(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, '/').toLowerCase();
  const baseName = normalized.split('/').pop() ?? normalized;
  return BYPASSED_PREFIXES_OR_FILES.some(
    (rule) => normalized === rule || baseName.startsWith(rule),
  );
}
