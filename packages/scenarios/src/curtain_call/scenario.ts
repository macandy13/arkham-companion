import {
  GRID_CELLS_PER_CARD,
  placeTokens,
  scenarioId,
  statOf,
  takeHorror,
  tokensOn,
  you,
  yourLocation,
  type AbilityCondition,
  type CountedToken,
  type GridCell,
  type ScenarioDefinition,
  type TokenEffect,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { CARCOSA_SETS } from '../the_path_to_carcosa/encounter_sets';
import { GATHERING_SETS } from '../the_gathering/cards';
import { CURTAIN_CALL_CODES, CURTAIN_CALL_SET, THE_WARD_THEATRE } from './cards';
import { curtainCallResolutions } from './resolutions';

const codes = CURTAIN_CALL_CODES;
const step = GRID_CELLS_PER_CARD;

/**
 * Where the guide's layout puts the four halls: the Lobby, Theatre and Backstage in a row, the
 * Balcony above the Theatre. The doorways come into play later without a place of their own, and
 * the map puts each beside the hall it connects to (left and above the Lobby, right and below
 * Backstage are free for them).
 */
export const WARD_THEATRE_CELLS = {
  lobby: { column: 0, row: step },
  theatre: { column: step, row: step },
  backstage: { column: 2 * step, row: step },
  balcony: { column: step, row: 0 },
} as const satisfies Record<string, GridCell>;

/** "If your location has at least 1 horror on it". */
const horrorOnYourLocation: AbilityCondition = {
  kind: 'valueOf',
  value: tokensOn(yourLocation(), 'horror'),
  min: 1,
};

/**
 * The cultist's, tablet's and elder thing's shared effect: "If your location has at least 1 horror
 * on it, take 1 horror (from the token pool). If your location has no horror on it, place 1 horror
 * on it instead." It has no "if you fail", so it resolves as the token is revealed.
 */
const spreadingHorror: readonly TokenEffect[] = [
  { timing: 'revealed', condition: horrorOnYourLocation, effects: [takeHorror(1)] },
  {
    timing: 'revealed',
    condition: { kind: 'not', condition: horrorOnYourLocation },
    effects: [placeTokens(yourLocation(), 'horror', 1)],
  },
];

/** Easy/Standard skull: "-1 (-3 instead if you have 3 or more horror on you)". */
const easySkull: CountedToken = {
  kind: 'when',
  condition: { kind: 'valueOf', value: statOf(you(), 'horror'), min: 3 },
  then: -3,
  otherwise: -1,
};

/** Hard/Expert skull: "-X, where X is the amount of horror on you. (If you have no horror on you, X is 1.)" */
const hardSkull: CountedToken = {
  kind: 'minusX',
  x: { kind: 'sum', of: statOf(you(), 'horror') },
  min: 1,
};

/**
 * Curtain Call, The Path to Carcosa's first scenario, set up as the campaign guide describes: the
 * Theatre, Lobby, Balcony and Backstage in play with everyone in the Theatre; The Man in the Pallid
 * Mask, the Royal Emissary and the six doorways set aside; the act deck built with one of the three
 * act 2 versions at random, the other two left out unseen; the encounter deck. Lola Hayes begins
 * Backstage instead, which the players do by hand. The bag is the campaign's for every game,
 * standalone too.
 */
export const curtainCall: ScenarioDefinition = {
  id: scenarioId('curtain-call'),
  // prettier-ignore
  chaosBag: {
    easy: ['+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2', 'skull', 'skull', 'skull', 'autoFail', 'elderSign'],
    standard: ['+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4', 'skull', 'skull', 'skull', 'autoFail', 'elderSign'],
    hard: ['0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5', 'skull', 'skull', 'skull', 'autoFail', 'elderSign'],
    expert: ['0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8', 'skull', 'skull', 'skull', 'autoFail', 'elderSign'],
  },
  referenceCode: codes.reference,
  reference: referenceCard('curtainCall', {
    easyStandard: {
      skull: easySkull,
      cultist: { value: -4, effects: spreadingHorror },
      tablet: { value: -4, effects: spreadingHorror },
      elderThing: { value: -4, effects: spreadingHorror },
    },
    hardExpert: {
      skull: hardSkull,
      cultist: { value: -5, effects: spreadingHorror },
      tablet: { value: -5, effects: spreadingHorror },
      elderThing: { value: -5, effects: spreadingHorror },
    },
  }),
  agendaDeck: [codes.theThirdAct, codes.encore],
  actDeck: [codes.awakening, codes.theStrangerACityAflame, codes.curtainCall],
  setup: [
    {
      kind: 'oneAtRandom',
      options: [
        [],
        [
          {
            kind: 'replaceDeckCard',
            code: codes.theStrangerACityAflame,
            with: codes.theStrangerThePathIsMine,
          },
        ],
        [
          {
            kind: 'replaceDeckCard',
            code: codes.theStrangerACityAflame,
            with: codes.theStrangerTheShoresOfHali,
          },
        ],
      ],
    },
    {
      kind: 'addMap',
      mapId: THE_WARD_THEATRE,
      name: 'The Ward Theatre',
      locations: [
        { code: codes.theatre, at: WARD_THEATRE_CELLS.theatre },
        { code: codes.lobby, at: WARD_THEATRE_CELLS.lobby },
        { code: codes.balcony, at: WARD_THEATRE_CELLS.balcony },
        { code: codes.backstage, at: WARD_THEATRE_CELLS.backstage },
      ],
    },
    { kind: 'moveInvestigators', to: codes.theatre },
    {
      kind: 'setAside',
      codes: [
        codes.theManInThePallidMask,
        codes.royalEmissary,
        codes.lightingBox,
        codes.boxOffice,
        codes.greenRoom,
        codes.dressingRoom,
        codes.rehearsalRoom,
        codes.trapRoom,
      ],
    },
    { kind: 'byHand', textKey: 'scenario.curtainCall.setup.lolaHayes' },
    {
      kind: 'buildEncounterDeck',
      sets: [
        CURTAIN_CALL_SET,
        CARCOSA_SETS.evilPortents,
        CARCOSA_SETS.delusions,
        CARCOSA_SETS.hauntings,
        CARCOSA_SETS.cultOfTheYellowSign,
        GATHERING_SETS.strikingFear,
        GATHERING_SETS.rats,
      ],
    },
  ],
  resolutions: curtainCallResolutions,
};
