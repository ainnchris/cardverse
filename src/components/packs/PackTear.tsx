'use client';
import React, { useState } from 'react';
import { playDuelSound } from '@/lib/sound';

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
      <div onPointerDown={(e) => setStart(e.clientX)} className="relative h-96 w-60 cursor-grab">
        <div className="absolute inset-x-0 top-0 z-10 flex h-16 items-end justify-center rounded-t-3xl border-b-4 border-dashed border-white/70 bg-gradient-to-r from-amber-300 to-pink-500 pb-1 text-xs font-black text-black transition-all duration-500"
          style={{ transform: torn ? 'translate(180px,-160px) rotate(40deg)' : `translateX(${pull}px) rotate(${pull / 12}deg)`, opacity: torn ? 0 : 1 }}>
          RASGUE AQUI ➜
        </div>
        <div className="absolute inset-x-0 bottom-0 top-16 flex animate-pulse items-center justify-center rounded-b-3xl bg-gradient-to-br from-cyan-500 via-indigo-700 to-fuchsia-700 text-7xl shadow-[0_0_70px_rgba(34,211,238,.55)]">
          ⬡
        </div>
        {torn && <div className="absolute inset-x-0 top-12 h-8 animate-ping rounded-full bg-white blur-md" />}
      </div>
      <p className="font-display text-lg font-bold text-white">Arraste para o lado para abrir</p>
      <button type="button" onClick={onCancel} className="cv-btn-dark px-4 py-2 text-xs">Voltar</button>
    </div>
  );
}
