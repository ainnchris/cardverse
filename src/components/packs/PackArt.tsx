import React from 'react';

/** Embalagem serrilhada em miniatura, na cor da raridade. */
export function PackArt({ color, label }: { color: string; label: string }) {
  const teeth = 'polygon(0 4%,5% 0,10% 4%,15% 0,20% 4%,25% 0,30% 4%,35% 0,40% 4%,45% 0,50% 4%,55% 0,60% 4%,65% 0,70% 4%,75% 0,80% 4%,85% 0,90% 4%,95% 0,100% 4%,100% 96%,95% 100%,90% 96%,85% 100%,80% 96%,75% 100%,70% 96%,65% 100%,60% 96%,55% 100%,50% 96%,45% 100%,40% 96%,35% 100%,30% 96%,25% 100%,20% 96%,15% 100%,10% 96%,5% 100%,0 96%)';
  return (
    <div className="flex aspect-[5/7] items-center justify-center" style={{ filter: `drop-shadow(0 0 22px ${color})` }}>
      <div className="relative flex h-[94%] w-[74%] flex-col items-center justify-center overflow-hidden bg-[#10163f] transition duration-300 hover:rotate-2 hover:scale-105" style={{ clipPath: teeth }}>
        <div className="absolute -left-10 -top-8 h-2/5 w-[140%] -rotate-12 rounded-full" style={{ background: color }} />
        <div className="absolute -bottom-10 -right-10 h-2/5 w-[140%] -rotate-12 rounded-full opacity-70" style={{ background: color }} />
        <div className="absolute inset-x-0 top-[6%] h-6 bg-[repeating-linear-gradient(90deg,#e2e8f0_0_3px,#64748b_3px_6px)]" />
        <span className="font-display relative -skew-x-6 bg-white px-3 py-1 text-lg font-black uppercase text-[#10163f]">Card Verse</span>
        <span className="relative mt-2 rounded bg-black/75 px-3 py-1 text-center text-[11px] font-black uppercase tracking-widest text-white">{label}</span>
        <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_32%,rgba(255,255,255,.35)_46%,transparent_58%)]" />
      </div>
    </div>
  );
}
