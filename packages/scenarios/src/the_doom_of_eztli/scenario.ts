import {
  eachInPlay,
  tokensOn,
  explorationDeck,
  GRID_CELLS_PER_CARD,
  mapId,
  placeDoomOn,
  scenarioDeck,
  scenarioId,
  yourLocation,
  type AddMapStep,
  type CountedToken,
  type ScenarioDefinition,
  type SetupStep,
  byHand,
} from '@arkham/engine';
import { ifYouFail, referenceCard } from '../reference_card';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import { STANDALONE_BAGS } from '../the_forgotten_age/standalone_bags';
import { DOOM_OF_EZTLI_CODES, DOOM_OF_EZTLI_SETS } from './cards';
import { doomOfEztliResolutions } from './resolutions';

const codes = { ...DOOM_OF_EZTLI_CODES, ...FORGOTTEN_AGE_CODES };
const sets = DOOM_OF_EZTLI_SETS;

/** The temple ruins the investigators explore, entered through the Entryway. */
export const TEMPLE_RUINS = mapId('temple-ruins');

/**
 * The Entryway alone, in the top row's middle: the explored chambers spread beside and below it,
 * where the players put each one. Turn Back Time sets up the same ruins.
 */
export const templeRuins: AddMapStep = {
  kind: 'addMap',
  mapId: TEMPLE_RUINS,
  name: 'Temple Ruins',
  locations: [{ code: codes.entryway, at: { column: 2 * GRID_CELLS_PER_CARD, row: 0 } }],
};

const exploration = scenarioDeck(explorationDeck);

/**
 * The exploration deck both visits to the ruins build: the five single-sided [[Ancient]] locations
 * and one copy each of Ill Omen, Deep Dark, Final Mistake, Entombed and Crypt Chill.
 */
export const templeExplorationDeck: SetupStep = {
  kind: 'scenarioDeck',
  deck: explorationDeck,
  codes: [
    codes.ancientHall,
    codes.grandChamber,
    codes.burialPit,
    codes.undergroundRuins,
    codes.secretPassage,
    codes.illOmen,
    codes.deepDark,
    codes.finalMistake,
    codes.entombed,
    codes.cryptChill,
  ],
};

/** "-X. X is the number of locations with doom on them" (Easy/Standard), as Turn Back Time's skull reads too. */
export const minusLocationsWithDoom: CountedToken = {
  kind: 'minusX',
  x: {
    kind: 'count',
    of: eachInPlay({ typeCode: 'location', holding: { token: 'doom', min: 1 } }),
  },
};

/** "-X. X is the total number of doom on locations in play" (Hard/Expert). */
export const minusDoomOnLocations: CountedToken = {
  kind: 'minusX',
  x: { kind: 'sum', of: tokensOn(eachInPlay({ typeCode: 'location' }), 'doom') },
};

/** "-1 (-3 instead if there is doom on your location)", or -2 and -4 on Hard and Expert. */
function doomHere(otherwise: number, withDoom: number): CountedToken {
  return {
    kind: 'when',
    condition: {
      kind: 'countOf',
      of: eachInPlay({
        at: yourLocation(),
        typeCode: 'location',
        holding: { token: 'doom', min: 1 },
      }),
      min: 1,
    },
    then: withDoom,
    otherwise,
  };
}

/**
 * The Doom of Eztli, The Forgotten Age's second scenario, set up as the campaign guide describes:
 * the Entryway, where everyone begins; the exploration deck of the five single-sided [[Ancient]]
 * locations and one copy each of Ill Omen, Deep Dark, Final Mistake, Entombed and Crypt Chill,
 * which the investigators explore with the acts' action; the Harbinger of Valusia, the Chamber of
 * Time, the Relic of Ages and the four Poisoned weaknesses set aside. By hand: the introduction the
 * log chooses, Restless Nights' Low on Rations (3 fewer resources) and returning a Poisoned
 * weakness already in a deck to the box, and everything its cards' doc comments list. Standalone
 * the bag is the guide's (`STANDALONE_BAGS`).
 */
export const theDoomOfEztli: ScenarioDefinition = {
  id: scenarioId('the-doom-of-eztli'),
  chaosBag: STANDALONE_BAGS.eztli,
  standaloneWithoutSupplies: true,
  referenceCode: codes.reference,
  reference: referenceCard('theDoomOfEztli', {
    easyStandard: {
      skull: doomHere(-1, -3),
      cultist: minusLocationsWithDoom,
      tablet: minusLocationsWithDoom,
      elderThing: {
        value: null,
        revealsAnother: {},
        effects: [ifYouFail(placeDoomOn(yourLocation(), 1))],
      },
    },
    hardExpert: {
      skull: doomHere(-2, -4),
      cultist: minusDoomOnLocations,
      tablet: minusDoomOnLocations,
      elderThing: {
        value: null,
        revealsAnother: {},
        effects: [{ timing: 'revealed', effects: [placeDoomOn(yourLocation(), 1)] }],
      },
    },
  }),
  agendaDeck: [codes.somethingStirs, codes.theTempleWarden],
  actDeck: [codes.intoTheRuins, codes.magicAndScience, codes.escapeTheRuins],
  scenarioDecks: [explorationDeck],
  setup: [
    templeRuins,
    { kind: 'moveInvestigators', to: codes.entryway },
    templeExplorationDeck,
    { kind: 'shuffle', zone: exploration },
    {
      kind: 'setAside',
      codes: [
        codes.harbingerOfValusia,
        codes.chamberOfTime,
        codes.relicOfAges,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.eztli,
        sets.agentsOfYig,
        sets.venom,
        sets.flux,
        sets.traps,
        sets.ruins,
        sets.poison,
        sets.chillingCold,
      ],
    },
    byHand('scenario.theDoomOfEztli.setup.fromTheLog'),
  ],
  resolutions: doomOfEztliResolutions,
};
