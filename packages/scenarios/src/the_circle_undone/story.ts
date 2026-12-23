/**
 * The story record keys of The Circle Undone's campaign log, shared by the steps that write a
 * record (the interlude before The Witching Hour, its resolutions) and the setups that will read
 * it. A flag is named after the sentence the campaign guide records, so `true` means the sentence
 * is in the log.
 */
export const CIRCLE_STORY = {
  /** "You have accepted your fate." (the lead investigator's choice before The Witching Hour). */
  acceptedYourFate: 'acceptedYourFate',
  /** "You have rejected your fate." (the other answer to the same choice). */
  rejectedYourFate: 'rejectedYourFate',
  /** "The witches' spell was broken." (`true`, The Witching Hour's R1 and R2) or "… was cast." (`false`, R3 and R4). */
  witchesSpellWasBroken: 'witchesSpellWasBroken',
  /** "The investigators escaped the spectral realm." (At Death's Doorstep's R1). */
  escapedTheSpectralRealm: 'escapedTheSpectralRealm',
  /** "The investigators learned nothing of the Lodge's schemes." (At Death's Doorstep's R2). */
  learnedNothingOfTheLodgesSchemes: 'learnedNothingOfTheLodgesSchemes',
  /** "The investigators are never seen or heard from again." (At Death's Doorstep's R3). */
  neverSeenOrHeardFromAgain: 'neverSeenOrHeardFromAgain',
  /** The "Mementos Discovered" list, the names of the mementos found so far. */
  mementosDiscovered: 'mementosDiscovered',
} as const;
