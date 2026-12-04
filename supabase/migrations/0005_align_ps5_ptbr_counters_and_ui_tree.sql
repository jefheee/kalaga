-- ============================================================================
-- Migration 0005: Align Real PS5 PT-BR Counters, Full UI Tree & Biometric Stats
-- Kalaga — GTA VI Living Encyclopedia & 100% Tracker
-- ============================================================================

BEGIN;

-- 1. Allow 'ajuda' hub_tab in catalog.ui_sections (from PS5 AJUDA screens)
ALTER TABLE catalog.ui_sections
  DROP CONSTRAINT IF EXISTS ui_sections_hub_tab_check;

ALTER TABLE catalog.ui_sections
  ADD CONSTRAINT ui_sections_hub_tab_check
  CHECK (hub_tab IN ('jason_lucia', 'mapa', 'registro', 'progresso', 'ajuda'));

-- 2. Add Help Hub + All Official PS5 Sub-Tabs & Map Filter Groups to catalog.ui_sections
INSERT INTO catalog.ui_sections (slug, parent_slug, hub_tab, display_order, name_pt_br, name_en, card_index, icon_key)
VALUES
  ('hub-ajuda', NULL, 'ajuda', 5, 'AJUDA', 'HELP', NULL, 'ui_tab_help'),

  -- Veículos (6 sub-abas)
  ('vehicles-carros', 'progress-02-veiculos', 'progresso', 1, 'Carros', 'Cars', 2, 'sub_cars'),
  ('vehicles-motos-outros', 'progress-02-veiculos', 'progresso', 2, 'Motos e Outros', 'Motorcycles & Others', 2, 'sub_bikes'),
  ('vehicles-aquaticos', 'progress-02-veiculos', 'progresso', 3, 'Veículos Aquáticos', 'Watercraft', 2, 'sub_boats'),
  ('vehicles-aeronaves', 'progress-02-veiculos', 'progresso', 4, 'Aeronaves', 'Aircraft', 2, 'sub_aircraft'),
  ('vehicles-servico', 'progress-02-veiculos', 'progresso', 5, 'Serviço', 'Service', 2, 'sub_service'),
  ('vehicles-distintos', 'progress-02-veiculos', 'progresso', 6, 'Distintos', 'Standout Vehicles', 2, 'sub_standout'),

  -- Armas (4 sub-abas)
  ('weapons-armas', 'progress-03-armas', 'progresso', 1, 'Armas', 'Firearms', 3, 'sub_firearms'),
  ('weapons-corpo-a-corpo', 'progress-03-armas', 'progresso', 2, 'Corpo a Corpo', 'Melee', 3, 'sub_melee'),
  ('weapons-explosivos', 'progress-03-armas', 'progresso', 3, 'Explosivos', 'Explosives', 3, 'sub_explosives'),
  ('weapons-variantes', 'progress-03-armas', 'progresso', 4, 'Variantes', 'Notable Variants', 3, 'sub_variants'),

  -- Animais (8 sub-abas)
  ('animals-caca', 'progress-04-animais', 'progresso', 1, 'Caça', 'Hunting', 4, 'sub_hunting'),
  ('animals-pesca', 'progress-04-animais', 'progresso', 2, 'Pesca', 'Fishing', 4, 'sub_fishing'),
  ('animals-mamiferos', 'progress-04-animais', 'progresso', 3, 'Mamíferos', 'Mammals', 4, 'sub_mammals'),
  ('animals-caes-gatos', 'progress-04-animais', 'progresso', 4, 'Cães e Gatos', 'Dogs & Cats', 4, 'sub_pets'),
  ('animals-repteis-anfibios', 'progress-04-animais', 'progresso', 5, 'Répteis e Anfíbios', 'Reptiles & Amphibians', 4, 'sub_reptiles'),
  ('animals-aves', 'progress-04-animais', 'progresso', 6, 'Aves', 'Birds', 4, 'sub_birds'),
  ('animals-aquaticos', 'progress-04-animais', 'progresso', 7, 'Animais Aquáticos', 'Aquatic Animals', 4, 'sub_aquatic'),
  ('animals-outros', 'progress-04-animais', 'progresso', 8, 'Outros', 'Other Animals', 4, 'sub_other_animals'),

  -- Coleções (4 sub-abas)
  ('collections-kenton', 'progress-06-colecoes', 'progresso', 1, 'Tesouros do Kenton', 'Kenton Treasures', 6, 'sub_kenton'),
  ('collections-cartas', 'progress-06-colecoes', 'progresso', 2, 'Cartas Colecionáveis', 'Collector Cards', 6, 'sub_cards'),
  ('collections-waink', 'progress-06-colecoes', 'progresso', 3, 'Locais de WAINK', 'WAINK Locations', 6, 'sub_waink'),
  ('collections-exploracao', 'progress-06-colecoes', 'progresso', 4, 'Exploração', 'Exploration', 6, 'sub_exploration'),

  -- Atividades (7 sub-abas)
  ('activities-esportes', 'progress-07-atividades', 'progresso', 1, 'Esportes', 'Sports', 7, 'sub_sports'),
  ('activities-corridas', 'progress-07-atividades', 'progresso', 2, 'Corridas', 'Races', 7, 'sub_races'),
  ('activities-desafios-corrida', 'progress-07-atividades', 'progresso', 3, 'Desafios de Corrida', 'Race Challenges', 7, 'sub_race_challenges'),
  ('activities-estandes', 'progress-07-atividades', 'progresso', 4, 'Estandes de Tiro', 'Shooting Ranges', 7, 'sub_ranges'),
  ('activities-jogos', 'progress-07-atividades', 'progresso', 5, 'Jogos', 'Games', 7, 'sub_games'),
  ('activities-acrobacias', 'progress-07-atividades', 'progresso', 6, 'Acrobacias', 'Stunts', 7, 'sub_stunts'),
  ('activities-drones', 'progress-07-atividades', 'progresso', 7, 'Drones da Top Fun', 'Top Fun Drones', 7, 'sub_drones'),

  -- Desafios (8 sub-abas)
  ('challenges-combate', 'progress-11-desafios', 'progresso', 1, 'Combate', 'Combat', 11, 'sub_combat'),
  ('challenges-criminalidade', 'progress-11-desafios', 'progresso', 2, 'Criminalidade', 'Crime', 11, 'sub_crime'),
  ('challenges-exploracao', 'progress-11-desafios', 'progresso', 3, 'Exploração', 'Exploration', 11, 'sub_chal_exploration'),
  ('challenges-exercicios', 'progress-11-desafios', 'progresso', 4, 'Exercícios', 'Fitness', 11, 'sub_fitness'),
  ('challenges-compras', 'progress-11-desafios', 'progresso', 5, 'Compras', 'Shopping', 11, 'sub_shopping'),
  ('challenges-esportes', 'progress-11-desafios', 'progresso', 6, 'Esportes', 'Sports', 11, 'sub_chal_sports'),
  ('challenges-sobrevivencia', 'progress-11-desafios', 'progresso', 7, 'Sobrevivência', 'Survival', 11, 'sub_survival'),
  ('challenges-veiculos', 'progress-11-desafios', 'progresso', 8, 'Veículos', 'Vehicles', 11, 'sub_chal_vehicles'),

  -- Filtros do Mapa (8 grupos oficiais)
  ('map-filter-pessoal', 'hub-mapa', 'mapa', 1, 'Pessoal', 'Personal', NULL, 'filter_personal'),
  ('map-filter-historia', 'hub-mapa', 'mapa', 2, 'História', 'Story', NULL, 'filter_story'),
  ('map-filter-roubos', 'hub-mapa', 'mapa', 3, 'Roubos', 'Robberies', NULL, 'filter_robberies'),
  ('map-filter-exploracao', 'hub-mapa', 'mapa', 4, 'Exploração', 'Exploration', NULL, 'filter_exploration'),
  ('map-filter-veiculos', 'hub-mapa', 'mapa', 5, 'Veículos', 'Vehicles', NULL, 'filter_vehicles'),
  ('map-filter-ammu-nations', 'hub-mapa', 'mapa', 6, 'Ammu-Nations', 'Ammu-Nations', NULL, 'filter_ammu'),
  ('map-filter-estilo', 'hub-mapa', 'mapa', 7, 'Estilo', 'Style', NULL, 'filter_style'),
  ('map-filter-comidas-bebidas', 'hub-mapa', 'mapa', 8, 'Comidas e Bebidas', 'Food & Drink', NULL, 'filter_food')
ON CONFLICT (slug) DO UPDATE SET
  parent_slug = EXCLUDED.parent_slug,
  hub_tab = EXCLUDED.hub_tab,
  display_order = EXCLUDED.display_order,
  name_pt_br = EXCLUDED.name_pt_br,
  name_en = EXCLUDED.name_en,
  card_index = EXCLUDED.card_index,
  icon_key = EXCLUDED.icon_key;

-- 3. Align exact PS5 PT-BR counters in catalog.categories
UPDATE catalog.categories SET name_pt_br = 'Afiliações de Academia', total_in_game = 8 WHERE slug = 'fitness-milestones';
UPDATE catalog.categories SET name_pt_br = 'Descobertas Subaquáticas', total_in_game = 33, required_for_100 = 33 WHERE slug = 'submerged-caches';
UPDATE catalog.categories SET name_pt_br = 'Listas de Alvos do Bret', total_in_game = 15, required_for_100 = 15 WHERE slug = 'bret-encounters';

INSERT INTO catalog.categories (
  slug, group_slug, ui_section_id, name_en, name_pt_br,
  counts_for_100, required_for_100, total_in_game, is_all_or_nothing,
  icon_key, color_hex, default_map_visible
)
VALUES
  ('distinct-vehicles', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'vehicles-distintos'),
   'Standout Vehicles', 'Veículos Distintos', false, NULL, 267, false, 'cat_vehicle_distinct', '#64748B', false),
  ('weapon-notable-variants', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'weapons-variantes'),
   'Notable Weapon Variants', 'Variantes Notáveis de Armas', false, NULL, 127, false, 'cat_weapon_variant', '#475569', false),
  ('convenience-stores', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'progress-10-roubos'),
   'Convenience Stores', 'Lojas de Conveniência', false, NULL, 72, false, 'cat_convenience', '#059669', true),
  ('shooting-ranges-unlocked', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'activities-estandes'),
   'Unlocked Shooting Ranges', 'Estandes Desbloqueados', false, NULL, 6, false, 'cat_range_unlocked', '#DC2626', true),
  ('shooting-range-medals', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'activities-estandes'),
   'Shooting Range Medals', 'Medalhas em Estandes', false, NULL, 72, false, 'cat_range_medal', '#F59E0B', false),
  ('acrobatic-stunt-jumps', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'activities-acrobacias'),
   'Stunt Jumps (Counter)', 'Saltos Acrobáticos', false, NULL, 130, false, 'cat_stunt_jump', '#E11D48', true),
  ('notable-races', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'activities-corridas'),
   'Notable Races', 'Corridas Notáveis', false, NULL, 9, false, 'cat_notable_race', '#2563EB', true),
  ('race-challenges', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'activities-desafios-corrida'),
   'Race Challenges', 'Desafios de Corrida', false, NULL, 13, false, 'cat_race_challenge', '#3B82F6', true),
  ('fish-species', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'animals-pesca'),
   'Fish Species Caught', 'Espécies Pescadas', false, NULL, 35, false, 'cat_fish', '#0284C7', true),
  ('waink-pois', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug = 'collections-waink'),
   'WAINK Points of Interest', 'Pontos de Interesse WAINK', false, NULL, 31, false, 'cat_waink_poi', '#DB2777', true)
ON CONFLICT (slug) DO UPDATE SET
  ui_section_id = EXCLUDED.ui_section_id,
  name_pt_br = EXCLUDED.name_pt_br,
  total_in_game = EXCLUDED.total_in_game;

-- 4. Add PS5 Jason/Lucia financial & favorite tracking columns to tracker.protagonist_states
ALTER TABLE tracker.protagonist_states
  ADD COLUMN IF NOT EXISTS favorite_vehicle TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS favorite_weapon TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS money_spent_usd BIGINT NOT NULL DEFAULT 0 CHECK (money_spent_usd >= 0),
  ADD COLUMN IF NOT EXISTS buckme_earned_usd BIGINT NOT NULL DEFAULT 0 CHECK (buckme_earned_usd >= 0),
  ADD COLUMN IF NOT EXISTS cash_earned_usd BIGINT NOT NULL DEFAULT 0 CHECK (cash_earned_usd >= 0);

COMMIT;
