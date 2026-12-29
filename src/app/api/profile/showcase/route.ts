import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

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
    const cardIds: string[] = Array.isArray(body.cardIds)
      ? body.cardIds.filter((x: unknown) => typeof x === 'string').slice(0, 4)
      : [];

    const admin = createSupabaseAdminClient()!;

    if (cardIds.length > 0) {
      const { data: ownedRows } = await admin
        .from('card_instances')
        .select('card_id')
        .eq('owner_id', auth.profile.id)
        .in('card_id', cardIds);

      const ownedSet = new Set((ownedRows ?? []).map((r) => r.card_id));
      if (cardIds.some((id) => !ownedSet.has(id))) {
        return NextResponse.json(
          { error: 'Você só pode exibir na vitrine cartas que possui.' },
          { status: 400 }
        );
      }
    }

    await admin
      .from('profiles')
      .update({
        showcase_card_ids: cardIds,
        updated_at: new Date().toISOString(),
      })
      .eq('id', auth.profile.id);

    return NextResponse.json({ ok: true, showcaseCardIds: cardIds });
  } catch (err) {
    console.error('[POST /api/profile/showcase]', err);
    return NextResponse.json(
      { error: 'Falha ao atualizar vitrine.' },
      { status: 500 }
    );
  }
}
