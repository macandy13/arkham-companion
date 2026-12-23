import {
  mapId,
  scenarioId,
  type CardCode,
  type ChaosToken,
  type CountedToken,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { AFFLICTED_COPIES, CHILDREN_OF_BLOOD_CODES } from '../children_of_blood/cards';
import { BLOOD_STORY, logSays } from '../children_of_blood/story';
import { referenceCard } from '../reference_card';
import { BLOOD_MONEY_CODES, BLOOD_MONEY_SETS, PENTHOUSE_CELLS } from './cards';
import { bloodMoneyResolutions } from './resolutions';

const codes = BLOOD_MONEY_CODES;
const sets = BLOOD_MONEY_SETS;

/** Howard Wilkes's penthouse at the top of a rebuilt building in Northside. */
export const PENTHOUSE = mapId('penthouse');

const easy = { kind: 'difficulty', in: ['easy'] } as const;
const easyOrStandard = { kind: 'difficulty', in: ['easy', 'standard'] } as const;

/** Every version of the bosses, so the encounter deck takes none of them. */
const bosses = [
  codes.howardWilkesFirstChild,
  codes.howardWilkesTooFarGone,
  codes.howardWilkesUltimatePredator,
  codes.juliaSternFirstVictim,
  codes.juliaSternOutForBlood,
  codes.juliaSternChildOfVengeance,
];

/**
 * A Suspicious Guest at the Study, the Office with 2 or more investigators and the Dining Hall
 * with 3 or 4. The guide removes the guests it doesn't spawn down to 3, so 3 are always shuffled
 * into the encounter deck and the rest stay out of the game.
 */
const suspiciousGuests: readonly SetupStep[] = [
  { kind: 'spawn', code: codes.suspiciousGuest, at: codes.study },
  {
    kind: 'when',
    condition: { kind: 'players', atLeast: 2 },
    then: [
      { kind: 'spawn', code: codes.suspiciousGuest, at: codes.office },
      {
        kind: 'when',
        condition: { kind: 'players', atLeast: 3 },
        then: [{ kind: 'spawn', code: codes.suspiciousGuest, at: codes.diningHall }],
      },
    ],
  },
];

/** Howard Wilkes of the difficulty, set aside for act 2 to spawn. */
const howardWilkes: SetupStep = {
  kind: 'when',
  condition: easy,
  then: [{ kind: 'setAside', codes: [codes.howardWilkesFirstChild] }],
  otherwise: [
    {
      kind: 'when',
      condition: easyOrStandard,
      then: [{ kind: 'setAside', codes: [codes.howardWilkesTooFarGone] }],
      otherwise: [{ kind: 'setAside', codes: [codes.howardWilkesUltimatePredator] }],
    },
  ],
};

/**
 * Julia Stern of the difficulty, set aside for agenda 1 to spawn, unless the investigators killed
 * her in River of Blood: then none of her plays.
 */
const juliaStern: SetupStep = {
  kind: 'when',
  condition: { kind: 'story', story: logSays(BLOOD_STORY.killedJuliaStern) },
  then: [],
  otherwise: [
    {
      kind: 'when',
      condition: easy,
      then: [{ kind: 'setAside', codes: [codes.juliaSternFirstVictim] }],
      otherwise: [
        {
          kind: 'when',
          condition: easyOrStandard,
          then: [{ kind: 'setAside', codes: [codes.juliaSternOutForBlood] }],
          otherwise: [{ kind: 'setAside', codes: [codes.juliaSternChildOfVengeance] }],
        },
      ],
    },
  ],
};

/**
 * The cards the setup sets aside for the agendas, the acts and Sanguine Rebirth: each Child of
 * Blood (Blood Money's and the Children of Blood set's), each Spawn of Zburamoarte, each Sanguine
 * Rebirth, each Sanguine Secrets enemy (only those are gathered of that set) and the Chosen of
 * Zburamoarte story asset.
 */
const setAsideCards: SetupStep = {
  kind: 'setAside',
  codes: [
    ...Array<CardCode>(3).fill(codes.childOfBlood),
    ...Array<CardCode>(3).fill(codes.childOfBloodShared),
    ...Array<CardCode>(3).fill(CHILDREN_OF_BLOOD_CODES.spawnOfZburamoarte),
    ...Array<CardCode>(2).fill(codes.sanguineRebirth),
    ...Array<CardCode>(3).fill(codes.sanguineCultist),
    codes.bloodCrazedZealot,
    codes.chosenOfZburamoarte,
  ],
};

/** The skull token's "-X": X is `plus` more than the blood tokens sealed on the tester. */
function sealedBlood(plus: number): CountedToken {
  return { kind: 'minusX', x: { kind: 'sealedOnYou', token: 'blood' }, plus };
}

/** The standalone bag the guide prints for Hard. */
// prettier-ignore
const hardBag: readonly ChaosToken[] = [
  '0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
  'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood',
];

/**
 * Blood Money (Children of Blood, scenario III), set up as the campaign guide describes (pp.
 * 21–24): the penthouse's five starting locations with the investigators in the Foyer, Priscilla
 * Thomas at the Dining Hall and the Suspicious Guests by the number of investigators; agenda 2
 * by whether the investigators defeated Zburamoarte (New Horizons), Howard Wilkes and Julia Stern
 * by the difficulty, Julia only if River of Blood didn't kill her; the Balcony set aside on Easy
 * or Standard (left out on Hard or Expert) and the Master Bedroom always.
 *
 * The chaos bag is the guide's for a standalone game; the setup's cultist token comes on top of
 * it, as in a campaign. The reference card (13068) is entered by hand from ArkhamDB; its tokens'
 * other effects are done by hand. Done by hand: Bloodbath's "if each surviving investigator has
 * resigned" ending, which the players pick as R2 in the resolution dialog instead of no
 * resolution (#2096).
 */
export const bloodMoney: ScenarioDefinition = {
  id: scenarioId('blood-money'),
  // prettier-ignore
  chaosBag: {
    easy: [
      '+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
    standard: [
      '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
    hard: hardBag,
    expert: [
      '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood', 'blood',
    ],
  },
  referenceCode: codes.reference,
  reference: referenceCard('bloodMoney', {
    easyStandard: { skull: sealedBlood(1), cultist: -2, tablet: -3, elderThing: -4 },
    hardExpert: { skull: sealedBlood(2), cultist: -3, tablet: -4, elderThing: -5 },
  }),
  agendaDeck: [codes.partyWithoutAHost, codes.feedingFrenzyAlive, codes.underABloodMoon],
  actDeck: [codes.dealOrNoDeal, codes.whereIsWilkes, codes.bloodbath],
  setup: [
    {
      kind: 'addMap',
      mapId: PENTHOUSE,
      name: 'Penthouse',
      locations: [
        { code: codes.office, at: PENTHOUSE_CELLS.office },
        { code: codes.study, at: PENTHOUSE_CELLS.study },
        { code: codes.diningHall, at: PENTHOUSE_CELLS.diningHall },
        { code: codes.kitchen, at: PENTHOUSE_CELLS.kitchen },
        { code: codes.foyer, at: PENTHOUSE_CELLS.foyer },
      ],
    },
    { kind: 'moveInvestigators', to: codes.foyer },
    { kind: 'setAside', codes: [codes.masterBedroom] },
    {
      kind: 'when',
      condition: easyOrStandard,
      then: [{ kind: 'setAside', codes: [codes.balcony] }],
    },
    { kind: 'spawn', code: codes.priscillaThomas, at: codes.diningHall },
    ...suspiciousGuests,
    {
      kind: 'when',
      condition: { kind: 'story', story: logSays(BLOOD_STORY.defeatedZburamoarte) },
      then: [
        {
          kind: 'replaceDeckCard',
          code: codes.feedingFrenzyAlive,
          with: codes.feedingFrenzyDefeated,
        },
      ],
    },
    setAsideCards,
    howardWilkes,
    juliaStern,
    { kind: 'addChaosTokens', tokens: ['cultist'] },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.bloodMoney,
        sets.agentsOfZburamoarte,
        sets.bloodBlight,
        sets.bloodthirst,
        sets.childrenOfBlood,
        sets.hunted,
        sets.arcaneLock,
      ],
      exclude: [codes.suspiciousGuest, ...bosses],
    },
    {
      kind: 'shuffleIntoEncounterDeck',
      codes: Array<CardCode>(3).fill(codes.suspiciousGuest),
    },
    {
      kind: 'when',
      condition: { kind: 'players', atLeast: 3 },
      then: [{ kind: 'shuffleIntoEncounterDeck', codes: AFFLICTED_COPIES }],
    },
  ],
  resolutions: bloodMoneyResolutions,
};
