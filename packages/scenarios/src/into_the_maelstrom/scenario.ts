import {
  cardSteps,
  changeFloodLevel,
  decisionId,
  eachInPlay,
  logSays,
  mapId,
  placeDoomOnAgenda,
  scenarioId,
  takeDamage,
  takeHorror,
  thereAre,
  trait,
  yourLocation,
  youMustEither,
  type CountedToken,
  type KeyColour,
  type ScenarioDefinition,
  type SetupCondition,
  type SetupStep,
  type TokenEffect,
} from '@arkham/engine';
import { ifYouFail, referenceCard } from '../reference_card';
import { INNSMOUTH_CODES } from '../the_innsmouth_conspiracy/encounter_sets';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import {
  INTO_THE_MAELSTROM_CODES,
  INTO_THE_MAELSTROM_ENCOUNTER_SETS,
  SANCTUMS,
  TIDAL_TUNNELS,
} from './cards';

const codes = INTO_THE_MAELSTROM_CODES;
const story = INNSMOUTH_STORY;

/** The translation keys of the scenario's setup questions and by-hand steps. */
const setupTexts = 'scenario.intoTheMaelstrom.setup';

/** The depths of Y'ha-nthlei: the Tidal Tunnels round the Gateway, then the city below it. */
export const YHANTHLEI = mapId('yhanthlei');

/**
 * Where the Gateway to Y'ha-nthlei lies all game: the middle of the top row of act 2's widest
 * layout, so the city fits below it once act 1b takes the Tidal Tunnels away.
 */
export const GATEWAY_CELL = cardSteps(3, 1);

/** The eight places round the Gateway that the Tidal Tunnels take at setup, in random order. */
export const TUNNEL_CELLS = [
  cardSteps(2, 0),
  cardSteps(3, 0),
  cardSteps(4, 0),
  cardSteps(2, 1),
  cardSteps(4, 1),
  cardSteps(2, 2),
  cardSteps(3, 2),
  cardSteps(4, 2),
] as const;

/**
 * The campaign log entries that give the investigators a key at setup, each with its key: "Because
 * the investigators possess the key to Y'ha-nthlei, choose an investigator to take control of the
 * blue key", and so on; without the entry, the key is set aside face down.
 */
const KEYS_FROM_THE_LOG = [
  { key: 'blue', entry: story.possessTheKeyToYhanthlei },
  { key: 'red', entry: story.possessAMapOfYhanthlei },
  { key: 'green', entry: story.theGuardianOfYhanthleiIsDispatched },
  { key: 'yellow', entry: story.theGatewayRecognizesYouAsItsRightfulKeeper },
] as const satisfies readonly { key: KeyColour; entry: string }[];

const keysFromTheLog: SetupStep[] = KEYS_FROM_THE_LOG.map(({ key, entry }) => ({
  kind: 'when',
  condition: logSays(entry),
  then: [{ kind: 'setAsideKeys', keys: [key], takenByChoice: true }],
  otherwise: [{ kind: 'setAsideKeys', keys: [key], faceDown: true }],
}));

/** At least `count` of the four entries `KEYS_FROM_THE_LOG` names. */
const keysPossessed = (count: number): SetupCondition => ({
  kind: 'atLeastOf',
  count,
  conditions: KEYS_FROM_THE_LOG.map(({ entry }) => logSays(entry)),
});

/** The purple, white and black keys, of which the guide adds some face down. */
const EXTRA_KEYS = ['purple', 'white', 'black'] as const satisfies readonly KeyColour[];

/** `count` of the extra keys set aside face down, picked at random. */
const extraKeysAtRandom = (count: 1 | 2): SetupStep => ({
  kind: 'oneAtRandom',
  options: EXTRA_KEYS.map((left): SetupStep[] => {
    const rest = EXTRA_KEYS.filter((key) => key !== left);
    return [{ kind: 'setAsideKeys', keys: count === 2 ? rest : [left], faceDown: true }];
  }),
});

/**
 * The extra face-down keys, one for each key the log gave the investigators up to three: all of
 * the purple, white and black keys for 3 or 4, two of them at random for 2, one for 1, none for 0.
 * The keys not used are out of the game.
 */
const extraKeys: SetupStep = {
  kind: 'when',
  condition: keysPossessed(3),
  then: [{ kind: 'setAsideKeys', keys: EXTRA_KEYS, faceDown: true }],
  otherwise: [
    {
      kind: 'when',
      condition: keysPossessed(2),
      then: [extraKeysAtRandom(2)],
      otherwise: [{ kind: 'when', condition: keysPossessed(1), then: [extraKeysAtRandom(1)] }],
    },
  ],
};

/**
 * "Put Gateway to Y'ha-nthlei into play. (It enters play partially flooded.) Put each of the 8
 * Tidal Tunnel locations into play surrounding it", the Tidal Tunnels in random places.
 */
const theTunnels: SetupStep[] = [
  {
    kind: 'addMap',
    mapId: YHANTHLEI,
    name: "Y'ha-nthlei",
    locations: [{ code: codes.gatewayToYhanthlei, at: GATEWAY_CELL }],
    atRandom: { codes: TIDAL_TUNNELS, cells: TUNNEL_CELLS },
  },
  { kind: 'flood', codes: [codes.gatewayToYhanthlei], level: 'partial' },
  { kind: 'moveInvestigators', to: codes.gatewayToYhanthlei },
];

/** "Set each other location aside, out of play": the city of Y'ha-nthlei, one entry per copy. */
const CITY = [
  codes.sunkenHalls,
  codes.sunkenHalls,
  codes.vaultOfRiches,
  codes.vaultOfRiches,
  codes.underseaCorridors,
  codes.underseaCorridors,
  codes.underseaCorridors,
  ...SANCTUMS.map(({ code }) => code),
  codes.lairOfDagon,
  codes.lairOfHydra,
] as const;

/**
 * "-1 (-3 instead if there are 4 or more unflooded [[Y'ha-nthlei]] locations in play)", -2 and -4
 * on Hard/Expert.
 */
const unfloodedCity = (few: number, many: number): CountedToken => ({
  kind: 'when',
  condition: thereAre(
    eachInPlay({ typeCode: 'location', trait: trait("Y'ha-nthlei"), flooded: 'unflooded' }),
    { min: 4 },
  ),
  then: many,
  otherwise: few,
});

/**
 * The [tablet]'s "If you fail, you must either increase the flood level of your location or take
 * 1 damage."
 */
const floodOrDamage: TokenEffect = ifYouFail(
  youMustEither(decisionId('intoTheMaelstrom.tablet'), 'scenario.intoTheMaelstrom.tablet.prompt', [
    {
      id: 'flood',
      label: 'scenario.intoTheMaelstrom.tablet.flood',
      effects: [changeFloodLevel('increase', yourLocation())],
    },
    { id: 'damage', label: 'scenario.intoTheMaelstrom.tablet.damage', effects: [takeDamage(1)] },
  ]),
);

/** The [elder_thing]'s "If you fail and there is a key on your location, take 1 horror." */
const keyHere: TokenEffect = {
  ...ifYouFail(takeHorror(1)),
  condition: thereAre(eachInPlay({ typeCode: 'location', at: yourLocation(), keys: { min: 1 } }), {
    min: 1,
  }),
};

/**
 * Into the Maelstrom, The Innsmouth Conspiracy's last scenario, set up as the campaign guide
 * describes: the blue, red, green and yellow keys to an investigator of the players' choice for
 * each log entry that gives them one, set aside face down otherwise, with the extra face-down keys
 * (`extraKeys`); the Gateway to Y'ha-nthlei partially flooded with the eight Tidal Tunnels round
 * it in random places, everyone at the Gateway; the Diving Suits set aside for those who possess
 * one (by hand); acts 2 v. II and v. III, Lloigor, the Aquatic Abomination, Hydra, Dagon and the
 * city set aside. Locations flood (`floods`) and connect to the ones beside them
 * (`connectsAdjacent`). The campaign's chaos bag is the Pit of Despair's.
 */
export const intoTheMaelstrom: ScenarioDefinition = {
  id: scenarioId('into-the-maelstrom'),
  chaosBag: thePitOfDespair.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('intoTheMaelstrom', {
    easyStandard: {
      skull: unfloodedCity(-1, -3),
      cultist: { value: -3, effects: [ifYouFail(placeDoomOnAgenda(1))] },
      tablet: { value: -4, effects: [floodOrDamage] },
      elderThing: { value: -5, effects: [keyHere] },
    },
    hardExpert: {
      skull: unfloodedCity(-2, -4),
      cultist: { value: -4, effects: [ifYouFail(placeDoomOnAgenda(1))] },
      tablet: { value: -5, effects: [floodOrDamage] },
      elderThing: { value: -6, effects: [keyHere] },
    },
  }),
  agendaDeck: [codes.underTheSurface, codes.celestialAlignment, codes.theFlood],
  actDeck: [codes.backIntoTheDepths, codes.cityOfTheDeepOne],
  floods: true,
  connectsAdjacent: true,
  setup: [
    ...keysFromTheLog,
    extraKeys,
    ...theTunnels,
    { kind: 'setAside', codes: Array(4).fill(codes.divingSuit) },
    { kind: 'byHand', textKey: `${setupTexts}.divingSuits` },
    {
      kind: 'setAside',
      codes: [
        codes.cityOfTheDeepTwo,
        codes.cityOfTheDeepThree,
        INNSMOUTH_CODES.lloigor,
        codes.aquaticAbomination,
        codes.hydraDeepInSlumber,
        codes.dagonDeepInSlumber,
        ...CITY,
      ],
    },
    { kind: 'buildEncounterDeck', sets: [...INTO_THE_MAELSTROM_ENCOUNTER_SETS] },
  ],
};
