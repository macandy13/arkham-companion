import type { AddMapStep, CardCode, ScenarioDefinition } from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { referenceCard, revealAnother } from '../reference_card';
import {
  ENGINE_CARS,
  ESSEX_COUNTY_EXPRESS_CODES,
  ESSEX_COUNTY_EXPRESS_ID,
  ESSEX_COUNTY_EXPRESS_SETS,
  TRAIN,
  TRAIN_CARS,
  TRAIN_CELLS,
} from './cards';
import { theEssexCountyExpressResolutions } from './resolutions';

const codes = ESSEX_COUNTY_EXPRESS_CODES;
const sets = ESSEX_COUNTY_EXPRESS_SETS;

/**
 * "Put one of the three Engine Car locations into play at random … Then, put six of the eight
 * Train Car locations into play at random, in a straight line to the left of the Engine Car." The
 * locations left out leave the game.
 */
const theTrain: AddMapStep = {
  kind: 'addMap',
  mapId: TRAIN,
  name: 'The Essex County Express',
  locations: [{ code: ENGINE_CARS[0], versions: ENGINE_CARS.slice(1), at: TRAIN_CELLS.engine }],
  atRandom: { codes: TRAIN_CARS, cells: TRAIN_CELLS.cars },
};

/**
 * The Essex County Express, The Dunwich Legacy's Scenario III, set up as the campaign guide
 * describes: one Engine Car and six Train Cars at random in a row, everyone in the leftmost car,
 * revealed, ignoring a Forced effect on entering it (a Dining Car's "after you reveal" still
 * resolves, by hand); the 4 copies of Across Space and Time set aside (the
 * weakness the defeated earn); a -2, -3, -4 or -5 token by difficulty for the rest of the
 * campaign. The reference card's skull reads the agenda's number; the other tokens' effects are
 * by hand. The bag is the campaign's.
 */
export const theEssexCountyExpress: ScenarioDefinition = {
  id: ESSEX_COUNTY_EXPRESS_ID,
  chaosBag: extracurricularActivity.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theEssexCountyExpress', {
    easyStandard: {
      skull: { kind: 'minusX', x: { kind: 'agendaNumber' } },
      cultist: -1,
      tablet: -2,
      elderThing: -3,
    },
    hardExpert: {
      skull: { kind: 'minusX', x: { kind: 'agendaNumber' }, plus: 1 },
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: -4,
      elderThing: -3,
    },
  }),
  agendaDeck: [
    codes.aTearInReality,
    codes.theMawWidens,
    codes.rollingBackwards,
    codes.drawnIn,
    codes.outOfTime,
  ],
  actDeck: [codes.run, codes.getTheEngineRunning],
  setup: [
    theTrain,
    { kind: 'moveInvestigators', to: { mapId: TRAIN, at: TRAIN_CELLS.leftmost } },
    {
      kind: 'setAside',
      codes: Array<CardCode>(4).fill(codes.acrossSpaceAndTime),
    },
    {
      kind: 'addChaosTokens',
      tokens: { easy: ['-2'], standard: ['-3'], hard: ['-4'], expert: ['-5'] },
      lasts: 'campaign',
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.theEssexCountyExpress,
        sets.theBeyond,
        sets.strikingFear,
        sets.ancientEvils,
        sets.darkCult,
      ],
    },
  ],
  resolutions: theEssexCountyExpressResolutions,
};
