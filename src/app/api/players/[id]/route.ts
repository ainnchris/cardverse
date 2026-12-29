import { NextResponse } from 'next/server';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    if (!isServiceRoleConfigured()) {
      return NextResponse.json(
        { error: 'Perfis públicos requerem Supabase configurado.' },
        { status: 400 }
      );
    }

    const { id } = await context.params;
    const admin = createSupabaseAdminClient()!;

    const [
      { data: profile, error: profErr },
      { data: instances },
      { count: activeCardsCount },
      { data: achievements },
      { data: battles },
    ] = await Promise.all([
      admin
        .from('profiles')
        .select(
          'id, username, avatar_url, level, xp, active_title, showcase_card_ids, created_at'
        )
        .eq('id', id)
        .single(),
      admin
        .from('card_instances')
        .select(
          'instance_id, card_id, cards(id, code, name, description, image_url, rarity, edition, strength, speed, defense, availability, pack_eligible, created_at, updated_at)'
        )
        .eq('owner_id', id),
      admin
        .from('cards')
        .select('id', { count: 'exact', head: true })
        .eq('availability', 'active'),
      admin
        .from('player_achievements')
        .select('achievement_key, unlocked_at')
        .eq('user_id', id),
      admin
        .from('battles')
        .select('challenger_id, opponent_id, winner_side')
        .eq('status', 'finished')
        .or(`challenger_id.eq.${id},opponent_id.eq.${id}`),
    ]);

    if (profErr || !profile) {
      return NextResponse.json(
        { error: 'Jogador não encontrado.' },
        { status: 404 }
      );
    }

    const cardCounts = new Map<
      string,
      { card: Record<string, unknown>; count: number }
    >();
    for (const row of instances ?? []) {
      const c = row.cards as unknown as Record<string, unknown> | null;
      if (!c) continue;
      const existing = cardCounts.get(row.card_id);
      if (existing) {
        existing.count += 1;
      } else {
        cardCounts.set(row.card_id, { card: c, count: 1 });
      }
    }

    const ownedCards = Array.from(cardCounts.values()).map(({ card, count }) => ({
      id: String(card.id),
      code: String(card.code),
      name: String(card.name),
      description: String(card.description),
      imageUrl: String(card.image_url),
      rarity: card.rarity,
      edition: card.edition,
      stats: {
        strength: Number(card.strength),
        speed: Number(card.speed),
        defense: Number(card.defense),
      },
      availability: card.availability,
      packEligible: Boolean(card.pack_eligible),
      createdAt: String(card.created_at),
      updatedAt: String(card.updated_at),
      quantity: count,
    }));

    const wins = (battles ?? []).filter(
      (b) =>
        (b.challenger_id === id && b.winner_side === 'challenger') ||
        (b.opponent_id === id && b.winner_side === 'opponent')
    ).length;

    return NextResponse.json({
      profile: {
        id: profile.id,
        username: profile.username,
        avatarUrl: profile.avatar_url,
        level: profile.level,
        xp: Number(profile.xp),
        activeTitle: profile.active_title ?? 'Novato do Cardverse',
        showcaseCardIds: profile.showcase_card_ids ?? [],
        createdAt: profile.created_at,
      },
      stats: {
        uniqueCards: ownedCards.length,
        totalCatalog: activeCardsCount ?? 0,
        totalCopies: (instances ?? []).length,
        battleTotal: (battles ?? []).length,
        battleWins: wins,
        achievementsCount: (achievements ?? []).length,
      },
      ownedCards,
    });
  } catch (err) {
    console.error('[GET /api/players/[id]]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar perfil público.' },
      { status: 500 }
    );
  }
}
