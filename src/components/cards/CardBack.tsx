import React from 'react';
import { RARITY_THEMES } from '@/lib/rarity';
import type { CardRarity } from '@/types/card';

const NAMES: Record<CardRarity, string> = { common: 'Comum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária', mythic: 'Mítica' };

/** Verso da carta: cor e nome da raridade, animado. Mítica é RGB. */
export function CardBack({ rarity = 'common' }: { rarity?: CardRarity }) {
  const color = RARITY_THEMES[rarity].accentHex;
  return (
    <div className={`h-full w-full rounded-2xl p-1.5 shadow-2xl ${rarity === 'mythic' ? 'cv-rgb' : ''}`} style={{ background: color, boxShadow: `0 0 35px ${color}` }}>
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-xl bg-[#080a16]">
        <div className="cv-rays absolute -inset-1/2" style={{ background: `repeating-conic-gradient(${color}55 0 12deg, transparent 12deg 30deg)` }} />
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle, ${color}66, #080a16 75%)` }} />
        <div className="relative flex h-24 w-24 animate-pulse items-center justify-center rounded-full border-4 bg-[#080a16] text-5xl text-white" style={{ borderColor: color }}>⬡</div>
        <span className="font-display relative text-2xl font-black uppercase tracking-widest text-white" style={{ textShadow: `0 0 14px ${color}, 0 2px 4px #000` }}>{NAMES[rarity]}</span>
        <span className="relative text-[10px] font-bold uppercase tracking-[0.4em] text-white/60">Card Verse</span>
      </div>
    </div>
  );
}
