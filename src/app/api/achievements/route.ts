import { NextResponse } from 'next/server';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { awardPlayerXp } from '@/lib/server/battles';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json({
        achievements: ACHIEVEMENTS.map((a) => ({
          ...a,
          unlocked: false,
          unlockedAt: null,
        })),
      });
    }

    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    const [
      { data: instances },
      { count: activeCardCount },
      { count: acceptedTrades },
      { data: battles },
      { data: unlockedRows },
    ] = await Promise.all([
      admin
        .from('card_instances')
        .select('card_id, cards(rarity)')
        .eq('owner_id', userId),
      admin
        .from('cards')
        .select('id', { count: 'exact', head: true })
        .eq('availability', 'active'),
      admin
        .from('trades')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'accepted')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`),
      admin
        .from('battles')
        .select('challenger_id, opponent_id, winner_side, status')
        .eq('status', 'finished')
        .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`),
      admin
        .from('player_achievements')
        .select('achievement_key, unlocked_at')
        .eq('user_id', userId),
    ]);

    const uniqueCardIds = new Set((instances ?? []).map((i) => i.card_id));
    const raritiesOwned = new Set(
      (instances ?? [])
        .map((i) => {
          const cardObj = i.cards as unknown as { rarity?: string } | null;
          return cardObj?.rarity;
        })
        .filter(Boolean)
    );

    const totalActive = activeCardCount ?? 0;
    const pct = totalActive > 0 ? (uniqueCardIds.size / totalActive) * 100 : 0;
    const finishedBattles = battles ?? [];
    const wins = finishedBattles.filter(
      (b) =>
        (b.challenger_id === userId && b.winner_side === 'challenger') ||
        (b.opponent_id === userId && b.winner_side === 'opponent')
    ).length;

    const earnedKeys = new Set<string>();
    if (uniqueCardIds.size >= 1) earnedKeys.add('first_card');
    if (uniqueCardIds.size >= 10) earnedKeys.add('cards_10');
    if (uniqueCardIds.size >= 50) earnedKeys.add('cards_50');
    if (totalActive >= 10 && pct >= 50) earnedKeys.add('pct_50');
    if (totalActive >= 10 && pct >= 100) earnedKeys.add('pct_100');
    if (raritiesOwned.has('epic')) earnedKeys.add('first_epic');
    if (raritiesOwned.has('legendary')) earnedKeys.add('first_legendary');
    if (raritiesOwned.has('mythic')) earnedKeys.add('first_mythic');
    if ((acceptedTrades ?? 0) >= 1) earnedKeys.add('first_trade');
    if ((acceptedTrades ?? 0) >= 10) earnedKeys.add('trades_10');
    if (finishedBattles.length >= 1) earnedKeys.add('first_battle');
    if (wins >= 1) earnedKeys.add('first_win');
    if (wins >= 10) earnedKeys.add('wins_10');

    const unlockedMap = new Map(
      (unlockedRows ?? []).map((r) => [r.achievement_key, r.unlocked_at])
    );

    // Auto-unlock newly satisfied achievements atomically
    let bonusXp = 0;
    for (const def of ACHIEVEMENTS) {
      if (earnedKeys.has(def.key) && !unlockedMap.has(def.key)) {
        const { error: insErr } = await admin
          .from('player_achievements')
          .insert({ user_id: userId, achievement_key: def.key });
        if (!insErr) {
          unlockedMap.set(def.key, new Date().toISOString());
          bonusXp += def.xpReward;
        }
      }
    }

    if (bonusXp > 0) {
      await awardPlayerXp(userId, bonusXp);
    }

    return NextResponse.json({
      achievements: ACHIEVEMENTS.map((def) => ({
        ...def,
        unlocked: unlockedMap.has(def.key),
        unlockedAt: unlockedMap.get(def.key) ?? null,
      })),
    });
  } catch (err) {
    console.error('[GET /api/achievements]', err);
    return NextResponse.json(
      { error: 'Falha ao verificar conquistas.' },
      { status: 500 }
    );
  }
}
