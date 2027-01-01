import {
  addChaosToken,
  afterTest,
  advanceAct,
  afterEngaging,
  atStage,
  attachedTo,
  cardCode,
  cardDbFrom,
  cardSteps,
  changeFloodLevel,
  decisionId,
  defeatEachInvestigator,
  discard,
  eachInPlay,
  eachInZone,
  encounterDeck,
  encounterDiscard,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  ifCondition,
  keysControlled,
  lead,
  locationOf,
  locationWithMost,
  mapId,
  move,
  onChosen,
  onlyCopy,
  outOfGame,
  perInvestigator,
  placeYourClues,
  playAreaOf,
  putLocationIntoPlay,
  randomCard,
  recordStory,
  rememberThat,
  rememberedOf,
  removeChaosToken,
  removeResourcesFromSelf,
  resignAction,
  resolutionId,
  setAside,
  setAsideCopy,
  shuffleEncounterDeck,
  skillTestOfEither,
  spawnEnemyAt,
  spawnEnemyEngagedWith,
  spawnEnemyExhaustedAt,
  spendKey,
  spendOneOf,
  takeHorror,
  thatCard,
  thereAre,
  trait,
  victoryDisplay,
  whenAdvanced,
  whenEachInvestigatorIsAt,
  whenRevealed,
  whenTokensOnSelf,
  yes,
  you,
  youControlOneOf,
  youMustEither,
  yourLocation,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardStats,
  type GridCell,
  type Key,
  type KeywordGrant,
  type Modifier,
} from '@arkham/engine';
import { picturesOf, prey, setBuilders } from '../card_builders';
import {
  INNSMOUTH_CODES,
  INNSMOUTH_SETS,
  innsmouthEncounterCardDefs,
  TIDAL_TUNNEL,
} from '../the_innsmouth_conspiracy/encounter_sets';
import { investigatorsHere, keyOnSelf, youControl } from '../the_innsmouth_conspiracy/keys';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY, recovered } from '../the_innsmouth_conspiracy/story';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import {
  SUSPECTS,
  VANISHING_OF_ELINA_HARPER_CODES,
  vanishingOfElinaHarperOwnCardDefs,
} from '../the_vanishing_of_elina_harper/cards';

/** ArkhamDB encounter set code of The Lair of Dagon, The Innsmouth Conspiracy's seventh scenario. */
const LAIR_OF_DAGON_SET = encounterSetCode('the_lair_of_dagon');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const LAIR_OF_DAGON_CODES = {
  reference: cardCode('07274'),
  theInitiationOne: cardCode('07275'),
  theInitiationTwo: cardCode('07276'),
  whatLurksBelowOne: cardCode('07277'),
  whatLurksBelowTwo: cardCode('07278'),
  theRitualAdvances: cardCode('07279'),
  theFirstOath: cardCode('07280'),
  theSecondOath: cardCode('07281'),
  theThirdOath: cardCode('07282'),
  grandEntryway: cardCode('07283'),
  hallOfBlood: cardCode('07284'),
  hallOfTheDeep: cardCode('07285'),
  foulCorridors: cardCode('07286'),
  hallOfLoyalty: cardCode('07287'),
  hallOfRebirth: cardCode('07288'),
  hallOfSilence: cardCode('07289'),
  doorwayToTheDepths: cardCode('07290'),
  lairOfDagon: cardCode('07291'),
  dagonDeepInSlumber: cardCode('07292a'),
  dagonAwakenedAndEnraged: cardCode('07292b'),
  apostleOfDagon: cardCode('07293'),
  cerenerianDeepOne: cardCode('07294'),
  fulfillTheOaths: cardCode('07295'),
  secretGathering: cardCode('07296'),
  esotericRitual: cardCode('07297'),
  heraldsOfTheDeep: cardCode('07298'),
  stoneBarrier: cardCode('07299'),
  yhanthleiStatueCursed: cardCode('07300'),
  yhanthleiStatueBlessed: cardCode('07300b'),
} as const;

/** The scenario's one resolution, R1, which act 3b, agenda 3b and no resolution all reach. */
export const LAIR_OF_DAGON_RESOLUTIONS = {
  captured: resolutionId('R1'),
} as const;

const codes = LAIR_OF_DAGON_CODES;
const build = setBuilders(LAIR_OF_DAGON_SET);

/** The Esoteric Order of Dagon's hall and, after act 1b, the caves below it: one map. */
export const ORDER_HALL = mapId('orderHall');

/**
 * The guide's layout, three rows: the Third Floor Hall on top, the Foul Corridors between the two
 * Second Floor Halls, the Grand Entryway between the two First Floor Halls at the foot.
 */
export const HALL_CELLS = {
  thirdFloor: cardSteps(1, 0),
  secondFloorLeft: cardSteps(0, 1),
  foulCorridors: cardSteps(1, 1),
  secondFloorRight: cardSteps(2, 1),
  firstFloorLeft: cardSteps(0, 2),
  grandEntryway: cardSteps(1, 2),
  firstFloorRight: cardSteps(2, 2),
} as const;

/**
 * Where act 1b puts the seven Tidal Tunnels, which the guide places nowhere in particular: the
 * places the removed halls leave round the Grand Entryway, which connects to each of them
 * (`toEachWithTrait`), all but the top middle one, which the Lair of Dagon takes on act 2b.
 */
export const CAVE_CELLS: readonly GridCell[] = [
  cardSteps(0, 0),
  cardSteps(2, 0),
  cardSteps(0, 1),
  cardSteps(1, 1),
  cardSteps(2, 1),
  cardSteps(0, 2),
  cardSteps(2, 2),
];

/** The Lair of Dagon's place, above the caves. */
export const LAIR_CELL: GridCell = cardSteps(1, 0);

/**
 * The scenario's Tidal Tunnels, one entry per copy: the Doorway to the Depths and the Flooded
 * Caverns' six, one for each of `CAVE_CELLS`.
 */
export const TIDAL_TUNNELS = [
  codes.doorwayToTheDepths,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.undergroundRiver,
  INNSMOUTH_CODES.undergroundRiver,
] as const;

/** The translation key prefix of the scenario's texts. */
const texts = 'scenario.theLairOfDagon';

/** What the table remembers: the Grand Entryway's, the Foul Corridors' and the Doorway's unlocks. */
export const LAIR_OF_DAGON_FACTS = {
  unlockedTheEntranceToTheCaves: `${texts}.unlockedTheEntranceToTheCaves`,
  unlockedTheThirdFloor: `${texts}.unlockedTheThirdFloor`,
  unlockedTheFinalDepths: `${texts}.unlockedTheFinalDepths`,
} as const;

const facts = LAIR_OF_DAGON_FACTS;

/** Whether the table remembers `fact`. */
const remembers = (fact: string): AbilityCondition => ({
  kind: 'valueOf',
  value: rememberedOf(fact),
  min: 1,
});

/** "The blue, red, white, or yellow key", which the acts and Hall of Loyalty spend. */
const FOUR_KEYS = ['blue', 'red', 'white', 'yellow'] as const satisfies readonly Key[];

/** Every key of the scenario, for "spend 1 key". */
const EVERY_KEY = [
  'black',
  'blue',
  'green',
  'purple',
  'red',
  'white',
  'yellow',
] as const satisfies readonly Key[];

const suspect = trait('Suspect');

/** "If a jailbreak is listed under 'Memories Recovered'", which agenda 1b reads. */
const aJailbreak: AbilityCondition = recovered(INNSMOUTH_MEMORIES.aJailbreak);

/** "A [[Third Floor]] location, or the Grand Entryway if a [[Third Floor]] location is not in play." */
const thirdFloorOrEntryway = (
  spawn: (at: ReturnType<typeof eachInPlay>) => AbilityEffect,
  ...then: AbilityEffect[]
): Ability[] => {
  const thirdFloor = eachInPlay({ typeCode: 'location', trait: trait('Third Floor') });
  const spawnEach = (at: ReturnType<typeof eachInPlay>): AbilityEffect[] => [
    forEachCard(theSetAsideSuspect, spawn(at), ...then),
  ];
  return [
    ifCondition(
      { kind: 'allOf', conditions: [aJailbreak, thereAre(thirdFloor, { min: 1 })] },
      whenAdvanced(...spawnEach(thirdFloor)),
    ),
    ifCondition(
      { kind: 'allOf', conditions: [aJailbreak, thereAre(thirdFloor, { max: 0 })] },
      whenAdvanced(...spawnEach(eachInPlay({ code: codes.grandEntryway }))),
    ),
  ];
};

/** The set-aside Suspect a jailbreak set aside at setup. */
const theSetAsideSuspect = eachInZone(setAside, { typeCode: 'enemy', trait: suspect });

/** "Add N [curse] tokens to the chaos bag", for the scenario. */
const addCurses = (count: number): AbilityEffect[] =>
  Array.from({ length: count }, () => addChaosToken('curse', 'scenario'));

/** "Remove N [curse] tokens from the chaos bag": as many as the bag holds, for the scenario. */
const removeCurses = (count: number): AbilityEffect[] =>
  Array.from({ length: count }, () => removeChaosToken('curse', 'scenario'));

/**
 * Agenda 1b (v. I), Encounter in the Deep: "Add 2 [curse] tokens to the chaos bag. … If a
 * jailbreak is listed under 'Memories Recovered', spawn the set-aside [[Suspect]] enemy at a
 * [[Third Floor]] location, or at the Grand Entryway if a [[Third Floor]] location is not in play
 * (ignoring that enemy's revelation ability). Place the set-aside blue key on that enemy.
 * Otherwise, the lead investigator searches the encounter deck for a [[Cultist]] enemy and spawns
 * it in a connecting location. Shuffle the encounter deck." The connecting location is one
 * connecting to the lead investigator's, our reading, as the lead searches.
 */
const encounterInTheDeepOne: readonly Ability[] = [
  whenAdvanced(...addCurses(2)),
  ...thirdFloorOrEntryway(
    (at) => spawnEnemyAt(thatCard(), { ref: 'pick', among: at, chooser: 'lead' }),
    { type: 'MoveKey', key: 'blue', to: { kind: 'card', cardId: thatCard() } },
  ),
  ifCondition(
    { kind: 'not', condition: aJailbreak },
    whenAdvanced(
      onChosen(
        {
          ref: 'pick',
          among: eachInZone(encounterDeck, { typeCode: 'enemy', trait: trait('Cultist') }),
          chooser: 'lead',
        },
        spawnEnemyAt(thatCard(), {
          ref: 'pick',
          among: eachInPlay({ typeCode: 'location', connectedTo: locationOf(lead()) }),
          chooser: 'lead',
        }),
      ),
      shuffleEncounterDeck(),
    ),
  ),
];

/**
 * Agenda 1b (v. II), Encounter in the Deep: "Remove 2 [curse] tokens from the chaos bag. … If a
 * jailbreak is listed …, spawn the set-aside [[Suspect]] enemy at a [[Third Floor]] location, or
 * at the Grand Entryway … That enemy enters play exhausted. Otherwise, nothing else happens."
 */
const encounterInTheDeepTwo: readonly Ability[] = [
  whenAdvanced(...removeCurses(2)),
  ...thirdFloorOrEntryway((at) =>
    spawnEnemyExhaustedAt(thatCard(), { ref: 'pick', among: at, chooser: 'lead' }),
  ),
];

/**
 * Agenda 2b (v. II), Dawson Returns: "Remove 4 [curse] tokens from the chaos bag. Choose an
 * investigator to take control of the set-aside Thomas Dawson story asset." Dawson taking up no
 * ally slot and the spent key the investigator may take are the players'.
 */
const dawsonReturns: Ability = whenAdvanced(
  ...removeCurses(4),
  move(
    setAsideCopy(VANISHING_OF_ELINA_HARPER_CODES.thomasDawson),
    playAreaOf({
      ref: 'pick',
      among: { ref: 'eachInvestigator' },
      chooser: 'lead',
    }),
  ),
);

/**
 * Agenda 3b, An Awakening: "Each investigator who has not resigned is defeated and suffers 1
 * mental trauma. In your Campaign Log, record Dagon has awakened. (→R1)"
 */
const anAwakening: Ability = whenAdvanced(
  defeatEachInvestigator({ trauma: 'mental' }),
  recordStory(INNSMOUTH_STORY.dagonHasAwakened, yes),
  endScenario(LAIR_OF_DAGON_RESOLUTIONS.captured),
);

/** Every act's "Each [[Suspect]] enemy gets +1 [per_investigator] health". */
const suspectsTougher: readonly Modifier[] = [
  { value: 'health', of: 'eachEnemy', matching: { trait: suspect }, by: perInvestigator(1) },
];

/** Every act's "Each [[Suspect]] enemy … loses aloof": one grant listing every Suspect's code. */
const suspectsLoseAloof: readonly KeywordGrant[] = [
  { loses: 'aloof', of: 'eachEnemy', codes: SUSPECTS.map(({ code }) => code) },
];

/** The choice of key an ability spends among those the investigator controls. */
const SPEND_KEY_DECISION = decisionId('theLairOfDagon.spendKey');

/**
 * Every act's "[fast] Spend the blue, red, white, or yellow key: Discard each [[Obstacle]] card
 * attached to your location."
 */
const clearTheObstacles: CardAction = {
  free: true,
  condition: youControlOneOf(FOUR_KEYS),
  effects: [
    spendOneOf(SPEND_KEY_DECISION, FOUR_KEYS),
    forEachCard(
      eachInZone(attachedTo(yourLocation()), { trait: trait('Obstacle') }),
      discard(thatCard()),
    ),
  ],
};

/**
 * Each act as printed: its name and abilities, plus what every act's front prints besides its
 * objective. The builder takes no modifiers or keyword grants, so they go on the built card.
 */
const oath = (
  code: CardStats['code'],
  name: string,
  stage: number,
  abilities: readonly Ability[],
): CardStats => ({
  ...build.act({ code, name, stage, actions: [clearTheObstacles], abilities }),
  modifiers: suspectsTougher,
  keywordGrants: suspectsLoseAloof,
});

/** "Shuffle each set-aside [card] into the encounter deck." */
const shuffleSetAsideIn = (code: CardStats['code']): AbilityEffect =>
  move(eachInZone(setAside, { code }), encounterDeck, 'shuffled');

/**
 * Act 1b, Secrecy: "If a [[Suspect]] enemy is in play, remove it from the game. Remove each
 * location other than Grand Entryway from the game (or add them to the victory display if they
 * have Victory X and no clues on them), discarding each card at those locations. Shuffle the
 * set-aside Tidal Tunnel locations and put each of them into play. Increase the flood level of each
 * location. Shuffle each set-aside Syzygy and Tidal Alignment card into the encounter deck, along
 * with the encounter discard pile." The investigators are all at the Grand Entryway by then.
 */
const secrecy: Ability = whenAdvanced(
  move(eachInPlay({ typeCode: 'enemy', trait: suspect }), outOfGame),
  forEachCard(eachInPlay({ typeCode: 'location', withoutName: 'Grand Entryway' }), {
    type: 'RemoveLocation',
    locationId: thatCard(),
    victory: true,
  }),
  ...CAVE_CELLS.map((at) =>
    onChosen(
      randomCard(eachInZone(setAside, { typeCode: 'location', trait: trait('Cave') })),
      ...putLocationIntoPlay(thatCard(), ORDER_HALL, { at }),
    ),
  ),
  forEachCard(eachInPlay({ typeCode: 'location' }), changeFloodLevel('increase', thatCard())),
  shuffleSetAsideIn(INNSMOUTH_CODES.syzygy),
  shuffleSetAsideIn(INNSMOUTH_CODES.tidalAlignment),
  move(eachInZone(encounterDiscard), encounterDeck, 'shuffled'),
);

/**
 * Act 2b, Loyalty: "Put the set-aside Lair of Dagon location into play, fully flooded. Put the
 * set-aside Dagon enemy into play at Lair of Dagon, (Deep in Slumber) side faceup. Check the
 * current agenda. If it is agenda 1a, add 10 [curse] tokens to the chaos bag. If it is agenda 2a,
 * add 5 [curse] tokens."
 */
const loyalty: readonly Ability[] = [
  whenAdvanced(
    ...putLocationIntoPlay(codes.lairOfDagon, ORDER_HALL, { at: LAIR_CELL }),
    changeFloodLevel('full', onlyCopy(codes.lairOfDagon)),
    spawnEnemyAt(setAsideCopy(codes.dagonDeepInSlumber), onlyCopy(codes.lairOfDagon)),
  ),
  ifCondition(atStage('agenda', [1]), whenAdvanced(...addCurses(10))),
  ifCondition(atStage('agenda', [2]), whenAdvanced(...addCurses(5))),
];

/**
 * Act 3b, Rebirth: "record the Order's ritual was disrupted. If Dagon (Deep in Slumber) is in
 * play, record Dagon still slumbers. If Dagon (Awakened and Enraged) is in play or in the victory
 * display, record Dagon has awakened. (→R1)"
 */
const rebirth: readonly Ability[] = [
  whenAdvanced(recordStory(INNSMOUTH_STORY.theOrdersRitualWasDisrupted, yes)),
  ifCondition(
    thereAre(eachInPlay({ code: codes.dagonDeepInSlumber }), { min: 1 }),
    whenAdvanced(recordStory(INNSMOUTH_STORY.dagonStillSlumbers, yes)),
  ),
  ifCondition(
    {
      kind: 'anyOf',
      conditions: [
        thereAre(eachInPlay({ code: codes.dagonAwakenedAndEnraged }), { min: 1 }),
        thereAre(eachInZone(victoryDisplay, { code: codes.dagonAwakenedAndEnraged }), { min: 1 }),
      ],
    },
    whenAdvanced(recordStory(INNSMOUTH_STORY.dagonHasAwakened, yes)),
  ),
  whenAdvanced(endScenario(LAIR_OF_DAGON_RESOLUTIONS.captured)),
];

/** Whether each investigator still playing is at the Grand Entryway. */
const everyoneAtTheEntryway: AbilityCondition = thereAre(
  { ref: 'eachInvestigator', notAt: onlyCopy(codes.grandEntryway) },
  { max: 0 },
);

/**
 * Act 1's "Objective – If each surviving investigator is at Grand Entryway and the investigators
 * have 'unlocked the entrance to the caves,' advance": checked as one enters the Grand Entryway or
 * is eliminated (`whenEachInvestigatorIsAt`) and as the table comes to remember the unlock,
 * whichever comes last.
 */
const cavesObjective: readonly Ability[] = [
  ...whenEachInvestigatorIsAt(codes.grandEntryway, advanceAct()).map((ability) => ({
    ...ability,
    condition: {
      kind: 'allOf' as const,
      conditions: [
        ...(ability.condition ? [ability.condition] : []),
        remembers(facts.unlockedTheEntranceToTheCaves),
      ],
    },
  })),
  {
    window: { on: 'remembered' },
    condition: {
      kind: 'allOf',
      conditions: [everyoneAtTheEntryway, remembers(facts.unlockedTheEntranceToTheCaves)],
    },
    effects: [advanceAct()],
  },
];

/** Act 2's "Objective – If an investigator has 'unlocked the final depths,' advance." */
const finalDepthsObjective: Ability = {
  window: { on: 'remembered' },
  condition: remembers(facts.unlockedTheFinalDepths),
  effects: [advanceAct()],
};

/**
 * The Grand Entryway's "[action] Investigators at the Grand Entryway spend the purple key and 3
 * [per_investigator] clues, as a group: Remember that you have 'unlocked the entrance to the
 * caves'": the key may be held by any of them. Act 1's objective then advances if everyone is
 * there already.
 */
const openTheCaves: CardAction = {
  condition: {
    kind: 'valueOf',
    value: keysControlled(investigatorsHere, { key: 'purple', together: true }),
    min: 1,
  },
  cost: { spend: 'groupClues', amount: perInvestigator(3), at: codes.grandEntryway },
  effects: [spendKey('purple'), rememberThat(facts.unlockedTheEntranceToTheCaves)],
};

/**
 * The Doorway to the Depths' "[action] Investigators at the Doorway to the Depths spend the green
 * key and 3 [per_investigator] clues, as a group: Remember that you have 'unlocked the final
 * depths'", which act 2's objective reads.
 */
const openTheFinalDepths: CardAction = {
  condition: {
    kind: 'valueOf',
    value: keysControlled(investigatorsHere, { key: 'green', together: true }),
    min: 1,
  },
  cost: { spend: 'groupClues', amount: perInvestigator(3), at: codes.doorwayToTheDepths },
  effects: [spendKey('green'), rememberThat(facts.unlockedTheFinalDepths)],
};

/** The choice of the Lair of Dagon's test and the key it may spend. */
const LAIR_TEST_DECISION = decisionId('theLairOfDagon.lairTest');
const LAIR_KEY_DECISION = decisionId('theLairOfDagon.lairKey');

/** The current act, where the Lair of Dagon's clues go. */
const theCurrentAct = eachInPlay({ typeCode: 'act' });

/**
 * The Lair of Dagon's "[action]: Test [willpower] (3) or [agility] (3). If you succeed, place 1 of
 * your clues on the current act. You may spend 1 key to place 1 more of your clues on the current
 * act."
 */
const disruptTheRitual: CardAction = {
  effects: [
    skillTestOfEither(LAIR_TEST_DECISION, ['willpower', 'agility'], 3, {
      onPass: [
        forEachCard(theCurrentAct, placeYourClues(1, you(), thatCard())),
        youMustEither(LAIR_KEY_DECISION, `${texts}.lairKey.prompt`, [
          ...EVERY_KEY.map((key) => ({
            id: key,
            label: `keys.spend.${key}`,
            when: youControl(key),
            effects: [
              spendKey(key),
              forEachCard(theCurrentAct, placeYourClues(1, you(), thatCard())),
            ],
          })),
          { id: 'none', label: `${texts}.lairKey.none`, effects: [] },
        ]),
      ],
    }),
  ],
};

/**
 * Dagon (Deep in Slumber)'s "[action] Spend 1 key: Remove 1 resource from Dagon."
 */
const soothe: CardAction = {
  condition: youControlOneOf(EVERY_KEY),
  effects: [spendOneOf(SPEND_KEY_DECISION, EVERY_KEY), removeResourcesFromSelf(1)],
};

/** "A [[Ground Floor]] location", and so on, of the hall. */
const hall = (
  floor: 'Ground Floor' | 'Second Floor' | 'Third Floor',
  options: Omit<Parameters<typeof build.location>[0], 'traits'> & { extraTraits?: string[] },
): CardStats => {
  const { extraTraits = [], ...rest } = options;
  return build.location({ ...rest, traits: [floor, ...extraTraits] });
};

/** One side of the Y'ha-nthlei Statue story asset, Cursed or Blessed, with its picture. */
const statueSide = (code: CardStats['code'], traits: readonly string[]): CardStats => ({
  code,
  name: "Y'ha-nthlei Statue",
  typeCode: 'asset',
  unique: true,
  traits: traits.map(trait),
  encounterCode: LAIR_OF_DAGON_SET,
  quantity: 1,
  byHand: true,
  ...picturesOf(code, 'front', 'jpg'),
});

/**
 * The Lair of Dagon's own cards as printed, entered by hand from ArkhamDB, the connection symbols
 * read from the card pictures. Rules are printed values, keywords and:
 * - agendas 1b (both versions: curses, the jailbreak's Suspect with the blue key or the lead's
 *   Cultist from the encounter deck), 2b (curses, Dawson to the lead's pick), 3b (defeat,
 *   trauma, record, R1);
 * - each act's Suspects with +1 [per_investigator] health and no aloof and its fast Obstacle
 *   discard for a key; act 1's objective (everyone at the Grand Entryway with the caves
 *   unlocked), 1b (`secrecy`), act 2's objective through the Doorway's unlock, 2b (`loyalty`),
 *   act 3's clues on it, 3b's records;
 * - the Grand Entryway connected to each Cave (`toEachWithTrait`), its resign and unlock; the keys
 *   the Hall of Blood (red), the Hall of Silence (purple), the Doorway (green, on the location
 *   with the most clues) and the Apostle of Dagon (black) take; Hall of Blood's horror on a failed
 *   investigation; the Hall of the Deep's statue for the red key and its flood; the Foul
 *   Corridors' unlock for the black key; the Third Floor Hall closed until then; Hall of
 *   Rebirth's Apostle; the Lair of Dagon's test that places clues on the act, one more for a key;
 * - Dagon asleep unable to attack, be engaged or attacked, a key taking a resource off him;
 *   awake massive with +6 [per_investigator] health; the Cerenerian Deep Ones' curses on
 *   engaging.
 * By hand: struggling for air, Dawson's ally slot and his spent key, the Suspects' parley, Hall of
 * Loyalty's choice of three, the Hall of Silence's and Dagon's forced abilities after a failed
 * test (both sides, Dagon flipping with `FlipCard`), the Lair's test of the lowest skill as
 * someone enters, the Apostle's curse when damaged, the statue, and the treacheries.
 */
export const lairOfDagonOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theInitiationOne,
    name: 'The Initiation (v. I)',
    stage: 1,
    doom: 6,
    abilities: encounterInTheDeepOne,
  }),
  build.agenda({
    code: codes.theInitiationTwo,
    name: 'The Initiation (v. II)',
    stage: 1,
    doom: 6,
    abilities: encounterInTheDeepTwo,
  }),
  build.agenda({
    code: codes.whatLurksBelowOne,
    name: 'What Lurks Below (v. I)',
    stage: 2,
    doom: 6,
    abilities: [whenAdvanced(...addCurses(4))],
  }),
  build.agenda({
    code: codes.whatLurksBelowTwo,
    name: 'What Lurks Below (v. II)',
    stage: 2,
    doom: 6,
    abilities: [dawsonReturns],
  }),
  build.agenda({
    code: codes.theRitualAdvances,
    name: 'The Ritual Advances',
    stage: 3,
    doom: 6,
    abilities: [anAwakening],
  }),
  oath(codes.theFirstOath, 'The First Oath', 1, [...cavesObjective, secrecy]),
  oath(codes.theSecondOath, 'The Second Oath', 2, [finalDepthsObjective, ...loyalty]),
  oath(codes.theThirdOath, 'The Third Oath', 3, [
    whenTokensOnSelf('clue', perInvestigator(3), advanceAct()),
    ...rebirth,
  ]),
  {
    ...hall('Ground Floor', {
      code: codes.grandEntryway,
      name: 'Grand Entryway',
      shroud: 1,
      cluesPerInvestigator: 0,
      symbol: 'triangle',
      connectsTo: ['square', 'star', 'plus', 'clover'],
      actions: [resignAction(), openTheCaves],
    }),
    connections: { toEachWithTrait: trait('Cave') },
  },
  hall('Ground Floor', {
    code: codes.hallOfBlood,
    name: 'Hall of Blood',
    unrevealedName: 'First Floor Hall',
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'square',
    unrevealedSymbol: 'clover',
    connectsTo: ['triangle'],
    abilities: [whenRevealed(keyOnSelf('red')), afterTest('investigate', 'fail', takeHorror(1))],
  }),
  hall('Ground Floor', {
    code: codes.hallOfTheDeep,
    name: 'Hall of the Deep',
    unrevealedName: 'First Floor Hall',
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'plus',
    unrevealedSymbol: 'clover',
    connectsTo: ['triangle'],
    abilities: [whenRevealed(changeFloodLevel('increase'))],
    actions: [
      {
        condition: youControl('red'),
        effects: [
          spendKey('red'),
          move(setAsideCopy(codes.yhanthleiStatueCursed), playAreaOf(you())),
        ],
      },
    ],
  }),
  hall('Second Floor', {
    code: codes.foulCorridors,
    name: 'Foul Corridors',
    extraTraits: ['Passageway'],
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'star',
    connectsTo: ['triangle', 'heart', 'moon', 'double_slash', 'hourglass'],
    actions: [
      {
        condition: youControl('black'),
        effects: [spendKey('black'), rememberThat(facts.unlockedTheThirdFloor)],
      },
    ],
  }),
  hall('Second Floor', {
    code: codes.hallOfLoyalty,
    name: 'Hall of Loyalty',
    unrevealedName: 'Second Floor Hall',
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'double_slash',
    unrevealedSymbol: 'hourglass',
    connectsTo: ['star'],
  }),
  {
    ...hall('Second Floor', {
      code: codes.hallOfRebirth,
      name: 'Hall of Rebirth',
      unrevealedName: 'Second Floor Hall',
      shroud: 2,
      cluesPerInvestigator: 0,
      symbol: 'heart',
      unrevealedSymbol: 'hourglass',
      connectsTo: ['star'],
      abilities: [whenRevealed(spawnEnemyEngagedWith(setAsideCopy(codes.apostleOfDagon), you()))],
    }),
    clues: fixed(1),
  },
  hall('Third Floor', {
    code: codes.hallOfSilence,
    name: 'Hall of Silence',
    unrevealedName: 'Third Floor Hall',
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'moon',
    connectsTo: ['star'],
    abilities: [whenRevealed(keyOnSelf('purple'))],
    restrictions: [
      {
        cannot: 'moveInto',
        of: 'self',
        unrevealed: true,
        while: { kind: 'not', condition: remembers(facts.unlockedTheThirdFloor) },
      },
    ],
  }),
  {
    ...build.location({
      code: codes.doorwayToTheDepths,
      name: 'Doorway to the Depths',
      unrevealedName: TIDAL_TUNNEL,
      traits: ['Cave'],
      shroud: 5,
      cluesPerInvestigator: 0,
      symbol: 'circle',
      unrevealedSymbol: 'blank',
      connectsTo: ['diamond'],
      abilities: [
        whenRevealed({
          type: 'MoveKey',
          key: 'green',
          to: { kind: 'card', cardId: locationWithMost('clue') },
        }),
      ],
      actions: [openTheFinalDepths],
    }),
    clues: fixed(1),
  },
  build.location({
    code: codes.lairOfDagon,
    name: 'Lair of Dagon',
    traits: ["Y'ha-nthlei", 'Lair'],
    shroud: 3,
    cluesPerInvestigator: 3,
    victory: 1,
    symbol: 'diamond',
    connectsTo: ['circle'],
    actions: [disruptTheRitual],
  }),
  {
    ...build.enemy({
      code: codes.dagonDeepInSlumber,
      name: 'Dagon',
      unique: true,
      traits: ['Ancient One', 'Elite'],
      damage: 0,
      horror: 0,
      restrictions: [
        { cannot: 'attack', of: 'self' },
        { cannot: 'engaged', of: 'self' },
        { cannot: 'beAttacked', of: 'self' },
        { cannot: 'beEvaded', of: 'self' },
        { cannot: 'damaged', of: 'self' },
      ],
      actions: [soothe],
    }),
    back: codes.dagonAwakenedAndEnraged,
  },
  build.enemy({
    code: codes.dagonAwakenedAndEnraged,
    name: 'Dagon',
    unique: true,
    traits: ['Ancient One', 'Elite'],
    fight: 4,
    evade: 4,
    health: fixed(6),
    damage: 2,
    horror: 3,
    victory: 1,
    keywords: [{ name: 'massive' }],
    modifiers: [{ value: 'health', of: 'self', by: perInvestigator(6) }],
  }),
  build.enemy({
    code: codes.apostleOfDagon,
    name: 'Apostle of Dagon',
    traits: ['Humanoid', 'Hybrid', 'Cultist'],
    fight: 2,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 1,
    victory: 1,
    modifiers: [{ value: 'health', of: 'self', by: perInvestigator(1) }],
    abilities: [{ window: { on: 'enteredPlay' }, effects: [keyOnSelf('black')] }],
  }),
  build.enemy({
    code: codes.cerenerianDeepOne,
    name: 'Cerenerian Deep One',
    traits: ['Humanoid', 'Monster', 'Deep One'],
    quantity: 2,
    fight: 2,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [prey('Lowest [willpower]'), { name: 'hunter' }],
    abilities: [afterEngaging(...addCurses(2))],
  }),
  build.treachery({
    code: codes.fulfillTheOaths,
    name: 'Fulfill the Oaths',
    traits: ['Hazard'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.secretGathering,
    name: 'Secret Gathering',
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 4 }],
    revelationWounds: [{ damage: 0, horror: 1 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.esotericRitual,
    name: 'Esoteric Ritual',
    traits: ['Hex'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 4 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.heraldsOfTheDeep,
    name: 'Heralds of the Deep',
    traits: ['Curse'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.stoneBarrier,
    name: 'Stone Barrier',
    traits: ['Obstacle'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  {
    ...statueSide(codes.yhanthleiStatueCursed, ['Item', 'Relic', 'Cursed']),
    back: codes.yhanthleiStatueBlessed,
  },
  statueSide(codes.yhanthleiStatueBlessed, ['Item', 'Relic', 'Blessed']),
];

/**
 * Every card the scenario plays with: its own, the shared Innsmouth sets (Agents of Dagon, Flooded
 * Caverns, Syzygy), The Midnight Masks' Dark Cult and Locked Doors, and from The Vanishing of
 * Elina Harper the Suspects a jailbreak may set aside and Thomas Dawson.
 */
export const lairOfDagonCardDefs: readonly CardStats[] = [
  ...lairOfDagonOwnCardDefs,
  ...innsmouthEncounterCardDefs,
  ...theMidnightMasksCardDefs.filter(
    (card) =>
      card.encounterCode === MIDNIGHT_MASKS_SETS.darkCult ||
      card.encounterCode === MIDNIGHT_MASKS_SETS.lockedDoors,
  ),
  ...vanishingOfElinaHarperOwnCardDefs.filter(
    (card) =>
      card.code === VANISHING_OF_ELINA_HARPER_CODES.thomasDawson ||
      SUSPECTS.some(({ code }) => code === card.code),
  ),
];

/** Card data for The Lair of Dagon; put it in the `EngineContext` to play it. */
export const lairOfDagonCards: CardDb = cardDbFrom(lairOfDagonCardDefs);

/** The encounter sets the setup gathers for the encounter deck. */
export const LAIR_OF_DAGON_ENCOUNTER_SETS = [
  LAIR_OF_DAGON_SET,
  INNSMOUTH_SETS.agentsOfDagon,
  INNSMOUTH_SETS.floodedCaverns,
  INNSMOUTH_SETS.syzygy,
  MIDNIGHT_MASKS_SETS.darkCult,
  MIDNIGHT_MASKS_SETS.lockedDoors,
] as const;
