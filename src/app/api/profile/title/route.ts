import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { getPlayerTitlesWithStatus } from '@/lib/server/titles';
import { ALL_TITLES } from '@/lib/titles';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json({
        activeTitle: 'Novato do Cardverse',
        titles: ALL_TITLES.map((t, i) => ({
          id: t.id,
          name: t.name,
          category: t.category,
          requirementLabel: t.requirementLabel,
          unlocked: i === 0,
        })),
      });
    }

    const admin = createSupabaseAdminClient()!;
    const [{ data: profile }, titleStatus] = await Promise.all([
      admin
        .from('profiles')
        .select('active_title')
        .eq('id', auth.profile.id)
        .single(),
      getPlayerTitlesWithStatus(auth.profile.id),
    ]);

    return NextResponse.json({
      activeTitle: profile?.active_title ?? 'Novato do Cardverse',
      titles: titleStatus.titles,
    });
  } catch (err) {
    console.error('[GET /api/profile/title]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar títulos.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Autenticação necessária.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const titleName = typeof body.title === 'string' ? body.title.trim() : '';
    const titleDef = ALL_TITLES.find((t) => t.name === titleName);
    if (!titleDef) {
      return NextResponse.json({ error: 'Título inválido.' }, { status: 400 });
    }

    const { titles } = await getPlayerTitlesWithStatus(auth.profile.id);
    const matched = titles.find((t) => t.id === titleDef.id);
    if (!matched?.unlocked) {
      return NextResponse.json(
        { error: 'Você ainda não desbloqueou este título.' },
        { status: 403 }
      );
    }

    const admin = createSupabaseAdminClient()!;
    await admin
      .from('profiles')
      .update({
        active_title: titleDef.name,
        updated_at: new Date().toISOString(),
      })
      .eq('id', auth.profile.id);

    return NextResponse.json({ ok: true, activeTitle: titleDef.name });
  } catch (err) {
    console.error('[POST /api/profile/title]', err);
    return NextResponse.json(
      { error: 'Falha ao equipar título.' },
      { status: 500 }
    );
  }
}
