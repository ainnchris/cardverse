import crypto from 'node:crypto';
import { CARDS_PER_PACK, computeLevelProgress, countNewMilestonePacks } from '@/lib/progression';
import { DEFAULT_RARITY_CONFIGS } from '@/lib/rarity';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { repoGetInventory, repoGrantCardInstance, repoListCards } from '@/lib/server/repository';
import type { CardDefinition, CardRarity, RarityConfig } from '@/types/card';

export interface PackStatus {
  mode: 'local' | 'supabase';
  authenticated: boolean;
  level: number;
  xp: number;
  progressPct: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  nextPackLevel: number | null;
  starterPackAvailable: boolean;
  unopenedPacks: number;
  rarityConfigs: RarityConfig[];
}

export interface OpenedCardResult {
  card: CardDefinition;
  instanceId: string;
  isNew: boolean;
}

/**
 * Cryptographically fair server-side rarity roll per individual card.
 */
function rollRarity(configs: RarityConfig[]): CardRarity {
  const activeConfigs = configs.length > 0 ? configs : DEFAULT_RARITY_CONFIGS;
  const totalWeight = activeConfigs.reduce((sum, c) => sum + Math.max(0, c.dropChance), 0);
  if (totalWeight <= 0) return 'common';

  // Precision to 2 decimal places (basis points)
  const scale = 100;
  const maxRoll = Math.round(totalWeight * scale);
  let target = crypto.randomInt(0, maxRoll);

  for (const cfg of activeConfigs) {
    const weight = Math.round(Math.max(0, cfg.dropChance) * scale);
    if (target < weight) return cfg.id;
    target -= weight;
  }

  return activeConfigs[0].id;
}

function pickCardForRarity(
  pool: CardDefinition[],
  rolledRarity: CardRarity
): CardDefinition {
  const ofRarity = pool.filter((c) => c.rarity === rolledRarity);
  if (ofRarity.length > 0) {
    return ofRarity[crypto.randomInt(0, ofRarity.length)];
  }
  // Fallback to any eligible card if a rarity tier has no published cards yet
  return pool[crypto.randomInt(0, pool.length)];
}

export async function getPlayerPackStatus(userId: string | null): Promise<PackStatus> {
  const catalog = await repoListCards(false);

  if (!isServiceRoleConfigured()) {
    const prog = computeLevelProgress(0);
    return {
      mode: 'local',
      authenticated: true,
      level: prog.level,
      xp: prog.xp,
      progressPct: prog.progressPct,
      xpIntoLevel: prog.xpIntoLevel,
      xpNeededForNext: prog.xpNeededForNext,
      nextPackLevel: prog.nextPackLevel,
      starterPackAvailable: true,
      unopenedPacks: 1,
      rarityConfigs: catalog.rarityConfigs,
    };
  }

  if (!userId) {
    const prog = computeLevelProgress(0);
    return {
      mode: 'supabase',
      authenticated: false,
      level: prog.level,
      xp: prog.xp,
      progressPct: prog.progressPct,
      xpIntoLevel: prog.xpIntoLevel,
      xpNeededForNext: prog.xpNeededForNext,
      nextPackLevel: prog.nextPackLevel,
      starterPackAvailable: false,
      unopenedPacks: 0,
      rarityConfigs: catalog.rarityConfigs,
    };
  }

  const admin = createSupabaseAdminClient()!;
  const { data: profile } = await admin
    .from('profiles')
    .select('level, xp, starter_pack_claimed, highest_rewarded_level, unopened_packs')
    .eq('id', userId)
    .single();

  const xp = Number(profile?.xp ?? 0);
  const prog = computeLevelProgress(xp);
  const highestRewarded = Number(profile?.highest_rewarded_level ?? 1);
  let unopenedPacks = Number(profile?.unopened_packs ?? 0);

  // Auto-sync any pending 3-level milestone packs safely on the server
  const newMilestones = countNewMilestonePacks(highestRewarded, prog.level);
  if (newMilestones > 0) {
    unopenedPacks += newMilestones;
    await admin
      .from('profiles')
      .update({
        level: prog.level,
        highest_rewarded_level: prog.level,
        unopened_packs: unopenedPacks,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
  }

  return {
    mode: 'supabase',
    authenticated: true,
    level: prog.level,
    xp,
    progressPct: prog.progressPct,
    xpIntoLevel: prog.xpIntoLevel,
    xpNeededForNext: prog.xpNeededForNext,
    nextPackLevel: prog.nextPackLevel,
    starterPackAvailable: !Boolean(profile?.starter_pack_claimed),
    unopenedPacks,
    rarityConfigs: catalog.rarityConfigs,
  };
}

export async function openPackOnServer(
  userId: string,
  packType: 'starter' | 'earned'
): Promise<OpenedCardResult[]> {
  const catalog = await repoListCards(false);
  const pool = catalog.cards.filter(
    (c) => c.availability === 'active' && c.packEligible
  );

  if (pool.length === 0) {
    throw new Error(
      'Nenhuma carta ativa e elegível para pacotes no catálogo. Cadastre cartas no Painel Admin primeiro!'
    );
  }

  const admin = createSupabaseAdminClient();
  if (admin && isServiceRoleConfigured()) {
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('starter_pack_claimed, unopened_packs')
      .eq('id', userId)
      .single();

    if (profErr || !profile) {
      throw new Error('Perfil do jogador não encontrado.');
    }

    if (packType === 'starter') {
      if (profile.starter_pack_claimed) {
        throw new Error('Você já resgatou o seu Pacote Inicial.');
      }
      // Atomic conditional update prevents double-claiming on concurrent requests
      const { data: updated, error: updErr } = await admin
        .from('profiles')
        .update({
          starter_pack_claimed: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .eq('starter_pack_claimed', false)
        .select('id')
        .single();

      if (updErr || !updated) {
        throw new Error('Pacote Inicial já foi resgatado.');
      }
    } else {
      const currentPacks = Number(profile.unopened_packs ?? 0);
      if (currentPacks <= 0) {
        throw new Error(
          'Você não possui pacotes disponíveis. Ganhe XP para subir de nível (1 pacote a cada 3 níveis)!'
        );
      }
      const { data: updated, error: updErr } = await admin
        .from('profiles')
        .update({
          unopened_packs: currentPacks - 1,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .gte('unopened_packs', 1)
        .select('id')
        .single();

      if (updErr || !updated) {
        throw new Error('Nenhum pacote disponível para abrir.');
      }
    }
  }

  // Snapshot existing owned card IDs before minting to detect brand-new pulls
  const existingInv = await repoGetInventory(userId);
  const ownedSet = new Set(existingInv.instances.map((i) => i.cardId));

  const source = packType === 'starter' ? 'starter_pack' : 'level_pack';
  const originLabel =
    packType === 'starter' ? 'Pacote Inicial' : 'Pacote de Progressão (Nível)';

  const results: OpenedCardResult[] = [];
  for (let i = 0; i < CARDS_PER_PACK; i += 1) {
    const rolledRarity = rollRarity(catalog.rarityConfigs);
    const chosenCard = pickCardForRarity(pool, rolledRarity);
    const isNew = !ownedSet.has(chosenCard.id);
    ownedSet.add(chosenCard.id);

    const instance = await repoGrantCardInstance(
      chosenCard.id,
      userId,
      source,
      originLabel
    );

    results.push({
      card: chosenCard,
      instanceId: instance.instanceId,
      isNew,
    });
  }

  if (admin && isServiceRoleConfigured()) {
    await admin.from('pack_openings').insert({
      user_id: userId,
      pack_type: source,
      cards_granted: results.map((r) => ({
        cardId: r.card.id,
        instanceId: r.instanceId,
        rarity: r.card.rarity,
        isNew: r.isNew,
      })),
    });
  }

  return results;
}
