import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { pickCardForRarity } from '@/lib/server/packs';
import { repoGrantCardInstance, repoListCards } from '@/lib/server/repository';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import type { CardDefinition, CardRarity } from '@/types/card';

export interface DailyShopSlot {
  slotIndex: number;
  itemType: 'card' | 'surprise_pack';
  title: string;
  subtitle: string;
  rarity: CardRarity;
  price: number;
  card: CardDefinition | null;
  purchased: boolean;
}

const CARD_SHOP_PRICES: Record<CardRarity, number> = {
  common: 45,
  rare: 95,
  epic: 190,
  legendary: 380,
  mythic: 750,
};

function getRotationWindow(): {
  shopKey: string;
  expiresAt: string;
} {
  const now = new Date();
  // Rotates every 12 hours (00:00 UTC and 12:00 UTC)
  const block = now.getUTCHours() < 12 ? 'A' : 'B';
  const dateStr = now.toISOString().slice(0, 10);
  const nextReset = new Date(now);
  if (block === 'A') {
    nextReset.setUTCHours(12, 0, 0, 0);
  } else {
    nextReset.setUTCDate(nextReset.getUTCDate() + 1);
    nextReset.setUTCHours(0, 0, 0, 0);
  }
  return {
    shopKey: `${dateStr}-${block}`,
    expiresAt: nextReset.toISOString(),
  };
}

function deterministicPick<T>(items: T[], seed: string, offset: number): T | null {
  if (items.length === 0) return null;
  const hash = crypto
    .createHash('sha256')
    .update(`${seed}-${offset}`)
    .digest();
  const num = hash.readUInt32BE(0);
  return items[num % items.length];
}

function buildDailySlots(
  cards: CardDefinition[],
  shopKey: string,
  purchasedSet: Set<number>
): DailyShopSlot[] {
  const active = cards.filter((c) => c.availability === 'active');
  const highRarityPool = active.filter((c) =>
    ['epic', 'legendary', 'mythic'].includes(c.rarity)
  );
  const directPool = highRarityPool.length > 0 ? highRarityPool : active;

  const cardSlot1 = deterministicPick(directPool, shopKey, 1);
  const cardSlot2 = deterministicPick(
    active.filter((c) => c.id !== cardSlot1?.id).length > 0
      ? active.filter((c) => c.id !== cardSlot1?.id)
      : active,
    shopKey,
    2
  );

  const surpriseTiers: Array<{
    rarity: CardRarity;
    title: string;
    subtitle: string;
    price: number;
  }> = [
    {
      rarity: 'epic',
      title: 'Pacote Surpresa Épico',
      subtitle: 'Contém 1 carta Épica ou superior garantida!',
      price: 165,
    },
    {
      rarity: 'legendary',
      title: 'Pacote Surpresa Lendário',
      subtitle: 'Contém 1 carta Lendária ou Mítica garantida!',
      price: 340,
    },
    {
      rarity: 'mythic',
      title: 'Pacote Surpresa Mítico',
      subtitle: 'Raridade máxima! Carta Mítica garantida (ou maior disponível).',
      price: 680,
    },
  ];

  const packA = deterministicPick(surpriseTiers, shopKey, 3) ?? surpriseTiers[0];
  const packB =
    deterministicPick(
      surpriseTiers.filter((t) => t.rarity !== packA.rarity),
      shopKey,
      4
    ) ?? surpriseTiers[1];

  const slots: DailyShopSlot[] = [
    {
      slotIndex: 0,
      itemType: 'surprise_pack',
      title: packA.title,
      subtitle: packA.subtitle,
      rarity: packA.rarity,
      price: packA.price,
      card: null,
      purchased: purchasedSet.has(0),
    },
    {
      slotIndex: 1,
      itemType: 'surprise_pack',
      title: packB.title,
      subtitle: packB.subtitle,
      rarity: packB.rarity,
      price: packB.price,
      card: null,
      purchased: purchasedSet.has(1),
    },
  ];

  if (cardSlot1) {
    slots.push({
      slotIndex: 2,
      itemType: 'card',
      title: cardSlot1.name,
      subtitle: 'Carta em Destaque',
      rarity: cardSlot1.rarity,
      price: CARD_SHOP_PRICES[cardSlot1.rarity],
      card: cardSlot1,
      purchased: purchasedSet.has(2),
    });
  }

  if (cardSlot2) {
    slots.push({
      slotIndex: 3,
      itemType: 'card',
      title: cardSlot2.name,
      subtitle: 'Oferta Rotativa',
      rarity: cardSlot2.rarity,
      price: CARD_SHOP_PRICES[cardSlot2.rarity],
      card: cardSlot2,
      purchased: purchasedSet.has(3),
    });
  }

  return slots;
}

async function getOrCreateFixedShopSlots(
  cards: CardDefinition[],
  shopKey: string,
  expiresAt: string,
  purchasedSet: Set<number>
): Promise<DailyShopSlot[]> {
  if (!isServiceRoleConfigured()) {
    return buildDailySlots(cards, shopKey, purchasedSet);
  }

  const admin = createSupabaseAdminClient()!;
  const { data: existing } = await admin
    .from('daily_shop_rotations')
    .select('slots')
    .eq('shop_key', shopKey)
    .maybeSingle();

  if (existing?.slots && Array.isArray(existing.slots)) {
    const liveCardMap = new Map(cards.map((c) => [c.id, c]));
    const fresh = buildDailySlots(cards, shopKey, purchasedSet);
    const stored = existing.slots as DailyShopSlot[];
    return stored.flatMap((s) => {
      if (s.itemType === 'card' && s.card?.id && liveCardMap.get(s.card.id)?.availability !== 'active') {
        const sub = fresh.find((f) => f.itemType === 'card' && !stored.some((o) => o.card?.id === f.card?.id));
        return sub ? [{ ...sub, slotIndex: s.slotIndex, purchased: purchasedSet.has(s.slotIndex) }] : [];
      }
      return [s];
    }).map((s) => {
      if (s.itemType === 'card' && s.card?.id) {
        const liveCard = liveCardMap.get(s.card.id);
        if (liveCard) {
          return {
            ...s,
            title: liveCard.name,
            rarity: liveCard.rarity,
            price: CARD_SHOP_PRICES[liveCard.rarity],
            card: liveCard,
            purchased: purchasedSet.has(s.slotIndex),
          };
        }
      }
      return {
        ...s,
        purchased: purchasedSet.has(s.slotIndex),
      };
    });
  }

  const generated = buildDailySlots(cards, shopKey, new Set());
  await admin.from('daily_shop_rotations').upsert(
    {
      shop_key: shopKey,
      slots: generated,
      expires_at: expiresAt,
    },
    { onConflict: 'shop_key' }
  );

  return generated.map((s) => ({
    ...s,
    purchased: purchasedSet.has(s.slotIndex),
  }));
}

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    const catalog = await repoListCards(false);
    const { shopKey, expiresAt } = getRotationWindow();

    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json({
        authenticated: Boolean(auth.profile),
        shopKey,
        expiresAt,
        crystals: 0,
        slots: buildDailySlots(catalog.cards, shopKey, new Set()),
      });
    }

    const admin = createSupabaseAdminClient()!;
    const [{ data: profile }, { data: purchases }] = await Promise.all([
      admin
        .from('profiles')
        .select('crystals')
        .eq('id', auth.profile.id)
        .single(),
      admin
        .from('daily_shop_purchases')
        .select('slot_index')
        .eq('user_id', auth.profile.id)
        .eq('shop_date', shopKey),
    ]);

    const purchasedSet = new Set(
      (purchases ?? []).map((p) => Number(p.slot_index))
    );

    return NextResponse.json({
      authenticated: true,
      shopKey,
      expiresAt,
      crystals: Number(profile?.crystals ?? 0),
      slots: await getOrCreateFixedShopSlots(
        catalog.cards,
        shopKey,
        expiresAt,
        purchasedSet
      ),
    });
  } catch (err) {
    console.error('[GET /api/shop]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar a Loja Diária.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para comprar na Loja Diária.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const slotIndex = Number(body.slotIndex);
    if (![0, 1, 2, 3].includes(slotIndex)) {
      return NextResponse.json({ error: 'Slot inválido.' }, { status: 400 });
    }

    const catalog = await repoListCards(false);
    const { shopKey, expiresAt } = getRotationWindow();
    const slots = await getOrCreateFixedShopSlots(
      catalog.cards,
      shopKey,
      expiresAt,
      new Set()
    );
    const slot = slots.find((s) => s.slotIndex === slotIndex);

    if (!slot) {
      return NextResponse.json(
        { error: 'Item não disponível nesta rotação.' },
        { status: 404 }
      );
    }

    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    // Deduct crystals atomically
    const { data: profile } = await admin
      .from('profiles')
      .select('crystals')
      .eq('id', userId)
      .single();

    const currentCrystals = Number(profile?.crystals ?? 0);
    if (currentCrystals < slot.price) {
      return NextResponse.json(
        {
          error: `Cristais insuficientes. Necessário: ${slot.price} Cristais (você tem ${currentCrystals}).`,
        },
        { status: 400 }
      );
    }

    const { error: buyInsertErr } = await admin
      .from('daily_shop_purchases')
      .insert({
        user_id: userId,
        shop_date: shopKey,
        slot_index: slotIndex,
        item_type: slot.itemType,
        price: slot.price,
      });

    if (buyInsertErr) {
      return NextResponse.json(
        { error: 'Você já comprou este item nesta rotação da loja.' },
        { status: 400 }
      );
    }

    const nextCrystals = currentCrystals - slot.price;
    await admin
      .from('profiles')
      .update({ crystals: nextCrystals, updated_at: new Date().toISOString() })
      .eq('id', userId);

    const grantedCard =
      slot.itemType === 'card' && slot.card
        ? slot.card
        : pickCardForRarity(catalog.cards, slot.rarity);

    const instance = await repoGrantCardInstance(
      grantedCard.id,
      userId,
      'event',
      `Loja Diária (${slot.title})`
    );

    return NextResponse.json({
      ok: true,
      crystals: nextCrystals,
      grantedCard,
      instanceId: instance.instanceId,
    });
  } catch (err) {
    console.error('[POST /api/shop]', err);
    return NextResponse.json(
      { error: 'Erro ao realizar compra na Loja Diária.' },
      { status: 500 }
    );
  }
}
