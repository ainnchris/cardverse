'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RARITY_THEMES } from '@/lib/rarity';
import { startBattleMusic, playDuelSound as sfx } from '@/lib/sound';
import { chargeOf, damage, ready, type Action, type Duel, type Ev, type Side, type Unit } from '@/lib/duel';

const CSS = `
@keyframes dShake{20%,60%{transform:translateX(-9px) rotate(-1deg)}40%,80%{transform:translateX(9px) rotate(1deg)}}
@keyframes dBreak{40%{transform:scale(1.15);filter:brightness(3)}100%{transform:scale(.3) rotate(25deg);filter:blur(10px);opacity:.12}}
@keyframes dPop{from{transform:scale(.2) rotate(-12deg);opacity:0}60%{transform:scale(1.15);opacity:1}}
@keyframes dRise{0%{transform:scale(2.2)}20%{transform:scale(1)}to{transform:translateY(-55px);opacity:0}}
@keyframes dQuake{20%,60%{transform:translate(-14px,9px)}40%,80%{transform:translate(14px,-9px)}}
@keyframes dFlash{from{opacity:.55}to{opacity:0}}
@keyframes dRing{from{transform:scale(.2);opacity:1}to{transform:scale(2.4);opacity:0}}
@keyframes dSpark{from{transform:rotate(var(--a)) translateX(0);opacity:1}to{transform:rotate(var(--a)) translateX(90px);opacity:0}}
@keyframes dFall{to{transform:translateY(520px) rotate(540deg);opacity:0}}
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
  const [sel, setSel] = useState<number | null>(null);
  const [help, setHelp] = useState(false);
  const [hitting, setHitting] = useState(false);
  const arena = useRef<HTMLElement>(null);
  const [lunge, setLunge] = useState({ x: 0, y: 0 });

  const [muted, setMuted] = useState(false);
  // sai sozinho depois do resultado
  useEffect(() => {
    if (!d.winner || locked) return;
    const t = setTimeout(onExit, 4500);
    return () => clearTimeout(t);
  }, [d.winner, locked]); // eslint-disable-line react-hooks/exhaustive-deps
  const [reward, setReward] = useState<{ xp: number; crystals: number } | null>(null);
  useEffect(() => (muted || d.winner ? undefined : startBattleMusic()), [muted, d.winner]);

  async function play(action: Action) {
    if (busy.current || d.winner) return;
    busy.current = true;
    setLocked(true);
    setError('');
    setSel(null);
    try {
      const res = await fetch(`/api/battles/${id}/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, turn: d.turn }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      const next: Duel = data.battle.rounds;
      setReward(data.reward ?? null);
      let shown = d;
      for (const e of next.events) {
        const key: Side = e.side === 'me' ? 'foe' : 'me';
        const box = (n: string) => arena.current?.querySelector(`[data-u="${n}"]`)?.getBoundingClientRect();
        const from = box(`${e.side}-${e.from[0]}`);
        const to = box(`${key}-${e.to}`);
        if (e.special) sfx('special');
        setHitting(false);
        setFx(e);
        await wait(e.special ? 1100 : 250);
        if (from && to) setLunge({ x: (to.x - from.x) * 0.75, y: (to.y - from.y) * 0.6 });
        sfx('attack');
        await wait(300);
        sfx(e.dodge ? 'dodge' : e.hp <= 0 ? 'break' : 'hit');
        setHitting(true);
        shown = { ...shown, [key]: shown[key].map((u, i) => (i === e.to ? { ...u, hp: e.hp } : u)) };
        setD(shown);
        await wait(1100);
        setFx(null);
        await wait(200);
      }
      sfx(next.winner ? (next.winner === 'me' ? 'win' : 'lose') : 'turn');
      setD(next);
    } catch {
      setError('Sem conexão. Tente de novo.');
    } finally {
      busy.current = false;
      setLocked(false);
    }
  }

  /** O que acontece se a carta `i` for usada em `alvo`. */
  function actionFor(i: number, side?: string, n?: number): Action | null {
    if (side === 'foe' && n !== undefined && d.foe[n].hp > 0) return { a: i, t: n };
    if (side === 'me' && n !== undefined && n !== i && ready(d.me[n])) {
      // dupla: acerta a carta rival com menos vida
      const t = d.foe.map((u, k) => k).filter((k) => d.foe[k].hp > 0).sort((x, y) => d.foe[x].hp - d.foe[y].hp)[0];
      return { a: i, b: n, t };
    }
    return null;
  }

  function tap(side: Side, i: number) {
    if (locked || d.winner) return;
    const action = sel === null ? null : actionFor(sel, side, i);
    if (action) void play(action);
    else if (side === 'me' && ready(d.me[i])) {
      sfx('select');
      setSel(sel === i ? null : i);
    }
  }

  function drop(e: React.PointerEvent) {
    if (!drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-u]');
    const [side, n] = el?.dataset.u?.split('-') ?? [];
    const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 12;
    const action = moved && side ? actionFor(drag.i, side, Number(n)) : null;
    if (action) void play(action);
    else if (!moved && side) tap(side as Side, Number(n));
    setDrag(null);
  }

  const card = (u: Unit, side: Side, i: number) => {
    const color = RARITY_THEMES[u.rarity].accentHex;
    const attacking = fx?.side === side && fx.from.includes(i);
    const hit = fx && fx.side !== side && fx.to === i;
    const glow = side === 'me' && u.charge >= chargeOf(u) && ready(u);
    return (
      <div key={i} data-u={`${side}-${i}`}
        onClick={() => { if (side === 'foe') tap(side, i); }}
        onPointerDown={(e) => {
          if (side !== 'me' || !ready(u) || locked || d.winner) return;
          e.currentTarget.releasePointerCapture(e.pointerId);
          setDrag({ i, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: Date.now() });
        }}
        className="relative w-[min(29vw,19vh)] touch-none select-none transition-transform duration-200"
        style={{ zIndex: attacking ? 20 : undefined, transform: attacking
          ? (fx.from[0] === i ? `translate(${lunge.x}px, ${lunge.y}px) scale(1.15)` : 'scale(1.15)')
          : sel === i && side === 'me' ? 'translateY(-18px) scale(1.08)'
          : undefined }}>
        <div className={`relative aspect-[3/4] overflow-hidden rounded-xl border-2 ${glow ? 'animate-pulse' : ''}`}
          style={{ borderColor: color, boxShadow: glow ? `0 0 34px 6px ${color}` : `0 0 12px ${color}66`,
            animation: u.hp <= 0 ? 'dBreak .7s forwards' : hit && hitting && fx.dmg ? 'dShake .45s' : undefined,
            outline: sel !== null && actionFor(sel, side, i) ? `4px solid ${side === 'foe' ? '#fb7185' : '#34d399'}` : sel === i && side === 'me' ? '4px solid #22d3ee' : undefined }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u.imageUrl} alt={u.name} draggable={false} className={`h-full w-full object-cover ${u.rest ? 'grayscale' : ''}`} />
          {!!(u as { bonus?: number }).bonus && (
            <span className="absolute right-1 top-1 rounded bg-amber-400 px-1.5 text-[10px] font-black text-black">Nv {(u as { level?: number }).level} ▲{(u as { bonus?: number }).bonus}</span>
          )}
          {/* rachaduras aumentam conforme a vida cai */}
          <svg viewBox="0 0 30 40" className="absolute inset-0 stroke-white" fill="none" strokeWidth=".35" style={{ opacity: 1 - u.hp / u.max }}>
            <path d="M15 18 8 9 9 0M15 18 26 12 30 4M15 18 19 29 16 40M15 18 4 25 0 34M19 29 30 33" />
          </svg>
          <span className="absolute left-1 top-1 rounded bg-black/80 px-1.5 text-[10px] font-bold text-white">
            {u.rest ? 'Descansa' : glow ? 'Especial' : u.name}
          </span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded bg-white/10">
          <div className="h-full bg-emerald-400 transition-all duration-500" style={{ width: `${(u.hp / u.max) * 100}%` }} />
        </div>
        <div className="text-center text-[11px] font-bold text-slate-200">ATQ {u.strength} · VIDA {u.hp} · VEL {u.speed}</div>
        {sel !== null && actionFor(sel, side, i) && (
          <div className={`pointer-events-none absolute inset-x-0 top-1/2 animate-bounce rounded-lg py-1 text-center text-xs font-black text-black ${side === 'foe' ? 'bg-rose-400' : 'bg-emerald-400'}`}>
            {side === 'foe' ? 'ATACAR' : 'DUPLA'} -{damage(d.me, actionFor(sel, side, i)!)}
          </div>
        )}
        {hit && hitting && !fx.dodge && (
          <div className="pointer-events-none absolute inset-x-0 top-1/3 flex justify-center">
            <span className="absolute h-20 w-20 rounded-full border-4 border-amber-300" style={{ animation: 'dRing .5s forwards' }} />
            {Array.from({ length: 12 }, (_, k) => (
              <span key={k} className="absolute h-2 w-5 rounded-full" style={{ '--a': `${k * 30}deg`, background: color, animation: 'dSpark .6s ease-out forwards' } as React.CSSProperties} />
            ))}
          </div>
        )}
        {hit && hitting && (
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
    if (side === 'foe' && d.foe[Number(n)].hp > 0) preview = `-${damage(d.me, { a: drag.i })}`;
    else if (side === 'me' && Number(n) !== drag.i && ready(d.me[Number(n)])) preview = `Dupla -${damage(d.me, { a: drag.i, b: Number(n) })}`;
  }

  return (
    <section ref={arena} className="fixed inset-0 z-[100] flex h-dvh touch-none select-none flex-col justify-between overflow-hidden p-3 lg:px-80"
      style={{ background: 'radial-gradient(ellipse at 50% 0%, #7f1d3a 0%, transparent 55%), radial-gradient(ellipse at 50% 100%, #0e5a73 0%, transparent 55%), #070914',
        animation: hitting && fx?.dmg ? 'dQuake .45s' : undefined }}
      onPointerMove={(e) => drag && setDrag({ ...drag, x: e.clientX, y: e.clientY })}
      onPointerUp={drop} onPointerLeave={() => setDrag(null)} onContextMenu={(e) => e.preventDefault()}>
      <style>{CSS}</style>
      <button type="button" onClick={() => setMuted(!muted)} className="absolute right-3 top-12 z-30 rounded-lg bg-black/60 px-3 py-1 text-xs font-bold text-white">{muted ? 'Ligar música' : 'Desligar música'}</button>
      {d.winner && !locked && reward && (
        <div className="pointer-events-none absolute inset-x-0 top-[62%] z-30 !m-0 text-center text-lg font-black text-amber-300 drop-shadow-[0_2px_3px_#000]">+{reward.xp} XP · +{reward.crystals} cristais</div>
      )}
      <button type="button" onClick={() => setHelp(!help)} className="absolute left-3 top-3 z-30 rounded-lg bg-black/60 px-3 py-1 text-xs font-bold text-white lg:hidden">? Ajuda</button>
      <aside className={`${help ? 'block' : 'hidden'} absolute left-3 top-14 z-30 w-72 rounded-2xl border border-cyan-300/30 bg-[#0b1022]/95 p-4 text-left shadow-2xl lg:left-5 lg:top-1/2 lg:block lg:-translate-y-1/2`}>
        <h3 className="font-display mb-3 text-lg font-bold text-cyan-200">Como jogar</h3>
        {[['1', 'Toque em uma carta sua'], ['2', 'Toque na carta rival que quer atacar'], ['3', 'Quebre as 3 cartas para vencer']].map(([n, t]) => (
          <p key={n} className="mb-2 flex items-center gap-3 text-sm text-slate-100">
            <b className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-black">{n}</b>{t}
          </p>
        ))}
        <div className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs text-slate-300">
          <p>Ataque: dano que causa</p>
          <p>Vida: quando zera, a carta quebra</p>
          <p>Velocidade: se for maior, pode desviar</p>
        </div>
        <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs text-slate-300">
          <p><b className="text-emerald-300">Golpe em dupla:</b> escolha uma carta sua e toque em outra sua. Bate forte na rival com menos vida, mas as duas descansam um turno.</p>
          <p><b className="text-amber-300">Especial:</b> quando a carta brilhar, escolha-a e toque no botão. Acerta a rival com menos vida.</p>
        </div>
      </aside>
      <button type="button" onClick={onExit} className="absolute right-3 top-3 z-30 rounded-lg bg-black/60 px-3 py-1 text-xs font-bold text-white">Sair</button>
      <div className={`mx-16 flex h-14 shrink-0 items-center justify-center rounded-xl px-3 text-center text-sm font-bold ${locked ? 'bg-rose-500/20 text-rose-200' : 'bg-cyan-500/20 text-cyan-100'}`}>
        {d.winner ? 'Fim da batalha'
          : locked ? (fx?.side === 'foe' ? 'Vez do rival...' : 'Atacando!')
          : sel === null ? 'Sua vez! 1. Toque em uma das suas cartas'
          : '2. Toque em ATACAR (vermelho) ou DUPLA (verde)'}
      </div>
      <p className="font-display text-center text-sm font-black uppercase tracking-widest text-rose-300">Adversário: {d.rival ?? 'Rival'}</p>
      <div className="flex justify-center gap-[3%]">{d.foe.map((u, i) => card(u, 'foe', i))}</div>
      <div className="font-display flex h-20 shrink-0 items-center justify-center gap-2 text-center text-sm font-bold text-white">
        {error || (d.winner && !locked ? <span className="text-3xl">{d.winner === 'me' ? 'VITÓRIA!' : 'DERROTA'}</span>
          : sel === null && !fx ? <span className="text-4xl font-black italic text-white/25">VS</span> : null)}
        {sel !== null && d.me[sel].charge >= chargeOf(d.me[sel]) && (
          <button type="button" onClick={() => void play({ a: sel, t: d.foe.map((_, k) => k).filter((k) => d.foe[k].hp > 0).sort((x, y) => d.foe[x].hp - d.foe[y].hp)[0], special: true })}
            className="cv-btn-primary animate-pulse px-6 py-3 text-base">Soltar especial -{damage(d.me, { a: sel, special: true })}</button>
        )}
        {d.winner && !locked && <button type="button" onClick={onExit} className="cv-btn-primary ml-3 px-4 py-2 text-xs">Nova batalha</button>}
      </div>
      <div className="flex justify-center gap-[3%]">{d.me.map((u, i) => card(u, 'me', i))}</div>

      {hitting && fx && !fx.dodge && (
        <div className="pointer-events-none absolute inset-0 z-10" style={{ background: fx.special ? '#fde68a' : '#fff', animation: 'dFlash .4s forwards' }} />
      )}
      {drag && (
        <svg className="pointer-events-none fixed inset-0 z-50 !m-0 h-full w-full">
          <line x1={drag.x0} y1={drag.y0} x2={drag.x} y2={drag.y} stroke="#22d3ee" strokeWidth="5" strokeDasharray="10 7" strokeLinecap="round" />
          <circle cx={drag.x} cy={drag.y} r="11" fill="#22d3ee" />
          <text x={drag.x} y={drag.y - 26} textAnchor="middle" fill="#fcd34d" stroke="#000" strokeWidth="4" paintOrder="stroke" fontSize="24" fontWeight="800">{preview}</text>
        </svg>
      )}
      {d.winner === 'me' && !locked && Array.from({ length: 40 }, (_, k) => (
        <span key={k} className="pointer-events-none absolute -top-4 !m-0 h-3 w-2" style={{ left: `${(k * 37) % 100}%`,
          background: ['#22d3ee', '#fbbf24', '#f472b6', '#34d399'][k % 4], animation: `dFall ${1.6 + (k % 5) * 0.3}s ${(k % 8) * 0.15}s ease-in forwards` }} />
      ))}
      {fx && !fx.special && fx.from.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 !m-0 text-center text-4xl font-black text-emerald-300 drop-shadow-[0_3px_3px_#000]">GOLPE EM DUPLA!</div>
      )}
      {fx?.special && !hitting && (
        <div className="pointer-events-none fixed inset-0 z-50 !m-0 flex items-center justify-center bg-black/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={d[fx.side][fx.from[0]].imageUrl} alt="" className="h-2/3 rounded-3xl" style={{ animation: 'dPop .6s ease-out',
            boxShadow: `0 0 90px 30px ${RARITY_THEMES[d[fx.side][fx.from[0]].rarity].accentHex}` }} />
        </div>
      )}
    </section>
  );
}
