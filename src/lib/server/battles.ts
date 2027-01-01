import crypto from 'node:crypto';
import { computeLevelProgress, countNewMilestonePacks } from '@/lib/progression';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import type { CardDefinition } from '@/types/card';

export type BattleAttribute = 'strength' | 'speed' | 'defense';
export type BotDifficulty = 'easy' | 'medium' | 'hard';

export interface BattleCardSnapshot {
  cardId: string;
  code: string;
  name: string;
  imageUrl: string;
  rarity: CardDefinition['rarity'];
  strength: number;
  speed: number;
  defense: number;
}

export interface BattleRoundResult {
  round: number;
  attribute: BattleAttribute;
  challengerCard: BattleCardSnapshot;
  opponentCard: BattleCardSnapshot;
  challengerValue: number;
  opponentValue: number;
  winnerSide: 'challenger' | 'opponent' | 'draw';
}

/** XP máximo ganho contra bots a cada 24 horas. */
export const BOT_DAILY_XP = 300;

export const BATTLE_CRYSTALS = {
  easy: { win: 5, loss: 1 }, medium: { win: 10, loss: 2 }, hard: { win: 20, loss: 4 }, pvp: { win: 40, loss: 10 },
};

export const BATTLE_XP_REWARDS = {
  bot: {
    easy: { win: 15, loss: 5 },
    medium: { win: 25, loss: 10 },
    hard: { win: 40, loss: 15 },
  },
  pvp: {
    win: 220,
    loss: 80,
  },
} as const;

export function toBattleSnapshot(card: CardDefinition): BattleCardSnapshot {
  return {
    cardId: card.id,
    code: card.code,
    name: card.name,
    imageUrl: card.imageUrl,
    rarity: card.rarity,
    strength: card.stats.strength,
    speed: card.stats.speed,
    defense: card.stats.defense,
  };
}

/**
 * Picks 3 cards for a bot scaled by difficulty.
 * Falls back gracefully when catalog has few cards.
 */
export function buildBotDeck(
  pool: CardDefinition[],
  difficulty: BotDifficulty
): BattleCardSnapshot[] {
  if (pool.length === 0) return [];

  const sorted = [...pool].sort((a, b) => {
    const sumA = a.stats.strength + a.stats.speed + a.stats.defense;
    const sumB = b.stats.strength + b.stats.speed + b.stats.defense;
    return sumA - sumB;
  });

  const third = Math.max(1, Math.floor(sorted.length / 3));
  let bucket = sorted;
  if (difficulty === 'easy') {
    bucket = sorted.slice(0, Math.max(3, third));
  } else if (difficulty === 'medium') {
    bucket = sorted.slice(
      Math.max(0, Math.floor(sorted.length * 0.2)),
      Math.max(3, Math.ceil(sorted.length * 0.8))
    );
  } else {
    bucket = sorted.slice(Math.max(0, sorted.length - Math.max(3, third)));
  }

  const deck: BattleCardSnapshot[] = [];
  for (let i = 0; i < 3; i += 1) {
    const chosen = bucket[crypto.randomInt(0, bucket.length)];
    deck.push(toBattleSnapshot(chosen));
  }
  return deck;
}

/**
 * Smart bot card selection considering the chosen attribute and remaining cards.
 */
export function chooseBotCardIndex(
  botDeck: BattleCardSnapshot[],
  usedIndices: Set<number>,
  attribute: BattleAttribute,
  difficulty: BotDifficulty
): number {
  const available = botDeck
    .map((card, idx) => ({ card, idx }))
    .filter((item) => !usedIndices.has(item.idx));

  if (available.length === 0) return 0;

  if (difficulty === 'easy') {
    return available[crypto.randomInt(0, available.length)].idx;
  }

  const ranked = [...available].sort(
    (a, b) => b.card[attribute] - a.card[attribute]
  );

  if (difficulty === 'hard') {
    return ranked[0].idx;
  }

  // Medium: 65% chance of picking the strongest card for the attribute
  return crypto.randomInt(0, 100) < 65
    ? ranked[0].idx
    : available[crypto.randomInt(0, available.length)].idx;
}

/**
 * Server-side XP grant + level-up + automatic 3-level milestone pack award.
 */
export async function awardPlayerXp(userId: string, xpGain: number): Promise<{
  newLevel: number;
  newXp: number;
  packsEarned: number;
}> {
  if (!isServiceRoleConfigured() || xpGain <= 0) {
    return { newLevel: 1, newXp: 0, packsEarned: 0 };
  }

  const admin = createSupabaseAdminClient()!;
  const { data: profile } = await admin
    .from('profiles')
    .select('xp, highest_rewarded_level, unopened_packs')
    .eq('id', userId)
    .single();

  if (!profile) return { newLevel: 1, newXp: 0, packsEarned: 0 };

  const nextXp = Number(profile.xp ?? 0) + xpGain;
  const prog = computeLevelProgress(nextXp);
  const prevRewarded = Number(profile.highest_rewarded_level ?? 1);
  const packsEarned = countNewMilestonePacks(prevRewarded, prog.level);
  const nextPacks = Number(profile.unopened_packs ?? 0) + packsEarned;

  await admin
    .from('profiles')
    .update({
      xp: nextXp,
      level: prog.level,
      highest_rewarded_level: Math.max(prevRewarded, prog.level),
      unopened_packs: nextPacks,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  return {
    newLevel: prog.level,
    newXp: nextXp,
    packsEarned,
  };
}
