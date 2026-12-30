import { NextResponse } from 'next/server';
import { DAILY_REWARD } from '@/lib/packs-config';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

function getBrasiliaDateStr(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(date);
}

export async function POST() {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({
        ok: true,
        spinsAdded: DAILY_REWARD.spins,
        crystalsAdded: DAILY_REWARD.crystals,
      });
    }

    if (!auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para resgatar o Daily.' },
        { status: 401 }
      );
    }

    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    const { data: profile, error } = await admin
      .from('profiles')
      .select('daily_spins, crystals, last_daily_claim_at, daily_streak')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      return NextResponse.json(
        { error: 'Perfil não encontrado.' },
        { status: 404 }
      );
    }

    const now = new Date();
    const today = getBrasiliaDateStr(now);
    const lastClaimDate = profile.last_daily_claim_at
      ? getBrasiliaDateStr(new Date(String(profile.last_daily_claim_at)))
      : null;

    if (lastClaimDate === today) {
      return NextResponse.json(
        { error: 'Você já resgatou sua recompensa diária hoje. Volte amanhã!' },
        { status: 400 }
      );
    }

    const yesterday = getBrasiliaDateStr(new Date(now.getTime() - 86_400_000));
    const nextStreak =
      lastClaimDate === yesterday ? Number(profile.daily_streak ?? 0) + 1 : 1;

    const nextSpins = Number(profile.daily_spins ?? 0) + DAILY_REWARD.spins;
    const nextCrystals = Number(profile.crystals ?? 0) + DAILY_REWARD.crystals;

    await admin
      .from('profiles')
      .update({
        daily_spins: nextSpins,
        crystals: nextCrystals,
        daily_streak: nextStreak,
        last_daily_claim_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq('id', userId);

    return NextResponse.json({
      ok: true,
      spinsAdded: DAILY_REWARD.spins,
      crystalsAdded: DAILY_REWARD.crystals,
      dailySpins: nextSpins,
      crystals: nextCrystals,
      dailyStreak: nextStreak,
    });
  } catch (err) {
    console.error('[POST /api/daily]', err);
    return NextResponse.json(
      { error: 'Falha ao resgatar recompensa diária.' },
      { status: 500 }
    );
  }
}
