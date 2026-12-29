import { NextResponse } from 'next/server';
import { getCurrentAuthContext, requireAdminAccess } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ events: [], claimedIds: [] });
    }

    const admin = createSupabaseAdminClient()!;
    const auth = await getCurrentAuthContext();

    const [{ data: events, error }, claimsRes] = await Promise.all([
      admin
        .from('events')
        .select('*, cards(id, code, name, image_url, rarity, edition)')
        .order('created_at', { ascending: false }),
      auth.profile
        ? admin
            .from('event_claims')
            .select('event_id')
            .eq('user_id', auth.profile.id)
        : Promise.resolve({ data: [] }),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      events: events ?? [],
      claimedIds: (claimsRes.data ?? []).map((c) => c.event_id),
    });
  } catch (err) {
    console.error('[GET /api/events]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar eventos.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Claim an event card as a player
    if (body.action === 'claim') {
      const auth = await getCurrentAuthContext();
      if (!isServiceRoleConfigured() || !auth.profile) {
        return NextResponse.json(
          { error: 'Faça login com Discord para resgatar cartas de evento.' },
          { status: 401 }
        );
      }

      const eventId = typeof body.eventId === 'string' ? body.eventId : '';
      if (!eventId) {
        return NextResponse.json(
          { error: 'ID do evento é obrigatório.' },
          { status: 400 }
        );
      }

      const admin = createSupabaseAdminClient()!;
      const { data, error } = await admin.rpc('claim_event_card_atomic', {
        p_event_id: eventId,
        p_user_id: auth.profile.id,
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ claimed: data }, { status: 201 });
    }

    // Admin: create a new limited/event distribution
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    if (!isServiceRoleConfigured()) {
      return NextResponse.json(
        { error: 'Configure o Supabase para criar eventos.' },
        { status: 400 }
      );
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    const cardId = typeof body.cardId === 'string' ? body.cardId : '';
    const maxSupply =
      body.maxSupply && Number(body.maxSupply) > 0
        ? Math.floor(Number(body.maxSupply))
        : null;
    const endsAt =
      typeof body.endsAt === 'string' && body.endsAt.trim()
        ? new Date(body.endsAt).toISOString()
        : null;

    if (!title || !description || !cardId) {
      return NextResponse.json(
        { error: 'Título, descrição e carta são obrigatórios.' },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient()!;
    const { data: event, error } = await admin
      .from('events')
      .insert({
        title,
        description,
        card_id: cardId,
        max_supply: maxSupply,
        ends_at: endsAt,
        is_active: true,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/events]', err);
    return NextResponse.json(
      { error: 'Falha ao processar evento.' },
      { status: 500 }
    );
  }
}
