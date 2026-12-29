import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { LOCAL_DEV_PLAYER_ID } from '@/lib/server/db';
import { repoGetInventory } from '@/lib/server/repository';

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    const ownerId =
      auth.mode === 'supabase'
        ? auth.profile?.id ?? null
        : LOCAL_DEV_PLAYER_ID;

    const result = await repoGetInventory(ownerId);

    return NextResponse.json({
      playerId: result.playerId,
      mode: auth.mode,
      instances: result.instances,
    });
  } catch (err) {
    console.error('[GET /api/inventory]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar o inventário.' },
      { status: 500 }
    );
  }
}
