import { NextResponse } from 'next/server';
import { getCurrentAuthContext, requireAdminAccess } from '@/lib/server/auth';
import { LOCAL_DEV_PLAYER_ID } from '@/lib/server/db';
import { repoGrantCardInstance } from '@/lib/server/repository';

export async function POST(request: Request) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const body = await request.json();
    const cardId = typeof body.cardId === 'string' ? body.cardId : '';
    if (!cardId) {
      return NextResponse.json(
        { error: 'ID da carta é obrigatório.' },
        { status: 400 }
      );
    }

    const auth = await getCurrentAuthContext();
    const targetOwnerId =
      typeof body.ownerId === 'string' && body.ownerId.trim()
        ? body.ownerId.trim()
        : auth.mode === 'supabase'
        ? auth.profile?.id
        : LOCAL_DEV_PLAYER_ID;

    if (!targetOwnerId) {
      return NextResponse.json(
        { error: 'Nenhum jogador autenticado para receber a carta.' },
        { status: 400 }
      );
    }

    const instance = await repoGrantCardInstance(
      cardId,
      targetOwnerId,
      'admin_grant',
      'Concessão Administrativa'
    );

    return NextResponse.json({ instance }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao conceder cópia.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
