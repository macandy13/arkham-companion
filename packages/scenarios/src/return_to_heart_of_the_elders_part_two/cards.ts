import {
  afterSuccessfulExploration,
  cardCode,
  cardDbWith,
  encounterSetCode,
  explorationDeck,
  shuffleEncounterTopInto,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { heartOfTheEldersPartTwoCards } from '../heart_of_the_elders/part_two_cards';
import {
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheDoomOfEztliCardDefs,
} from '../return_to_the_doom_of_eztli/cards';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';

/** ArkhamDB encounter set code of Return to Heart of the Elders, Part 2's own set. */
const RETURN_TO_KNYAN_SET = encounterSetCode('return_to_knyan');

/** ArkhamDB card codes of Return to Heart of the Elders, Part 2's own cards. */
export const RETURN_TO_HEART_OF_THE_ELDERS_PART_TWO_CODES = {
  scenarioCard: cardCode('53048'),
  ruinsOfKnYan: cardCode('53049'),
  subterraneanSwamp: cardCode('53050'),
  chthonianDepths: cardCode('53051'),
  treacherousDescent: cardCode('53052'),
} as const;

const codes = RETURN_TO_HEART_OF_THE_ELDERS_PART_TWO_CODES;
const build = setBuilders(RETURN_TO_KNYAN_SET);
const ancientCave = ['Ancient', 'Cave'];

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures: each new [[Ancient]] location has the symbol and connections of the original
 * K'n-yan location it pairs with in the exploration deck (Ruins of K'n-yan with Dark Hollow,
 * Subterranean Swamp with Perilous Gulch, Chthonian Depths with Hall of Idolatry, Treacherous
 * Descent with Crystal Pillars). The scenario card asks to be attached to the scenario reference
 * card as a reminder; the setup keeps it next to the agenda deck instead, as the board has no
 * place on the reference card, for its rule "Forced - After a successful exploration ends: Shuffle
 * the top card of the encounter deck into the exploration deck." By hand, from the cards' details:
 * the scenario card's other rule (the Mouth's "check your supplies" from any location, discarding
 * enemies as well), and every "check your supplies" ability of the new locations (Ruins of
 * K'n-yan's compass, Subterranean Swamp's canteen and pocketknife, Chthonian Depths' torches,
 * Treacherous Descent's pickaxe).
 */
const returnToHeartOfTheEldersPartTwoOwnCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to Heart of the Elders, Part 2',
    set: RETURN_TO_KNYAN_SET,
    abilities: [afterSuccessfulExploration(shuffleEncounterTopInto(explorationDeck, 1))],
  }),
  build.location({
    code: codes.ruinsOfKnYan,
    name: "Ruins of K'n-yan",
    singleSided: true,
    traits: [...ancientCave, 'Ruins'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['double_slash', 'circle', 'square'],
  }),
  build.location({
    code: codes.subterraneanSwamp,
    name: 'Subterranean Swamp',
    singleSided: true,
    traits: ancientCave,
    shroud: 2,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'diamond',
    connectsTo: ['double_slash', 'circle', 'moon'],
  }),
  build.location({
    code: codes.chthonianDepths,
    name: 'Chthonian Depths',
    singleSided: true,
    traits: ancientCave,
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'square',
    connectsTo: ['heart', 'triangle', 'circle'],
  }),
  build.location({
    code: codes.treacherousDescent,
    name: 'Treacherous Descent',
    singleSided: true,
    traits: ancientCave,
    shroud: 6,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'moon',
    connectsTo: ['heart', 'diamond', 'circle'],
  }),
];

/** Every card the set adds: its own cards and the new Harbinger of Valusia, which it sets aside. */
export const returnToHeartOfTheEldersPartTwoCardDefs: readonly CardStats[] = [
  ...returnToHeartOfTheEldersPartTwoOwnCardDefs,
  ...returnToTheDoomOfEztliCardDefs.filter(
    (card) => card.code === RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
  ),
];

/**
 * Card data for Return to Heart of the Elders, Part 2: Part 2's cards, the shared Return to sets
 * and the set's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToHeartOfTheEldersPartTwoCards: CardDb = cardDbWith(
  heartOfTheEldersPartTwoCards,
  [...returnToTheForgottenAgeEncounterCardDefs, ...returnToHeartOfTheEldersPartTwoCardDefs],
);
