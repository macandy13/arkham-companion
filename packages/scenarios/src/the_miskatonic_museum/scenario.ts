import {
  eachInPlay,
  yourLocation,
  type AddMapStep,
  type CountedToken,
  type ScenarioDefinition,
} from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { referenceCard } from '../reference_card';
import {
  EXHIBIT_DECK,
  EXHIBIT_HALLS,
  MISKATONIC_MUSEUM_CODES,
  MISKATONIC_MUSEUM_ID,
  MISKATONIC_MUSEUM_SETS,
  MUSEUM,
  MUSEUM_CELLS,
} from './cards';
import { theMiskatonicMuseumResolutions } from './resolutions';

const codes = MISKATONIC_MUSEUM_CODES;
const sets = MISKATONIC_MUSEUM_SETS;

/**
 * The Museum Entrance and the Museum Halls, and one of the two Administration Offices and one of
 * the two Security Offices at random, the other versions out of the game. The Museum Halls are
 * connected to each Exhibit Hall by their text, an edge that counts once the Exhibit Hall is in
 * play.
 */
const theMuseum: AddMapStep = {
  kind: 'addMap',
  mapId: MUSEUM,
  name: 'The Miskatonic Museum',
  locations: [
    { code: codes.museumEntrance, at: MUSEUM_CELLS.museumEntrance },
    { code: codes.museumHalls, at: MUSEUM_CELLS.museumHalls },
    {
      code: codes.securityOffice,
      versions: [codes.securityOfficeLookingAtExhibits],
      at: MUSEUM_CELLS.securityOffice,
    },
    {
      code: codes.administrationOffice,
      versions: [codes.administrationOfficeCardsInHand],
      at: MUSEUM_CELLS.administrationOffice,
    },
  ],
  connections: EXHIBIT_HALLS.map((hall) => ({ from: codes.museumHalls, to: hall })),
};

/** "-1 (-3 instead if Hunting Horror is at your location)", or -2 and -4 on Hard and Expert. */
function huntingHorrorHere(otherwise: number, withHorror: number): CountedToken {
  return {
    kind: 'when',
    condition: {
      kind: 'countOf',
      of: eachInPlay({ code: codes.huntingHorror, at: yourLocation() }),
      min: 1,
    },
    then: withHorror,
    otherwise,
  };
}

/**
 * The Miskatonic Museum, The Dunwich Legacy's Scenario II, set up as the campaign guide describes:
 * the museum with everyone at the Museum Entrance; the Exhibit deck of the six Exhibit Halls,
 * unrevealed side up, with the Restricted Hall among its bottom three (a `shuffle` with `bottom`);
 * Harold Walsted, Adam Lynch, The Necronomicon, Shadow-spawned and Breaking and Entering (the act
 * 2a the broken door leads to) set aside; Hunting Horror in the encounter deck. Whether Dr. Armitage
 * was kidnapped only picks the introduction to read. The reference card's skull reads where
 * Hunting Horror is; the other tokens' effects are by hand. The bag is the campaign's.
 */
export const theMiskatonicMuseum: ScenarioDefinition = {
  id: MISKATONIC_MUSEUM_ID,
  chaosBag: extracurricularActivity.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theMiskatonicMuseum', {
    easyStandard: { skull: huntingHorrorHere(-1, -3), cultist: -1, tablet: -2, elderThing: -3 },
    hardExpert: { skull: huntingHorrorHere(-2, -4), cultist: -3, tablet: -4, elderThing: -5 },
  }),
  agendaDeck: [codes.restrictedAccess, codes.shadowsDeepen, codes.inEveryShadow],
  actDeck: [codes.findingAWayInside, codes.nightAtTheMuseum, codes.searchingForTheTome],
  scenarioDecks: [EXHIBIT_DECK],
  setup: [
    // The Exhibit deck comes first: the map's edges to the Exhibit Halls name cards already placed.
    {
      kind: 'scenarioDeck',
      deck: EXHIBIT_DECK,
      codes: EXHIBIT_HALLS.filter((hall) => hall !== codes.restrictedHall),
    },
    { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: EXHIBIT_DECK } },
    { kind: 'scenarioDeck', deck: EXHIBIT_DECK, codes: [codes.restrictedHall] },
    { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: EXHIBIT_DECK }, bottom: 3 },
    theMuseum,
    { kind: 'moveInvestigators', to: codes.museumEntrance },
    {
      kind: 'setAside',
      codes: [
        codes.haroldWalsted,
        codes.adamLynch,
        codes.theNecronomicon,
        codes.shadowSpawned,
        codes.breakingAndEntering,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.theMiskatonicMuseum,
        sets.badLuck,
        sets.sorcery,
        sets.theBeyond,
        sets.chillingCold,
        sets.lockedDoors,
      ],
    },
  ],
  resolutions: theMiskatonicMuseumResolutions,
};
