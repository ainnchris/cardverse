import type { CardRarity } from '@/types/card';

export const MAX_LEVEL = 5;
export const STEP = 3;
/** Teto de cada atributo por raridade (só alcançado no nível 5). */
export const CAP: Record<CardRarity, number> = { common: 45, rare: 60, epic: 75, legendary: 90, mythic: 100 };

/** Carta nasce abaixo do teto, para sempre valer a pena evoluir. */
export const baseStat = (value: number, rarity: CardRarity) => Math.min(value, CAP[rarity] - MAX_LEVEL * STEP);
export const boostedStat = (value: number, rarity: CardRarity, bonus: number) => Math.min(CAP[rarity], value + bonus);

/** Soma máxima dos três atributos base, por raridade. */
export const BUDGET: Record<CardRarity, number> = { common: 75, rare: 100, epic: 135, legendary: 170, mythic: 200 };

/** Respeita o teto por atributo e, se a soma passar do orçamento, reduz na mesma proporção. */
export function balanceStats(s: { strength: number; speed: number; defense: number }, rarity: CardRarity) {
  const v = [s.strength, s.speed, s.defense].map((n) => baseStat(n, rarity));
  const total = v[0] + v[1] + v[2];
  const k = total > BUDGET[rarity] ? BUDGET[rarity] / total : 1;
  const [strength, speed, defense] = v.map((n) => Math.max(1, Math.floor(n * k)));
  return { strength, speed, defense };
}
