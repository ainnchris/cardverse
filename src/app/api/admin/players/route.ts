import { NextResponse } from 'next/server';
import { computeLevelProgress } from '@/lib/progression';
import { requireAdminAccess } from '@/lib/server/auth';
import { repoGrantCardInstance } from '@/lib/server/repository';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ players: [], inventory: [] });
    }

    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get('playerId');
    const q = (searchParams.get('q') ?? '').trim();
    const admin = createSupabaseAdminClient()!;

    if (playerId) {
      const { data: instRows, error } = await admin
        .from('card_instances')
        .select(
          'instance_id, card_id, obtained_at, source, origin_label, locked_in_trade_id, is_prestige, upgrade_level, cards(id, name, image_url, rarity, edition)'
        )
        .eq('owner_id', playerId)
        .order('obtained_at', { ascending: false });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ inventory: instRows ?? [] });
    }

    let query = admin
      .from('profiles')
      .select(
        'id, discord_id, username, avatar_url, role, level, xp, crystals, daily_spins, upgrade_points, is_suspended, active_title, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(100);

    if (q) {
      query = query.ilike('username', `%${q}%`);
    }

    const { data: players, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ players: players ?? [] });
  } catch (err) {
    console.error('[GET /api/admin/players]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar jogadores.' },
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
    const action = body.action as
      | 'grant_card'
      | 'remove_instance'
      | 'remove_many'
      | 'remove_card_all'
      | 'update_player';
    const admin = createSupabaseAdminClient()!;

    if (action === 'grant_card') {
      const playerId = typeof body.playerId === 'string' ? body.playerId : '';
      const cardId = typeof body.cardId === 'string' ? body.cardId : '';
      if (!playerId || !cardId) {
        return NextResponse.json(
          { error: 'Jogador e carta são obrigatórios.' },
          { status: 400 }
        );
      }

      const instance = await repoGrantCardInstance(
        cardId,
        playerId,
        'admin_grant',
        'Concessão Administrativa'
      );
      return NextResponse.json({ ok: true, instance }, { status: 201 });
    }

    if (action === 'remove_instance') {
      const instanceId =
        typeof body.instanceId === 'string' ? body.instanceId : '';
      if (!instanceId) {
        return NextResponse.json(
          { error: 'ID da cópia é obrigatório.' },
          { status: 400 }
        );
      }

      const { error } = await admin
        .from('card_instances')
        .delete()
        .eq('instance_id', instanceId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'remove_many' || action === 'remove_card_all') {
      const ids: string[] = Array.isArray(body.instanceIds) ? body.instanceIds : [];
      const cardId = typeof body.cardId === 'string' ? body.cardId : '';
      if (action === 'remove_many' ? !ids.length : !cardId) {
        return NextResponse.json({ error: 'Selecione o que remover.' }, { status: 400 });
      }
      const del = admin.from('card_instances').delete({ count: 'exact' });
      const { error, count } = await (action === 'remove_many' ? del.in('instance_id', ids) : del.eq('card_id', cardId));
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, removed: count ?? 0 });
    }

    if (action === 'update_player') {
      const playerId = typeof body.playerId === 'string' ? body.playerId : '';
      if (!playerId) {
        return NextResponse.json(
          { error: 'ID do jogador é obrigatório.' },
          { status: 400 }
        );
      }

      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (typeof body.xp === 'number' && Number.isFinite(body.xp)) {
        const clampedXp = Math.max(0, Math.floor(body.xp));
        const prog = computeLevelProgress(clampedXp);
        patch.xp = clampedXp;
        patch.level = prog.level;
      }
      if (typeof body.crystals === 'number' && Number.isFinite(body.crystals)) {
        patch.crystals = Math.max(0, Math.floor(body.crystals));
      }
      if (
        typeof body.dailySpins === 'number' &&
        Number.isFinite(body.dailySpins)
      ) {
        patch.daily_spins = Math.max(0, Math.floor(body.dailySpins));
      }
      if (
        typeof body.upgradePoints === 'number' &&
        Number.isFinite(body.upgradePoints)
      ) {
        patch.upgrade_points = Math.max(0, Math.floor(body.upgradePoints));
      }
      if (typeof body.isSuspended === 'boolean') {
        patch.is_suspended = body.isSuspended;
      }

      const { error } = await admin
        .from('profiles')
        .update(patch)
        .eq('id', playerId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/admin/players]', err);
    return NextResponse.json(
      { error: 'Falha ao gerenciar jogador.' },
      { status: 500 }
    );
  }
}
