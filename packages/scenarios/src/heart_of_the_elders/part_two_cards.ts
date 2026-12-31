import {
  advanceAct,
  anyInvestigator,
  forEachCard,
  onChosen,
  onlyCopy,
  placeCluesOn,
  thatCard,
  eachInPlay,
  eachInvestigatorIsAt,
  thereAre,
  afterEntering,
  afterTest,
  attachHereOrNextDoor,
  whenRevealed,
  decisionId,
  leadDecides,
  perInvestigator,
  placeCluesOnSelf,
  placeDoomOnSelf,
  whenEntersPlay,
  youMustEither,
  cardCode,
  drawTopEncounterCards,
  plusDifficultyPer,
  skillTest,
  takeDamageAndHorror,
  vengeancePoints,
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
  self,
  setAsideCopy,
  tokensOn,
  whenAdvanced,
  yourLocation,
  type AbilityCondition,
  type CardAction,
  type CardDb,
  type CardStats,
  logSays,
} from '@arkham/engine';
import { DOOM_OF_EZTLI_CODES, doomOfEztliCardDefs } from '../the_doom_of_eztli/cards';
import { harbingerReturns } from '../the_forgotten_age/harbinger';
import { setBuilders } from '../card_builders';
import { forgottenAgeEncounterCardDefs } from '../the_forgotten_age/encounter_sets';
import {
  discardSelfByTestOrSupply,
  discardFromTheTopTwoWith,
} from '../the_forgotten_age/treachery_check';
import { mayHave, mayLack } from '../the_forgotten_age/supply_checks';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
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

const partTwoKey = 'scenario.heartOfTheEldersPartTwo';
const vastPassagesKey = `${partTwoKey}.vastPassages`;

/** Both agendas' "If there are no clues on your location", for an action that asks for more too. */
const noCluesHereAnd = (...more: readonly AbilityCondition[]): AbilityCondition => ({
  kind: 'allOf',
  conditions: [{ kind: 'valueOf', value: tokensOn(yourLocation(), 'clue'), max: 0 }, ...more],
});

const atVastPassages: AbilityCondition = thereAre(
  eachInPlay({ code: codes.vastPassages, at: yourLocation() }),
  { min: 1 },
);

/**
 * Both agendas' "[action] If there are no clues on your location: Explore." with Vast Passages' "As
 * an additional cost for you to explore while at Vast Passages, check your supplies. If no
 * investigator at this location has binoculars, you must spend 1 additional action." There the
 * action costs 1 action with binoculars at the location and 2 with none; where the game can't tell
 * (`mayHave`), it is offered both ways. The Rules Reference has the additional action paid after the
 * attacks of opportunity, as the exploration would resolve ("Additional Costs"); counting it off
 * with the first one shows the whole cost before the players choose, and keeps an exploration they
 * can't afford from being taken at all.
 */
const exploreWithoutCluesHere: readonly CardAction[] = [
  { ...exploreAction(), condition: noCluesHereAnd(not(atVastPassages)) },
  {
    ...exploreAction(),
    label: `${vastPassagesKey}.binoculars`,
    condition: noCluesHereAnd(
      atVastPassages,
      mayHave(FORGOTTEN_AGE_SUPPLIES.binoculars, { at: yourLocation() }),
    ),
  },
  {
    ...exploreAction(),
    actions: 2,
    label: `${vastPassagesKey}.none`,
    condition: noCluesHereAnd(
      atVastPassages,
      mayLack(FORGOTTEN_AGE_SUPPLIES.binoculars, { at: yourLocation() }),
    ),
  },
];

/** Id of the question The Depths Beneath's action asks its taker: a map or not. */
export const DEPTHS_BENEATH_DECISION = decisionId('heartOfTheEldersPartTwo.depthsBeneath');

/** Id of the question Dark Hollow asks as it enters play: whether anyone has a map. */
const DARK_HOLLOW_DECISION = decisionId('heartOfTheEldersPartTwo.darkHollow');

/** Id of the question Perilous Gulch asks after a failed investigation: whether anyone there has rope. */
const PERILOUS_GULCH_DECISION = decisionId('heartOfTheEldersPartTwo.perilousGulch');

/** Id of the question No Turning Back's action asks its taker: a pickaxe or the test. */
export const NO_TURNING_BACK_DECISION = decisionId('heartOfTheEldersPartTwo.noTurningBack');

/** Id of the question act 1's reverse side asks the group's scout: chalk or not. */
const SCOUT_DECISION = decisionId('heartOfTheEldersPartTwo.scout');

const scoutKey = `${partTwoKey}.scout`;
const darkHollowKey = `${partTwoKey}.darkHollow`;
const perilousGulchKey = `${partTwoKey}.perilousGulch`;
const noTurningBackKey = `${partTwoKey}.noTurningBack`;

/**
 * Dark Hollow's "Forced - After Dark Hollow enters play, check your supplies. If no investigator
 * has a map: Place 1 [per_investigator] additional clues on Dark Hollow." It is about the
 * whole group, wherever they are; where the game can't tell, the lead investigator answers.
 */
const darkHollowWithoutAMap: Ability = whenEntersPlay(
  leadDecides(DARK_HOLLOW_DECISION, `${darkHollowKey}.prompt`, [
    {
      id: 'map',
      label: `${darkHollowKey}.map`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES.map, {}),
      effects: [],
    },
    {
      id: 'none',
      label: `${darkHollowKey}.none`,
      when: mayLack(FORGOTTEN_AGE_SUPPLIES.map, {}),
      effects: [placeCluesOnSelf(perInvestigator(1))],
    },
  ]),
);

/**
 * Perilous Gulch's "Forced - After you fail a skill test while investigating Perilous Gulch: Check
 * your supplies. If no investigator at this location has rope, place 1 doom on Perilous Gulch."
 */
const perilousGulchWithoutRope: Ability = afterTest(
  'investigate',
  'fail',
  youMustEither(PERILOUS_GULCH_DECISION, `${perilousGulchKey}.prompt`, [
    {
      id: 'rope',
      label: `${perilousGulchKey}.rope`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES.rope, { at: self() }),
      effects: [],
    },
    {
      id: 'none',
      label: `${perilousGulchKey}.none`,
      when: mayLack(FORGOTTEN_AGE_SUPPLIES.rope, { at: self() }),
      effects: [placeDoomOnSelf(1)],
    },
  ]),
);

/**
 * Act 1's reverse side, once Descent to Yoth is shuffled in: "The lead investigator chooses one
 * investigator to be the group's scout. That investigator checks his or her supplies. If the scout
 * has chalk, you are able to avoid traveling in circles. … If the scout does not have chalk, place 1
 * clue on each location in play. Then, if the scout is on a single-sided location, shuffle that
 * location back into the exploration deck. Move each enemy and investigator that was at that
 * location to a connecting location nearest to the Mouth of K'n-yan." Every location of Part 2 but
 * the Mouth itself is single-sided, so that is what the condition asks.
 */
const theScoutChecksForChalk = onChosen(
  anyInvestigator(),
  youMustEither(SCOUT_DECISION, `${scoutKey}.prompt`, [
    {
      id: 'chalk',
      label: `${scoutKey}.chalk`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES.chalk, 'you'),
      effects: [],
    },
    {
      id: 'none',
      label: `${scoutKey}.none`,
      when: mayLack(FORGOTTEN_AGE_SUPPLIES.chalk, 'you'),
      effects: [
        forEachCard(eachInPlay({ typeCode: 'location' }), placeCluesOn(thatCard(), 1)),
        forEachCard(
          eachInPlay({
            typeCode: 'location',
            at: yourLocation(),
            withoutName: "Mouth of K'n-yan",
          }),
          {
            type: 'RemoveLocation',
            locationId: thatCard(),
            moveTo: {
              ref: 'pick',
              among: eachInPlay({ typeCode: 'location', connectedTo: yourLocation() }),
              best: {
                measure: { kind: 'distanceTo', card: onlyCopy(codes.theDepthsBeneath) },
                extreme: 'fewest',
              },
              openFor: yourLocation(),
              chooser: 'lead',
            },
            to: scenarioDeck(explorationDeck),
          },
        ),
      ],
    },
  ]),
);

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
 * exploration ends with the Hall the place found, the explorer drawing.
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

/**
 * Act 2's "Objective - If each surviving investigator is at the Descent to Yoth and there is no doom
 * on it, you may advance.": the players choose the moment, so it is an offer on the act and not an
 * objective that advances by itself. It costs no action and asks for no turn, as the card names
 * neither.
 */
const mayDescend: CardAction = {
  free: true,
  condition: {
    kind: 'allOf',
    conditions: [
      eachInvestigatorIsAt(codes.descentToYoth),
      thereAre(eachInPlay({ code: codes.descentToYoth, holding: { token: 'doom', max: 0 } }), {
        min: 1,
      }),
    ],
  },
  effects: [advanceAct()],
};

const rescuedAlejandro: AbilityCondition = logSays(FORGOTTEN_AGE_STORY.rescuedAlejandro);

/**
 * Part 2's own cards as printed, entered by hand from ArkhamDB, the connection symbols read from
 * the card pictures. The Mouth of K'n-yan begins Part 2 on its other side, The Depths Beneath
 * (04206b), a card of its own here as The Winged Serpent is in Part 1. Rules are printed values,
 * keywords and:
 * - both agendas' Explore action, only for an investigator whose location has no clues; agenda 1
 *   leaves the doom on the locations as it advances and brings back the Harbinger of Valusia while
 *   the log says it is still alive (`harbingerReturns`), and agenda 2 defeats each investigator with 1 physical trauma;
 * - Vast Passages' additional action to explore there without binoculars, on that Explore action;
 * - act 1 shuffling Descent to Yoth into the exploration deck as it advances, and its scout, who
 *   without chalk puts clues on every location and loses the one they are at;
 * - act 2, which the players may advance while each of them still in the game is at Descent to Yoth
 *   with no doom on it, ending the game with R1 when the log says the investigators rescued
 *   Alejandro, else R2;
 * - Hall of Idolatry's draws for Yig's Fury and Crystal Pillars' willpower test;
 * - the supply checks of The Depths Beneath (its map action), Dark Hollow and Perilous Gulch;
 * - No Turning Back, which keeps everyone out of its location and in it until its action discards it.
 * By hand (`docs/tasks/README.md`, the recipe's first pass): Descent to Yoth's doom or draw as it
 * enters play (each investigator chooses before any choice
 * resolves, which the engine's one-by-one choices can't do yet, #2822) and its reaction.
 */
export const heartOfTheEldersPartTwoOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theLonelyCaverns,
    name: 'The Lonely Caverns',
    stage: 1,
    doom: 7,
    actions: exploreWithoutCluesHere,
    onAdvance: { keepsDoomOn: ['location'] },
    abilities: harbingerReturns(8),
  }),
  build.agenda({
    code: codes.eyesInTheDark,
    name: 'Eyes in the Dark',
    stage: 2,
    doom: { fixed: 12, perInvestigator: 1 },
    actions: exploreWithoutCluesHere,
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
        theScoutChecksForChalk,
      ),
    ],
  }),
  build.act({
    code: codes.descentIntoDark,
    name: 'Descent into Dark',
    stage: 2,
    actions: [mayDescend],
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
    actions: [
      discardFromTheTopTwoWith('map', DEPTHS_BENEATH_DECISION, `${partTwoKey}.depthsBeneath`),
    ],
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
    abilities: [darkHollowWithoutAMap],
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
    abilities: [perilousGulchWithoutRope],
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
  }),
  build.treachery({
    code: codes.noTurningBack,
    name: 'No Turning Back',
    traits: ['Hazard'],
    quantity: 3,
    limit: 'onePerLocation',
    abilities: [whenRevealed(attachHereOrNextDoor())],
    restrictions: [
      { cannot: 'moveInto', of: 'host' },
      { cannot: 'leave', of: 'host' },
    ],
    actions: [
      {
        alsoFromConnecting: true,
        effects: [
          discardSelfByTestOrSupply({
            skill: 'combat',
            supply: 'pickaxe',
            decision: NO_TURNING_BACK_DECISION,
            key: noTurningBackKey,
          }),
        ],
      },
    ],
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
  ...doomOfEztliCardDefs.filter((card) => card.code === DOOM_OF_EZTLI_CODES.harbingerOfValusia),
];

/** Card data for Heart of the Elders, Part 2; put it in the `EngineContext` to play it. */
export const heartOfTheEldersPartTwoCards: CardDb = cardDbFrom(heartOfTheEldersPartTwoCardDefs);
