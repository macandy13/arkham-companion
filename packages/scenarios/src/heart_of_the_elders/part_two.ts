import {
  explorationDeck,
  GRID_CELLS_PER_CARD,
  mapId,
  scenarioDeck,
  scenarioId,
  type ScenarioDefinition,
  byHand,
} from '@arkham/engine';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { setAsideHarbinger } from '../the_forgotten_age/harbinger';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import {
  HEART_OF_THE_ELDERS_CODES,
  HEART_OF_THE_ELDERS_SETS,
  heartOfTheEldersCardDefs,
} from './cards';
import { heartOfTheEldersPartOne } from './part_one';
import { heartOfTheEldersPartTwoResolutions } from './part_two_resolutions';
import { HEART_OF_THE_ELDERS_PART_TWO_CODES, KNYAN_SET } from './part_two_cards';

const codes = {
  ...HEART_OF_THE_ELDERS_PART_TWO_CODES,
  ...HEART_OF_THE_ELDERS_CODES,
  ...FORGOTTEN_AGE_CODES,
};
const sets = HEART_OF_THE_ELDERS_SETS;
const setupKey = 'scenario.heartOfTheEldersPartTwo.setup';

/** The caverns of K'n-yan below the Mouth, which the investigators explore. */
export const KNYAN = mapId('knyan');

/**
 * The cards "the jungle watches" may name: each card worth vengeance that Part 1 plays with, as
 * its Resolution 1 records them by name.
 */
const jungleWatchesCards = heartOfTheEldersCardDefs
  .filter((card) => card.vengeance !== undefined)
  .map((card) => card.code);

/**
 * Heart of the Elders, Part 2, set up as the campaign guide describes: the Mouth of K'n-yan on
 * its other side, The Depths Beneath, where everyone begins; the cards listed next to "the
 * jungle watches" in the victory display; Descent to Yoth, the Harbinger of Valusia (with its logged damage while alive) and the four Poisoned weaknesses set
 * aside; the exploration deck of the other five K'n-yan locations and one copy each of Pitfall, No
 * Turning Back, Deep Dark and Final Mistake. By hand: moving a set-aside Poisoned into the
 * threat area of whoever has one in their deck. The reference card is Part 1's, the bag the campaign's.
 */
export const heartOfTheEldersPartTwo: ScenarioDefinition = {
  id: scenarioId('heart-of-the-elders-part-2'),
  chaosBag: heartOfTheEldersPartOne.chaosBag,
  standaloneWithoutSupplies: true,
  referenceCode: codes.reference,
  reference: heartOfTheEldersPartOne.reference,
  agendaDeck: [codes.theLonelyCaverns, codes.eyesInTheDark],
  actDeck: [codes.cavernOfTheForgottenAge, codes.descentIntoDark],
  scenarioDecks: [explorationDeck],
  setup: [
    byHand(`${setupKey}.fromTheLog`),
    {
      kind: 'addMap',
      mapId: KNYAN,
      name: "K'n-yan",
      locations: [
        { code: codes.theDepthsBeneath, at: { column: 2 * GRID_CELLS_PER_CARD, row: 0 } },
      ],
    },
    { kind: 'moveInvestigators', to: codes.theDepthsBeneath },
    {
      kind: 'victoryDisplay',
      codes: jungleWatchesCards,
      listedIn: FORGOTTEN_AGE_STORY.theJungleWatches,
    },
    {
      kind: 'setAside',
      codes: [codes.descentToYoth, codes.poisoned, codes.poisoned, codes.poisoned, codes.poisoned],
    },
    ...setAsideHarbinger(DOOM_OF_EZTLI_CODES.harbingerOfValusia),
    {
      kind: 'scenarioDeck',
      deck: explorationDeck,
      codes: [
        codes.vastPassages,
        codes.hallOfIdolatry,
        codes.darkHollow,
        codes.perilousGulch,
        codes.crystalPillars,
        codes.pitfall,
        codes.noTurningBack,
        codes.deepDark,
        codes.finalMistake,
      ],
    },
    { kind: 'shuffle', zone: scenarioDeck(explorationDeck) },
    {
      kind: 'buildEncounterDeck',
      sets: [
        KNYAN_SET,
        sets.heartOfTheElders,
        sets.agentsOfYig,
        sets.venom,
        sets.ruins,
        sets.traps,
        sets.poison,
      ],
    },
  ],
  resolutions: heartOfTheEldersPartTwoResolutions,
};
