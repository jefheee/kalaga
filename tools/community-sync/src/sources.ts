export type SourceKind = 'git_repo' | 'http_json' | 'radar_repo';

export interface CommunitySourceDef {
  id:
    | 'gtadb'
    | 'gtavimap'
    | 'gta6help_places'
    | 'gta6help_categories'
    | 'open_gta6_map'
    | 'awesome_re_radar';
  name: string;
  kind: SourceKind;
  url: string;
  branch?: string;
  sparsePaths?: string[];
  optional?: boolean;
  license: string;
  attributionRequired: boolean;
  notes: string;
}

export const COMMUNITY_SOURCES: readonly CommunitySourceDef[] = [
  {
    id: 'gtadb',
    name: 'rolux/gtadb.org',
    kind: 'git_repo',
    url: 'https://github.com/rolux/gtadb.org.git',
    branch: 'main',
    sparsePaths: ['map/data/6', 'maps/tiles/6'],
    license: 'CC BY 4.0',
    attributionRequired: true,
    notes: 'Usa git sparse-checkout apenas para map/data/6 e maps/tiles/6; inclui contrapartes WGS84.',
  },
  {
    id: 'gtavimap',
    name: 'jeanropke/GTAVIMap (Mirror via gta6help)',
    kind: 'git_repo',
    url: 'https://github.com/jeanropke/GTAVIMap.git',
    branch: 'master',
    sparsePaths: ['assets/data'],
    optional: true,
    license: 'MIT / Community Attribution',
    attributionRequired: true,
    notes: 'Repositório original indisponível (404); dados consolidados via gta6help.com (480 cartas, 108 WAINK, 1.197 exploração).',
  },
  {
    id: 'gta6help_places',
    name: 'gta6help.com places.json',
    kind: 'http_json',
    url: 'https://gta6help.com/map/data/places.json',
    license: 'Community Cross-Validation Only',
    attributionRequired: true,
    notes: 'Validação cruzada via ETag / If-None-Match para evitar downloads redundantes.',
  },
  {
    id: 'gta6help_categories',
    name: 'gta6help.com categories.json',
    kind: 'http_json',
    url: 'https://gta6help.com/map/data/categories.json',
    license: 'Community Cross-Validation Only',
    attributionRequired: true,
    notes: 'Taxonomia de categorias para cruzamento via ETag / If-None-Match.',
  },
  {
    id: 'open_gta6_map',
    name: 'fbritoferreira/gta6 (Open GTA 6 Map)',
    kind: 'git_repo',
    url: 'https://github.com/fbritoferreira/gta6.git',
    branch: 'main',
    license: 'CC BY 4.0',
    attributionRequired: true,
    notes: 'Open GTA 6 Map (CC BY 4.0) com pins comunitários abertos.',
  },
  {
    id: 'awesome_re_radar',
    name: 'Ahmet-Dedeler/awesome-gta6-reverse-engineering',
    kind: 'radar_repo',
    url: 'https://github.com/Ahmet-Dedeler/awesome-gta6-reverse-engineering.git',
    branch: 'main',
    license: 'Open Radar',
    attributionRequired: false,
    notes: 'Radar passivo para detectar novos extractors/parsers RAGE 9 compatíveis.',
  },
] as const;
