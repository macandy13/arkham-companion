import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import {
  RAINFOREST_PAIRS,
  RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
} from '../return_to_the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { RETURN_TO_THE_UNTAMED_WILDS_CODE } from './cards';

const core = FORGOTTEN_AGE_CODES;

/** One of The Untamed Wilds' setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // River Canyon, the only diamond, always goes in. "Include only 1 of the 2 locations with each of the following connection symbols, chosen at
      // random … Do not include any of the other encounter cards" (5 cards). The unchosen ones are
      // removed unseen, which leaving them out of every zone does.
      return [
        { ...step, codes: [core.riverCanyon] },
        ...RAINFOREST_PAIRS.map((pair): SetupStep => ({
          kind: 'oneAtRandom',
          options: pair.map((code) => [{ ...step, codes: [code] }]),
        })),
      ];
    default:
      return [step];
  }
}

/**
 * Return to The Untamed Wilds (Return to The Forgotten Age, 2020): The Untamed Wilds with the
 * Return to box's exceptions, as its scenario card lists them. The exploration deck is River
 * Canyon and 1 of each pair of [[Jungle]] locations at random, without treacheries, so the
 * treacheries the original deck took stay in the encounter deck; the Doomed Expedition replaces
 * the Expedition. The scenario card waits next to the agenda deck (the card asks to be attached
 * to the reference card, which the board has no place on) and shuffles the top encounter card into the exploration deck after each successful
 * exploration. Chaos bags, reference card, agendas, acts and resolutions are The Untamed Wilds'.
 */
export const returnToTheUntamedWilds: ScenarioDefinition = {
  ...theUntamedWilds,
  id: scenarioId('return-to-the-untamed-wilds'),
  setup: [
    ...returnToSetup(theUntamedWilds.setup, {
      setSwaps: RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
      change: returnToStep,
    }),
    { kind: 'nextToDeck', code: RETURN_TO_THE_UNTAMED_WILDS_CODE, deck: 'agenda' },
  ],
};
