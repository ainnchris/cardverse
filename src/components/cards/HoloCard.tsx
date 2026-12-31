'use client';

import React, { useRef } from 'react';
import { Crown, Flame, Gem, Lock, Shield, Swords, Zap } from 'lucide-react';
import { EDITION_LABELS, RARITY_THEMES } from '@/lib/rarity';
import type { CardDefinition } from '@/types/card';

interface HoloCardProps {
  card: CardDefinition;
  owned?: boolean;
  quantity?: number;
  isPrestige?: boolean;
  fullWidth?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

export function HoloCard({
  card,
  owned = true,
  quantity = 0,
  isPrestige = false,
  fullWidth = false,
  onClick,
  size = 'md',
  interactive = true,
}: HoloCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const theme = RARITY_THEMES[card.rarity];

  const updatePointerVars = (clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el || !interactive) return;

    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

    const rx = (0.5 - y) * 16;
    const ry = (x - 0.5) * 18;

    el.dataset.interacting = 'true';
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--scale', '1.03');
    el.style.setProperty('--holo-o', owned ? '1' : '0.35');
  };

  const resetPointerVars = () => {
    const el = cardRef.current;
    if (!el) return;
    el.dataset.interacting = 'false';
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--scale', '1');
    el.style.setProperty('--holo-o', '0');
  };

  const sizeClasses = fullWidth
    ? 'w-full'
    : {
        sm: 'w-44',
        md: 'w-full max-w-[260px]',
        lg: 'w-full max-w-[320px]',
      }[size];

  const isHighRarity = card.rarity === 'legendary' || card.rarity === 'mythic';

  return (
    <div className={`cv-card-perspective select-none ${sizeClasses}`}>
      <div
        ref={cardRef}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        onPointerMove={(e) => updatePointerVars(e.clientX, e.clientY)}
        onPointerLeave={resetPointerVars}
        onTouchMove={(e) => {
          if (e.touches[0]) {
            updatePointerVars(e.touches[0].clientX, e.touches[0].clientY);
          }
        }}
        onTouchEnd={resetPointerVars}
        className={`cv-card-3d group relative aspect-[5/7] overflow-hidden rounded-2xl border-2 border-b-[6px] bg-slate-100 p-2 shadow-2xl transition-colors ${
          owned
            ? isPrestige
              ? 'border-amber-300 shadow-amber-400/50'
              : `${theme.borderClass} ${theme.glowClass}`
            : 'border-slate-800/80 opacity-75 grayscale-[80%]'
        } ${onClick ? 'cursor-pointer' : ''} ${
          owned && (isHighRarity || isPrestige) ? 'cv-legendary-sweep' : ''
        }`}
      >
        {/* Outer subtle glow rim for Mythic / Prestige */}
        {owned && (card.rarity === 'mythic' || isPrestige) && (
          <div className="pointer-events-none absolute -inset-[1px] rounded-2xl bg-gradient-to-br from-cyan-400/40 via-amber-300/35 to-sky-400/40 blur-[2px]" />
        )}

        {/* Full-Art Inner Frame */}
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-lg border-2 bg-slate-950" style={{ borderColor: theme.accentHex }}>
          {/* Full-Bleed Artwork */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={card.imageUrl}
            alt={owned ? card.name : `Carta desconhecida ${card.code}`}
            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-500 ${
              owned
                ? 'group-hover:scale-105'
                : 'scale-105 brightness-[0.22] contrast-125 blur-[2px]'
            }`}
            draggable={false}
          />

          {/* Subtle top & bottom gradients for legible overlaid text */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/70 via-black/25 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/90 via-black/55 to-transparent" />

          {/* Unowned lock overlay */}
          {!owned && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/35 p-3 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/20 bg-black/75 text-slate-300 shadow-lg backdrop-blur-sm">
                <Lock className="h-5 w-5" />
              </div>
              <span className="font-display mt-2 text-xs font-bold uppercase tracking-widest text-slate-200 drop-shadow">
                Não obtida
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute -left-10 -top-10 h-24 w-24 rounded-full opacity-90" style={{ background: theme.accentHex }} />
          <span className="pointer-events-none absolute left-2 top-2 z-10 text-2xl font-black text-white drop-shadow">⬡</span>
          <span className="font-display pointer-events-none absolute left-1 top-1/2 z-10 -translate-y-1/2 text-[9px] font-black uppercase tracking-[0.4em] text-white/70 [writing-mode:vertical-rl]">Card Verse</span>

          {/* Overlaid Top Header (no #number) */}
          <div className="relative z-10 flex items-center justify-between gap-1.5 px-2.5 pt-2.5">
            <div>
              {owned && isPrestige && (
                <span className="rounded-lg border border-amber-300/70 bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow">
                  Prestige
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {owned && quantity > 1 && (
                <span className="rounded-lg border border-white/30 bg-black/75 px-2 py-0.5 font-mono text-[11px] font-extrabold text-white backdrop-blur-sm">
                  x{quantity}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
                  owned
                    ? theme.badgeClass
                    : 'border-slate-700 bg-slate-900/85 text-slate-400'
                }`}
              >
                {owned && card.rarity === 'mythic' && <Flame className="h-2.5 w-2.5" />}
                {owned && card.rarity === 'legendary' && <Crown className="h-2.5 w-2.5" />}
                {owned && card.rarity === 'epic' && <Gem className="h-2.5 w-2.5" />}
                {theme.label}
              </span>
            </div>
          </div>

          {/* Overlaid Bottom Info & Stats */}
          <div className="relative z-10 flex flex-col gap-2 px-2.5 pb-2.5">
            <div>
              {owned && card.edition !== 'standard' && (
                <span className="mb-1 inline-block rounded-md border border-amber-300/45 bg-black/65 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur-sm">
                  {EDITION_LABELS[card.edition]}
                </span>
              )}
              <h3 className="font-display -mx-4 -skew-y-2 truncate border-y-2 border-white px-4 py-1 text-center text-[15px] font-black uppercase tracking-wide text-white [text-shadow:0_2px_3px_rgba(0,0,0,.8)]" style={{ background: theme.accentHex }}>
                {owned ? card.name : 'Carta Bloqueada'}
              </h3>
              <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug text-slate-200/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                {owned
                  ? card.description
                  : 'Abra pacotes ou realize trocas para revelar esta carta.'}
              </p>
            </div>

            {/* 3 Battle Attributes */}
            <div className="grid grid-cols-3 gap-1.5">
              <div className="font-display flex items-center justify-center gap-1 rounded-xl border border-rose-400/45 bg-black/65 py-1 text-xs font-bold text-rose-200 backdrop-blur-sm">
                <Swords className="h-3 w-3 text-rose-400" />
                <span>{owned ? card.stats.strength : '??'}</span>
              </div>
              <div className="font-display flex items-center justify-center gap-1 rounded-xl border border-cyan-400/45 bg-black/65 py-1 text-xs font-bold text-cyan-200 backdrop-blur-sm">
                <Zap className="h-3 w-3 text-cyan-400" />
                <span>{owned ? card.stats.speed : '??'}</span>
              </div>
              <div className="font-display flex items-center justify-center gap-1 rounded-xl border border-emerald-400/45 bg-black/65 py-1 text-xs font-bold text-emerald-200 backdrop-blur-sm">
                <Shield className="h-3 w-3 text-emerald-400" />
                <span>{owned ? card.stats.defense : '??'}</span>
              </div>
            </div>
          </div>

          {/* Holographic Foil & Specular Glare Layers */}
          {owned && (
            <>
              <div className={`cv-holo-foil cv-holo-${theme.holoTier}`} />
              <div className="cv-holo-glare" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
