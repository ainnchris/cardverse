import React from 'react';

/** Verso no estilo figurinha: borda branca, faixas coloridas e selo central. */
export function CardBack() {
  return (
    <div className="h-full w-full rounded-2xl bg-white p-2 shadow-2xl">
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-xl bg-[#14206b]">
        <div className="absolute -left-1/4 -top-10 h-1/2 w-full rotate-[-18deg] rounded-full bg-cyan-400" />
        <div className="absolute -bottom-12 -right-1/4 h-1/2 w-full rotate-[-18deg] rounded-full bg-fuchsia-600" />
        <div className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-amber-400" />
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#0b1022] text-5xl text-cyan-300 shadow-xl">⬡</div>
        <span className="font-display relative mt-3 -skew-x-6 rounded bg-white px-4 py-1 text-xl font-black uppercase text-[#14206b]">Card Verse</span>
      </div>
    </div>
  );
}
