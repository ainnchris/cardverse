import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import {
  buildBotDeck,
  toBattleSnapshot,
  type BotDifficulty,
} from '@/lib/server/battles';
import { boostedStat, MAX_LEVEL } from '@/lib/balance';
import { newDuel } from '@/lib/duel';
import type { CardDefinition } from '@/types/card';
import { repoGetInventory, repoListCards } from '@/lib/server/repository';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

type Bonus = { s: number; v: number; d: number; lv: number };

/** Bônus de melhoria/Prestige de cada cópia do jogador. */
async function loadBonus(ownerId: string): Promise<Map<string, Bonus>> {
  const admin = createSupabaseAdminClient();
  if (!admin || !isServiceRoleConfigured()) return new Map();
  const { data } = await admin
    .from('card_instances')
    .select('instance_id, bonus_strength, bonus_speed, bonus_defense, upgrade_level')
    .eq('owner_id', ownerId);
  return new Map((data ?? []).map((r) => [r.instance_id as string,
    { s: Number(r.bonus_strength ?? 0), v: Number(r.bonus_speed ?? 0), d: Number(r.bonus_defense ?? 0), lv: Math.min(MAX_LEVEL, Number(r.upgrade_level ?? 0)) }]));
}

function boost(c: ReturnType<typeof toBattleSnapshot>, b?: Bonus) {
  if (!b) return c;
  const up = (v: number, plus: number) => boostedStat(v, c.rarity, plus);
  const strength = up(c.strength, b.s), speed = up(c.speed, b.v), defense = up(c.defense, b.d);
  return { ...c, strength, speed, defense, level: b.lv, bonus: strength + speed + defense - c.strength - c.speed - c.defense };
}

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ mode: 'local', battles: [] });
    }
    if (!auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para acessar as batalhas.' },
        { status: 401 }
      );
    }

    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    const { data: battles, error } = await admin
      .from('battles')
      .select('*')
      .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const ids = new Set<string>();
    for (const b of battles ?? []) {
      ids.add(b.challenger_id);
      if (b.opponent_id) ids.add(b.opponent_id);
    }

    const { data: profiles } =
      ids.size > 0
        ? await admin
            .from('profiles')
            .select('id, username, avatar_url, level')
            .in('id', Array.from(ids))
        : { data: [] };

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    const enriched = (battles ?? []).map((b) => ({
      ...b,
      challenger: profileMap.get(b.challenger_id) ?? null,
      opponent: b.opponent_id ? profileMap.get(b.opponent_id) ?? null : null,
    }));

    return NextResponse.json({
      mode: 'supabase',
      currentUserId: userId,
      battles: enriched,
    });
  } catch (err) {
    console.error('[GET /api/battles]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar batalhas.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Faça login com Discord para iniciar uma batalha.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const mode = body.mode === 'pvp' ? 'pvp' : 'bot';
    const difficulty: BotDifficulty = ['easy', 'medium', 'hard'].includes(
      body.difficulty
    )
      ? body.difficulty
      : 'medium';
    const selectedInstanceIds: string[] = Array.isArray(body.instanceIds)
      ? body.instanceIds.filter((x: unknown) => typeof x === 'string')
      : [];

    if (selectedInstanceIds.length < 1 || selectedInstanceIds.length > 3) {
      return NextResponse.json(
        { error: 'Selecione entre 1 e 3 cartas do seu inventário (3 recomendado).' },
        { status: 400 }
      );
    }

    const [catalog, inv] = await Promise.all([
      repoListCards(false),
      repoGetInventory(auth.profile.id),
    ]);

    const cardMap = new Map(catalog.cards.map((c) => [c.id, c]));
    const instMap = new Map(inv.instances.map((i) => [i.instanceId, i]));

    const bonus = await loadBonus(auth.profile.id);
    const challengerDeck = selectedInstanceIds.map((instId) => {
      const inst = instMap.get(instId);
      if (!inst) {
        throw new Error('Uma das cartas selecionadas não pertence a você.');
      }
      const card = cardMap.get(inst.cardId);
      if (!card) {
        throw new Error('Carta não encontrada no catálogo ativo.');
      }
      return boost(toBattleSnapshot(card), bonus.get(instId));
    });

    // Pad to 3 slots if player only owns 1-2 cards during early testing
    while (challengerDeck.length < 3) {
      challengerDeck.push(challengerDeck[0]);
    }

    const admin = createSupabaseAdminClient()!;

    if (mode === 'bot') {
      // Anti-farm cooldown: 60 seconds between bot battles
      const { data: recentBot } = await admin
        .from('battles')
        .select('created_at')
        .eq('challenger_id', auth.profile.id)
        .eq('mode', 'bot')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (recentBot?.created_at) {
        const elapsedMs = Date.now() - new Date(recentBot.created_at).getTime();
        const cooldownMs = 60_000;
        if (elapsedMs < cooldownMs) {
          const waitSec = Math.ceil((cooldownMs - elapsedMs) / 1000);
          return NextResponse.json(
            {
              error: `Aguarde ${waitSec}s antes de iniciar outra batalha contra Bot.`,
            },
            { status: 429 }
          );
        }
      }

      const botDeck = buildBotDeck(catalog.cards, difficulty);
      if (botDeck.length === 0) {
        return NextResponse.json(
          { error: 'Nenhuma carta ativa no catálogo para montar o deck do bot.' },
          { status: 400 }
        );
      }

      return createDuel({ mode: 'bot', bot_difficulty: difficulty, opponent_id: null }, botDeck);
    }

    // PvP: ataca o time de defesa do amigo (ou as 3 cartas mais fortes dele)
    let opponentId = typeof body.opponentId === 'string' ? body.opponentId.trim() : '';
    if (opponentId === 'random') {
      const { data: owners } = await admin.from('card_instances').select('owner_id').neq('owner_id', auth.profile.id).limit(1000);
      const ids = [...new Set((owners ?? []).map((o) => o.owner_id as string))];
      opponentId = ids[Math.floor(Math.random() * ids.length)] ?? '';
    }
    if (!opponentId || opponentId === auth.profile.id) {
      return NextResponse.json({ error: 'Selecione um oponente válido.' }, { status: 400 });
    }
    const [theirs, saved] = await Promise.all([
      repoGetInventory(opponentId),
      admin.from('profiles').select('defense_team').eq('id', opponentId).maybeSingle(),
    ]);
    const theirBonus = await loadBonus(opponentId);
    const owned = new Map(theirs.instances.map((i) => {
      const c = cardMap.get(i.cardId);
      const b = theirBonus.get(i.instanceId);
      return [i.instanceId, c && { ...c, stats: { strength: boostedStat(c.stats.strength, c.rarity, b?.s ?? 0), speed: boostedStat(c.stats.speed, c.rarity, b?.v ?? 0), defense: boostedStat(c.stats.defense, c.rarity, b?.d ?? 0) } }];
    }));
    const power = (c: CardDefinition) => c.stats.strength + c.stats.speed + c.stats.defense;
    const chosen = ((saved.data?.defense_team ?? []) as string[]).flatMap((i) => owned.get(i) ?? []);
    const best = [...owned.values()].flatMap((c) => c ?? []).sort((a, b) => power(b) - power(a));
    const defense = (chosen.length ? chosen : best).slice(0, 3).map(toBattleSnapshot);
    if (!defense.length) {
      return NextResponse.json({ error: 'Esse jogador ainda não tem cartas.' }, { status: 400 });
    }
    while (defense.length < 3) defense.push(defense[0]);
    const { data: rival } = await admin.from('profiles').select('username').eq('id', opponentId).maybeSingle();
    return createDuel({ mode: 'pvp', opponent_id: opponentId }, defense, rival?.username ?? 'Jogador');

    async function createDuel(extra: object, foe: ReturnType<typeof toBattleSnapshot>[], rival = 'Bot') {
      const { data: battle, error } = await admin
        .from('battles')
        .insert({
          ...extra,
          challenger_id: auth.profile!.id,
          challenger_cards: challengerDeck,
          opponent_cards: foe,
          rounds: { ...newDuel(challengerDeck, foe), rival },
          status: 'active',
        })
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ battle }, { status: 201 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao criar batalha.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// Salva o time de defesa usado quando um amigo te ataca
export async function PUT(request: Request) {
  const auth = await getCurrentAuthContext();
  if (!isServiceRoleConfigured() || !auth.profile) {
    return NextResponse.json({ error: 'Autenticação necessária.' }, { status: 401 });
  }
  const { instanceIds } = await request.json();
  if (!Array.isArray(instanceIds) || instanceIds.length < 1 || instanceIds.length > 3) {
    return NextResponse.json({ error: 'Selecione de 1 a 3 cartas.' }, { status: 400 });
  }
  const { error } = await createSupabaseAdminClient()!
    .from('profiles').update({ defense_team: instanceIds }).eq('id', auth.profile.id);
  return error
    ? NextResponse.json({ error: error.message }, { status: 400 })
    : NextResponse.json({ ok: true });
}
