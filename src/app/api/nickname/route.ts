import { connection, NextResponse } from 'next/server';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';

/** Só quem entra apenas pelo Google e ainda não escolheu apelido. */
async function pendingUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.user_metadata?.nickname_set) return null;
  const providers: string[] = user.app_metadata?.providers ?? [];
  return providers.includes('google') && !providers.includes('discord') ? user : null;
}

export async function GET() {
  await connection();
  return NextResponse.json({ needed: Boolean(await pendingUser()) });
}

export async function POST(request: Request) {
  const user = await pendingUser();
  const admin = createSupabaseAdminClient();
  if (!user || !admin) return NextResponse.json({ error: 'Não foi possível salvar.' }, { status: 401 });
  const nick = String((await request.json()).nickname ?? '').trim();
  if (!/^[\p{L}\p{N}_.]{3,20}$/u.test(nick)) {
    return NextResponse.json({ error: 'Use de 3 a 20 letras, números, ponto ou sublinhado.' }, { status: 400 });
  }
  const { data: taken } = await admin.from('profiles').select('id')
    .ilike('username', nick.replace(/_/g, '\\_')).neq('id', user.id).limit(1);
  if (taken?.length) return NextResponse.json({ error: 'Esse apelido já está em uso.' }, { status: 409 });
  const { error } = await admin.from('profiles').update({ username: nick }).eq('id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await admin.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, nickname_set: true } });
  return NextResponse.json({ ok: true });
}
