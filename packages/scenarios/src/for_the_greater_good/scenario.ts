import {
  eachEnemy,
  GRID_CELLS_PER_CARD,
  scenarioId,
  thereAre,
  tokensOn,
  trait,
  type CardCode,
  type CountedToken,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { referenceCard, revealAnother } from '../reference_card';
import {
  GREATER_GOOD_CODES,
  GREATER_GOOD_SETS,
  MEMBERS_OF_THE_LODGE,
  SILVER_TWILIGHT_LODGE,
} from './cards';
import { greaterGoodResolutions } from './resolutions';

const codes = GREATER_GOOD_CODES;
const sets = GREATER_GOOD_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** Each [[Cultist]] enemy in play. */
const cultistEnemies = eachEnemy({ trait: trait('Cultist') });

/** The doom on each [[Cultist]] enemy in play, which the skull counts. */
const cultistDoom = tokensOn(cultistEnemies, 'doom');

/** The skull's "-X. X is the highest number of doom on a [[Cultist]] enemy in play." (Easy/Standard). */
const highestCultistDoom: CountedToken = {
  kind: 'minusX',
  x: { kind: 'highest', of: cultistDoom },
};

/** The skull's "-X. X is the total number of doom among [[Cultist]] enemies in play." (Hard/Expert). */
const totalCultistDoom: CountedToken = { kind: 'minusX', x: { kind: 'sum', of: cultistDoom } };

/** The versions of the three locations at the Lodge's front the log picks between. */
interface Entrance {
  gates: CardCode;
  lobby: CardCode;
  cellar: CardCode;
}

/**
 * The Lodge Gates, the Lobby and the Lodge Cellar of one version above the Lounge and the Lodge
 * Catacombs, as the guide's location placement lays them out; the Library, the Vault and the
 * Sanctum locations come into play later (`LATER_CELLS`).
 */
function theLodge({ gates, lobby, cellar }: Entrance): SetupStep {
  return {
    kind: 'addMap',
    mapId: SILVER_TWILIGHT_LODGE,
    name: 'Silver Twilight Lodge',
    locations: [
      { code: gates, at: { column: oneCard, row: 0 } },
      { code: lobby, at: { column: 0, row: oneCard } },
      { code: cellar, at: { column: 2 * oneCard, row: oneCard } },
      { code: codes.lounge, at: { column: 0, row: 2 * oneCard } },
      { code: codes.lodgeCatacombs, at: { column: 2 * oneCard, row: 2 * oneCard } },
    ],
  };
}

/** The sets the encounter deck is built from, whichever cards the log removes from them. */
const ENCOUNTER_SETS = [
  sets.forTheGreaterGood,
  sets.cityOfSins,
  sets.silverTwilightLodge,
  sets.ancientEvils,
  sets.darkCult,
  sets.lockedDoors,
];

/**
 * Members of the Lodge: Warm Welcome as act 1, the versions "We've Been Expecting You" of the
 * Lodge's front, and without the 3 Acolytes, the Wizard of the Order, both Knights of the Inner
 * Circle and the Cell Keeper (every copy of each, so `exclude` removes them all), nor Nathan
 * Wick's Indoctrination side, which is his set-aside card turned over.
 */
const asMembers: readonly SetupStep[] = [
  { kind: 'replaceDeckCard', code: codes.infiltratingTheLodge, with: codes.warmWelcome },
  theLodge({
    gates: codes.lodgeGatesExpected,
    lobby: codes.lobbyExpected,
    cellar: codes.lodgeCellarExpected,
  }),
  {
    kind: 'buildEncounterDeck',
    sets: ENCOUNTER_SETS,
    exclude: [
      codes.acolyte,
      codes.wizardOfTheOrder,
      codes.knightOfTheInnerCircle,
      codes.cellKeeper,
      codes.nathanWickIndoctrination,
    ],
  },
  { kind: 'moveInvestigators', to: codes.lodgeGatesExpected },
];

/**
 * Everyone else: Infiltrating the Lodge as act 1, the "Members Only" versions, and without the 3
 * Lodge Neophytes, the Keeper of Secrets, both Knights of the Outer Void and the Lodge Jailor, nor
 * Nathan Wick's other side.
 */
const asIntruders: readonly SetupStep[] = [
  theLodge({
    gates: codes.lodgeGatesMembersOnly,
    lobby: codes.lobbyMembersOnly,
    cellar: codes.lodgeCellarMembersOnly,
  }),
  {
    kind: 'buildEncounterDeck',
    sets: ENCOUNTER_SETS,
    exclude: [
      codes.lodgeNeophyte,
      codes.keeperOfSecrets,
      codes.knightOfTheOuterVoid,
      codes.lodgeJailor,
      codes.nathanWickIndoctrination,
    ],
  },
  { kind: 'moveInvestigators', to: codes.lodgeGatesMembersOnly },
];

/**
 * For the Greater Good, The Circle Undone's fifth scenario, set up as the campaign guide
 * describes. The campaign log decides the Lodge's welcome: members of the Lodge get act 1
 * Warm Welcome, the expecting versions of the Lodge Gates, Lobby and Lodge Cellar and a deck
 * without the Lodge's enemies for intruders; anyone else the other act 1, the Members Only
 * versions and a deck without those for members. A standalone game has no log and plays as
 * intruders. The Library, Vault, Inner Sanctum, both Sanctum Doorways, the Puzzle Box, the
 * Summoned Beast, August Lindquist and Nathan Wick are set aside, and so are the four keys. Each
 * investigator begins at the Lodge Gates of their version. The bag is the campaign's.
 */
export const forTheGreaterGood: ScenarioDefinition = {
  id: scenarioId('for-the-greater-good'),
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  referenceCode: codes.reference,
  // The tablet's and elder thing's doom on the Cultist enemies is moved by hand from the card's
  // text, and so is the Hard/Expert elder thing's extra token when no Cultist enemy has doom.
  reference: referenceCard('forTheGreaterGood', {
    easyStandard: {
      skull: highestCultistDoom,
      cultist: { value: -2, revealsAnother: revealAnother() },
      tablet: -3,
      elderThing: -3,
    },
    hardExpert: {
      skull: totalCultistDoom,
      cultist: { value: -2, revealsAnother: revealAnother() },
      tablet: { value: -3, revealsAnother: revealAnother(thereAre(cultistEnemies, { max: 0 })) },
      elderThing: -3,
    },
  }),
  agendaDeck: [codes.theHierophant, codes.endsAndMeans],
  actDeck: [codes.infiltratingTheLodge, codes.obtainingTheDevice, codes.theFourKeys],
  setup: [
    { kind: 'when', condition: MEMBERS_OF_THE_LODGE, then: asMembers, otherwise: asIntruders },
    {
      kind: 'setAside',
      codes: [
        codes.library,
        codes.vault,
        codes.innerSanctum,
        codes.ceremonyRoom,
        codes.holdingCells,
        codes.puzzleBox,
        codes.summonedBeast,
        codes.augustLindquist,
        codes.nathanWick,
      ],
    },
    { kind: 'setAsideKeys', keys: ['skull', 'cultist', 'tablet', 'elderThing'] },
  ],
  resolutions: greaterGoodResolutions,
};
