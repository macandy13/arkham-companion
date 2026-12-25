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
} as const;
