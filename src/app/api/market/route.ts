import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { awardPlayerXp } from '@/lib/server/battles';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import type { CardRarity } from '@/types/card';

const SYSTEM_SELL_VALUES: Record<CardRarity, { upgrade_points: number; xp: number }> = {
  common: { upgrade_points: 10, xp: 25 },
  rare: { upgrade_points: 25, xp: 65 },
  epic: { upgrade_points: 60, xp: 160 },
  legendary: { upgrade_points: 150, xp: 400 },
  mythic: { upgrade_points: 400, xp: 1000 },
};

const MARKET_LISTING_VALUES: Record<CardRarity, { upgrade_points: number; xp: number }> = {
  common: { upgrade_points: 18, xp: 40 },
  rare: { upgrade_points: 45, xp: 110 },
  epic: { upgrade_points: 110, xp: 260 },
  legendary: { upgrade_points: 260, xp: 650 },
  mythic: { upgrade_points: 650, xp: 1600 },
};

export async function GET() {
  try {
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({
        listings: [],
        upgradePoints: 0,
        systemValues: SYSTEM_SELL_VALUES,
        marketValues: MARKET_LISTING_VALUES,
      });
    }

    const auth = await getCurrentAuthContext();
    const admin = createSupabaseAdminClient()!;

    const [{ data: listings, error }, profileRes] = await Promise.all([
      admin
        .from('market_listings')
        .select(
          '*, cards(id, code, name, image_url, rarity, edition, strength, speed, defense), profiles!market_listings_seller_id_fkey(id, username, avatar_url, level)'
        )
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(60),
      auth.profile
        ? admin
            .from('profiles')
            .select('upgrade_points, xp, level')
            .eq('id', auth.profile.id)
            .single()
        : Promise.resolve({ data: null }),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      listings: listings ?? [],
      currentUserId: auth.profile?.id ?? null,
      upgradePoints: Number(profileRes.data?.upgrade_points ?? 0),
      xp: Number(profileRes.data?.xp ?? 0),
      systemValues: SYSTEM_SELL_VALUES,
      marketValues: MARKET_LISTING_VALUES,
    });
  } catch (err) {
    console.error('[GET /api/market]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar o Mercado Global.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para usar o Mercado Global.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const action = body.action as
      | 'list'
      | 'buy'
      | 'cancel'
      | 'sell_system';
    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    // 1. Sell directly to System for instant Upgrade Points or XP
    if (action === 'sell_system') {
      const instanceId =
        typeof body.instanceId === 'string' ? body.instanceId : '';
      const currencyType =
        body.currencyType === 'xp' ? 'xp' : 'upgrade_points';

      const { data: inst } = await admin
        .from('card_instances')
        .select('instance_id, owner_id, locked_in_trade_id, cards(rarity)')
        .eq('instance_id', instanceId)
        .single();

      if (!inst || inst.owner_id !== userId) {
        return NextResponse.json(
          { error: 'Carta não encontrada no seu inventário.' },
          { status: 404 }
        );
      }
      if (inst.locked_in_trade_id) {
        return NextResponse.json(
          { error: 'Esta carta está bloqueada em uma negociação.' },
          { status: 400 }
        );
      }

      const cardObj = inst.cards as unknown as { rarity?: CardRarity } | null;
      const rarity: CardRarity = cardObj?.rarity ?? 'common';
      const reward = SYSTEM_SELL_VALUES[rarity][currencyType];

      // Delete the recycled instance
      const { error: delErr } = await admin
        .from('card_instances')
        .delete()
        .eq('instance_id', instanceId)
        .eq('owner_id', userId);

      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 400 });
      }

      if (currencyType === 'xp') {
        const res = await awardPlayerXp(userId, reward);
        return NextResponse.json({
          ok: true,
          reward,
          currencyType,
          levelResult: res,
        });
      }

      const { data: prof } = await admin
        .from('profiles')
        .select('upgrade_points')
        .eq('id', userId)
        .single();
      const nextPts = Number(prof?.upgrade_points ?? 0) + reward;
      await admin
        .from('profiles')
        .update({ upgrade_points: nextPts })
        .eq('id', userId);

      return NextResponse.json({
        ok: true,
        reward,
        currencyType,
        upgradePoints: nextPts,
      });
    }

    // 2. List a card on the Global Market (fixed price calculated by card rarity on server)
    if (action === 'list') {
      const instanceId =
        typeof body.instanceId === 'string' ? body.instanceId : '';
      const currencyType =
        body.currencyType === 'xp' ? 'xp' : 'upgrade_points';

      const { data: inst } = await admin
        .from('card_instances')
        .select('instance_id, card_id, owner_id, locked_in_trade_id, cards(rarity)')
        .eq('instance_id', instanceId)
        .single();

      if (!inst || inst.owner_id !== userId) {
        return NextResponse.json(
          { error: 'Carta não pertence a você.' },
          { status: 403 }
        );
      }
      if (inst.locked_in_trade_id) {
        return NextResponse.json(
          { error: 'Esta carta já está reservada em uma troca ou anúncio.' },
          { status: 400 }
        );
      }

      const cardObj = inst.cards as unknown as { rarity?: CardRarity } | null;
      const rarity: CardRarity = cardObj?.rarity ?? 'common';
      const price = MARKET_LISTING_VALUES[rarity][currencyType];

      const { data: listing, error: insErr } = await admin
        .from('market_listings')
        .insert({
          seller_id: userId,
          instance_id: instanceId,
          card_id: inst.card_id,
          currency_type: currencyType,
          price,
          status: 'active',
        })
        .select('*')
        .single();

      if (insErr || !listing) {
        return NextResponse.json(
          { error: insErr?.message ?? 'Erro ao anunciar carta.' },
          { status: 400 }
        );
      }

      await admin
        .from('card_instances')
        .update({ locked_in_trade_id: listing.id })
        .eq('instance_id', instanceId);

      return NextResponse.json({ listing }, { status: 201 });
    }

    // 3. Buy a listing atomically
    if (action === 'buy') {
      const listingId =
        typeof body.listingId === 'string' ? body.listingId : '';
      const { error } = await admin.rpc('buy_market_listing_atomic', {
        p_listing_id: listingId,
        p_buyer_id: userId,
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    // 4. Cancel own listing
    if (action === 'cancel') {
      const listingId =
        typeof body.listingId === 'string' ? body.listingId : '';
      const { data: listing } = await admin
        .from('market_listings')
        .select('*')
        .eq('id', listingId)
        .single();

      if (!listing || listing.seller_id !== userId || listing.status !== 'active') {
        return NextResponse.json(
          { error: 'Anúncio não pode ser cancelado.' },
          { status: 400 }
        );
      }

      await admin
        .from('card_instances')
        .update({ locked_in_trade_id: null })
        .eq('instance_id', listing.instance_id);

      await admin
        .from('market_listings')
        .update({ status: 'cancelled' })
        .eq('id', listingId);

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/market]', err);
    return NextResponse.json(
      { error: 'Erro ao processar operação no mercado.' },
      { status: 500 }
    );
  }
}
