'use client';

import { boostedStat, MAX_LEVEL } from '@/lib/balance';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Copy,
  Crown,
  Loader2,
  Recycle,
  Search,
  SearchX,
  Sparkles,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import { CardDetailModal } from '@/components/cards/CardDetailModal';
import {
  DEFAULT_RARITY_CONFIGS,
  RARITY_ORDER,
  RARITY_THEMES,
} from '@/lib/rarity';
import type { CardDefinition, CardInstance, CardRarity } from '@/types/card';

type OwnershipFilter = 'all' | 'owned' | 'missing';
type SortOption =
  | 'code'
  | 'rarity_desc'
  | 'strength_desc'
  | 'speed_desc'
  | 'defense_desc'
  | 'copies_desc';

/** Mostra a melhor cópia: nível e atributos já com as melhorias. */
function evolved(card: CardDefinition, copies: unknown[]) {
  type C = { upgradeLevel?: number; bonusStrength?: number; bonusSpeed?: number; bonusDefense?: number };
  const best = [...(copies as C[])].sort((a, b) => (b.upgradeLevel ?? 0) - (a.upgradeLevel ?? 0))[0];
  const up = (v: number, plus = 0) => boostedStat(v, card.rarity, plus);
  return {
    level: Math.min(MAX_LEVEL, best?.upgradeLevel ?? 0),
    card: best ? { ...card, stats: { strength: up(card.stats.strength, best.bonusStrength), speed: up(card.stats.speed, best.bonusSpeed), defense: up(card.stats.defense, best.bonusDefense) } } : card,
  };
}

export default function CollectionPage() {
  const [cards, setCards] = useState<CardDefinition[]>([]);
  const [instances, setInstances] = useState<CardInstance[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<CardRarity | 'all'>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('code');
  const [selectedCard, setSelectedCard] = useState<CardDefinition | null>(null);
  const [dupBusy, setDupBusy] = useState(false);
  const [dupNotice, setDupNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [cardsRes, invRes] = await Promise.all([
        fetch('/api/cards', { cache: 'no-store' }),
        fetch('/api/inventory', { cache: 'no-store' }),
      ]);
      const cardsData = await cardsRes.json();
      const invData = await invRes.json();

      if (cardsRes.ok) setCards(cardsData.cards ?? []);
      if (invRes.ok) setInstances(invData.instances ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const instancesByCardId = useMemo(() => {
    const map = new Map<string, CardInstance[]>();
    for (const inst of instances) {
      const list = map.get(inst.cardId) ?? [];
      list.push(inst);
      map.set(inst.cardId, list);
    }
    return map;
  }, [instances]);

  const stats = useMemo(() => {
    const totalAvailable = cards.length;
    const uniqueOwned = cards.filter(
      (c) => (instancesByCardId.get(c.id)?.length ?? 0) > 0
    ).length;
    const completionPct =
      totalAvailable > 0 ? Math.round((uniqueOwned / totalAvailable) * 100) : 0;

    const byRarity = DEFAULT_RARITY_CONFIGS.map((cfg) => {
      const ofRarity = cards.filter((c) => c.rarity === cfg.id);
      const ownedOfRarity = ofRarity.filter(
        (c) => (instancesByCardId.get(c.id)?.length ?? 0) > 0
      );
      return {
        rarity: cfg.id,
        label: cfg.label,
        total: ofRarity.length,
        owned: ownedOfRarity.length,
      };
    });

    return {
      totalAvailable,
      uniqueOwned,
      totalCopies: instances.length,
      completionPct,
      byRarity,
    };
  }, [cards, instances.length, instancesByCardId]);

  const handleMassDecompose = async (rarity: CardRarity | 'all') => {
    setDupBusy(true);
    setDupNotice(null);
    try {
      const res = await fetch('/api/inventory/duplicates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mass_decompose', rarity }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDupNotice(data.error ?? 'Erro ao reciclar duplicatas.');
        return;
      }
      setDupNotice(
        `${data.recycledCount} cópia(s) reciclada(s)! Você ganhou +${data.pointsEarned} Pontos de Melhoria.`
      );
      await loadData();
    } finally {
      setDupBusy(false);
    }
  };

  const handleFusePrestige = async (cardId: string) => {
    setDupBusy(true);
    setDupNotice(null);
    try {
      const res = await fetch('/api/inventory/duplicates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'fuse_prestige', cardId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDupNotice(data.error ?? 'Erro ao realizar fusão Prestige.');
        return;
      }
      setDupNotice('Fusão Prestige concluída! Nova versão brilhante (+15 atributos) adicionada!');
      await loadData();
    } finally {
      setDupBusy(false);
    }
  };

  const fusableCards = useMemo(() => {
    return cards.filter((c) => {
      const list = instancesByCardId.get(c.id) ?? [];
      return list.filter((i) => !i.isPrestige && !i.lockedInTradeId).length >= 3;
    });
  }, [cards, instancesByCardId]);

  const excessDuplicatesCount = useMemo(() => {
    let total = 0;
    for (const list of instancesByCardId.values()) {
      const freeNonPrestige = list.filter((i) => !i.isPrestige && !i.lockedInTradeId);
      if (freeNonPrestige.length > 1) total += freeNonPrestige.length - 1;
    }
    return total;
  }, [instancesByCardId]);

  const visibleCards = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = cards.filter((card) => {
      const count = instancesByCardId.get(card.id)?.length ?? 0;

      if (rarityFilter !== 'all' && card.rarity !== rarityFilter) return false;
      if (ownershipFilter === 'owned' && count === 0) return false;
      if (ownershipFilter === 'missing' && count > 0) return false;

      if (q) {
        const matchesCode = card.code.toLowerCase().includes(q);
        const matchesName =
          count > 0 && card.name.toLowerCase().includes(q);
        if (!matchesCode && !matchesName) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const countA = instancesByCardId.get(a.id)?.length ?? 0;
      const countB = instancesByCardId.get(b.id)?.length ?? 0;

      switch (sortBy) {
        case 'rarity_desc':
          return RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
        case 'strength_desc':
          return b.stats.strength - a.stats.strength;
        case 'speed_desc':
          return b.stats.speed - a.stats.speed;
        case 'defense_desc':
          return b.stats.defense - a.stats.defense;
        case 'copies_desc':
          return countB - countA;
        case 'code':
        default:
          return a.code.localeCompare(b.code);
      }
    });
  }, [cards, instancesByCardId, ownershipFilter, rarityFilter, search, sortBy]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Album Progress Header */}
      <section className="cv-panel relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-950/40 px-3 py-1 text-xs font-semibold text-cyan-200">
              <BookOpen className="h-3.5 w-3.5" />
              Álbum Oficial do Jogador
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Sua Coleção Cardverse
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">
              Complete todas as cartas disponíveis. Cartas ainda não obtidas permanecem bloqueadas no álbum até você encontrá-las em pacotes ou trocas.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Progresso do Álbum
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white">
                  {stats.completionPct}%
                </span>
                <span className="text-xs text-slate-400">
                  ({stats.uniqueOwned}/{stats.totalAvailable} únicas)
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Total de Cópias
              </div>
              <div className="mt-1 flex items-center gap-2 text-2xl font-bold text-cyan-300">
                <Copy className="h-5 w-5" />
                {stats.totalCopies}
              </div>
            </div>
          </div>
        </div>

        {/* Main Progress Bar */}
        <div className="mt-6">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-amber-400 transition-all duration-700"
              style={{ width: `${stats.completionPct}%` }}
            />
          </div>

          {/* Per-rarity breakdown */}
          <div className="mt-4 flex flex-wrap gap-2">
            {stats.byRarity.map((item) => {
              const theme = RARITY_THEMES[item.rarity];
              return (
                <div
                  key={item.rarity}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${theme.badgeClass}`}
                >
                  <span className="font-bold">{item.label}</span>
                  <span className="font-mono opacity-90">
                    {item.owned}/{item.total}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filters & Search Toolbar */}
      <section className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome ou #código..."
            className="w-full rounded-xl border border-white/15 bg-black/50 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Ownership Filter */}
          <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1 text-xs">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'owned', label: 'Obtidas' },
                { id: 'missing', label: 'Faltantes' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOwnershipFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  ownershipFilter === opt.id
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Rarity Filter */}
          <select
            value={rarityFilter}
            onChange={(e) =>
              setRarityFilter(e.target.value as CardRarity | 'all')
            }
            className="rounded-xl border border-white/15 bg-[#090d18] px-3 py-2 text-xs font-medium text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="all">Todas as Raridades</option>
            {DEFAULT_RARITY_CONFIGS.map((cfg) => (
              <option key={cfg.id} value={cfg.id}>
                {cfg.label}
              </option>
            ))}
          </select>

          {/* Sort */}
          <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#090d18] px-3 py-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-transparent text-xs font-medium text-white focus:outline-none"
            >
              <option value="code" className="bg-[#090d18]">
                Ordenar: Número (#)
              </option>
              <option value="rarity_desc" className="bg-[#090d18]">
                Ordenar: Maior Raridade
              </option>
              <option value="copies_desc" className="bg-[#090d18]">
                Ordenar: Mais Cópias
              </option>
              <option value="strength_desc" className="bg-[#090d18]">
                Ordenar: Maior Força
              </option>
              <option value="speed_desc" className="bg-[#090d18]">
                Ordenar: Maior Velocidade
              </option>
              <option value="defense_desc" className="bg-[#090d18]">
                Ordenar: Maior Defesa
              </option>
            </select>
          </div>
        </div>
      </section>

      {/* Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Carregando álbum de coleção...
        </div>
      ) : visibleCards.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 py-16 text-center">
          <SearchX className="h-8 w-8 text-slate-500" />
          <h3 className="mt-3 text-base font-semibold text-white">
            Nenhuma carta encontrada
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            Ajuste os filtros ou a pesquisa para visualizar outras cartas do álbum.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visibleCards.map((card) => {
            const cardInstances = instancesByCardId.get(card.id) ?? [];
            const hasPrestige = cardInstances.some((i) => i.isPrestige);
            return (
              <HoloCard
                key={card.id}
                {...evolved(card, cardInstances)}
                owned={cardInstances.length > 0}
                quantity={cardInstances.length}
                isPrestige={hasPrestige}
                onClick={() => setSelectedCard(card)}
              />
            );
          })}
        </div>
      )}

      {/* Duplicate Lab: Prestige Fusion & Mass Decompose */}
      {(fusableCards.length > 0 || excessDuplicatesCount > 0 || dupNotice) && (
        <details className="cv-panel p-5">
          <summary className="font-display cursor-pointer font-bold text-amber-200">🧪 Laboratório de Duplicatas (toque para abrir)</summary>
          <div className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
                <Sparkles className="h-5 w-5 text-amber-400" />
                Laboratório de Duplicatas
              </h2>
              <p className="text-xs font-semibold text-slate-400">
                Funda 3 cópias em uma carta <strong>Prestige (+15 atributos)</strong> ou recicle duplicatas excedentes em Pontos de Melhoria.
              </p>
            </div>

            {excessDuplicatesCount > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={dupBusy}
                  onClick={() => void handleMassDecompose('all')}
                  className="cv-btn-primary px-4 py-2 text-xs"
                >
                  <Recycle className="h-4 w-4" />
                  Reciclar Todas Duplicatas ({excessDuplicatesCount})
                </button>
              </div>
            )}
          </div>

          {dupNotice && (
            <div className="rounded-xl border border-cyan-400/40 bg-cyan-950/40 px-4 py-2.5 text-xs font-bold text-cyan-200">
              {dupNotice}
            </div>
          )}

          {fusableCards.length > 0 && (
            <div className="flex flex-wrap gap-2.5">
              {fusableCards.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={dupBusy}
                  onClick={() => void handleFusePrestige(c.id)}
                  className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-amber-400/50 bg-amber-950/40 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-900/50"
                >
                  <Crown className="h-4 w-4 text-amber-400" />
                  Fundir 3x {c.name} → Prestige
                </button>
              ))}
            </div>
          )}
        </div>
        </details>
      )}

      {/* Detail & Duplicates Modal */}
      <CardDetailModal
        card={selectedCard}
        instances={
          selectedCard ? instancesByCardId.get(selectedCard.id) ?? [] : []
        }
        onClose={() => setSelectedCard(null)}
      />
    </div>
  );
}
