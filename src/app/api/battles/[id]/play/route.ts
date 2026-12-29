import { NextResponse } from 'next/server';
import { getCurrentAuthContext } from '@/lib/server/auth';
import {
  awardPlayerXp,
  BATTLE_XP_REWARDS,
  chooseBotCardIndex,
  toBattleSnapshot,
  type BattleAttribute,
  type BattleCardSnapshot,
  type BattleRoundResult,
  type BotDifficulty,
} from '@/lib/server/battles';
import { repoGetInventory, repoListCards } from '@/lib/server/repository';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const auth = await getCurrentAuthContext();
    if (!isServiceRoleConfigured() || !auth.profile) {
      return NextResponse.json(
        { error: 'Autenticação necessária.' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const admin = createSupabaseAdminClient()!;
    const userId = auth.profile.id;

    const { data: battle, error: fetchErr } = await admin
      .from('battles')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !battle) {
      return NextResponse.json(
        { error: 'Batalha não encontrada.' },
        { status: 404 }
      );
    }

    // 1. Accept PvP challenge with 3 selected cards
    if (body.action === 'accept_pvp') {
      if (battle.status !== 'pending_accept' || battle.opponent_id !== userId) {
        return NextResponse.json(
          { error: 'Você não pode aceitar este desafio.' },
          { status: 403 }
        );
      }

      const instanceIds: string[] = Array.isArray(body.instanceIds)
        ? body.instanceIds.filter((x: unknown) => typeof x === 'string')
        : [];
      if (instanceIds.length < 1 || instanceIds.length > 3) {
        return NextResponse.json(
          { error: 'Selecione entre 1 e 3 cartas para aceitar o duelo.' },
          { status: 400 }
        );
      }

      const [catalog, inv] = await Promise.all([
        repoListCards(false),
        repoGetInventory(userId),
      ]);
      const cardMap = new Map(catalog.cards.map((c) => [c.id, c]));
      const instMap = new Map(inv.instances.map((i) => [i.instanceId, i]));

      const oppDeck = instanceIds.map((instId) => {
        const inst = instMap.get(instId);
        const card = inst ? cardMap.get(inst.cardId) : undefined;
        if (!card) throw new Error('Carta inválida selecionada.');
        return toBattleSnapshot(card);
      });
      while (oppDeck.length < 3) oppDeck.push(oppDeck[0]);

      const { data: updated, error: updErr } = await admin
        .from('battles')
        .update({ opponent_cards: oppDeck, status: 'active' })
        .eq('id', id)
        .select('*')
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }
      return NextResponse.json({ battle: updated });
    }

    if (battle.status !== 'active') {
      return NextResponse.json(
        { error: 'Esta batalha já foi finalizada.' },
        { status: 400 }
      );
    }

    const isChallenger = battle.challenger_id === userId;
    const isOpponent = battle.opponent_id === userId;
    if (!isChallenger && !isOpponent) {
      return NextResponse.json(
        { error: 'Você não participa desta batalha.' },
        { status: 403 }
      );
    }

    const cardIndex = Number(body.cardIndex);
    const attribute = body.attribute as BattleAttribute;
    if (![0, 1, 2].includes(cardIndex)) {
      return NextResponse.json(
        { error: 'Índice de carta inválido.' },
        { status: 400 }
      );
    }
    if (!['strength', 'speed', 'defense'].includes(attribute)) {
      return NextResponse.json(
        { error: 'Atributo de combate inválido.' },
        { status: 400 }
      );
    }

    const challengerCards = battle.challenger_cards as BattleCardSnapshot[];
    const opponentCards = battle.opponent_cards as BattleCardSnapshot[];
    const rounds = (battle.rounds ?? []) as BattleRoundResult[];

    // BOT MODE: resolve round immediately
    if (battle.mode === 'bot') {
      const usedBotIndices = new Set<number>(
        rounds.map((_, idx) => idx % 3)
      );
      const botDiff = (battle.bot_difficulty ?? 'medium') as BotDifficulty;
      const botCardIdx = chooseBotCardIndex(
        opponentCards,
        usedBotIndices,
        attribute,
        botDiff
      );

      const cCard = challengerCards[cardIndex];
      const oCard = opponentCards[botCardIdx];
      const cVal = cCard[attribute];
      const oVal = oCard[attribute];

      const roundWinner: BattleRoundResult['winnerSide'] =
        cVal > oVal ? 'challenger' : oVal > cVal ? 'opponent' : 'draw';

      const newRounds: BattleRoundResult[] = [
        ...rounds,
        {
          round: battle.current_round,
          attribute,
          challengerCard: cCard,
          opponentCard: oCard,
          challengerValue: cVal,
          opponentValue: oVal,
          winnerSide: roundWinner,
        },
      ];

      const cScore =
        battle.challenger_score + (roundWinner === 'challenger' ? 1 : 0);
      const oScore =
        battle.opponent_score + (roundWinner === 'opponent' ? 1 : 0);

      const finished =
        cScore >= 2 || oScore >= 2 || newRounds.length >= 3;
      const winnerSide = finished
        ? cScore > oScore
          ? 'challenger'
          : oScore > cScore
          ? 'opponent'
          : null
        : null;

      let xpAwarded = 0;
      let xpResult = null;
      if (finished) {
        const table = BATTLE_XP_REWARDS.bot[botDiff];
        xpAwarded = winnerSide === 'challenger' ? table.win : table.loss;
        xpResult = await awardPlayerXp(battle.challenger_id, xpAwarded);
      }

      const { data: updated } = await admin
        .from('battles')
        .update({
          rounds: newRounds,
          current_round: Math.min(3, newRounds.length + 1),
          challenger_score: cScore,
          opponent_score: oScore,
          status: finished ? 'finished' : 'active',
          winner_side: winnerSide,
          xp_awarded_challenger: xpAwarded,
          finished_at: finished ? new Date().toISOString() : null,
        })
        .eq('id', id)
        .select('*')
        .single();

      return NextResponse.json({ battle: updated, xpResult });
    }

    // PVP MODE: async turn-based
    const pick = { cardIndex, attribute };
    const nextChallengerPick = isChallenger
      ? pick
      : battle.pending_challenger_pick;
    const nextOpponentPick = isOpponent ? pick : battle.pending_opponent_pick;

    if (!nextChallengerPick || !nextOpponentPick) {
      const { data: updated } = await admin
        .from('battles')
        .update({
          pending_challenger_pick: nextChallengerPick,
          pending_opponent_pick: nextOpponentPick,
        })
        .eq('id', id)
        .select('*')
        .single();

      return NextResponse.json({ battle: updated });
    }

    // Both players picked: resolve round
    const resolvedAttr = nextChallengerPick.attribute as BattleAttribute;
    const cCard = challengerCards[nextChallengerPick.cardIndex];
    const oCard = opponentCards[nextOpponentPick.cardIndex];
    const cVal = cCard[resolvedAttr];
    const oVal = oCard[resolvedAttr];

    const roundWinner: BattleRoundResult['winnerSide'] =
      cVal > oVal ? 'challenger' : oVal > cVal ? 'opponent' : 'draw';

    const newRounds: BattleRoundResult[] = [
      ...rounds,
      {
        round: battle.current_round,
        attribute: resolvedAttr,
        challengerCard: cCard,
        opponentCard: oCard,
        challengerValue: cVal,
        opponentValue: oVal,
        winnerSide: roundWinner,
      },
    ];

    const cScore =
      battle.challenger_score + (roundWinner === 'challenger' ? 1 : 0);
    const oScore =
      battle.opponent_score + (roundWinner === 'opponent' ? 1 : 0);

    const finished = cScore >= 2 || oScore >= 2 || newRounds.length >= 3;
    const winnerSide = finished
      ? cScore >= oScore
        ? 'challenger'
        : 'opponent'
      : null;

    let xpC = 0;
    let xpO = 0;
    if (finished && battle.opponent_id) {
      xpC =
        winnerSide === 'challenger'
          ? BATTLE_XP_REWARDS.pvp.win
          : BATTLE_XP_REWARDS.pvp.loss;
      xpO =
        winnerSide === 'opponent'
          ? BATTLE_XP_REWARDS.pvp.win
          : BATTLE_XP_REWARDS.pvp.loss;

      await Promise.all([
        awardPlayerXp(battle.challenger_id, xpC),
        awardPlayerXp(battle.opponent_id, xpO),
      ]);
    }

    const { data: updated } = await admin
      .from('battles')
      .update({
        rounds: newRounds,
        current_round: Math.min(3, newRounds.length + 1),
        challenger_score: cScore,
        opponent_score: oScore,
        pending_challenger_pick: null,
        pending_opponent_pick: null,
        status: finished ? 'finished' : 'active',
        winner_side: winnerSide,
        xp_awarded_challenger: xpC,
        xp_awarded_opponent: xpO,
        finished_at: finished ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .select('*')
      .single();

    return NextResponse.json({ battle: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao registrar jogada.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
