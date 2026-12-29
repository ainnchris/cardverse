import { NextResponse } from 'next/server';
import type { PackTierId } from '@/lib/packs-config';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { LOCAL_DEV_PLAYER_ID } from '@/lib/server/db';
import { openPackOnServer } from '@/lib/server/packs';

const VALID_TYPES: PackTierId[] = ['starter', 'earned', 'basic', 'advanced', 'elite'];

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (auth.mode === 'supabase' && !auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para abrir pacotes.' },
        { status: 401 }
      );
    }

    const userId =
      auth.mode === 'supabase' ? auth.profile!.id : LOCAL_DEV_PLAYER_ID;

    const body = await request.json();
    const type: PackTierId = VALID_TYPES.includes(body.type)
      ? body.type
      : 'earned';
    const paymentMethod = body.paymentMethod === 'crystals' ? 'crystals' : 'spins';

    const results = await openPackOnServer(userId, type, paymentMethod);

    return NextResponse.json({
      packType: type,
      results,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao abrir o pacote.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
