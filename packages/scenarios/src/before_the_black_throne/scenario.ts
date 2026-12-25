import {
  GRID_CELLS_PER_CARD,
  cosmosDeck,
  mapId,
  scenarioId,
  trait,
  type GridCell,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { ifYouFail, referenceCard, revealAnother, searchForEnemyAndDraw } from '../reference_card';
import { BLACK_THRONE_CODES, BLACK_THRONE_SETS } from './cards';
import { blackThroneResolutions } from './resolutions';

const codes = BLACK_THRONE_CODES;
const sets = BLACK_THRONE_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** The Cosmos, the scenario's map. */
export const COSMOS_MAP = mapId('cosmos');

/** A position of the guide's "Location Placement" grid, in whole cards from its top left. */
const at = (column: number, row: number): GridCell => ({
  column: column * oneCard,
  row: row * oneCard,
});

/** The two positions of "Setup / Act 1" that take the Hideous Palace and the Cosmos's top card. */
const PALACE_CELLS = [at(2, 0), at(2, 2)] as const;

/** The positions of "Setup / Act 1" that hold empty space. */
const EMPTY_SPACE = [at(0, 0), at(1, 0), at(1, 1), at(2, 1), at(0, 2), at(1, 2)];

/** The Cosmos's double-sided locations, every copy, before setup shuffles them. */
const COSMOS_LOCATIONS = [
  ...Array.from({ length: 3 }, () => codes.dancersMist),
  ...Array.from({ length: 3 }, () => codes.flightIntoOblivion),
  ...Array.from({ length: 3 }, () => codes.infinityOfDarkness),
  codes.cosmicGate,
  ...Array.from({ length: 2 }, () => codes.pathwayIntoVoid),
];

/**
 * "Setup / Act 1": the Cosmic Ingress in the middle row, the Hideous Palace in one of the two
 * Cosmos positions and the Cosmos's top card in the other, empty space in the rest.
 */
function act1Map(palace: GridCell, cosmosTop: GridCell): SetupStep {
  return {
    kind: 'addMap',
    mapId: COSMOS_MAP,
    name: 'The Cosmos',
    locations: [
      { code: codes.cosmicIngress, faceUp: true, at: at(0, 1) },
      { code: codes.hideousPalace, at: palace },
    ],
    fromDeck: { deck: cosmosDeck, cells: [cosmosTop] },
    emptySpace: EMPTY_SPACE,
  };
}

/** Translation key prefix of the setup steps the players do by hand. */
const setupKeyPrefix = 'scenario.beforeTheBlackThrone.setup';

/**
 * Before the Black Throne, The Circle Undone's last scenario, set up as the campaign guide
 * describes: the Court of the Great Old Ones, The Black Throne and the Piper of Azathoth set
 * aside; the other locations shuffled into the Cosmos; the Hideous Palace and the Cosmos's top
 * card shuffled into the two Cosmos positions of "Setup / Act 1", so no one can tell which is
 * which (a `oneAtRandom` swaps their cells); empty space around the Cosmic Ingress, where
 * everyone begins; Azathoth next to the agenda deck. The table lays the empty space's cards and
 * the reference card's resources. The bag is the campaign's.
 */
export const beforeTheBlackThrone: ScenarioDefinition = {
  id: scenarioId('before-the-black-throne'),
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  referenceCode: codes.reference,
  // The skull's X (half the doom on Azathoth) and the tablet's and elder thing's effects on
  // Azathoth are by hand from the card's text.
  reference: referenceCard('beforeTheBlackThrone', {
    easyStandard: {
      skull: null,
      cultist: {
        value: null,
        revealsAnother: revealAnother(),
        effects: [ifYouFail(...searchForEnemyAndDraw(trait('Cultist')))],
      },
      tablet: -2,
      elderThing: -4,
    },
    hardExpert: {
      skull: null,
      cultist: {
        value: null,
        revealsAnother: revealAnother(),
        effects: [ifYouFail(...searchForEnemyAndDraw(trait('Cultist')))],
      },
      tablet: -3,
      elderThing: -6,
    },
  }),
  agendaDeck: [codes.wheelOfFortune, codes.itAwaits, codes.theFinalCountdown],
  actDeck: [codes.theCosmosBeckons, codes.inAzathothsDomain, codes.whatMustBeDone],
  setup: [
    {
      kind: 'setAside',
      codes: [codes.courtOfTheGreatOldOnes, codes.theBlackThrone, codes.piperOfAzathoth],
    },
    { kind: 'scenarioDeck', deck: cosmosDeck, codes: COSMOS_LOCATIONS },
    { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: cosmosDeck } },
    {
      kind: 'oneAtRandom',
      options: [
        [act1Map(PALACE_CELLS[0], PALACE_CELLS[1])],
        [act1Map(PALACE_CELLS[1], PALACE_CELLS[0])],
      ],
    },
    { kind: 'nextToDeck', code: codes.azathoth, deck: 'agenda' },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.beforeTheBlackThrone,
        sets.agentsOfAzathoth,
        sets.inexorableFate,
        sets.ancientEvils,
        sets.darkCult,
      ],
    },
    { kind: 'moveInvestigators', to: codes.cosmicIngress },
    { kind: 'byHand', textKey: `${setupKeyPrefix}.emptySpace` },
    { kind: 'byHand', textKey: `${setupKeyPrefix}.pathWinds` },
  ],
  resolutions: blackThroneResolutions,
};
