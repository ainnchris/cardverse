export type PackTierId = 'starter' | 'earned' | 'basic' | 'advanced' | 'elite';

export interface PackTierConfig {
  id: PackTierId;
  name: string;
  description: string;
  minLevel: number;
  spinCost: number;
  crystalCost: number;
  rarityWeights: Record<'common' | 'rare' | 'epic' | 'legendary' | 'mythic', number>;
}

export const PACK_TIERS: Record<'basic' | 'advanced' | 'elite', PackTierConfig> = {
  basic: {
    id: 'basic',
    name: 'Pacote Explorador',
    description: 'Pacote padrão para caçar cartas Comuns, Raras e chance de Épicas.',
    minLevel: 1,
    spinCost: 1,
    crystalCost: 60,
    rarityWeights: { common: 60, rare: 25, epic: 10, legendary: 4, mythic: 1 },
  },
  advanced: {
    id: 'advanced',
    name: 'Pacote Veterano',
    description: 'Chances ampliadas de cartas Raras, Épicas e Lendárias.',
    minLevel: 5,
    spinCost: 2,
    crystalCost: 150,
    rarityWeights: { common: 25, rare: 42, epic: 22, legendary: 9, mythic: 2 },
  },
  elite: {
    id: 'elite',
    name: 'Pacote Supremo',
    description: 'Focado em Épicas, Lendárias e Míticas para colecionadores avançados.',
    minLevel: 15,
    spinCost: 4,
    crystalCost: 340,
    rarityWeights: { common: 0, rare: 25, epic: 45, legendary: 22, mythic: 8 },
  },
};

export const DAILY_REWARD = {
  spins: 2,
  crystals: 80,
};
