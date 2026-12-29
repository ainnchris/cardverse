'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  Check,
  History,
  Loader2,
  LogIn,
  Search,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import { RARITY_THEMES } from '@/lib/rarity';
import type { CardDefinition, CardInstance, CardRarity } from '@/types/card';

interface PublicPlayer {
  id: string;
  username: string;
  avatar_url: string | null;
  level: number;
}

interface RemoteInventoryItem {
  instance_id: string;
  card_id: string;
  cards: {
    id: string;
    code: string;
    name: string;
    image_url: string;
    rarity: CardRarity;
  } | null;
}

interface TradeRecord {
  id: string;
  senderId: string;
  recipientId: string;
  sender: PublicPlayer | null;
  recipient: PublicPlayer | null;
  offeredItems: RemoteInventoryItem[];
  requestedItems: RemoteInventoryItem[];
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  note: string | null;
  createdAt: string;
}

export default function TradesPage() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [myCardsMap, setMyCardsMap] = useState<Map<string, CardDefinition>>(new Map());
  const [myInstances, setMyInstances] = useState<CardInstance[]>([]);

  const [playerQuery, setPlayerQuery] = useState('');
  const [players, setPlayers] = useState<PublicPlayer[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<PublicPlayer | null>(null);
  const [partnerInventory, setPartnerInventory] = useState<RemoteInventoryItem[]>([]);

  const [offeredIds, setOfferedIds] = useState<string[]>([]);
  const [requestedIds, setRequestedIds] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const [trades, setTrades] = useState<TradeRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((c) => (c?.text === text ? null : c));
    }, 5000);
  };

  const loadAll = useCallback(async () => {
    try {
      const [meRes, cardsRes, invRes, tradesRes, playersRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/cards', { cache: 'no-store' }),
        fetch('/api/inventory', { cache: 'no-store' }),
        fetch('/api/trades', { cache: 'no-store' }),
        fetch('/api/players', { cache: 'no-store' }),
      ]);

      const me = await meRes.json();
      if (me.mode === 'supabase' && !me.profile) {
        setAuthenticated(false);
        return;
      }
      setAuthenticated(true);

      const cardsData = await cardsRes.json();
      const map = new Map<string, CardDefinition>();
      for (const c of cardsData.cards ?? []) {
        map.set(c.id, c);
      }
      setMyCardsMap(map);

      const invData = await invRes.json();
      setMyInstances(
        (invData.instances ?? []).filter(
          (i: CardInstance) => !i.lockedInTradeId
        )
      );

      if (tradesRes.ok) {
        const tData = await tradesRes.json();
        setCurrentUserId(tData.currentUserId ?? null);
        setTrades(tData.trades ?? []);
      }

      if (playersRes.ok) {
        const pData = await playersRes.json();
        const loadedPlayers: PublicPlayer[] = pData.players ?? [];
        setPlayers(loadedPlayers);

        if (typeof window !== 'undefined') {
          const targetId = new URLSearchParams(window.location.search).get('player');
          if (targetId) {
            const found = loadedPlayers.find((p) => p.id === targetId);
            if (found) {
              setSelectedPlayer(found);
              const invPartner = await fetch(
                `/api/players?withInventoryFor=${encodeURIComponent(found.id)}`,
                { cache: 'no-store' }
              );
              if (invPartner.ok) {
                const invPartnerData = await invPartner.json();
                setPartnerInventory(invPartnerData.inventory ?? []);
              }
            }
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSearchPlayers = async (q: string) => {
    setPlayerQuery(q);
    const res = await fetch(`/api/players?q=${encodeURIComponent(q)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      setPlayers(data.players ?? []);
    }
  };

  const handleSelectPlayer = async (player: PublicPlayer) => {
    setSelectedPlayer(player);
    setRequestedIds([]);
    const res = await fetch(
      `/api/players?withInventoryFor=${encodeURIComponent(player.id)}`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json();
      setPartnerInventory(data.inventory ?? []);
    }
  };

  const toggleId = (list: string[], setList: (v: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSendTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayer) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: selectedPlayer.id,
          offeredInstanceIds: offeredIds,
          requestedInstanceIds: requestedIds,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showFeedback('error', data.error ?? 'Erro ao enviar proposta.');
        return;
      }
      showFeedback('success', `Proposta enviada para ${selectedPlayer.username}!`);
      setOfferedIds([]);
      setRequestedIds([]);
      setNote('');
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespond = async (
    tradeId: string,
    action: 'accept' | 'decline' | 'cancel'
  ) => {
    const res = await fetch(`/api/trades/${tradeId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      showFeedback('error', data.error ?? 'Erro ao processar troca.');
      return;
    }
    showFeedback(
      'success',
      action === 'accept'
        ? 'Troca confirmada e cartas transferidas com segurança!'
        : action === 'decline'
        ? 'Proposta recusada.'
        : 'Proposta cancelada e cartas liberadas.'
    );
    await loadAll();
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando central de trocas...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="cv-panel p-8 text-center">
          <ArrowLeftRight className="mx-auto h-10 w-10 text-emerald-400" />
          <h1 className="font-display mt-3 text-2xl font-bold text-white">
            Central de Trocas
          </h1>
          <p className="mt-2 text-sm font-semibold text-slate-400">
            Entre com sua conta do Discord para negociar cartas com seus amigos.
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

  const statusLabels: Record<TradeRecord['status'], string> = {
    pending: 'Pendente',
    accepted: 'Concluída',
    declined: 'Recusada',
    cancelled: 'Cancelada',
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="cv-panel p-6 sm:p-8">
        <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-emerald-400/45 bg-emerald-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200">
          <ArrowLeftRight className="h-4 w-4 text-emerald-300" />
          Etapa 4 • Trocas Atômicas
        </div>
        <h1 className="font-display mt-3 text-3xl font-bold text-white">
          Central de Trocas entre Jogadores
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-300">
          Escolha exatamente quais cópias deseja oferecer e receber. As cartas só são transferidas quando o outro jogador confirmar.
        </p>
      </section>

      {feedback && (
        <div
          className={`rounded-2xl border-2 px-5 py-3.5 text-sm font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200'
              : 'border-rose-500/50 bg-rose-950/50 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* New Trade Proposal Builder */}
      <section className="cv-panel space-y-6 p-6">
        <h2 className="font-display text-xl font-bold text-white">
          Nova Proposta de Troca
        </h2>

        {/* 1. Select Player */}
        <div className="space-y-3">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={playerQuery}
              onChange={(e) => void handleSearchPlayers(e.target.value)}
              placeholder="Procurar jogador por nome..."
              className="w-full rounded-xl border-2 border-white/15 bg-black/50 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {players.length === 0 ? (
            <p className="text-xs font-semibold text-slate-400">
              Nenhum outro jogador encontrado ainda. Assim que seus amigos entrarem com Discord, eles aparecerão aqui!
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {players.map((p) => {
                const active = selectedPlayer?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void handleSelectPlayer(p)}
                    className={`flex items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-950/60 text-white'
                        : 'border-white/10 bg-black/40 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <UserCheck className="h-4 w-4 text-cyan-300" />
                    <span>{p.username}</span>
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] text-slate-950">
                      Nv.{p.level}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Pick Cards */}
        {selectedPlayer && (
          <form onSubmit={handleSendTrade} className="space-y-5">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* My Offered Copies */}
              <div className="rounded-2xl border-2 border-white/10 bg-black/35 p-4">
                <h3 className="font-display text-sm font-bold text-cyan-300">
                  Você Oferece ({offeredIds.length} selecionadas)
                </h3>
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {myInstances.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Nenhuma cópia disponível para troca.
                    </p>
                  ) : (
                    myInstances.map((inst) => {
                      const card = myCardsMap.get(inst.cardId);
                      if (!card) return null;
                      const selected = offeredIds.includes(inst.instanceId);
                      const theme = RARITY_THEMES[card.rarity];
                      return (
                        <button
                          key={inst.instanceId}
                          type="button"
                          onClick={() =>
                            toggleId(offeredIds, setOfferedIds, inst.instanceId)
                          }
                          className={`flex w-full items-center justify-between rounded-xl border-2 px-3 py-2 text-left text-xs transition ${
                            selected
                              ? 'border-cyan-400 bg-cyan-950/50 text-white'
                              : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={card.imageUrl}
                              alt={card.name}
                              className="h-9 w-7 rounded object-cover"
                            />
                            <div>
                              <div className="font-bold">
                                {card.code} {card.name}
                              </div>
                              <div className="font-mono text-[10px] text-slate-400">
                                ID: {inst.instanceId.slice(0, 8)}...
                              </div>
                            </div>
                          </div>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${theme.badgeClass}`}
                          >
                            {theme.label}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Requested Copies from Partner */}
              <div className="rounded-2xl border-2 border-white/10 bg-black/35 p-4">
                <h3 className="font-display text-sm font-bold text-fuchsia-300">
                  Você Recebe de {selectedPlayer.username} ({requestedIds.length}{' '}
                  selecionadas)
                </h3>
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {partnerInventory.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Este jogador não possui cartas disponíveis no momento.
                    </p>
                  ) : (
                    partnerInventory.map((item) => {
                      const card = item.cards;
                      if (!card) return null;
                      const selected = requestedIds.includes(item.instance_id);
                      const theme = RARITY_THEMES[card.rarity];
                      return (
                        <button
                          key={item.instance_id}
                          type="button"
                          onClick={() =>
                            toggleId(
                              requestedIds,
                              setRequestedIds,
                              item.instance_id
                            )
                          }
                          className={`flex w-full items-center justify-between rounded-xl border-2 px-3 py-2 text-left text-xs transition ${
                            selected
                              ? 'border-fuchsia-400 bg-fuchsia-950/50 text-white'
                              : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={card.image_url}
                              alt={card.name}
                              className="h-9 w-7 rounded object-cover"
                            />
                            <div>
                              <div className="font-bold">
                                {card.code} {card.name}
                              </div>
                              <div className="font-mono text-[10px] text-slate-400">
                                ID: {item.instance_id.slice(0, 8)}...
                              </div>
                            </div>
                          </div>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${theme.badgeClass}`}
                          >
                            {theme.label}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                maxLength={160}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Mensagem opcional da proposta..."
                className="flex-1 rounded-xl border-2 border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={
                  submitting ||
                  offeredIds.length === 0 ||
                  requestedIds.length === 0
                }
                className="cv-btn-primary px-6 py-3 text-sm disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Enviar Proposta
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Proposals & Trade History */}
      <section className="cv-panel space-y-4 p-6">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-cyan-300" />
          <h2 className="font-display text-xl font-bold text-white">
            Propostas &amp; Histórico ({trades.length})
          </h2>
        </div>

        {trades.length === 0 ? (
          <p className="text-sm font-semibold text-slate-400">
            Nenhuma proposta de troca registrada ainda.
          </p>
        ) : (
          <div className="space-y-3">
            {trades.map((trade) => {
              const isIncoming = trade.recipientId === currentUserId;
              const isPending = trade.status === 'pending';

              return (
                <div
                  key={trade.id}
                  className="flex flex-col gap-4 rounded-2xl border-2 border-white/10 bg-black/40 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-lg px-2.5 py-0.5 font-bold uppercase ${
                          trade.status === 'accepted'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : trade.status === 'pending'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-700/40 text-slate-400'
                        }`}
                      >
                        {statusLabels[trade.status]}
                      </span>
                      <span className="font-bold text-white">
                        {trade.sender?.username ?? 'Jogador'} →{' '}
                        {trade.recipient?.username ?? 'Jogador'}
                      </span>
                      <span className="text-slate-500">
                        {new Date(trade.createdAt).toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-slate-300">
                      <span>
                        <strong>Oferece:</strong>{' '}
                        {trade.offeredItems
                          .map((i) => i.cards?.name ?? i.instance_id.slice(0, 8))
                          .join(', ')}
                      </span>
                      <span>•</span>
                      <span>
                        <strong>Pede:</strong>{' '}
                        {trade.requestedItems
                          .map((i) => i.cards?.name ?? i.instance_id.slice(0, 8))
                          .join(', ')}
                      </span>
                    </div>
                  </div>

                  {isPending && (
                    <div className="flex items-center gap-2">
                      {isIncoming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleRespond(trade.id, 'accept')}
                            className="cv-btn-primary px-4 py-2 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Aceitar Troca
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRespond(trade.id, 'decline')}
                            className="cv-btn-dark px-4 py-2 text-xs text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                            Recusar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleRespond(trade.id, 'cancel')}
                          className="cv-btn-dark px-4 py-2 text-xs text-amber-300"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancelar Proposta
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
