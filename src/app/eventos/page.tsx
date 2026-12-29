'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Gift,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { RARITY_THEMES } from '@/lib/rarity';
import type { CardRarity } from '@/types/card';

interface EventItem {
  id: string;
  title: string;
  description: string;
  max_supply: number | null;
  distributed_count: number;
  ends_at: string | null;
  is_active: boolean;
  cards: {
    id: string;
    code: string;
    name: string;
    image_url: string;
    rarity: CardRarity;
  } | null;
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [claimedIds, setClaimedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    try {
      const res = await fetch('/api/events', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events ?? []);
        setClaimedIds(data.claimedIds ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleClaim = async (eventId: string) => {
    setClaimingId(eventId);
    setFeedback(null);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'claim', eventId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? 'Erro ao resgatar carta do evento.');
        return;
      }
      setFeedback('Carta exclusiva resgatada e adicionada ao seu inventário!');
      await loadEvents();
    } finally {
      setClaimingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando eventos...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="cv-panel p-6 sm:p-8">
        <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-amber-400/45 bg-amber-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-200">
          <CalendarClock className="h-4 w-4 text-amber-300" />
          Etapa 6 • Edições Limitadas
        </div>
        <h1 className="font-display mt-3 text-3xl font-bold text-white">
          Eventos &amp; Cartas Exclusivas
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-300">
          Resgate cartas comemorativas e edições limitadas antes que o estoque acabe ou o evento encerre.
        </p>
      </section>

      {feedback && (
        <div className="rounded-2xl border-2 border-cyan-400/45 bg-cyan-950/40 px-5 py-3 text-sm font-bold text-cyan-200">
          {feedback}
        </div>
      )}

      {events.length === 0 ? (
        <div className="cv-panel p-12 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-slate-500" />
          <h2 className="font-display mt-3 text-lg font-bold text-white">
            Nenhum evento ativo no momento
          </h2>
          <p className="mt-1 text-xs font-semibold text-slate-400">
            Fique de olho! Novos eventos e edições limitadas podem ser lançados pelo administrador.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const alreadyClaimed = claimedIds.includes(ev.id);
            const soldOut =
              ev.max_supply !== null && ev.distributed_count >= ev.max_supply;
            const theme = ev.cards
              ? RARITY_THEMES[ev.cards.rarity]
              : RARITY_THEMES.epic;

            return (
              <div
                key={ev.id}
                className="cv-panel flex flex-col justify-between p-5"
              >
                <div className="space-y-3">
                  {ev.cards && (
                    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ev.cards.image_url}
                        alt={ev.cards.name}
                        className="h-16 w-12 rounded-xl object-cover"
                      />
                      <div>
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${theme.badgeClass}`}
                        >
                          {theme.label}
                        </span>
                        <div className="font-display mt-1 text-sm font-bold text-white">
                          {ev.cards.code} {ev.cards.name}
                        </div>
                      </div>
                    </div>
                  )}

                  <h3 className="font-display text-lg font-bold text-white">
                    {ev.title}
                  </h3>
                  <p className="text-xs font-semibold text-slate-300">
                    {ev.description}
                  </p>

                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>
                      Distribuídas: {ev.distributed_count}
                      {ev.max_supply ? ` / ${ev.max_supply}` : ' (Ilimitado)'}
                    </span>
                    {ev.ends_at && (
                      <span>
                        Até {new Date(ev.ends_at).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5">
                  {alreadyClaimed ? (
                    <div className="font-display flex items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 py-2.5 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Já Resgatada
                    </div>
                  ) : soldOut ? (
                    <div className="font-display rounded-xl border border-white/10 bg-black/40 py-2.5 text-center text-xs font-bold text-slate-400">
                      Edição Esgotada
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={claimingId === ev.id || !ev.is_active}
                      onClick={() => void handleClaim(ev.id)}
                      className="cv-btn-primary w-full py-2.5 text-xs"
                    >
                      {claimingId === ev.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Gift className="h-4 w-4" />
                      )}
                      Resgatar Carta do Evento
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
