import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';

export async function GET() {
  try {
    const ctx = await getCurrentAuthContext();
    return NextResponse.json(ctx);
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return NextResponse.json(
      { error: 'Falha ao verificar sessão.' },
      { status: 500 }
    );
  }
}
