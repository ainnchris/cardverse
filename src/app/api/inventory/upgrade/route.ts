import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const UPGRADE_COST_PER_LEVEL = 20;
const STAT_BOOST_PER_UPGRADE = 4;

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Autenticação necessária.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const instanceId =
      typeof body.instanceId === 'string' ? body.instanceId : '';
    const attribute = body.attribute as 'strength' | 'speed' | 'defense';

    if (!instanceId || !['strength', 'speed', 'defense'].includes(attribute)) {
      return NextResponse.json(
        { error: 'Carta e atributo são obrigatórios.' },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    const [{ data: profile }, { data: inst }] = await Promise.all([
      admin
        .from('profiles')
        .select('upgrade_points')
        .eq('id', userId)
        .single(),
      admin
        .from('card_instances')
        .select(
          'instance_id, owner_id, upgrade_level, bonus_strength, bonus_speed, bonus_defense'
        )
        .eq('instance_id', instanceId)
        .single(),
    ]);

    if (!inst || inst.owner_id !== userId) {
      return NextResponse.json(
        { error: 'Carta não encontrada no seu inventário.' },
        { status: 404 }
      );
    }

    const currentLevel = Number(inst.upgrade_level ?? 0);
    if (currentLevel >= 20) {
      return NextResponse.json(
        { error: 'Esta carta já atingiu o nível máximo de melhoria (+20).' },
        { status: 400 }
      );
    }

    const cost = UPGRADE_COST_PER_LEVEL + currentLevel * 5;
    const points = Number(profile?.upgrade_points ?? 0);
    if (points < cost) {
      return NextResponse.json(
        {
          error: `Pontos de Melhoria insuficientes. Necessário: ${cost} PM (você tem ${points}).`,
        },
        { status: 400 }
      );
    }

    const nextPoints = points - cost;
    const patch: Record<string, number> = {
      upgrade_level: currentLevel + 1,
    };

    if (attribute === 'strength') {
      patch.bonus_strength = Number(inst.bonus_strength ?? 0) + STAT_BOOST_PER_UPGRADE;
    } else if (attribute === 'speed') {
      patch.bonus_speed = Number(inst.bonus_speed ?? 0) + STAT_BOOST_PER_UPGRADE;
    } else {
      patch.bonus_defense = Number(inst.bonus_defense ?? 0) + STAT_BOOST_PER_UPGRADE;
    }

    await Promise.all([
      admin
        .from('profiles')
        .update({ upgrade_points: nextPoints })
        .eq('id', userId),
      admin
        .from('card_instances')
        .update(patch)
        .eq('instance_id', instanceId),
    ]);

    return NextResponse.json({
      ok: true,
      upgradePoints: nextPoints,
      newUpgradeLevel: currentLevel + 1,
      cost,
    });
  } catch (err) {
    console.error('[POST /api/inventory/upgrade]', err);
    return NextResponse.json(
      { error: 'Falha ao aplicar melhoria.' },
      { status: 500 }
    );
  }
}
