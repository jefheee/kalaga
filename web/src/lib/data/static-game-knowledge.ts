export interface ProgressCardMeta {
  index: number;
  slug: string;
  namePtBr: string;
  nameEn: string;
  descriptionPtBr: string;
  subTabs: Array<{ slug: string; labelPtBr: string }>;
  categorySlugs: string[];
}

export const PROGRESS_CARDS_12: readonly ProgressCardMeta[] = [
  {
    index: 1,
    slug: 'estatisticas',
    namePtBr: 'Estatísticas',
    nameEn: 'Stats',
    descriptionPtBr: 'Geral, Jason, Lucia e auditoria completa dos 35 requisitos de 100%.',
    subTabs: [
      { slug: 'geral', labelPtBr: 'Geral' },
      { slug: 'jason', labelPtBr: 'Jason' },
      { slug: 'lucia', labelPtBr: 'Lucia' },
      { slug: '100-por-cento', labelPtBr: 'Conclusão 100%' },
    ],
    categorySlugs: ['cheats-and-codes'],
  },
  {
    index: 2,
    slug: 'veiculos',
    namePtBr: 'Veículos',
    nameEn: 'Vehicles',
    descriptionPtBr: 'Escaneados WAINK (200/277) e Veículos Distintos (267).',
    subTabs: [
      { slug: 'carros', labelPtBr: 'Carros' },
      { slug: 'motos-outros', labelPtBr: 'Motos e Outros' },
      { slug: 'aquaticos', labelPtBr: 'Veículos Aquáticos' },
      { slug: 'aeronaves', labelPtBr: 'Aeronaves' },
      { slug: 'servico', labelPtBr: 'Serviço' },
      { slug: 'distintos', labelPtBr: 'Distintos' },
    ],
    categorySlugs: ['scanned-vehicles', 'distinct-vehicles'],
  },
  {
    index: 3,
    slug: 'armas',
    namePtBr: 'Armas',
    nameEn: 'Weapons',
    descriptionPtBr: 'Armas padrão (50/66) e 127 variantes notáveis.',
    subTabs: [
      { slug: 'armas', labelPtBr: 'Armas' },
      { slug: 'corpo-a-corpo', labelPtBr: 'Corpo a Corpo' },
      { slug: 'explosivos', labelPtBr: 'Explosivos' },
      { slug: 'variantes', labelPtBr: 'Variantes' },
    ],
    categorySlugs: ['standard-weapons', 'weapon-notable-variants'],
  },
  {
    index: 4,
    slug: 'animais',
    namePtBr: 'Animais',
    nameEn: 'Animals',
    descriptionPtBr: '255 espécies de Leonida (100 para 100%), caça e 35 espécies pescadas.',
    subTabs: [
      { slug: 'caca', labelPtBr: 'Caça' },
      { slug: 'pesca', labelPtBr: 'Pesca' },
      { slug: 'mamiferos', labelPtBr: 'Mamíferos' },
      { slug: 'caes-gatos', labelPtBr: 'Cães e Gatos' },
      { slug: 'repteis-anfibios', labelPtBr: 'Répteis e Anfíbios' },
      { slug: 'aves', labelPtBr: 'Aves' },
      { slug: 'aquaticos', labelPtBr: 'Animais Aquáticos' },
      { slug: 'outros', labelPtBr: 'Outros' },
    ],
    categorySlugs: ['animals-studied', 'fish-species'],
  },
  {
    index: 5,
    slug: 'equipamento',
    namePtBr: 'Equipamento',
    nameEn: 'Gear',
    descriptionPtBr: 'Equipamentos táticos, lojas descobertas (50/91) e transações no receptador.',
    subTabs: [{ slug: 'todos', labelPtBr: 'Equipamento' }],
    categorySlugs: ['gear-loadouts', 'stores-visited', 'fence-deals', 'ammu-nations'],
  },
  {
    index: 6,
    slug: 'colecoes',
    namePtBr: 'Coleções',
    nameEn: 'Collections',
    descriptionPtBr: '480 cartas (15/18 sets), 108 WAINK, 125 flamingos, 33 subaquáticas e Kenton.',
    subTabs: [
      { slug: 'kenton', labelPtBr: 'Tesouros do Kenton' },
      { slug: 'cartas', labelPtBr: 'Cartas Colecionáveis' },
      { slug: 'waink', labelPtBr: 'Locais de WAINK' },
      { slug: 'exploracao', labelPtBr: 'Exploração' },
    ],
    categorySlugs: [
      'collector-card-sets',
      'waink-signs',
      'waink-pois',
      'flamingo-statues',
      'submerged-caches',
      'underwater-wrecks',
      'kenton-treasures',
      'drone-targets',
    ],
  },
  {
    index: 7,
    slug: 'atividades',
    namePtBr: 'Atividades',
    nameEn: 'Activities',
    descriptionPtBr: 'Basquete, estandes (42), drones (42), acrobacias (300/397), corridas e meditação.',
    subTabs: [
      { slug: 'esportes', labelPtBr: 'Esportes' },
      { slug: 'corridas', labelPtBr: 'Corridas' },
      { slug: 'desafios-corrida', labelPtBr: 'Desafios de Corrida' },
      { slug: 'estandes', labelPtBr: 'Estandes de Tiro' },
      { slug: 'jogos', labelPtBr: 'Jogos' },
      { slug: 'acrobacias', labelPtBr: 'Acrobacias' },
      { slug: 'drones', labelPtBr: 'Drones da Top Fun' },
    ],
    categorySlugs: [
      'basketball-courts',
      'street-races',
      'notable-races',
      'race-challenges',
      'shooting-ranges',
      'shooting-ranges-unlocked',
      'shooting-range-medals',
      'stunt-jumps',
      'acrobatic-stunt-jumps',
      'meditation-spots',
      'fighting-styles',
      'nightlife-venues',
      'random-events',
    ],
  },
  {
    index: 8,
    slug: 'contatos',
    namePtBr: 'Contatos',
    nameEn: 'Contacts',
    descriptionPtBr: '15 Listas de Alvos do Bret, receptadores (Randy, Moses, Tyrone, Yasmani, Dunk) e alvos.',
    subTabs: [{ slug: 'contatos', labelPtBr: 'Contatos & Receptadores' }],
    categorySlugs: ['bret-encounters', 'strangers-freaks', 'bounty-targets'],
  },
  {
    index: 9,
    slug: 'gangues',
    namePtBr: 'Gangues',
    nameEn: 'Gangs',
    descriptionPtBr: '9 facções oficiais e 39 operações ilegais obrigatórias (Tudo-ou-Nada).',
    subTabs: [{ slug: 'faccoes', labelPtBr: '9 Facções de Leonida' }],
    categorySlugs: ['gang-factions', 'gang-operations'],
  },
  {
    index: 10,
    slug: 'roubos',
    namePtBr: 'Roubos',
    nameEn: 'Robberies',
    descriptionPtBr: '22 bancos, 8 cofres grandes, 7 payday loans, 34/35 smash \'n\' grabs e 72 lojas.',
    subTabs: [{ slug: 'roubos', labelPtBr: 'Roubos & Alvos' }],
    categorySlugs: [
      'bank-robberies',
      'large-safes',
      'payday-loans',
      'smash-n-grabs',
      'convenience-stores',
      'armored-trucks',
      'maritime-heists',
      'community-safes',
    ],
  },
  {
    index: 11,
    slug: 'desafios',
    namePtBr: 'Desafios',
    nameEn: 'Challenges',
    descriptionPtBr: '80 desafios divididos em 8 árvores oficiais (70 exigidos para 100%).',
    subTabs: [
      { slug: 'combate', labelPtBr: 'Combate' },
      { slug: 'criminalidade', labelPtBr: 'Criminalidade' },
      { slug: 'exploracao', labelPtBr: 'Exploração' },
      { slug: 'exercicios', labelPtBr: 'Exercícios' },
      { slug: 'compras', labelPtBr: 'Compras' },
      { slug: 'esportes', labelPtBr: 'Esportes' },
      { slug: 'sobrevivencia', labelPtBr: 'Sobrevivência' },
      { slug: 'veiculos', labelPtBr: 'Veículos' },
    ],
    categorySlugs: ['challenges'],
  },
  {
    index: 12,
    slug: 'resumo-historia',
    namePtBr: 'Resumo da História',
    nameEn: 'Story Summary',
    descriptionPtBr: '91 missões em 5 capítulos com Cortina Anti-Spoiler e alertas de perdíveis.',
    subTabs: [
      { slug: 'cap-1', labelPtBr: 'Capítulo 1' },
      { slug: 'cap-2', labelPtBr: 'Capítulo 2' },
      { slug: 'cap-3', labelPtBr: 'Capítulo 3' },
      { slug: 'cap-4', labelPtBr: 'Capítulo 4' },
      { slug: 'cap-5', labelPtBr: 'Capítulo 5' },
    ],
    categorySlugs: ['story-missions', 'properties-acquired', 'safehouses-unlocked'],
  },
] as const;

export const CRIMINAL_PROFILES = [
  {
    slug: 'professional',
    labelPtBr: 'Profissional',
    focusRule: 'Ganha Foco ao executar ações precisas e evitar baixas civis.',
  },
  {
    slug: 'hardened',
    labelPtBr: 'Calejado',
    focusRule: 'Equilíbrio entre disciplina tática e confrontos armados.',
  },
  {
    slug: 'brutal',
    labelPtBr: 'Brutal',
    focusRule: 'Bônus de Foco ao intimidar testemunhas e finalizar combates rápido.',
  },
  {
    slug: 'violent',
    labelPtBr: 'Violento',
    focusRule: 'Recupera Foco ao eliminar múltiplos alvos em sequência.',
  },
  {
    slug: 'psycho',
    labelPtBr: 'Psicopata',
    focusRule: 'Foco acelerado em tiroteios intensos e perseguições policiais.',
  },
  {
    slug: 'irredeemable',
    labelPtBr: 'Irredimível',
    focusRule: 'Pico caótico: regenera Foco em destruição e confrontos extremos.',
  },
] as const;

export const RELATIONSHIP_TIERS = [
  { tier: 1, labelPtBr: 'Distante', note: 'Interações frias; atenção ao desgaste.' },
  { tier: 2, labelPtBr: 'Parceiros', note: 'Equilíbrio operacional padrão.' },
  { tier: 3, labelPtBr: 'Sintonizados', note: 'Bônus de coordenação em assaltos.' },
  { tier: 4, labelPtBr: 'Pegando Fogo', note: 'Vínculo máximo necessário para o Melhor Final.' },
] as const;

export const SECRET_PERMANENT_BOOSTS = [
  { id: 'boost-1', label: 'Afiliação Total de Academias (8/8)', attr: 'Força / Cárdio' },
  { id: 'boost-2', label: 'Meditações de Leonida (15/18)', attr: 'Foco Máximo' },
  { id: 'boost-3', label: 'Rotina de Sono & Nutrição Equilibrada', attr: 'Recuperação de Saúde' },
  { id: 'boost-4', label: 'Treino de Estande de Tiro Nível Ouro', attr: 'Estabilidade & Recarga' },
  { id: 'boost-5', label: 'Natação & Mergulho em Grassrivers/Keys', attr: 'Fôlego Subaquático' },
  { id: 'boost-6', label: 'Combate Corpo a Corpo & Estilos (70/79)', attr: 'Dano Melee' },
  { id: 'boost-7', label: 'Desafios de Sobrevivência Completos', attr: 'Resistência a Dano' },
  { id: 'boost-8', label: 'Vínculo Máximo Jason & Lucia (Nível 4/4)', attr: 'Sinergia de Dupla' },
] as const;

export const BEST_ENDING_CHECKLIST = [
  { id: 'end-savings', label: 'Poupança Familiar no BuckMe >= $2.000.000' },
  { id: 'end-abe', label: 'Taxa do Abe quitada ($150.000) antes do ponto sem retorno' },
  { id: 'end-rel', label: 'Relacionamento Jason & Lucia no nível 4/4 (Pegando Fogo)' },
  { id: 'end-save', label: 'Slot de Save Manual reservado antes do clímax do Capítulo 5' },
] as const;

export const MAP_FILTER_GROUPS = [
  { slug: 'pessoal', labelPtBr: 'Pessoal', iconKey: 'filter_personal' },
  { slug: 'historia', labelPtBr: 'História', iconKey: 'filter_story' },
  { slug: 'roubos', labelPtBr: 'Roubos', iconKey: 'filter_robberies' },
  { slug: 'exploracao', labelPtBr: 'Exploração', iconKey: 'filter_exploration' },
  { slug: 'veiculos', labelPtBr: 'Veículos', iconKey: 'filter_vehicles' },
  { slug: 'ammu-nations', labelPtBr: 'Ammu-Nations', iconKey: 'filter_ammu' },
  { slug: 'estilo', labelPtBr: 'Estilo', iconKey: 'filter_style' },
  { slug: 'comidas-bebidas', labelPtBr: 'Comidas e Bebidas', iconKey: 'filter_food' },
] as const;
