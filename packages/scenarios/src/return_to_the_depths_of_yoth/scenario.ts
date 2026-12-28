import { isHarbingersFate } from '../the_forgotten_age/harbinger';
import {
  scenarioId,
  type ResolutionStep,
  type ScenarioDefinition,
  type ScenarioResolutions,
  type SetupStep,
} from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { returnToSets } from '../return_to_the_forgotten_age/encounter_sets';
import { DEPTHS_OF_YOTH_CODES, DEPTHS_OF_YOTH_RESOLUTIONS } from '../the_depths_of_yoth/cards';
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
 * `steps` with the Return to campaign guide's question "Do you remember that you 'collected a
 * strange liquid'?" (if an investigator has sticky goop, the Key of Eztli goes into one
 * investigator's supplies), by hand, `where` the guide reads it relative to the Harbinger's fate:
 * before it in Resolution 1, after it in Resolution 2.
 */
function withStrangeLiquid(
  steps: readonly ResolutionStep[],
  where: 'beforeHarbinger' | 'afterHarbinger',
): ResolutionStep[] {
  const question: ResolutionStep = { kind: 'byHand', textKey: `${resolutionKey}.strangeLiquid` };
  return steps.flatMap((step) => {
    if (!isHarbingersFate(step)) return [step];
    return where === 'beforeHarbinger' ? [question, step] : [step, question];
  });
}

const resolutions = DEPTHS_OF_YOTH_RESOLUTIONS;

/**
 * The Depths of Yoth's endings with the strange liquid's question: no resolution reads as
 * Resolution 1.
 */
export const returnToTheDepthsOfYothResolutions: ScenarioResolutions = {
  none: withStrangeLiquid(depthsOfYothResolutions.none, 'beforeHarbinger'),
  byId: {
    [resolutions.fellIntoTheDepths]: withStrangeLiquid(
      depthsOfYothResolutions.byId[resolutions.fellIntoTheDepths] ?? [],
      'beforeHarbinger',
    ),
    [resolutions.theNexusIsNear]: withStrangeLiquid(
      depthsOfYothResolutions.byId[resolutions.theNexusIsNear] ?? [],
      'afterHarbinger',
    ),
  },
};

/**
 * Return to The Depths of Yoth (Return to The Forgotten Age, 2020): The Depths of Yoth with the
 * Return to box's exceptions, as its scenario card lists them. Perils of Yoth is shuffled into the
 * exploration deck with Steps of Yoth; the Harbinger of Valusia is its new version, still by hand;
 * Venomous Hate and the Doomed Expedition replace Yig's Venom and the Expedition; the scenario card
 * waits next to the agenda deck as the reminder of its rule for each new depth's exploration deck,
 * which the players build by hand. Both resolutions ask about the strange liquid by hand, as the Return to campaign guide adds. Chaos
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
