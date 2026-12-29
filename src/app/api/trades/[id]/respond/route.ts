import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Autenticação necessária.' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const action = body.action as 'accept' | 'decline' | 'cancel';

    if (!['accept', 'decline', 'cancel'].includes(action)) {
      return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
    }

    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    if (action === 'accept') {
      const { error } = await admin.rpc('execute_trade_atomic', {
        p_trade_id: id,
        p_actor_id: userId,
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ ok: true, status: 'accepted' });
    }

    const { data: trade, error: fetchErr } = await admin
      .from('trades')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !trade) {
      return NextResponse.json(
        { error: 'Proposta de troca não encontrada.' },
        { status: 404 }
      );
    }

    if (trade.status !== 'pending') {
      return NextResponse.json(
        { error: 'Esta proposta já foi finalizada.' },
        { status: 400 }
      );
    }

    if (action === 'cancel' && trade.sender_id !== userId) {
      return NextResponse.json(
        { error: 'Apenas quem enviou pode cancelar.' },
        { status: 403 }
      );
    }

    if (action === 'decline' && trade.recipient_id !== userId) {
      return NextResponse.json(
        { error: 'Apenas o destinatário pode recusar.' },
        { status: 403 }
      );
    }

    const nextStatus = action === 'cancel' ? 'cancelled' : 'declined';

    await admin
      .from('card_instances')
      .update({ locked_in_trade_id: null })
      .eq('locked_in_trade_id', id);

    await admin
      .from('trades')
      .update({
        status: nextStatus,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', id);

    return NextResponse.json({ ok: true, status: nextStatus });
  } catch (err) {
    console.error('[POST /api/trades/[id]/respond]', err);
    return NextResponse.json(
      { error: 'Erro ao processar resposta da troca.' },
      { status: 500 }
    );
  }
}
