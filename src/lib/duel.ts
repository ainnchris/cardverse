import type { BattleCardSnapshot } from '@/lib/server/battles';

export type Side = 'me' | 'foe';
export type Unit = BattleCardSnapshot & { hp: number; max: number; rest: number; charge: number };
export type Action = { a: number; t: number; b?: number; special?: boolean };
export type Ev = { side: Side; from: number[]; to: number; dmg: number; hp: number; dodge: boolean; special: boolean };
export type Duel = { v: 2; turn: number; me: Unit[]; foe: Unit[]; events: Ev[]; winner: Side | null; rival?: string };

export const CHARGE = 3;
/** Vantagem do nível 5: especial em 2 turnos. */
export const chargeOf = (u: unknown) => ((u as { level?: number }).level === 5 ? 2 : CHARGE);
export const alive = (t: Unit[]) => t.some((u) => u.hp > 0);
export const ready = (u: Unit) => u.hp > 0 && u.rest === 0;
export const damage = (t: Unit[], x: Omit<Action, 't'>) =>
  x.b !== undefined ? t[x.a].strength + t[x.b].strength
    : Math.round(t[x.a].strength * (x.special ? 1.5 : 1));

export function newDuel(me: BattleCardSnapshot[], foe: BattleCardSnapshot[]): Duel {
  const unit = (c: BattleCardSnapshot): Unit => {
    const hp = Math.max(1, c.defense * 2);
    return { ...c, hp, max: hp, rest: 0, charge: 0 };
  };
  return { v: 2, turn: 1, me: me.map(unit), foe: foe.map(unit), events: [], winner: null };
}

function act(d: Duel, side: Side, x: Action, roll: () => number) {
  const own = d[side];
  const enemy = d[side === 'me' ? 'foe' : 'me'];
  const from = x.b === undefined ? [x.a] : [x.a, x.b];
  if (new Set(from).size !== from.length || !from.every((i) => own[i] && ready(own[i])))
    throw new Error('Essa carta não pode atacar agora.');
  if (x.special && (x.b !== undefined || own[x.a].charge < chargeOf(own[x.a])))
    throw new Error('Especial ainda não carregado.');
  const to = x.t;
  const target = enemy[to];
  if (!target || target.hp <= 0) throw new Error('Escolha um alvo de pé.');
  const fastest = Math.max(...from.map((i) => own[i].speed));
  const dodge = !x.special && target.speed > fastest && roll() < 0.25;
  const dmg = dodge ? 0 : damage(own, x);
  target.hp = Math.max(0, target.hp - dmg);
  own.forEach((u) => { u.rest = Math.max(0, u.rest - 1); u.charge += 1; });
  if (x.b !== undefined) from.forEach((i) => (own[i].rest = 1));
  if (x.special) own[x.a].charge = 0;
  d.events.push({ side, from, to, dmg, hp: target.hp, dodge, special: !!x.special });
  if (!alive(enemy)) d.winner = side;
}

const canAct = (t: Unit[]) => t.some(ready);
const pass = (t: Unit[]) => t.forEach((u) => { u.rest = 0; u.charge += 1; });

function aiChoice(t: Unit[], enemy: Unit[], smart: number, roll: () => number): Action {
  const targets = enemy.map((_, i) => i).filter((i) => enemy[i].hp > 0);
  const ids = t.map((_, i) => i).filter((i) => ready(t[i]));
  if (roll() >= smart)
    return { a: ids[Math.floor(roll() * ids.length)], t: targets[Math.floor(roll() * targets.length)] };
  targets.sort((i, j) => enemy[i].hp - enemy[j].hp);
  ids.sort((i, j) => t[j].strength - t[i].strength);
  return { a: ids[0], t: targets[0], special: t[ids[0]].charge >= chargeOf(t[ids[0]]) };
}

/** Jogada do atacante e resposta automática do rival. */
export function playTurn(d: Duel, x: Action, smart: number, roll: () => number = Math.random): Duel {
  d.events = [];
  act(d, 'me', x, roll);
  while (!d.winner) {
    if (canAct(d.foe)) act(d, 'foe', aiChoice(d.foe, d.me, smart, roll), roll);
    else pass(d.foe);
    if (d.winner || canAct(d.me)) break;
    pass(d.me);
  }
  d.turn += 1;
  return d;
}
