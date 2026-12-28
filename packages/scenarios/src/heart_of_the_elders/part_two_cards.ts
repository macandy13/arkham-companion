import {
  afterEntering,
  cardCode,
  decisionId,
  drawTopEncounterCards,
  forEachInvestigator,
  placeDoomOnSelf,
  plusDifficultyPer,
  skillTest,
  takeDamageAndHorror,
  vengeancePoints,
  whenEntersPlay,
  youMustEither,
  type Ability,
  cardDbFrom,
  defeatEachInvestigator,
  encounterSetCode,
  endScenario,
  exploreAction,
  explorationDeck,
  ifCondition,
  move,
  not,
  resolutionId,
  scenarioDeck,
  setAsideCopy,
  tokensOn,
  whenAdvanced,
  yourLocation,
  type AbilityCondition,
  type CardAction,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { forgottenAgeEncounterCardDefs } from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { HEART_OF_THE_ELDERS_SETS, heartOfTheEldersOwnCardDefs } from './cards';

/** ArkhamDB encounter set code of K'n-yan, Part 2's own set. */
export const KNYAN_SET = encounterSetCode('knyan');

/** ArkhamDB card codes of Part 2's cards that its definition refers to by name. */
export const HEART_OF_THE_ELDERS_PART_TWO_CODES = {
  theDepthsBeneath: cardCode('04206b'),
  theLonelyCaverns: cardCode('04211'),
  eyesInTheDark: cardCode('04212'),
  cavernOfTheForgottenAge: cardCode('04213'),
  descentIntoDark: cardCode('04214'),
  vastPassages: cardCode('04222'),
  hallOfIdolatry: cardCode('04223'),
  darkHollow: cardCode('04224'),
  perilousGulch: cardCode('04225'),
  crystalPillars: cardCode('04226'),
  descentToYoth: cardCode('04227'),
  noTurningBack: cardCode('04228'),
} as const;

/**
 * Part 2's resolutions, both from act 2 by what the log says of Alejandro: R1 when the
 * investigators rescued him, R2 when he is missing.
 */
export const HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS = {
  rescuedAlejandro: resolutionId('R1'),
  alejandroMissing: resolutionId('R2'),
} as const;

const codes = HEART_OF_THE_ELDERS_PART_TWO_CODES;
const build = setBuilders(KNYAN_SET);
const ancientCave = ['Ancient', 'Cave'];

/** "[action] If there are no clues on your location: Explore." */
const exploreWithoutCluesHere: CardAction = {
  ...exploreAction(),
  condition: { kind: 'valueOf', value: tokensOn(yourLocation(), 'clue'), max: 0 },
};

/** Id of the choice Descent to Yoth asks each investigator as it enters play. */
export const DESCENT_TO_YOTH_DECISION = decisionId('heartOfTheEldersPartTwo.descentToYoth');

const descentKey = 'scenario.heartOfTheEldersPartTwo.descentToYoth';

/** "If there are N or more tally marks under 'Yig's Fury'", read from the game's copy of the log. */
function yigsFuryAtLeast(count: number): AbilityCondition {
  return {
    kind: 'story',
    story: { kind: 'atLeastCount', key: FORGOTTEN_AGE_STORY.yigsFury, count },
  };
}

/**
 * Hall of Idolatry's "Forced - After you put Hall of Idolatry into play by successfully exploring:
 * Check Campaign Log. If there are 5 or more tally marks under 'Yig's Fury', draw the top card of
 * the encounter deck (top 2 cards instead if there are 10 or more tally marks)": heard as an
 * exploration ends with the Hall the place found, the explorer drawing. A standalone game's empty
 * log has no marks, so nothing is drawn.
 */
const hallOfIdolatryDraws: Ability[] = [
  {
    window: { on: 'explored', filter: { code: codes.hallOfIdolatry } },
    condition: { kind: 'allOf', conditions: [yigsFuryAtLeast(5), not(yigsFuryAtLeast(10))] },
    effects: [drawTopEncounterCards(1)],
  },
  {
    window: { on: 'explored', filter: { code: codes.hallOfIdolatry } },
    condition: yigsFuryAtLeast(10),
    effects: [drawTopEncounterCards(2)],
  },
];

const rescuedAlejandro: AbilityCondition = {
  kind: 'story',
  story: { kind: 'flag', key: FORGOTTEN_AGE_STORY.rescuedAlejandro, value: true },
};

/**
 * Part 2's own cards as printed, entered by hand from ArkhamDB, the connection symbols read from
 * the card pictures. The Mouth of K'n-yan begins Part 2 on its other side, The Depths Beneath
 * (04206b), a card of its own here as The Winged Serpent is in Part 1. Rules are printed values,
 * keywords and:
 * - both agendas' Explore action, only for an investigator whose location has no clues; agenda 1 leaves the doom on the locations as it advances, and
 *   agenda 2 defeats each investigator with 1 physical trauma;
 * - act 1 shuffling Descent to Yoth into the exploration deck as it advances;
 * - act 2 ending the game with R1 when the log says the investigators rescued Alejandro, else R2;
 * - Hall of Idolatry's draws for Yig's Fury, Crystal Pillars' willpower test and Descent to Yoth
 *   asking each investigator for doom or 2 encounter cards.
 * By hand (`docs/tasks/README.md`, the recipe's first pass): agenda 1's Harbinger of Valusia
 * (spawned from the collection with its logged damage), act 1's scout and chalk, act 2's objective
 * (each surviving investigator at Descent to Yoth with no doom on it: the players may advance),
 * The Depths Beneath's map action, the locations' supply checks, Descent to Yoth's reaction, and
 * every treachery.
 */
export const heartOfTheEldersPartTwoOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theLonelyCaverns,
    name: 'The Lonely Caverns',
    stage: 1,
    doom: 7,
    actions: [exploreWithoutCluesHere],
    keepsLocationDoom: true,
  }),
  build.agenda({
    code: codes.eyesInTheDark,
    name: 'Eyes in the Dark',
    stage: 2,
    doom: { fixed: 12, perInvestigator: 1 },
    actions: [exploreWithoutCluesHere],
    abilities: [whenAdvanced(defeatEachInvestigator({ trauma: 'physical' }))],
  }),
  build.act({
    code: codes.cavernOfTheForgottenAge,
    name: 'Cavern of the Forgotten Age',
    stage: 1,
    cluesPerInvestigator: 3,
    abilities: [
      whenAdvanced(
        move(setAsideCopy(codes.descentToYoth), scenarioDeck(explorationDeck), 'shuffled'),
      ),
    ],
  }),
  build.act({
    code: codes.descentIntoDark,
    name: 'Descent into Dark',
    stage: 2,
    abilities: [
      ifCondition(
        rescuedAlejandro,
        whenAdvanced(endScenario(HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.rescuedAlejandro)),
      ),
      ifCondition(
        not(rescuedAlejandro),
        whenAdvanced(endScenario(HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.alejandroMissing)),
      ),
    ],
  }),
  build.location({
    set: HEART_OF_THE_ELDERS_SETS.heartOfTheElders,
    code: codes.theDepthsBeneath,
    name: "Mouth of K'n-yan",
    traits: ['Cave'],
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'double_slash',
    connectsTo: ['circle', 'triangle', 'diamond'],
  }),
  build.location({
    code: codes.vastPassages,
    name: 'Vast Passages',
    singleSided: true,
    traits: ancientCave,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'circle',
    connectsTo: ['double_slash', 'triangle', 'diamond', 'square', 'moon'],
  }),
  build.location({
    code: codes.hallOfIdolatry,
    name: 'Hall of Idolatry',
    singleSided: true,
    traits: ancientCave,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'square',
    connectsTo: ['heart', 'triangle', 'circle'],
    abilities: hallOfIdolatryDraws,
  }),
  build.location({
    code: codes.darkHollow,
    name: 'Dark Hollow',
    singleSided: true,
    traits: ancientCave,
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['double_slash', 'circle', 'square'],
  }),
  build.location({
    code: codes.perilousGulch,
    name: 'Perilous Gulch',
    singleSided: true,
    traits: ancientCave,
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'diamond',
    connectsTo: ['double_slash', 'circle', 'moon'],
  }),
  build.location({
    code: codes.crystalPillars,
    name: 'Crystal Pillars',
    singleSided: true,
    traits: ancientCave,
    shroud: 1,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'moon',
    connectsTo: ['heart', 'diamond', 'circle'],
    abilities: [
      afterEntering(
        skillTest('willpower', 1, {
          difficultyChanges: [plusDifficultyPer(vengeancePoints())],
          onFail: [takeDamageAndHorror({ damage: 1, horror: 1 })],
        }),
      ),
    ],
  }),
  build.location({
    code: codes.descentToYoth,
    name: 'Descent to Yoth',
    singleSided: true,
    traits: ancientCave,
    shroud: 3,
    cluesPerInvestigator: 0,
    victory: 2,
    vengeance: 2,
    symbol: 'heart',
    connectsTo: ['square', 'moon'],
    abilities: [
      forEachInvestigator(
        whenEntersPlay(
          youMustEither(DESCENT_TO_YOTH_DECISION, `${descentKey}.prompt`, [
            { id: 'doom', label: `${descentKey}.doom`, effects: [placeDoomOnSelf(1)] },
            { id: 'draw', label: `${descentKey}.draw`, effects: [drawTopEncounterCards(2)] },
          ]),
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.noTurningBack,
    name: 'No Turning Back',
    traits: ['Hazard'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/**
 * Every card Part 2 plays with: its own, Part 1's (the shared Heart of the Elders set, and the
 * cards "the jungle watches" may name), and the shared Forgotten Age sets.
 */
export const heartOfTheEldersPartTwoCardDefs: readonly CardStats[] = [
  ...heartOfTheEldersPartTwoOwnCardDefs,
  ...heartOfTheEldersOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
];

/** Card data for Heart of the Elders, Part 2; put it in the `EngineContext` to play it. */
export const heartOfTheEldersPartTwoCards: CardDb = cardDbFrom(heartOfTheEldersPartTwoCardDefs);
