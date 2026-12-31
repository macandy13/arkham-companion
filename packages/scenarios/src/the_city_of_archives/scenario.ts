import {
  investigatorCode,
  placeYourClues,
  scenarioId,
  type AddMapStep,
  type CardCode,
  type ScenarioDefinition,
  type SetupStep,
  byHand,
  record,
} from '@arkham/engine';
import { asRevealed, ifYouFail, referenceCard } from '../reference_card';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import {
  CITY_OF_ARCHIVES_CODES,
  CITY_OF_ARCHIVES_SETS,
  PNAKOTUS,
  SET_ASIDE_LOCATION_CELLS,
  cardCell,
} from './cards';
import { cityOfArchivesResolutions } from './resolutions';

const codes = CITY_OF_ARCHIVES_CODES;
const sets = CITY_OF_ARCHIVES_SETS;
const story = FORGOTTEN_AGE_STORY;
const setupKey = 'scenario.theCityOfArchives.setup';

/**
 * Pnakotus as the guide lays it out: the Northern Corridors on top, the Western and Eastern
 * Corridors below either side of it, the three Interview Rooms in a column on the right. The
 * investigators' room is in the middle, the other two are shuffled into the cells above and below
 * it. One row is left free on top and one below the Western Corridors for the locations act 1b puts
 * into play (`SET_ASIDE_LOCATION_CELLS`).
 */
function pnakotus(startingRoom: CardCode, otherRooms: readonly CardCode[]): AddMapStep {
  return {
    kind: 'addMap',
    mapId: PNAKOTUS,
    name: 'Pnakotus',
    locations: [
      { code: codes.northernCorridors, at: cardCell(1, 1) },
      { code: codes.westernCorridors, at: cardCell(0, 2) },
      { code: codes.easternCorridors, at: cardCell(2, 2) },
      { code: startingRoom, at: cardCell(3, 2) },
    ],
    atRandom: { codes: otherRooms, cells: [cardCell(3, 1), cardCell(3, 3)] },
  };
}

/**
 * The intro's choice. Cooperating, the investigators begin in the Arrival Chamber with a Yithian
 * Observer there (unengaged: act 1a makes it aloof) and 1 clue each; resisting, they begin in the
 * Restraining Chamber and a Yithian Observer goes to the victory display. Either is recorded in the
 * campaign log.
 */
const cooperateOrResist: SetupStep = {
  kind: 'choose',
  key: `${setupKey}.captivity`,
  options: [
    {
      key: `${setupKey}.cooperate`,
      steps: [
        record(story.cooperatedWithYithians),
        pnakotus(codes.arrivalChamber, [codes.restrainingChamber, codes.ichorFilledChamber]),
        { kind: 'moveInvestigators', to: codes.arrivalChamber },
        { kind: 'spawn', code: codes.yithianObserver, at: codes.arrivalChamber },
        { kind: 'investigatorsStartWith', clues: 1 },
      ],
    },
    {
      key: `${setupKey}.resist`,
      steps: [
        record(story.resistedCaptivity),
        pnakotus(codes.restrainingChamber, [codes.arrivalChamber, codes.ichorFilledChamber]),
        { kind: 'moveInvestigators', to: codes.restrainingChamber },
        { kind: 'victoryDisplay', codes: [codes.yithianObserver] },
      ],
    },
  ],
};

/** "Place 1 of your clues on your location." */
const yourClueHere = placeYourClues(1);

/**
 * The City of Archives, The Forgotten Age's sixth scenario, set up as the campaign guide
 * describes: the investigators set their unique [[Item]] assets and Alejandro Vela aside by hand,
 * then play in a Body of a Yithian (`investigatorBody`); the intro's choice to cooperate or resist
 * picks their starting Interview Room and what becomes of a Yithian Observer; the Halls of
 * Pnakotus join it, the five other locations, The Custodian and the Out of Body Experience
 * weaknesses wait set aside. Standalone, the bag is The Forgotten Age's campaign setup bag, as no
 * standalone setup is printed (FAQ, "Standalone Scenario Setup"). The tokens' values are played
 * from the reference card: the cultist's and elder thing's clue on your location, and by hand the
 * skull's count of the cards in your hand and the tablet's discards.
 */
export const theCityOfArchives: ScenarioDefinition = {
  id: scenarioId('the-city-of-archives'),
  chaosBag: theUntamedWilds.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theCityOfArchives', {
    easyStandard: {
      skull: null,
      cultist: { value: -2, effects: [ifYouFail(yourClueHere)] },
      tablet: -3,
      elderThing: { value: -2, effects: [ifYouFail(yourClueHere)] },
    },
    hardExpert: {
      skull: null,
      cultist: { value: -2, effects: [asRevealed([yourClueHere])] },
      tablet: -3,
      elderThing: { value: -2, effects: [asRevealed([yourClueHere])] },
    },
  }),
  agendaDeck: [codes.cityOfTheGreatRace, codes.lostMemories, codes.humanityFading],
  actDeck: [codes.exploringPnakotus, codes.restrictedAccess, codes.repossession],
  investigatorBody: investigatorCode(codes.bodyOfAYithian),
  setup: [
    byHand(`${setupKey}.setAsideItems`),
    cooperateOrResist,
    {
      kind: 'setAside',
      codes: [...(Object.keys(SET_ASIDE_LOCATION_CELLS) as CardCode[]), codes.theCustodian],
    },
    // The guide's setup leaves this out, by the designer's ruling an omission: these weaknesses
    // have a player card back, and investigators gain them only after the scenario.
    {
      kind: 'setAside',
      codes: [
        codes.outOfBodyExperience,
        codes.outOfBodyExperience,
        codes.outOfBodyExperience,
        codes.outOfBodyExperience,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.theCityOfArchives,
        sets.agentsOfYogSothoth,
        sets.lockedDoors,
        sets.chillingCold,
        sets.strikingFear,
      ],
    },
  ],
  resolutions: cityOfArchivesResolutions,
};
