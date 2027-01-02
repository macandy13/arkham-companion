import {
  addChaosToken,
  addToStoryList,
  afterEngaging,
  afterEntering,
  aLocation,
  leadDecides,
  anInvestigator,
  fixed,
  onlyCopy,
  anyInvestigator,
  barriersAround,
  cardCode,
  cardDbFrom,
  changeBarriers,
  changeFloodLevel,
  decisionId,
  defeatEachInvestigator,
  discardAsset,
  discardAtRandom,
  drawTopEncounterCards,
  eachInPlay,
  eachInvestigator,
  eachInZone,
  encounterDeck,
  encounterSetCode,
  endScenario,
  forEachCard,
  gainSurge,
  ifThereAre,
  keysControlled,
  mapId,
  move,
  moveBarrier,
  moveIgnoringBarriers,
  moveTo,
  noCluesHere,
  placeBarrier,
  placeRandomFaceDownKey,
  playAreaOf,
  readFlashback,
  reaction,
  recordStory,
  removeBarrier,
  removeChaosToken,
  resignAction,
  resolutionId,
  self,
  setAside,
  setAsideCopy,
  shuffleEncounterDiscard,
  skillTest,
  skillTestOfEither,
  spawnEnemyAt,
  spawnEnemyExhaustedAt,
  takeDamage,
  takeHorror,
  thatCard,
  thereAre,
  trait,
  whenAdvanced,
  whenEachUndefeatedInvestigatorResigned,
  whenRevealed,
  yes,
  you,
  youMustEither,
  yourLocation,
  advanceAct,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardCode,
  type CardDb,
  type CardStats,
  type ChaosToken,
  type KeywordGrant,
  type Modifier,
  yourLocationIsFlooded,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { DEVOURER_BELOW_SETS, theDevourerBelowCardDefs } from '../the_devourer_below/cards';
import {
  innsmouthEncounterCardDefs,
  INNSMOUTH_SETS,
} from '../the_innsmouth_conspiracy/encounter_sets';
import { youControl } from '../the_innsmouth_conspiracy/keys';
import {
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  type InnsmouthMemory,
} from '../the_innsmouth_conspiracy/story';
import {
  SUSPECTS,
  VANISHING_OF_ELINA_HARPER_CODES,
  vanishingOfElinaHarperOwnCardDefs,
} from '../the_vanishing_of_elina_harper/cards';

/** ArkhamDB encounter set code of In Too Deep, The Innsmouth Conspiracy's third scenario. */
export const IN_TOO_DEEP_SET = encounterSetCode('in_too_deep');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const IN_TOO_DEEP_CODES = {
  reference: cardCode('07123'),
  barricadedStreets: cardCode('07124'),
  relentlessTide: cardCode('07125'),
  floodedStreets: cardCode('07126'),
  rageOfTheDeep: cardCode('07127'),
  throughTheLabyrinth: cardCode('07128'),
  esotericOrderOfDagon: cardCode('07129'),
  sawboneAlley: cardCode('07130'),
  shorewardSlums: cardCode('07131'),
  theHouseOnWaterStreet: cardCode('07132'),
  innsmouthJail: cardCode('07133'),
  newChurchGreen: cardCode('07134'),
  theLittleBookshop: cardCode('07135'),
  fishStreetBridge: cardCode('07136'),
  firstNationalGrocery: cardCode('07137'),
  innsmouthHarbour: cardCode('07138'),
  innsmouthSquare: cardCode('07139'),
  gilmanHouse: cardCode('07140'),
  marshRefinery: cardCode('07141'),
  railroadStation: cardCode('07142'),
  desolateCoastline: cardCode('07143'),
  innsmouthShoggoth: cardCode('07144'),
  ravagerFromTheDeep: cardCode('07145'),
  emergingDeepOne: cardCode('07146'),
  deepOneInvasion: cardCode('07147'),
  pulledBack: cardCode('07148'),
  inundated: cardCode('07149'),
  joeSargent: cardCode('07150'),
  teachingsOfTheOrder: cardCode('07151'),
  /** Night of the Zealot's Young Deep One (Agents of Cthulhu), two of which wait set aside. */
  youngDeepOne: cardCode('01181'),
} as const;

const codes = IN_TOO_DEEP_CODES;

/** In Too Deep's only ending: R1, once each investigator still in the game resigned (act 1). */
export const IN_TOO_DEEP_RESOLUTIONS = { escaped: resolutionId('R1') } as const;

/** The streets of Innsmouth, the scenario's one map. */
export const INNSMOUTH_TOWN = mapId('innsmouth');

const build = setBuilders(IN_TOO_DEEP_SET);
const story = INNSMOUTH_STORY;

/** The translation key prefix of the scenario's own texts. */
const texts = 'scenario.inTooDeep';

/** The investigators together control `min` or more keys ("If the investigators control 2 or more keys, as a group"). */
const theInvestigatorsControl = (min: number): AbilityCondition => ({
  kind: 'valueOf',
  value: keysControlled(eachInvestigator(), { together: true }),
  min,
});

/**
 * A location's "[fast] If …: Parley. Read Flashback [n] in the Campaign Guide.", with what the
 * flashback does after its memory under "Memories Recovered". The guide offers each flashback
 * once, so the action is limited to once per game for the group.
 */
const flashbackAction = (
  condition: AbilityCondition,
  flashback: number,
  memory: InnsmouthMemory,
  ...then: AbilityEffect[]
): CardAction => ({
  designator: 'parley',
  free: true,
  limit: { per: 'game', group: true },
  condition,
  effects: [readFlashback(flashback), addToStoryList(story.memoriesRecovered, [memory]), ...then],
});

/** Flashback VIII: "Choose and remove one of the following chaos tokens from the chaos bag for the remainder of the campaign." */
const removeOneSymbol = youMustEither(
  decisionId('inTooDeep.jailbreak'),
  `${texts}.jailbreak.prompt`,
  (['cultist', 'tablet', 'elderThing'] as const satisfies readonly ChaosToken[]).map((token) => ({
    id: token,
    label: `${texts}.jailbreak.${token}`,
    effects: [removeChaosToken(token, 'campaign')],
  })),
);

/**
 * Flashback VI: "Any one investigator may choose to add Teachings of the Order to their deck,
 * immediately putting it into play under their control": the group decides whether anyone takes
 * it, the lead when it can't agree, and the player adds it to their own deck.
 */
const teachingsOfTheOrderOffered = leadDecides(
  decisionId('inTooDeep.teachings'),
  `${texts}.teachings.prompt`,
  [
    {
      id: 'take',
      label: `${texts}.teachings.take`,
      effects: [move(setAsideCopy(codes.teachingsOfTheOrder), playAreaOf(anyInvestigator()))],
    },
    { id: 'leave', label: `${texts}.teachings.leave`, effects: [] },
  ],
);

/** "Parley. Remove 1 barrier between this location and a connecting location", after `before`. */
const parley = (
  options: Omit<CardAction, 'effects' | 'designator'>,
  ...before: AbilityEffect[]
): CardAction => ({ ...options, designator: 'parley', effects: [...before, removeBarrier()] });

/** A parley whose test must pass first ("Test [intellect] (3). If you succeed, remove 1 barrier …"). */
const parleyAfterTest = (
  options: Omit<CardAction, 'effects' | 'designator'>,
  test: (onPass: AbilityEffect[]) => AbilityEffect,
): CardAction => ({ ...options, designator: 'parley', effects: [test([removeBarrier()])] });

/** "Forced – After this location is revealed: Randomly choose 1 of the set-aside facedown keys and place it on this location." */
const keyAsRevealed: Ability = whenRevealed(placeRandomFaceDownKey());

/** A street of Innsmouth: unrevealed at first; connected to the streets beside it (`connectsAdjacent`). */
function street(
  options: Omit<Parameters<typeof build.location>[0], 'cluesPerInvestigator'> & {
    clues: number | { fixed: number };
  },
): CardStats {
  const { clues, ...rest } = options;
  if (typeof clues === 'number') return build.location({ ...rest, cluesPerInvestigator: clues });
  // Three streets print their clue without the per-investigator icon.
  return { ...build.location({ ...rest, cluesPerInvestigator: 0 }), clues: fixed(clues.fixed) };
}

/**
 * Each agenda's "Each [[Suspect]] enemy loses aloof": the Suspects The Vanishing of Elina Harper
 * put out for blood. Their "and cannot be parleyed with" is `withoutParley`.
 */
const suspectsLoseAloof: readonly KeywordGrant[] = [
  { loses: 'aloof', of: 'eachEnemy', codes: SUSPECTS.map(({ code }) => code) },
];

/**
 * Each agenda's "Forced – When your turn ends, if you are at a fully flooded location:" `effects`,
 * heard from the current agenda.
 */
const fullyFloodedAtTurnEnd = (...effects: AbilityEffect[]): Ability => ({
  window: { on: 'turnEnds', of: 'inPlay' },
  condition: yourLocationIsFlooded('full'),
  effects,
});

/** "Increase the flood level of each [[`traitName`]] location" (agendas 1b and 2b), each location with none of it left out. */
const floodEach = (traitName?: string): AbilityEffect =>
  forEachCard(
    eachInPlay({ typeCode: 'location', ...(traitName ? { trait: trait(traitName) } : {}) }),
    changeFloodLevel('increase', thatCard()),
  );

/** An agenda of In Too Deep: Suspects lose aloof, the fully flooded turn end and its back. */
function agenda(
  code: CardCode,
  name: string,
  stage: number,
  doom: number,
  atTurnEnd: readonly AbilityEffect[],
  back: Ability,
): CardStats {
  return {
    ...build.agenda({
      code,
      name,
      stage,
      doom,
      abilities: [fullyFloodedAtTurnEnd(...atTurnEnd), back],
    }),
    keywordGrants: suspectsLoseAloof,
  };
}

/**
 * Agenda 2b: "Spawn the set-aside Angry Mob at Innsmouth Square. Randomly choose 1 of the
 * set-aside facedown keys and place it on Angry Mob without looking at it."
 */
const pursuedByTownsfolk = whenAdvanced(
  floodEach('Midtown'),
  spawnEnemyAt(
    setAsideCopy(VANISHING_OF_ELINA_HARPER_CODES.angryMob),
    onlyCopy(codes.innsmouthSquare),
  ),
  placeRandomFaceDownKey(onlyCopy(VANISHING_OF_ELINA_HARPER_CODES.angryMob)),
);

/**
 * Inundated's "each connecting location with no barriers between them" that card effects may
 * place a barrier toward (not Desolate Coastline).
 */
const unbarredPaths = eachInPlay({
  typeCode: 'location',
  connectedTo: yourLocation(),
  barriersToward: { location: yourLocation(), max: 0 },
  takesBarriers: true,
});

/** Fish Street Bridge "gets +1 shroud for each barrier between it and any connecting location". */
const bridgeShroud: readonly Modifier[] = [
  { value: 'shroud', of: 'self', by: { per: barriersAround(self()), by: 1 } },
];

/**
 * In Too Deep's own cards as printed, entered by hand from ArkhamDB. The streets connect by lying
 * side by side (`ScenarioDefinition.connectsAdjacent`), so they print no symbols. Rules are
 * printed values, keywords and:
 * - the agendas' Suspects losing aloof, their Forced at the end of a turn on a fully flooded
 *   location and their backs (flooding, the shuffled Deep Ones, the Angry Mob with a face-down key,
 *   the encounter draws, and agenda 4b's record and defeat);
 * - act 1's fast barrier removal for 1 [per_investigator] + 1 clues and its objective once each
 *   surviving investigator resigned;
 * - the streets' parleys that remove or move a barrier, except Sawbone Alley's and First National
 *   Grocery's; the face-down keys placed as a street is revealed; Innsmouth Square's Shoggoth;
 *   Fish Street Bridge's shroud; Marsh Refinery's move; Innsmouth Harbour's move to The House on
 *   Water Street; Railroad Station's Forced and resign; Desolate Coastline refusing barriers;
 *   Flashbacks V to VIII;
 * - the Innsmouth Shoggoth ignoring barriers as it hunts, the Ravager's barrier after it engages,
 *   Pulled Back's move, Inundated's barriers and surge.
 * By hand: Sawbone Alley's and First National Grocery's parley tests, First National Grocery's
 * barrier after entering, the Shoggoth removing the barriers it moved through, the Ravager's
 * fight and evade while flooded, Emerging Deep One's revelation and attack, Deep One Invasion,
 * Pulled Back's keys, Joe Sargent's tickets and Teachings of the Order.
 */
export const inTooDeepOwnCardDefs: readonly CardStats[] = [
  agenda(
    codes.barricadedStreets,
    'Barricaded Streets',
    1,
    6,
    [takeDamage(1)],
    whenAdvanced(
      floodEach('Coastal'),
      move(eachInZone(setAside, { code: codes.ravagerFromTheDeep }), encounterDeck, 'shuffled'),
      move(eachInZone(setAside, { code: codes.youngDeepOne }), encounterDeck, 'shuffled'),
      shuffleEncounterDiscard(),
    ),
  ),
  agenda(
    codes.relentlessTide,
    'Relentless Tide',
    2,
    5,
    [takeDamage(1), takeHorror(1)],
    pursuedByTownsfolk,
  ),
  agenda(
    codes.floodedStreets,
    'Flooded Streets',
    3,
    4,
    [takeDamage(1), takeHorror(1), discardAtRandom(1)],
    whenAdvanced(floodEach(), drawTopEncounterCards(1, { who: eachInvestigator() })),
  ),
  agenda(
    codes.rageOfTheDeep,
    'Rage of the Deep',
    4,
    3,
    [takeDamage(1), takeHorror(1), discardAtRandom(2)],
    whenAdvanced(
      recordStory(story.innsmouthWasConsumedByTheRisingTide, yes),
      defeatEachInvestigator({ trauma: 'physical' }),
    ),
  ),
  build.act({
    code: codes.throughTheLabyrinth,
    name: 'Through the Labyrinth',
    stage: 1,
    abilities: [
      whenEachUndefeatedInvestigatorResigned(advanceAct()),
      whenAdvanced(endScenario(IN_TOO_DEEP_RESOLUTIONS.escaped)),
    ],
    actions: [
      {
        free: true,
        cost: { spend: 'groupClues', amount: { fixed: 1, perInvestigator: 1 } },
        effects: [removeBarrier(yourLocation())],
      },
    ],
  }),
  street({
    code: codes.esotericOrderOfDagon,
    name: 'Esoteric Order of Dagon',
    traits: ['Innsmouth', 'Midtown'],
    shroud: 4,
    clues: 1,
    abilities: [keyAsRevealed],
    actions: [parleyAfterTest({ actions: 2 }, (onPass) => skillTest('intellect', 3, { onPass }))],
  }),
  street({
    code: codes.sawboneAlley,
    name: 'Sawbone Alley',
    traits: ['Innsmouth'],
    shroud: 4,
    clues: 2,
    victory: 1,
    actions: [
      flashbackAction(
        theInvestigatorsControl(7),
        7,
        INNSMOUTH_MEMORIES.anIntervention,
        addChaosToken('+1', 'campaign'),
      ),
    ],
  }),
  street({
    code: codes.shorewardSlums,
    name: 'Shoreward Slums',
    traits: ['Innsmouth', 'Coastal', 'Midtown'],
    shroud: 2,
    clues: 1,
    abilities: [keyAsRevealed],
    actions: [parley({ free: true }, takeDamage(1))],
  }),
  street({
    code: codes.theHouseOnWaterStreet,
    name: 'The House on Water Street',
    traits: ['Innsmouth', 'Coastal'],
    shroud: 2,
    clues: 1,
    abilities: [keyAsRevealed],
    actions: [parley({ free: true, cost: { spend: 'handCards', amount: 1 } })],
  }),
  street({
    code: codes.innsmouthJail,
    name: 'Innsmouth Jail',
    traits: ['Innsmouth', 'Midtown'],
    shroud: 3,
    clues: 1,
    victory: 1,
    actions: [
      parley({ cost: { spend: 'resources', amount: 3 } }),
      flashbackAction(youControl('black'), 8, INNSMOUTH_MEMORIES.aJailbreak, removeOneSymbol),
    ],
  }),
  street({
    code: codes.newChurchGreen,
    name: 'New Church Green',
    traits: ['Innsmouth', 'Midtown'],
    shroud: 3,
    clues: 1,
    abilities: [keyAsRevealed],
    actions: [parley({ condition: noCluesHere() })],
  }),
  street({
    code: codes.theLittleBookshop,
    name: 'The Little Bookshop',
    traits: ['Innsmouth'],
    shroud: 3,
    clues: { fixed: 1 },
    actions: [
      parley({ actions: 2 }, drawTopEncounterCards(1)),
      flashbackAction(
        theInvestigatorsControl(5),
        6,
        INNSMOUTH_MEMORIES.aFollowedLead,
        teachingsOfTheOrderOffered,
      ),
    ],
  }),
  street({
    code: codes.fishStreetBridge,
    name: 'Fish Street Bridge',
    traits: ['Innsmouth', 'Coastal', 'Midtown'],
    shroud: 1,
    clues: 2,
    victory: 1,
    modifiers: bridgeShroud,
    actions: [parley({}, addChaosToken('curse', 'scenario'), addChaosToken('curse', 'scenario'))],
  }),
  street({
    code: codes.firstNationalGrocery,
    name: 'First National Grocery',
    traits: ['Innsmouth', 'Midtown'],
    shroud: 3,
    clues: 2,
    victory: 1,
  }),
  street({
    code: codes.innsmouthHarbour,
    name: 'Innsmouth Harbour',
    traits: ['Innsmouth', 'Coastal'],
    shroud: 1,
    clues: 1,
    abilities: [reaction(afterEntering(moveTo(onlyCopy(codes.theHouseOnWaterStreet))))],
    actions: [parley({ actions: 2 })],
  }),
  street({
    code: codes.innsmouthSquare,
    name: 'Innsmouth Square',
    traits: ['Innsmouth', 'Midtown'],
    shroud: 4,
    clues: 1,
    victory: 1,
    abilities: [whenRevealed(spawnEnemyExhaustedAt(setAsideCopy(codes.innsmouthShoggoth), self()))],
    actions: [
      { designator: 'parley', effects: [moveBarrier()] },
      flashbackAction(
        theInvestigatorsControl(2),
        5,
        INNSMOUTH_MEMORIES.aDealWithJoeSargent,
        move(setAsideCopy(codes.joeSargent), playAreaOf(anInvestigator({ at: self() }))),
      ),
    ],
  }),
  street({
    code: codes.gilmanHouse,
    name: 'Gilman House',
    traits: ['Innsmouth', 'Midtown'],
    shroud: 3,
    clues: 2,
    abilities: [keyAsRevealed],
    actions: [
      parleyAfterTest({}, (onPass) =>
        skillTestOfEither(decisionId('inTooDeep.gilmanHouse'), ['combat', 'agility'], 2, {
          onPass,
        }),
      ),
    ],
  }),
  street({
    code: codes.marshRefinery,
    name: 'Marsh Refinery',
    traits: ['Innsmouth', 'Coastal', 'Midtown'],
    shroud: 3,
    clues: { fixed: 1 },
    actions: [
      {
        free: true,
        condition: { kind: 'valueOf', value: keysControlled(you()), min: 1 },
        // "Cannot move from one of those locations to the other, even if they are connected": a
        // street behind a barrier is no place to move to.
        effects: [
          moveTo(aLocation({ connectedTo: self(), barriersToward: { location: self(), max: 0 } })),
        ],
      },
      parley({}, discardAsset()),
    ],
  }),
  street({
    code: codes.railroadStation,
    name: 'Railroad Station',
    traits: ['Innsmouth'],
    shroud: 1,
    clues: 0,
    abilities: [
      {
        ...afterEntering(skillTest('agility', 2, { onFail: [takeDamage(1)] })),
        condition: thereAre(eachInPlay({ itself: true, flooded: 'any' }), { min: 1 }),
      },
    ],
    actions: [resignAction()],
  }),
  {
    ...street({
      code: codes.desolateCoastline,
      name: 'Desolate Coastline',
      traits: ['Innsmouth', 'Coastal'],
      shroud: 2,
      clues: { fixed: 1 },
    }),
    refusesBarriers: true,
  },
  {
    ...build.enemy({
      code: codes.innsmouthShoggoth,
      name: 'Innsmouth Shoggoth',
      traits: ['Monster', 'Shoggoth', 'Elite'],
      fight: 3,
      evade: 2,
      health: { fixed: 4, perInvestigator: 2 },
      damage: 2,
      horror: 2,
      victory: 1,
      keywords: [{ name: 'hunter' }, { name: 'massive' }],
    }),
    huntsPastBarriers: true,
  },
  build.enemy({
    code: codes.ravagerFromTheDeep,
    name: 'Ravager from the Deep',
    traits: ['Humanoid', 'Monster', 'Deep One'],
    fight: 2,
    evade: 1,
    health: { fixed: 4, perInvestigator: 0 },
    damage: 2,
    horror: 1,
    quantity: 2,
    keywords: [{ name: 'hunter' }],
    abilities: [
      afterEngaging(
        skillTest('combat', 2, {
          onFail: [
            placeBarrier(
              aLocation({
                connectedTo: yourLocation(),
                beside: { of: yourLocation(), side: 'left' },
                takesBarriers: true,
              }),
            ),
          ],
        }),
      ),
    ],
  }),
  build.enemy({
    code: codes.emergingDeepOne,
    name: 'Emerging Deep One',
    traits: ['Humanoid', 'Monster', 'Deep One'],
    fight: 3,
    evade: 1,
    health: { fixed: 2, perInvestigator: 0 },
    damage: 1,
    horror: 1,
    quantity: 3,
    keywords: [{ name: 'hunter' }],
  }),
  build.treachery({
    code: codes.deepOneInvasion,
    name: 'Deep One Invasion',
    traits: ['Scheme'],
    quantity: 1,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.pulledBack,
    name: 'Pulled Back',
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          onFail: [
            moveIgnoringBarriers(
              aLocation({
                connectedTo: yourLocation(),
                beside: { of: yourLocation(), side: 'right' },
              }),
            ),
          ],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.inundated,
    name: 'Inundated',
    traits: ['Hazard'],
    quantity: 3,
    abilities: [
      // The surge is decided before the barriers go down: "If no barriers are placed by this
      // effect", which holds exactly when no connecting path was free of barriers to begin with.
      ifThereAre(unbarredPaths, { max: 0 }, whenRevealed(gainSurge())),
      whenRevealed(forEachCard(unbarredPaths, changeBarriers(yourLocation(), thatCard(), 1))),
    ],
  }),
  {
    code: codes.joeSargent,
    name: 'Joe Sargent',
    typeCode: 'asset',
    unique: true,
    traits: ['Ally', 'Hybrid'].map(trait),
    health: { fixed: 1, perInvestigator: 0 },
    encounterCode: IN_TOO_DEEP_SET,
    quantity: 1,
    ...picturesOf(codes.joeSargent, 'front'),
  },
  {
    code: codes.teachingsOfTheOrder,
    name: 'Teachings of the Order',
    typeCode: 'asset',
    traits: ['Item', 'Tome'].map(trait),
    encounterCode: IN_TOO_DEEP_SET,
    quantity: 1,
    ...picturesOf(codes.teachingsOfTheOrder, 'front'),
  },
];

/**
 * Every card the scenario plays with: its own, the shared Innsmouth sets, the Suspects and the
 * Angry Mob of The Vanishing of Elina Harper, and Agents of Cthulhu (Night of the Zealot).
 */
export const inTooDeepCardDefs: readonly CardStats[] = [
  ...inTooDeepOwnCardDefs,
  ...innsmouthEncounterCardDefs,
  ...vanishingOfElinaHarperOwnCardDefs.filter(
    ({ code }) => code === VANISHING_OF_ELINA_HARPER_CODES.angryMob,
  ),
  ...vanishingOfElinaHarperOwnCardDefs
    .filter(({ code }) => SUSPECTS.some((suspect) => suspect.code === code))
    .map(withoutParley),
  ...theDevourerBelowCardDefs.filter(
    (card) => card.encounterCode === DEVOURER_BELOW_SETS.agentsOfCthulhu,
  ),
];

/**
 * A Suspect as In Too Deep plays it: every agenda says each Suspect "cannot be parleyed with",
 * so its Elina Harper parley (which would take an out-for-blood Suspect, carrying no clues,
 * straight to the victory display) is left off for the whole game.
 */
function withoutParley(suspect: CardStats): CardStats {
  return {
    ...suspect,
    actions: (suspect.actions ?? []).filter(({ designator }) => designator !== 'parley'),
  };
}

/** Card data for In Too Deep; put it in the `EngineContext` to play it. */
export const inTooDeepCards: CardDb = cardDbFrom(inTooDeepCardDefs);

/** The encounter sets In Too Deep's encounter deck is built from. */
export const IN_TOO_DEEP_ENCOUNTER_SETS = [
  IN_TOO_DEEP_SET,
  INNSMOUTH_SETS.creaturesOfTheDeep,
  INNSMOUTH_SETS.risingTide,
  INNSMOUTH_SETS.syzygy,
  INNSMOUTH_SETS.theLocals,
  DEVOURER_BELOW_SETS.agentsOfCthulhu,
] as const;
