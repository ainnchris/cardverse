'use client';
import React, { useState } from 'react';
import { playDuelSound } from '@/lib/sound';

const FOIL = 'linear-gradient(115deg,#94a3b8,#fff 35%,#cbd5e1 55%,#fff 70%,#94a3b8)';
// borda serrilhada (em cima ou embaixo)
const zig = (top: boolean) =>
  Array.from({ length: 21 }, (_, i) => {
    const x = top ? i * 5 : 100 - i * 5;
    return `${x}% ${top ? (i % 2 ? '0%' : '8%') : i % 2 ? '100%' : '97.5%'}`;
  }).join(',');

/** Pacote fechado: arraste (ou toque) para rasgar. */
export function PackTear({ onOpen, onCancel }: { onOpen: () => void; onCancel: () => void }) {
  const [start, setStart] = useState<number | null>(null);
  const [pull, setPull] = useState(0);
  const [torn, setTorn] = useState(false);
  const rip = () => {
    if (torn) return;
    setTorn(true);
    playDuelSound('break');
    setTimeout(onOpen, 450);
  };
  return (
    <div className="fixed inset-0 z-[100] flex touch-none select-none flex-col items-center justify-center gap-6 bg-[#05060f]/95"
      onPointerMove={(e) => start !== null && setPull(Math.min(100, Math.abs(e.clientX - start) / 1.6))}
      onPointerUp={() => { if (start !== null && (pull > 60 || pull < 4)) rip(); setStart(null); setPull(0); }}>
      <div onPointerDown={(e) => setStart(e.clientX)} className="relative h-[26rem] w-64 cursor-grab drop-shadow-[0_0_35px_rgba(34,211,238,.5)]">
        {/* aba serrilhada que rasga */}
        <div className="absolute inset-x-0 top-0 z-10 flex h-20 items-center justify-center text-xs font-black text-slate-800 transition-all duration-500"
          style={{ clipPath: `polygon(${zig(true)},100% 100%,0 100%)`, background: FOIL, transform: torn ? 'translate(190px,-170px) rotate(40deg)' : `translateX(${pull}px) rotate(${pull / 12}deg)`, opacity: torn ? 0 : 1 }}>
          <span className="border-b-2 border-dashed border-slate-700">RASGUE AQUI ➜</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 top-20 overflow-hidden bg-[#14206b]" style={{ clipPath: `polygon(0 0,100% 0,${zig(false)})` }}>
          <div className="absolute -left-20 -top-12 h-44 w-80 -rotate-12 rounded-full bg-cyan-400" />
          <div className="absolute -right-24 bottom-4 h-44 w-80 -rotate-12 rounded-full bg-fuchsia-600" />
          <div className="absolute -bottom-10 -left-10 h-36 w-36 rounded-full bg-amber-400" />
          <div className="relative flex h-full flex-col items-center justify-center gap-3">
            <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-[#0b1022] text-6xl text-cyan-300">⬡</div>
            <span className="font-display -skew-x-6 bg-white px-5 py-1 text-3xl font-black uppercase text-[#14206b]">Card Verse</span>
            <span className="rounded-full bg-black/70 px-4 py-1 text-[11px] font-black uppercase tracking-widest text-white">1 carta colecionável</span>
          </div>
          {/* brilho e vincos da embalagem */}
          <div className="absolute inset-0 animate-pulse bg-[linear-gradient(115deg,transparent_30%,rgba(255,255,255,.45)_45%,transparent_58%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,.45),transparent_12%,transparent_88%,rgba(0,0,0,.45))]" />
          <div className="absolute inset-x-0 bottom-3 h-7 bg-[repeating-linear-gradient(90deg,#cbd5e1_0_3px,#64748b_3px_6px)] opacity-80" />
        </div>
        {torn && <div className="absolute inset-x-0 top-16 h-8 animate-ping rounded-full bg-white blur-md" />}
      </div>
      <p className="font-display text-lg font-bold text-white">Arraste para o lado para abrir</p>
      <button type="button" onClick={onCancel} className="cv-btn-dark px-4 py-2 text-xs">Voltar</button>
    </div>
  );
}
