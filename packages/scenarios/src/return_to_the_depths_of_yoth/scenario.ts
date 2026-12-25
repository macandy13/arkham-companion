import {
  scenarioId,
  type ResolutionStep,
  type ScenarioDefinition,
  type ScenarioResolutions,
  type SetupStep,
} from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { returnToSets } from '../return_to_the_forgotten_age/encounter_sets';
import { DEPTHS_OF_YOTH_CODES } from '../the_depths_of_yoth/cards';
import { depthsOfYothResolutions } from '../the_depths_of_yoth/resolutions';
import { theDepthsOfYoth } from '../the_depths_of_yoth/scenario';
import { RETURN_TO_THE_DEPTHS_OF_YOTH_CODES, RETURN_TO_THE_DEPTHS_OF_YOTH_SET } from './cards';

const original = DEPTHS_OF_YOTH_CODES;
const codes = RETURN_TO_THE_DEPTHS_OF_YOTH_CODES;
const setupKey = 'scenario.returnToTheDepthsOfYoth.setup';
const resolutionKey = 'scenario.returnToTheDepthsOfYoth.resolution';

/** One of The Depths of Yoth's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // "After building the exploration deck during setup, shuffle the Perils of Yoth treachery
      // into the exploration deck": it joins Steps of Yoth before the deck's last shuffle.
      return step.codes.includes(original.stepsOfYoth)
        ? [{ ...step, codes: [...step.codes, codes.perilsOfYoth] }]
        : [step];
    case 'buildEncounterDeck':
      return [{ ...step, sets: [...returnToSets(step.sets), RETURN_TO_THE_DEPTHS_OF_YOTH_SET] }];
    case 'byHand':
      // The Harbinger of Valusia waits set aside or in pursuit as before, but as its new version.
      return step.textKey.endsWith('.harbinger')
        ? [{ ...step, textKey: `${setupKey}.harbinger` }]
        : [step];
    default:
      return [step];
  }
}

/**
 * `steps` with the Return to question about the strange liquid before the Harbinger's fate: "Do
 * you remember that you 'collected a strange liquid'?" and, if an investigator has sticky goop,
 * the Key of Eztli in one investigator's supplies, by hand.
 */
function withStrangeLiquid(steps: readonly ResolutionStep[]): ResolutionStep[] {
  return steps.flatMap((step) =>
    step.kind === 'byHand' && step.textKey.endsWith('.harbinger')
      ? [{ kind: 'byHand', textKey: `${resolutionKey}.strangeLiquid` } as const, step]
      : [step],
  );
}

/** The Depths of Yoth's endings with the strange liquid's question in both. */
export const returnToTheDepthsOfYothResolutions: ScenarioResolutions = {
  none: withStrangeLiquid(depthsOfYothResolutions.none),
  byId: Object.fromEntries(
    Object.entries(depthsOfYothResolutions.byId).map(([id, steps]) => [
      id,
      withStrangeLiquid(steps ?? []),
    ]),
  ),
};

/**
 * Return to The Depths of Yoth (Return to The Forgotten Age, 2020): The Depths of Yoth with the
 * Return to box's exceptions, as its scenario card lists them. Perils of Yoth is shuffled into the
 * exploration deck with Steps of Yoth; the Harbinger of Valusia is its new version, still by hand;
 * Venomous Hate and the Doomed Expedition replace Yig's Venom and the Expedition; the scenario card
 * waits next to the agenda deck as the reminder of its rule for each new depth's exploration deck,
 * which the players build by hand. Both resolutions ask about the strange liquid by hand. Chaos
 * bags, reference card, agendas, act and the rest of the resolutions are The Depths of Yoth's.
 */
export const returnToTheDepthsOfYoth: ScenarioDefinition = {
  ...theDepthsOfYoth,
  id: scenarioId('return-to-the-depths-of-yoth'),
  setup: [
    ...returnToSetup(theDepthsOfYoth.setup, returnToStep),
    { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
  ],
  resolutions: returnToTheDepthsOfYothResolutions,
};
