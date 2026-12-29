export interface AchievementDef {
  key: string;
  category: 'Colecionador' | 'Sorte Grande' | 'Social' | 'Batalhador';
  title: string;
  description: string;
  xpReward: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    key: 'first_card',
    category: 'Colecionador',
    title: 'Primeiro Passo',
    description: 'Obter sua primeira carta no Cardverse.',
    xpReward: 25,
  },
  {
    key: 'cards_10',
    category: 'Colecionador',
    title: 'Caçador Iniciante',
    description: 'Colecionar 10 cartas diferentes.',
    xpReward: 75,
  },
  {
    key: 'cards_50',
    category: 'Colecionador',
    title: 'Mestre do Álbum',
    description: 'Colecionar 50 cartas diferentes.',
    xpReward: 250,
  },
  {
    key: 'pct_50',
    category: 'Colecionador',
    title: 'Meio Caminho',
    description: 'Completar 50% do catálogo ativo.',
    xpReward: 200,
  },
  {
    key: 'pct_100',
    category: 'Colecionador',
    title: 'Coleção Completa',
    description: 'Completar 100% do catálogo ativo.',
    xpReward: 1000,
  },
  {
    key: 'first_epic',
    category: 'Sorte Grande',
    title: 'Brilho Prismático',
    description: 'Conseguir sua primeira carta Épica.',
    xpReward: 50,
  },
  {
    key: 'first_legendary',
    category: 'Sorte Grande',
    title: 'Aura Dourada',
    description: 'Conseguir sua primeira carta Lendária.',
    xpReward: 120,
  },
  {
    key: 'first_mythic',
    category: 'Sorte Grande',
    title: 'Anomalia Cósmica',
    description: 'Conseguir sua primeira carta Mítica.',
    xpReward: 300,
  },
  {
    key: 'first_trade',
    category: 'Social',
    title: 'Negociante',
    description: 'Concluir sua primeira troca com outro jogador.',
    xpReward: 60,
  },
  {
    key: 'trades_10',
    category: 'Social',
    title: 'Mercador do Cardverse',
    description: 'Concluir 10 trocas com outros jogadores.',
    xpReward: 0,
  },
  {
    key: 'first_battle',
    category: 'Batalhador',
    title: 'Primeiro Duelo',
    description: 'Participar da sua primeira batalha.',
    xpReward: 30,
  },
  {
    key: 'first_win',
    category: 'Batalhador',
    title: 'Primeira Vitória',
    description: 'Vencer sua primeira batalha.',
    xpReward: 60,
  },
  {
    key: 'wins_10',
    category: 'Batalhador',
    title: 'Veterano da Arena',
    description: 'Vencer 10 batalhas.',
    xpReward: 0,
  },
];
