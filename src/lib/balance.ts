import type { CardRarity } from '@/types/card';

export const MAX_LEVEL = 5;
export const STEP = 3;
/** Teto de cada atributo por raridade (só alcançado no nível 5). */
export const CAP: Record<CardRarity, number> = { common: 45, rare: 60, epic: 75, legendary: 90, mythic: 100 };

/** Carta nasce abaixo do teto, para sempre valer a pena evoluir. */
export const baseStat = (value: number, rarity: CardRarity) => Math.min(value, CAP[rarity] - MAX_LEVEL * STEP);
export const boostedStat = (value: number, rarity: CardRarity, bonus: number) => Math.min(CAP[rarity], value + bonus);
