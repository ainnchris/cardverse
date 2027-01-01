'use client';
import React, { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { playDuelSound } from '@/lib/sound';

type P = { username: string; avatar_url: string | null } | null;
export type HistoryBattle = {
  id: string; mode: 'bot' | 'pvp'; bot_difficulty: string | null; challenger_id: string; status: string;
  challenger_score: number; opponent_score: number; winner_side: 'challenger' | 'opponent' | null;
  xp_awarded_challenger: number; challenger?: P; opponent?: P; created_at?: string;
};
const BOT: Record<string, string> = { easy: 'Bot Fácil', medium: 'Bot Médio', hard: 'Bot Difícil' };

export function BattleHistory({ battles, me }: { battles: HistoryBattle[]; me: string | null }) {
  const done = battles.filter((b) => b.status === 'finished');
  const rows = done.map((b) => {
    const attacked = b.challenger_id === me;
    const result = !b.winner_side ? 'EMPATE' : (b.winner_side === 'challenger') === attacked ? 'VITÓRIA' : 'DERROTA';
    return { b, attacked, result };
  });
  const count = (r: string) => rows.filter((x) => x.result === r).length;
  return (
    <section className="cv-panel space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-white">Placar recente</h2>
        <div className="flex gap-2 text-xs font-black">
          <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-emerald-300">{count('VITÓRIA')} vitórias</span>
          <span className="rounded-lg bg-rose-500/20 px-3 py-1 text-rose-300">{count('DERROTA')} derrotas</span>
          <span className="rounded-lg bg-white/10 px-3 py-1 text-slate-300">{count('EMPATE')} empates</span>
        </div>
      </div>
      {!rows.length && <p className="text-sm text-slate-400">Nenhuma batalha ainda.</p>}
      {rows.slice(0, 5).map(({ b, attacked, result }) => {
        const rival = attacked ? b.opponent : b.challenger;
        const name = b.mode === 'bot' ? BOT[b.bot_difficulty ?? 'medium'] : rival?.username ?? 'Jogador';
        const color = result === 'VITÓRIA' ? '#34d399' : result === 'DERROTA' ? '#fb7185' : '#94a3b8';
        return (
          <div key={b.id} className="flex items-center gap-3 rounded-xl border-l-4 bg-black/35 p-3" style={{ borderColor: color }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {b.mode === 'pvp' && rival?.avatar_url ? <img src={rival.avatar_url} alt="" className="h-10 w-10 rounded-full" /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 "><Bot className="h-5 w-5 text-cyan-300" /></span>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{attacked ? `Você atacou ${name}` : `${name} atacou você`}</p>
              <p className="text-xs text-slate-400">
                {b.created_at ? new Date(b.created_at).toLocaleDateString('pt-BR') : ''}
                {attacked && b.xp_awarded_challenger ? ` · +${b.xp_awarded_challenger} XP` : ''}
              </p>
            </div>
            <span className="font-display text-xl font-black text-white">
              {attacked ? b.challenger_score : b.opponent_score} x {attacked ? b.opponent_score : b.challenger_score}
            </span>
            <span className="w-20 text-right text-xs font-black" style={{ color }}>{result}</span>
          </div>
        );
      })}
    </section>
  );
}

export function BattleLoading() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    playDuelSound('special');
    const t = setInterval(() => setPct((n) => Math.min(100, n + 5)), 100);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="fixed inset-0 z-[110] !m-0 flex h-dvh w-screen flex-col items-center justify-center gap-6 bg-[#070914]">
      <span className="font-display animate-pulse text-7xl font-black italic text-white [text-shadow:0_0_30px_#f43f5e,0_0_60px_#22d3ee]">VS</span>
      <p className="font-display text-lg font-bold text-cyan-200">{pct < 50 ? 'Embaralhando cartas...' : 'Preparando a arena...'}</p>
      <div className="h-3 w-72 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
