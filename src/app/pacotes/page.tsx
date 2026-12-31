'use client';

import { PackTear } from '@/components/packs/PackTear';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  CalendarCheck2,
  Crown,
  Flame,
  Gem,
  Gift,
  Loader2,
  Lock,
  LogIn,
  PackageOpen,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import { DAILY_REWARD, PACK_TIERS, type PackTierId } from '@/lib/packs-config';
import { CARDS_PER_PACK } from '@/lib/progression';
import { DEFAULT_RARITY_CONFIGS, RARITY_THEMES } from '@/lib/rarity';
import {
  playCardRevealSound,
  playRouletteTick,
  playSuspenseWhoosh,
} from '@/lib/sound';
import type { OpenedCardResult, PackStatus } from '@/lib/server/packs';

type OpeningPhase = 'idle' | 'spinning' | 'revealed';

export default function PacksPage() {
  const [status, setStatus] = useState<PackStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<OpeningPhase>('idle');
  const [openedResults, setOpenedResults] = useState<OpenedCardResult[]>([]);
  const [rouletteIdx, setRouletteIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const [claimingDaily, setClaimingDaily] = useState(false);
  const [dailyNotice, setDailyNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearAllTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/packs/status', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    return () => clearAllTimers();
  }, [loadStatus]);

  const roulettePool =
    status?.rarityConfigs && status.rarityConfigs.length > 0
      ? status.rarityConfigs
      : DEFAULT_RARITY_CONFIGS;

  const [pending, setPending] = useState<[PackTierId, ('spins' | 'crystals')?] | null>(null);
  const skipRef = useRef<() => void>(() => {});
  const askOpen = (type: PackTierId, method?: 'spins' | 'crystals') => setPending([type, method]);

  const handleClaimDaily = async () => {
    setClaimingDaily(true);
    setDailyNotice(null);
    setErrorText(null);
    try {
      const res = await fetch('/api/daily', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setErrorText(data.error ?? 'Erro ao resgatar Daily.');
        return;
      }
      setDailyNotice(
        `Daily resgatado! +${data.spinsAdded} Giros Diários e +${data.crystalsAdded} Cristais!`
      );
      await loadStatus();
    } finally {
      setClaimingDaily(false);
    }
  };

  const handleOpenPack = async (
    type: PackTierId,
    paymentMethod: 'spins' | 'crystals' = 'spins'
  ) => {
    clearAllTimers();
    setErrorText(null);
    setDailyNotice(null);
    setOpenedResults([]);
    setPhase('spinning');

    if (!muted) {
      playSuspenseWhoosh();
    }

    // Decelerating roulette ticks for ~3.2s Valorant-style suspense
    const tickDelays = [
      90, 180, 270, 370, 480, 600, 730, 880, 1040, 1220, 1420, 1640, 1890, 2170,
      2480, 2820,
    ];
    tickDelays.forEach((delay, step) => {
      const t = setTimeout(() => {
        setRouletteIdx(step % roulettePool.length);
        if (!muted) playRouletteTick(step);
      }, delay);
      timersRef.current.push(t);
    });

    try {
      const [res] = await Promise.all([
        fetch('/api/packs/open', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, paymentMethod }),
        }),
        new Promise<void>((resolve) => { skipRef.current = resolve; setTimeout(resolve, 3200); }),
      ]);

      const data = await res.json();
      if (!res.ok) {
        clearAllTimers();
        setErrorText(data.error ?? 'Não foi possível abrir o pacote.');
        setPhase('idle');
        return;
      }

      const results: OpenedCardResult[] = data.results ?? [];
      setOpenedResults(results);

      // Lock roulette onto the highest pulled rarity
      if (results[0]) {
        const pulledIdx = roulettePool.findIndex(
          (r) => r.id === results[0].card.rarity
        );
        if (pulledIdx !== -1) setRouletteIdx(pulledIdx);
        if (!muted) playCardRevealSound(results[0].card.rarity);
      }

      clearAllTimers();
      setPhase('revealed');
      await loadStatus();
    } catch {
      clearAllTimers();
      setErrorText('Erro de conexão ao abrir pacote.');
      setPhase('idle');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando central de pacotes...
      </div>
    );
  }

  const activeRouletteItem = roulettePool[rouletteIdx % roulettePool.length];
  const activeRouletteTheme = RARITY_THEMES[activeRouletteItem.id];
  const hasHighRarityPull = openedResults.some(
    (r) => r.card.rarity === 'legendary' || r.card.rarity === 'mythic'
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Auth prompt if logged out */}
      {status && !status.authenticated && (
        <div className="cv-panel flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Entre com Discord para resgatar seu Pacote Inicial
            </h2>
            <p className="text-xs font-semibold text-slate-400">
              Suas cartas, XP e recompensas ficam salvos com segurança na sua conta.
            </p>
          </div>
          <Link
            href="/login"
            className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 bg-[#5865F2] px-5 py-3 text-sm font-bold text-white"
          >
            <LogIn className="h-4 w-4" />
            Entrar com Discord
          </Link>
        </div>
      )}

      {errorText && (
        <div className="rounded-2xl border-2 border-rose-500/45 bg-rose-950/50 px-5 py-3.5 text-sm font-bold text-rose-200">
          {errorText}
        </div>
      )}

      {dailyNotice && (
        <div className="rounded-2xl border-2 border-emerald-400/50 bg-emerald-950/50 px-5 py-3.5 text-sm font-bold text-emerald-200">
          {dailyNotice}
        </div>
      )}

      {/* Daily Check-in Banner */}
      {status?.authenticated && (
        <section className="cv-panel flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-400/50 bg-amber-950/50 text-amber-300">
              <CalendarCheck2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Recompensa Diária (Daily) • Sequência: {status.dailyStreak} dia(s)
              </h2>
              <p className="text-xs font-semibold text-slate-300">
                Resgate todo dia +{DAILY_REWARD.spins} Giros Diários e +{DAILY_REWARD.crystals} Cristais para abrir pacotes ou comprar na Loja Diária!
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!status.dailyClaimAvailable || claimingDaily}
            onClick={() => void handleClaimDaily()}
            className="cv-btn-primary shrink-0 px-5 py-3 text-xs disabled:opacity-45"
          >
            {claimingDaily ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {status.dailyClaimAvailable
              ? `Resgatar Daily (+${DAILY_REWARD.spins} Giros, +${DAILY_REWARD.crystals} Cristais)`
              : 'Daily de hoje já resgatado'}
          </button>
        </section>
      )}

      {/* Pack Selection Grid */}
      <section className="grid gap-6 md:grid-cols-2">
        {/* Starter Pack */}
        <div className="cv-panel flex flex-col justify-between p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-display inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-1 text-xs font-extrabold uppercase text-slate-950">
                <Gift className="h-3.5 w-3.5" />
                Boas-Vindas
              </span>
              <h2 className="font-display mt-3 text-2xl font-bold text-white">
                Pacote Inicial
              </h2>
              <p className="mt-1 text-sm font-semibold text-slate-300">
                {CARDS_PER_PACK} {CARDS_PER_PACK === 1 ? 'carta' : 'cartas'} para começar sua jornada no Cardverse. Disponível uma única vez por conta.
              </p>
            </div>
            <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-emerald-300/60 border-b-4 border-b-emerald-900 bg-gradient-to-b from-emerald-500 to-teal-700 shadow-lg">
              <Gift className="h-8 w-8 text-white" />
            </div>
          </div>

          <div className="mt-6">
            {status?.starterPackAvailable ? (
              <button
                type="button"
                disabled={!status.authenticated || phase !== 'idle'}
                onClick={() => askOpen('starter')}
                className="cv-btn-primary w-full py-3.5 text-sm disabled:opacity-50"
              >
                <PackageOpen className="h-4 w-4" />
                Abrir Pacote Inicial ({CARDS_PER_PACK}{' '}
                {CARDS_PER_PACK === 1 ? 'Carta' : 'Cartas'})
              </button>
            ) : (
              <div className="font-display flex items-center justify-center gap-2 rounded-2xl border-2 border-white/10 bg-black/40 py-3.5 text-sm font-bold text-slate-400">
                <Lock className="h-4 w-4" />
                Pacote Inicial já resgatado
              </div>
            )}
          </div>
        </div>

        {/* Level Progression Pack */}
        <div className="cv-panel flex flex-col justify-between p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-display inline-flex items-center gap-1.5 rounded-xl bg-fuchsia-500 px-3 py-1 text-xs font-extrabold uppercase text-white">
                <Award className="h-3.5 w-3.5" />
                A cada 3 níveis
              </span>
              <h2 className="font-display mt-3 text-2xl font-bold text-white">
                Pacote de Progressão
              </h2>
              <p className="mt-1 text-sm font-semibold text-slate-300">
                Ganhe XP em batalhas para subir de nível e desbloquear pacotes automáticos (Níveis 3, 6, 9... até 1500).
              </p>
            </div>
            <div className="flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-fuchsia-300/60 border-b-4 border-b-fuchsia-950 bg-gradient-to-b from-fuchsia-500 to-purple-800 shadow-lg">
              <PackageOpen className="h-7 w-7 text-white" />
              <span className="font-mono text-xs font-bold text-white">
                x{status?.unopenedPacks ?? 0}
              </span>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              disabled={
                !status?.authenticated ||
                (status?.unopenedPacks ?? 0) <= 0 ||
                phase !== 'idle'
              }
              onClick={() => askOpen('earned')}
              className="cv-btn-magenta w-full py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-45"
            >
              <PackageOpen className="h-4 w-4" />
              {(status?.unopenedPacks ?? 0) > 0
                ? `Abrir Pacote (${status?.unopenedPacks} disponível)`
                : 'Nenhum pacote disponível no momento'}
            </button>
          </div>
        </div>
      </section>

      {/* Tiered Packs (Require Level + Daily Spins or Crystals) */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Pacotes por Categoria &amp; Nível
          </h2>
          <p className="text-xs font-semibold text-slate-400">
            Use seus Giros Diários ou Cristais para abrir pacotes com chances melhores conforme seu nível sobe.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {(['basic', 'advanced', 'elite'] as const).map((tierKey) => {
            const tier = PACK_TIERS[tierKey];
            const unlocked = (status?.level ?? 1) >= tier.minLevel;

            return (
              <div
                key={tier.id}
                className={`cv-panel flex flex-col justify-between p-6 ${
                  !unlocked ? 'opacity-75' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display rounded-xl border border-cyan-400/40 bg-cyan-950/50 px-3 py-1 text-xs font-bold text-cyan-200">
                      Requer Nível {tier.minLevel}
                    </span>
                    {!unlocked && <Lock className="h-4 w-4 text-amber-400" />}
                  </div>

                  <h3 className="font-display mt-3 text-xl font-bold text-white">
                    {tier.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-slate-300">
                    {tier.description}
                  </p>
                </div>

                <div className="mt-5 space-y-2">
                  <button
                    type="button"
                    disabled={
                      !status?.authenticated ||
                      !unlocked ||
                      (status?.dailySpins ?? 0) < tier.spinCost ||
                      phase !== 'idle'
                    }
                    onClick={() => askOpen(tier.id, 'spins')}
                    className="cv-btn-primary w-full py-2.5 text-xs disabled:opacity-45"
                  >
                    <PackageOpen className="h-4 w-4" />
                    Abrir com {tier.spinCost} Giro(s)
                  </button>
                  <button
                    type="button"
                    disabled={
                      !status?.authenticated ||
                      !unlocked ||
                      (status?.crystals ?? 0) < tier.crystalCost ||
                      phase !== 'idle'
                    }
                    onClick={() => askOpen(tier.id, 'crystals')}
                    className="cv-btn-dark w-full py-2 text-xs disabled:opacity-45"
                  >
                    <Gem className="h-3.5 w-3.5 text-fuchsia-400" />
                    Abrir com {tier.crystalCost} Cristais
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Player XP & Level Progress Header */}
      <section className="cv-panel p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-amber-400/45 bg-amber-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-200">
                <PackageOpen className="h-4 w-4 text-amber-300" />
                Central de Pacotes &amp; Progressão
              </div>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="cv-btn-dark px-3 py-1 text-xs"
                title={muted ? 'Ativar som' : 'Silenciar som'}
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-cyan-300" />
                )}
                {muted ? 'Mudo' : 'Som Ativo'}
              </button>
            </div>

            <h1 className="font-display mt-3 text-3xl font-bold text-white sm:text-4xl">
              Abra Pacotes &amp; Descubra Cartas Raras
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-300">
              Cada pacote contém{' '}
              <strong>
                {CARDS_PER_PACK} {CARDS_PER_PACK === 1 ? 'carta' : 'cartas'}
              </strong>{' '}
              com rolagem individual garantida no servidor. A cada{' '}
              <strong>3 níveis</strong> você ganha um novo pacote!
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border-2 border-white/15 border-b-4 border-b-slate-950 bg-[#0b1022] px-5 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-slate-400">
                <Award className="h-3.5 w-3.5 text-amber-400" />
                Nível Atual
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-white">
                {status?.level ?? 1}{' '}
                <span className="text-xs font-semibold text-slate-500">
                  / 1500
                </span>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-white/15 border-b-4 border-b-slate-950 bg-[#0b1022] px-5 py-3">
              <div className="text-[11px] font-extrabold uppercase text-slate-400">
                Giros Diários
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-cyan-300">
                {status?.dailySpins ?? 0}
              </div>
            </div>

            <div className="rounded-2xl border-2 border-white/15 border-b-4 border-b-slate-950 bg-[#0b1022] px-5 py-3">
              <div className="flex items-center gap-1 text-[11px] font-extrabold uppercase text-slate-400">
                <Gem className="h-3.5 w-3.5 text-fuchsia-400" />
                Cristais
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-fuchsia-300">
                {status?.crystals ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* XP Bar */}
        <div className="mt-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-300">
              XP do Nível: {status?.xpIntoLevel ?? 0} /{' '}
              {status?.xpNeededForNext ?? 120}
            </span>
            <span className="text-amber-300">
              {status?.nextPackLevel
                ? `Próximo pacote automático no Nível ${status.nextPackLevel}`
                : 'Nível Máximo Alcançado!'}
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full border border-white/15 bg-black/60 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-amber-400 transition-all duration-700"
              style={{ width: `${status?.progressPct ?? 0}%` }}
            />
          </div>
        </div>

        {/* Rarity Drop Table */}
        <div className="mt-5 flex flex-wrap gap-2">
          {roulettePool.map((cfg) => {
            const theme = RARITY_THEMES[cfg.id];
            return (
              <div
                key={cfg.id}
                className={`font-display inline-flex items-center gap-2 rounded-xl border-2 px-3 py-1 text-xs font-bold ${theme.badgeClass}`}
              >
                <span>{cfg.label}</span>
                <span className="font-mono">{cfg.dropChance}%</span>
              </div>
            );
          })}
        </div>
      </section>

      {pending && <PackTear onCancel={() => setPending(null)} onOpen={() => { setPending(null); void handleOpenPack(...pending); }} />}
      {phase === 'spinning' && (
        <button type="button" onClick={() => skipRef.current()} className="cv-btn-dark fixed bottom-6 right-6 z-[110] px-4 py-2 text-xs">Pular ⏭</button>
      )}
      {phase === 'revealed' && openedResults[0] && (
        <div className="pointer-events-none fixed inset-0 z-[105]" style={{ background: RARITY_THEMES[openedResults[0].card.rarity].accentHex, animation: `cvFlash ${hasHighRarityPull ? 1.4 : 0.7}s ease-out forwards` }}>
          <style>{'@keyframes cvFlash{0%{opacity:.9}100%{opacity:0;visibility:hidden}}'}</style>
        </div>
      )}
      {/* FULLSCREEN VALORANT RANK-UP STYLE PACK OPENING OVERLAY */}
      {phase !== 'idle' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#040711]/95 p-4 backdrop-blur-xl">
          {/* Diagonal tactical light beams */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-35deg, transparent, transparent 48px, rgba(34,211,238,0.12) 48px, rgba(34,211,238,0.12) 50px)',
            }}
          />

          {phase === 'spinning' ? (
            <div className="relative flex h-full w-full flex-col items-center justify-center text-center">
              {/* Sleek Black Card-Back Spinning in 3D */}
              <div className="relative flex items-center justify-center">
                <div className="pointer-events-none absolute h-80 w-80 animate-ping rounded-full border border-cyan-400/25" />
                <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />
                <div
                  className="relative flex aspect-[5/7] w-56 flex-col items-center justify-center rounded-2xl border-2 border-white/25 border-b-[6px] border-b-neutral-900 bg-[#050507] p-6 shadow-2xl shadow-cyan-500/25"
                  style={{
                    transform: `perspective(1000px) rotateY(${rouletteIdx * 45}deg)`,
                    transition: 'transform 160ms ease-out',
                  }}
                >
                  <span className="font-display text-2xl font-bold tracking-wider text-white">
                    Card Verse
                  </span>
                </div>
              </div>

              {/* Clean bottom-center rarity calibrator (no border box) */}
              <div className="fixed inset-x-0 bottom-10 flex flex-col items-center gap-1.5 px-4 text-center">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.35em] text-slate-400">
                  Calibrando Raridade...
                </div>
                <div
                  className={`font-display flex items-center gap-3 text-2xl font-bold tracking-wide transition-colors duration-100 ${activeRouletteTheme.textClass}`}
                >
                  <span>{activeRouletteItem.label}</span>
                  <span className="font-mono text-base text-slate-300">
                    {activeRouletteItem.dropChance}%
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative flex max-h-[94vh] w-full max-w-4xl flex-col items-center overflow-y-auto py-4 text-center">
              {/* Expanding Rank-Up Shockwave Ring */}
              <div className="cv-rankup-ring pointer-events-none absolute top-1/2 h-64 w-64 -translate-y-1/2 rounded-full border-4 border-amber-300/70" />

              <div className="mb-5 space-y-1">
                <div className="font-display inline-flex items-center gap-2 rounded-full border border-cyan-400/50 bg-cyan-950/60 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.25em] text-cyan-200">
                  {hasHighRarityPull ? (
                    <Crown className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Flame className="h-4 w-4 text-cyan-300" />
                  )}
                  {hasHighRarityPull ? 'RANK MÁXIMO • PULL RARO' : 'CARTA DESBLOQUEADA'}
                </div>
              </div>

              <div
                className={`grid w-full justify-items-center gap-6 ${
                  openedResults.length === 1
                    ? 'grid-cols-1'
                    : openedResults.length === 2
                    ? 'sm:grid-cols-2'
                    : 'sm:grid-cols-3'
                }`}
              >
                {openedResults.map((item) => (
                  <div
                    key={item.instanceId}
                    className="cv-rankup-slam flex flex-col items-center"
                  >
                    {item.isNew && (
                      <span className="font-display mb-3 inline-flex items-center gap-1 rounded-full border-2 border-amber-300 bg-amber-400 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-lg shadow-amber-400/40">
                        Carta Inédita!
                      </span>
                    )}
                    <HoloCard card={item.card} owned size="lg" />
                  </div>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setPhase('idle')}
                  className="cv-btn-dark px-5 py-3 text-xs"
                >
                  <RotateCcw className="h-4 w-4" />
                  Voltar aos Pacotes
                </button>
                <Link href="/colecao" className="cv-btn-primary px-6 py-3 text-xs">
                  <BookOpen className="h-4 w-4" />
                  Ver na Coleção
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
