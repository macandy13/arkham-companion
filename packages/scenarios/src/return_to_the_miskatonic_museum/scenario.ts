import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS } from '../return_to_the_dunwich_legacy/encounter_sets';
import { EXHIBIT_DECK, MISKATONIC_MUSEUM_CODES } from '../the_miskatonic_museum/cards';
import { theMiskatonicMuseum } from '../the_miskatonic_museum/scenario';
import {
  RETURN_TO_THE_MISKATONIC_MUSEUM_CODES,
  RETURN_TO_THE_MISKATONIC_MUSEUM_SET,
} from './cards';

const core = MISKATONIC_MUSEUM_CODES;
const codes = RETURN_TO_THE_MISKATONIC_MUSEUM_CODES;
const newHalls = [codes.medievalExhibit, codes.theArchives];

/** Whether `step` gathers the Exhibit Halls other than the Restricted Hall into the Exhibit deck. */
function gathersTheOtherHalls(
  step: SetupStep,
): step is Extract<SetupStep, { kind: 'scenarioDeck' }> {
  return (
    step.kind === 'scenarioDeck' &&
    step.deck === EXHIBIT_DECK &&
    !step.codes.includes(core.restrictedHall)
  );
}

/** One of The Miskatonic Museum's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  if (gathersTheOtherHalls(step)) return [{ ...step, codes: [...step.codes, ...newHalls] }];
  // "Randomly remove 2 Exhibit Hall locations from the game": of the 7 halls other than the
  // Restricted Hall, the first shuffle keeps 5, as the original deck held.
  if (
    step.kind === 'shuffle' &&
    step.zone.kind === 'scenarioDeck' &&
    step.zone.deck === EXHIBIT_DECK &&
    step.bottom === undefined
  )
    return [{ ...step, keep: 5 }];
  if (step.kind === 'addMap')
    return [
      {
        ...step,
        connections: [
          ...(step.connections ?? []),
          ...newHalls.map((hall) => ({ from: core.museumHalls, to: hall })),
        ],
      },
    ];
  return [step];
}

/**
 * Return to The Miskatonic Museum (Return to The Dunwich Legacy, 2018): The Miskatonic Museum with
 * the Return to box's exceptions, as its scenario card lists them. The two new Exhibit Halls join
 * the six; 2 of the 7 besides the Restricted Hall are removed at random before the Exhibit deck is
 * built as before. Beyond the Threshold, Creeping Cold and Secret Doors replace The Beyond,
 * Chilling Cold and Locked Doors, and the scenario's own set joins them. The card's rule that agenda
 * 1b's and 2b's text also reads the next agenda's Forced ability is by hand. Chaos bag, reference
 * card, agendas, acts and resolutions are The Miskatonic Museum's.
 */
export const returnToTheMiskatonicMuseum: ScenarioDefinition = {
  ...theMiskatonicMuseum,
  id: scenarioId('return-to-the-miskatonic-museum'),
  setup: returnToSetup(theMiskatonicMuseum.setup, {
    setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
    addedSets: [RETURN_TO_THE_MISKATONIC_MUSEUM_SET],
    change: returnToStep,
  }),
};
