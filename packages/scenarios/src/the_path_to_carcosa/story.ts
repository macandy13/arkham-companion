/**
 * The story record keys of The Path to Carcosa's campaign log, shared by the scenario that writes a
 * record and the ones that read it. Doubt, Conviction and Chasing the Stranger are counts
 * (`addToCount`); VIPs Interviewed and VIPs Slain are name lists.
 */
export const CARCOSA_STORY = {
  /** "The Stranger is on to you." (Curtain Call, every ending.) */
  theStrangerIsOnToYou: 'theStrangerIsOnToYou',
  /** "You tried to warn the police." (Curtain Call, R1.) */
  youTriedToWarnThePolice: 'youTriedToWarnThePolice',
  /** "The police are suspicious of you." (Curtain Call, R1, if anyone stole from the box office.) */
  thePoliceAreSuspiciousOfYou: 'thePoliceAreSuspiciousOfYou',
  /** "You chose not to go to the police." (Curtain Call, R2.) */
  youChoseNotToGoToThePolice: 'youChoseNotToGoToThePolice',
  /**
   * "Chasing the Stranger": a tally of the times The Man in the Pallid Mask was defeated, kept for
   * the rest of the campaign.
   */
  chasingTheStranger: 'chasingTheStranger',
  /** "Doubt": marks the resolutions add, read against Conviction by later scenarios. */
  doubt: 'doubt',
  /** "Conviction": marks the resolutions add, read against Doubt by later scenarios. */
  conviction: 'conviction',
} as const;
