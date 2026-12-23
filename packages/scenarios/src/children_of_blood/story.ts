import type { StoryCondition } from '@arkham/engine';

/**
 * The story record keys of Children of Blood's campaign log, shared by the scenario that writes a
 * record (its resolutions) and the ones whose setup reads it. A flag is named after the sentence
 * the campaign guide records, so `true` means the sentence is in the log. River of Blood writes
 * exactly one of the three Julia Stern flags, New Horizons what its search found; Blood Money reads
 * them and writes how the campaign ended.
 */
export const BLOOD_STORY = {
  /** "The investigators spared Julia Stern." (River of Blood's R1). */
  sparedJuliaStern: 'sparedJuliaStern',
  /** "The investigators killed Julia Stern." (River of Blood's R2). */
  killedJuliaStern: 'killedJuliaStern',
  /** "The investigators failed to stop Julia Stern." (River of Blood without a resolution, R3). */
  failedToStopJuliaStern: 'failedToStopJuliaStern',
  /** "The investigators did not complete their search." (New Horizons' R1). */
  didNotCompleteTheirSearch: 'didNotCompleteTheirSearch',
  /** "The investigators completed their search." (New Horizons' R2, R3). */
  completedTheirSearch: 'completedTheirSearch',
  /** "The investigators left Zburamoarte alive." (New Horizons' R1, R2). */
  leftZburamoarteAlive: 'leftZburamoarteAlive',
  /** "The investigators defeated Zburamoarte." (New Horizons' R3). */
  defeatedZburamoarte: 'defeatedZburamoarte',
  /** "The investigators were left to the cult's mercy." (New Horizons' R4). */
  leftToTheCultsMercy: 'leftToTheCultsMercy',
  /** "The investigators stopped the children of blood." (Blood Money's R1). */
  stoppedTheChildrenOfBlood: 'stoppedTheChildrenOfBlood',
  /** "The investigators failed to stop the children of blood." (Blood Money's R2, no resolution). */
  failedToStopTheChildrenOfBlood: 'failedToStopTheChildrenOfBlood',
} as const;

/** One of Children of Blood's story flags, a value of `BLOOD_STORY`. */
export type BloodStoryKey = (typeof BLOOD_STORY)[keyof typeof BLOOD_STORY];

/** "If the investigators …": the log holds the flag `key` as true. */
export function logSays(key: BloodStoryKey): StoryCondition {
  return { kind: 'flag', key, value: true };
}
