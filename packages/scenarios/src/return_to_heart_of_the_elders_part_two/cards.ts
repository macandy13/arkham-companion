import {
  afterTest,
  decisionId,
  discoverClues,
  endYourTurn,
  loseActions,
  modify,
  placeDoomOnSelf,
  rememberThat,
  self,
  cluesHere,
  noCluesHere,
  youMustEither,
  afterSuccessfulExploration,
  cardCode,
  cardDbWith,
  cardStats,
  encounterSetCode,
  explorationDeck,
  shuffleEncounterTopInto,
  type Ability,
  type CardAction,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import {
  DEPTHS_BENEATH_DECISION,
  HEART_OF_THE_ELDERS_PART_TWO_CODES,
  heartOfTheEldersPartTwoCards,
} from '../heart_of_the_elders/part_two_cards';
import {
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheDoomOfEztliCardDefs,
} from '../return_to_the_doom_of_eztli/cards';
import { mayHave, mayLack } from '../the_forgotten_age/supply_checks';
import {
  discardFromTheTopTwoWith,
  eachTreacheryAndEnemyOnTop,
} from '../the_forgotten_age/treachery_check';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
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

/** Id of the question Ruins of K'n-yan's action asks its taker: a compass or not. */
const RUINS_OF_KN_YAN_DECISION = decisionId('returnToHeartOfTheEldersPartTwo.ruinsOfKnYan');

/** Id of the question Subterranean Swamp's free action asks its taker: a canteen or not. */
const SWAMP_CANTEEN_DECISION = decisionId('returnToHeartOfTheEldersPartTwo.swampCanteen');

/** Id of the question Subterranean Swamp asks after a failed investigation: a pocketknife or not. */
const SWAMP_POCKETKNIFE_DECISION = decisionId('returnToHeartOfTheEldersPartTwo.swampPocketknife');

/** Id of the question Chthonian Depths asks once its clues are gone: whether anyone there has torches. */
const CHTHONIAN_DEPTHS_DECISION = decisionId('returnToHeartOfTheEldersPartTwo.chthonianDepths');

/** Id of the question Treacherous Descent's action asks its taker: a pickaxe or not. */
const TREACHEROUS_DESCENT_DECISION = decisionId(
  'returnToHeartOfTheEldersPartTwo.treacherousDescent',
);

const key = 'scenario.returnToHeartOfTheEldersPartTwo';

/**
 * Ruins of K'n-yan's "[action][action]: Check your supplies. If you have a compass, discover 2
 * clues on Ruins of K'n-yan. (Group limit once per game.)"
 */
const discoverWithACompass: CardAction = {
  actions: 2,
  limit: { per: 'game', group: true },
  condition: {
    kind: 'allOf',
    conditions: [cluesHere(), mayHave(FORGOTTEN_AGE_SUPPLIES.compass, 'you')],
  },
  effects: [
    youMustEither(RUINS_OF_KN_YAN_DECISION, `${key}.ruinsOfKnYan.prompt`, [
      {
        id: 'compass',
        label: `${key}.ruinsOfKnYan.compass`,
        when: mayHave(FORGOTTEN_AGE_SUPPLIES.compass, 'you'),
        effects: [discoverClues(2)],
      },
      {
        id: 'none',
        label: `${key}.ruinsOfKnYan.none`,
        when: mayLack(FORGOTTEN_AGE_SUPPLIES.compass, 'you'),
        effects: [],
      },
    ]),
  ],
};

/**
 * Subterranean Swamp's "[free] If there are no clues on Subterranean Swamp: Check your supplies. If
 * you have a canteen, place 1 doom on this location and record 'sticky goop' in your supplies.
 * (Group limit once per game.)" A game changes no supplies, so a reminder on the table has
 * the players write the goop in the campaign log.
 */
const fillACanteen: CardAction = {
  free: true,
  limit: { per: 'game', group: true },
  condition: {
    kind: 'allOf',
    conditions: [noCluesHere(), mayHave(FORGOTTEN_AGE_SUPPLIES.canteen, 'you')],
  },
  effects: [
    youMustEither(SWAMP_CANTEEN_DECISION, `${key}.swampCanteen.prompt`, [
      {
        id: 'canteen',
        label: `${key}.swampCanteen.canteen`,
        when: mayHave(FORGOTTEN_AGE_SUPPLIES.canteen, 'you'),
        effects: [placeDoomOnSelf(1), rememberThat(`${key}.swampCanteen.remembered`)],
      },
      {
        id: 'none',
        label: `${key}.swampCanteen.none`,
        when: mayLack(FORGOTTEN_AGE_SUPPLIES.canteen, 'you'),
        effects: [],
      },
    ]),
  ],
};

/**
 * Subterranean Swamp's "Forced - After you fail a skill test while investigating Subterranean Swamp:
 * Check your supplies. If you do not have a pocketknife, lose all remaining actions and end your
 * turn."
 */
const stuckWithoutAPocketknife: Ability = afterTest(
  'investigate',
  'fail',
  youMustEither(SWAMP_POCKETKNIFE_DECISION, `${key}.swampPocketknife.prompt`, [
    {
      id: 'pocketknife',
      label: `${key}.swampPocketknife.pocketknife`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES.pocketknife, 'you'),
      effects: [],
    },
    {
      id: 'none',
      label: `${key}.swampPocketknife.none`,
      when: mayLack(FORGOTTEN_AGE_SUPPLIES.pocketknife, 'you'),
      effects: [loseActions('all'), endYourTurn()],
    },
  ]),
);

/**
 * Chthonian Depths' "Forced - After the last clue is discovered from Chthonian Depths: Check your
 * supplies. If no investigator at this location has torches, place 1 doom on it."
 */
const darkWithoutTorches: Ability = {
  window: { on: 'cluesDiscovered' },
  condition: noCluesHere(),
  effects: [
    youMustEither(CHTHONIAN_DEPTHS_DECISION, `${key}.chthonianDepths.prompt`, [
      {
        id: 'torches',
        label: `${key}.chthonianDepths.torches`,
        when: mayHave(FORGOTTEN_AGE_SUPPLIES.torches, { at: self() }),
        effects: [],
      },
      {
        id: 'none',
        label: `${key}.chthonianDepths.none`,
        when: mayLack(FORGOTTEN_AGE_SUPPLIES.torches, { at: self() }),
        effects: [placeDoomOnSelf(1)],
      },
    ]),
  ],
};

/**
 * Treacherous Descent's "[action]: Check your supplies. If you have a pickaxe, reduce the shroud
 * value of Treacherous Descent by 2 for the remainder of the scenario. (Group limit 3 times per
 * game.)"
 */
const clearWithAPickaxe: CardAction = {
  limit: { per: 'game', times: 3, group: true },
  condition: mayHave(FORGOTTEN_AGE_SUPPLIES.pickaxe, 'you'),
  effects: [
    youMustEither(TREACHEROUS_DESCENT_DECISION, `${key}.treacherousDescent.prompt`, [
      {
        id: 'pickaxe',
        label: `${key}.treacherousDescent.pickaxe`,
        when: mayHave(FORGOTTEN_AGE_SUPPLIES.pickaxe, 'you'),
        effects: [modify(self(), 'shroud', -2, 'game')],
      },
      {
        id: 'none',
        label: `${key}.treacherousDescent.none`,
        when: mayLack(FORGOTTEN_AGE_SUPPLIES.pickaxe, 'you'),
        effects: [],
      },
    ]),
  ],
};

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures: each new [[Ancient]] location has the symbol and connections of the original
 * K'n-yan location it pairs with in the exploration deck (Ruins of K'n-yan with Dark Hollow,
 * Subterranean Swamp with Perilous Gulch, Chthonian Depths with Hall of Idolatry, Treacherous
 * Descent with Crystal Pillars). The scenario card asks to be attached to the scenario reference
 * card as a reminder; the setup keeps it next to the agenda deck instead, as the board has no
 * place on the reference card, for its rule "Forced - After a successful exploration ends: Shuffle
 * the top card of the encounter deck into the exploration deck." The new locations' "check your
 * supplies" abilities read the campaign log. The scenario card's other rule is on the Mouth
 * (`mouthCheckedFromAnywhere`).
 */
export const returnToHeartOfTheEldersPartTwoCardDefs: readonly CardStats[] = [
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
    actions: [discoverWithACompass],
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
    actions: [fillACanteen],
    abilities: [stuckWithoutAPocketknife],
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
    abilities: [darkWithoutTorches],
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
    actions: [clearWithAPickaxe],
  }),
];

/**
 * The Mouth of K'n-yan, The Depths Beneath side, under the scenario card's "The 'check your
 * supplies' ability on the Mouth of K'n-yan can be used from any location, and it discards enemies
 * as well as treacheries."
 */
const mouthCheckedFromAnywhere: CardStats = {
  ...cardStats(heartOfTheEldersPartTwoCards, HEART_OF_THE_ELDERS_PART_TWO_CODES.theDepthsBeneath),
  actions: [
    {
      ...discardFromTheTopTwoWith(
        'map',
        DEPTHS_BENEATH_DECISION,
        `${key}.depthsBeneath`,
        eachTreacheryAndEnemyOnTop,
      ),
      fromAnyLocation: true,
    },
  ],
};

/**
 * Card data for Return to Heart of the Elders, Part 2: Part 2's cards, the shared Return to sets,
 * the set's own cards, the Mouth as the scenario card changes it and Return to The Doom of Eztli's
 * Harbinger of Valusia, which it sets aside.
 * Put it in the `EngineContext` to play it.
 */
export const returnToHeartOfTheEldersPartTwoCards: CardDb = cardDbWith(
  heartOfTheEldersPartTwoCards,
  [
    ...returnToTheForgottenAgeEncounterCardDefs,
    ...returnToHeartOfTheEldersPartTwoCardDefs,
    mouthCheckedFromAnywhere,
    ...returnToTheDoomOfEztliCardDefs.filter(
      (card) => card.code === RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
    ),
  ],
);
