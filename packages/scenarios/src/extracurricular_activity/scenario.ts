import type { AddMapStep, ScenarioDefinition } from '@arkham/engine';
import { referenceCard } from '../reference_card';
import {
  UNIVERSITY,
  UNIVERSITY_CELLS,
  completedTheHouseAlwaysWins,
  EXTRACURRICULAR_ACTIVITY_CODES,
  EXTRACURRICULAR_ACTIVITY_ID,
  EXTRACURRICULAR_ACTIVITY_SETS,
} from './cards';
import { extracurricularActivityResolutions } from './resolutions';

const codes = EXTRACURRICULAR_ACTIVITY_CODES;
const sets = EXTRACURRICULAR_ACTIVITY_SETS;

/** The six buildings in play from the start, in the guide's two rows. */
const campus: AddMapStep = {
  kind: 'addMap',
  mapId: UNIVERSITY,
  name: 'Miskatonic University',
  locations: [
    { code: codes.orneLibrary, at: UNIVERSITY_CELLS.orneLibrary },
    { code: codes.miskatonicQuad, at: UNIVERSITY_CELLS.miskatonicQuad },
    { code: codes.scienceBuilding, at: UNIVERSITY_CELLS.scienceBuilding },
    { code: codes.humanitiesBuilding, at: UNIVERSITY_CELLS.humanitiesBuilding },
    { code: codes.studentUnion, at: UNIVERSITY_CELLS.studentUnion },
    { code: codes.administrationBuilding, at: UNIVERSITY_CELLS.administrationBuilding },
  ],
};

/**
 * Extracurricular Activity, The Dunwich Legacy's Scenario I-A, set up as the campaign guide
 * describes: six buildings of Miskatonic University in play with everyone at the Miskatonic
 * Quad; the Faculty Offices version that fits the campaign so far set aside (The Night is Still
 * Young when this is the first scenario, The Hour is Late once The House Always Wins was played),
 * the other one left out of the game; "Jazz" Mulligan, the Alchemical Concoction, The Experiment,
 * Professor Warren Rice, the Dormitories and the Alchemy Labs set aside. A standalone game plays it
 * as the campaign's first scenario. The reference card's skull and elder thing read the player
 * decks, which the app doesn't keep: the players discard by hand, and they decide the cultist's
 * -1 or -3 (-5) and the elder thing's X. The bag is the campaign's (the ArkhamCards guide, `pnpm
 * carddata:campaign dwl`).
 */
export const extracurricularActivity: ScenarioDefinition = {
  id: EXTRACURRICULAR_ACTIVITY_ID,
  // prettier-ignore
  chaosBag: {
    easy: ['+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'],
    standard: ['+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'],
    hard: ['0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'],
    expert: ['0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'],
  },
  referenceCode: codes.reference,
  reference: referenceCard('extracurricularActivity', {
    easyStandard: {
      skull: -1,
      cultist: null,
      elderThing: null,
    },
    hardExpert: {
      skull: -2,
      cultist: null,
      elderThing: null,
    },
  }),
  agendaDeck: [codes.quietHalls, codes.deadOfNight, codes.theBeastUnleashed],
  actDeck: [codes.afterHours, codes.ricesWhereabouts, codes.campusSafety],
  setup: [
    campus,
    { kind: 'moveInvestigators', to: codes.miskatonicQuad },
    {
      kind: 'when',
      condition: completedTheHouseAlwaysWins,
      then: [{ kind: 'setAside', codes: [codes.facultyOfficesHourIsLate] }],
      otherwise: [{ kind: 'setAside', codes: [codes.facultyOfficesNightIsYoung] }],
    },
    {
      kind: 'setAside',
      codes: [
        codes.jazzMulligan,
        codes.alchemicalConcoction,
        codes.theExperiment,
        codes.professorWarrenRice,
        codes.dormitories,
        codes.alchemyLabs,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.extracurricularActivity,
        sets.sorcery,
        sets.theBeyond,
        sets.bishopsThralls,
        sets.whippoorwills,
        sets.ancientEvils,
        sets.lockedDoors,
        sets.agentsOfYogSothoth,
      ],
    },
  ],
  resolutions: extracurricularActivityResolutions,
};
