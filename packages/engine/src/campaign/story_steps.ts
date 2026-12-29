import type { StoryValue } from './campaign_log';
import type { ResolutionStep } from './resolution';

/**
 * Factories for the steps a scenario writes in its setup, resolutions and interludes, as the card
 * vocabulary (`abilities/dsl.ts`) is for abilities: scenarios write `record(key)` instead of the
 * object literal, so each step has one spelling across campaigns. They return plain step data, so
 * one factory serves every step language that shares the shape (`SetupStep`, `ResolutionStep`,
 * `InterludeStep`).
 */

/** A yes flag in the campaign log ("record that the investigators burned the house"). */
export const yes: StoryValue = { kind: 'flag', value: true };

/** A no flag: a record a resolution writes as false where another one writes it as true. */
export const no: StoryValue = { kind: 'flag', value: false };

/**
 * "Record in your Campaign Log that …": writes `value`, a yes flag unless given, as the story
 * record `key`. The same step in setup, a resolution or an interlude.
 */
export function record(key: string, value: StoryValue = yes) {
  return { kind: 'record', key, value } as const;
}

/**
 * "If the investigators … (the campaign log says so)": the flag record `key` is yes. A condition
 * of setup's `when`, a resolution's and an interlude's (`LogCondition` `story`).
 */
export function logSays(key: string) {
  return { kind: 'story', story: { kind: 'flag', key, value: true } } as const;
}

/**
 * "Each investigator earns experience equal to the Victory X value of each card in the victory
 * display", plus `bonus` ("… + 1 bonus experience").
 */
export function victoryXp(bonus = 0): ResolutionStep {
  return { kind: 'awardXp', to: 'each', amount: bonus, victoryDisplay: true };
}

/**
 * A step the players do by hand, as the app doesn't track their cards (upgrading decks, earning a
 * story asset): `textKey` is the translation key of what to do.
 */
export function byHand(textKey: string) {
  return { kind: 'byHand', textKey } as const;
}
