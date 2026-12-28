import {
  eachInPlay,
  explorationDeck,
  GRID_CELLS_PER_CARD,
  mapId,
  placeCluesOn,
  scenarioDeck,
  scenarioId,
  trait,
  yourLocation,
  type AddMapStep,
  type ChaosToken,
  type CountedToken,
  type EncounterSetCode,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { setAsideHarbinger } from '../the_forgotten_age/harbinger';
import { referenceCard, revealAnother } from '../reference_card';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { threadsOfFate } from '../threads_of_fate/scenario';
import { BOUNDARY_BEYOND_CODES, BOUNDARY_BEYOND_SETS } from './cards';
import { boundaryBeyondResolutions } from './resolutions';

const codes = { ...BOUNDARY_BEYOND_CODES, ...FORGOTTEN_AGE_CODES };
const sets = BOUNDARY_BEYOND_SETS;
const story = FORGOTTEN_AGE_STORY;

/** Mexico City, whose six Present-Day locations the Ancient ones of Tenochtitlán cover. */
export const MEXICO_CITY = mapId('mexico-city');

/**
 * The guide lays Mexico City out in half-card steps: Temple Ruins on top, Chapultepec Park,
 * Coyoacán, the Zócalo and the Cathedral in the middle row, Xochimilco below. A half step is two
 * grid cells (a card is three), so the middle row has a third of a card between its locations.
 */
const halfStep = 2;
const row = GRID_CELLS_PER_CARD;

const mexicoCity: AddMapStep = {
  kind: 'addMap',
  mapId: MEXICO_CITY,
  name: 'Mexico City',
  locations: [
    { code: codes.templeRuins, at: { column: 3 * halfStep, row: 0 } },
    { code: codes.chapultepecPark, at: { column: 0, row } },
    { code: codes.coyoacan, at: { column: 2 * halfStep, row } },
    { code: codes.zocalo, at: { column: 4 * halfStep, row } },
    { code: codes.metropolitanCathedral, at: { column: 6 * halfStep, row } },
    { code: codes.xochimilco, at: { column: 3 * halfStep, row: 2 * row } },
  ],
};

const setupKey = 'scenario.theBoundaryBeyond.setup';

/** Steps `then` when the log's chaos bag holds 2 or more `token`s, else `otherwise`. */
function twoOrMore(
  token: ChaosToken,
  then: readonly SetupStep[],
  otherwise: readonly SetupStep[],
): SetupStep {
  return { kind: 'when', condition: { kind: 'chaosBag', token, atLeast: 2 }, then, otherwise };
}

const gather = (...extra: EncounterSetCode[]): SetupStep[] => [
  {
    kind: 'buildEncounterDeck',
    sets: [sets.theBoundaryBeyond, sets.flux, sets.poison, ...extra],
  },
];

/**
 * The encounter sets the bag picks: with 2 or more cultist tokens the Pnakotic Brotherhood and
 * the Dark Cult; otherwise with 2 or more tablet tokens Yig's Venom and the Guardians of Time;
 * otherwise the Pnakotic Brotherhood and the Guardians of Time.
 */
const encounterDeck: SetupStep = twoOrMore(
  'cultist',
  gather(sets.pnakoticBrotherhood, sets.darkCult),
  [
    twoOrMore(
      'tablet',
      gather(sets.venom, sets.guardiansOfTime),
      gather(sets.pnakoticBrotherhood, sets.guardiansOfTime),
    ),
  ],
);

/** A by-hand line, shown when the log holds the flag `key`. */
function whenLogged(
  key: (typeof FORGOTTEN_AGE_STORY)[keyof typeof FORGOTTEN_AGE_STORY],
  textKey: string,
): SetupStep {
  return {
    kind: 'when',
    condition: { kind: 'story', story: { kind: 'flag', key, value: true } },
    then: [{ kind: 'byHand', textKey: `${setupKey}.${textKey}` }],
  };
}

/** "-1 (-3 instead if you are at an [[Ancient]] location)", or -2 and -4 on Hard and Expert. */
function ancientHere(otherwise: number, atAncient: number): CountedToken {
  return {
    kind: 'when',
    condition: {
      kind: 'countOf',
      of: eachInPlay({ at: yourLocation(), typeCode: 'location', trait: trait('Ancient') }),
      min: 1,
    },
    then: atAncient,
    otherwise,
  };
}

/** "Place 1 clue (from the token pool) on the nearest [[Ancient]] location." */
const clueOnNearestAncient = placeCluesOn(
  {
    ref: 'pick',
    among: eachInPlay({ typeCode: 'location', trait: trait('Ancient') }),
    best: { measure: { kind: 'distance' }, extreme: 'fewest' },
    chooser: 'lead',
  },
  1,
);

/**
 * The Boundary Beyond, The Forgotten Age's fourth scenario, set up as the campaign guide
 * describes: the introduction's log-driven changes to the opening hands, resources and Relic of
 * Ages as by-hand lines; Out of Gas (recorded by the drive south, the interlude that crosses off the
 * gasoline) forbids mulligans; the encounter sets by the bag's cultist and tablet tokens; Mexico
 * City's six Present-Day locations, everyone in the Zócalo (or Coyoacán, their choice, by hand);
 * the exploration deck of the twelve Ancient locations and one each of Window to Another Time,
 * Timeline Destabilization, A Tear in Time and Lost in Time; Padma Amrita, the Poisoned
 * weaknesses and the Harbinger of Valusia (with its logged damage while the log says it is still
 * alive, `setAsideHarbinger`) set aside. Act 3 and agenda 3 stay in their decks: act and agenda 2's reverse sides
 * remove the other deck, which brings both into play. Standalone, the bag is Threads of Fate's (our
 * reading: the pack prints no standalone setup), so the Pnakotic Brotherhood and the Guardians of
 * Time join the deck. The tokens' effects beyond
 * their values are played from the reference card: another token for the cultist and the tablet,
 * and by hand the doom on a [[Cultist]] enemy and the [[Serpent]]'s attack.
 */
export const theBoundaryBeyond: ScenarioDefinition = {
  id: scenarioId('the-boundary-beyond'),
  chaosBag: threadsOfFate.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theBoundaryBeyond', {
    easyStandard: {
      skull: ancientHere(-1, -3),
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: { value: null, revealsAnother: revealAnother() },
      elderThing: { value: -4, effects: [{ timing: 'failed', effects: [clueOnNearestAncient] }] },
    },
    hardExpert: {
      skull: ancientHere(-2, -4),
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: { value: null, revealsAnother: revealAnother() },
      elderThing: { value: -4, effects: [{ timing: 'revealed', effects: [clueOnNearestAncient] }] },
    },
  }),
  agendaDeck: [codes.theBoundaryBroken, codes.theBarrierIsThin, codes.timeCollapsing],
  actDeck: [codes.crossingTheThreshold, codes.pastAndPresent, codes.theReturnTrip],
  scenarioDecks: [explorationDeck],
  setup: [
    whenLogged(story.ichtacaIsInTheDark, 'twoFewerCards'),
    whenLogged(story.foundTheMissingRelic, 'swapRelic'),
    whenLogged(story.relicIsMissing, 'removeRelic'),
    whenLogged(story.rescuedAlejandro, 'twoExtraResources'),
    whenLogged(story.outOfGas, 'noMulligan'),
    mexicoCity,
    { kind: 'moveInvestigators', to: codes.zocalo },
    { kind: 'byHand', textKey: `${setupKey}.zocaloOrCoyoacan` },
    {
      kind: 'scenarioDeck',
      deck: explorationDeck,
      codes: [
        codes.temploMayorSerpents,
        codes.temploMayorWeakness,
        codes.templesOfTenochtitlanDamage,
        codes.templesOfTenochtitlanDoom,
        codes.chapultepecHillDiscard,
        codes.chapultepecHillHex,
        codes.canalsOfTenochtitlanExhausted,
        codes.canalsOfTenochtitlanResources,
        codes.lakeXochimilcoActions,
        codes.lakeXochimilcoHorror,
        codes.sacredWoodsDeck,
        codes.sacredWoodsAssets,
        codes.windowToAnotherTime,
        codes.timelineDestabilization,
        codes.aTearInTime,
        codes.lostInTime,
      ],
    },
    { kind: 'shuffle', zone: scenarioDeck(explorationDeck) },
    {
      kind: 'setAside',
      codes: [codes.padmaAmrita, codes.poisoned, codes.poisoned, codes.poisoned, codes.poisoned],
    },
    ...setAsideHarbinger(DOOM_OF_EZTLI_CODES.harbingerOfValusia),
    encounterDeck,
  ],
  resolutions: boundaryBeyondResolutions,
};
