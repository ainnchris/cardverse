import crypto from 'node:crypto';
import {
  DEFAULT_RARITY_CONFIGS,
  MAX_CARDS_LIMIT,
} from '@/lib/rarity';
import {
  createSupabaseAdminClient,
} from '@/lib/supabase/server';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import {
  createCard as createLocalCard,
  deleteCard as deleteLocalCard,
  formatNextCardCode,
  grantCardInstance as grantLocalInstance,
  LOCAL_DEV_PLAYER_ID,
  readDatabase,
  updateCard as updateLocalCard,
  type CreateCardInput,
} from '@/lib/server/db';
import type {
  CardAcquisitionSource,
  CardDefinition,
  CardInstance,
  CardProvenanceEntry,
  RarityConfig,
} from '@/types/card';

import { baseStat } from '@/lib/balance';

function mapRowToCard(row: Record<string, unknown>): CardDefinition {
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    description: String(row.description),
    imageUrl: String(row.image_url),
    rarity: row.rarity as CardDefinition['rarity'],
    edition: row.edition as CardDefinition['edition'],
    stats: {
      strength: baseStat(Number(row.strength), row.rarity as CardDefinition['rarity']),
      speed: baseStat(Number(row.speed), row.rarity as CardDefinition['rarity']),
      defense: baseStat(Number(row.defense), row.rarity as CardDefinition['rarity']),
    },
    availability: row.availability as CardDefinition['availability'],
    packEligible: Boolean(row.pack_eligible),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function repoListCards(includeInactive: boolean): Promise<{
  cards: CardDefinition[];
  maxCards: number;
  rarityConfigs: RarityConfig[];
}> {
  const admin = createSupabaseAdminClient();
  if (!admin || !isServiceRoleConfigured()) {
    const db = await readDatabase();
    const cards = includeInactive
      ? db.cards
      : db.cards.filter((c) => c.availability === 'active');
    return {
      cards,
      maxCards: db.maxCards,
      rarityConfigs: db.rarityConfigs,
    };
  }

  let query = admin
    .from('cards')
    .select('*')
    .order('code', { ascending: true });

  if (!includeInactive) {
    query = query.eq('availability', 'active');
  }

  const [{ data: cardRows, error: cardsErr }, { data: rarityRows }] =
    await Promise.all([
      query,
      admin.from('rarity_configs').select('*').order('sort_order', { ascending: true }),
    ]);

  if (cardsErr) throw new Error(cardsErr.message);

  const rarityConfigs: RarityConfig[] =
    rarityRows && rarityRows.length > 0
      ? rarityRows.map((r) => ({
          id: r.id,
          label: r.label,
          targetCount: Number(r.target_count),
          dropChance: Number(r.drop_chance),
          order: Number(r.sort_order),
        }))
      : DEFAULT_RARITY_CONFIGS;

  return {
    cards: (cardRows ?? []).map((r) => mapRowToCard(r)),
    maxCards: MAX_CARDS_LIMIT,
    rarityConfigs,
  };
}

export async function repoCreateCard(
  input: CreateCardInput
): Promise<CardDefinition> {
  const admin = createSupabaseAdminClient();
  if (!admin || !isServiceRoleConfigured()) {
    return createLocalCard(input);
  }

  const { data: existing, error: listErr } = await admin
    .from('cards')
    .select('code');
  if (listErr) throw new Error(listErr.message);

  if ((existing?.length ?? 0) >= MAX_CARDS_LIMIT) {
    throw new Error(`Limite máximo de ${MAX_CARDS_LIMIT} cartas atingido.`);
  }

  const code = formatNextCardCode(
    (existing ?? []).map((r) => ({ code: String(r.code) }) as CardDefinition)
  );

  const { data, error } = await admin
    .from('cards')
    .insert({
      code,
      name: input.name.trim(),
      description: input.description.trim(),
      image_url: input.imageUrl.trim(),
      rarity: input.rarity,
      edition: input.edition ?? 'standard',
      strength: Math.max(1, Math.min(999, Math.round(input.stats.strength))),
      speed: Math.max(1, Math.min(999, Math.round(input.stats.speed))),
      defense: Math.max(1, Math.min(999, Math.round(input.stats.defense))),
      availability: input.availability ?? 'active',
      pack_eligible: input.packEligible ?? (input.edition ?? 'standard') === 'standard',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Falha ao inserir carta no Supabase.');
  }

  return mapRowToCard(data);
}

export async function repoUpdateCard(
  id: string,
  patch: Partial<CreateCardInput>
): Promise<CardDefinition | null> {
  const admin = createSupabaseAdminClient();
  if (!admin || !isServiceRoleConfigured()) {
    return updateLocalCard(id, patch);
  }

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.name !== undefined) updatePayload.name = patch.name.trim();
  if (patch.description !== undefined)
    updatePayload.description = patch.description.trim();
  if (patch.imageUrl !== undefined) updatePayload.image_url = patch.imageUrl.trim();
  if (patch.rarity !== undefined) updatePayload.rarity = patch.rarity;
  if (patch.edition !== undefined) updatePayload.edition = patch.edition;
  if (patch.availability !== undefined)
    updatePayload.availability = patch.availability;
  if (patch.packEligible !== undefined)
    updatePayload.pack_eligible = patch.packEligible;
  if (patch.stats) {
    updatePayload.strength = Math.max(1, Math.min(999, Math.round(patch.stats.strength)));
    updatePayload.speed = Math.max(1, Math.min(999, Math.round(patch.stats.speed)));
    updatePayload.defense = Math.max(1, Math.min(999, Math.round(patch.stats.defense)));
  }

  const { data, error } = await admin
    .from('cards')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) return null;
  return mapRowToCard(data);
}

export async function repoDeleteCard(
  id: string
): Promise<{ deleted: boolean; archivedInstead: boolean; card?: CardDefinition }> {
  const admin = createSupabaseAdminClient();
  if (!admin || !isServiceRoleConfigured()) {
    return deleteLocalCard(id);
  }

  const { count } = await admin
    .from('card_instances')
    .select('instance_id', { count: 'exact', head: true })
    .eq('card_id', id);

  if ((count ?? 0) > 0) {
    const { data } = await admin
      .from('cards')
      .update({
        availability: 'archived',
        pack_eligible: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();

    return {
      deleted: false,
      archivedInstead: true,
      card: data ? mapRowToCard(data) : undefined,
    };
  }

  const { error } = await admin.from('cards').delete().eq('id', id);
  if (error) return { deleted: false, archivedInstead: false };
  return { deleted: true, archivedInstead: false };
}

export async function repoGetInventory(ownerId: string | null): Promise<{
  playerId: string | null;
  instances: CardInstance[];
}> {
  const admin = createSupabaseAdminClient();
  if (!admin || !isServiceRoleConfigured()) {
    const db = await readDatabase();
    return {
      playerId: LOCAL_DEV_PLAYER_ID,
      instances: db.instances.filter((i) => i.ownerId === LOCAL_DEV_PLAYER_ID),
    };
  }

  if (!ownerId) {
    return { playerId: null, instances: [] };
  }

  const { data: rows, error } = await admin
    .from('card_instances')
    .select('*, card_provenance(*)')
    .eq('owner_id', ownerId)
    .order('obtained_at', { ascending: false });

  if (error) throw new Error(error.message);

  const instances: CardInstance[] = (rows ?? []).map((row) => ({
    instanceId: String(row.instance_id),
    cardId: String(row.card_id),
    ownerId: String(row.owner_id),
    obtainedAt: String(row.obtained_at),
    source: row.source as CardAcquisitionSource,
    originLabel: String(row.origin_label),
    lockedInTradeId: row.locked_in_trade_id ? String(row.locked_in_trade_id) : null,
    isPrestige: Boolean(row.is_prestige),
    upgradeLevel: Number(row.upgrade_level ?? 0),
    bonusStrength: Number(row.bonus_strength ?? 0),
    bonusSpeed: Number(row.bonus_speed ?? 0),
    bonusDefense: Number(row.bonus_defense ?? 0),
    provenance: Array.isArray(row.card_provenance)
      ? row.card_provenance.map(
          (p: Record<string, unknown>): CardProvenanceEntry => ({
            id: String(p.id),
            timestamp: String(p.timestamp),
            action: p.action as CardProvenanceEntry['action'],
            fromUserId: p.from_user_id ? String(p.from_user_id) : null,
            toUserId: String(p.to_user_id),
            source: p.source as CardAcquisitionSource,
            note: p.note ? String(p.note) : undefined,
          })
        )
      : [],
  }));

  return { playerId: ownerId, instances };
}

export async function repoGrantCardInstance(
  cardId: string,
  ownerId: string,
  source: CardAcquisitionSource = 'admin_grant',
  originLabel = 'Concessão Administrativa'
): Promise<CardInstance> {
  const admin = createSupabaseAdminClient();
  if (!admin || !isServiceRoleConfigured()) {
    return grantLocalInstance(cardId, ownerId, source, originLabel);
  }

  const instanceId = crypto.randomUUID();
  const now = new Date().toISOString();

  const { error: instErr } = await admin.from('card_instances').insert({
    instance_id: instanceId,
    card_id: cardId,
    owner_id: ownerId,
    obtained_at: now,
    source,
    origin_label: originLabel,
  });

  if (instErr) throw new Error(instErr.message);

  const provId = crypto.randomUUID();
  await admin.from('card_provenance').insert({
    id: provId,
    instance_id: instanceId,
    timestamp: now,
    action: source === 'admin_grant' ? 'granted' : 'minted',
    from_user_id: null,
    to_user_id: ownerId,
    source,
    note: originLabel,
  });

  return {
    instanceId,
    cardId,
    ownerId,
    obtainedAt: now,
    source,
    originLabel,
    lockedInTradeId: null,
    provenance: [
      {
        id: provId,
        timestamp: now,
        action: source === 'admin_grant' ? 'granted' : 'minted',
        fromUserId: null,
        toUserId: ownerId,
        source,
        note: originLabel,
      },
    ],
  };
}
