import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import type { CardRarity } from '@/types/card';

const DEFAULT_SYSTEM_PM: Record<CardRarity, number> = {
  common: 10,
  rare: 25,
  epic: 60,
  legendary: 150,
  mythic: 400,
};

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para gerenciar duplicatas.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const action = body.action as 'fuse_prestige' | 'mass_decompose';
    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    // 1. Fusion: 3 non-prestige unlocked copies of the same card -> 1 Prestige copy (+15 bonus stats)
    if (action === 'fuse_prestige') {
      const cardId = typeof body.cardId === 'string' ? body.cardId : '';
      if (!cardId) {
        return NextResponse.json(
          { error: 'ID da carta é obrigatório.' },
          { status: 400 }
        );
      }

      const { data: copies } = await admin
        .from('card_instances')
        .select('instance_id')
        .eq('owner_id', userId)
        .eq('card_id', cardId)
        .eq('is_prestige', false)
        .is('locked_in_trade_id', null)
        .limit(3);

      if (!copies || copies.length < 3) {
        return NextResponse.json(
          {
            error:
              'Você precisa de pelo menos 3 cópias livres (não-Prestige) da mesma carta para fundir.',
          },
          { status: 400 }
        );
      }

      const idsToConsume = copies.slice(0, 3).map((c) => c.instance_id);
      const { error: delErr } = await admin
        .from('card_instances')
        .delete()
        .in('instance_id', idsToConsume)
        .eq('owner_id', userId);

      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 400 });
      }

      const newInstanceId = crypto.randomUUID();
      const now = new Date().toISOString();

      const { error: insErr } = await admin.from('card_instances').insert({
        instance_id: newInstanceId,
        card_id: cardId,
        owner_id: userId,
        obtained_at: now,
        source: 'event',
        origin_label: 'Fusão Prestige (3x)',
        is_prestige: true,
        upgrade_level: 1,
        bonus_strength: 15,
        bonus_speed: 15,
        bonus_defense: 15,
      });

      if (insErr) {
        return NextResponse.json({ error: insErr.message }, { status: 400 });
      }

      await admin.from('card_provenance').insert({
        instance_id: newInstanceId,
        timestamp: now,
        action: 'minted',
        from_user_id: null,
        to_user_id: userId,
        source: 'event',
        note: 'Fusão Prestige de 3 cópias (+15 em todos os atributos)',
      });

      return NextResponse.json({ ok: true, instanceId: newInstanceId });
    }

    // 2. Mass Decompose: keep 1 copy of each card, recycle all excess unlocked non-prestige copies into Upgrade Points
    if (action === 'mass_decompose') {
      const targetRarity = body.rarity as CardRarity | 'all';

      const [{ data: instRows }, { data: settingRow }] = await Promise.all([
        admin
          .from('card_instances')
          .select('instance_id, card_id, is_prestige, locked_in_trade_id, cards(rarity)')
          .eq('owner_id', userId)
          .eq('is_prestige', false)
          .is('locked_in_trade_id', null)
          .order('obtained_at', { ascending: true }),
        admin
          .from('game_settings')
          .select('value')
          .eq('key', 'economy_values')
          .maybeSingle(),
      ]);

      const systemSell =
        (settingRow?.value as { systemSell?: Record<CardRarity, { upgrade_points: number }> } | null)
          ?.systemSell ?? null;

      const byCard = new Map<string, Array<{ instance_id: string; rarity: CardRarity }>>();
      for (const row of instRows ?? []) {
        const cardObj = row.cards as unknown as { rarity?: CardRarity } | null;
        const rarity: CardRarity = cardObj?.rarity ?? 'common';
        if (targetRarity !== 'all' && rarity !== targetRarity) continue;

        const list = byCard.get(row.card_id) ?? [];
        list.push({ instance_id: row.instance_id, rarity });
        byCard.set(row.card_id, list);
      }

      const idsToDelete: string[] = [];
      let totalPoints = 0;

      for (const list of byCard.values()) {
        if (list.length <= 1) continue;
        // Keep index 0, recycle the rest
        for (let i = 1; i < list.length; i += 1) {
          idsToDelete.push(list[i].instance_id);
          const r = list[i].rarity;
          const pts = systemSell?.[r]?.upgrade_points ?? DEFAULT_SYSTEM_PM[r];
          totalPoints += pts;
        }
      }

      if (idsToDelete.length === 0) {
        return NextResponse.json(
          { error: 'Nenhuma duplicata excedente encontrada para reciclar.' },
          { status: 400 }
        );
      }

      const { error: delErr } = await admin
        .from('card_instances')
        .delete()
        .in('instance_id', idsToDelete)
        .eq('owner_id', userId);

      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 400 });
      }

      const { data: prof } = await admin
        .from('profiles')
        .select('upgrade_points')
        .eq('id', userId)
        .single();

      const nextPoints = Number(prof?.upgrade_points ?? 0) + totalPoints;
      await admin
        .from('profiles')
        .update({ upgrade_points: nextPoints })
        .eq('id', userId);

      return NextResponse.json({
        ok: true,
        recycledCount: idsToDelete.length,
        pointsEarned: totalPoints,
        upgradePoints: nextPoints,
      });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/inventory/duplicates]', err);
    return NextResponse.json(
      { error: 'Erro ao processar duplicatas.' },
      { status: 500 }
    );
  }
}
