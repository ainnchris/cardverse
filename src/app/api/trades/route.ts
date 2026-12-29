import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ mode: 'local', trades: [] });
    }

    if (!auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para acessar as trocas.' },
        { status: 401 }
      );
    }

    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    const { data: trades, error } = await admin
      .from('trades')
      .select('*')
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const playerIds = new Set<string>();
    const instanceIds = new Set<string>();
    for (const t of trades ?? []) {
      playerIds.add(t.sender_id);
      playerIds.add(t.recipient_id);
      for (const id of t.offered_instance_ids ?? []) instanceIds.add(id);
      for (const id of t.requested_instance_ids ?? []) instanceIds.add(id);
    }

    const [{ data: profiles }, { data: instances }] = await Promise.all([
      playerIds.size > 0
        ? admin
            .from('profiles')
            .select('id, username, avatar_url, level')
            .in('id', Array.from(playerIds))
        : Promise.resolve({ data: [] }),
      instanceIds.size > 0
        ? admin
            .from('card_instances')
            .select(
              'instance_id, card_id, cards(id, code, name, image_url, rarity, edition, strength, speed, defense)'
            )
            .in('instance_id', Array.from(instanceIds))
        : Promise.resolve({ data: [] }),
    ]);

    const profileMap = new Map(
      (profiles ?? []).map((p) => [p.id, p])
    );
    const instanceMap = new Map(
      (instances ?? []).map((i) => [i.instance_id, i])
    );

    const enriched = (trades ?? []).map((t) => ({
      id: t.id,
      senderId: t.sender_id,
      recipientId: t.recipient_id,
      sender: profileMap.get(t.sender_id) ?? null,
      recipient: profileMap.get(t.recipient_id) ?? null,
      offeredItems: (t.offered_instance_ids ?? []).map(
        (id: string) => instanceMap.get(id) ?? { instance_id: id, cards: null }
      ),
      requestedItems: (t.requested_instance_ids ?? []).map(
        (id: string) => instanceMap.get(id) ?? { instance_id: id, cards: null }
      ),
      status: t.status,
      note: t.note,
      createdAt: t.created_at,
      resolvedAt: t.resolved_at,
    }));

    return NextResponse.json({
      mode: 'supabase',
      currentUserId: userId,
      trades: enriched,
    });
  } catch (err) {
    console.error('[GET /api/trades]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar propostas de troca.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured()) {
      return NextResponse.json(
        { error: 'Trocas multi-jogador requerem Supabase configurado.' },
        { status: 400 }
      );
    }

    if (!auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para propor trocas.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const recipientId =
      typeof body.recipientId === 'string' ? body.recipientId.trim() : '';
    const offeredInstanceIds = Array.isArray(body.offeredInstanceIds)
      ? body.offeredInstanceIds.filter((x: unknown) => typeof x === 'string')
      : [];
    const requestedInstanceIds = Array.isArray(body.requestedInstanceIds)
      ? body.requestedInstanceIds.filter((x: unknown) => typeof x === 'string')
      : [];
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 160) : null;

    if (!recipientId || recipientId === auth.profile.id) {
      return NextResponse.json(
        { error: 'Selecione outro jogador válido para trocar.' },
        { status: 400 }
      );
    }
    if (offeredInstanceIds.length === 0 || requestedInstanceIds.length === 0) {
      return NextResponse.json(
        { error: 'Selecione pelo menos 1 carta para oferecer e 1 para receber.' },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient()!;

    // Verify ownership & unlocked state for offered cards
    const { data: offeredRows } = await admin
      .from('card_instances')
      .select('instance_id, owner_id, locked_in_trade_id')
      .in('instance_id', offeredInstanceIds);

    if (
      !offeredRows ||
      offeredRows.length !== offeredInstanceIds.length ||
      offeredRows.some(
        (r) => r.owner_id !== auth.profile!.id || r.locked_in_trade_id !== null
      )
    ) {
      return NextResponse.json(
        {
          error:
            'Uma ou mais cartas oferecidas não pertencem a você ou já estão em outra troca.',
        },
        { status: 400 }
      );
    }

    // Verify ownership & unlocked state for requested cards
    const { data: requestedRows } = await admin
      .from('card_instances')
      .select('instance_id, owner_id, locked_in_trade_id')
      .in('instance_id', requestedInstanceIds);

    if (
      !requestedRows ||
      requestedRows.length !== requestedInstanceIds.length ||
      requestedRows.some(
        (r) => r.owner_id !== recipientId || r.locked_in_trade_id !== null
      )
    ) {
      return NextResponse.json(
        {
          error:
            'Uma ou mais cartas solicitadas não estão mais disponíveis com o jogador.',
        },
        { status: 400 }
      );
    }

    // Create trade and lock offered instances immediately
    const { data: trade, error: insertErr } = await admin
      .from('trades')
      .insert({
        sender_id: auth.profile.id,
        recipient_id: recipientId,
        offered_instance_ids: offeredInstanceIds,
        requested_instance_ids: requestedInstanceIds,
        status: 'pending',
        note,
      })
      .select('*')
      .single();

    if (insertErr || !trade) {
      return NextResponse.json(
        { error: insertErr?.message ?? 'Erro ao criar proposta.' },
        { status: 400 }
      );
    }

    const { error: lockErr } = await admin
      .from('card_instances')
      .update({ locked_in_trade_id: trade.id })
      .in('instance_id', offeredInstanceIds)
      .is('locked_in_trade_id', null);

    if (lockErr) {
      await admin.from('trades').delete().eq('id', trade.id);
      return NextResponse.json(
        { error: 'Falha ao reservar cartas para troca.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ trade }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/trades]', err);
    return NextResponse.json(
      { error: 'Falha ao enviar proposta de troca.' },
      { status: 500 }
    );
  }
}
