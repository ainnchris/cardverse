import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { LOCAL_DEV_PLAYER_ID } from '@/lib/server/db';
import { getPlayerPackStatus } from '@/lib/server/packs';

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    const userId =
      auth.mode === 'supabase'
        ? auth.profile?.id ?? null
        : LOCAL_DEV_PLAYER_ID;

    const status = await getPlayerPackStatus(userId);
    return NextResponse.json(status);
  } catch (err) {
    console.error('[GET /api/packs/status]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar status dos pacotes.' },
      { status: 500 }
    );
  }
}
