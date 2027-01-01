'use client';

import React, { useRef } from 'react';
import { Crown, Flame, Gem, Lock, Shield, Star, Swords, Zap } from 'lucide-react';
import { EDITION_LABELS, RARITY_THEMES } from '@/lib/rarity';
import type { CardDefinition } from '@/types/card';

interface HoloCardProps {
  card: CardDefinition;
  owned?: boolean;
  level?: number;
  clean?: boolean;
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
  level = 0,
  clean = false,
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
        className={`cv-card-3d group relative aspect-[5/7] overflow-hidden rounded-2xl border bg-[#0b0e18] p-[3px] shadow-2xl ${owned && card.rarity === 'mythic' ? 'cv-rgb-edge' : ''} transition-colors ${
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
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border bg-slate-950" style={{ borderColor: theme.accentHex }}>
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

          {/* filete interno e cantoneiras na cor da raridade */}
          <div className="pointer-events-none absolute inset-1 z-20 rounded-lg border border-white/20" />
          {['left-1 top-1 border-l-2 border-t-2 rounded-tl-lg', 'right-1 top-1 border-r-2 border-t-2 rounded-tr-lg', 'left-1 bottom-1 border-l-2 border-b-2 rounded-bl-lg', 'right-1 bottom-1 border-r-2 border-b-2 rounded-br-lg'].map((pos) => (
            <span key={pos} className={`pointer-events-none absolute z-20 h-5 w-5 ${pos}`} style={{ borderColor: theme.accentHex, filter: `drop-shadow(0 0 4px ${theme.accentHex})` }} />
          ))}
          {['top-0', 'bottom-0'].map((pos) => (
            <span key={pos} className={`pointer-events-none absolute left-1/2 z-20 h-2 w-2 -translate-x-1/2 rotate-45 ${pos === 'top-0' ? 'top-0' : 'bottom-0'}`} style={{ background: theme.accentHex }} />
          ))}

          {/* Overlaid Top Header (no #number) */}
          <div className={`relative z-10 flex items-center justify-between gap-1.5 px-2.5 pt-2.5 ${clean ? 'invisible' : ''}`}>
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
              {!clean && owned && card.edition !== 'standard' && (
                <span className="mb-1 inline-block rounded-md border border-amber-300/45 bg-black/65 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur-sm">
                  {EDITION_LABELS[card.edition]}
                </span>
              )}
              <h3 className={`font-display line-clamp-2 text-balance text-center font-black uppercase leading-tight ${size === 'sm' ? 'text-xs' : 'text-[15px] tracking-wide'} text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]`}>
                {owned ? card.name : 'Carta Bloqueada'}
              </h3>
              <div className="mx-auto my-1 h-0.5 w-3/4" style={{ background: `linear-gradient(90deg, transparent, ${theme.accentHex}, transparent)` }} />
              <p className={`${size === 'sm' || clean ? 'hidden' : 'line-clamp-2'} text-center text-[11px] font-semibold leading-snug text-slate-200/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]`}>
                {owned
                  ? card.description
                  : 'Abra pacotes ou realize trocas para revelar esta carta.'}
              </p>
            </div>

            {/* 3 Battle Attributes */}
            {level > 0 && (
              <div className="flex justify-center gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-3 w-3 ${n <= level ? 'fill-amber-300 text-amber-300' : 'text-white/30'}`} />)}
              </div>
            )}
            <div className="mt-1.5 grid grid-cols-3 divide-x divide-white/15 border-t pt-1" style={{ borderColor: theme.accentHex }}>
              {([[Swords, 'ATQ', card.stats.strength, 'text-rose-400'], [Zap, 'VEL', card.stats.speed, 'text-cyan-300'], [Shield, 'DEF', card.stats.defense, 'text-emerald-300']] as const).map(([Icon, label, value, color]) => (
                <div key={label} className="flex flex-col items-center leading-none">
                  <span className="font-display text-base font-black text-white">{owned ? value : '??'}</span>
                  <span className={`flex items-center gap-0.5 text-[8px] font-bold tracking-widest ${color}`}><Icon className="h-2.5 w-2.5" />{label}</span>
                </div>
              ))}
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
