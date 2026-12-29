import {
  perInvestigator,
  scenarioId,
  type CardCode,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { DEATHS_DOORSTEP_CODES } from '../at_deaths_doorstep/cards';
import { atDeathsDoorstep } from '../at_deaths_doorstep/scenario';
import { returnToSetup } from '../return_to';
import {
  RETURN_TO_THE_CIRCLE_UNDONE_CODES,
  RETURN_TO_THE_CIRCLE_UNDONE_SETS,
  RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
} from '../return_to_the_circle_undone/encounter_sets';
import { withWineCellar } from '../return_to_the_circle_undone/meiger_manor';
import { RETURN_TO_DEATHS_DOORSTEP_CODES } from './cards';

const core = DEATHS_DOORSTEP_CODES;
const shared = RETURN_TO_THE_CIRCLE_UNDONE_CODES;
const codes = RETURN_TO_DEATHS_DOORSTEP_CODES;
const sets = RETURN_TO_THE_CIRCLE_UNDONE_SETS;

/**
 * The Realm of Death's cards the original sets aside for act 1's back, each with the Unstable
 * Realm's card that waits instead ("Set the Unstable Realm encounter set aside … instead of the
 * Realm of Death encounter set"): both sets hold two cards of two copies each.
 */
const UNSTABLE_REALM_FOR: ReadonlyMap<CardCode, CardCode> = new Map([
  [core.realmOfTorment, shared.unstableEnergies],
  [core.shapesInTheMist, shared.fromTheOtherSide],
]);

/** One of At Death's Doorstep's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      return [
        withWineCellar(step, {
          victorianHalls: core.victorianHalls,
          entryHall: core.entryHall,
          wineCellar: codes.wineCellar,
        }),
      ];
    case 'setAside':
      return [
        {
          ...step,
          codes: [
            ...step.codes.map((code) => UNSTABLE_REALM_FOR.get(code) ?? code),
            shared.spectralWineCellar,
          ],
        },
      ];
    case 'moveInvestigators':
      return [
        step,
        { kind: 'spawn', code: codes.senatorNathanielRhodes, at: core.entryHall },
        {
          kind: 'placeTokens',
          target: codes.senatorNathanielRhodes,
          token: 'clue',
          amount: perInvestigator(1),
        },
      ];
    default:
      return [step];
  }
}

/**
 * Return to At Death's Doorstep (Return to The Circle Undone, 2021): At Death's Doorstep with the
 * Return to box's exceptions, as its scenario card lists them. The Wine Cellar joins the manor
 * below it, with its Spectral version set aside for act 1's back to swap in; Senator Nathaniel
 * Rhodes waits in the Entry Hall with 1 clue per investigator; the Unstable Realm waits set aside
 * instead of the Realm of Death, so act 1's back shuffles it in instead; and the new sets replace
 * Inexorable Fate, Trapped Spirits and Chilling Cold, with Dmitri Konstantinov in the encounter
 * deck. The scenario card waits next to the agenda deck as the reminder of its Watcher rule.
 * Chaos bag, reference card, agendas, acts and resolutions are At Death's Doorstep's.
 */
export const returnToAtDeathsDoorstep: ScenarioDefinition = {
  ...atDeathsDoorstep,
  id: scenarioId('return-to-at-deaths-doorstep'),
  setup: [
    ...returnToSetup(atDeathsDoorstep.setup, {
      setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
      // The Return to set's only encounter card is Dmitri Konstantinov: the Senator, both Wine
      // Cellars and the scenario card are placed by other steps.
      addedSets: [sets.returnToAtDeathsDoorstep],
      change: returnToStep,
    }),
    { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
  ],
};
