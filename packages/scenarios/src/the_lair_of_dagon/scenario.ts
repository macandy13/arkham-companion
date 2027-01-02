import {
  addChaosToken,
  keysSpent,
  placeYourKeysOn,
  scenarioId,
  takeDamage,
  yourLocation,
  type CountedToken,
  type ScenarioDefinition,
  type SetupCondition,
  type SetupStep,
} from '@arkham/engine';
import { asRevealed, ifYouFail, referenceCard, revealAnother } from '../reference_card';
import { INNSMOUTH_CODES } from '../the_innsmouth_conspiracy/encounter_sets';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY, recovered } from '../the_innsmouth_conspiracy/story';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import { SUSPECTS, VANISHING_OF_ELINA_HARPER_CODES } from '../the_vanishing_of_elina_harper/cards';
import {
  HALL_CELLS,
  LAIR_OF_DAGON_CODES,
  LAIR_OF_DAGON_ENCOUNTER_SETS,
  ORDER_HALL,
  TIDAL_TUNNELS,
} from './cards';
import { lairOfDagonResolutions } from './resolutions';

const codes = LAIR_OF_DAGON_CODES;
const memories = INNSMOUTH_MEMORIES;

/** The translation keys of the scenario's setup questions and by-hand steps. */
const setupTexts = 'scenario.theLairOfDagon.setup';

/** At least `count` memories are listed under "Memories Recovered". */
const atLeastMemories = (count: number): SetupCondition => ({
  kind: 'story',
  story: { kind: 'atLeastNames', key: INNSMOUTH_STORY.memoriesRecovered, count },
});

/**
 * "Check the 'Memories Recovered' section": 4 or fewer add 5 [bless] tokens, 5 to 7 add 2 [curse]
 * tokens, 8 or more add 5 [curse] tokens.
 */
const memoriesTokens: SetupStep = {
  kind: 'when',
  condition: atLeastMemories(8),
  then: [{ kind: 'addChaosTokens', tokens: Array(5).fill('curse') }],
  otherwise: [
    {
      kind: 'when',
      condition: atLeastMemories(5),
      then: [{ kind: 'addChaosTokens', tokens: ['curse', 'curse'] }],
      otherwise: [{ kind: 'addChaosTokens', tokens: Array(5).fill('bless') }],
    },
  ],
};

/**
 * "If a jailbreak is listed …: Search the collection for the [[Suspect]] enemy underlined under
 * 'Possible Suspects' and set it aside": the log doesn't keep which Suspect is underlined, so the
 * players say.
 */
const theUnderlinedSuspect: SetupStep = {
  kind: 'when',
  condition: recovered(memories.aJailbreak),
  then: [
    {
      kind: 'choose',
      key: `${setupTexts}.suspect.question`,
      options: SUSPECTS.map(({ name, code }) => ({
        key: `${setupTexts}.suspect.${name}`,
        steps: [{ kind: 'setAside', codes: [code] }],
      })),
    },
  ],
};

/** Agenda 1a v. I with "an encounter with a secret cult", v. II without. */
const theInitiation: SetupStep = {
  kind: 'when',
  condition: recovered(memories.anEncounterWithASecretCult),
  then: [],
  otherwise: [
    { kind: 'replaceDeckCard', code: codes.theInitiationOne, with: codes.theInitiationTwo },
  ],
};

/**
 * With "a decision to stick together", Thomas Dawson under any investigator's control (by hand)
 * and agenda 2a v. I; without, Dawson set aside and agenda 2a v. II.
 */
const agentDawson: SetupStep = {
  kind: 'when',
  condition: recovered(memories.aDecisionToStickTogether),
  then: [{ kind: 'byHand', textKey: `${setupTexts}.dawson` }],
  otherwise: [
    { kind: 'setAside', codes: [VANISHING_OF_ELINA_HARPER_CODES.thomasDawson] },
    { kind: 'replaceDeckCard', code: codes.whatLurksBelowOne, with: codes.whatLurksBelowTwo },
  ],
};

/**
 * The hall as the guide lays it out: the Grand Entryway, the Foul Corridors and the Third Floor
 * Hall in the middle column, the two First Floor Halls either side of the Grand Entryway and the
 * two Second Floor Halls either side of the Foul Corridors, each pair in random order.
 */
const theHall: SetupStep = {
  kind: 'oneAtRandom',
  options: (
    [
      [codes.hallOfLoyalty, codes.hallOfRebirth],
      [codes.hallOfRebirth, codes.hallOfLoyalty],
    ] as const
  ).map(([left, right]): SetupStep[] => [
    {
      kind: 'addMap',
      mapId: ORDER_HALL,
      name: 'Esoteric Order of Dagon',
      locations: [
        { code: codes.hallOfSilence, at: HALL_CELLS.thirdFloor },
        { code: left, at: HALL_CELLS.secondFloorLeft },
        { code: codes.foulCorridors, at: HALL_CELLS.foulCorridors },
        { code: right, at: HALL_CELLS.secondFloorRight },
        { code: codes.grandEntryway, at: HALL_CELLS.grandEntryway },
      ],
      atRandom: {
        codes: [codes.hallOfBlood, codes.hallOfTheDeep],
        cells: [HALL_CELLS.firstFloorLeft, HALL_CELLS.firstFloorRight],
      },
    },
  ]),
};

/** "-1 for each key on this card" (Easy/Standard), -2 on Hard/Expert. */
const spentKeys = (times: number): CountedToken => ({
  kind: 'minusX',
  x: { kind: 'sum', of: keysSpent() },
  times,
});

/**
 * The Lair of Dagon, The Innsmouth Conspiracy's seventh scenario, set up as the campaign guide
 * describes: Elina Harper out of each deck (by hand); the black, blue, green, purple and red keys
 * set aside face up, the white and yellow face down; the hall (`theHall`), everyone at the Grand
 * Entryway; the Tidal Tunnels, the Lair of Dagon, Syzygy and Tidal Alignment, the statue, the
 * Apostle of Dagon and Dagon set aside; the bless or curse tokens for the memories recovered, the
 * underlined Suspect after a jailbreak, the agenda versions and Thomas Dawson. Locations flood
 * (`floods`). The campaign's chaos bag is the Pit of Despair's. The cultist's automatic failure
 * on a revealed [curse] is by hand.
 */
export const theLairOfDagon: ScenarioDefinition = {
  id: scenarioId('the-lair-of-dagon'),
  chaosBag: thePitOfDespair.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theLairOfDagon', {
    easyStandard: {
      skull: spentKeys(1),
      cultist: { value: 0, revealsAnother: revealAnother() },
      tablet: { value: -3, effects: [ifYouFail(placeYourKeysOn(yourLocation()))] },
      elderThing: { value: -4, effects: [ifYouFail(addChaosToken('curse', 'scenario'))] },
    },
    hardExpert: {
      skull: spentKeys(2),
      cultist: { value: -2, revealsAnother: revealAnother() },
      tablet: {
        value: -3,
        effects: [asRevealed([placeYourKeysOn(yourLocation()), takeDamage(1)])],
      },
      elderThing: {
        value: -4,
        effects: [
          asRevealed([addChaosToken('curse', 'scenario'), addChaosToken('curse', 'scenario')]),
        ],
      },
    },
  }),
  agendaDeck: [codes.theInitiationOne, codes.whatLurksBelowOne, codes.theRitualAdvances],
  actDeck: [codes.theFirstOath, codes.theSecondOath, codes.theThirdOath],
  floods: true,
  setup: [
    { kind: 'byHand', textKey: `${setupTexts}.elina` },
    { kind: 'setAsideKeys', keys: ['black', 'blue', 'green', 'purple', 'red'] },
    { kind: 'setAsideKeys', keys: ['white', 'yellow'], faceDown: true },
    theHall,
    { kind: 'moveInvestigators', to: codes.grandEntryway },
    {
      kind: 'setAside',
      codes: [
        ...TIDAL_TUNNELS,
        codes.lairOfDagon,
        INNSMOUTH_CODES.syzygy,
        INNSMOUTH_CODES.syzygy,
        INNSMOUTH_CODES.tidalAlignment,
        INNSMOUTH_CODES.tidalAlignment,
        codes.yhanthleiStatueCursed,
        codes.apostleOfDagon,
        codes.dagonDeepInSlumber,
      ],
    },
    memoriesTokens,
    theUnderlinedSuspect,
    theInitiation,
    agentDawson,
    { kind: 'buildEncounterDeck', sets: [...LAIR_OF_DAGON_ENCOUNTER_SETS] },
  ],
  resolutions: lairOfDagonResolutions,
};
