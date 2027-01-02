import type { LogCondition } from '@arkham/engine';
import type { DEVIL_REEF_MEMORIES } from '../devil_reef/cards';
import type { HideoutName, SuspectName } from '../the_vanishing_of_elina_harper/cards';

/**
 * The story record keys of The Innsmouth Conspiracy's campaign log, shared by the scenario that
 * writes a record and the ones that read it.
 */
export const INNSMOUTH_STORY = {
  /**
   * "Memories Recovered": the list of the flashbacks' memories (`addToStoryList`), which Puzzle
   * Pieces, The Lair of Dagon and the epilogue count and read by name (`INNSMOUTH_MEMORIES`).
   */
  memoriesRecovered: 'memoriesRecovered',
  /** "The mission failed." (The Vanishing of Elina Harper, R1 or no resolution.) */
  theMissionFailed: 'theMissionFailed',
  /** "The mission was successful." (The Vanishing of Elina Harper, R2–R7), which The Syzygy reads. */
  theMissionWasSuccessful: 'theMissionWasSuccessful',
  /** "The investigators made it safely to their vehicles." (In Too Deep, R1.) */
  madeItSafelyToTheirVehicles: 'madeItSafelyToTheirVehicles',
  /** "Innsmouth was consumed by the rising tide." (In Too Deep, agenda 4b.) */
  innsmouthWasConsumedByTheRisingTide: 'innsmouthWasConsumedByTheRisingTide',
  /** "The tide has grown stronger." (Devil Reef, agenda 2b), which A Light in the Fog reads. */
  theTideHasGrownStronger: 'theTideHasGrownStronger',
  /** "The Terror of Devil Reef is still alive." (Devil Reef, R1), which Horror in High Gear reads. */
  theTerrorOfDevilReefIsStillAlive: 'theTerrorOfDevilReefIsStillAlive',
  /** "The Terror of Devil Reef is dead." (Devil Reef, R1), which Hidden Truths reads. */
  theTerrorOfDevilReefIsDead: 'theTerrorOfDevilReefIsDead',
  /** "The investigators reached Falcon Point before sunrise." (Horror in High Gear, R1.) */
  reachedFalconPointBeforeSunrise: 'reachedFalconPointBeforeSunrise',
  /** "The investigators reached Falcon Point after sunrise." (Horror in High Gear, no resolution.) */
  reachedFalconPointAfterSunrise: 'reachedFalconPointAfterSunrise',
  /** "The idol was brought to the lighthouse." (Beneath the Waves, the purple key). */
  theIdolWasBroughtToTheLighthouse: 'theIdolWasBroughtToTheLighthouse',
  /** "The mantle was brought to the lighthouse." (Beneath the Waves, the white key). */
  theMantleWasBroughtToTheLighthouse: 'theMantleWasBroughtToTheLighthouse',
  /** "The headdress was brought to the lighthouse." (Beneath the Waves, the black key). */
  theHeaddressWasBroughtToTheLighthouse: 'theHeaddressWasBroughtToTheLighthouse',
  /** "The investigators possess a map of Y'ha-nthlei." (A Light in the Fog: the black key on the act.) */
  possessAMapOfYhanthlei: 'possessAMapOfYhanthlei',
  /** "The investigators possess the key to Y'ha-nthlei." (A Light in the Fog: the red key on the act.) */
  possessTheKeyToYhanthlei: 'possessTheKeyToYhanthlei',
  /** "Dagon has awakened." (The Lair of Dagon: agenda 3b, act 3b with Dagon awake, no resolution.) */
  dagonHasAwakened: 'dagonHasAwakened',
  /** "Dagon still slumbers." (The Lair of Dagon: act 3b with Dagon asleep.) */
  dagonStillSlumbers: 'dagonStillSlumbers',
  /** "The Order's ritual was disrupted." (The Lair of Dagon, act 3b.) */
  theOrdersRitualWasDisrupted: 'theOrdersRitualWasDisrupted',
  /** "The gatekeeper has been defeated." (The Lair of Dagon: a Suspect in the victory display.) */
  theGatekeeperHasBeenDefeated: 'theGatekeeperHasBeenDefeated',
  /** "The guardian of Y'ha-nthlei is dispatched." (Hidden Truths.) */
  theGuardianOfYhanthleiIsDispatched: 'theGuardianOfYhanthleiIsDispatched',
  /** "The gateway to Y'ha-nthlei recognizes you as its rightful keeper." (Hidden Truths.) */
  theGatewayRecognizesYouAsItsRightfulKeeper: 'theGatewayRecognizesYouAsItsRightfulKeeper',
  /** "The investigators escaped Y'ha-nthlei." (Into the Maelstrom, R1.) */
  escapedYhanthlei: 'escapedYhanthlei',
  /** "The plot of the Deep Ones was thwarted." (Into the Maelstrom, R2.) */
  thePlotOfTheDeepOnesWasThwarted: 'thePlotOfTheDeepOnesWasThwarted',
  /** "The flood has begun." (Into the Maelstrom, R3.) */
  theFloodHasBegun: 'theFloodHasBegun',
  /** "Agent Harper's mission is complete." (Into the Maelstrom, R4.) */
  agentHarpersMissionIsComplete: 'agentHarpersMissionIsComplete',
  /** "The riches of the deep are lost forever." (Into the Maelstrom, R5.) */
  theRichesOfTheDeepAreLostForever: 'theRichesOfTheDeepAreLostForever',
  /** "Agent Harper's mission is complete… but at what cost?" (Into the Maelstrom, R6.) */
  agentHarpersMissionIsCompleteAtWhatCost: 'agentHarpersMissionIsCompleteAtWhatCost',
  /** "The riches of the deep are destroyed… but at what cost?" (Into the Maelstrom, R7.) */
  theRichesOfTheDeepAreDestroyedAtWhatCost: 'theRichesOfTheDeepAreDestroyedAtWhatCost',
  /** "The Deep Ones have flooded the Earth." (Into the Maelstrom, R8 and no resolution.) */
  theDeepOnesHaveFloodedTheEarth: 'theDeepOnesHaveFloodedTheEarth',
} as const;

/**
 * "(Name of enemy) is out for blood": a Suspect of The Vanishing of Elina Harper defeated while it
 * wasn't the kidnapper, keyed by its name as the scenario's texts write it (`brianBurnham`).
 */
export const outForBlood = (suspect: SuspectName): string => `${suspect}IsOutForBlood`;

/**
 * "Possible Hideouts", with the Hideout The Vanishing of Elina Harper's accusation revealed
 * underlined: the location where In Too Deep's setup places the black key. Keyed by the Hideout's
 * name as the scenario's texts write it (`newChurchGreen`).
 */
export const underlinedHideout = (hideout: HideoutName): string => `${hideout}IsUnderlined`;

/** The memories each flashback records under "Memories Recovered", as the campaign guide writes them. */
export const INNSMOUTH_MEMORIES = {
  /** Flashback I (The Pit of Despair, act 1b). */
  aMeetingWithThomasDawson: 'a meeting with Thomas Dawson',
  /** Flashback II (Bone-Ridden Pit and the yellow key). */
  aBattleWithAHorrifyingDevil: 'a battle with a horrifying devil',
  /** Flashback III (Fish Graveyard and the red key). */
  aDecisionToStickTogether: 'a decision to stick together',
  /** Flashback IV (Idol Chamber and the purple key). */
  anEncounterWithASecretCult: 'an encounter with a secret cult',
  /** Flashback V (In Too Deep, Innsmouth Square with 2 or more keys). */
  aDealWithJoeSargent: 'a deal with Joe Sargent',
  /** Flashback VI (In Too Deep, The Little Bookshop with 5 or more keys). */
  aFollowedLead: 'a followed lead',
  /** Flashback VII (In Too Deep, Sawbone Alley with 7 keys). */
  anIntervention: 'an intervention',
  /** Flashback VIII (In Too Deep, Innsmouth Jail with the black key). */
  aJailbreak: 'a jailbreak',
  /** Flashback XII (A Light in the Fog, Falcon Point Cliffside with the white key). */
  aConversationWithMrMoore: 'a conversation with Mr. Moore',
  /** Flashback XIII (A Light in the Fog, Deep One Nursery with the purple key). */
  theLifecycleOfADeepOne: 'the lifecycle of a "Deep One"',
  /** Flashback XIV (Into the Maelstrom, Lair of Dagon with all 7 keys on locations). */
  aStingingBetrayal: 'a stinging betrayal',
} as const;

/** One of the memories a flashback records (`INNSMOUTH_MEMORIES`). */
export type InnsmouthMemory = (typeof INNSMOUTH_MEMORIES)[keyof typeof INNSMOUTH_MEMORIES];

/** One of Devil Reef's memories, kept with its flashbacks (`DEVIL_REEF_MEMORIES`). */
type DevilReefMemory = (typeof DEVIL_REEF_MEMORIES)[keyof typeof DEVIL_REEF_MEMORIES];

/**
 * What the epilogue's Flashback XV records under "Memories Recovered"; no flashback of a scenario
 * recovers it, so it stays out of `INNSMOUTH_MEMORIES` and the fourteen the epilogue counts.
 */
export const THE_HORRIBLE_TRUTH = 'the horrible truth';

/**
 * "If <memory> is listed under 'Memories Recovered'": a condition of setup, an interlude, a
 * resolution, and of a card's ability (`AbilityCondition` `story`).
 */
export function recovered(memory: InnsmouthMemory | DevilReefMemory) {
  return {
    kind: 'story',
    story: { kind: 'listsName', key: INNSMOUTH_STORY.memoriesRecovered, name: memory },
  } as const satisfies LogCondition;
}
