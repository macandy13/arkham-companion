import { assertNever } from '@arkham/util';
import {
  actDecksInPlay,
  addToStoryList,
  advanceAct,
  atStage,
  cardSteps,
  ifCondition,
  ifValue,
  leadDecides,
  logSays,
  mapId,
  onChosen,
  payWith,
  putIntoPlayNextToCurrent,
  putLocationIntoPlay,
  randomCard,
  readFlashback,
  removeTokens,
  setAsideCopy,
  spawnEnemyAt,
  takeHorror,
  victoryDisplay,
  yourLocation,
  type GridCell,
  afterTest,
  atEndOfPhase,
  cannotBeFloodedForTheRestOfTheGame,
  cardCode,
  cardDbFrom,
  changeFloodLevel,
  dealDamageTo,
  decisionId,
  direct,
  eachInPlay,
  eachInZone,
  encounterDeck,
  encounterDiscard,
  encounterSetCode,
  endScenario,
  evadeAutomatically,
  exhaustCard,
  fixed,
  gainSurge,
  forEachCard,
  howMany,
  keysControlled,
  eachInvestigator,
  move,
  onlyCopy,
  perInvestigator,
  placeDoomOnSelf,
  placeRandomFaceDownKey,
  removeDoomFrom,
  resolutionId,
  self,
  setAside,
  skillTest,
  takeDamage,
  thatCard,
  thereAre,
  trait,
  whenAdvanced,
  whenRevealed,
  youMustEither,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardCode,
  type CardDb,
  type CardStats,
  type Key,
  KEY_COLOURS,
  type KeyColour,
  type Modifier,
} from '@arkham/engine';
import { picturesOf, setBuilders, spawn } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  INNSMOUTH_CODES,
  INNSMOUTH_SETS,
  innsmouthEncounterCardDefs,
  TIDAL_TUNNEL,
} from '../the_innsmouth_conspiracy/encounter_sets';
import { keyOnSelf, youControl } from '../the_innsmouth_conspiracy/keys';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';

/** ArkhamDB encounter set code of Into the Maelstrom, The Innsmouth Conspiracy's last scenario. */
const INTO_THE_MAELSTROM_SET = encounterSetCode('into_the_maelstrom');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const INTO_THE_MAELSTROM_CODES = {
  reference: cardCode('07311'),
  underTheSurface: cardCode('07312'),
  celestialAlignment: cardCode('07313'),
  theFlood: cardCode('07314'),
  backIntoTheDepths: cardCode('07315'),
  cityOfTheDeepOne: cardCode('07316'),
  cityOfTheDeepTwo: cardCode('07317'),
  cityOfTheDeepThree: cardCode('07318'),
  darkAbyss: cardCode('07319'),
  gatewayToYhanthlei: cardCode('07320'),
  sunkenHalls: cardCode('07321'),
  vaultOfRiches: cardCode('07322'),
  underseaCorridors: cardCode('07323'),
  statuesInTheDeep: cardCode('07324'),
  submergedTemple: cardCode('07325'),
  syzygyChamber: cardCode('07326'),
  onyxGuardians: cardCode('07327'),
  lairOfDagon: cardCode('07328'),
  lairOfHydra: cardCode('07329'),
  dagonDeepInSlumber: cardCode('07330a'),
  dagonAwakenedAndEnraged: cardCode('07330b'),
  hydraDeepInSlumber: cardCode('07331a'),
  hydraAwakenedAndEnraged: cardCode('07331b'),
  aquaticAbomination: cardCode('07332'),
  dagonsBrood: cardCode('07333'),
  hydrasBrood: cardCode('07334'),
  treacherousDepths: cardCode('07335'),
  conspiracyOfDeepOnes: cardCode('07336'),
  thalassophobia: cardCode('07337'),
  divingSuit: cardCode('07338'),
} as const;

/**
 * The scenario's resolutions the cards reach: R1 (act 2b, any version), which goes on by the
 * victory display to R2 or R3 and from there to R4–R7 (`intoTheMaelstromResolutions`), and R8
 * (agenda 3b).
 */
export const INTO_THE_MAELSTROM_RESOLUTIONS = {
  escaped: resolutionId('R1'),
  floodedTheEarth: resolutionId('R8'),
} as const;

const codes = INTO_THE_MAELSTROM_CODES;
const build = setBuilders(INTO_THE_MAELSTROM_SET);

/** The translation key prefix of the scenario's texts. */
const texts = 'scenario.intoTheMaelstrom';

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
 * The eight Tidal Tunnels round the Gateway to Y'ha-nthlei at setup, one entry per copy: the two
 * Dark Abysses and the Flooded Caverns' six.
 */
export const TIDAL_TUNNELS = [
  codes.darkAbyss,
  codes.darkAbyss,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.undergroundRiver,
  INNSMOUTH_CODES.undergroundRiver,
] as const;

/** The four Sanctums, each with the key its action places on it. */
export const SANCTUMS = [
  { code: codes.statuesInTheDeep, key: 'blue' },
  { code: codes.submergedTemple, key: 'green' },
  { code: codes.syzygyChamber, key: 'red' },
  { code: codes.onyxGuardians, key: 'yellow' },
] as const satisfies readonly { code: CardStats['code']; key: KeyColour }[];

const ancientOne = trait('Ancient One');
const sanctum = trait('Sanctum');

/** "Each [[Sanctum]] location with a key on it", which the Lairs, Dagon and Hydra count. */
const sanctumsWithAKey = eachInPlay({
  typeCode: 'location',
  trait: sanctum,
  keys: { min: 1 },
});

/** "-1 [value] for each [[Sanctum]] location with a key on it." */
const lessForEachSanctumWithAKey = (value: 'shroud' | 'fight'): Modifier => ({
  value,
  of: 'self',
  by: { per: howMany(sanctumsWithAKey), by: -1 },
});

/** Whether the investigators between them control each of `keys` ("the investigators possess"). */
const theInvestigatorsPossess = (keys: readonly Key[]): AbilityCondition => ({
  kind: 'allOf',
  conditions: keys.map((key) => ({
    kind: 'valueOf',
    value: keysControlled(eachInvestigator(), { key, together: true }),
    min: 1,
  })),
});

/**
 * Act 1's "Objective – If each investigator is at Gateway to Y'ha-nthlei and the investigators
 * possess each of the following keys (blue, red, yellow, and green), you may choose to advance":
 * the players choose the moment, so it is an offer on the act that costs no action.
 */
const intoTheCity: CardAction = {
  free: true,
  condition: {
    kind: 'allOf',
    conditions: [
      thereAre({ ref: 'eachInvestigator', notAt: onlyCopy(codes.gatewayToYhanthlei) }, { max: 0 }),
      theInvestigatorsPossess(['blue', 'red', 'yellow', 'green']),
    ],
  },
  effects: [advanceAct()],
};

/** "Shuffle the set-aside [card] into the encounter deck." */
const shuffleSetAsideIn = (code: CardStats['code']): AbilityEffect =>
  move(eachInZone(setAside, { code }), encounterDeck, 'shuffled');

/**
 * Agenda 1b, Maelstrom Mutation: "Shuffle the set-aside Lloigor enemy and the set-aside Aquatic
 * Abomination enemy into the encounter deck, along with the encounter discard pile."
 */
const maelstromMutation: Ability = whenAdvanced(
  shuffleSetAsideIn(INNSMOUTH_CODES.lloigor),
  shuffleSetAsideIn(codes.aquaticAbomination),
  move(eachInZone(encounterDiscard), encounterDeck, 'shuffled'),
);

/** Turns `slumbering` in play to its (Awakened and Enraged) side. */
const flipInPlay = (slumbering: CardStats['code']): AbilityEffect =>
  forEachCard(eachInPlay({ code: slumbering }), { type: 'FlipCard', cardId: thatCard() });

/**
 * Agenda 2b, Tyrants of the Deep: "If Hydra is in play, flip her to her (Awakened and Enraged)
 * side. If Dagon is in play and slumbering, flip him to his (Awakened and Enraged) side." Hydra is
 * always slumbering then, as only this card wakes her. So agenda 3's "If an [[Ancient One]] enemy
 * is slumbering, flip it" can only apply to one that enters play slumbering while it is current,
 * which the act that puts it into play sees to.
 */
const tyrantsOfTheDeep: Ability = whenAdvanced(
  flipInPlay(codes.hydraDeepInSlumber),
  flipInPlay(codes.dagonDeepInSlumber),
);

/** Agenda 3b, Into the Maelstrom: "(→R8)". */
const intoTheMaelstrom: Ability = whenAdvanced(
  endScenario(INTO_THE_MAELSTROM_RESOLUTIONS.floodedTheEarth),
);

/**
 * Dark Abyss' "Forced – After the last clue is discovered from Dark Abyss: Dark Abyss becomes fully
 * flooded. Increase the flood level of each location connected to Dark Abyss."
 */
const theAbyssFloods: Ability = {
  window: { on: 'cluesDiscovered' },
  condition: thereAre(eachInPlay({ itself: true, holding: { token: 'clue', max: 0 } }), {
    min: 1,
  }),
  effects: [
    changeFloodLevel('full'),
    forEachCard(
      eachInPlay({ typeCode: 'location', connectedTo: self() }),
      changeFloodLevel('increase', thatCard()),
    ),
  ],
};

/** A cell of `CITY_LAYOUTS`. */
type CityMark = 'Y' | 'S' | 'H' | 'D' | '.';

/** A row of `CITY_LAYOUTS`, seven `CityMark`s. */
type CityRow = `${CityMark}${CityMark}${CityMark}${CityMark}${CityMark}${CityMark}${CityMark}`;

/**
 * The city of Y'ha-nthlei as act 1b lays it out for each number of players ("Location Placement
 * (Act 2)"), its rows from the one below the Gateway down, seven columns each: `Y` a random
 * non-Sanctum Y'ha-nthlei location, `S` a random Sanctum, `H` the Lair of Hydra, `D` the Lair of
 * Dagon, `.` no location. The guide's five-column layouts for one and two players are moved one
 * column right, so the Gateway stays above the middle.
 */
const CITY_LAYOUTS: Readonly<Record<1 | 2 | 3 | 4, readonly CityRow[]>> = {
  1: ['.SYYYS.', '.SHYDS.'],
  2: ['.SYYYS.', '..SYS..', '..HYD..'],
  3: ['SYYYYYS', '.SHYDS.'],
  4: ['SYYYYYS', '.S.Y.S.', '..HYD..'],
};

/** The row of the first of `CITY_LAYOUTS`' rows, the one below the Gateway's. */
const FIRST_CITY_ROW = 2;

/** The names of the non-Sanctum Y'ha-nthlei locations a `Y` of the layout draws from. */
const CITY_STREETS = ['Sunken Halls', 'Vault of Riches', 'Undersea Corridors'];

/**
 * A random set-aside location `among` names put into play at `at`, at the flood level its
 * unrevealed side prints ("Y'ha-nthlei enters play partially flooded (even while it is
 * unrevealed)", "Y'ha-nthlei Sanctum enters play fully flooded").
 */
const randomCityLocation = (
  among: Parameters<typeof eachInZone>[1],
  at: GridCell,
  flood: 'partial' | 'full',
): AbilityEffect =>
  onChosen(
    randomCard(eachInZone(setAside, among)),
    ...putLocationIntoPlay(thatCard(), YHANTHLEI, { at }),
    changeFloodLevel(flood, thatCard()),
  );

/** What act 1b puts into play at the layout cell marked `mark` at `at`. */
const cityLocationAt = (mark: CityMark, at: GridCell): AbilityEffect[] => {
  switch (mark) {
    case 'Y':
      return [randomCityLocation({ typeCode: 'location', name: CITY_STREETS }, at, 'partial')];
    case 'S':
      return [randomCityLocation({ typeCode: 'location', trait: sanctum }, at, 'full')];
    case 'H':
      return putLocationIntoPlay(codes.lairOfHydra, YHANTHLEI, { at });
    case 'D':
      return putLocationIntoPlay(codes.lairOfDagon, YHANTHLEI, { at });
    case '.':
      return [];
    default:
      return assertNever(mark);
  }
};

/**
 * Act 1b's layout of the city for `players` investigators (`CITY_LAYOUTS`): "the number of
 * investigators in the game", those still in it as act 1 advances, since an eliminated
 * investigator counts only for per-investigator values (RR "Elimination").
 */
const layTheCityOut = (players: 1 | 2 | 3 | 4): Ability =>
  ifCondition(
    thereAre(eachInvestigator(), { min: players, max: players }),
    whenAdvanced(
      ...CITY_LAYOUTS[players].flatMap((row, index) =>
        ([...row] as CityMark[]).flatMap((mark, column) =>
          cityLocationAt(mark, cardSteps(column, FIRST_CITY_ROW + index)),
        ),
      ),
    ),
  );

/**
 * Act 1b, To Y'ha-nthlei: "Remove each location other than Gateway to Y'ha-nthlei from the game
 * (or add them to the victory display if they have Victory X and no clues remaining). Discard each
 * card at those locations. Put set-aside locations into play as shown in the Campaign Guide … Put
 * the set-aside Hydra enemy into play in the Lair of Hydra, (Deep in Slumber) side faceup. Put the
 * set-aside Dagon enemy into play in the Lair of Dagon. … If Dagon has awakened, he enters play
 * (Awakened and Enraged) side faceup." While agenda 3 is current, its "If an [[Ancient One]] enemy
 * is slumbering, flip it" wakes both at once.
 */
const toYhanthlei: readonly Ability[] = [
  whenAdvanced(
    forEachCard(eachInPlay({ typeCode: 'location', withoutName: "Gateway to Y'ha-nthlei" }), {
      type: 'RemoveLocation',
      locationId: thatCard(),
      victory: true,
    }),
  ),
  ...([1, 2, 3, 4] as const).map(layTheCityOut),
  whenAdvanced(
    spawnEnemyAt(setAsideCopy(codes.hydraDeepInSlumber), onlyCopy(codes.lairOfHydra)),
    spawnEnemyAt(setAsideCopy(codes.dagonDeepInSlumber), onlyCopy(codes.lairOfDagon)),
  ),
  ifCondition(
    logSays(INNSMOUTH_STORY.dagonHasAwakened),
    whenAdvanced(flipInPlay(codes.dagonDeepInSlumber)),
  ),
  ifCondition(
    atStage('agenda', [3]),
    whenAdvanced(flipInPlay(codes.hydraDeepInSlumber), flipInPlay(codes.dagonDeepInSlumber)),
  ),
];

/** The further act deck City of the Deep v. II or v. III opens next to act 2 v. I. */
const SECOND_ACT_DECK = 2;

/** "Advance", for the act of the further deck beside v. I. */
const advanceTheSecondAct: AbilityEffect = {
  type: 'Advance',
  deck: 'act',
  number: SECOND_ACT_DECK,
};

/** The lead's choice, after an act 2b with another act in play, to go on or leave. */
const CONTINUE_DECISION = decisionId('intoTheMaelstrom.continue');

/**
 * Every act 2b's "Add this card to the victory display. If there is another act card in play, you
 * may choose to either continue playing in order to accomplish the objective on that act card, or
 * proceed immediately to (→R1) without fulfilling that objective. If there are no other act cards
 * in play, proceed to (→R1)." The advancing act still counts among the act decks in play.
 */
const escapeOrContinue: readonly Ability[] = [
  whenAdvanced(move(self(), victoryDisplay)),
  ifValue(
    actDecksInPlay(),
    { min: 2 },
    whenAdvanced(
      leadDecides(CONTINUE_DECISION, `${texts}.continue.prompt`, [
        { id: 'continue', label: `${texts}.continue.continue`, effects: [] },
        {
          id: 'escape',
          label: `${texts}.continue.escape`,
          effects: [endScenario(INTO_THE_MAELSTROM_RESOLUTIONS.escaped)],
        },
      ]),
    ),
  ),
  ifValue(
    actDecksInPlay(),
    { max: 1 },
    whenAdvanced(endScenario(INTO_THE_MAELSTROM_RESOLUTIONS.escaped)),
  ),
];

/** No location in play is flooded. */
const theCityIsDrained: AbilityCondition = thereAre(
  eachInPlay({ typeCode: 'location', flooded: 'any' }),
  { max: 0 },
);

/**
 * City of the Deep (v. I)'s "Objective – Stop the Deep Ones' ritual by draining the city. If each
 * location in play is unflooded, advance": checked as a flood level goes down and as the act
 * turns up.
 */
const drainTheCity: readonly Ability[] = [
  {
    window: { on: 'floodChanged', change: 'lowered', of: 'currentActOrAgenda' },
    condition: theCityIsDrained,
    effects: [advanceAct()],
  },
  { window: { on: 'becameCurrent' }, condition: theCityIsDrained, effects: [advanceAct()] },
];

/** The flooded non-Sanctum locations in play, the ones City of the Deep (v. I) can drain. */
const drainableLocations = eachInPlay({
  typeCode: 'location',
  withoutTrait: sanctum,
  flooded: 'any',
});

/**
 * Offered only while a location can be drained (RR "Costs": "An ability cannot initiate … if the
 * resolution of its effect will not change the game state"): with only the Sanctums flooded,
 * neither clues nor damage can be spent on it.
 */
const somethingToDrain = thereAre(drainableLocations, { min: 1 });

/** "Decrease the flood level of any non-[[Sanctum]] location in play." */
const drainOneLocation: AbilityEffect = onChosen(
  {
    ref: 'pick',
    among: drainableLocations,
    chooser: 'you',
  },
  changeFloodLevel('decrease', thatCard()),
);

/** An awake or slumbering Ancient One at your location with 1 [per_investigator] damage on it. */
const woundedAncientOneHere = eachInPlay({
  typeCode: 'enemy',
  trait: ancientOne,
  at: yourLocation(),
  holding: { token: 'damage', min: perInvestigator(1) },
});

/**
 * City of the Deep (v. I)'s "[fast] Either remove 1 [per_investigator] damage from an [[Ancient
 * One]] enemy at your location, or investigators at a [[Lair]] location spend 1 [per_investigator]
 * clues, as a group: Decrease the flood level of any non-[[Sanctum]] location in play", one
 * action for each way to pay. The clue cost is one action per Lair: the investigators at one Lair
 * pay together, not pooled with those at the other (our reading of "at a Lair location").
 */
const drainingTheCity: readonly CardAction[] = [
  {
    free: true,
    condition: {
      kind: 'allOf',
      conditions: [somethingToDrain, thereAre(woundedAncientOneHere, { min: 1 })],
    },
    cost: payWith(
      onChosen(
        { ref: 'pick', among: woundedAncientOneHere, chooser: 'you' },
        removeTokens(thatCard(), 'damage', perInvestigator(1)),
      ),
    ),
    effects: [drainOneLocation],
  },
  ...[codes.lairOfDagon, codes.lairOfHydra].map((lair): CardAction => ({
    free: true,
    condition: somethingToDrain,
    cost: { spend: 'groupClues', amount: perInvestigator(1), at: lair },
    effects: [drainOneLocation],
  })),
];

/** The revealed copies of `code` in play, with `more` of the table's filter. */
const revealedInPlay = (code: CardCode, more: Parameters<typeof eachInPlay>[0] = {}) =>
  eachInPlay({ code, revealed: true, ...more });

/**
 * City of the Deep (v. II)'s "Objective – Recover the riches of the Deep Ones. If the Lair of
 * Dagon, the Lair of Hydra, and the Vault of Riches with the purple key have no clues on them,
 * advance": checked as clues are discovered and as the act turns up. Each must be revealed, as an
 * unrevealed location holds no clues yet to recover (our reading); a Vault without the purple key
 * doesn't count, so without one the objective can't be met.
 */
const recoverTheRiches: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    ...[codes.lairOfDagon, codes.lairOfHydra].map((lair) =>
      thereAre(revealedInPlay(lair, { holding: { token: 'clue', max: 0 } }), { min: 1 }),
    ),
    thereAre(
      revealedInPlay(codes.vaultOfRiches, {
        keys: { key: 'purple', min: 1 },
        holding: { token: 'clue', max: 0 },
      }),
      { min: 1 },
    ),
  ],
};

/** Both awake Ancient Ones hold at least 4 [per_investigator] damage. */
const collapseTheVault: AbilityCondition = {
  kind: 'allOf',
  conditions: [codes.dagonAwakenedAndEnraged, codes.hydraAwakenedAndEnraged].map((code) =>
    thereAre(eachInPlay({ code, holding: { token: 'damage', min: perInvestigator(4) } }), {
      min: 1,
    }),
  ),
};

/** The second act's objective, `condition`, checked after `window` and as the act turns up. */
const secondActObjective = (
  window: Ability['window'],
  condition: AbilityCondition,
): readonly Ability[] => [
  { window, condition, effects: [advanceTheSecondAct] },
  { window: { on: 'becameCurrent' }, condition, effects: [advanceTheSecondAct] },
];

/** The lead's choice after Flashback XIV. */
const HARPER_DECISION = decisionId('intoTheMaelstrom.agentHarper');

/** "Check Campaign Log. If all 7 keys are on locations and the Order's ritual was disrupted". */
const allSevenKeysOnLocations: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    ...KEY_COLOURS.map((key) =>
      thereAre(eachInPlay({ typeCode: 'location', keys: { key, min: 1 } }), { min: 1 }),
    ),
    logSays(INNSMOUTH_STORY.theOrdersRitualWasDisrupted),
  ],
};

/**
 * The Lair of Dagon's "[fast] Check Campaign Log. If all 7 keys are on locations and the Order's
 * ritual was disrupted: … Read Flashback XIV": it records "a stinging betrayal" under "Memories
 * Recovered", then the players help Agent Harper (City of the Deep v. II next to the current act)
 * or defy her (v. III; taking Elina Harper out of every deck and play area is theirs). The guide
 * offers the flashback once.
 */
const flashbackFourteen: CardAction = {
  free: true,
  limit: { per: 'game', group: true },
  condition: allSevenKeysOnLocations,
  effects: [
    readFlashback(14),
    addToStoryList(INNSMOUTH_STORY.memoriesRecovered, [INNSMOUTH_MEMORIES.aStingingBetrayal]),
    leadDecides(HARPER_DECISION, `${texts}.agentHarper.prompt`, [
      {
        id: 'help',
        label: `${texts}.agentHarper.help`,
        effects: [
          putIntoPlayNextToCurrent('act', SECOND_ACT_DECK, setAsideCopy(codes.cityOfTheDeepTwo)),
        ],
      },
      {
        id: 'defy',
        label: `${texts}.agentHarper.defy`,
        effects: [
          putIntoPlayNextToCurrent('act', SECOND_ACT_DECK, setAsideCopy(codes.cityOfTheDeepThree)),
        ],
      },
    ]),
  ],
};

/** A [[Y'ha-nthlei]] location's "[action] If you control the [colour] key: Place it on [this location]." */
const placeTheKeyHere = (key: KeyColour): CardAction => ({
  condition: youControl(key),
  effects: [keyOnSelf(key)],
});

/**
 * Each Sanctum's "[action] If you control the [colour] key, place it on this location and
 * investigators here spend 1 [per_investigator] clues, as a group: Automatically evade each
 * [[Ancient One]] enemy. Unflood this location. For the remainder of the game, this location
 * cannot be flooded. (Group limit once per game.)"
 */
const sealTheSanctum = (code: CardStats['code'], key: KeyColour): CardAction => ({
  condition: youControl(key),
  cost: { spend: 'groupClues', amount: perInvestigator(1), at: code },
  limit: { per: 'game', group: true },
  effects: [
    keyOnSelf(key),
    forEachCard(
      eachInPlay({ typeCode: 'enemy', trait: ancientOne }),
      evadeAutomatically(thatCard()),
    ),
    changeFloodLevel('unflooded'),
    cannotBeFloodedForTheRestOfTheGame(self()),
  ],
});

/** A Y'ha-nthlei location as printed, its unrevealed side "Y'ha-nthlei" or "Y'ha-nthlei Sanctum". */
const cityLocation = (
  options: Omit<Parameters<typeof build.location>[0], 'traits' | 'unrevealedName'> & {
    isSanctum?: true;
  },
): CardStats => {
  const { isSanctum, ...rest } = options;
  return build.location({
    ...rest,
    unrevealedName: isSanctum ? "Y'ha-nthlei Sanctum" : "Y'ha-nthlei",
    traits: isSanctum ? ["Y'ha-nthlei", 'Sanctum'] : ["Y'ha-nthlei"],
  });
};

/** A Sanctum as printed: its key action (`sealTheSanctum`) and what else it prints. */
const sanctumLocation = (
  code: CardStats['code'],
  name: string,
  shroud: number,
  key: KeyColour,
  more: Pick<Parameters<typeof build.location>[0], 'abilities' | 'modifiers'> = {},
): CardStats =>
  cityLocation({
    code,
    name,
    shroud,
    cluesPerInvestigator: 1,
    isSanctum: true,
    actions: [sealTheSanctum(code, key)],
    ...more,
  });

/** The choice of key the Lair of Hydra's action places and of the Ancient One it hurts. */
const HYDRA_KEY_DECISION = decisionId('intoTheMaelstrom.lairOfHydraKey');
const HYDRA_TARGET_DECISION = decisionId('intoTheMaelstrom.lairOfHydraTarget');

/** "The black, purple, or white key", which the Lair of Hydra takes. */
const LAIR_OF_HYDRA_KEYS = ['black', 'purple', 'white'] as const satisfies readonly KeyColour[];

/** Whether `code` is in play. */
const inPlay = (code: CardStats['code']): AbilityCondition =>
  thereAre(eachInPlay({ code }), { min: 1 });

/**
 * The Lair of Hydra's "[action] Place the black, purple, or white key on this location: Deal 3
 * damage to an [[Ancient One]] enemy that is not slumbering. (Group limit once per game.)": the
 * key is one the investigator controls, and an awake Ancient One must be in play to be hurt.
 */
const woundTheTyrant: CardAction = {
  condition: {
    kind: 'allOf',
    conditions: [
      { kind: 'anyOf', conditions: LAIR_OF_HYDRA_KEYS.map(youControl) },
      {
        kind: 'anyOf',
        conditions: [inPlay(codes.dagonAwakenedAndEnraged), inPlay(codes.hydraAwakenedAndEnraged)],
      },
    ],
  },
  limit: { per: 'game', group: true },
  effects: [
    youMustEither(
      HYDRA_KEY_DECISION,
      `${texts}.lairOfHydraKey.prompt`,
      LAIR_OF_HYDRA_KEYS.map((key) => ({
        id: key,
        label: `${texts}.lairOfHydraKey.${key}`,
        when: youControl(key),
        effects: [keyOnSelf(key)],
      })),
    ),
    youMustEither(
      HYDRA_TARGET_DECISION,
      `${texts}.lairOfHydraTarget.prompt`,
      [codes.dagonAwakenedAndEnraged, codes.hydraAwakenedAndEnraged].map((code) => ({
        id: code,
        label: `${texts}.lairOfHydraTarget.${code === codes.dagonAwakenedAndEnraged ? 'dagon' : 'hydra'}`,
        when: inPlay(code),
        effects: [forEachCard(eachInPlay({ code }), dealDamageTo(thatCard(), 3))],
      })),
    ),
  ],
};

/** The choice a slumbering Ancient One's test gives on a success. */
const SOOTHE_DECISION = decisionId('intoTheMaelstrom.soothe');

/**
 * A slumbering Ancient One's "[action]: Test [willpower] (4). If you succeed, either exhaust
 * [it] or remove 1 doom from [it]." The doom on a failure by 3 or more is by hand.
 */
const soothe: CardAction = {
  effects: [
    skillTest('willpower', 4, {
      onPass: [
        youMustEither(SOOTHE_DECISION, `${texts}.soothe.prompt`, [
          { id: 'exhaust', label: `${texts}.soothe.exhaust`, effects: [exhaustCard(self())] },
          { id: 'doom', label: `${texts}.soothe.doom`, effects: [removeDoomFrom(self(), 1)] },
        ]),
      ],
    }),
  ],
};

/**
 * A slumbering Ancient One's "Forced – At the end of the investigation phase, if an investigator
 * is in [its Lair] and [it] is ready: Place 1 doom on [it]."
 */
const stirs = (lair: CardStats['code']): Ability => ({
  ...atEndOfPhase('investigation', placeDoomOnSelf(1)),
  condition: {
    kind: 'allOf',
    conditions: [
      thereAre(eachInvestigator({ at: onlyCopy(lair) }), { min: 1 }),
      thereAre(eachInPlay({ itself: true, ready: true }), { min: 1 }),
    ],
  },
});

/**
 * An Ancient One's (Deep in Slumber) side: "cannot attack or engage, and is immune to investigator
 * actions and player card effects", and its test. The immunity is entered as the fight and evade
 * it refuses; a Sanctum's "Automatically evade each [[Ancient One]] enemy" is an investigator's
 * action, so it leaves a slumbering one ready (our reading). Player card effects are by hand.
 */
const slumbering = (
  code: CardStats['code'],
  name: 'Dagon' | 'Hydra',
  lair: CardStats['code'],
  awake: CardStats['code'],
): CardStats => ({
  ...build.enemy({
    code,
    name,
    unique: true,
    traits: ['Ancient One', 'Elite'],
    damage: 0,
    horror: 0,
    restrictions: [
      { cannot: 'attack', of: 'self' },
      { cannot: 'engaged', of: 'self' },
      { cannot: 'beAttacked', of: 'self' },
      { cannot: 'beEvaded', of: 'self' },
    ],
    abilities: [stirs(lair)],
    actions: [soothe],
  }),
  back: awake,
});

/** An Ancient One's (Awakened and Enraged) side: no health, so it can't be defeated. */
const awakened = (
  code: CardStats['code'],
  name: 'Dagon' | 'Hydra',
  damage: number,
  horror: number,
): CardStats =>
  build.enemy({
    code,
    name,
    unique: true,
    traits: ['Ancient One', 'Elite'],
    fight: 7,
    evade: 4,
    damage,
    horror,
    keywords: [{ name: 'hunter' }, { name: 'massive' }, { name: 'retaliate' }],
    modifiers: [lessForEachSanctumWithAKey('fight')],
  });

/** A Lair as printed, -1 shroud for each Sanctum with a key on it. */
const lair = (
  code: CardStats['code'],
  name: string,
  more: Pick<Parameters<typeof build.location>[0], 'actions'> = {},
): CardStats =>
  build.location({
    code,
    name,
    traits: ["Y'ha-nthlei", 'Lair'],
    shroud: 6,
    cluesPerInvestigator: 3,
    modifiers: [lessForEachSanctumWithAKey('shroud')],
    ...more,
  });

/** One of the scenario's treacheries, resolved by hand from its details. */
const handTreachery = (
  code: CardStats['code'],
  name: string,
  traits: readonly string[],
  quantity: number,
  options: Pick<
    Parameters<typeof build.treachery>[0],
    'keywords' | 'revelationTests' | 'revelationDoom'
  > = {},
): CardStats =>
  build.treachery({
    code,
    name,
    traits,
    quantity,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    ...options,
  });

/**
 * Into the Maelstrom's own cards as printed, entered by hand from ArkhamDB. The locations connect
 * to the ones beside them (the scenario's `connectsAdjacent`). Rules are printed values, keywords
 * and:
 * - agendas 1b (Lloigor, the Aquatic Abomination and the discard pile into the encounter deck),
 *   2b (Hydra and a slumbering Dagon awake), 3b (R8);
 * - act 1's offer to advance once everyone is at the Gateway and the investigators hold the blue,
 *   red, yellow and green keys, and its back: the Tidal Tunnels gone, the city laid out for the
 *   number of players (`CITY_LAYOUTS`), Hydra and Dagon in their Lairs;
 * - act 2 v. I's drain and its objective, v. II's and v. III's objectives once Flashback XIV opened
 *   one of them beside it, and every act 2b's choice to go on or leave (R1);
 * - Dark Abyss' face-down key and its flood after its last clue; the key each Y'ha-nthlei
 *   location takes; each Sanctum sealed with its key (the Ancient Ones evaded, unflooded for
 *   good), Statues in the Deep's damage on a failed investigation, Submerged Temple's stronger
 *   Deep Ones; each Lair's and awake Ancient One's -1 for each Sanctum with a key; the Lair of
 *   Hydra's 3 damage for a key; the Syzygy Chamber's horror; the Lair of Dagon's Flashback XIV;
 * - a slumbering Ancient One unable to attack, engage, be fought or be evaded, its doom at the end
 *   of the investigation phase while someone is in its Lair and its test.
 * By hand: struggling for air, the Diving Suit, the Aquatic Abomination's moves and the Broods'
 * spawn places and forced abilities, the Ancient Ones' doom for a test failed by 3 or more and
 * their damage and evasion handed on to a Brood, Sunken Halls' damage, Undersea Corridors' move,
 * the Vault of Riches' evasion, Onyx Guardians' attacks, Elina Harper taken out of the game as
 * the players defy her, and the treacheries but Thalassophobia.
 */
export const intoTheMaelstromOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.underTheSurface,
    name: 'Under the Surface',
    stage: 1,
    doom: 6,
    abilities: [maelstromMutation],
  }),
  build.agenda({
    code: codes.celestialAlignment,
    name: 'Celestial Alignment',
    stage: 2,
    doom: 8,
    abilities: [tyrantsOfTheDeep],
  }),
  build.agenda({
    code: codes.theFlood,
    name: 'The Flood',
    stage: 3,
    doom: 10,
    abilities: [intoTheMaelstrom],
  }),
  build.act({
    code: codes.backIntoTheDepths,
    name: 'Back into the Depths',
    stage: 1,
    actions: [intoTheCity],
    abilities: toYhanthlei,
  }),
  {
    ...build.act({
      code: codes.cityOfTheDeepOne,
      name: 'City of the Deep (v. I)',
      stage: 2,
      actions: drainingTheCity,
      abilities: [...drainTheCity, ...escapeOrContinue],
    }),
    victory: 2,
  },
  {
    ...build.act({
      code: codes.cityOfTheDeepTwo,
      name: 'City of the Deep (v. II)',
      stage: 2,
      abilities: [
        ...secondActObjective(
          { on: 'cluesDiscovered', of: 'currentActOrAgenda' },
          recoverTheRiches,
        ),
        ...escapeOrContinue,
      ],
    }),
    victory: 2,
  },
  {
    ...build.act({
      code: codes.cityOfTheDeepThree,
      name: 'City of the Deep (v. III)',
      stage: 2,
      abilities: [
        ...secondActObjective(
          { on: 'tokensPlaced', token: 'damage', of: 'currentActOrAgenda' },
          collapseTheVault,
        ),
        ...escapeOrContinue,
      ],
    }),
    victory: 2,
  },
  {
    ...build.location({
      code: codes.darkAbyss,
      name: 'Dark Abyss',
      unrevealedName: TIDAL_TUNNEL,
      traits: ['Cave'],
      shroud: 2,
      cluesPerInvestigator: 1,
      abilities: [whenRevealed(placeRandomFaceDownKey()), theAbyssFloods],
    }),
    quantity: 2,
  },
  build.location({
    code: codes.gatewayToYhanthlei,
    name: "Gateway to Y'ha-nthlei",
    traits: ["Y'ha-nthlei", 'Otherworld'],
    shroud: 2,
    cluesPerInvestigator: 0,
  }),
  {
    ...cityLocation({
      code: codes.sunkenHalls,
      name: 'Sunken Halls',
      shroud: 2,
      cluesPerInvestigator: 1,
      actions: [placeTheKeyHere('black')],
    }),
    quantity: 2,
  },
  {
    ...cityLocation({
      code: codes.vaultOfRiches,
      name: 'Vault of Riches',
      shroud: 4,
      cluesPerInvestigator: 2,
      actions: [{ ...placeTheKeyHere('purple'), limit: { per: 'game', group: true } }],
    }),
    quantity: 2,
  },
  {
    ...cityLocation({
      code: codes.underseaCorridors,
      name: 'Undersea Corridors',
      shroud: 6,
      cluesPerInvestigator: 0,
      actions: [placeTheKeyHere('white')],
    }),
    quantity: 3,
  },
  sanctumLocation(codes.statuesInTheDeep, 'Statues in the Deep', 3, 'blue', {
    abilities: [afterTest('investigate', 'fail', takeDamage(1))],
  }),
  sanctumLocation(codes.submergedTemple, 'Submerged Temple', 5, 'green', {
    modifiers: [
      {
        value: 'fight',
        of: 'enemiesHere',
        matching: { trait: trait('Deep One') },
        by: 2,
      },
    ],
  }),
  sanctumLocation(codes.syzygyChamber, 'Syzygy Chamber', 4, 'red', {
    abilities: [
      {
        window: { on: 'floodChanged', change: 'raised' },
        effects: [takeHorror(1, eachInvestigator({ at: self() }))],
      },
    ],
  }),
  sanctumLocation(codes.onyxGuardians, 'Onyx Guardians', 2, 'yellow'),
  lair(codes.lairOfDagon, 'Lair of Dagon', { actions: [flashbackFourteen] }),
  lair(codes.lairOfHydra, 'Lair of Hydra', { actions: [woundTheTyrant] }),
  slumbering(codes.dagonDeepInSlumber, 'Dagon', codes.lairOfDagon, codes.dagonAwakenedAndEnraged),
  awakened(codes.dagonAwakenedAndEnraged, 'Dagon', 1, 2),
  slumbering(codes.hydraDeepInSlumber, 'Hydra', codes.lairOfHydra, codes.hydraAwakenedAndEnraged),
  awakened(codes.hydraAwakenedAndEnraged, 'Hydra', 2, 1),
  build.enemy({
    code: codes.aquaticAbomination,
    name: 'Aquatic Abomination',
    traits: ['Monster', 'Abomination'],
    fight: 5,
    evade: 2,
    health: fixed(7),
    damage: 2,
    horror: 2,
    keywords: [{ name: 'hunter' }],
  }),
  build.enemy({
    code: codes.dagonsBrood,
    name: "Dagon's Brood",
    traits: ['Humanoid', 'Monster', 'Deep One'],
    quantity: 2,
    fight: 1,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 0,
    keywords: [
      spawn("Lair of Dagon or Gateway to Y'ha-nthlei (whichever is farther from you)"),
      { name: 'hunter' },
    ],
  }),
  build.enemy({
    code: codes.hydrasBrood,
    name: "Hydra's Brood",
    traits: ['Humanoid', 'Monster', 'Deep One'],
    quantity: 2,
    fight: 3,
    evade: 2,
    health: fixed(3),
    damage: 0,
    horror: 1,
    keywords: [
      spawn("Lair of Hydra or Gateway to Y'ha-nthlei (whichever is farther from you)"),
      { name: 'hunter' },
    ],
  }),
  handTreachery(codes.treacherousDepths, 'Treacherous Depths', ['Hazard'], 3, {
    keywords: [{ name: 'peril' }],
  }),
  handTreachery(codes.conspiracyOfDeepOnes, 'Conspiracy of Deep Ones', ['Scheme'], 2, {
    keywords: [{ name: 'peril' }],
    revelationTests: [{ skill: 'willpower', difficulty: 2 }],
    revelationDoom: [{ doom: 1, on: 'agenda' }],
  }),
  build.treachery({
    code: codes.thalassophobia,
    name: 'Thalassophobia',
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      ifCondition(
        thereAre(eachInPlay({ typeCode: 'location', flooded: 'any', investigators: { min: 1 } }), {
          max: 0,
        }),
        whenRevealed(gainSurge()),
      ),
      whenRevealed(
        forEachCard(
          eachInPlay({ typeCode: 'location', flooded: 'partial' }),
          takeHorror(1, eachInvestigator({ at: thatCard() })),
        ),
        forEachCard(
          eachInPlay({ typeCode: 'location', flooded: 'full' }),
          direct(takeHorror(1, eachInvestigator({ at: thatCard() }))),
        ),
      ),
    ],
  }),
  {
    code: codes.divingSuit,
    name: 'Diving Suit',
    typeCode: 'asset',
    traits: [trait('Item'), trait('Armor')],
    encounterCode: INTO_THE_MAELSTROM_SET,
    quantity: 4,
    health: fixed(3),
    byHand: true,
    ...picturesOf(codes.divingSuit, 'front', 'png'),
  },
];

/**
 * Every card the scenario plays with: its own, the shared Innsmouth sets (Agents of Hydra,
 * Creatures of the Deep, Flooded Caverns, Shattered Memories, Syzygy) and the Core Set's Ancient
 * Evils.
 */
export const intoTheMaelstromCardDefs: readonly CardStats[] = [
  ...intoTheMaelstromOwnCardDefs,
  ...innsmouthEncounterCardDefs,
  ...theGatheringCardDefs.filter((card) => card.encounterCode === GATHERING_SETS.ancientEvils),
];

/** Card data for Into the Maelstrom; put it in the `EngineContext` to play it. */
export const intoTheMaelstromCards: CardDb = cardDbFrom(intoTheMaelstromCardDefs);

/** The encounter sets the setup gathers for the encounter deck. */
export const INTO_THE_MAELSTROM_ENCOUNTER_SETS = [
  INTO_THE_MAELSTROM_SET,
  INNSMOUTH_SETS.agentsOfHydra,
  INNSMOUTH_SETS.creaturesOfTheDeep,
  INNSMOUTH_SETS.floodedCaverns,
  INNSMOUTH_SETS.shatteredMemories,
  INNSMOUTH_SETS.syzygy,
  GATHERING_SETS.ancientEvils,
] as const;
