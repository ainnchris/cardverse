import { NextResponse } from 'next/server';
import { requireAdminAccess } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    if (!isServiceRoleConfigured()) {
      return NextResponse.json({
        economy: {
          totalPlayers: 0,
          totalCrystals: 0,
          totalUpgradePoints: 0,
          totalXp: 0,
          totalInstances: 0,
          rarityCirculation: {},
        },
        rarityConfigs: [],
        economyValues: null,
        logs: [],
      });
    }

    const admin = createSupabaseAdminClient()!;

    const [
      { data: profiles },
      { data: instances },
      { data: rarityConfigs },
      { data: settingsRow },
      { data: recentPacks },
      { data: recentTrades },
      { data: recentMarket },
    ] = await Promise.all([
      admin.from('profiles').select('id, username, crystals, upgrade_points, xp'),
      admin.from('card_instances').select('instance_id, is_prestige, cards(rarity)'),
      admin.from('rarity_configs').select('*').order('sort_order', { ascending: true }),
      admin.from('game_settings').select('value').eq('key', 'economy_values').maybeSingle(),
      admin
        .from('pack_openings')
        .select('id, user_id, pack_type, cards_granted, opened_at')
        .order('opened_at', { ascending: false })
        .limit(12),
      admin
        .from('trades')
        .select('id, sender_id, recipient_id, status, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
      admin
        .from('market_listings')
        .select('id, seller_id, price, currency_type, status, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.username]));

    let totalCrystals = 0;
    let totalUpgradePoints = 0;
    let totalXp = 0;
    for (const p of profiles ?? []) {
      totalCrystals += Number(p.crystals ?? 0);
      totalUpgradePoints += Number(p.upgrade_points ?? 0);
      totalXp += Number(p.xp ?? 0);
    }

    const rarityCirculation: Record<string, number> = {
      common: 0,
      rare: 0,
      epic: 0,
      legendary: 0,
      mythic: 0,
      prestige: 0,
    };

    for (const inst of instances ?? []) {
      if (inst.is_prestige) rarityCirculation.prestige += 1;
      const c = inst.cards as unknown as { rarity?: string } | null;
      if (c?.rarity && rarityCirculation[c.rarity] !== undefined) {
        rarityCirculation[c.rarity] += 1;
      }
    }

    const logs = [
      ...(recentPacks ?? []).map((p) => ({
        id: `pack-${p.id}`,
        type: 'Pacote',
        summary: `${nameMap.get(p.user_id) ?? 'Jogador'} abriu ${p.pack_type}`,
        timestamp: p.opened_at,
      })),
      ...(recentTrades ?? []).map((t) => ({
        id: `trade-${t.id}`,
        type: 'Troca',
        summary: `${nameMap.get(t.sender_id) ?? 'Jogador'} ↔ ${
          nameMap.get(t.recipient_id) ?? 'Jogador'
        } (${t.status})`,
        timestamp: t.created_at,
      })),
      ...(recentMarket ?? []).map((m) => ({
        id: `mkt-${m.id}`,
        type: 'Mercado',
        summary: `${nameMap.get(m.seller_id) ?? 'Jogador'} anunciou por ${
          m.price
        } ${m.currency_type} (${m.status})`,
        timestamp: m.created_at,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 20);

    return NextResponse.json({
      economy: {
        totalPlayers: (profiles ?? []).length,
        totalCrystals,
        totalUpgradePoints,
        totalXp,
        totalInstances: (instances ?? []).length,
        rarityCirculation,
      },
      rarityConfigs: rarityConfigs ?? [],
      economyValues: settingsRow?.value ?? null,
      logs,
    });
  } catch (err) {
    console.error('[GET /api/admin/economy]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar economia e logs.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    if (!isServiceRoleConfigured()) {
      return NextResponse.json(
        { error: 'Supabase não configurado.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const admin = createSupabaseAdminClient()!;

    if (Array.isArray(body.rarityConfigs)) {
      const total = body.rarityConfigs.reduce(
        (s: number, r: { drop_chance: number }) => s + Number(r.drop_chance ?? 0),
        0
      );
      if (Math.abs(total - 100) > 0.01) {
        return NextResponse.json(
          { error: `A soma das probabilidades deve ser 100% (atual: ${total}%).` },
          { status: 400 }
        );
      }

      for (const r of body.rarityConfigs) {
        await admin
          .from('rarity_configs')
          .update({ drop_chance: Number(r.drop_chance) })
          .eq('id', r.id);
      }
    }

    if (body.economyValues) {
      await admin.from('game_settings').upsert(
        {
          key: 'economy_values',
          value: body.economyValues,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[POST /api/admin/economy]', err);
    return NextResponse.json(
      { error: 'Falha ao salvar configurações.' },
      { status: 500 }
    );
  }
}
