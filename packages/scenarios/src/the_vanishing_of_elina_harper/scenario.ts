import {
  nearestEnemy,
  placeDoomOn,
  placeYourClues,
  scenarioId,
  takeDamage,
  takeHorror,
  type CountedToken,
  type MapLocation,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { asRevealed, ifYouFail, referenceCard } from '../reference_card';
import { GATHERING_SETS } from '../the_gathering/cards';
import { INNSMOUTH_CODES, INNSMOUTH_SETS } from '../the_innsmouth_conspiracy/encounter_sets';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { MIDNIGHT_MASKS_SETS } from '../the_midnight_masks/cards';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import {
  beneathFindingAgentHarper,
  HUNTING_NIGHTGAUNT,
  HIDEOUTS,
  INNSMOUTH_STREETS,
  LEFT_OUT_OF_THE_MIDNIGHT_MASKS,
  leadsDeck,
  streetCell,
  SUSPECTS,
  VANISHING_OF_ELINA_HARPER_CODES,
  VANISHING_OF_ELINA_HARPER_SET,
} from './cards';
import { vanishingOfElinaHarperResolutions } from './resolutions';

const codes = VANISHING_OF_ELINA_HARPER_CODES;
const sets = INNSMOUTH_SETS;

/** The seven streets in play at the start, where the guide's layout puts them. */
export const STREETS: readonly MapLocation[] = [
  { code: codes.firstNationalGrocery, at: streetCell(1, 1) },
  { code: codes.marshRefinery, at: streetCell(3, 1) },
  { code: codes.theLittleBookshop, at: streetCell(0, 2) },
  { code: codes.innsmouthSquare, at: streetCell(2, 2) },
  { code: codes.innsmouthHarbour, at: streetCell(4, 2) },
  { code: codes.gilmanHouse, at: streetCell(1, 3) },
  { code: codes.fishStreetBridge, at: streetCell(3, 3) },
];

/** "-X. X is the current agenda number", `plus` more on Hard and Expert. */
const agendaNumber = (plus: number): CountedToken => ({
  kind: 'minusX',
  x: { kind: 'agendaNumber' },
  plus,
});

/**
 * "Randomly choose one card from each pile (one [[Suspect]] enemy and one [[Hideout]] location)
 * and place them facedown beneath the Finding Agent Harper card", then "shuffle the ten remaining
 * cards from the two piles together to form … the Leads deck".
 */
const leadsSetup: readonly SetupStep[] = [
  {
    kind: 'oneAtRandom',
    options: SUSPECTS.map(({ code }) => [
      { kind: 'scenarioDeck', deck: beneathFindingAgentHarper, codes: [code] },
    ]),
  },
  {
    kind: 'oneAtRandom',
    options: HIDEOUTS.map(({ code }) => [
      { kind: 'scenarioDeck', deck: beneathFindingAgentHarper, codes: [code] },
    ]),
  },
  {
    kind: 'scenarioDeck',
    deck: leadsDeck,
    codes: [...SUSPECTS, ...HIDEOUTS].map(({ code }) => code),
    skipPlaced: true,
  },
  { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: leadsDeck } },
];

/**
 * The Vanishing of Elina Harper, The Innsmouth Conspiracy's second scenario, set up as the
 * campaign guide describes: the seven streets in play, each investigator at Innsmouth Square; one
 * random Suspect and one random Hideout beneath Finding Agent Harper, the other ten shuffled into
 * the Leads deck; agenda 3 set aside (act 2 is simply the next act, as the accusation advances to
 * it); Elina Harper, Finding Agent Harper, both Hunting Nightgaunts and the Winged One set aside,
 * Thomas Dawson too when "a decision to stick together" is a memory recovered (agenda 1b gives him
 * out only then); the encounter deck without The Midnight Masks' Masked Hunter. The "Unspent
 * Experience" of The Pit of Despair and Puzzle Pieces is spent now, at the players' table.
 */
export const theVanishingOfElinaHarper: ScenarioDefinition = {
  id: scenarioId('the-vanishing-of-elina-harper'),
  chaosBag: thePitOfDespair.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theVanishingOfElinaHarper', {
    easyStandard: {
      skull: agendaNumber(0),
      cultist: { value: -2, effects: [ifYouFail(placeDoomOn(nearestEnemy(), 1))] },
      tablet: { value: -3, effects: [ifYouFail(takeHorror(1))] },
      elderThing: { value: -4, effects: [ifYouFail(placeYourClues(1))] },
    },
    hardExpert: {
      skull: agendaNumber(1),
      cultist: {
        value: -2,
        effects: [
          asRevealed([placeDoomOn(nearestEnemy(), 1)]),
          ifYouFail(placeDoomOn(nearestEnemy(), 1)),
        ],
      },
      tablet: { value: -3, effects: [asRevealed([takeHorror(1)]), ifYouFail(takeDamage(1))] },
      elderThing: {
        value: -4,
        effects: [asRevealed([placeYourClues(1)]), ifYouFail(placeYourClues(1))],
      },
    },
  }),
  agendaDeck: [codes.decrepitDecay, codes.growingSuspicion],
  actDeck: [codes.theSearchForAgentHarper, codes.theRescue],
  scenarioDecks: [leadsDeck, beneathFindingAgentHarper],
  setup: [
    { kind: 'byHand', textKey: 'scenario.theVanishingOfElinaHarper.setup.spendExperience' },
    { kind: 'addMap', mapId: INNSMOUTH_STREETS, name: 'Innsmouth', locations: STREETS },
    { kind: 'moveInvestigators', to: codes.innsmouthSquare },
    ...leadsSetup,
    {
      kind: 'setAside',
      codes: [
        codes.franticPursuit,
        codes.findingAgentHarper,
        codes.elinaHarper,
        INNSMOUTH_CODES.wingedOne,
        HUNTING_NIGHTGAUNT,
        HUNTING_NIGHTGAUNT,
      ],
    },
    {
      kind: 'when',
      condition: {
        kind: 'story',
        story: {
          kind: 'listsName',
          key: INNSMOUTH_STORY.memoriesRecovered,
          name: INNSMOUTH_MEMORIES.aDecisionToStickTogether,
        },
      },
      then: [{ kind: 'setAside', codes: [codes.thomasDawson] }],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        VANISHING_OF_ELINA_HARPER_SET,
        sets.agentsOfDagon,
        sets.fogOverInnsmouth,
        sets.theLocals,
        GATHERING_SETS.chillingCold,
        MIDNIGHT_MASKS_SETS.lockedDoors,
        MIDNIGHT_MASKS_SETS.nightgaunts,
        MIDNIGHT_MASKS_SETS.theMidnightMasks,
      ],
      // The Angry Mob is Finding Agent Harper's back, never an encounter card.
      exclude: [codes.angryMob, ...LEFT_OUT_OF_THE_MIDNIGHT_MASKS],
    },
  ],
  resolutions: vanishingOfElinaHarperResolutions,
};
