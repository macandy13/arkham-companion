import {
  GRID_CELLS_PER_CARD,
  mapId,
  scenarioDeckName,
  scenarioId,
  type ScenarioDefinition,
} from '@arkham/engine';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { referenceCard, revealAnother } from '../reference_card';
import { DECREPIT_DOORS, SECRET_NAME_CODES, SECRET_NAME_SETS, UNKNOWN_PLACES } from './cards';
import { secretNameResolutions } from './resolutions';

const codes = SECRET_NAME_CODES;
const sets = SECRET_NAME_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** The Witch House, the scenario's map. */
export const WITCH_HOUSE = mapId('witch_house');

/** The Unknown Places deck, which Keziah's Room puts into play one place at a time. */
export const UNKNOWN_PLACES_DECK = scenarioDeckName('unknownPlaces');

/**
 * The Secret Name, The Circle Undone's third scenario, set up as the campaign guide describes:
 * the Moldy Halls with Walter Gilman's Room above them and the three Decrepit Doors around them
 * at random, each investigator in the Moldy Halls, Nahab, the Site of the Sacrifice, Keziah's
 * Room, The Black Book, Strange Geometry and Ghostly Presence set aside. The Unknown Places deck
 * hides the Witch House Ruins among its bottom four: the six other places shuffled, the Ruins
 * below them, and the bottom four shuffled again. The bag is the campaign's.
 */
export const theSecretName: ScenarioDefinition = {
  id: scenarioId('the-secret-name'),
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  referenceCode: codes.reference,
  // The skull's Extradimensional value, the cultist's discards, Nahab's attack on the tablet and
  // the elder thing's hunters are done by hand from the card's text.
  reference: referenceCard('theSecretName', {
    easyStandard: {
      skull: -1,
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: -2,
      elderThing: -3,
    },
    hardExpert: {
      skull: -2,
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: -3,
      elderThing: -4,
    },
  }),
  agendaDeck: [codes.theHermit, codes.theFamiliar, codes.theWitchLight, codes.markedForSacrifice],
  actDeck: [codes.investigatingTheWitchHouse, codes.beyondTheWitchHouse, codes.stoppingTheRitual],
  scenarioDecks: [UNKNOWN_PLACES_DECK],
  setup: [
    {
      kind: 'addMap',
      mapId: WITCH_HOUSE,
      name: 'Witch House',
      locations: [
        { code: codes.walterGilmansRoom, at: { column: oneCard, row: 0 } },
        { code: codes.moldyHalls, at: { column: oneCard, row: oneCard } },
      ],
      atRandom: {
        codes: DECREPIT_DOORS,
        cells: [
          { column: 0, row: oneCard },
          { column: 2 * oneCard, row: oneCard },
          { column: oneCard, row: 2 * oneCard },
        ],
      },
    },
    {
      kind: 'setAside',
      codes: [
        codes.nahab,
        codes.siteOfTheSacrifice,
        codes.keziahsRoom,
        codes.theBlackBook,
        codes.strangeGeometry,
        codes.strangeGeometry,
        codes.ghostlyPresence,
        codes.ghostlyPresence,
      ],
    },
    { kind: 'scenarioDeck', deck: UNKNOWN_PLACES_DECK, codes: UNKNOWN_PLACES },
    { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: UNKNOWN_PLACES_DECK } },
    { kind: 'scenarioDeck', deck: UNKNOWN_PLACES_DECK, codes: [codes.witchHouseRuins] },
    { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: UNKNOWN_PLACES_DECK }, bottom: 4 },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.theSecretName,
        sets.cityOfSins,
        sets.inexorableFate,
        sets.realmOfDeath,
        sets.witchcraft,
        sets.rats,
      ],
    },
    { kind: 'moveInvestigators', to: codes.moldyHalls },
  ],
  resolutions: secretNameResolutions,
};
