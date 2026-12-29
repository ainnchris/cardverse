import type { CardEdition, CardRarity, RarityConfig } from '@/types/card';

export const MAX_CARDS_LIMIT = 300;

export const DEFAULT_RARITY_CONFIGS: RarityConfig[] = [
  { id: 'common', label: 'Comum', targetCount: 140, dropChance: 60, order: 1 },
  { id: 'rare', label: 'Rara', targetCount: 80, dropChance: 25, order: 2 },
  { id: 'epic', label: 'Épica', targetCount: 45, dropChance: 10, order: 3 },
  { id: 'legendary', label: 'Lendária', targetCount: 25, dropChance: 4, order: 4 },
  { id: 'mythic', label: 'Mítica', targetCount: 10, dropChance: 1, order: 5 },
];

export interface RarityTheme {
  id: CardRarity;
  label: string;
  shortLabel: string;
  accentHex: string;
  secondaryHex: string;
  badgeClass: string;
  borderClass: string;
  glowClass: string;
  textClass: string;
  holoTier: 'subtle' | 'cool' | 'prism' | 'solar' | 'cosmic';
}

export const RARITY_THEMES: Record<CardRarity, RarityTheme> = {
  common: {
    id: 'common',
    label: 'Comum',
    shortLabel: 'COM',
    accentHex: '#94a3b8',
    secondaryHex: '#cbd5e1',
    badgeClass: 'bg-slate-800/90 text-slate-200 border-slate-600/70',
    borderClass: 'border-slate-600/60',
    glowClass: 'shadow-slate-500/10',
    textClass: 'text-slate-300',
    holoTier: 'subtle',
  },
  rare: {
    id: 'rare',
    label: 'Rara',
    shortLabel: 'RAR',
    accentHex: '#38bdf8',
    secondaryHex: '#818cf8',
    badgeClass: 'bg-sky-950/90 text-sky-300 border-sky-500/60',
    borderClass: 'border-sky-400/70',
    glowClass: 'shadow-sky-500/25',
    textClass: 'text-sky-300',
    holoTier: 'cool',
  },
  epic: {
    id: 'epic',
    label: 'Épica',
    shortLabel: 'ÉPI',
    accentHex: '#c084fc',
    secondaryHex: '#f472b6',
    badgeClass: 'bg-purple-950/90 text-purple-200 border-purple-400/70',
    borderClass: 'border-purple-400/80',
    glowClass: 'shadow-purple-500/35',
    textClass: 'text-purple-300',
    holoTier: 'prism',
  },
  legendary: {
    id: 'legendary',
    label: 'Lendária',
    shortLabel: 'LEN',
    accentHex: '#fbbf24',
    secondaryHex: '#fb7185',
    badgeClass: 'bg-amber-950/90 text-amber-200 border-amber-400/80',
    borderClass: 'border-amber-400/90',
    glowClass: 'shadow-amber-500/45',
    textClass: 'text-amber-300',
    holoTier: 'solar',
  },
  mythic: {
    id: 'mythic',
    label: 'Mítica',
    shortLabel: 'MÍT',
    accentHex: '#22d3ee',
    secondaryHex: '#f43f5e',
    badgeClass:
      'bg-gradient-to-r from-cyan-950/95 via-fuchsia-950/95 to-amber-950/95 text-white border-cyan-300/90',
    borderClass: 'border-cyan-300/90',
    glowClass: 'shadow-cyan-400/50',
    textClass: 'text-cyan-300',
    holoTier: 'cosmic',
  },
};

export const EDITION_LABELS: Record<CardEdition, string> = {
  standard: 'Coleção Base',
  limited: 'Edição Limitada',
  event: 'Exclusiva de Evento',
  special: 'Especial',
  commemorative: 'Comemorativa',
};

export const RARITY_ORDER: Record<CardRarity, number> = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 5,
};
