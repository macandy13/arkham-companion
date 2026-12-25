import type { AddMapStep, ScenarioDefinition } from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { referenceCard } from '../reference_card';
import {
  CLOVER_CLUB,
  CLOVER_CLUB_CELLS,
  completedExtracurricularActivity,
  HOUSE_ALWAYS_WINS_CODES,
  HOUSE_ALWAYS_WINS_ID,
  HOUSE_ALWAYS_WINS_SETS,
  STRIKING_FEAR_CODES,
} from './cards';
import { theHouseAlwaysWinsResolutions } from './resolutions';
import { DUNWICH_CODES } from '../the_dunwich_legacy/encounter_sets';

const codes = HOUSE_ALWAYS_WINS_CODES;
const sets = HOUSE_ALWAYS_WINS_SETS;
const fear = STRIKING_FEAR_CODES;

/** La Bella Luna and the three rooms of the Clover Club in play from the start. */
const theClub: AddMapStep = {
  kind: 'addMap',
  mapId: CLOVER_CLUB,
  name: 'The Clover Club',
  locations: [
    { code: codes.laBellaLuna, at: CLOVER_CLUB_CELLS.laBellaLuna },
    { code: codes.cloverClubLounge, at: CLOVER_CLUB_CELLS.cloverClubLounge },
    { code: codes.cloverClubBar, at: CLOVER_CLUB_CELLS.cloverClubBar },
    { code: codes.cloverClubCardroom, at: CLOVER_CLUB_CELLS.cloverClubCardroom },
  ],
};

/**
 * The House Always Wins, The Dunwich Legacy's Scenario I-B, set up as the campaign guide
 * describes: La Bella Luna, the Clover Club Lounge, Bar and Cardroom in play with everyone at La
 * Bella Luna; the Clover Club Pit Boss in the Lounge; the Darkened Hall, Peter Clover, Dr. Francis
 * Morgan and the three Back Hall Doorways set aside, and the Hideous Abominations and Striking
 * Fear sets too. Act 2 leads to All In when this is the campaign's first scenario, to Fold once
 * Extracurricular Activity was completed, so the act deck holds that act 3. A standalone game
 * plays it as the campaign's first scenario. The reference card's skull, cultist and tablet read
 * and change the investigators' resources, which the players do by hand. The bag is the
 * campaign's (the ArkhamCards guide, `pnpm carddata:campaign dwl`).
 */
export const theHouseAlwaysWins: ScenarioDefinition = {
  id: HOUSE_ALWAYS_WINS_ID,
  chaosBag: extracurricularActivity.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theHouseAlwaysWins', {
    easyStandard: { skull: -2, cultist: -3, tablet: -2 },
    hardExpert: { skull: -3, cultist: -3, tablet: -2 },
  }),
  agendaDeck: [codes.theCloverClub, codes.undergroundMuscle, codes.chaosInTheCloverClub],
  actDeck: [codes.beginnersLuck, codes.skinGame, codes.allIn],
  setup: [
    theClub,
    { kind: 'moveInvestigators', to: codes.laBellaLuna },
    {
      kind: 'when',
      condition: completedExtracurricularActivity,
      then: [{ kind: 'replaceDeckCard', code: codes.allIn, with: codes.fold }],
    },
    { kind: 'spawn', code: codes.cloverClubPitBoss, at: codes.cloverClubLounge },
    {
      kind: 'setAside',
      codes: [
        codes.darkenedHall,
        codes.peterClover,
        codes.drFrancisMorgan,
        codes.artGallery,
        codes.vipArea,
        codes.backAlley,
        DUNWICH_CODES.conglomerationOfSpheres,
        DUNWICH_CODES.conglomerationOfSpheres,
        DUNWICH_CODES.servantOfTheLurker,
        fear.rottingRemains,
        fear.rottingRemains,
        fear.rottingRemains,
        fear.frozenInFear,
        fear.frozenInFear,
        fear.dissonantVoices,
        fear.dissonantVoices,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [sets.theHouseAlwaysWins, sets.badLuck, sets.naomisCrew, sets.rats],
    },
  ],
  resolutions: theHouseAlwaysWinsResolutions,
};
