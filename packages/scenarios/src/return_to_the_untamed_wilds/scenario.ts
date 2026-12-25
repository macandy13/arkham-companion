import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import {
  RETURN_TO_THE_FORGOTTEN_AGE_CODES,
  returnToSets,
} from '../return_to_the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { RETURN_TO_THE_UNTAMED_WILDS_CODE } from './cards';

const core = FORGOTTEN_AGE_CODES;
const codes = RETURN_TO_THE_FORGOTTEN_AGE_CODES;

/**
 * The [[Jungle]] locations of the exploration deck that come in pairs, each Rainforest location
 * with the new one of the same symbol, of which the setup takes 1 at random: moon, triangle,
 * square and heart. River Canyon, the only diamond, always goes in.
 */
const junglePairs = [
  [core.ropeBridge, codes.waterfall],
  [core.serpentsHaven, codes.trailOfTheDead],
  [core.pathOfThorns, codes.riversideTemple],
  [core.circuitousTrail, codes.cloudForest],
] as const;

/** One of The Untamed Wilds' setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // "Include only 1 of the 2 locations with each of the following connection symbols, chosen at
      // random … Do not include any of the other encounter cards" (5 cards). The unchosen ones are
      // removed unseen, which leaving them out of every zone does.
      return [
        { ...step, codes: [core.riverCanyon] },
        ...junglePairs.map((pair): SetupStep => ({
          kind: 'oneAtRandom',
          options: pair.map((code) => [{ ...step, codes: [code] }]),
        })),
      ];
    case 'buildEncounterDeck':
      return [{ ...step, sets: returnToSets(step.sets) }];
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
    ...returnToSetup(theUntamedWilds.setup, returnToStep),
    { kind: 'nextToDeck', code: RETURN_TO_THE_UNTAMED_WILDS_CODE, deck: 'agenda' },
  ],
};
