import { NextResponse } from 'next/server';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({
        topByLevel: [],
        topByCards: [],
      });
    }

    const admin = createSupabaseAdminClient()!;

    const [{ data: profiles }, { data: instances }] = await Promise.all([
      admin
        .from('profiles')
        .select('id, username, avatar_url, level, xp, active_title')
        .eq('is_suspended', false)
        .order('level', { ascending: false })
        .order('xp', { ascending: false })
        .limit(100),
      admin.from('card_instances').select('owner_id, card_id'),
    ]);

    const uniqueByOwner = new Map<string, Set<string>>();
    const totalByOwner = new Map<string, number>();

    for (const row of instances ?? []) {
      const set = uniqueByOwner.get(row.owner_id) ?? new Set<string>();
      set.add(row.card_id);
      uniqueByOwner.set(row.owner_id, set);
      totalByOwner.set(row.owner_id, (totalByOwner.get(row.owner_id) ?? 0) + 1);
    }

    const enriched = (profiles ?? []).map((p) => ({
      id: p.id,
      username: p.username,
      avatarUrl: p.avatar_url,
      level: p.level,
      xp: Number(p.xp),
      activeTitle: p.active_title ?? 'Novato do Cardverse',
      uniqueCards: uniqueByOwner.get(p.id)?.size ?? 0,
      totalCopies: totalByOwner.get(p.id) ?? 0,
    }));

    const topByLevel = [...enriched]
      .sort((a, b) => b.level - a.level || b.xp - a.xp)
      .slice(0, 50);

    const topByCards = [...enriched]
      .sort(
        (a, b) =>
          b.uniqueCards - a.uniqueCards ||
          b.totalCopies - a.totalCopies ||
          b.level - a.level
      )
      .slice(0, 50);

    return NextResponse.json({ topByLevel, topByCards });
  } catch (err) {
    console.error('[GET /api/ranking]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar ranking global.' },
      { status: 500 }
    );
  }
}
