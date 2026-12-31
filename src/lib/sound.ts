import type { CardRarity } from '@/types/card';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function playRouletteTick(stepIndex: number): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(340 + (stepIndex % 6) * 45, now);

  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.065);
}

export function playSuspenseWhoosh(): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(110, now);
  osc.frequency.exponentialRampToValueAtTime(680, now + 2.9);

  sub.type = 'sine';
  sub.frequency.setValueAtTime(55, now);
  sub.frequency.exponentialRampToValueAtTime(140, now + 2.9);

  gain.gain.setValueAtTime(0.01, now);
  gain.gain.linearRampToValueAtTime(0.08, now + 2.1);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

  osc.connect(gain);
  sub.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  sub.start(now);
  osc.stop(now + 3.05);
  sub.stop(now + 3.05);
}

export function playCardRevealSound(rarity: CardRarity): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Heavy Rank-Up impact thud
  const impact = ctx.createOscillator();
  const impactGain = ctx.createGain();
  impact.type = 'sine';
  impact.frequency.setValueAtTime(150, now);
  impact.frequency.exponentialRampToValueAtTime(38, now + 0.35);
  impactGain.gain.setValueAtTime(0.26, now);
  impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  impact.connect(impactGain);
  impactGain.connect(ctx.destination);
  impact.start(now);
  impact.stop(now + 0.42);

  const notesByRarity: Record<CardRarity, number[]> = {
    common: [440, 554.37],
    rare: [523.25, 659.25, 783.99],
    epic: [587.33, 739.99, 880, 1174.66],
    legendary: [523.25, 659.25, 783.99, 1046.5, 1318.51],
    mythic: [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98],
  };

  const notes = notesByRarity[rarity] ?? notesByRarity.common;
  const isHigh = rarity === 'legendary' || rarity === 'mythic';

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = isHigh ? 'triangle' : 'sine';
    const start = now + 0.05 + i * (isHigh ? 0.08 : 0.065);
    const duration = isHigh ? 0.7 : 0.4;

    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(isHigh ? 0.15 : 0.1, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  });
}

type DuelSound = 'select' | 'attack' | 'hit' | 'break' | 'dodge' | 'special' | 'turn' | 'win' | 'lose';
// cada nota: [freq inicial, freq final, atraso, duração, onda]
const DUEL: Record<DuelSound, [number, number, number, number, OscillatorType][]> = {
  select: [[520, 780, 0, 0.09, 'triangle']],
  attack: [[180, 900, 0, 0.22, 'sawtooth']],
  hit: [[160, 40, 0, 0.25, 'square'], [90, 30, 0, 0.35, 'sine']],
  break: [[900, 60, 0, 0.5, 'sawtooth'], [1400, 200, 0.05, 0.35, 'square']],
  dodge: [[700, 1500, 0, 0.18, 'sine']],
  special: [[120, 960, 0, 0.8, 'sawtooth'], [240, 1920, 0, 0.8, 'triangle']],
  turn: [[660, 660, 0, 0.1, 'sine'], [990, 990, 0.1, 0.16, 'sine']],
  win: [523, 659, 784, 1047].map((f, i) => [f, f, i * 0.13, 0.3, 'triangle']),
  lose: [392, 330, 262, 196].map((f, i) => [f, f * 0.96, i * 0.18, 0.35, 'sine']),
};

export function playDuelSound(name: DuelSound): void {
  const ctx = getCtx();
  if (!ctx) return;
  for (const [from, to, delay, length, type] of DUEL[name]) {
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.3, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }
}

/** Música de luta original, em loop. Devolve a função que para. */
export function startBattleMusic(): () => void {
  const ctx = getCtx();
  if (!ctx) return () => {};
  const out = ctx.createGain();
  out.gain.value = 0.07;
  out.connect(ctx.destination);
  const bass = [110, 110, 131, 110, 147, 131, 98, 104];
  const lead = [440, 0, 523, 659, 0, 587, 523, 0, 440, 392, 0, 440, 523, 0, 330, 0];
  let step = 0;
  const note = (f: number, type: OscillatorType, len: number, vol: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, ctx.currentTime);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + len);
    o.connect(g);
    g.connect(out);
    o.start();
    o.stop(ctx.currentTime + len);
  };
  const timer = setInterval(() => {
    note(bass[Math.floor(step / 2) % bass.length], 'sawtooth', 0.14, 0.7);
    if (lead[step % lead.length]) note(lead[step % lead.length], 'square', 0.18, 0.35);
    if (step % 4 === 0) note(70, 'sine', 0.2, 1.4);
    step += 1;
  }, 190);
  return () => {
    clearInterval(timer);
    out.disconnect();
  };
}
