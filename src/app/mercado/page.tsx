'use client';

import { boostedStat, CAP, MAX_LEVEL, STEP } from '@/lib/balance';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpCircle,
  Loader2,
  LogIn,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Swords,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import { RARITY_THEMES } from '@/lib/rarity';
import type { CardDefinition, CardInstance, CardRarity } from '@/types/card';

interface MarketListing {
  id: string;
  seller_id: string;
  instance_id: string;
  currency_type: 'upgrade_points' | 'xp';
  price: number;
  cards: {
    id: string;
    code: string;
    name: string;
    image_url: string;
    rarity: CardRarity;
    strength: number;
    speed: number;
    defense: number;
  } | null;
  profiles: {
    id: string;
    username: string;
    level: number;
  } | null;
}

function EvolvePreview({ inst, cardsMap, points }: { inst?: unknown; cardsMap: Map<string, CardDefinition>; points: number }) {
  const c = inst as { cardId: string; upgradeLevel?: number; bonusStrength?: number; bonusSpeed?: number; bonusDefense?: number } | undefined;
  const card = c && cardsMap.get(c.cardId);
  if (!c || !card) return <p className="rounded-xl bg-black/40 p-4 text-sm text-slate-300">Você tem <b className="text-pink-300">{points} PM</b>. Escolha uma carta para ver o custo.</p>;
  const level = c.upgradeLevel ?? 0;
  const max = level >= MAX_LEVEL;
  const cost = 20 + level * 10;
  const rows = [['Força', card.stats.strength, c.bonusStrength], ['Velocidade', card.stats.speed, c.bonusSpeed], ['Defesa', card.stats.defense, c.bonusDefense]] as const;
  return (
    <div className="space-y-3 rounded-2xl bg-black/40 p-4">
      <p className="font-display font-bold text-white">{max ? 'Nível máximo' : `Nível ${level} para ${level + 1}`}</p>
      {rows.map(([name, base, bonus]) => {
        const now = boostedStat(base, card.rarity, bonus ?? 0);
        const next = max ? now : boostedStat(base, card.rarity, (bonus ?? 0) + STEP);
        const cap = CAP[card.rarity];
        return (
          <div key={name}>
            <div className="flex justify-between text-xs text-slate-300"><span>{name}</span><b>{now}{next > now && <span className="text-emerald-300"> +{next - now}</span>} de {cap} ({Math.round((now / cap) * 100)}%)</b></div>
            <div className="relative h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="absolute inset-y-0 left-0 bg-emerald-400/50" style={{ width: `${(next / cap) * 100}%` }} />
              <div className="absolute inset-y-0 left-0 bg-fuchsia-500" style={{ width: `${(now / cap) * 100}%` }} />
            </div>
          </div>
        );
      })}
      {!max && (
        <p className={`text-sm font-bold ${points >= cost ? 'text-emerald-300' : 'text-rose-300'}`}>
          Custa {cost} PM. Você tem {points}. {points >= cost ? `Sobram ${points - cost}.` : `Faltam ${cost - points}.`}
        </p>
      )}
    </div>
  );
}

export default function MarketPage() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [upgradePoints, setUpgradePoints] = useState(0);
  const [xp, setXp] = useState(0);
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [systemValues, setSystemValues] = useState<
    Record<CardRarity, { upgrade_points: number; xp: number }>
  >({
    common: { upgrade_points: 10, xp: 25 },
    rare: { upgrade_points: 25, xp: 65 },
    epic: { upgrade_points: 60, xp: 160 },
    legendary: { upgrade_points: 150, xp: 400 },
    mythic: { upgrade_points: 400, xp: 1000 },
  });
  const [marketValues, setMarketValues] = useState<
    Record<CardRarity, { upgrade_points: number; xp: number }>
  >({
    common: { upgrade_points: 18, xp: 40 },
    rare: { upgrade_points: 45, xp: 110 },
    epic: { upgrade_points: 110, xp: 260 },
    legendary: { upgrade_points: 260, xp: 650 },
    mythic: { upgrade_points: 650, xp: 1600 },
  });

  const [cardsMap, setCardsMap] = useState<Map<string, CardDefinition>>(
    new Map()
  );
  const [myInstances, setMyInstances] = useState<CardInstance[]>([]);

  const [selectedInstanceId, setSelectedInstanceId] = useState('');
  const [sellMode, setSellMode] = useState<'market' | 'system'>('market');
  const [currencyType, setCurrencyType] = useState<'upgrade_points' | 'xp'>(
    'upgrade_points'
  );

  const [upgradeInstanceId, setUpgradeInstanceId] = useState('');
  const [upgradeAttr, setUpgradeAttr] = useState<
    'strength' | 'speed' | 'defense'
  >('strength');

  const [busy, setBusy] = useState(false);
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

  const loadMarket = useCallback(async () => {
    try {
      const [meRes, marketRes, cardsRes, invRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/market', { cache: 'no-store' }),
        fetch('/api/cards', { cache: 'no-store' }),
        fetch('/api/inventory', { cache: 'no-store' }),
      ]);

      const me = await meRes.json();
      if (me.mode === 'supabase' && !me.profile) {
        setAuthenticated(false);
        return;
      }
      setAuthenticated(true);

      if (marketRes.ok) {
        const m = await marketRes.json();
        setListings(m.listings ?? []);
        setCurrentUserId(m.currentUserId ?? null);
        setUpgradePoints(m.upgradePoints ?? 0);
        setXp(m.xp ?? 0);
        if (m.systemValues) setSystemValues(m.systemValues);
        if (m.marketValues) setMarketValues(m.marketValues);
      }

      const cData = await cardsRes.json();
      setCardsMap(
        new Map((cData.cards ?? []).map((c: CardDefinition) => [c.id, c]))
      );

      const iData = await invRes.json();
      setMyInstances(
        (iData.instances ?? []).filter(
          (i: CardInstance) => !i.lockedInTradeId
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  const handleSellSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstanceId) return;
    setBusy(true);
    try {
      const payload =
        sellMode === 'system'
          ? {
              action: 'sell_system',
              instanceId: selectedInstanceId,
              currencyType,
            }
          : {
              action: 'list',
              instanceId: selectedInstanceId,
              currencyType,
            };

      const res = await fetch('/api/market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showFeedback('error', data.error ?? 'Erro ao vender carta.');
        return;
      }

      showFeedback(
        'success',
        sellMode === 'system'
          ? `Carta vendida ao Sistema! Você recebeu +${data.reward} ${
              currencyType === 'xp' ? 'XP' : 'Pontos de Melhoria'
            }.`
          : 'Carta anunciada no Mercado Global!'
      );
      setSelectedInstanceId('');
      await loadMarket();
    } finally {
      setBusy(false);
    }
  };

  const handleBuy = async (listingId: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'buy', listingId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showFeedback('error', data.error ?? 'Erro ao comprar carta.');
        return;
      }
      showFeedback('success', 'Carta comprada e adicionada ao seu inventário!');
      await loadMarket();
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (listingId: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel', listingId }),
      });
      if (res.ok) {
        showFeedback('success', 'Anúncio cancelado e carta devolvida.');
        await loadMarket();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upgradeInstanceId) return;
    setBusy(true);
    try {
      const res = await fetch('/api/inventory/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceId: upgradeInstanceId,
          attribute: upgradeAttr,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showFeedback('error', data.error ?? 'Erro ao melhorar carta.');
        return;
      }
      showFeedback(
        'success',
        `Melhoria aplicada! Carta agora está +${data.newUpgradeLevel} (+3 em cada atributo).`
      );
      await loadMarket();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando Mercado Global...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="cv-panel p-8 text-center">
          <Store className="mx-auto h-10 w-10 text-amber-400" />
          <h1 className="font-display mt-3 text-2xl font-bold text-white">
            Mercado Global &amp; Melhorias
          </h1>
          <p className="mt-2 text-sm font-semibold text-slate-400">
            Entre na sua conta para vender cartas, comprar no mercado ou melhorar seus atributos.
          </p>
          <Link
            href="/login"
            className="font-display mt-5 inline-flex items-center gap-2 rounded-xl border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 bg-[#5865F2] px-5 py-3 text-sm font-bold text-white"
          >
            <LogIn className="h-4 w-4" />
            Entrar
          </Link>
        </div>
      </div>
    );
  }

  const selectedSellCard = myInstances.find(
    (i) => i.instanceId === selectedInstanceId
  );
  const selectedSellDef = selectedSellCard
    ? cardsMap.get(selectedSellCard.cardId)
    : undefined;

  return (
    <div style={{ '--c': '#f59e0b' } as React.CSSProperties} className="cv-page cv-mercado mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header + Balances */}
      <section className="cv-hero  p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">
              Venda Cartas, Ganhe XP ou Melhore seu Deck
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-300">
              Anuncie cartas para outros jogadores ou venda direto para o Sistema em troca de <strong>Pontos de Melhoria</strong> ou <strong>XP</strong>.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border-2 border-amber-400/35 bg-black/50 px-5 py-3">
              <div className="text-[11px] font-extrabold uppercase text-amber-300">
                Pontos de Melhoria
              </div>
              <div className="font-display text-2xl font-bold text-white">
                {upgradePoints} PM
              </div>
            </div>
            <div className="rounded-2xl border-2 border-cyan-400/35 bg-black/50 px-5 py-3">
              <div className="text-[11px] font-extrabold uppercase text-cyan-300">
                XP Disponível
              </div>
              <div className="font-display text-2xl font-bold text-white">
                {xp} XP
              </div>
            </div>
          </div>
        </div>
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

      {/* Sell & Upgrade Panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sell Card Form */}
        <form onSubmit={handleSellSubmit} className="cv-panel space-y-4 p-6">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
            <Tag className="h-5 w-5 text-cyan-300" />
            Vender Carta
          </h2>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSellMode('market')}
              className={`font-display flex-1 rounded-xl border-2 py-2 text-xs font-bold ${
                sellMode === 'market'
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-black/40 text-slate-400'
              }`}
            >
              Anunciar no Mercado Global
            </button>
            <button
              type="button"
              onClick={() => setSellMode('system')}
              className={`font-display flex-1 rounded-xl border-2 py-2 text-xs font-bold ${
                sellMode === 'system'
                  ? 'border-amber-400 bg-amber-500/20 text-white'
                  : 'border-white/10 bg-black/40 text-slate-400'
              }`}
            >
              Vender ao Sistema (Instantâneo)
            </button>
          </div>

          <select
            required
            value={selectedInstanceId}
            onChange={(e) => setSelectedInstanceId(e.target.value)}
            className="w-full rounded-xl border-2 border-white/15 bg-[#090d18] px-3.5 py-2.5 text-sm text-white"
          >
            <option value="">Selecione uma carta do seu inventário...</option>
            {myInstances.map((inst) => {
              const card = cardsMap.get(inst.cardId);
              if (!card) return null;
              return (
                <option key={inst.instanceId} value={inst.instanceId}>
                  {card.code} {card.name} ({RARITY_THEMES[card.rarity].label})
                </option>
              );
            })}
          </select>

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={currencyType}
              onChange={(e) =>
                setCurrencyType(e.target.value as 'upgrade_points' | 'xp')
              }
              className="rounded-xl border-2 border-white/15 bg-[#090d18] px-3.5 py-2.5 text-sm text-white"
            >
              <option value="upgrade_points">Receber Pontos de Melhoria</option>
              <option value="xp">Receber XP de Nível</option>
            </select>

            {sellMode === 'market' ? (
              <div className="flex items-center rounded-xl border-2 border-cyan-400/35 bg-cyan-950/30 px-3.5 py-2.5 text-xs font-bold text-cyan-200">
                {selectedSellDef
                  ? `Valor Fixo (Raridade): ${
                      marketValues[selectedSellDef.rarity][currencyType]
                    } ${currencyType === 'xp' ? 'XP' : 'PM'}`
                  : 'Valor definido pela raridade'}
              </div>
            ) : (
              <div className="flex items-center rounded-xl border-2 border-amber-400/30 bg-amber-950/30 px-3.5 py-2.5 text-xs font-bold text-amber-200">
                {selectedSellDef
                  ? `Valor do Sistema: +${
                      systemValues[selectedSellDef.rarity][currencyType]
                    } ${currencyType === 'xp' ? 'XP' : 'PM'}`
                  : 'Selecione uma carta'}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={busy || !selectedInstanceId}
            className="cv-btn-primary w-full py-3 text-sm disabled:opacity-50"
          >
            {sellMode === 'market' ? 'Publicar no Mercado' : 'Vender Agora'}
          </button>
        </form>

        {/* Upgrade Lab */}
        <form onSubmit={handleUpgrade} className="cv-panel space-y-4 p-6">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
            <ArrowUpCircle className="h-5 w-5 text-fuchsia-400" />
            Melhorar Carta (até o nível 5 · +3 em tudo por nível)
          </h2>

          <select
            required
            value={upgradeInstanceId}
            onChange={(e) => setUpgradeInstanceId(e.target.value)}
            className="w-full rounded-xl border-2 border-white/15 bg-[#090d18] px-3.5 py-2.5 text-sm text-white"
          >
            <option value="">Escolha a carta para evoluir...</option>
            {myInstances.map((inst) => {
              const card = cardsMap.get(inst.cardId);
              if (!card) return null;
              return (
                <option key={inst.instanceId} value={inst.instanceId}>
                  {card.code} {card.name} · Nível {Math.min(MAX_LEVEL, inst.upgradeLevel ?? 0)} de {MAX_LEVEL}
                </option>
              );
            })}
          </select>

          <EvolvePreview inst={myInstances.find((i) => i.instanceId === upgradeInstanceId)} cardsMap={cardsMap} points={upgradePoints} />

          <button
            type="submit"
            disabled={busy || !upgradeInstanceId}
            className="cv-btn-magenta w-full py-3 text-sm disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            Aplicar Melhoria (+1 nível)
          </button>
        </form>
      </div>

      {/* Global Market Listings */}
      <section className="cv-panel space-y-4 p-6">
        <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
          <ShoppingBag className="h-5 w-5 text-amber-400" />
          Anúncios Ativos no Mercado Global ({listings.length})
        </h2>

        {listings.length === 0 ? (
          <p className="text-sm font-semibold text-slate-400">
            Nenhuma carta anunciada no mercado no momento.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => {
              const card = item.cards;
              if (!card) return null;
              const isMine = item.seller_id === currentUserId;
              const theme = RARITY_THEMES[card.rarity];

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border-2 border-white/10 bg-black/45 p-4"
                >
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.image_url}
                      alt={card.name}
                      className="h-44 w-32 shrink-0 rounded-xl border border-white/20 object-cover shadow-xl transition hover:scale-105"
                    />
                    <div className="min-w-0 flex-1">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${theme.badgeClass}`}
                      >
                        {theme.label}
                      </span>
                      <div className="font-display mt-1 truncate text-base font-bold text-white">
                        {card.code} {card.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Vendedor: {item.profiles?.username ?? 'Jogador'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="font-display text-sm font-bold text-amber-300">
                      {item.price}{' '}
                      {item.currency_type === 'xp' ? 'XP' : 'PM'}
                    </span>

                    {isMine ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleCancel(item.id)}
                        className="cv-btn-dark px-3 py-1.5 text-xs text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancelar
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleBuy(item.id)}
                        className="cv-btn-primary px-4 py-1.5 text-xs"
                      >
                        Comprar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
