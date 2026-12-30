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
} as const;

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
} as const;

/** One of the memories a flashback records (`INNSMOUTH_MEMORIES`). */
export type InnsmouthMemory = (typeof INNSMOUTH_MEMORIES)[keyof typeof INNSMOUTH_MEMORIES];
