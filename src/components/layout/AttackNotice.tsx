'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Swords, X } from 'lucide-react';

type B = { mode: string; status: string; opponent_id: string | null; winner_side: string | null; finished_at: string | null; challenger?: { username: string } | null };

/** Avisa quando um amigo atacou o seu time desde a última visita. */
export function AttackNotice() {
  const path = usePathname();
  const [news, setNews] = useState<B[]>([]);
  useEffect(() => {
    void (async () => {
      try {
        const me = (await (await fetch('/api/auth/me')).json()).profile?.id;
        if (!me) return;
        const { battles = [] } = await (await fetch('/api/battles')).json();
        const seen = localStorage.getItem('cv-ataques') ?? '';
        setNews((battles as B[]).filter((b) => b.mode === 'pvp' && b.status === 'finished' && b.opponent_id === me && (b.finished_at ?? '') > seen));
      } catch {}
    })();
  }, [path]);
  if (!news.length) return null;
  const close = () => {
    try {
      localStorage.setItem('cv-ataques', news.map((b) => b.finished_at ?? '').sort().at(-1)!);
    } catch {}
    setNews([]);
  };
  const held = news[0].winner_side === 'opponent';
  return (
    <div className="cv-panel fixed bottom-4 left-4 z-[95] flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 p-4">
      <Swords className={`h-8 w-8 shrink-0 ${held ? 'text-emerald-400' : 'text-rose-400'}`} />
      <div className="min-w-0 flex-1 text-sm text-slate-200">
        <b className="font-display block text-white">{news[0].challenger?.username ?? 'Um jogador'} atacou você</b>
        {held ? 'Seu time venceu a defesa.' : 'Seu time foi derrotado.'}
        {news.length > 1 && ` E mais ${news.length - 1} ataque(s).`}
        <Link href="/batalhas" onClick={close} className="mt-1 block font-bold text-cyan-300 underline">Ver placar</Link>
      </div>
      <button type="button" onClick={close} aria-label="Fechar"><X className="h-4 w-4 text-slate-400" /></button>
    </div>
  );
}
