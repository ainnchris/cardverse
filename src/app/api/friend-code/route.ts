import crypto from 'node:crypto';
import { connection, NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

// derivado do id com segredo do servidor: não dá para adivinhar
const codeOf = (id: string) =>
  'CV-' + crypto.createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'local').update(id).digest('hex').slice(0, 8).toUpperCase();

export async function GET(request: Request) {
  await connection();
  const auth = await getCurrentAuthContext();
  if (!isServiceRoleConfigured() || !auth.profile) return NextResponse.json({ mine: null, player: null });
  const wanted = new URL(request.url).searchParams.get('code')?.trim().toUpperCase();
  let player = null;
  const admin = createSupabaseAdminClient()!;
  for (let from = 0; wanted && !player; from += 1000) {
    const { data } = await admin.from('profiles').select('id, username, avatar_url, level').order('id').range(from, from + 999);
    player = data?.find((p) => p.id !== auth.profile!.id && codeOf(p.id) === wanted) ?? null;
    if (!data || data.length < 1000) break;
  }
  return NextResponse.json({ mine: codeOf(auth.profile.id), player });
}
