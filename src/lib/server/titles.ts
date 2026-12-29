import { ALL_TITLES, type PlayerTitleStats } from '@/lib/titles';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { isServiceRoleConfigured } from '@/lib/supabase/config';

export async function getPlayerTitleStats(userId: string): Promise<PlayerTitleStats> {
  if (!isServiceRoleConfigured()) {
    return {
      level: 1,
      uniqueCards: 0,
      totalCopies: 0,
      battleWins: 0,
      tradesCompleted: 0,
      hasRare: false,
      hasEpic: false,
      hasLegendary: false,
      hasMythic: false,
    };
  }

  const admin = createSupabaseAdminClient()!;
  const [{ data: profile }, { data: instances }, { count: tradesCount }, { data: battles }] =
    await Promise.all([
      admin.from('profiles').select('level').eq('id', userId).single(),
      admin
        .from('card_instances')
        .select('card_id, cards(rarity)')
        .eq('owner_id', userId),
      admin
        .from('trades')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'accepted')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`),
      admin
        .from('battles')
        .select('challenger_id, opponent_id, winner_side')
        .eq('status', 'finished')
        .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`),
    ]);

  const uniqueSet = new Set<string>();
  const raritySet = new Set<string>();
  for (const row of instances ?? []) {
    uniqueSet.add(row.card_id);
    const c = row.cards as unknown as { rarity?: string } | null;
    if (c?.rarity) raritySet.add(c.rarity);
  }

  const wins = (battles ?? []).filter(
    (b) =>
      (b.challenger_id === userId && b.winner_side === 'challenger') ||
      (b.opponent_id === userId && b.winner_side === 'opponent')
  ).length;

  return {
    level: Number(profile?.level ?? 1),
    uniqueCards: uniqueSet.size,
    totalCopies: (instances ?? []).length,
    battleWins: wins,
    tradesCompleted: tradesCount ?? 0,
    hasRare: raritySet.has('rare'),
    hasEpic: raritySet.has('epic'),
    hasLegendary: raritySet.has('legendary'),
    hasMythic: raritySet.has('mythic'),
  };
}

export async function getPlayerTitlesWithStatus(userId: string) {
  const stats = await getPlayerTitleStats(userId);
  return {
    stats,
    titles: ALL_TITLES.map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      requirementLabel: t.requirementLabel,
      unlocked: t.check(stats),
    })),
  };
}
