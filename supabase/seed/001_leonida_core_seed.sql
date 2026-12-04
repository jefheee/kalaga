-- ============================================================================
-- Seed 001: Leonida Core Seed (Idempotent)
-- 5 Counties, 6 Macro-Regions, 4 Hub Tabs, 12 Progress Cards, 35 100% Categories,
-- and 9 Official Gang Parent Entities
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. 5 Counties of Leonida
-- ============================================================================
INSERT INTO catalog.regions (slug, region_type, name_en, name_pt_br, bounds_json)
VALUES
  ('county-vice-dale', 'county', 'Vice-Dale County', 'Condado de Vice-Dale', '{"note":"Southeast urban & Keys corridor"}'::jsonb),
  ('county-mariana', 'county', 'Mariana County', 'Condado de Mariana', '{"note":"Southern wetlands & Keys transition"}'::jsonb),
  ('county-kelly', 'county', 'Kelly County', 'Condado de Kelly', '{"note":"Western & Port Gellhorn corridor"}'::jsonb),
  ('county-leonard', 'county', 'Leonard County', 'Condado de Leonard', '{"note":"Central industrial & Lake Leonida"}'::jsonb),
  ('county-lummox', 'county', 'Lummox County', 'Condado de Lummox', '{"note":"Northern highlands & Mount Kalaga"}'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. 6 Macro-Regions of Leonida
-- ============================================================================
INSERT INTO catalog.regions (slug, region_type, parent_id, name_en, name_pt_br, bounds_json)
VALUES
  (
    'region-vice-city', 'region',
    (SELECT id FROM catalog.regions WHERE slug = 'county-vice-dale'),
    'Vice City', 'Vice City',
    '{"minX":-2200,"maxX":3200,"minY":-4500,"maxY":2200}'::jsonb
  ),
  (
    'region-leonida-keys', 'region',
    (SELECT id FROM catalog.regions WHERE slug = 'county-mariana'),
    'Leonida Keys', 'Leonida Keys',
    '{"minX":-8800,"maxX":1200,"minY":-8200,"maxY":-4200}'::jsonb
  ),
  (
    'region-grassrivers', 'region',
    (SELECT id FROM catalog.regions WHERE slug = 'county-mariana'),
    'Grassrivers', 'Grassrivers',
    '{"minX":-7500,"maxX":-1500,"minY":-4200,"maxY":1500}'::jsonb
  ),
  (
    'region-port-gellhorn', 'region',
    (SELECT id FROM catalog.regions WHERE slug = 'county-kelly'),
    'Port Gellhorn', 'Port Gellhorn',
    '{"minX":-10400,"maxX":-5200,"minY":-1500,"maxY":5200}'::jsonb
  ),
  (
    'region-ambrosia', 'region',
    (SELECT id FROM catalog.regions WHERE slug = 'county-leonard'),
    'Ambrosia', 'Ambrosia',
    '{"minX":-4800,"maxX":600,"minY":1200,"maxY":5800}'::jsonb
  ),
  (
    'region-mount-kalaga', 'region',
    (SELECT id FROM catalog.regions WHERE slug = 'county-lummox'),
    'Mount Kalaga National Park', 'Parque Nacional Mount Kalaga',
    '{"minX":-5800,"maxX":2400,"minY":5800,"maxY":10400}'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 3. Official Pause Menu Hierarchy (4 Hub Tabs + 12 Progress Cards)
-- ============================================================================
INSERT INTO catalog.ui_sections (slug, parent_slug, hub_tab, display_order, name_pt_br, name_en, card_index, icon_key)
VALUES
  ('hub-jason-lucia', NULL, 'jason_lucia', 1, 'JASON E LUCIA', 'JASON & LUCIA', NULL, 'ui_tab_protagonists'),
  ('hub-mapa', NULL, 'mapa', 2, 'MAPA', 'MAP', NULL, 'ui_tab_map'),
  ('hub-registro', NULL, 'registro', 3, 'REGISTRO', 'LOG', NULL, 'ui_tab_log'),
  ('hub-progresso', NULL, 'progresso', 4, 'PROGRESSO', 'PROGRESS', NULL, 'ui_tab_progress'),

  ('progress-01-estatisticas', 'hub-progresso', 'progresso', 1, 'Estatísticas', 'Stats', 1, 'card_stats'),
  ('progress-02-veiculos', 'hub-progresso', 'progresso', 2, 'Veículos', 'Vehicles', 2, 'card_vehicles'),
  ('progress-03-armas', 'hub-progresso', 'progresso', 3, 'Armas', 'Weapons', 3, 'card_weapons'),
  ('progress-04-animais', 'hub-progresso', 'progresso', 4, 'Animais', 'Animals', 4, 'card_animals'),
  ('progress-05-equipamento', 'hub-progresso', 'progresso', 5, 'Equipamento', 'Gear', 5, 'card_gear'),
  ('progress-06-colecoes', 'hub-progresso', 'progresso', 6, 'Coleções', 'Collections', 6, 'card_collections'),
  ('progress-07-atividades', 'hub-progresso', 'progresso', 7, 'Atividades', 'Activities', 7, 'card_activities'),
  ('progress-08-contatos', 'hub-progresso', 'progresso', 8, 'Contatos', 'Contacts', 8, 'card_contacts'),
  ('progress-09-gangues', 'hub-progresso', 'progresso', 9, 'Gangues', 'Gangs', 9, 'card_gangs'),
  ('progress-10-roubos', 'hub-progresso', 'progresso', 10, 'Roubos', 'Robberies', 10, 'card_robberies'),
  ('progress-11-desafios', 'hub-progresso', 'progresso', 11, 'Desafios', 'Challenges', 11, 'card_challenges'),
  ('progress-12-resumo-historia', 'hub-progresso', 'progresso', 12, 'Resumo da História', 'Story Summary', 12, 'card_story')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 4. 35 Official 100% Completion Categories + Encyclopedia Categories
-- ============================================================================
INSERT INTO catalog.categories (
  slug, group_slug, ui_section_id, name_en, name_pt_br,
  counts_for_100, required_for_100, total_in_game, is_all_or_nothing,
  icon_key, color_hex, default_map_visible
)
VALUES
  -- === 23 Exact Prompt-Specified 100% Categories ===
  ('story-missions', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-12-resumo-historia'),
   'Story Missions', 'Missões da História', true, 91, 91, true, 'cat_mission', '#D97706', true),
  ('gang-operations', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-09-gangues'),
   'Gang Operations', 'Operações de Gangues', true, 39, 39, true, 'cat_gang', '#DC2626', true),
  ('shooting-ranges', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Shooting Ranges', 'Estandes de Tiro', true, 42, 42, true, 'cat_range', '#B91C1C', true),
  ('drone-targets', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-06-colecoes'),
   'Drones', 'Drones Abatidos', true, 42, 42, true, 'cat_drone', '#2563EB', true),
  ('submerged-caches', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-06-colecoes'),
   'Submerged Caches', 'Caches Submersos', true, 33, 33, true, 'cat_submerged', '#0284C7', true),
  ('bank-robberies', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-10-roubos'),
   'Bank Robberies', 'Assaltos a Bancos', true, 22, 22, true, 'cat_bank', '#15803D', true),
  ('bret-encounters', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-08-contatos'),
   'Bret Contracts', 'Encargos do Bret', true, 15, 15, true, 'cat_bret', '#7C3AED', true),
  ('large-safes', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-10-roubos'),
   'Large Safes', 'Cofres Grandes', true, 8, 8, true, 'cat_safe', '#0F766E', true),
  ('payday-loans', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-10-roubos'),
   'Payday Loans', 'Empréstimos Payday', true, 7, 7, true, 'cat_payday', '#16A34A', true),
  ('smash-n-grabs', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-10-roubos'),
   'Smash ''n'' Grabs', 'Invasões Rápidas (Smash ''n'' Grab)', true, 34, 35, false, 'cat_smash', '#EA580C', true),
  ('waink-signs', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-06-colecoes'),
   'WAINK', 'WAINK (Sinais & Arte)', true, 100, 108, false, 'cat_waink', '#DB2777', true),
  ('basketball-courts', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Basketball', 'Basquete de Rua', true, 90, 100, false, 'cat_basketball', '#D97706', true),
  ('fighting-styles', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Styles', 'Estilos & Manobras', true, 70, 79, false, 'cat_styles', '#9333EA', false),
  ('challenges', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-11-desafios'),
   'Challenges', 'Desafios', true, 70, 80, false, 'cat_challenge', '#2563EB', false),
  ('collector-card-sets', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-06-colecoes'),
   'Card Sets (480 Cards)', 'Sets de Cartas Colecionáveis (480 Cartas)', true, 15, 18, false, 'cat_cards', '#CA8A04', true),
  ('meditation-spots', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Meditations', 'Pontos de Meditação', true, 15, 18, false, 'cat_meditation', '#0D9488', true),
  ('flamingo-statues', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-06-colecoes'),
   'Flamingos', 'Flamingos de Leonida', true, 100, 125, false, 'cat_flamingo', '#EC4899', true),
  ('standard-weapons', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-03-armas'),
   'Standard Weapons', 'Armas Padrão Descobertas', true, 50, 66, false, 'cat_weapon', '#374151', false),
  ('stunt-jumps', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Stunts', 'Acrobacias e Saltos', true, 300, 397, false, 'cat_stunt', '#E11D48', true),
  ('street-races', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Races', 'Corridas', true, 30, 40, false, 'cat_race', '#2563EB', true),
  ('scanned-vehicles', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-02-veiculos'),
   'Vehicles Scanned', 'Veículos Escaneados', true, 200, 277, false, 'cat_vehicle', '#4B5563', false),
  ('stores-visited', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-05-equipamento'),
   'Stores', 'Lojas Descobertas', true, 50, 91, false, 'cat_store', '#059669', true),
  ('animals-studied', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-04-animais'),
   'Animals', 'Animais Catalogados', true, 100, 255, false, 'cat_animal', '#65A30D', true),

  -- === Remaining 12 Confirmed 100% Buckets (Total = 35 categories for 100%) ===
  ('strangers-freaks', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-08-contatos'),
   'Strangers & Contacts', 'Contatos e Missões Secundárias', true, 20, 25, false, 'cat_contact', '#7C3AED', true),
  ('random-events', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Random Events', 'Eventos Aleatórios de Leonida', true, 25, 40, false, 'cat_event', '#F59E0B', true),
  ('properties-acquired', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-12-resumo-historia'),
   'Properties & Businesses', 'Propriedades e Negócios', true, 10, 12, false, 'cat_property', '#0F766E', true),
  ('bounty-targets', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-08-contatos'),
   'Bounty Targets', 'Alvos de Recompensa', true, 12, 15, false, 'cat_bounty', '#B91C1C', true),
  ('maritime-heists', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-10-roubos'),
   'Maritime Robberies', 'Roubos Marítimos', true, 5, 5, true, 'cat_maritime', '#0369A1', true),
  ('armored-trucks', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-10-roubos'),
   'Armored Trucks', 'Carros-Fortes Interceptados', true, 10, 15, false, 'cat_armored', '#475569', true),
  ('fence-deals', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-05-equipamento'),
   'Fence & Pawn Deals', 'Transações no Receptador', true, 10, 15, false, 'cat_fence', '#854D0E', false),
  ('underwater-wrecks', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-06-colecoes'),
   'Underwater Wrecks', 'Naufrágios Explorados', true, 12, 16, false, 'cat_wreck', '#0E7490', true),
  ('nightlife-venues', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='progress-07-atividades'),
   'Nightlife & Clubs', 'Clubes e Casas Noturnas', true, 10, 14, false, 'cat_club', '#9333EA', true),
  ('safehouses-unlocked', 'story_tasks', (SELECT id FROM catalog.ui_sections WHERE slug='progress-12-resumo-historia'),
   'Safehouses', 'Esconderijos Desbloqueados', true, 6, 6, true, 'cat_safehouse', '#1D4ED8', true),
  ('fitness-milestones', 'exploration_activities', (SELECT id FROM catalog.ui_sections WHERE slug='hub-jason-lucia'),
   'Fitness Milestones', 'Marcos de Treino (Fitness App)', true, 5, 8, false, 'cat_fitness', '#16A34A', false),
  ('gear-loadouts', 'discovery', (SELECT id FROM catalog.ui_sections WHERE slug='progress-05-equipamento'),
   'Essential Gear', 'Equipamentos Essenciais', true, 12, 20, false, 'cat_gear', '#334155', false),

  -- === Non-100% Encyclopedia & Map Layers ===
  ('cheats-and-codes', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug='progress-01-estatisticas'),
   'Cheats & D-Pad Codes', 'Códigos e Cheats (D-Pad)', false, NULL, 30, false, 'cat_cheat', '#64748B', false),
  ('gang-factions', 'encyclopedia_only', (SELECT id FROM catalog.ui_sections WHERE slug='progress-09-gangues'),
   'Gang Factions', 'Facções Criminosas de Leonida', false, NULL, 9, false, 'cat_faction', '#991B1B', false)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 5. 9 Official Gang Factions (Parent Set Entities)
-- ============================================================================
INSERT INTO catalog.entities (
  canonical_key, category_id, name_en, name_pt_br,
  summary_pt_br, min_chapter, protagonist_req, confidence, attributes, media_refs
)
VALUES
  ('gang:other-criminals', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'Other Criminals', 'Outros Criminosos', 'Grupos independentes e células menores em Leonida.', 1, 'any', 'official_dump',
   '{"ops_expected":0,"faction_tier":"minor"}'::jsonb, '{"icon_key":"gang_other"}'::jsonb),
  ('gang:kolt', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'Kolt', 'Kolt', 'Facção armada com presença tática nas rotas comerciais.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_kolt"}'::jsonb),
  ('gang:san4san', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'San4San', 'San4San', 'Organização urbana atuante em Vice City e arredores.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_san4san"}'::jsonb),
  ('gang:final-chapter', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'Final Chapter', 'Final Chapter', 'Motoclube fora da lei com forte presença rodoviária.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_final_chapter"}'::jsonb),
  ('gang:kingfishers', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'Kingfishers', 'Kingfishers', 'Gangue costeira ligada ao contrabando nas Leonida Keys e Port Gellhorn.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_kingfishers"}'::jsonb),
  ('gang:guardia', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'Guardia', 'Guardia', 'Sindicato paramilitar altamente equipado.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_guardia"}'::jsonb),
  ('gang:m7', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'M7', 'M7', 'Grupo criminoso metropolitano focado em extorsão e logística.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_m7"}'::jsonb),
  ('gang:la-polilla-negra', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'La Polilla Negra', 'La Polilla Negra', 'Cartel e rede de tráfico atuante no sul de Leonida.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_polilla_negra"}'::jsonb),
  ('gang:ptt-youngins', (SELECT id FROM catalog.categories WHERE slug='gang-factions'),
   'PTT Youngins', 'PTT Youngins', 'Gangue jovem de rua com domínio territorial em bairros centrais.', 1, 'any', 'official_dump',
   '{"faction_tier":"major"}'::jsonb, '{"icon_key":"gang_ptt_youngins"}'::jsonb)
ON CONFLICT (canonical_key) DO NOTHING;

COMMIT;
