import {
  eachInPlay,
  GRID_CELLS_PER_CARD,
  keysControlled,
  mapId,
  scenarioId,
  takeDamage,
  takeHorror,
  thereAre,
  you,
  yourLocation,
  type AbilityCondition,
  type AbilityEffect,
  type CountedToken,
  type FloodedFilter,
  type GridCell,
  type ScenarioDefinition,
  type TokenEffect,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { DEVOURER_BELOW_SETS } from '../the_devourer_below/cards';
import { GATHERING_SETS } from '../the_gathering/cards';
import {
  INNSMOUTH_CODES,
  INNSMOUTH_SETS,
  tidalTunnelDeck,
} from '../the_innsmouth_conspiracy/encounter_sets';
import { amalgamRisesEngagedWithYou, PIT_OF_DESPAIR_CODES, PIT_OF_DESPAIR_SET } from './cards';
import { pitOfDespairResolutions } from './resolutions';

const codes = PIT_OF_DESPAIR_CODES;
const sets = INNSMOUTH_SETS;

/** The caves of the pit, where the Tidal Tunnels come into play beside the revealed locations. */
export const THE_PIT = mapId('pit');

/** The Unfamiliar Chamber's place: the guide's layout, with a Tidal Tunnel left, right and below it. */
export const CHAMBER_CELL: GridCell = { column: GRID_CELLS_PER_CARD, row: 0 };

/** The three places beside the Unfamiliar Chamber the setup puts Tidal Tunnels in: left, right, below. */
export const FIRST_TUNNEL_CELLS: readonly GridCell[] = [
  { column: 0, row: 0 },
  { column: 2 * GRID_CELLS_PER_CARD, row: 0 },
  { column: GRID_CELLS_PER_CARD, row: GRID_CELLS_PER_CARD },
];

/**
 * The Tidal Tunnels the setup draws its three from, each copy once ("Shuffle the remainder of the
 * Tidal Tunnel locations"): every one but the set-aside Altar to Dagon, Idol Chamber and Sealed
 * Exit.
 */
const firstTunnels = [
  codes.boneRiddenPit,
  codes.fishGraveyard,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.undergroundRiver,
  INNSMOUTH_CODES.undergroundRiver,
];

/** "Your location is flooded" (`'any'`) or at that level. */
const yourLocationIs = (flooded: FloodedFilter): AbilityCondition =>
  thereAre(eachInPlay({ typeCode: 'location', at: yourLocation(), flooded }), { min: 1 });

/**
 * The skull: "-1 (-2 instead if your location is partially flooded; -3 instead if your location is
 * fully flooded)", `base` the unflooded value: one more for a flooded location, one more again for
 * a fully flooded one.
 */
const skull = (base: number): CountedToken => ({
  kind: 'minusX',
  x: {
    kind: 'total',
    of: [
      {
        kind: 'count',
        of: eachInPlay({ typeCode: 'location', at: yourLocation(), flooded: 'any' }),
      },
      {
        kind: 'count',
        of: eachInPlay({ typeCode: 'location', at: yourLocation(), flooded: 'full' }),
      },
    ],
  },
  plus: base,
});

/** A token's "If [you fail and] `condition`, `effect`": on a failed test (Easy/Standard) or as it is revealed (Hard/Expert). */
const tokenEffect = (
  timing: 'failed' | 'revealed',
  effect: AbilityEffect,
  condition?: AbilityCondition,
): TokenEffect => ({ timing, ...(condition ? { condition } : {}), effects: [effect] });

const youControlAKey: AbilityCondition = { kind: 'valueOf', value: keysControlled(you()), min: 1 };

/** One side of the reference card, its effects on a failed test or as the token is revealed. */
const referenceSide = (skullBase: number, timing: 'failed' | 'revealed') => ({
  skull: skull(skullBase),
  cultist: { value: -2, effects: [tokenEffect(timing, takeDamage(1), yourLocationIs('any'))] },
  tablet: { value: -2, effects: [tokenEffect(timing, takeHorror(1), youControlAKey)] },
  elderThing: { value: -3, effects: [tokenEffect(timing, amalgamRisesEngagedWithYou)] },
});

/**
 * The Pit of Despair, The Innsmouth Conspiracy's first scenario, set up as the campaign guide
 * describes: the blue and green keys set aside face up, the red, yellow and purple face down and
 * shuffled (black and white aren't used), one of them on the Unfamiliar Chamber, which is revealed
 * at setup; the Unfamiliar Chamber in play with everyone there and
 * three random Tidal Tunnels left, right and below it, the rest set aside; the Altar to Dagon, Idol
 * Chamber, Sealed Exit, The Amalgam, both Blindsense and all three From the Depths set aside; the
 * encounter deck. Locations side by side are connected for the whole game
 * (`connectsAdjacent`), they flood (`floods`), and The Amalgam's out-of-play area is the depths
 * (`pursuitArea`). The bag is the campaign's for every game, standalone too.
 */
export const thePitOfDespair: ScenarioDefinition = {
  id: scenarioId('the-pit-of-despair'),
  chaosBag: {
    easy: ['+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2', ...symbols()],
    standard: ['+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4', ...symbols()],
    hard: ['0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5', ...symbols()],
    expert: ['0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8', ...symbols()],
  },
  referenceCode: codes.reference,
  reference: referenceCard('thePitOfDespair', {
    easyStandard: referenceSide(1, 'failed'),
    hardExpert: referenceSide(2, 'revealed'),
  }),
  agendaDeck: [codes.awakening, codes.theWaterRises, codes.sacrificeForTheDeep],
  actDeck: [codes.thePit, codes.theEscape],
  scenarioDecks: [tidalTunnelDeck],
  pursuitArea: 'theDepths',
  floods: true,
  connectsAdjacent: true,
  setup: [
    { kind: 'setAsideKeys', keys: ['blue', 'green'] },
    // The Unfamiliar Chamber is revealed as everyone begins there, so its key is placed now.
    {
      kind: 'setAsideKeys',
      keys: ['red', 'yellow', 'purple'],
      faceDown: true,
      oneOn: codes.unfamiliarChamber,
    },
    {
      kind: 'addMap',
      mapId: THE_PIT,
      name: 'The Pit',
      locations: [{ code: codes.unfamiliarChamber, at: CHAMBER_CELL }],
      atRandom: { codes: firstTunnels, cells: FIRST_TUNNEL_CELLS, rest: 'setAside' },
    },
    { kind: 'moveInvestigators', to: codes.unfamiliarChamber },
    {
      kind: 'setAside',
      codes: [
        codes.altarToDagon,
        codes.idolChamber,
        codes.sealedExit,
        codes.theAmalgam,
        codes.blindsense,
        codes.blindsense,
        codes.fromTheDepths,
        codes.fromTheDepths,
        codes.fromTheDepths,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        PIT_OF_DESPAIR_SET,
        sets.creaturesOfTheDeep,
        sets.risingTide,
        sets.shatteredMemories,
        DEVOURER_BELOW_SETS.agentsOfCthulhu,
        GATHERING_SETS.rats,
      ],
    },
  ],
  resolutions: pitOfDespairResolutions,
};

/**
 * The symbol tokens of every difficulty's bag: two each of skull, cultist, tablet and elder thing,
 * the auto-fail and the elder sign.
 */
function symbols() {
  return [
    'skull',
    'skull',
    'cultist',
    'cultist',
    'tablet',
    'tablet',
    'elderThing',
    'elderThing',
    'autoFail',
    'elderSign',
  ] as const;
}
