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
