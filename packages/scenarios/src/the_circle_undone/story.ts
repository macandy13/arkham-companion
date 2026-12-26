/**
 * The story record keys of The Circle Undone's campaign log, shared by the steps that write a
 * record (the interludes, the resolutions) and the setups that will read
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
  /** "Erynn wants to meet you." (Return to The Witching Hour's R5, in the campaign notes). */
  erynnWantsToMeet: 'erynnWantsToMeet',
  /** "The investigators escaped the spectral realm." (At Death's Doorstep's R1). */
  escapedTheSpectralRealm: 'escapedTheSpectralRealm',
  /** "The investigators learned nothing of the Lodge's schemes." (At Death's Doorstep's R2). */
  learnedNothingOfTheLodgesSchemes: 'learnedNothingOfTheLodgesSchemes',
  /** "The investigators are never seen or heard from again." (At Death's Doorstep's R3). */
  neverSeenOrHeardFromAgain: 'neverSeenOrHeardFromAgain',
  /** "Josef disappeared into the mist." (Interlude II, Josef got away). */
  josefDisappearedIntoTheMist: 'josefDisappearedIntoTheMist',
  /** "The investigators rescued Josef." (Interlude II, Josef beneath the Entry Hall). */
  rescuedJosef: 'rescuedJosef',
  /** "Josef is alive and well." (Interlude II, the Lodge held the Entry Hall). */
  josefIsAlive: 'josefIsAlive',
  /** "The investigators are enemies of the Lodge." (Interlude II). */
  enemiesOfTheLodge: 'enemiesOfTheLodge',
  /** "The investigators are members of the Lodge." (Interlude II, agreeing to join). */
  membersOfTheLodge: 'membersOfTheLodge',
  /** "The investigators are deceiving the Lodge." (Interlude II, agreeing while lying). */
  deceivingTheLodge: 'deceivingTheLodge',
  /** "The investigators told the Lodge about the coven." (The Secret Name's intro). */
  toldTheLodgeAboutTheCoven: 'toldTheLodgeAboutTheCoven',
  /** "The investigators hid their knowledge of the coven." (The Secret Name's intro, lying). */
  hidTheirKnowledgeOfTheCoven: 'hidTheirKnowledgeOfTheCoven',
  /** "X heretics were unleashed unto Arkham." (a count, The Wages of Sin's resolutions). */
  hereticsUnleashed: 'hereticsUnleashed',
  /** "The investigators survived the watcher's embrace." (The Wages of Sin's R2). */
  survivedTheWatchersEmbrace: 'survivedTheWatchersEmbrace',
  /** "Erynn joined the investigators." (Return to The Wages of Sin's R3, in the campaign notes). */
  erynnJoinedTheInvestigators: 'erynnJoinedTheInvestigators',
  /** "The guardian of the trap emerged." (For the Greater Good, no resolution). */
  guardianOfTheTrapEmerged: 'guardianOfTheTrapEmerged',
  /** "The guardian of the trap emerged and was defeated." (For the Greater Good's R3). */
  guardianOfTheTrapEmergedAndWasDefeated: 'guardianOfTheTrapEmergedAndWasDefeated',
  /** "The investigators discovered how to open the puzzle box." (For the Greater Good's R1 and R2). */
  discoveredHowToOpenThePuzzleBox: 'discoveredHowToOpenThePuzzleBox',
  /** "The investigators were inducted into the Inner Circle." (Interlude III, The Inner Circle). */
  inductedIntoTheInnerCircle: 'inductedIntoTheInnerCircle',
  /** "The investigators kept their mementos hidden." (Interlude III, lying to Carl Sanford). */
  keptTheirMementosHidden: 'keptTheirMementosHidden',
  /** "The investigators sided with the Lodge." (Union and Disillusion's intro, helping the ritual). */
  sidedWithTheLodge: 'sidedWithTheLodge',
  /** "The investigators sided with the coven." (Union and Disillusion's intro, stopping the ritual). */
  sidedWithTheCoven: 'sidedWithTheCoven',
  /** "The true work of the Silver Twilight Lodge has begun." (Union and Disillusion's R2). */
  trueWorkOfTheLodgeHasBegun: 'trueWorkOfTheLodgeHasBegun',
  /** "Carl Sanford possesses the secrets of the universe." (Union and Disillusion's R3 and R6). */
  carlSanfordPossessesTheSecretsOfTheUniverse: 'carlSanfordPossessesTheSecretsOfTheUniverse',
  /** "Anette Mason is possessed by evil." (Union and Disillusion's R4 and R7). */
  anetteMasonIsPossessedByEvil: 'anetteMasonIsPossessedByEvil',
  /** "The coven of Keziah holds the world in its grasp." (Return to Union and Disillusion's R9). */
  covenOfKeziahHoldsTheWorldInItsGrasp: 'covenOfKeziahHoldsTheWorldInItsGrasp',
  /** "The investigators continued alone." (In the Clutches of Chaos's R1 and R2). */
  continuedAlone: 'continuedAlone',
  /** "The investigators asked Anette for assistance." (In the Clutches of Chaos's R1). */
  askedAnetteForAssistance: 'askedAnetteForAssistance',
  /** "The investigators arrested Anette." (In the Clutches of Chaos's R1). */
  arrestedAnette: 'arrestedAnette',
  /** "Anette taught you the spells of old." (In the Clutches of Chaos's R1). */
  anetteTaughtYouTheSpellsOfOld: 'anetteTaughtYouTheSpellsOfOld',
  /** "The investigators asked Sanford for assistance." (In the Clutches of Chaos's R2). */
  askedSanfordForAssistance: 'askedSanfordForAssistance',
  /** "The investigators arrested Sanford." (In the Clutches of Chaos's R2). */
  arrestedSanford: 'arrestedSanford',
  /** "The investigators assumed control of the Silver Twilight Lodge." (In the Clutches of Chaos's R2). */
  assumedControlOfTheSilverTwilightLodge: 'assumedControlOfTheSilverTwilightLodge',
  /** "Doom draws ever closer." (In the Clutches of Chaos's R3 and R4). */
  doomDrawsEverCloser: 'doomDrawsEverCloser',
  /** "Azathoth devoured the universe." (Before the Black Throne, R1: the investigators lose). */
  azathothDevouredTheUniverse: 'azathothDevouredTheUniverse',
  /** "Azathoth slumbers… for now." (Before the Black Throne, R2, R3 and R5). */
  azathothSlumbers: 'azathothSlumbers',
  /** "The lead investigator has joined the pipers of Azathoth." (Before the Black Throne, R2). */
  leadInvestigatorJoinedThePipers: 'leadInvestigatorJoinedThePipers',
  /** "The investigators signed the Black Book of Azathoth." (Before the Black Throne, R5). */
  signedTheBlackBook: 'signedTheBlackBook',
  /** "The path winds before you." with its tally marks (a count, Interlude IV: Twist of Fate). */
  pathWindsBeforeYou: 'pathWindsBeforeYou',
  /** The "Mementos Discovered" list, the names of the mementos found so far. */
  mementosDiscovered: 'mementosDiscovered',
} as const;

/**
 * "If `key` is recorded in your Campaign Log": the log condition that the flag record `key` is
 * set, as the interludes ask it.
 */
export function recorded(key: string) {
  return { kind: 'story' as const, story: { kind: 'flag' as const, key, value: true } };
}
