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
        <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-amber-400/45 bg-amber-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-200">
          <Trophy className="h-4 w-4 text-amber-300" />
          Top Global Cardverse
        </div>
        <h1 className="font-display mt-3 text-3xl font-bold text-white">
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
        <div className="space-y-3">
          {list.map((p, idx) => {
            const rank = idx + 1;
            return (
              <Link
                key={p.id}
                href={`/jogador/${p.id}`}
                className="cv-panel flex items-center justify-between gap-4 p-4 transition hover:-translate-y-0.5 hover:border-cyan-400/50"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 text-sm font-extrabold ${
                      rank === 1
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : rank === 2
                        ? 'border-slate-300 bg-slate-300 text-slate-950'
                        : rank === 3
                        ? 'border-orange-400 bg-orange-500 text-slate-950'
                        : 'border-white/15 bg-black/50 text-slate-300'
                    }`}
                  >
                    {rank === 1 ? (
                      <Crown className="h-5 w-5" />
                    ) : rank <= 3 ? (
                      <Medal className="h-5 w-5" />
                    ) : (
                      `#${rank}`
                    )}
                  </div>

                  {p.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.avatarUrl}
                      alt={p.username}
                      className="h-11 w-11 rounded-xl border border-white/20 object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-950 text-cyan-300">
                      <User className="h-5 w-5" />
                    </div>
                  )}

                  <div>
                    <div className="font-display text-base font-bold text-white">
                      {p.username}
                    </div>
                    <div className="inline-block rounded-md border border-fuchsia-400/35 bg-fuchsia-950/40 px-2 py-0.5 text-[11px] font-bold text-fuchsia-200">
                      {p.activeTitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-right">
                  <div>
                    <div className="font-display text-sm font-bold text-amber-300">
                      Nível {p.level}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {p.xp} XP
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <div className="font-display text-sm font-bold text-cyan-300">
                      {p.uniqueCards} únicas
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {p.totalCopies} cópias
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
