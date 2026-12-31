import {
  cardSteps,
  eachInvestigator,
  keysControlled,
  logSays,
  mapId,
  scenarioDeck,
  scenarioId,
  takeDamage,
  type CountedToken,
  type ScenarioDefinition,
  type SetupStep,
  type TokenEffect,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { tidalTunnelDeck } from '../the_innsmouth_conspiracy/encounter_sets';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import {
  DEVIL_REEF_CODES,
  DEVIL_REEF_ENCOUNTER_SETS,
  DEVIL_REEF_TIDAL_TUNNELS,
  UNFATHOMABLE_DEPTHS_LOCATIONS,
  unfathomableDepthsDeck,
} from './cards';
import { devilReefResolutions } from './resolutions';

const codes = DEVIL_REEF_CODES;

/** The waters off Innsmouth: Churning Waters, the five islands and what comes up beside them. */
export const THE_REEF = mapId('devilReef');

/** Churning Waters' place: between the two rows of islands, below the middle one of the top row. */
export const CHURNING_WATERS_CELL = cardSteps(5, 4);

/**
 * The five islands' places, shuffled into them: three in a row above Churning Waters and two in a
 * row below it, set between the top ones, so the reef is about as wide as it is tall. Each island
 * keeps room for the Tidal Tunnels and Unfathomable Depths its reveal puts to its left, its right
 * and up to two below it: islands in a row stand four card steps apart and the rows leave a free
 * row on either side of Churning Waters, so none of them ever lies beside another island's, nor
 * beside Churning Waters. The guide spreads them round Churning Waters and lets the players find
 * room.
 */
export const ISLAND_CELLS = [
  ...[1, 5, 9].map((column) => cardSteps(column, 0)),
  ...[3, 7].map((column) => cardSteps(column, 6)),
];

/**
 * "First, remove 1 of each of the following locations from the game without looking at them:
 * Cyclopean Ruins, Deep One Grotto, and Temple of the Union. … Set the remaining 3 Unfathomable
 * Depths locations aside": one version of each, picked at random, into a deck of their own,
 * shuffled, so "1 random set-aside Unfathomable Depths" is its top card.
 */
const unfathomableDepths: readonly SetupStep[] = [
  ...UNFATHOMABLE_DEPTHS_LOCATIONS.map(({ versions }): SetupStep => ({
    kind: 'oneAtRandom',
    options: versions.map((version) => [
      { kind: 'scenarioDeck', deck: unfathomableDepthsDeck, codes: [version.code] },
    ]),
  })),
  { kind: 'shuffle', zone: scenarioDeck(unfathomableDepthsDeck) },
];

/**
 * "If a battle with a horrifying devil is listed under Memories Recovered, use Agenda 1a—Secrets
 * of the Sea (v.I). Otherwise, use Agenda 1a—Secrets of the Sea (v.II)": its reverse side, The
 * Terror of Devil Reef, is set aside with it.
 */
const agendaVersion: SetupStep = {
  kind: 'when',
  condition: {
    kind: 'story',
    story: {
      kind: 'listsName',
      key: INNSMOUTH_STORY.memoriesRecovered,
      name: INNSMOUTH_MEMORIES.aBattleWithAHorrifyingDevil,
    },
  },
  then: [
    { kind: 'replaceDeckCard', code: codes.secretsOfTheSeaTwo, with: codes.secretsOfTheSeaOne },
    { kind: 'setAside', codes: [codes.theTerrorOne] },
  ],
  otherwise: [{ kind: 'setAside', codes: [codes.theTerrorTwo] }],
};

/** The translation keys of the scenario's by-hand setup steps. */
const setupTexts = 'scenario.devilReef.setup';

/**
 * "Search each investigator's deck for Elina Harper and remove her from the game for the duration
 * of this scenario"; then Thomas Dawson joins an opening hand if the mission was successful, or
 * goes into a deck otherwise. The app holds no player cards, so the players do both.
 */
const playerCards: readonly SetupStep[] = [
  { kind: 'byHand', textKey: `${setupTexts}.removeElina` },
  {
    kind: 'when',
    condition: logSays(INNSMOUTH_STORY.theMissionWasSuccessful),
    then: [{ kind: 'byHand', textKey: `${setupTexts}.dawsonInHand` }],
    otherwise: [{ kind: 'byHand', textKey: `${setupTexts}.dawsonInDeck` }],
  },
];

/** "-X. X is the number of keys the investigators control" (`plus` 1 more on Hard and Expert). */
const skull = (plus: number): CountedToken => ({
  kind: 'minusX',
  x: { kind: 'sum', of: keysControlled(eachInvestigator(), { together: true }) },
  plus,
});

/** The tablet's "If [you fail and] you are not in a vehicle, take 1 damage." */
const tablet = (timing: 'failed' | 'revealed'): TokenEffect => ({
  timing,
  effects: [takeDamage(1, { ref: 'eachInvestigator', inVehicle: false, resolving: true })],
});

/**
 * Devil Reef, The Innsmouth Conspiracy's fourth scenario, set up as the campaign guide describes:
 * the purple, white and black keys set aside face up, the other four face down; Churning Waters in
 * play fully flooded, the Fishing Vessel there with every investigator in it; the five islands
 * unrevealed around it in random order, three above and two below; the three story assets set aside; one version of
 * each Unfathomable Depths in a shuffled deck of their own; the Tidal Tunnel deck of the eight
 * Tidal Tunnels; agenda 1's version by Memories Recovered; the encounter deck. Locations side by
 * side are connected (`connectsAdjacent`) and they flood (`floods`). The campaign's chaos bag is
 * the Pit of Despair's.
 */
export const devilReef: ScenarioDefinition = {
  id: scenarioId('devil-reef'),
  chaosBag: thePitOfDespair.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('devilReef', {
    easyStandard: {
      skull: skull(0),
      cultist: -2,
      tablet: { value: -3, effects: [tablet('failed')] },
      elderThing: -4,
    },
    hardExpert: {
      skull: skull(1),
      cultist: -3,
      tablet: { value: -4, effects: [tablet('revealed')] },
      elderThing: -5,
    },
  }),
  agendaDeck: [codes.secretsOfTheSeaTwo, codes.theDevilOfTheDepths],
  actDeck: [codes.reefOfMysteries],
  scenarioDecks: [tidalTunnelDeck, unfathomableDepthsDeck],
  floods: true,
  connectsAdjacent: true,
  setup: [
    ...playerCards,
    { kind: 'setAsideKeys', keys: ['purple', 'white', 'black'] },
    { kind: 'setAsideKeys', keys: ['yellow', 'green', 'red', 'blue'], faceDown: true },
    {
      kind: 'addMap',
      mapId: THE_REEF,
      name: 'Devil Reef',
      locations: [{ code: codes.churningWaters, at: CHURNING_WATERS_CELL }],
      atRandom: {
        codes: [
          codes.lonelyIsle,
          codes.hiddenCove,
          codes.waveWornIsland,
          codes.saltMarshes,
          codes.blackReef,
        ],
        cells: ISLAND_CELLS,
      },
    },
    { kind: 'flood', codes: [codes.churningWaters], level: 'full' },
    { kind: 'spawn', code: codes.fishingVessel, at: codes.churningWaters },
    { kind: 'moveInvestigators', to: codes.churningWaters, inVehicle: codes.fishingVessel },
    {
      kind: 'setAside',
      codes: [codes.waveWornIdol, codes.awakenedMantle, codes.headdressOfYhanthlei],
    },
    ...unfathomableDepths,
    { kind: 'scenarioDeck', deck: tidalTunnelDeck, codes: [...DEVIL_REEF_TIDAL_TUNNELS] },
    { kind: 'shuffle', zone: scenarioDeck(tidalTunnelDeck) },
    agendaVersion,
    {
      kind: 'buildEncounterDeck',
      sets: [...DEVIL_REEF_ENCOUNTER_SETS],
      exclude: [codes.theTerrorOne, codes.theTerrorTwo],
    },
  ],
  resolutions: devilReefResolutions,
};
