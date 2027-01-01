'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, BookOpen, Crown, Loader2, Medal, Trophy, User } from 'lucide-react';

interface RankedPlayer {
  id: string;
  username: string;
  avatarUrl: string | null;
  level: number;
  xp: number;
  activeTitle: string;
  uniqueCards: number;
  totalCopies: number;
}

export default function RankingPage() {
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'level' | 'cards'>('level');
  const [topByLevel, setTopByLevel] = useState<RankedPlayer[]>([]);
  const [topByCards, setTopByCards] = useState<RankedPlayer[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/ranking', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setTopByLevel(data.topByLevel ?? []);
          setTopByCards(data.topByCards ?? []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const list = tab === 'level' ? topByLevel : topByCards;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="cv-panel p-6 sm:p-8">
        <h1 className="font-display text-3xl font-bold text-white">
          Ranking dos Melhores Jogadores
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-300">
          Clique em qualquer jogador para visitar seu perfil público, ver sua coleção por categoria, títulos e propor trocas!
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setTab('level')}
            className={`font-display flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition ${
              tab === 'level'
                ? 'border-amber-400 bg-amber-500/20 text-white'
                : 'border-white/15 bg-black/40 text-slate-400 hover:text-white'
            }`}
          >
            <Award className="h-4 w-4 text-amber-300" />
            Top Nível &amp; XP
          </button>

          <button
            type="button"
            onClick={() => setTab('cards')}
            className={`font-display flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition ${
              tab === 'cards'
                ? 'border-cyan-400 bg-cyan-500/20 text-white'
                : 'border-white/15 bg-black/40 text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="h-4 w-4 text-cyan-300" />
            Top Colecionadores (Cartas)
          </button>
        </div>
      </section>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Carregando ranking global...
        </div>
      ) : list.length === 0 ? (
        <div className="cv-panel p-10 text-center text-sm font-semibold text-slate-400">
          Nenhum jogador ranqueado ainda.
        </div>
      ) : (
        <div className="space-y-8">
          <style>{'@keyframes rkGlow{50%{transform:translateY(-8px);filter:brightness(1.25)}}'}</style>
          <div className="grid items-end gap-4 sm:grid-cols-3">
            {list.slice(0, 3).map((p, i) => {
              const [title, color, order, size] = [
                ['LENDA SUPREMA', '#fbbf24', 'sm:order-2', 'py-10'],
                ['DESAFIANTE', '#cbd5e1', 'sm:order-1', 'py-6'],
                ['PROMESSA', '#fb923c', 'sm:order-3', 'py-5'],
              ][i];
              return (
                <Link key={p.id} href={`/jogador/${p.id}`} className={`relative flex flex-col items-center overflow-hidden rounded-3xl border-2 bg-[#0b1022] px-3 ${size} ${order}`}
                  style={{ borderColor: color, boxShadow: `0 0 ${i ? 20 : 55}px ${color}88`, animation: i ? undefined : 'rkGlow 3s ease-in-out infinite' }}>
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-24" style={{ background: color, clipPath: 'polygon(0 0,100% 0,100% 55%,50% 100%,0 55%)', opacity: 0.22 }} />
                  <Crown className={`relative ${i ? 'h-7 w-7' : 'h-12 w-12'}`} style={{ color, fill: color }} />
                  <span className="relative text-5xl font-black" style={{ color }}>#{i + 1}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.avatarUrl || '/icon.svg'} alt="" className={`relative mt-2 rounded-full border-4 object-cover ${i ? 'h-20 w-20' : 'h-28 w-28'}`} style={{ borderColor: color }} />
                  <span className="font-display relative mt-2 text-xl font-black text-white">{p.username}</span>
                  <span className="relative rounded-full px-3 py-0.5 text-[11px] font-black text-black" style={{ background: color }}>{title}</span>
                  <span className="relative mt-2 text-sm font-bold text-slate-200">{tab === 'level' ? `Nível ${p.level} · ${p.xp} XP` : `${p.uniqueCards} cartas únicas`}</span>
                </Link>
              );
            })}
          </div>
          <div className="space-y-3">
            {list.slice(3).map((p, i) => {
              const above = list[i + 2];
              const mine = tab === 'level' ? p.xp : p.uniqueCards;
              const goal = tab === 'level' ? above.xp : above.uniqueCards;
              return (
                <Link key={p.id} href={`/jogador/${p.id}`} className="cv-panel flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
                  <b className="font-display w-10 text-xl text-slate-400">#{i + 4}</b>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.avatarUrl || '/icon.svg'} alt="" className="h-11 w-11 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-white">{p.username}</p>
                    <div className="my-1 h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-500" style={{ width: `${goal ? Math.min(100, (mine / goal) * 100) : 100}%` }} />
                    </div>
                    <p className="text-xs text-cyan-200">Faltam {Math.max(1, goal - mine + 1)} {tab === 'level' ? 'XP' : 'cartas'} para passar {above.username}</p>
                  </div>
                  <span className="text-sm font-black text-amber-300">{tab === 'level' ? `Nv ${p.level}` : p.uniqueCards}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
