import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { HEART_OF_THE_ELDERS_CODES } from '../heart_of_the_elders/cards';
import { heartOfTheEldersPartOne } from '../heart_of_the_elders/part_one';
import { returnToSetup } from '../return_to';
import {
  RAINFOREST_PAIRS,
  RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
} from '../return_to_the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import {
  RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES,
  RETURN_TO_PILLARS_OF_JUDGMENT_SET,
} from './cards';

const original = HEART_OF_THE_ELDERS_CODES;
const codes = RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES;

/** One of Heart of the Elders, Part 1's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // The Jungle deck: "include only 1 of the 2 locations with each of the following connection
      // symbols, chosen at random … Do not include any of the other encounter cards … (There
      // should be a total of 6 cards.)": River Canyon and Time-Wracked Woods, the only diamond and
      // circle, and 1 of each pair; the unchosen ones are removed unseen, which leaving them out of
      // every zone does. The random Ruins, a step of its own, still joins the deck as in Part 1.
      if (!step.codes.includes(FORGOTTEN_AGE_CODES.riverCanyon)) return [step];
      return [
        { ...step, codes: [FORGOTTEN_AGE_CODES.riverCanyon, original.timeWrackedWoods] },
        ...RAINFOREST_PAIRS.map((pair): SetupStep => ({
          kind: 'oneAtRandom',
          options: pair.map((code) => [{ ...step, codes: [code] }]),
        })),
      ];
    case 'setAside':
      return [
        {
          ...step,
          codes: step.codes.map((code) =>
            code === original.theWingedSerpent ? codes.theWingedSerpent : code,
          ),
        },
      ];
    case 'buildEncounterDeck':
      // The original Winged Serpent, act 1's back in Part 1's set, is no longer set aside, so it
      // would otherwise join the deck; the game has the new one instead.
      return [
        {
          ...step,
          exclude: [...(step.exclude ?? []), original.theWingedSerpent],
        },
      ];
    default:
      return [step];
  }
}

/**
 * Return to Heart of the Elders, Part 1 (Return to The Forgotten Age, 2020): Heart of the Elders,
 * Part 1 with the Return to box's exceptions, as its scenario card lists them. The new act 1, A
 * Familiar Pattern, replaces Search for the Pattern and turns over into the new Winged Serpent,
 * which waits set aside instead of the original. The exploration deck is River Canyon,
 * Time-Wracked Woods and 1 of each pair of [[Jungle]] locations at random, without treacheries, so
 * the treacheries the original deck took stay in the encounter deck, with the random Ruins as
 * before. The two Feathered Serpents join the encounter deck, and the Doomed Expedition replaces
 * the Expedition. The scenario card waits next to the agenda deck (the card asks to be attached to
 * the reference card, which the board has no place on) and shuffles the top encounter card into
 * the exploration deck after each successful exploration. Chaos bags, reference card, agendas,
 * act 2 and resolutions are Part 1's.
 */
export const returnToHeartOfTheEldersPartOne: ScenarioDefinition = {
  ...heartOfTheEldersPartOne,
  id: scenarioId('return-to-heart-of-the-elders-part-1'),
  actDeck: heartOfTheEldersPartOne.actDeck.map((code) =>
    code === original.searchForThePattern ? codes.aFamiliarPattern : code,
  ),
  setup: [
    ...returnToSetup(heartOfTheEldersPartOne.setup, {
      setSwaps: RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
      addedSets: [RETURN_TO_PILLARS_OF_JUDGMENT_SET],
      change: returnToStep,
    }),
    { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
  ],
};
