'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Gem,
  Loader2,
  LogIn,
  PackageOpen,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import { RARITY_THEMES } from '@/lib/rarity';
import type { DailyShopSlot } from '@/app/api/shop/route';
import type { CardDefinition } from '@/types/card';

function formatCountdown(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Atualizando...';
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export default function DailyShopPage() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(true);
  const [crystals, setCrystals] = useState(0);
  const [expiresAt, setExpiresAt] = useState('');
  const [countdown, setCountdown] = useState('--:--:--');
  const [slots, setSlots] = useState<DailyShopSlot[]>([]);
  const [buyingIdx, setBuyingIdx] = useState<number | null>(null);
  const [wonCard, setWonCard] = useState<CardDefinition | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadShop = useCallback(async () => {
    try {
      const res = await fetch('/api/shop', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setAuthenticated(Boolean(data.authenticated));
        setCrystals(data.crystals ?? 0);
        setExpiresAt(data.expiresAt ?? '');
        if (data.expiresAt) {
          setCountdown(formatCountdown(data.expiresAt));
        }
        setSlots(data.slots ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  useEffect(() => {
    if (!expiresAt) return;
    const id = setInterval(() => {
      setCountdown(formatCountdown(expiresAt));
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const handleBuy = async (slotIndex: number) => {
    setBuyingIdx(slotIndex);
    setFeedback(null);
    setWonCard(null);
    try {
      const res = await fetch('/api/shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotIndex }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error ?? 'Não foi possível concluir a compra.',
        });
        return;
      }

      setWonCard(data.grantedCard ?? null);
      setFeedback({
        type: 'success',
        text: `Você adquiriu ${data.grantedCard?.name ?? 'uma carta'} na Loja Diária!`,
      });
      await loadShop();
    } finally {
      setBuyingIdx(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando Loja Diária...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Shop Header */}
      <section className="cv-panel p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-fuchsia-400/45 bg-fuchsia-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-fuchsia-200">
              <ShoppingBag className="h-4 w-4 text-fuchsia-300" />
              Loja Rotativa • Temporada 01
            </div>
            <h1 className="font-display mt-3 text-3xl font-bold text-white sm:text-4xl">
              Ofertas Diárias em Destaque
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-300">
              Pacotes surpresa Épicos, Lendários ou Míticos e cartas em destaque. A loja gira automaticamente a cada 12 horas!
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border-2 border-amber-400/35 bg-black/50 px-5 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-amber-300">
                <Clock className="h-3.5 w-3.5" />
                Próxima Rotação
              </div>
              <div className="font-mono mt-0.5 text-xl font-bold text-white">
                {countdown}
              </div>
            </div>

            <div className="rounded-2xl border-2 border-cyan-400/35 bg-black/50 px-5 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-cyan-300">
                <Gem className="h-3.5 w-3.5" />
                Seus Cristais
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-white">
                {crystals}
              </div>
            </div>
          </div>
        </div>
      </section>

      {!authenticated && (
        <div className="cv-panel flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
          <p className="text-sm font-semibold text-slate-300">
            Entre com Discord para usar seus Cristais e comprar ofertas da Loja Diária.
          </p>
          <Link
            href="/login"
            className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 bg-[#5865F2] px-5 py-2.5 text-xs font-bold text-white"
          >
            <LogIn className="h-4 w-4" />
            Entrar com Discord
          </Link>
        </div>
      )}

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

      {wonCard && (
        <section className="cv-panel flex flex-col items-center gap-4 p-6 text-center">
          <span className="font-display inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-extrabold uppercase text-slate-950">
            <Sparkles className="h-3.5 w-3.5" />
            Compra Confirmada!
          </span>
          <HoloCard card={wonCard} owned size="md" />
        </section>
      )}

      {/* 4 Featured Valorant-Style Slots */}
      <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {slots.map((slot) => {
          const theme = RARITY_THEMES[slot.rarity];

          return (
            <div
              key={slot.slotIndex}
              className={`cv-panel flex flex-col justify-between p-5 ${
                slot.purchased ? 'opacity-70' : ''
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${theme.badgeClass}`}
                  >
                    {slot.itemType === 'surprise_pack'
                      ? 'Pacote Surpresa'
                      : theme.label}
                  </span>
                  <span className="font-display flex items-center gap-1 text-sm font-bold text-cyan-300">
                    <Gem className="h-3.5 w-3.5" />
                    {slot.price}
                  </span>
                </div>

                {slot.card ? (
                  <div className="flex justify-center">
                    <HoloCard card={slot.card} owned size="sm" />
                  </div>
                ) : (
                  <div className="flex aspect-[5/7] flex-col items-center justify-center rounded-2xl border-2 border-white/15 bg-gradient-to-b from-[#1b1438] via-[#10142a] to-[#080b16] p-4 text-center shadow-inner">
                    <div
                      className={`flex h-20 w-20 items-center justify-center rounded-3xl border-2 ${theme.borderClass} bg-black/50 shadow-xl`}
                    >
                      <PackageOpen className={`h-10 w-10 ${theme.textClass}`} />
                    </div>
                    <span className="font-display mt-4 text-base font-bold text-white">
                      {slot.title}
                    </span>
                    <span className="mt-1 text-xs font-semibold text-slate-300">
                      {slot.subtitle}
                    </span>
                  </div>
                )}

                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    {slot.title}
                  </h3>
                  <p className="text-xs font-semibold text-slate-400">
                    {slot.subtitle}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                {slot.purchased ? (
                  <div className="font-display flex items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 py-2.5 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Adquirido
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!authenticated || buyingIdx !== null}
                    onClick={() => void handleBuy(slot.slotIndex)}
                    className="cv-btn-primary w-full py-2.5 text-xs disabled:opacity-50"
                  >
                    {buyingIdx === slot.slotIndex ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Gem className="h-4 w-4" />
                    )}
                    Comprar por {slot.price} Cristais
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
