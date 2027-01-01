import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { awardPlayerXp, BATTLE_CRYSTALS, BATTLE_XP_REWARDS, BOT_DAILY_XP, type BotDifficulty } from '@/lib/server/battles';
import { playTurn, type Duel } from '@/lib/duel';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const SMART = { easy: 0.2, medium: 0.6, hard: 1 };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) return fail('Autenticação necessária.', 401);
    const { id } = await context.params;
    const { action, turn } = await request.json();
    const admin = createSupabaseAdminClient()!;
    const { data: b } = await admin.from('battles').select('*').eq('id', id).single();
    if (!b || b.challenger_id !== auth.profile.id) return fail('Batalha não encontrada.', 404);
    const state = b.rounds as Duel;
    if (b.status !== 'active' || state?.v !== 2 || state.turn !== turn) return fail('Jogada desatualizada.', 409);

    const diff = (b.bot_difficulty ?? 'medium') as BotDifficulty;
    const d = playTurn(state, action, b.mode === 'bot' ? SMART[diff] : 0.8);

    let xp = 0;
    if (d.winner) {
      const table = b.mode === 'bot' ? BATTLE_XP_REWARDS.bot[diff] : BATTLE_XP_REWARDS.pvp;
      xp = d.winner === 'me' ? table.win : table.loss;
      if (b.mode === 'bot') {
        const { data: today } = await admin.from('battles').select('xp_awarded_challenger')
          .eq('challenger_id', b.challenger_id).eq('mode', 'bot')
          .gte('finished_at', new Date(Date.now() - 86_400_000).toISOString());
        const earned = (today ?? []).reduce((n, r) => n + Number(r.xp_awarded_challenger ?? 0), 0);
        xp = Math.max(0, Math.min(xp, BOT_DAILY_XP - earned));
      }
      if (b.mode === 'pvp') {
        // XP de PvP só na primeira luta do dia contra cada amigo
        const { count } = await admin.from('battles').select('id', { count: 'exact', head: true })
          .eq('challenger_id', b.challenger_id).eq('opponent_id', b.opponent_id)
          .gt('xp_awarded_challenger', 0)
          .gte('finished_at', new Date(Date.now() - 86_400_000).toISOString());
        if (count) xp = 0;
      }
    }

    const broken = (t: Duel['me']) => t.filter((u) => u.hp <= 0).length;
    const { data: saved } = await admin.from('battles').update({
      rounds: d,
      challenger_score: broken(d.foe),
      opponent_score: broken(d.me),
      status: d.winner ? 'finished' : 'active',
      winner_side: d.winner ? (d.winner === 'me' ? 'challenger' : 'opponent') : null,
      xp_awarded_challenger: xp,
      finished_at: d.winner ? new Date().toISOString() : null,
    }).eq('id', id).eq('status', 'active').eq('rounds->>turn', String(turn)).select('*').maybeSingle();

    if (!saved) return fail('Jogada desatualizada.', 409);
    let crystals = 0;
    if (d.winner) {
      await awardPlayerXp(b.challenger_id, xp);
      // cristais nas 10 primeiras batalhas do dia; PvP só quando vale XP
      const { count } = await admin.from('battles').select('id', { count: 'exact', head: true })
        .eq('challenger_id', b.challenger_id).eq('status', 'finished')
        .gte('finished_at', new Date(Date.now() - 86_400_000).toISOString());
      if ((count ?? 0) <= 10 && (b.mode === 'bot' || xp > 0)) {
        crystals = BATTLE_CRYSTALS[b.mode === 'bot' ? diff : 'pvp'][d.winner === 'me' ? 'win' : 'loss'];
        const { data: p } = await admin.from('profiles').select('crystals').eq('id', b.challenger_id).single();
        await admin.from('profiles').update({ crystals: Number(p?.crystals ?? 0) + crystals }).eq('id', b.challenger_id);
      }
    }
    return NextResponse.json({ battle: saved, reward: { xp, crystals } });
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Erro na jogada.');
  }
}
