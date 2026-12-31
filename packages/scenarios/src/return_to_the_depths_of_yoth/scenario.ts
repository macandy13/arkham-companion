import { isHarbingersFate, withTheNewHarbinger } from '../the_forgotten_age/harbinger';
import {
  scenarioId,
  type ResolutionStep,
  type ScenarioDefinition,
  type ScenarioResolutions,
  type SetupStep,
} from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS } from '../return_to_the_forgotten_age/encounter_sets';
import { DEPTHS_OF_YOTH_CODES, DEPTHS_OF_YOTH_RESOLUTIONS } from '../the_depths_of_yoth/cards';
import { depthsOfYothResolutions } from '../the_depths_of_yoth/resolutions';
import { theDepthsOfYoth } from '../the_depths_of_yoth/scenario';
import { RETURN_TO_THE_DEPTHS_OF_YOTH_CODES, RETURN_TO_THE_DEPTHS_OF_YOTH_SET } from './cards';

const original = DEPTHS_OF_YOTH_CODES;
const codes = RETURN_TO_THE_DEPTHS_OF_YOTH_CODES;
const supplies = RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES;
const strangeLiquidKey = 'scenario.returnToTheDepthsOfYoth.resolution.strangeLiquid';

/** One of The Depths of Yoth's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // "After building the exploration deck during setup, shuffle the Perils of Yoth treachery
      // into the exploration deck": it joins Steps of Yoth before the deck's last shuffle.
      return step.codes.includes(original.stepsOfYoth)
        ? [{ ...step, codes: [...step.codes, codes.perilsOfYoth] }]
        : [step];
    case 'setAside':
    case 'placeTokens':
      // The Harbinger of Valusia waits set aside or in pursuit as before, but as its new version.
      return [withTheNewHarbinger(step)];
    default:
      return [step];
  }
}

/**
 * "Do you remember that you 'collected a strange liquid'? … If any investigator has sticky goop:
 * Record 'Key of Eztli' in any one investigator's supplies" (the Return to campaign guide). The
 * goop is looked up first, so that nobody is asked for a liquid that changes nothing. The liquid is
 * asked, as what the players remember is a reminder at their table. The guide crosses nothing off.
 */
const strangeLiquid: ResolutionStep = {
  kind: 'when',
  condition: { kind: 'supply', supply: supplies.stickyGoop },
  then: [
    {
      kind: 'decide',
      questionKey: `${strangeLiquidKey}.question`,
      options: [
        {
          labelKey: `${strangeLiquidKey}.collected`,
          steps: [{ kind: 'gainSupply', to: 'each', supply: supplies.keyOfEztli, choose: true }],
        },
        { labelKey: `${strangeLiquidKey}.notCollected`, steps: [] },
      ],
    },
  ],
};

/**
 * `steps` with the `strangeLiquid` `where` the guide reads it relative to the Harbinger's fate:
 * before it in Resolution 1, after it in Resolution 2.
 */
function withStrangeLiquid(
  steps: readonly ResolutionStep[],
  where: 'beforeHarbinger' | 'afterHarbinger',
): ResolutionStep[] {
  return steps.flatMap((step) => {
    if (!isHarbingersFate(step)) return [step];
    return where === 'beforeHarbinger' ? [strangeLiquid, step] : [step, strangeLiquid];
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
 * exploration deck with Steps of Yoth; the Harbinger of Valusia is its new version, set aside or in the pursuit area as in The Depths of Yoth;
 * Venomous Hate and the Doomed Expedition replace Yig's Venom and the Expedition; the scenario card
 * waits next to the agenda deck as the reminder of its rule for each new depth's exploration deck,
 * which act 1b's reset follows. Both resolutions ask about the strange liquid when sticky goop is in the log, as the Return to campaign guide adds. Chaos
 * bags, reference card, agendas, act and the rest of the resolutions are The Depths of Yoth's.
 */
export const returnToTheDepthsOfYoth: ScenarioDefinition = {
  ...theDepthsOfYoth,
  id: scenarioId('return-to-the-depths-of-yoth'),
  setup: [
    ...returnToSetup(theDepthsOfYoth.setup, {
      setSwaps: RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
      addedSets: [RETURN_TO_THE_DEPTHS_OF_YOTH_SET],
      change: returnToStep,
    }),
    { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
  ],
  resolutions: returnToTheDepthsOfYothResolutions,
};
