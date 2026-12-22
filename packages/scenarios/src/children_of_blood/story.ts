/**
 * The story record keys of Children of Blood's campaign log, shared by the scenario that writes a
 * record (its resolutions) and the ones whose setup reads it. A flag is named after the sentence
 * the campaign guide records, so `true` means the sentence is in the log. River of Blood writes
 * exactly one of the three Julia Stern flags; New Horizons and Blood Money read them.
 */
export const BLOOD_STORY = {
  /** "The investigators spared Julia Stern." (River of Blood's R1). */
  sparedJuliaStern: 'sparedJuliaStern',
  /** "The investigators killed Julia Stern." (River of Blood's R2). */
  killedJuliaStern: 'killedJuliaStern',
  /** "The investigators failed to stop Julia Stern." (River of Blood without a resolution, R3). */
  failedToStopJuliaStern: 'failedToStopJuliaStern',
} as const;
