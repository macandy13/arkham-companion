/**
 * The story record keys of The Forgotten Age's campaign log, shared by the scenario that writes a
 * record (its resolutions) and the ones whose setup reads it. A flag is named after the sentence
 * the campaign guide records, so `true` means the sentence is in the log.
 */
export const FORGOTTEN_AGE_STORY = {
  /** "Yig's Fury": a tally each scenario's vengeance points add to (`addVengeance`). */
  yigsFury: 'yigsFury',
  /** "The investigators were forced to wait for additional supplies." (The Untamed Wilds, no resolution). */
  waitedForAdditionalSupplies: 'waitedForAdditionalSupplies',
  /** "Ichtaca observed your progress with keen interest." (The Untamed Wilds, ended at act 1 or 2). */
  ichtacaObservedYourProgress: 'ichtacaObservedYourProgress',
  /** "The investigators have earned Ichtaca's trust." (The Untamed Wilds, Ichtaca led the way). */
  earnedIchtacasTrust: 'earnedIchtacasTrust',
  /** "Ichtaca is wary of the investigators." (The Untamed Wilds, the investigators fought her). */
  ichtacaIsWary: 'ichtacaIsWary',
  /**
   * "Alejandro followed the investigators into the ruins." (`true`) or "Alejandro chose to remain
   * at camp." (`false`), The Untamed Wilds.
   */
  alejandroFollowedIntoTheRuins: 'alejandroFollowedIntoTheRuins',
  /** "The investigators cleared a path to the Eztli ruins." (The Untamed Wilds, R1 and R2). */
  clearedAPathToTheRuins: 'clearedAPathToTheRuins',
  /** "The investigators recovered the Relic of Ages." (The Doom of Eztli, R1 and R5). */
  investigatorsRecoveredTheRelic: 'investigatorsRecoveredTheRelic',
  /** "Alejandro recovered the Relic of Ages." (The Doom of Eztli, R2). */
  alejandroRecoveredTheRelic: 'alejandroRecoveredTheRelic',
} as const;
