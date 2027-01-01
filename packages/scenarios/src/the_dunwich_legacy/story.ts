import type { AbilityCondition, SetupCondition } from '@arkham/engine';

/**
 * The story record keys of The Dunwich Legacy's campaign log, shared by the scenario that writes a
 * record (its resolutions) and the ones whose setup reads it. A flag is named after the sentence
 * the campaign guide records, so `true` means the sentence is in the log.
 */
export const DUNWICH_STORY = {
  /** "Professor Warren Rice was kidnapped." (Extracurricular Activity, every ending but R1). */
  warrenRiceKidnapped: 'warrenRiceKidnapped',
  /** "The investigators rescued Professor Warren Rice." (Extracurricular Activity, R1). */
  rescuedWarrenRice: 'rescuedWarrenRice',
  /** "The students were rescued." (Extracurricular Activity, R2). */
  studentsWereRescued: 'studentsWereRescued',
  /** "The Experiment was defeated." (Extracurricular Activity, R3). */
  experimentWasDefeated: 'experimentWasDefeated',
  /**
   * "The investigators failed to save the students." (Extracurricular Activity, no resolution, R1
   * and R4), which adds a tablet token for the rest of the campaign.
   */
  failedToSaveTheStudents: 'failedToSaveTheStudents',
  /**
   * "The investigators were unconscious for several hours." (Extracurricular Activity and The
   * House Always Wins, R4), which Interlude I, Armitage's Fate, reads.
   */
  unconsciousForSeveralHours: 'unconsciousForSeveralHours',
  /**
   * "The O'Bannion gang has a bone to pick with the investigators." (The House Always Wins, R1, R2
   * and R4).
   */
  oBannionGangHasABoneToPick: 'oBannionGangHasABoneToPick',
  /** "Dr. Henry Armitage was kidnapped." (Interlude I, Armitage's Fate, after an R4). */
  henryArmitageKidnapped: 'henryArmitageKidnapped',
  /** "The investigators rescued Dr. Henry Armitage." (Interlude I, Armitage's Fate, otherwise). */
  rescuedHenryArmitage: 'rescuedHenryArmitage',
  /** "Dr. Francis Morgan was kidnapped." (The House Always Wins, every ending but R2). */
  francisMorganKidnapped: 'francisMorganKidnapped',
  /** "The investigators rescued Dr. Francis Morgan." (The House Always Wins, R2). */
  rescuedFrancisMorgan: 'rescuedFrancisMorgan',
  /** "Naomi has the investigators' back." (The House Always Wins, R3). */
  naomiHasTheInvestigatorsBack: 'naomiHasTheInvestigatorsBack',
  /** "The investigators failed to recover the Necronomicon." (The Miskatonic Museum, no resolution). */
  failedToRecoverTheNecronomicon: 'failedToRecoverTheNecronomicon',
  /** "The investigators destroyed the Necronomicon." (The Miskatonic Museum, R1). */
  destroyedTheNecronomicon: 'destroyedTheNecronomicon',
  /** "The investigators took custody of the Necronomicon." (The Miskatonic Museum, R2). */
  tookCustodyOfTheNecronomicon: 'tookCustodyOfTheNecronomicon',
  /**
   * "The Necronomicon was stolen." (The Essex County Express, when a defeated investigator had
   * it in their deck).
   */
  necronomiconWasStolen: 'necronomiconWasStolen',
  /** "The investigators were delayed on their way to Dunwich." (The Essex County Express, R2). */
  investigatorsWereDelayed: 'investigatorsWereDelayed',
  /** "The ritual was completed." (Blood on the Altar, no resolution), which skips The Survivors. */
  ritualWasCompleted: 'ritualWasCompleted',
  /** "The investigators put Silas Bishop out of his misery." (Blood on the Altar, R1). */
  putSilasBishopOutOfHisMisery: 'putSilasBishopOutOfHisMisery',
  /** "The investigators restored Silas Bishop." (Blood on the Altar, R2). */
  restoredSilasBishop: 'restoredSilasBishop',
  /** "The investigators banished Silas Bishop." (Blood on the Altar, R3). */
  banishedSilasBishop: 'banishedSilasBishop',
  /**
   * "Dr. Henry Armitage survived The Dunwich Legacy." (Blood on the Altar's no resolution when he
   * isn't sacrificed; The Survivors for the others).
   */
  henryArmitageSurvived: 'henryArmitageSurvived',
  /** "Professor Warren Rice survived The Dunwich Legacy." (The Survivors). */
  warrenRiceSurvived: 'warrenRiceSurvived',
  /** "Dr. Francis Morgan survived The Dunwich Legacy." (The Survivors). */
  francisMorganSurvived: 'francisMorganSurvived',
  /** "Zebulon Whateley survived The Dunwich Legacy." (The Survivors). */
  zebulonWhateleySurvived: 'zebulonWhateleySurvived',
  /** "Earl Sawyer survived The Dunwich Legacy." (The Survivors). */
  earlSawyerSurvived: 'earlSawyerSurvived',
  /**
   * The list "Sacrificed to Yog-Sothoth" (Blood on the Altar, every ending): the unique cards
   * beneath the agenda deck. They leave every deck for the rest of the campaign.
   */
  sacrificedToYogSothoth: 'sacrificedToYogSothoth',
  /** "You calmed the townsfolk." (Undimensioned and Unseen's intro choice). */
  calmedTheTownsfolk: 'calmedTheTownsfolk',
  /** "You warned the townsfolk." (Undimensioned and Unseen's intro choice). */
  warnedTheTownsfolk: 'warnedTheTownsfolk',
  /**
   * "X brood escaped into the wild." (Undimensioned and Unseen, R1): a count, the Brood of
   * Yog-Sothoth still in play or set aside.
   */
  broodEscapedIntoTheWild: 'broodEscapedIntoTheWild',
  /** "No brood escaped into the wild." (Undimensioned and Unseen, R2). */
  noBroodEscapedIntoTheWild: 'noBroodEscapedIntoTheWild',
  /** "The investigators entered the gate." (Where Doom Awaits, R1). */
  investigatorsEnteredTheGate: 'investigatorsEnteredTheGate',
  /**
   * "Yog-Sothoth tore apart the barrier between worlds and became one with all reality." (Where
   * Doom Awaits, R2 and no resolution; Lost in Time and Space, R4), which loses the campaign.
   */
  yogSothothBecameOneWithAllReality: 'yogSothothBecameOneWithAllReality',
  /** "The investigators closed the tear in reality." (Lost in Time and Space, R1). */
  investigatorsClosedTheTear: 'investigatorsClosedTheTear',
  /** "Yog-Sothoth has fled to another dimension." (Lost in Time and Space, R3). */
  yogSothothFled: 'yogSothothFled',
} as const;

/** "At least `count` names are recorded under 'Sacrificed to Yog-Sothoth'", for an ability or a setup step. */
export function sacrificedAtLeast(count: number): AbilityCondition & SetupCondition {
  return {
    kind: 'story',
    story: { kind: 'atLeastNames', key: DUNWICH_STORY.sacrificedToYogSothoth, count },
  };
}

/** A flag of The Dunwich Legacy's story. */
export type DunwichStoryKey = (typeof DUNWICH_STORY)[keyof typeof DUNWICH_STORY];
