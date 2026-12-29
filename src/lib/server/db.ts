import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_RARITY_CONFIGS,
  MAX_CARDS_LIMIT,
} from '@/lib/rarity';
import { buildStarterCardArt } from '@/lib/server/seed-art';
import type {
  CardAcquisitionSource,
  CardAvailability,
  CardDefinition,
  CardEdition,
  CardInstance,
  CardRarity,
  CardverseDatabase,
} from '@/types/card';

export const LOCAL_DEV_PLAYER_ID = 'local-player-1';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'cardverse-db.json');

let writeQueue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function createSeedCards(): CardDefinition[] {
  const now = new Date('2026-12-29T12:00:00.000Z').toISOString();

  const specs: Array<{
    code: string;
    name: string;
    description: string;
    rarity: CardRarity;
    edition?: CardEdition;
    strength: number;
    speed: number;
    defense: number;
    motif: 'blade' | 'core' | 'wings' | 'eye' | 'crown' | 'pulse' | 'shield' | 'orbit';
  }> = [
    {
      code: '#001',
      name: 'Sentinela de Néon',
      description: 'Unidade patrulheira das fronteiras digitais. Equilíbrio confiável para qualquer formação inicial.',
      rarity: 'common',
      strength: 42,
      speed: 48,
      defense: 46,
      motif: 'shield',
    },
    {
      code: '#002',
      name: 'Lâmina de Pulso',
      description: 'Batedor ágil equipado com lâminas de frequência curta que cortam escudos básicos.',
      rarity: 'common',
      strength: 54,
      speed: 58,
      defense: 32,
      motif: 'blade',
    },
    {
      code: '#003',
      name: 'Núcleo Estático',
      description: 'Módulo de contenção energética usado para estabilizar arenas de duelo.',
      rarity: 'common',
      strength: 35,
      speed: 38,
      defense: 62,
      motif: 'core',
    },
    {
      code: '#004',
      name: 'Vigia Espectral',
      description: 'Drone óptico de reconhecimento capaz de mapear padrões de ataque inimigos.',
      rarity: 'common',
      strength: 44,
      speed: 55,
      defense: 40,
      motif: 'eye',
    },
    {
      code: '#005',
      name: 'Asa de Titânio',
      description: 'Interceptador leve projetado para manobras rápidas em baixa altitude.',
      rarity: 'common',
      strength: 48,
      speed: 61,
      defense: 36,
      motif: 'wings',
    },
    {
      code: '#006',
      name: 'Ciber-Falcão Azur',
      description: 'Predador aéreo de alta velocidade que domina os céus sintéticos com precisão cirúrgica.',
      rarity: 'rare',
      strength: 62,
      speed: 78,
      defense: 50,
      motif: 'wings',
    },
    {
      code: '#007',
      name: 'Égide Cobalto',
      description: 'Barreira reativa de liga cobalto capaz de absorver impactos de alta energia.',
      rarity: 'rare',
      strength: 52,
      speed: 49,
      defense: 82,
      motif: 'shield',
    },
    {
      code: '#008',
      name: 'Sinalizador Quântico',
      description: 'Emite pulsos sincronizados que aceleram aliados e desorientam sensores.',
      rarity: 'rare',
      strength: 65,
      speed: 74,
      defense: 54,
      motif: 'pulse',
    },
    {
      code: '#009',
      name: 'Órbita Criogênica',
      description: 'Satélite defensivo que envolve o campo em um campo gravitacional congelante.',
      rarity: 'rare',
      strength: 58,
      speed: 64,
      defense: 72,
      motif: 'orbit',
    },
    {
      code: '#010',
      name: 'Valquíria Prisma',
      description: 'Guerreira refratada em cristal fotônico. Seus golpes dividem a luz em múltiplas trajetórias.',
      rarity: 'epic',
      strength: 82,
      speed: 86,
      defense: 66,
      motif: 'blade',
    },
    {
      code: '#011',
      name: 'Oráculo do Vazio',
      description: 'Entidade analítica que prevê o próximo movimento antes mesmo do comando ser enviado.',
      rarity: 'epic',
      strength: 72,
      speed: 84,
      defense: 79,
      motif: 'eye',
    },
    {
      code: '#012',
      name: 'Reator Carmesim',
      description: 'Coração instável de energia pura. Libera rajadas devastadoras em momentos críticos.',
      rarity: 'epic',
      strength: 91,
      speed: 68,
      defense: 74,
      motif: 'core',
    },
    {
      code: '#013',
      name: 'Soberano Solar',
      description: 'Guardião dourado da primeira era do Cardverse. Sua presença eleva o brilho de toda a coleção.',
      rarity: 'legendary',
      strength: 94,
      speed: 88,
      defense: 90,
      motif: 'crown',
    },
    {
      code: '#014',
      name: 'Serafim Aurora',
      description: 'Asas solares tecidas em plasma estelar. Atravessa defesas lendárias em frações de segundo.',
      rarity: 'legendary',
      strength: 89,
      speed: 97,
      defense: 82,
      motif: 'wings',
    },
    {
      code: '#015',
      name: 'Aethelgard, Singularidade',
      description: 'Anomalia cósmica primordial. Dizem que todas as cartas do universo nasceram de seu núcleo prismático.',
      rarity: 'mythic',
      edition: 'special',
      strength: 98,
      speed: 96,
      defense: 95,
      motif: 'orbit',
    },
  ];

  return specs.map((spec, idx) => ({
    id: `card-seed-${String(idx + 1).padStart(3, '0')}`,
    code: spec.code,
    name: spec.name,
    description: spec.description,
    imageUrl: buildStarterCardArt(spec.code, spec.name, spec.rarity, spec.motif),
    rarity: spec.rarity,
    edition: spec.edition ?? 'standard',
    stats: {
      strength: spec.strength,
      speed: spec.speed,
      defense: spec.defense,
    },
    availability: 'active',
    packEligible: true,
    createdAt: now,
    updatedAt: now,
  }));
}

function createSeedInstances(cards: CardDefinition[]): CardInstance[] {
  const starterGrants: Array<{ cardId: string; count: number; originLabel: string }> = [
    { cardId: 'card-seed-001', count: 2, originLabel: 'Pacote Inicial (Etapa 1)' },
    { cardId: 'card-seed-002', count: 1, originLabel: 'Pacote Inicial (Etapa 1)' },
    { cardId: 'card-seed-006', count: 3, originLabel: 'Amostra de Coleção' },
    { cardId: 'card-seed-010', count: 1, originLabel: 'Amostra de Coleção' },
    { cardId: 'card-seed-013', count: 1, originLabel: 'Amostra de Coleção' },
  ];

  const instances: CardInstance[] = [];
  const validIds = new Set(cards.map((c) => c.id));

  for (const grant of starterGrants) {
    if (!validIds.has(grant.cardId)) continue;
    for (let i = 0; i < grant.count; i += 1) {
      const ts = new Date(Date.now() - (10 - instances.length) * 60_000).toISOString();
      instances.push({
        instanceId: `inst-${crypto.randomUUID()}`,
        cardId: grant.cardId,
        ownerId: LOCAL_DEV_PLAYER_ID,
        obtainedAt: ts,
        source: 'starter_pack',
        originLabel: grant.originLabel,
        lockedInTradeId: null,
        provenance: [
          {
            id: `prov-${crypto.randomUUID()}`,
            timestamp: ts,
            action: 'minted',
            fromUserId: null,
            toUserId: LOCAL_DEV_PLAYER_ID,
            source: 'starter_pack',
            note: grant.originLabel,
          },
        ],
      });
    }
  }

  return instances;
}

async function ensureDb(): Promise<CardverseDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf-8');
    return JSON.parse(raw) as CardverseDatabase;
  } catch {
    const cards = createSeedCards();
    const initial: CardverseDatabase = {
      version: 1,
      maxCards: MAX_CARDS_LIMIT,
      rarityConfigs: DEFAULT_RARITY_CONFIGS,
      cards,
      instances: createSeedInstances(cards),
    };
    await writeDbFile(initial);
    return initial;
  }
}

async function writeDbFile(db: CardverseDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf-8');
  await fs.rename(tempPath, DB_FILE);
}

export async function readDatabase(): Promise<CardverseDatabase> {
  return enqueue(() => ensureDb());
}

export function formatNextCardCode(cards: CardDefinition[]): string {
  let maxNum = 0;
  for (const card of cards) {
    const match = /^#(\d+)$/.exec(card.code.trim());
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `#${String(maxNum + 1).padStart(3, '0')}`;
}

export interface CreateCardInput {
  name: string;
  description: string;
  imageUrl: string;
  rarity: CardRarity;
  edition?: CardEdition;
  stats: { strength: number; speed: number; defense: number };
  availability?: CardAvailability;
  packEligible?: boolean;
}

export async function createCard(input: CreateCardInput): Promise<CardDefinition> {
  return enqueue(async () => {
    const db = await ensureDb();
    if (db.cards.length >= db.maxCards) {
      throw new Error(`Limite máximo de ${db.maxCards} cartas atingido.`);
    }

    const now = new Date().toISOString();
    const newCard: CardDefinition = {
      id: `card-${crypto.randomUUID()}`,
      code: formatNextCardCode(db.cards),
      name: input.name.trim(),
      description: input.description.trim(),
      imageUrl: input.imageUrl.trim(),
      rarity: input.rarity,
      edition: input.edition ?? 'standard',
      stats: {
        strength: clampStat(input.stats.strength),
        speed: clampStat(input.stats.speed),
        defense: clampStat(input.stats.defense),
      },
      availability: input.availability ?? 'active',
      packEligible: input.packEligible ?? (input.edition ?? 'standard') === 'standard',
      createdAt: now,
      updatedAt: now,
    };

    db.cards.push(newCard);
    await writeDbFile(db);
    return newCard;
  });
}

export async function updateCard(
  id: string,
  patch: Partial<CreateCardInput>
): Promise<CardDefinition | null> {
  return enqueue(async () => {
    const db = await ensureDb();
    const index = db.cards.findIndex((c) => c.id === id);
    if (index === -1) return null;

    const current = db.cards[index];
    const updated: CardDefinition = {
      ...current,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
      description:
        patch.description !== undefined
          ? patch.description.trim()
          : current.description,
      imageUrl:
        patch.imageUrl !== undefined ? patch.imageUrl.trim() : current.imageUrl,
      rarity: patch.rarity ?? current.rarity,
      edition: patch.edition ?? current.edition,
      availability: patch.availability ?? current.availability,
      packEligible:
        patch.packEligible !== undefined
          ? patch.packEligible
          : current.packEligible,
      stats: patch.stats
        ? {
            strength: clampStat(patch.stats.strength),
            speed: clampStat(patch.stats.speed),
            defense: clampStat(patch.stats.defense),
          }
        : current.stats,
      updatedAt: new Date().toISOString(),
    };

    db.cards[index] = updated;
    await writeDbFile(db);
    return updated;
  });
}

export async function deleteCard(
  id: string
): Promise<{ deleted: boolean; archivedInstead: boolean; card?: CardDefinition }> {
  return enqueue(async () => {
    const db = await ensureDb();
    const index = db.cards.findIndex((c) => c.id === id);
    if (index === -1) {
      return { deleted: false, archivedInstead: false };
    }

    const hasInstances = db.instances.some((inst) => inst.cardId === id);
    if (hasInstances) {
      // Preserve inventory integrity: archive instead of breaking existing player copies
      db.cards[index] = {
        ...db.cards[index],
        availability: 'archived',
        packEligible: false,
        updatedAt: new Date().toISOString(),
      };
      await writeDbFile(db);
      return {
        deleted: false,
        archivedInstead: true,
        card: db.cards[index],
      };
    }

    db.cards.splice(index, 1);
    await writeDbFile(db);
    return { deleted: true, archivedInstead: false };
  });
}

export async function grantCardInstance(
  cardId: string,
  ownerId: string = LOCAL_DEV_PLAYER_ID,
  source: CardAcquisitionSource = 'admin_grant',
  originLabel = 'Concessão Administrativa (Teste)'
): Promise<CardInstance> {
  return enqueue(async () => {
    const db = await ensureDb();
    const card = db.cards.find((c) => c.id === cardId);
    if (!card) {
      throw new Error('Carta não encontrada.');
    }

    const now = new Date().toISOString();
    const instance: CardInstance = {
      instanceId: `inst-${crypto.randomUUID()}`,
      cardId,
      ownerId,
      obtainedAt: now,
      source,
      originLabel,
      lockedInTradeId: null,
      provenance: [
        {
          id: `prov-${crypto.randomUUID()}`,
          timestamp: now,
          action: source === 'admin_grant' ? 'granted' : 'minted',
          fromUserId: null,
          toUserId: ownerId,
          source,
          note: originLabel,
        },
      ],
    };

    db.instances.push(instance);
    await writeDbFile(db);
    return instance;
  });
}

function clampStat(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(999, Math.round(value)));
}
