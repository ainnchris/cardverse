import { connection, NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  await connection(); // saldo sempre ao vivo, nunca pré-gerado
  const auth = await getCurrentAuthContext();
  if (!isServiceRoleConfigured() || !auth.profile) return NextResponse.json({ wallet: null });
  const { data } = await createSupabaseAdminClient()!
    .from('profiles').select('level, xp, crystals, upgrade_points').eq('id', auth.profile.id).single();
  return NextResponse.json({ wallet: data });
}
