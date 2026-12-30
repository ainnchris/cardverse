import crypto from 'node:crypto';
import { PACK_TIERS, type PackTierId } from '@/lib/packs-config';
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
  dailySpins: number;
  crystals: number;
  dailyClaimAvailable: boolean;
  dailyStreak: number;
  rarityConfigs: RarityConfig[];
}

export interface OpenedCardResult {
  card: CardDefinition;
  instanceId: string;
  isNew: boolean;
}

function rollRarityFromWeights(
  weights: Record<CardRarity, number>
): CardRarity {
  const entries = Object.entries(weights) as Array<[CardRarity, number]>;
  const totalWeight = entries.reduce((sum, [, w]) => sum + Math.max(0, w), 0);
  if (totalWeight <= 0) return 'common';

  const scale = 100;
  const maxRoll = Math.round(totalWeight * scale);
  let target = crypto.randomInt(0, maxRoll);

  for (const [rarity, w] of entries) {
    const scaled = Math.round(Math.max(0, w) * scale);
    if (target < scaled) return rarity;
    target -= scaled;
  }

  return 'common';
}

export function pickCardForRarity(
  pool: CardDefinition[],
  rolledRarity: CardRarity
): CardDefinition {
  const ofRarity = pool.filter((c) => c.rarity === rolledRarity);
  if (ofRarity.length > 0) {
    return ofRarity[crypto.randomInt(0, ofRarity.length)];
  }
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
      dailySpins: 2,
      crystals: 120,
      dailyClaimAvailable: true,
      dailyStreak: 0,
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
      dailySpins: 0,
      crystals: 0,
      dailyClaimAvailable: false,
      dailyStreak: 0,
      rarityConfigs: catalog.rarityConfigs,
    };
  }

  const admin = createSupabaseAdminClient()!;
  const { data: profile } = await admin
    .from('profiles')
    .select(
      'level, xp, starter_pack_claimed, highest_rewarded_level, unopened_packs, daily_spins, crystals, last_daily_claim_at, daily_streak'
    )
    .eq('id', userId)
    .single();

  const xp = Number(profile?.xp ?? 0);
  const prog = computeLevelProgress(xp);
  const highestRewarded = Number(profile?.highest_rewarded_level ?? 1);
  let unopenedPacks = Number(profile?.unopened_packs ?? 0);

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

  const brFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  });
  const today = brFormatter.format(new Date());
  const lastClaimDate = profile?.last_daily_claim_at
    ? brFormatter.format(new Date(String(profile.last_daily_claim_at)))
    : null;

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
    dailySpins: Number(profile?.daily_spins ?? 0),
    crystals: Number(profile?.crystals ?? 0),
    dailyClaimAvailable: lastClaimDate !== today,
    dailyStreak: Number(profile?.daily_streak ?? 0),
    rarityConfigs: catalog.rarityConfigs,
  };
}

export async function openPackOnServer(
  userId: string,
  packType: PackTierId,
  paymentMethod: 'spins' | 'crystals' = 'spins'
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

  let weights: Record<CardRarity, number> = {
    common: 60,
    rare: 25,
    epic: 10,
    legendary: 4,
    mythic: 1,
  };

  for (const cfg of catalog.rarityConfigs ?? DEFAULT_RARITY_CONFIGS) {
    weights[cfg.id] = cfg.dropChance;
  }

  const admin = createSupabaseAdminClient();
  if (admin && isServiceRoleConfigured()) {
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select(
        'level, starter_pack_claimed, unopened_packs, daily_spins, crystals'
      )
      .eq('id', userId)
      .single();

    if (profErr || !profile) {
      throw new Error('Perfil do jogador não encontrado.');
    }

    if (packType === 'starter') {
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
    } else if (packType === 'earned') {
      const currentPacks = Number(profile.unopened_packs ?? 0);
      if (currentPacks <= 0) {
        throw new Error(
          'Você não possui pacotes de nível disponíveis. Suba de nível para ganhar mais!'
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
    } else {
      const tier = PACK_TIERS[packType];
      if (Number(profile.level ?? 1) < tier.minLevel) {
        throw new Error(
          `Este pacote exige Nível ${tier.minLevel} (você está no Nível ${profile.level}).`
        );
      }
      weights = tier.rarityWeights;

      if (paymentMethod === 'crystals') {
        const currentCrystals = Number(profile.crystals ?? 0);
        if (currentCrystals < tier.crystalCost) {
          throw new Error(
            `Cristais insuficientes. Necessário: ${tier.crystalCost} Cristais.`
          );
        }
        const { data: updated, error: updErr } = await admin
          .from('profiles')
          .update({
            crystals: currentCrystals - tier.crystalCost,
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId)
          .gte('crystals', tier.crystalCost)
          .select('id')
          .single();

        if (updErr || !updated) {
          throw new Error('Saldo de Cristais insuficiente.');
        }
      } else {
        const currentSpins = Number(profile.daily_spins ?? 0);
        if (currentSpins < tier.spinCost) {
          throw new Error(
            `Giros Diários insuficientes. Necessário: ${tier.spinCost} giros (resgate seu Daily ou use Cristais!).`
          );
        }
        const { data: updated, error: updErr } = await admin
          .from('profiles')
          .update({
            daily_spins: currentSpins - tier.spinCost,
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId)
          .gte('daily_spins', tier.spinCost)
          .select('id')
          .single();

        if (updErr || !updated) {
          throw new Error('Giros Diários insuficientes.');
        }
      }
    }
  } else if (packType === 'basic' || packType === 'advanced' || packType === 'elite') {
    weights = PACK_TIERS[packType].rarityWeights;
  }

  const existingInv = await repoGetInventory(userId);
  const ownedSet = new Set(existingInv.instances.map((i) => i.cardId));

  const source = packType === 'starter' ? 'starter_pack' : 'level_pack';
  const originLabel =
    packType === 'starter'
      ? 'Pacote Inicial'
      : packType === 'earned'
      ? 'Pacote de Progressão (Nível)'
      : PACK_TIERS[packType].name;

  const results: OpenedCardResult[] = [];
  for (let i = 0; i < CARDS_PER_PACK; i += 1) {
    const rolledRarity = rollRarityFromWeights(weights);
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
