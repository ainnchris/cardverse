'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  Loader2,
  LogIn,
  Shield,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type {
  BattleAttribute,
  BattleCardSnapshot,
  BattleRoundResult,
  BotDifficulty,
} from '@/lib/server/battles';
import type { CardDefinition, CardInstance } from '@/types/card';

interface BattleRecord {
  id: string;
  mode: 'bot' | 'pvp';
  bot_difficulty: BotDifficulty | null;
  challenger_id: string;
  opponent_id: string | null;
  challenger_cards: BattleCardSnapshot[];
  opponent_cards: BattleCardSnapshot[];
  rounds: BattleRoundResult[];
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
  const [selectedAttr, setSelectedAttr] = useState<BattleAttribute>('strength');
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
        setBattles(bData.battles ?? []);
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
      if (data.battle.status === 'active') {
        setActiveBattle(data.battle);
      } else {
        setMessage('Desafio PvP enviado! Aguardando o oponente aceitar.');
      }
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const handlePlayRound = async (cardIndex: number) => {
    if (!activeBattle) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/battles/${activeBattle.id}/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardIndex, attribute: selectedAttr }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? 'Erro na jogada.');
        return;
      }
      setActiveBattle(data.battle);
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptPvp = async (battleId: string) => {
    if (selectedIds.length === 0) {
      setMessage('Selecione suas cartas abaixo antes de aceitar o desafio!');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/battles/${battleId}/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept_pvp', instanceIds: selectedIds }),
      });
      const data = await res.json();
      if (res.ok) {
        setActiveBattle(data.battle);
        await loadData();
      } else {
        setMessage(data.error ?? 'Erro ao aceitar desafio.');
      }
    } finally {
      setBusy(false);
    }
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
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="cv-panel p-6 sm:p-8">
        <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-rose-400/45 bg-rose-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-200">
          <Swords className="h-4 w-4 text-rose-300" />
          Etapa 5 • Melhor de 3 Rodadas
        </div>
        <h1 className="font-display mt-3 text-3xl font-bold text-white">
          Arena de Batalha Cardverse
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-300">
          Escolha até 3 cartas, selecione o atributo de combate (Força, Velocidade ou Defesa) em cada rodada e vença 2 rodadas para ganhar XP!
        </p>
      </section>

      {message && (
        <div className="rounded-2xl border-2 border-amber-400/45 bg-amber-950/40 px-5 py-3 text-sm font-bold text-amber-200">
          {message}
        </div>
      )}

      {/* Active Battle Arena */}
      {activeBattle && (
        <section className="cv-panel space-y-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                {activeBattle.status === 'finished'
                  ? 'Batalha Encerrada!'
                  : `Rodada ${activeBattle.current_round} de 3`}
              </h2>
              <p className="text-xs font-semibold text-slate-400">
                Placar: Você {activeBattle.challenger_score} x{' '}
                {activeBattle.opponent_score} Adversário
              </p>
            </div>

            {activeBattle.status === 'finished' && (
              <div className="flex items-center gap-3">
                <span className="font-display inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-sm font-extrabold text-slate-950">
                  <Trophy className="h-4 w-4" />+
                  {activeBattle.challenger_id === currentUserId
                    ? activeBattle.xp_awarded_challenger
                    : activeBattle.xp_awarded_opponent}{' '}
                  XP Ganhos!
                </span>
                <button
                  type="button"
                  onClick={() => setActiveBattle(null)}
                  className="cv-btn-dark px-4 py-2 text-xs"
                >
                  Nova Batalha
                </button>
              </div>
            )}
          </div>

          {/* Attribute selector */}
          {activeBattle.status === 'active' && (
            <div className="space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                1. Escolha o Atributo da Rodada:
              </div>
              <div className="flex flex-wrap gap-2.5">
                {(
                  [
                    { id: 'strength', label: 'Força', icon: Swords },
                    { id: 'speed', label: 'Velocidade', icon: Zap },
                    { id: 'defense', label: 'Defesa', icon: Shield },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedAttr(id)}
                    className={`font-display flex items-center gap-2 rounded-xl border-2 px-4 py-2 text-xs font-bold transition ${
                      selectedAttr === id
                        ? 'border-cyan-400 bg-cyan-500/25 text-white'
                        : 'border-white/15 bg-black/40 text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="pt-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                2. Clique na Carta para Jogar:
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {(activeBattle.challenger_id === currentUserId
                  ? activeBattle.challenger_cards
                  : activeBattle.opponent_cards
                ).map((c, idx) => (
                  <button
                    key={`${c.cardId}-${idx}`}
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePlayRound(idx)}
                    className="flex items-center gap-3 rounded-2xl border-2 border-white/15 bg-black/50 p-3 text-left transition hover:border-cyan-400"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.imageUrl}
                      alt={c.name}
                      className="h-14 w-11 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-display truncate text-sm font-bold text-white">
                        {c.name}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-300">
                        F:{c.strength} • V:{c.speed} • D:{c.defense}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Rounds Log */}
          {activeBattle.rounds.length > 0 && (
            <div className="space-y-2 border-t border-white/10 pt-4">
              {activeBattle.rounds.map((r) => (
                <div
                  key={r.round}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-4 py-2.5 text-xs"
                >
                  <span className="font-bold text-slate-300">
                    Rodada {r.round} ({r.attribute})
                  </span>
                  <span className="text-white">
                    {r.challengerCard.name} ({r.challengerValue}) vs{' '}
                    {r.opponentCard.name} ({r.opponentValue})
                  </span>
                  <span
                    className={`font-bold ${
                      r.winnerSide === 'challenger'
                        ? 'text-emerald-300'
                        : r.winnerSide === 'opponent'
                        ? 'text-rose-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {r.winnerSide === 'challenger'
                      ? 'Vitória'
                      : r.winnerSide === 'opponent'
                      ? 'Derrota'
                      : 'Empate'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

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
              {(
                [
                  { id: 'easy', label: 'Bot Fácil (60 XP)' },
                  { id: 'medium', label: 'Bot Médio (95 XP)' },
                  { id: 'hard', label: 'Bot Difícil (140 XP)' },
                ] as const
              ).map((d) => (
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
            <select
              value={opponentId}
              onChange={(e) => setOpponentId(e.target.value)}
              className="w-full max-w-sm rounded-xl border-2 border-white/15 bg-[#090d18] px-3.5 py-2.5 text-sm text-white"
            >
              <option value="">Selecione um amigo para desafiar...</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.username} (Nível {p.level})
                </option>
              ))}
            </select>
          )}

          {/* Pick 1-3 Cards */}
          <div>
            <h3 className="font-display text-sm font-bold text-slate-200">
              Selecione até 3 cartas do seu inventário ({selectedIds.length}/3):
            </h3>
            <div className="mt-3 grid max-h-64 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {myInstances.map((inst) => {
                const card = cardsMap.get(inst.cardId);
                if (!card) return null;
                const selected = selectedIds.includes(inst.instanceId);
                return (
                  <button
                    key={inst.instanceId}
                    type="button"
                    onClick={() => toggleSelect(inst.instanceId)}
                    className={`flex items-center gap-3 rounded-xl border-2 p-2.5 text-left text-xs transition ${
                      selected
                        ? 'border-cyan-400 bg-cyan-950/50 text-white'
                        : 'border-white/10 bg-black/35 text-slate-300'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.imageUrl}
                      alt={card.name}
                      className="h-11 w-9 rounded object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold">{card.name}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        F:{card.stats.strength} V:{card.stats.speed} D:
                        {card.stats.defense}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={busy || selectedIds.length === 0}
            onClick={() => void handleStartBattle()}
            className="cv-btn-primary px-6 py-3 text-sm disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Swords className="h-4 w-4" />
            )}
            {mode === 'bot' ? 'Iniciar Batalha contra Bot' : 'Enviar Desafio PvP'}
          </button>
        </section>
      )}

      {/* Battle History & Pending PvP */}
      <section className="cv-panel space-y-3 p-6">
        <h2 className="font-display text-lg font-bold text-white">
          Histórico &amp; Desafios ({battles.length})
        </h2>
        {battles.map((b) => {
          const canAccept =
            b.status === 'pending_accept' && b.opponent_id === currentUserId;
          const canResume = b.status === 'active';
          return (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-4 py-3 text-xs"
            >
              <div>
                <span className="font-bold uppercase text-cyan-300">
                  {b.mode === 'bot' ? `Bot (${b.bot_difficulty})` : 'PvP'}
                </span>{' '}
                • Placar {b.challenger_score} x {b.opponent_score} • Status:{' '}
                <strong className="text-white">{b.status}</strong>
              </div>
              <div className="flex gap-2">
                {canAccept && (
                  <button
                    type="button"
                    onClick={() => void handleAcceptPvp(b.id)}
                    className="cv-btn-primary px-3 py-1.5 text-xs"
                  >
                    Aceitar Desafio
                  </button>
                )}
                {canResume && (
                  <button
                    type="button"
                    onClick={() => setActiveBattle(b)}
                    className="cv-btn-dark px-3 py-1.5 text-xs"
                  >
                    Continuar Duelo
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
