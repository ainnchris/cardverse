'use client';

import React, { useRef, useState } from 'react';
import {
  Calendar,
  Copy,
  Hexagon,
  History,
  RotateCcw,
  Shield,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import { EDITION_LABELS, RARITY_THEMES } from '@/lib/rarity';
import type { CardDefinition, CardInstance } from '@/types/card';

interface CardDetailModalProps {
  card: CardDefinition | null;
  instances: CardInstance[];
  onClose: () => void;
}

export function CardDetailModal({
  card,
  instances,
  onClose,
}: CardDetailModalProps) {
  const rotatorRef = useRef<HTMLDivElement>(null);
  const rotationRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const [hasMoved, setHasMoved] = useState(false);
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });

  if (!card) return null;

  const owned = instances.length > 0;
  const theme = RARITY_THEMES[card.rarity];

  const applyTransform = (x: number, y: number, smooth: boolean) => {
    const el = rotatorRef.current;
    if (!el) return;
    el.style.transition = smooth
      ? 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'none';
    el.style.transform = `rotateX(${x.toFixed(2)}deg) rotateY(${y.toFixed(2)}deg)`;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: rotationRef.current.x,
      baseY: rotationRef.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(-45, Math.min(45, dragRef.current.baseX - dy * 0.45));
    const nextY = dragRef.current.baseY + dx * 0.65;
    rotationRef.current = { x: nextX, y: nextY };

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        applyTransform(rotationRef.current.x, rotationRef.current.y, false);
      });
    }
    if (!hasMoved) setHasMoved(true);
  };

  const handlePointerUp = () => {
    dragRef.current.dragging = false;
  };

  const flip180 = () => {
    rotationRef.current = { x: 0, y: rotationRef.current.y + 180 };
    applyTransform(rotationRef.current.x, rotationRef.current.y, true);
    setHasMoved(true);
  };

  const resetView = () => {
    rotationRef.current = { x: 0, y: 0 };
    applyTransform(0, 0, true);
    setHasMoved(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="cv-panel relative max-h-[92vh] w-full max-w-4xl overflow-y-auto p-5 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/15 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
          aria-label="Fechar detalhes"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid gap-8 md:grid-cols-[320px_1fr] md:items-start">
          {/* Interactive 360° 3D Card Viewer */}
          <div className="flex flex-col items-center">
            <div
              className="relative w-full max-w-[290px] cursor-grab touch-none active:cursor-grabbing"
              style={{ perspective: '1200px' }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <div
                ref={rotatorRef}
                className="relative w-full"
                style={{
                  transformStyle: 'preserve-3d',
                  willChange: 'transform',
                }}
              >
                {/* Front Face */}
                <div style={{ backfaceVisibility: 'hidden' }}>
                  <HoloCard
                    card={card}
                    owned={owned}
                    quantity={instances.length}
                    size="lg"
                    interactive={false}
                  />
                </div>

                {/* Back Face (Cardverse Emblem) */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 border-cyan-400/50 border-b-[6px] border-b-cyan-900 bg-gradient-to-br from-[#101836] via-[#090d1c] to-[#1f0f36] p-6 shadow-2xl"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <div className="flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-cyan-300/60 bg-gradient-to-b from-cyan-400 to-fuchsia-600 shadow-xl shadow-cyan-500/30">
                    <Hexagon className="h-10 w-10 text-white" />
                  </div>
                  <span className="font-display mt-4 text-xl font-bold tracking-widest text-white">
                    CARD<span className="text-cyan-300">VERSE</span>
                  </span>
                  <span className="mt-1 font-mono text-xs text-slate-400">
                    {card.code} • EDIÇÃO OFICIAL
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={flip180}
                className="cv-btn-dark px-3 py-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5 text-cyan-300" />
                Virar 180°
              </button>
              {hasMoved && (
                <button
                  type="button"
                  onClick={resetView}
                  className="cv-btn-dark px-3 py-1.5 text-xs"
                >
                  Resetar
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] font-semibold text-slate-400">
              Arraste a carta em qualquer direção para girar em 3D (360°).
            </p>
          </div>

          {/* Metadata + Duplicate Copies */}
          <div className="flex flex-col gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-xs text-slate-300">
                  {card.code}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${theme.badgeClass}`}
                >
                  {theme.label}
                </span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-slate-300">
                  {EDITION_LABELS[card.edition]}
                </span>
              </div>

              <h2 className="font-display mt-3 text-2xl font-bold text-white sm:text-3xl">
                {owned ? card.name : 'Carta Ainda Não Obtida'}
              </h2>
              <p className="mt-2 text-sm font-semibold leading-relaxed text-slate-300">
                {owned
                  ? card.description
                  : 'Esta carta faz parte do catálogo oficial do Cardverse. Quando você obtê-la em pacotes ou trocas, seus detalhes completos e cópias serão exibidos aqui.'}
              </p>
            </div>

            {/* Attributes */}
            <div className="space-y-2.5 rounded-2xl border-2 border-white/10 bg-black/40 p-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Atributos de Batalha
              </h3>
              <StatBar
                label="Força"
                value={owned ? card.stats.strength : null}
                icon={<Swords className="h-4 w-4 text-rose-400" />}
                barColor="from-rose-500 to-orange-400"
              />
              <StatBar
                label="Velocidade"
                value={owned ? card.stats.speed : null}
                icon={<Zap className="h-4 w-4 text-cyan-400" />}
                barColor="from-cyan-500 to-sky-400"
              />
              <StatBar
                label="Defesa"
                value={owned ? card.stats.defense : null}
                icon={<Shield className="h-4 w-4 text-emerald-400" />}
                barColor="from-emerald-500 to-teal-400"
              />
            </div>

            {/* Individual Instances / Duplicates */}
            <div className="rounded-2xl border-2 border-white/10 bg-black/40 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Copy className="h-4 w-4 text-cyan-300" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Cópias no Inventário ({instances.length})
                  </h3>
                </div>
                <span className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  Criada em{' '}
                  {new Date(card.createdAt).toLocaleDateString('pt-BR')}
                </span>
              </div>

              {instances.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  Você ainda não possui nenhuma cópia desta carta.
                </p>
              ) : (
                <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
                  {instances.map((inst, index) => (
                    <div
                      key={inst.instanceId}
                      className="flex flex-col gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                          #{index + 1}
                        </span>
                        <span className="font-mono text-[11px] text-slate-300">
                          {inst.instanceId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <History className="h-3.5 w-3.5 text-slate-500" />
                        <span>{inst.originLabel}</span>
                        <span>•</span>
                        <span>
                          {new Date(inst.obtainedAt).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBar({
  label,
  value,
  icon,
  barColor,
}: {
  label: string;
  value: number | null;
  icon: React.ReactNode;
  barColor: string;
}) {
  const pct = value !== null ? Math.min(100, Math.round((value / 100) * 100)) : 0;

  return (
    <div className="flex items-center gap-3">
      <div className="flex w-28 items-center gap-2 text-xs font-bold text-slate-200">
        {icon}
        <span>{label}</span>
      </div>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-10 text-right font-mono text-xs font-bold text-white">
        {value !== null ? value : '??'}
      </span>
    </div>
  );
}
