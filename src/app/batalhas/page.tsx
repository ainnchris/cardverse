'use client';

import { Shuffle } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  Loader2,
  LogIn,
  Swords,
  Users,
} from 'lucide-react';
import type {
  BattleCardSnapshot,
  BotDifficulty,
} from '@/lib/server/battles';
import { BattleHistory, BattleLoading } from '@/components/battle/BattleExtras';
import { FriendCode } from '@/components/ui/FriendCode';
import { DuelArena } from '@/components/battle/DuelArena';
import type { Duel } from '@/lib/duel';
import type { CardDefinition, CardInstance } from '@/types/card';

interface BattleRecord {
  id: string;
  mode: 'bot' | 'pvp';
  bot_difficulty: BotDifficulty | null;
  challenger_id: string;
  opponent_id: string | null;
  challenger_cards: BattleCardSnapshot[];
  opponent_cards: BattleCardSnapshot[];
  rounds: Duel;
  current_round: number;
  challenger_score: number;
  opponent_score: number;
  status: 'pending_accept' | 'active' | 'finished' | 'cancelled';
  winner_side: 'challenger' | 'opponent' | null;
  xp_awarded_challenger: number;
  xp_awarded_opponent: number;
}

export default function BattlesPage() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [cardsMap, setCardsMap] = useState<Map<string, CardDefinition>>(new Map());
  const [myInstances, setMyInstances] = useState<CardInstance[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [mode, setMode] = useState<'bot' | 'pvp'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [players, setPlayers] = useState<Array<{ id: string; username: string; level: number }>>([]);
  const [opponentId, setOpponentId] = useState('');

  const [battles, setBattles] = useState<BattleRecord[]>([]);
  const [activeBattle, setActiveBattle] = useState<BattleRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [meRes, cardsRes, invRes, battlesRes, playersRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/cards', { cache: 'no-store' }),
        fetch('/api/inventory', { cache: 'no-store' }),
        fetch('/api/battles', { cache: 'no-store' }),
        fetch('/api/players', { cache: 'no-store' }),
      ]);

      const me = await meRes.json();
      if (me.mode === 'supabase' && !me.profile) {
        setAuthenticated(false);
        return;
      }
      setAuthenticated(true);

      const cData = await cardsRes.json();
      setCardsMap(new Map((cData.cards ?? []).map((c: CardDefinition) => [c.id, c])));

      const iData = await invRes.json();
      setMyInstances(iData.instances ?? []);

      if (battlesRes.ok) {
        const bData = await battlesRes.json();
        setCurrentUserId(bData.currentUserId ?? null);
        setBattles(((list: BattleRecord[]) => list.filter((b) => b.status === 'finished' || b.rounds?.v === 2))(bData.battles ?? []));
      }

      if (playersRes.ok) {
        const pData = await playersRes.json();
        setPlayers(pData.players ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleSelect = (instId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(instId)) return prev.filter((x) => x !== instId);
      if (prev.length >= 3) return [...prev.slice(1), instId];
      return [...prev, instId];
    });
  };

  const handleStartBattle = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const res = await fetch('/api/battles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          difficulty,
          opponentId,
          instanceIds: selectedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? 'Erro ao iniciar batalha.');
        return;
      }
      await new Promise((r) => setTimeout(r, 2100));
      setActiveBattle(data.battle);
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const saveDefense = async () => {
    const res = await fetch('/api/battles', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instanceIds: selectedIds }),
    });
    setMessage(res.ok ? 'Time de defesa salvo!' : (await res.json()).error);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando Arena de Batalha...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="cv-panel p-8 text-center">
          <Swords className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="font-display mt-3 text-2xl font-bold text-white">
            Arena de Batalha
          </h1>
          <p className="mt-2 text-sm font-semibold text-slate-400">
            Entre com sua conta do Discord para enfrentar bots ou amigos e ganhar XP!
          </p>
          <Link
            href="/login"
            className="font-display mt-5 inline-flex items-center gap-2 rounded-xl border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 bg-[#5865F2] px-5 py-3 text-sm font-bold text-white"
          >
            <LogIn className="h-4 w-4" />
            Entrar com Discord
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ '--c': '#f43f5e' } as React.CSSProperties} className="cv-page cv-batalhas mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="cv-hero  p-6 sm:p-8">
        <h1 className="font-display text-3xl font-bold text-white">
          Arena de Batalha Card Verse
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-300">
          Toque na sua carta e depois no alvo (ou arraste) para atacar. Quebre as 3 para vencer!
        </p>
      </section>

      {message && (
        <div className="rounded-2xl border-2 border-amber-400/45 bg-amber-950/40 px-5 py-3 text-sm font-bold text-amber-200">
          {message}
        </div>
      )}

      {activeBattle && (
        <DuelArena key={activeBattle.id} id={activeBattle.id} initial={activeBattle.rounds}
          onExit={() => { setActiveBattle(null); void loadData(); }} />
      )}

      {!activeBattle && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[['1', 'Monte seu time', 'Escolha até 3 cartas.'], ['2', 'Escolha o rival', 'Bot ou o time de um amigo.'], ['3', 'Lute e ganhe', mode === 'pvp' ? 'Vitória: 220 XP + 40 cristais (1ª do dia por amigo)' : 'XP e cristais nas 10 primeiras lutas do dia.']].map(([n, t, d]) => (
            <div key={n} className="cv-panel flex items-center gap-3 p-4">
              <b className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-lg text-black">{n}</b>
              <div><p className="font-display font-bold text-white">{t}</p><p className="text-xs text-slate-400">{d}</p></div>
            </div>
          ))}
        </div>
      )}
      {busy && <BattleLoading />}

      {/* New Battle Setup */}
      {!activeBattle && (
        <section className="cv-panel space-y-6 p-6">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setMode('bot')}
              className={`font-display flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-bold ${
                mode === 'bot'
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-white/15 bg-black/40 text-slate-400'
              }`}
            >
              <Bot className="h-4 w-4" />
              Contra Bot
            </button>
            <button
              type="button"
              onClick={() => setMode('pvp')}
              className={`font-display flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-bold ${
                mode === 'pvp'
                  ? 'border-fuchsia-400 bg-fuchsia-500/20 text-white'
                  : 'border-white/15 bg-black/40 text-slate-400'
              }`}
            >
              <Users className="h-4 w-4" />
              Contra Jogador (PvP)
            </button>
          </div>

          {mode === 'bot' ? (
            <div className="flex flex-wrap gap-2.5">
                {([
                  { id: 'easy', label: 'Fácil · vitória 15 XP e 5 cristais' },
                  { id: 'medium', label: 'Médio · vitória 25 XP e 10 cristais' },
                  { id: 'hard', label: 'Difícil · vitória 40 XP e 20 cristais' },
                ] as const).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id)}
                  className={`rounded-xl border-2 px-3.5 py-2 text-xs font-bold ${
                    difficulty === d.id
                      ? 'border-amber-400 bg-amber-950/50 text-amber-200'
                      : 'border-white/10 bg-black/40 text-slate-300'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <button type="button" onClick={() => setOpponentId('random')}
                className={`${opponentId === 'random' ? 'cv-btn-primary' : 'cv-btn-dark'} flex items-center gap-2 px-5 py-3 text-sm`}>
                <Shuffle className="h-4 w-4" /> Adversário aleatório
              </button>
              <FriendCode onFound={(p) => setOpponentId(p.id)} />
            </div>
          )}

          {/* Pick 1-3 Cards */}
          <div>
            <h3 className="font-display text-sm font-bold text-slate-200">
              Selecione até 3 cartas do seu inventário ({selectedIds.length}/3):
            </h3>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {myInstances.map((inst) => {
                const card = cardsMap.get(inst.cardId);
                if (!card) return null;
                const selected = selectedIds.includes(inst.instanceId);
                return (
                  <button key={inst.instanceId} type="button" onClick={() => toggleSelect(inst.instanceId)}
                    className={`relative aspect-[3/4] overflow-hidden rounded-2xl border-2 text-left transition hover:-translate-y-1 ${selected ? '-translate-y-2 border-cyan-300 shadow-[0_0_30px_#22d3ee]' : 'border-white/15'}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={card.imageUrl} alt={card.name} className="h-full w-full object-cover" />
                    {selected && <span className="font-display absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-cyan-300 text-base font-black text-black">{selectedIds.indexOf(inst.instanceId) + 1}</span>}
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent p-2 pt-8">
                      <b className="font-display block truncate text-sm text-white">{card.name}</b>
                      <span className="text-[10px] font-bold text-slate-300">ATQ {card.stats.strength} · VEL {card.stats.speed} · DEF {card.stats.defense}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button type="button" disabled={!selectedIds.length} onClick={() => void saveDefense()}
            className="cv-btn-dark mr-3 px-4 py-3 text-sm disabled:opacity-50">
            Salvar como time de defesa
          </button>

          <button
            type="button"
            disabled={busy || selectedIds.length === 0 || (mode === 'pvp' && !opponentId)}
            onClick={() => void handleStartBattle()}
            className="cv-btn-primary px-6 py-3 text-sm disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Swords className="h-4 w-4" />
            )}
            {mode === 'bot' ? 'Iniciar Batalha contra Bot' : (opponentId === 'random' ? 'Procurar adversário' : 'Atacar time do amigo')}
          </button>
        </section>
      )}

      {/* Battle History & Pending PvP */}
      <BattleHistory battles={battles} me={currentUserId} />
    </div>
  );
}
