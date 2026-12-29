export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type CardEdition =
  | 'standard'
  | 'limited'
  | 'event'
  | 'special'
  | 'commemorative';

export type CardAvailability = 'active' | 'inactive' | 'archived';

export interface CardStats {
  strength: number;
  speed: number;
  defense: number;
}

export interface CardDefinition {
  id: string;
  code: string; // e.g. "#001"
  name: string;
  description: string;
  imageUrl: string;
  rarity: CardRarity;
  edition: CardEdition;
  stats: CardStats;
  availability: CardAvailability;
  packEligible: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CardAcquisitionSource =
  | 'starter_pack'
  | 'level_pack'
  | 'event'
  | 'trade'
  | 'admin_grant';

export interface CardProvenanceEntry {
  id: string;
  timestamp: string;
  action: 'minted' | 'transferred' | 'granted';
  fromUserId: string | null;
  toUserId: string;
  source: CardAcquisitionSource;
  note?: string;
}

export interface CardInstance {
  instanceId: string;
  cardId: string;
  ownerId: string;
  obtainedAt: string;
  source: CardAcquisitionSource;
  originLabel: string;
  lockedInTradeId: string | null;
  isPrestige?: boolean;
  upgradeLevel?: number;
  bonusStrength?: number;
  bonusSpeed?: number;
  bonusDefense?: number;
  provenance: CardProvenanceEntry[];
}

export interface RarityConfig {
  id: CardRarity;
  label: string;
  targetCount: number;
  dropChance: number;
  order: number;
}

export interface CardverseDatabase {
  version: number;
  maxCards: number;
  rarityConfigs: RarityConfig[];
  cards: CardDefinition[];
  instances: CardInstance[];
}
