export const MIN_LEVEL = 1;
export const MAX_LEVEL = 1500;
export const PACK_LEVEL_INTERVAL = 3;
export const CARDS_PER_PACK = 1; // Temporário para teste (padrão: 3)

/**
 * Total cumulative XP required to reach `level` (1..1500).
 * Fast early levels, progressively steeper curve toward 1500.
 */
export function totalXpForLevel(level: number): number {
  const clamped = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.floor(level)));
  if (clamped <= 1) return 0;
  const n = clamped - 1;
  return Math.floor(75 * Math.pow(n, 1.35) + 45 * n);
}

export interface LevelProgress {
  level: number;
  xp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPct: number;
  nextPackLevel: number | null;
}

export function computeLevelProgress(totalXp: number): LevelProgress {
  const xp = Math.max(0, Math.floor(totalXp));

  let low = MIN_LEVEL;
  let high = MAX_LEVEL;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (totalXpForLevel(mid) <= xp) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  const level = low;
  const currentLevelFloorXp = totalXpForLevel(level);
  const nextLevelXp =
    level >= MAX_LEVEL ? currentLevelFloorXp : totalXpForLevel(level + 1);
  const xpIntoLevel = xp - currentLevelFloorXp;
  const xpNeededForNext = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const progressPct =
    level >= MAX_LEVEL
      ? 100
      : Math.min(100, Math.max(0, Math.round((xpIntoLevel / xpNeededForNext) * 100)));

  const nextMilestone =
    Math.floor(level / PACK_LEVEL_INTERVAL) * PACK_LEVEL_INTERVAL +
    PACK_LEVEL_INTERVAL;
  const nextPackLevel = nextMilestone <= MAX_LEVEL ? nextMilestone : null;

  return {
    level,
    xp,
    currentLevelFloorXp,
    nextLevelXp,
    xpIntoLevel,
    xpNeededForNext,
    progressPct,
    nextPackLevel,
  };
}

/**
 * Number of level-milestone packs earned between `previousRewardedLevel` and `currentLevel`.
 */
export function countNewMilestonePacks(
  previousRewardedLevel: number,
  currentLevel: number
): number {
  const prevMilestones = Math.floor(
    Math.max(1, previousRewardedLevel) / PACK_LEVEL_INTERVAL
  );
  const currMilestones = Math.floor(
    Math.max(1, Math.min(MAX_LEVEL, currentLevel)) / PACK_LEVEL_INTERVAL
  );
  return Math.max(0, currMilestones - prevMilestones);
}
