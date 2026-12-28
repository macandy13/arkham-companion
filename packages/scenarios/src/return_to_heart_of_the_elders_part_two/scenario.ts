import { setAsideHarbinger } from '../the_forgotten_age/harbinger';
import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { heartOfTheEldersPartTwo } from '../heart_of_the_elders/part_two';
import { HEART_OF_THE_ELDERS_PART_TWO_CODES } from '../heart_of_the_elders/part_two_cards';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES } from '../return_to_the_doom_of_eztli/cards';
import { returnToSets } from '../return_to_the_forgotten_age/encounter_sets';
import { RETURN_TO_HEART_OF_THE_ELDERS_PART_TWO_CODES } from './cards';

const original = HEART_OF_THE_ELDERS_PART_TWO_CODES;
const codes = RETURN_TO_HEART_OF_THE_ELDERS_PART_TWO_CODES;

/**
 * The K'n-yan locations of the exploration deck that come in pairs, each original one with the
 * new one of the same symbol, of which the setup takes 1 at random: moon, triangle, square and
 * diamond. Vast Passages, the only circle, always goes in.
 */
const knYanPairs = [
  [original.crystalPillars, codes.treacherousDescent],
  [original.darkHollow, codes.ruinsOfKnYan],
  [original.hallOfIdolatry, codes.chthonianDepths],
  [original.perilousGulch, codes.subterraneanSwamp],
] as const;

/** One of Heart of the Elders, Part 2's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // "Include only 1 of the 2 locations with each of the following connection symbols, chosen
      // at random … Do not include any of the other encounter cards … (There should be a total of
      // 5 cards, not counting the set-aside Descent to Yoth.)" The unchosen ones are removed
      // unseen, which leaving them out of every zone does.
      return [
        { ...step, codes: [original.vastPassages] },
        ...knYanPairs.map((pair): SetupStep => ({
          kind: 'oneAtRandom',
          options: pair.map((code) => [{ ...step, codes: [code] }]),
        })),
      ];
    case 'setAside':
      return [step, ...setAsideHarbinger(RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia)];
    case 'buildEncounterDeck':
      return [{ ...step, sets: returnToSets(step.sets) }];
    default:
      return [step];
  }
}

/**
 * Return to Heart of the Elders, Part 2 (Return to The Forgotten Age, 2020): Heart of the Elders,
 * Part 2 with the Return to box's exceptions, as its scenario card lists them. The exploration
 * deck is Vast Passages and 1 of each pair of [[Ancient]] locations at random, without
 * treacheries, so the treacheries the original deck took stay in the encounter deck; the new
 * Harbinger of Valusia waits set aside for agenda 1's reverse side, which the players play by
 * hand; Venomous Hate replaces Yig's Venom. The scenario card waits next to the agenda deck (the
 * card asks to be attached to the reference card, which the board has no place on) and shuffles
 * the top encounter card into the exploration deck after each successful exploration. Chaos bags,
 * reference card, agendas, acts and resolutions are Part 2's.
 */
export const returnToHeartOfTheEldersPartTwo: ScenarioDefinition = {
  ...heartOfTheEldersPartTwo,
  id: scenarioId('return-to-heart-of-the-elders-part-2'),
  setup: [
    ...returnToSetup(heartOfTheEldersPartTwo.setup, returnToStep),
    { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
  ],
};
