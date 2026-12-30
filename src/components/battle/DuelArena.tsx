'use client';

import React, { useRef, useState } from 'react';
import { RARITY_THEMES } from '@/lib/rarity';
import { CHARGE, damage, front, ready, type Action, type Duel, type Ev, type Side, type Unit } from '@/lib/duel';

const CSS = `
@keyframes dShake{20%,60%{transform:translateX(-9px) rotate(-1deg)}40%,80%{transform:translateX(9px) rotate(1deg)}}
@keyframes dBreak{40%{transform:scale(1.15);filter:brightness(3)}100%{transform:scale(.3) rotate(25deg);filter:blur(10px);opacity:.12}}
@keyframes dPop{from{transform:scale(.2) rotate(-12deg);opacity:0}60%{transform:scale(1.15);opacity:1}}
@keyframes dRise{to{transform:translateY(-50px);opacity:0}}
`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Drag = { i: number; x0: number; y0: number; x: number; y: number; t: number };

export function DuelArena({ id, initial, onExit }: { id: string; initial: Duel; onExit: () => void }) {
  const [d, setD] = useState(initial);
  const [fx, setFx] = useState<Ev | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const [locked, setLocked] = useState(false);

  async function play(action: Action) {
    if (busy.current || d.winner) return;
    busy.current = true;
    setLocked(true);
    setError('');
    try {
      const res = await fetch(`/api/battles/${id}/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, turn: d.turn }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      const next: Duel = data.battle.rounds;
      let shown = d;
      for (const e of next.events) {
        setFx(e);
        await wait(e.special ? 1100 : 350);
        const key: Side = e.side === 'me' ? 'foe' : 'me';
        shown = { ...shown, [key]: shown[key].map((u, i) => (i === e.to ? { ...u, hp: e.hp } : u)) };
        setD(shown);
        await wait(800);
        setFx(null);
      }
      setD(next);
    } catch {
      setError('Sem conexão. Tente de novo.');
    } finally {
      busy.current = false;
      setLocked(false);
    }
  }

  function drop(e: React.PointerEvent) {
    if (!drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-u]');
    const [side, n] = el?.dataset.u?.split('-') ?? [];
    const held = Date.now() - drag.t >= 600 && Number(n) === drag.i && side === 'me';
    if (held && d.me[drag.i].charge >= CHARGE) void play({ a: drag.i, special: true });
    else if (side === 'foe' && Number(n) === front(d.foe)) void play({ a: drag.i });
    else if (side === 'me' && Number(n) !== drag.i && ready(d.me[Number(n)])) void play({ a: drag.i, b: Number(n) });
    setDrag(null);
  }

  const card = (u: Unit, side: Side, i: number) => {
    const color = RARITY_THEMES[u.rarity].accentHex;
    const attacking = fx?.side === side && fx.from.includes(i);
    const hit = fx && fx.side !== side && fx.to === i;
    const isFront = i === front(d[side]);
    const glow = side === 'me' && u.charge >= CHARGE && ready(u);
    return (
      <div key={i} data-u={`${side}-${i}`}
        onPointerDown={(e) => {
          if (side !== 'me' || !ready(u) || locked || d.winner) return;
          e.currentTarget.releasePointerCapture(e.pointerId);
          setDrag({ i, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: Date.now() });
        }}
        className="relative w-[29%] max-w-36 touch-none select-none transition-transform duration-200"
        style={{ transform: attacking ? `translateY(${side === 'me' ? -40 : 40}px) scale(1.1)` : isFront ? `translateY(${side === 'me' ? -12 : 12}px)` : undefined }}>
        <div className={`relative aspect-[3/4] overflow-hidden rounded-xl border-2 ${glow ? 'animate-pulse' : ''}`}
          style={{ borderColor: color, boxShadow: glow ? `0 0 34px 6px ${color}` : `0 0 12px ${color}66`,
            animation: u.hp <= 0 ? 'dBreak .7s forwards' : hit && fx.dmg ? 'dShake .45s' : undefined }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u.imageUrl} alt={u.name} draggable={false} className={`h-full w-full object-cover ${u.rest ? 'grayscale' : ''}`} />
          {/* rachaduras aumentam conforme a vida cai */}
          <svg viewBox="0 0 30 40" className="absolute inset-0 stroke-white" fill="none" strokeWidth=".35" style={{ opacity: 1 - u.hp / u.max }}>
            <path d="M15 18 8 9 9 0M15 18 26 12 30 4M15 18 19 29 16 40M15 18 4 25 0 34M19 29 30 33" />
          </svg>
          <span className="absolute left-1 top-1 rounded bg-black/80 px-1.5 text-[10px] font-bold text-white">
            {u.rest ? 'Descansando' : glow ? 'Segure!' : isFront ? 'Frente' : u.name}
          </span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded bg-white/10">
          <div className="h-full bg-emerald-400 transition-all duration-500" style={{ width: `${(u.hp / u.max) * 100}%` }} />
        </div>
        <div className="text-center font-mono text-[10px] text-slate-300">F{u.strength} V{u.speed} · {u.hp}</div>
        {hit && (
          <b className="font-display pointer-events-none absolute inset-x-0 top-1/3 text-center text-2xl text-amber-300 drop-shadow-[0_2px_2px_#000]"
            style={{ animation: 'dRise 1.1s forwards' }}>{fx.dodge ? 'Desviou!' : `-${fx.dmg}`}</b>
        )}
      </div>
    );
  };

  // prévia do dano enquanto arrasta
  let preview = '';
  if (drag) {
    const [side, n] = document.elementFromPoint(drag.x, drag.y)?.closest<HTMLElement>('[data-u]')?.dataset.u?.split('-') ?? [];
    if (side === 'foe') preview = Number(n) === front(d.foe) ? `-${damage(d.me, { a: drag.i })}` : 'Protegida';
    else if (side === 'me' && Number(n) !== drag.i && ready(d.me[Number(n)])) preview = `Dupla -${damage(d.me, { a: drag.i, b: Number(n) })}`;
  }

  return (
    <section className="cv-panel relative space-y-8 overflow-hidden p-4 sm:p-6"
      onPointerMove={(e) => drag && setDrag({ ...drag, x: e.clientX, y: e.clientY })}
      onPointerUp={drop} onPointerLeave={() => setDrag(null)} onContextMenu={(e) => e.preventDefault()}>
      <style>{CSS}</style>
      <div className="flex justify-center gap-[3%]">{d.foe.map((u, i) => card(u, 'foe', i))}</div>
      <div className="font-display text-center text-sm font-bold text-white">
        {error || (locked ? 'Lutando...' : d.winner ? (d.winner === 'me' ? 'Vitória!' : 'Derrota') : 'Sua vez')}
        {d.winner && !locked && <button type="button" onClick={onExit} className="cv-btn-primary ml-3 px-4 py-2 text-xs">Nova batalha</button>}
      </div>
      <div className="flex justify-center gap-[3%]">{d.me.map((u, i) => card(u, 'me', i))}</div>

      {drag && (
        <svg className="pointer-events-none fixed inset-0 z-50 !m-0 h-full w-full">
          <line x1={drag.x0} y1={drag.y0} x2={drag.x} y2={drag.y} stroke="#22d3ee" strokeWidth="5" strokeDasharray="10 7" strokeLinecap="round" />
          <circle cx={drag.x} cy={drag.y} r="11" fill="#22d3ee" />
          <text x={drag.x} y={drag.y - 26} textAnchor="middle" fill="#fcd34d" stroke="#000" strokeWidth="4" paintOrder="stroke" fontSize="24" fontWeight="800">{preview}</text>
        </svg>
      )}
      {fx?.special && (
        <div className="pointer-events-none fixed inset-0 z-50 !m-0 flex items-center justify-center bg-black/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={d[fx.side][fx.from[0]].imageUrl} alt="" className="h-2/3 rounded-3xl" style={{ animation: 'dPop .6s ease-out',
            boxShadow: `0 0 90px 30px ${RARITY_THEMES[d[fx.side][fx.from[0]].rarity].accentHex}` }} />
        </div>
      )}
    </section>
  );
}
