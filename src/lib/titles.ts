export type TitleCategory =
  | 'Nível'
  | 'Coleção'
  | 'Cópias'
  | 'Batalha'
  | 'Trocas'
  | 'Raridade';

export interface TitleDefinition {
  id: string;
  name: string;
  category: TitleCategory;
  requirementLabel: string;
  check: (stats: PlayerTitleStats) => boolean;
}

export interface PlayerTitleStats {
  level: number;
  uniqueCards: number;
  totalCopies: number;
  battleWins: number;
  tradesCompleted: number;
  hasRare: boolean;
  hasEpic: boolean;
  hasLegendary: boolean;
  hasMythic: boolean;
}

const LEVEL_TITLES: Array<[number, string]> = [
  [1, 'Novato do Cardverse'],
  [2, 'Aprendiz de Deck'],
  [3, 'Explorador Inicial'],
  [5, 'Iniciante de Néon'],
  [7, 'Portador de Cartas'],
  [10, 'Recruta da Arena'],
  [12, 'Desbravador Digital'],
  [15, 'Colecionador Júnior'],
  [18, 'Estrategista em Treino'],
  [20, 'Guardião de Bronze'],
  [25, 'Duelista Promissor'],
  [30, 'Caçador de Pacotes'],
  [35, 'Operador de Pulso'],
  [40, 'Sentinela Cibernética'],
  [45, 'Tático de Campo'],
  [50, 'Veterano de Nível 50'],
  [60, 'Mestre de Prata'],
  [70, 'Comandante de Deck'],
  [80, 'Soberano da Arena'],
  [90, 'Espectro Veloz'],
  [100, 'Centurião Cardverse'],
  [120, 'Forjador de Lendas'],
  [140, 'Guardião de Ouro'],
  [160, 'Paladino Prisma'],
  [180, 'Oráculo do Combate'],
  [200, 'Bicentenário Épico'],
  [225, 'Senhor dos Atributos'],
  [250, 'Campeão de Platina'],
  [275, 'Vanguarda Estelar'],
  [300, 'Arconte de Cristal'],
  [330, 'Soberano Esmeralda'],
  [360, 'Titã da Velocidade'],
  [400, 'Mestre de Diamante'],
  [440, 'Guardião Celestial'],
  [480, 'Imperador Quântico'],
  [500, 'Meio Milênio'],
  [550, 'Senhor da Aurora'],
  [600, 'Lenda de Rubi'],
  [650, 'Avatar do Vazio'],
  [700, 'Ascendente Cósmico'],
  [750, 'Estrela Suprema'],
  [800, 'Guardião da Singularidade'],
  [850, 'Monarca Holográfico'],
  [900, 'Entidade Prismática'],
  [950, 'Desafiante Imortal'],
  [1000, 'Milênio Dourado'],
  [1100, 'Soberano Astral'],
  [1200, 'Arauto do Infinito'],
  [1300, 'Divindade do Deck'],
  [1400, 'Transcendente Mítico'],
  [1500, 'Deus Supremo do Cardverse'],
];

const UNIQUE_CARD_TITLES: Array<[number, string]> = [
  [1, 'Primeira Figurinha'],
  [2, 'Dupla Inicial'],
  [3, 'Trio de Partida'],
  [5, 'Mão Completa'],
  [8, 'Curioso do Álbum'],
  [10, 'Dez Descobertas'],
  [12, 'Buscador de Séries'],
  [15, 'Catalogador Ativo'],
  [18, 'Estudioso das Cartas'],
  [20, 'Vinte Relíquias'],
  [25, 'Arquivista de Néon'],
  [30, 'Caçador de Raridades'],
  [35, 'Guardião de Páginas'],
  [40, 'Colecionador Dedicado'],
  [45, 'Mapeador do Universo'],
  [50, 'Meia Centena'],
  [60, 'Curador de Elite'],
  [70, 'Sábio do Catálogo'],
  [80, 'Explorador Incansável'],
  [90, 'Detetive de Cartas'],
  [100, 'Cem Maravilhas'],
  [115, 'Museu Vivo'],
  [130, 'Mestre Arquivista'],
  [150, 'Metade do Universo'],
  [175, 'Grande Bibliotecário'],
  [200, 'Duzentas Lendas'],
  [225, 'Imperador do Álbum'],
  [250, 'Quase Onisciente'],
  [275, 'Lenda do Colecionismo'],
  [300, 'Completista Absoluto'],
];

const COPIES_TITLES: Array<[number, string]> = [
  [1, 'Portador Único'],
  [3, 'Pequeno Estoque'],
  [5, 'Acumulador Inicial'],
  [10, 'Dezena de Cartas'],
  [15, 'Bolso Cheio'],
  [20, 'Inventário Crescente'],
  [30, 'Reserva Estratégica'],
  [40, 'Cofre de Duplicatas'],
  [50, 'Cinquenta Unidades'],
  [75, 'Armazém Tático'],
  [100, 'Centena de Cópias'],
  [150, 'Senhor do Estoque'],
  [200, 'Barão das Duplicatas'],
  [300, 'Magnata das Cartas'],
  [500, 'Império do Inventário'],
];

const BATTLE_TITLES: Array<[number, string]> = [
  [1, 'Primeiro Sangue'],
  [2, 'Lutador de Rua'],
  [3, 'Trinca de Vitórias'],
  [5, 'Guerreiro da Arena'],
  [8, 'Bravura Cibernética'],
  [10, 'Dez Triunfos'],
  [15, 'Gladiador de Néon'],
  [20, 'Invicto em Treino'],
  [25, 'Estrategista Mortal'],
  [30, 'Carrasco dos Bots'],
  [40, 'Dominador de Turnos'],
  [50, 'Cinquenta Vitórias'],
  [65, 'Campeão Implacável'],
  [80, 'Senhor da Guerra'],
  [100, 'Centurião Invicto'],
  [125, 'Lenda do Combate'],
  [150, 'Fúria Holográfica'],
  [200, 'Deus da Arena'],
];

const TRADE_TITLES: Array<[number, string]> = [
  [1, 'Primeiro Acordo'],
  [2, 'Parceiro de Trocas'],
  [3, 'Negociador Ágil'],
  [5, 'Corretor de Cartas'],
  [8, 'Diplomata do Deck'],
  [10, 'Mercador Oficial'],
  [15, 'Mestre da Barganha'],
  [20, 'Traficante de Lendas'],
  [25, 'Banqueiro do Cardverse'],
  [35, 'Lobo das Trocas'],
  [50, 'Magnata do Mercado'],
  [75, 'Soberano Comercial'],
  [100, 'Lenda das Negociações'],
];

const EXTRA_PRESTIGE_NAMES: Array<{
  name: string;
  category: TitleCategory;
  req: string;
  check: (s: PlayerTitleStats) => boolean;
}> = [
  { name: 'Toque Azul', category: 'Raridade', req: 'Obter 1 carta Rara', check: (s) => s.hasRare },
  { name: 'Brilho Roxo', category: 'Raridade', req: 'Obter 1 carta Épica', check: (s) => s.hasEpic },
  { name: 'Alma Dourada', category: 'Raridade', req: 'Obter 1 carta Lendária', check: (s) => s.hasLegendary },
  { name: 'Coração Cósmico', category: 'Raridade', req: 'Obter 1 carta Mítica', check: (s) => s.hasMythic },
  { name: 'Caçador de Mitos', category: 'Raridade', req: 'Lendária + Mítica', check: (s) => s.hasLegendary && s.hasMythic },
  { name: 'Combo Completo', category: 'Raridade', req: 'Todas as raridades', check: (s) => s.hasRare && s.hasEpic && s.hasLegendary && s.hasMythic },
];

const FLAVOR_PREFIXES = [
  'Sombra', 'Raio', 'Núcleo', 'Prisma', 'Vórtice', 'Fênix', 'Dragão', 'Titã',
  'Lobo', 'Falcão', 'Espectro', 'Oráculo', 'Sentinela', 'Valquíria', 'Cavaleiro',
  'Mago', 'Alquimista', 'Guardião', 'Soberano', 'Lenda',
];
const FLAVOR_SUFFIXES = [
  'de Néon', 'Quântico', 'Solar', 'Lunar', 'Estelar', 'Cristalino', 'Carmesim',
];

function buildAll200Titles(): TitleDefinition[] {
  const list: TitleDefinition[] = [];

  for (const [lvl, name] of LEVEL_TITLES) {
    list.push({
      id: `lvl_${lvl}`,
      name,
      category: 'Nível',
      requirementLabel: `Alcançar Nível ${lvl}`,
      check: (s) => s.level >= lvl,
    });
  }

  for (const [cnt, name] of UNIQUE_CARD_TITLES) {
    list.push({
      id: `uniq_${cnt}`,
      name,
      category: 'Coleção',
      requirementLabel: `Ter ${cnt} cartas únicas`,
      check: (s) => s.uniqueCards >= cnt,
    });
  }

  for (const [cnt, name] of COPIES_TITLES) {
    list.push({
      id: `copy_${cnt}`,
      name,
      category: 'Cópias',
      requirementLabel: `Ter ${cnt} cópias no inventário`,
      check: (s) => s.totalCopies >= cnt,
    });
  }

  for (const [wins, name] of BATTLE_TITLES) {
    list.push({
      id: `win_${wins}`,
      name,
      category: 'Batalha',
      requirementLabel: `Vencer ${wins} batalhas`,
      check: (s) => s.battleWins >= wins,
    });
  }

  for (const [tr, name] of TRADE_TITLES) {
    list.push({
      id: `trade_${tr}`,
      name,
      category: 'Trocas',
      requirementLabel: `Concluir ${tr} trocas`,
      check: (s) => s.tradesCompleted >= tr,
    });
  }

  for (let i = 0; i < EXTRA_PRESTIGE_NAMES.length; i += 1) {
    const item = EXTRA_PRESTIGE_NAMES[i];
    list.push({
      id: `prestige_${i + 1}`,
      name: item.name,
      category: item.category,
      requirementLabel: item.req,
      check: item.check,
    });
  }

  // Fill up to exactly 200 distinct collector titles scaled by level/cards
  let idx = 0;
  while (list.length < 200) {
    const prefix = FLAVOR_PREFIXES[idx % FLAVOR_PREFIXES.length];
    const suffix = FLAVOR_SUFFIXES[Math.floor(idx / FLAVOR_PREFIXES.length) % FLAVOR_SUFFIXES.length];
    const tierReq = (idx + 1) * 4;
    const reqCards = Math.min(300, Math.max(1, Math.floor((idx + 1) * 2)));
    const isLevelBased = idx % 2 === 0;

    list.push({
      id: `rank_title_${idx + 1}`,
      name: `${prefix} ${suffix}`,
      category: isLevelBased ? 'Nível' : 'Coleção',
      requirementLabel: isLevelBased
        ? `Alcançar Nível ${tierReq}`
        : `Colecionar ${reqCards} cartas únicas`,
      check: isLevelBased
        ? (s) => s.level >= tierReq
        : (s) => s.uniqueCards >= reqCards,
    });
    idx += 1;
  }

  return list.slice(0, 200);
}

export const ALL_TITLES: TitleDefinition[] = buildAll200Titles();
