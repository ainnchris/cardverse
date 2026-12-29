'use client';

import React, { Suspense, use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  Award,
  BookOpen,
  Copy,
  Loader2,
  Sparkles,
  Swords,
  Trophy,
  User,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import { DEFAULT_RARITY_CONFIGS, RARITY_THEMES } from '@/lib/rarity';
import type { CardDefinition, CardRarity } from '@/types/card';

interface PublicPlayerResponse {
  profile: {
    id: string;
    username: string;
    avatarUrl: string | null;
    level: number;
    xp: number;
    activeTitle: string;
    showcaseCardIds: string[];
  };
  stats: {
    uniqueCards: number;
    totalCatalog: number;
    totalCopies: number;
    battleTotal: number;
    battleWins: number;
    achievementsCount: number;
  };
  ownedCards: Array<CardDefinition & { quantity: number }>;
}

function PublicPlayerProfileContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<PublicPlayerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [rarityFilter, setRarityFilter] = useState<CardRarity | 'all'>('all');

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/players/${id}`, { cache: 'no-store' });
        if (res.ok) {
          setData(await res.json());
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const filteredCards = useMemo(() => {
    if (!data) return [];
    if (rarityFilter === 'all') return data.ownedCards;
    return data.ownedCards.filter((c) => c.rarity === rarityFilter);
  }, [data, rarityFilter]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando perfil do jogador...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="cv-panel p-8">
          <h1 className="font-display text-xl font-bold text-white">
            Jogador não encontrado
          </h1>
          <Link href="/ranking" className="cv-btn-primary mt-4 px-5 py-2.5 text-xs">
            Voltar ao Ranking
          </Link>
        </div>
      </div>
    );
  }

  const { profile, stats, ownedCards } = data;
  const pct =
    stats.totalCatalog > 0
      ? Math.round((stats.uniqueCards / stats.totalCatalog) * 100)
      : 0;
  const showcaseCards = ownedCards.filter((c) =>
    profile.showcaseCardIds.includes(c.id)
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="cv-panel p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarUrl}
                alt={profile.username}
                className="h-20 w-20 rounded-2xl border-2 border-cyan-400/50 object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-cyan-400/35 bg-cyan-950/40 text-cyan-300">
                <User className="h-8 w-8" />
              </div>
            )}

            <div>
              <span className="font-display inline-block rounded-lg border border-fuchsia-400/40 bg-fuchsia-950/50 px-2.5 py-0.5 text-xs font-bold text-fuchsia-200">
                {profile.activeTitle}
              </span>
              <h1 className="font-display mt-1 text-3xl font-bold text-white">
                {profile.username}
              </h1>
              <div className="mt-1 flex flex-wrap gap-3 text-xs font-semibold text-slate-400">
                <span>Nível {profile.level}</span>
                <span>•</span>
                <span>{profile.xp} XP</span>
                <span>•</span>
                <span>{stats.achievementsCount} Conquistas</span>
              </div>
            </div>
          </div>

          <Link
            href={`/trocas?player=${profile.id}`}
            className="cv-btn-primary px-5 py-3 text-sm"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Solicitar Troca
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-black/45 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Award className="h-4 w-4 text-amber-400" />
              Nível
            </div>
            <div className="font-display mt-1 text-xl font-bold text-white">
              {profile.level}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/45 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <BookOpen className="h-4 w-4 text-cyan-400" />
              Álbum
            </div>
            <div className="font-display mt-1 text-xl font-bold text-cyan-300">
              {pct}% ({stats.uniqueCards}/{stats.totalCatalog})
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/45 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Copy className="h-4 w-4 text-fuchsia-400" />
              Total de Cartas
            </div>
            <div className="font-display mt-1 text-xl font-bold text-fuchsia-300">
              {stats.totalCopies}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/45 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Swords className="h-4 w-4 text-rose-400" />
              Batalhas
            </div>
            <div className="font-display mt-1 text-xl font-bold text-rose-300">
              {stats.battleWins}V / {stats.battleTotal}J
            </div>
          </div>
        </div>
      </section>

      {/* Showcase */}
      {showcaseCards.length > 0 && (
        <section className="cv-panel space-y-4 p-6">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
            <Sparkles className="h-5 w-5 text-amber-400" />
            Vitrine de {profile.username}
          </h2>
          <div className="grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-4">
            {showcaseCards.map((card) => (
              <HoloCard
                key={card.id}
                card={card}
                owned
                quantity={card.quantity}
                size="sm"
              />
            ))}
          </div>
        </section>
      )}

      {/* Player Cards by Rarity Category */}
      <section className="cv-panel space-y-5 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
            <Trophy className="h-5 w-5 text-cyan-400" />
            Cartas do Jogador por Categoria ({filteredCards.length})
          </h2>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRarityFilter('all')}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                rarityFilter === 'all'
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-black/40 text-slate-400'
              }`}
            >
              Todas ({ownedCards.length})
            </button>
            {DEFAULT_RARITY_CONFIGS.map((cfg) => {
              const count = ownedCards.filter((c) => c.rarity === cfg.id).length;
              const theme = RARITY_THEMES[cfg.id];
              return (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => setRarityFilter(cfg.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                    rarityFilter === cfg.id
                      ? theme.badgeClass
                      : 'border-white/10 bg-black/40 text-slate-400'
                  }`}
                >
                  {cfg.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <p className="text-sm font-semibold text-slate-400">
            Nenhuma carta nesta categoria.
          </p>
        ) : (
          <div className="grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredCards.map((card) => (
              <HoloCard
                key={card.id}
                card={card}
                owned
                quantity={card.quantity}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function PublicPlayerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
          Carregando perfil...
        </div>
      }
    >
      <PublicPlayerProfileContent params={params} />
    </Suspense>
  );
}
