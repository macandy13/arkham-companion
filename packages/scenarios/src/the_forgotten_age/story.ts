import type { AbilityCondition, SetupCondition } from '@arkham/engine';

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
  /**
   * "The Harbinger is still alive." (`true`, The Doom of Eztli while it is in play or set aside),
   * crossed out (`false`) once a later scenario ends with it in the victory display
   * (`harbingersFate`).
   */
  harbingerIsStillAlive: 'harbingerIsStillAlive',
  /**
   * The damage in parentheses beside "The Harbinger is still alive": a count each scenario it
   * survives replaces with the damage on it now (`harbingersFate`).
   */
  harbingerDamage: 'harbingerDamage',
  /** "The investigators recovered the Relic of Ages." (The Doom of Eztli, R1 and R5). */
  investigatorsRecoveredTheRelic: 'investigatorsRecoveredTheRelic',
  /** "Alejandro recovered the Relic of Ages." (The Doom of Eztli, R2). */
  alejandroRecoveredTheRelic: 'alejandroRecoveredTheRelic',
  /** "The investigators gave custody of the relic to Alejandro." (Expedition's End). */
  gaveRelicToAlejandro: 'gaveRelicToAlejandro',
  /** "The investigators gave custody of the relic to Harlan Earnstone." (Expedition's End). */
  gaveRelicToHarlan: 'gaveRelicToHarlan',
  /** "The investigators have earned Alejandro's trust." (Expedition's End, the relic to the museum). */
  earnedAlejandrosTrust: 'earnedAlejandrosTrust',
  /** "Alejandro is continuing his research on his own." (Expedition's End, the relic hidden). */
  alejandroOnHisOwn: 'alejandroOnHisOwn',
  /** "You listened to Ichtaca's tale." (Threads of Fate's introduction; remembered, not logged). */
  listenedToIchtaca: 'listenedToIchtaca',
  /** "Ichtaca left without you." (Threads of Fate's introduction; remembered, not logged). */
  ichtacaLeftWithoutYou: 'ichtacaLeftWithoutYou',
  /** "You are forging your own path." (Threads of Fate's introduction). */
  forgingOwnPath: 'forgingOwnPath',
  /** "The investigators found the missing relic." (Threads of Fate, act 3b completed). */
  foundTheMissingRelic: 'foundTheMissingRelic',
  /** "The relic is missing." (Threads of Fate, the "a/b" act deck still in play). */
  relicIsMissing: 'relicIsMissing',
  /** "The investigators rescued Alejandro." (Threads of Fate, act 3d completed). */
  rescuedAlejandro: 'rescuedAlejandro',
  /** "Alejandro is missing." (Threads of Fate, the "c/d" act deck still in play). */
  alejandroIsMissing: 'alejandroIsMissing',
  /** "The investigators forged a bond with Ichtaca." (Threads of Fate, act 3f completed). */
  forgedABondWithIchtaca: 'forgedABondWithIchtaca',
  /** "Ichtaca is in the dark." (Threads of Fate, the "e/f" act deck still in play). */
  ichtacaIsInTheDark: 'ichtacaIsInTheDark',
  /**
   * "The investigators recruited the help of another expedition." (Return to Threads of Fate, act
   * 3h completed).
   */
  recruitedHelpOfAnotherExpedition: 'recruitedHelpOfAnotherExpedition',
  /**
   * The Boundary Beyond's "Out of Gas" (no gasoline crossed off in the drive south before it):
   * no mulligan when drawing opening hands in that scenario.
   */
  outOfGas: 'outOfGas',
  /** "X paths are known to you." (The Boundary Beyond, R1 and R2): a count. */
  pathsKnown: 'pathsKnown',
  /** "Ichtaca has confidence in you." (The Boundary Beyond, at least 3 paths known). */
  ichtacaHasConfidence: 'ichtacaHasConfidence',
  /**
   * The Jungle Beckons' "Out of Gas" (no gasoline crossed off on the way back to the rainforest):
   * no mulligan when drawing opening hands in Heart of the Elders.
   */
  outOfGasInTheJungle: 'outOfGasInTheJungle',
  /** "The investigators mapped out the way forward." (The Jungle Beckons, a map in the supplies). */
  mappedOutTheWayForward: 'mappedOutTheWayForward',
  /** "Ichtaca's faith is restored." (The Jungle Beckons, Faith Restored). */
  ichtacasFaithRestored: 'ichtacasFaithRestored',
  /**
   * A game of Heart of the Elders, Part 1 that must be replayed reached act 2, so the replay
   * starts there ("If you have reached act 2 before"). Written by that game's resolution, the one
   * record a replay keeps besides the paths known.
   */
  reachedOpeningTheMaw: 'reachedOpeningTheMaw',
  /**
   * "The jungle watches", with the name of each card worth vengeance in the victory display
   * (Heart of the Elders, Part 1, Resolution 1): a list, one entry per copy.
   */
  theJungleWatches: 'theJungleWatches',
  /** "The investigators cooperated with the Yithians." (The City of Archives, the intro's choice). */
  cooperatedWithYithians: 'cooperatedWithYithians',
  /** "The investigators resisted captivity." (The City of Archives, the intro's choice). */
  resistedCaptivity: 'resistedCaptivity',
  /** "The investigators had their memories expunged." (The City of Archives, no resolution). */
  hadMemoriesExpunged: 'hadMemoriesExpunged',
  /**
   * How many of act 2b's six tasks the investigators performed when The City of Archives ended
   * with Resolution 1, 3 to 6: a count the players enter. The guide's Resolution 1 records the
   * process's outcome from it, which Those Held Captive reads instead (`THOSE_HELD_CAPTIVE`).
   */
  tasksCompleted: 'tasksCompleted',
  /** "The process was perfected." (Those Held Captive, read off 6 tasks completed: 4 bonus experience each). */
  processWasPerfected: 'processWasPerfected',
  /** "The process was successful." (Those Held Captive, 5 tasks completed: 2 bonus experience each). */
  processWasSuccessful: 'processWasSuccessful',
  /** "The process backfired." (Those Held Captive, 4 tasks completed: 1 bonus experience each). */
  processBackfired: 'processBackfired',
  /** "The process backfired spectacularly." (Those Held Captive, 3 tasks completed). */
  processBackfiredSpectacularly: 'processBackfiredSpectacularly',
  /** "Alejandro remembers everything." (Those Held Captive, A Mind Recovered). */
  alejandroRemembersEverything: 'alejandroRemembersEverything',
  /** "Alejandro is set against you." (Those Held Captive, Forever Lost). */
  alejandroIsSetAgainstYou: 'alejandroIsSetAgainstYou',
  /**
   * Nobody had chalk to open the stone gate in Those Held Captive (The Way Is Shut): no mulligan
   * when drawing opening hands in the next scenario, The Depths of Yoth.
   */
  theWayIsShut: 'theWayIsShut',
  /**
   * "Ichtaca is set against you." (The Depths of Yoth's introduction: forging their own path, or
   * her faith not restored).
   */
  ichtacaIsSetAgainstYou: 'ichtacaIsSetAgainstYou',
  /** "The investigators fell into the depths." (The Depths of Yoth, Resolution 1). */
  fellIntoTheDepths: 'fellIntoTheDepths',
  /** "The nexus is near." (The Depths of Yoth, Resolution 2). */
  theNexusIsNear: 'theNexusIsNear',
  /** "The braziers are lit." (The Darkness, Torchlight: an investigator had torches). */
  braziersAreLit: 'braziersAreLit',
  /** "The braziers remain unlit." (The Darkness, The Abyss: nobody had torches). */
  braziersRemainUnlit: 'braziersRemainUnlit',
  /** "The investigators mended the tear in time." (Shattered Aeons, Resolution 1). */
  mendedTheTearInTime: 'mendedTheTearInTime',
  /** "The investigators saved the civilization of the Serpents." (Shattered Aeons, Resolution 2). */
  savedTheSerpents: 'savedTheSerpents',
  /** "The investigators saved the civilization of the Yithians." (Shattered Aeons, Resolution 3). */
  savedTheYithians: 'savedTheYithians',
  /** "The fabric of time is unwoven." (Shattered Aeons, Resolution 4, and Turn Back Time's loss). */
  fabricOfTimeUnwoven: 'fabricOfTimeUnwoven',
  /** "The investigators turned back time." (Shattered Aeons, Resolution 5: the epilogue leads to Turn Back Time). */
  turnedBackTime: 'turnedBackTime',
  /** "The investigators sealed the Relic of Ages forever." (Turn Back Time, Resolution 1). */
  sealedTheRelicOfAgesForever: 'sealedTheRelicOfAgesForever',
} as const;

/** "If there are `count` or more tally marks under 'Yig's Fury'", for an ability, a setup step or a resolution. */
export function yigsFuryAtLeast(count: number): AbilityCondition & SetupCondition {
  return {
    kind: 'story',
    story: { kind: 'atLeastCount', key: FORGOTTEN_AGE_STORY.yigsFury, count },
  };
}
