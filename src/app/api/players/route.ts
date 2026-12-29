import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({
        mode: 'local',
        players: [],
        inventory: [],
      });
    }

    if (!auth.profile) {
      return NextResponse.json(
        { error: 'Autenticação necessária.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') ?? '').trim();
    const withInventoryFor = searchParams.get('withInventoryFor');

    const admin = createSupabaseAdminClient()!;

    if (withInventoryFor) {
      const { data: instRows, error: instErr } = await admin
        .from('card_instances')
        .select(
          'instance_id, card_id, obtained_at, locked_in_trade_id, cards(id, code, name, image_url, rarity, edition, strength, speed, defense)'
        )
        .eq('owner_id', withInventoryFor)
        .is('locked_in_trade_id', null)
        .order('obtained_at', { ascending: false });

      if (instErr) {
        return NextResponse.json({ error: instErr.message }, { status: 400 });
      }

      return NextResponse.json({ inventory: instRows ?? [] });
    }

    let query = admin
      .from('profiles')
      .select('id, username, avatar_url, level')
      .neq('id', auth.profile.id)
      .eq('is_suspended', false)
      .order('level', { ascending: false })
      .limit(20);

    if (q) {
      query = query.ilike('username', `%${q}%`);
    }

    const { data: players, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      mode: 'supabase',
      players: players ?? [],
    });
  } catch (err) {
    console.error('[GET /api/players]', err);
    return NextResponse.json(
      { error: 'Falha ao buscar jogadores.' },
      { status: 500 }
    );
  }
}
