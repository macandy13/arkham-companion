import { range } from '@arkham/util';
import {
  advanceAct,
  atEndOfRound,
  atEndOfTurn,
  cardCode,
  cardDbFrom,
  decisionId,
  discardEncounterCardsUntil,
  discardEncounterTop,
  drawCard,
  eachInPlay,
  eachInvestigator,
  eachInZone,
  encounterDeck,
  encounterDiscard,
  encounterSetCode,
  endScenario,
  enemyAttacks,
  fixed,
  flipBackOver,
  forEachCard,
  forEachInvestigator,
  forEachPoint,
  gainSurge,
  ifThereAre,
  lead,
  leadDecides,
  loseResources,
  mapId,
  moveTo,
  onChosen,
  onlyCopy,
  outOfGame,
  placeTokens,
  putIntoPlayAsDrawn,
  putLocationIntoPlay,
  resignAction,
  resolutionId,
  scenarioId,
  self,
  setAsideCopy,
  shuffleEncounterDiscard,
  skillTest,
  spawnEnemyAt,
  takeDamage,
  takeHorror,
  thatCard,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  whenDefeated,
  whenEachUndefeatedInvestigatorResigned,
  whenRevealed,
  yourLocation,
  youMustEither,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardCode,
  type CardStats,
  type GridCell,
  type RelativeCard,
  statOf,
  you,
} from '@arkham/engine';
import { decisionTextKey, setBuilders, spawn } from '../card_builders';
import { DEVOURER_BELOW_SETS, theDevourerBelowCardDefs } from '../the_devourer_below/cards';
import { DUNWICH_SETS, dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';

/**
 * ArkhamDB encounter set codes of Lost in Time and Space, The Dunwich Legacy's Scenario VII: its
 * own set and the sets its setup gathers (Sorcery, The Beyond and Hideous Abominations from The
 * Dunwich Legacy, Agents of Yog-Sothoth from the Core Set).
 */
export const LOST_IN_TIME_AND_SPACE_SETS = {
  lostInTimeAndSpace: encounterSetCode('lost_in_time_and_space'),
  sorcery: DUNWICH_SETS.sorcery,
  theBeyond: DUNWICH_SETS.theBeyond,
  hideousAbominations: DUNWICH_SETS.hideousAbominations,
  agentsOfYogSothoth: DEVOURER_BELOW_SETS.agentsOfYogSothoth,
} as const;

/** Codes of the scenario's own cards. */
export const LOST_IN_TIME_AND_SPACE_CODES = {
  reference: cardCode('02311'),
  allIsOne: cardCode('02312'),
  pastPresentAndFuture: cardCode('02313'),
  breakingThrough: cardCode('02314'),
  theEndOfAllThings: cardCode('02315'),
  outOfThisWorld: cardCode('02316'),
  intoTheBeyond: cardCode('02317'),
  closeTheRift: cardCode('02318'),
  findingANewWay: cardCode('02319'),
  anotherDimension: cardCode('02320'),
  theEdgeOfTheUniverse: cardCode('02321'),
  tearThroughTime: cardCode('02322'),
  yogSothoth: cardCode('02323'),
  tearThroughSpace: cardCode('02324'),
  prismaticCascade: cardCode('02325'),
  endlessBridge: cardCode('02326'),
  stepsOfYhagharl: cardCode('02327'),
  dimensionalDoorway: cardCode('02328'),
  interstellarTraveler: cardCode('02329'),
  yithianStarseeker: cardCode('02330'),
  collapsingReality: cardCode('02331'),
  wormhole: cardCode('02332'),
  vastExpanse: cardCode('02333'),
} as const;

/**
 * Lost in Time and Space's resolutions as the campaign guide numbers them: R1 the investigators
 * closed the tear, R2 they are lost forever, R3 Yog-Sothoth fled, R4 it became one with all
 * reality.
 */
export const LOST_IN_TIME_AND_SPACE_RESOLUTIONS = {
  closedTheTear: resolutionId('R1'),
  lostForever: resolutionId('R2'),
  yogSothothFled: resolutionId('R3'),
  yogSothothBecameOneWithReality: resolutionId('R4'),
} as const;

/** The scenario's id. */
export const LOST_IN_TIME_AND_SPACE_ID = scenarioId('lost-in-time-and-space');

/** The realm beyond the gate, the scenario's only map. */
export const BEYOND = mapId('beyond');

/** Id of Tear Through Space's choice at the end of the round: 1 doom on it, or discard it. */
export const TEAR_THROUGH_SPACE_DECISION = decisionId('lostInTimeAndSpace.tearThroughSpace');

/** Id of Dimensional Doorway's choice at the end of your turn: 2 resources, or shuffle it away. */
export const DIMENSIONAL_DOORWAY_DECISION = decisionId('lostInTimeAndSpace.dimensionalDoorway');

const codes = LOST_IN_TIME_AND_SPACE_CODES;
const sets = LOST_IN_TIME_AND_SPACE_SETS;
const resolutions = LOST_IN_TIME_AND_SPACE_RESOLUTIONS;
const story = DUNWICH_STORY;
const build = setBuilders(sets.lostInTimeAndSpace);
const extradimensional = trait('Extradimensional');

/**
 * Where the locations a card names go: Another Dimension in the middle, The Edge of the Universe
 * and later Tear Through Time, which takes its place, above. The locations from the encounter
 * deck come into play without a place of their own: the map puts each beside a location its
 * symbols connect it to.
 */
export const BEYOND_CELLS = {
  anotherDimension: { column: 3, row: 4 },
  theEdgeOfTheUniverse: { column: 6, row: 0 },
  tearThroughTime: { column: 6, row: 0 },
} as const satisfies Record<string, GridCell>;

/** Another Dimension, where everyone at a location that leaves play goes. */
export const anotherDimension = onlyCopy(codes.anotherDimension);

/**
 * "Discard it" or "shuffle it into the encounter deck" for a location that came from the encounter
 * deck: it leaves play to the encounter discard pile (on top) or the shuffled encounter deck, and
 * Another Dimension's "Forced – When a location leaves play: Move each investigator and unengaged
 * enemy at that location to Another Dimension" moves whoever stood there.
 */
export function discardLocation(
  location: RelativeCard,
  { shuffled }: { shuffled?: true } = {},
): AbilityEffect {
  return {
    type: 'RemoveLocation',
    locationId: location,
    moveTo: anotherDimension,
    to: shuffled ? encounterDeck : encounterDiscard,
  };
}

/** The [[Extradimensional]] locations in play. */
const extradimensionalLocations = eachInPlay({ typeCode: 'location', trait: extradimensional });

/** "The topmost location in the encounter discard pile", just discarded. */
const discardedLocation = eachInZone(encounterDiscard, { typeCode: 'location', first: fixed(1) });

/**
 * "Resolve that location's 'revelation' ability" for the lead investigator (the agendas' reverse
 * sides) or for the investigator the window names.
 */
function resolveItsRevelation(who: 'lead' | 'you'): AbilityEffect {
  return {
    type: 'ResolveRevelationOf',
    cardId: thatCard(),
    investigatorId: who === 'lead' ? lead() : { ref: 'windowInvestigator' },
  };
}

/**
 * "[action]: Discard the top 3 cards of the encounter deck. Choose a location discarded by this
 * effect and resolve its 'revelation' ability." (every act): of the locations among the 3
 * discarded cards, now the top of the discard pile, the taker picks one.
 */
export const throughTheRift: CardAction = {
  effects: [
    discardEncounterTop(3),
    onChosen(
      {
        ref: 'pick',
        among: eachInZone(encounterDiscard, { typeCode: 'location', top: 3 }),
        chooser: 'you',
      },
      resolveItsRevelation('you'),
    ),
  ],
};

/**
 * Agendas 1a and 2a's reverse sides begin "Shuffle the encounter discard pile into the encounter
 * deck. Then, discard cards from the top until a location is discarded. The lead investigator
 * resolves that location's 'revelation' effect."
 */
const aLocationForTheLead: AbilityEffect[] = [
  shuffleEncounterDiscard(),
  discardEncounterCardsUntil({ typeCode: 'location' }),
  forEachCard(discardedLocation, resolveItsRevelation('lead')),
];

/**
 * The most names agenda 2 counts under "Sacrificed to Yog-Sothoth": the campaign's 5 with room for a
 * dozen of the players' own allies, more than a game of the campaign gathers.
 */
const MOST_SACRIFICED = 17;

/** "At least `count` names are recorded under 'Sacrificed to Yog-Sothoth'". */
function sacrificedAtLeast(count: number): AbilityCondition {
  return {
    kind: 'story',
    story: { kind: 'atLeastNames', key: story.sacrificedToYogSothoth, count },
  };
}

/**
 * Agenda 2a's reverse side: "Each investigator tests [willpower] (X), where X is the number of
 * names recorded under 'Sacrificed to Yog-Sothoth.' For each point an investigator fails by, that
 * investigator takes 1 damage." One ability per count of names, none recorded asking no test. The
 * campaign sacrifices at most 5 of its own (Dr. Henry Armitage, Dr. Francis Morgan, Professor
 * Warren Rice, Zebulon Whateley and Earl Sawyer), and each Kidnapped! drawn adds one of the players'
 * own allies to the pool, so the counts run to `MOST_SACRIFICED`; a longer list is tested against
 * that many.
 */
const theSacrificedCallOut: Ability[] = range(MOST_SACRIFICED)
  .map((index) => index + 1)
  .map((names) => ({
    ...forEachInvestigator(
      whenAdvanced(skillTest('willpower', names, { onFail: [forEachPoint(takeDamage(1))] })),
    ),
    condition: {
      kind: 'allOf',
      conditions: [
        sacrificedAtLeast(names),
        ...(names === MOST_SACRIFICED
          ? []
          : [{ kind: 'not', condition: sacrificedAtLeast(names + 1) } as const]),
      ],
    },
  }));

/**
 * Vast Expanse: "If there are no [[Extradimensional]] locations in play, Vast Expanse gains surge.
 * Otherwise, test [willpower] (X), where X is the number of [[Extradimensional]] locations in play
 * (max 5). For each point you fail by, take 1 horror." One ability per count of those locations.
 */
const vastExpanse: Ability[] = [
  ifThereAre(extradimensionalLocations, { max: 0 }, whenRevealed(gainSurge())),
  ...[1, 2, 3, 4, 5].map((count) =>
    ifThereAre(
      extradimensionalLocations,
      count === 5 ? { min: 5 } : { min: count, max: count },
      whenRevealed(skillTest('willpower', count, { onFail: [forEachPoint(takeHorror(1))] })),
    ),
  ),
];

/** "If you are at an [[Extradimensional]] location". */
const atAnExtradimensionalLocation = eachInPlay({
  at: yourLocation(),
  typeCode: 'location',
  trait: extradimensional,
});

/** The printed values of one of the scenario's single-sided locations from the encounter deck. */
export interface RiftLocation {
  code: CardCode;
  name: string;
  quantity?: number;
  shroud: number;
  /** Its clues; `fixed` for a printed value without [per_investigator]. */
  clues: number | { fixed: number };
  symbol: CardStats['symbol'];
  connectsTo: NonNullable<CardStats['connectsTo']>;
  /** What its revelation does once it is in play. */
  revelation?: AbilityEffect[];
  abilities?: Ability[];
  surge?: true;
}

/**
 * An [[Otherworld]] [[Extradimensional]] location shuffled into the encounter deck, single-sided:
 * "Revelation – Put [it] into play", face up with its clues, then the rest of its revelation.
 */
export function riftLocation(card: RiftLocation): CardStats {
  const stats = build.location({
    code: card.code,
    name: card.name,
    singleSided: true,
    shroud: card.shroud,
    cluesPerInvestigator: typeof card.clues === 'number' ? card.clues : 0,
    traits: ['Otherworld', 'Extradimensional'],
    symbol: card.symbol,
    connectsTo: card.connectsTo,
    abilities: [
      whenRevealed(...putIntoPlayAsDrawn(BEYOND), ...(card.revelation ?? [])),
      ...(card.abilities ?? []),
    ],
  });
  return {
    ...stats,
    ...(typeof card.clues === 'number' ? {} : { clues: fixed(card.clues.fixed) }),
    ...(card.quantity === undefined ? {} : { quantity: card.quantity }),
    ...(card.surge && { keywords: [{ name: 'surge' }] }),
  };
}

const tearThroughSpace = decisionTextKey(TEAR_THROUGH_SPACE_DECISION);
const dimensionalDoorway = decisionTextKey(DIMENSIONAL_DOORWAY_DECISION);

/**
 * Lost in Time and Space's own cards as printed, entered by hand from ArkhamDB, with the locations'
 * connection symbols read from their pictures. Rules are printed values, keywords and:
 * - The Edge of the Universe's ban on the upkeep draw there and Yog-Sothoth's "cannot be evaded";
 * - the acts' action (discard the top 3 encounter cards, resolve a discarded location's
 *   revelation); act 1's reverse side putting The Edge of the Universe into play, act 2 advancing
 *   as an investigator enters it, act 3's clues spent there and its reverse side removing it (whoever
 *   stood there goes to Another Dimension) and putting Tear Through Time into play, act 4
 *   advancing once each undefeated investigator resigned and ending the game with R1;
 * - agendas 1 and 2 shuffling the discard back and having the lead resolve the next location's
 *   revelation, agenda 1's horror when the students were not saved, agenda 2's willpower tests
 *   against the sacrificed names, agenda 3 spawning Yog-Sothoth at The Edge of the Universe or in
 *   Another Dimension, agenda 4 having it attack each investigator and flipping back, and
 *   Yog-Sothoth's defeat ending the game with R3;
 * - each location from the encounter deck putting itself into play with its clues, and moving
 *   whoever stands on it to Another Dimension when it leaves play; Tear Through Space's doom or
 *   discard at the end of the round, Prismatic Cascade's random discard, Endless Bridge's lost
 *   resources, Dimensional Doorway drawing the topmost Hex treachery and its 2 resources or shuffle
 *   at the end of your turn there; Tear Through Time's resign for 2 clues;
 * - Collapsing Reality, Wormhole and Vast Expanse.
 *
 * By hand, from the cards' details: the agendas' horror after an encounter card moves you, The Edge
 * of the Universe's 2 clues to move there, Prismatic Cascade discarded after its last clue, Endless
 * Bridge's doom or discard after an investigator leaves, Steps of Y'hagharl's Madness draw and its
 * willpower test to leave, Yog-Sothoth's reaction, Interstellar Traveler's doom as it enters a
 * location, and Yithian Starseeker's doom against a large discard pile.
 */
const lostInTimeAndSpaceOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.allIsOne,
    name: 'All is One',
    stage: 1,
    doom: 4,
    abilities: [
      whenAdvanced(...aLocationForTheLead),
      {
        ...whenAdvanced(takeHorror(1, eachInvestigator())),
        condition: {
          kind: 'story',
          story: { kind: 'flag', key: story.failedToSaveTheStudents, value: true },
        },
      },
    ],
  }),
  build.agenda({
    code: codes.pastPresentAndFuture,
    name: 'Past, Present and Future',
    stage: 2,
    doom: 4,
    abilities: [whenAdvanced(...aLocationForTheLead), ...theSacrificedCallOut],
  }),
  build.agenda({
    code: codes.breakingThrough,
    name: 'Breaking Through',
    stage: 3,
    doom: 6,
    abilities: [
      ifThereAre(
        eachInPlay({ typeCode: 'location', name: 'The Edge of the Universe' }),
        { min: 1 },
        whenAdvanced(
          spawnEnemyAt(setAsideCopy(codes.yogSothoth), onlyCopy(codes.theEdgeOfTheUniverse)),
        ),
      ),
      ifThereAre(
        eachInPlay({ typeCode: 'location', name: 'The Edge of the Universe' }),
        { max: 0 },
        whenAdvanced(spawnEnemyAt(setAsideCopy(codes.yogSothoth), anotherDimension)),
      ),
    ],
  }),
  build.agenda({
    code: codes.theEndOfAllThings,
    name: 'The End of All Things',
    stage: 4,
    doom: 2,
    abilities: [
      whenAdvanced(enemyAttacks(onlyCopy(codes.yogSothoth), eachInvestigator()), flipBackOver()),
    ],
  }),
  build.act({
    code: codes.outOfThisWorld,
    name: 'Out of this World',
    stage: 1,
    cluesPerInvestigator: 2,
    actions: [throughTheRift],
    abilities: [
      whenAdvanced(
        ...putLocationIntoPlay(codes.theEdgeOfTheUniverse, BEYOND, {
          at: BEYOND_CELLS.theEdgeOfTheUniverse,
        }),
      ),
    ],
  }),
  build.act({
    code: codes.intoTheBeyond,
    name: 'Into the Beyond',
    stage: 2,
    actions: [throughTheRift],
    abilities: [whenAnInvestigatorEnters(codes.theEdgeOfTheUniverse, advanceAct())],
  }),
  build.act({
    code: codes.closeTheRift,
    name: 'Close the Rift',
    stage: 3,
    cluesPerInvestigator: 3,
    spentAt: codes.theEdgeOfTheUniverse,
    actions: [throughTheRift],
    abilities: [
      whenAdvanced(
        {
          type: 'RemoveLocation',
          locationId: onlyCopy(codes.theEdgeOfTheUniverse),
          moveTo: anotherDimension,
          to: outOfGame,
        },
        ...putLocationIntoPlay(codes.tearThroughTime, BEYOND, { at: BEYOND_CELLS.tearThroughTime }),
      ),
    ],
  }),
  build.act({
    code: codes.findingANewWay,
    name: 'Finding a New Way',
    stage: 4,
    actions: [throughTheRift],
    abilities: [
      whenEachUndefeatedInvestigatorResigned(advanceAct()),
      whenAdvanced(endScenario(resolutions.closedTheTear)),
    ],
  }),
  build.location({
    code: codes.anotherDimension,
    name: 'Another Dimension',
    shroud: 6,
    cluesPerInvestigator: 0,
    traits: ['Otherworld'],
    symbol: 'circle',
    connectsTo: ['square', 'diamond', 'triangle'],
  }),
  build.location({
    code: codes.theEdgeOfTheUniverse,
    name: 'The Edge of the Universe',
    shroud: 2,
    cluesPerInvestigator: 2,
    traits: ['Otherworld'],
    symbol: 'moon',
    connectsTo: ['plus', 'tilde'],
    // "Investigators at The Edge of the Universe cannot draw cards during the upkeep phase."
    restrictions: [
      {
        cannot: ['draw'],
        what: 'cards',
        of: 'investigatorsHere',
        while: { kind: 'phase', phase: 'upkeep' },
      },
    ],
  }),
  build.location({
    code: codes.tearThroughTime,
    name: 'Tear Through Time',
    shroud: 2,
    cluesPerInvestigator: 2,
    traits: ['Otherworld'],
    symbol: 'moon',
    connectsTo: ['circle', 'plus', 'tilde'],
    actions: [{ ...resignAction(), cost: { spend: 'clues', amount: 2 } }],
  }),
  riftLocation({
    code: codes.tearThroughSpace,
    name: 'Tear Through Space',
    quantity: 4,
    shroud: 1,
    clues: { fixed: 1 },
    symbol: 'square',
    connectsTo: ['diamond', 'triangle', 'square'],
    surge: true,
    abilities: [
      atEndOfRound(
        leadDecides(TEAR_THROUGH_SPACE_DECISION, `${tearThroughSpace}.prompt`, [
          {
            id: 'doom',
            label: `${tearThroughSpace}.doom`,
            effects: [placeTokens(self(), 'doom', 1)],
          },
          {
            id: 'discard',
            label: `${tearThroughSpace}.discard`,
            effects: [discardLocation(self())],
          },
        ]),
      ),
    ],
  }),
  riftLocation({
    code: codes.prismaticCascade,
    name: 'Prismatic Cascade',
    quantity: 2,
    shroud: 2,
    clues: { fixed: 3 },
    symbol: 'diamond',
    connectsTo: ['square', 'plus'],
    revelation: [
      {
        type: 'DiscardFromHand',
        investigatorId: { ref: 'windowInvestigator' },
        amount: 1,
        atRandom: true,
      },
    ],
  }),
  riftLocation({
    code: codes.endlessBridge,
    name: 'Endless Bridge',
    quantity: 2,
    shroud: 4,
    clues: { fixed: 2 },
    symbol: 'triangle',
    connectsTo: ['square', 'tilde'],
    revelation: [loseResources(2)],
  }),
  riftLocation({
    code: codes.stepsOfYhagharl,
    name: "Steps of Y'hagharl",
    shroud: 3,
    clues: 1,
    symbol: 'plus',
    connectsTo: ['diamond', 'moon'],
  }),
  riftLocation({
    code: codes.dimensionalDoorway,
    name: 'Dimensional Doorway',
    shroud: 2,
    clues: 1,
    symbol: 'tilde',
    connectsTo: ['triangle', 'moon'],
    revelation: [
      drawCard(encounterDiscard, { match: { typeCode: 'treachery', trait: trait('Hex') } }),
    ],
    abilities: [
      atEndOfTurn(
        youMustEither(DIMENSIONAL_DOORWAY_DECISION, `${dimensionalDoorway}.prompt`, [
          {
            id: 'resources',
            label: `${dimensionalDoorway}.resources`,
            // A spend is paid in full, so with fewer than 2 resources only the shuffle can change
            // the game state (RR "Must").
            when: { kind: 'valueOf', value: statOf(you(), 'resource'), min: 2 },
            effects: [loseResources(2)],
          },
          {
            id: 'shuffle',
            label: `${dimensionalDoorway}.shuffle`,
            effects: [discardLocation(self(), { shuffled: true })],
          },
        ]),
      ),
    ],
  }),
  build.enemy({
    code: codes.yogSothoth,
    name: 'Yog-Sothoth',
    unique: true,
    traits: ['Ancient One', 'Elite'],
    fight: 4,
    // "Yog-Sothoth gets +6 [per_investigator] health" on a printed 4; it prints no evade value.
    health: { fixed: 4, perInvestigator: 6 },
    damage: 1,
    horror: 5,
    keywords: [{ name: 'massive' }, { name: 'hunter' }, { name: 'retaliate' }],
    restrictions: [
      { cannot: 'beEvaded', of: 'self' },
      { cannot: 'attackOfOpportunity', of: 'self' },
    ],
    abilities: [whenDefeated(endScenario(resolutions.yogSothothFled))],
  }),
  build.enemy({
    code: codes.interstellarTraveler,
    name: 'Interstellar Traveler',
    traits: ['Monster', 'Yithian'],
    quantity: 3,
    fight: 4,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 2,
    keywords: [spawn('Any [[Extradimensional]] location'), { name: 'hunter' }],
  }),
  build.enemy({
    code: codes.yithianStarseeker,
    name: 'Yithian Starseeker',
    traits: ['Monster', 'Yithian'],
    quantity: 2,
    fight: 3,
    evade: 5,
    health: fixed(4),
    damage: 2,
    horror: 1,
    keywords: [spawn('Another Dimension'), { name: 'retaliate' }],
  }),
  build.treachery({
    code: codes.collapsingReality,
    name: 'Collapsing Reality',
    traits: ['Hazard'],
    quantity: 3,
    abilities: [
      ifThereAre(
        atAnExtradimensionalLocation,
        { min: 1 },
        whenRevealed(discardLocation(yourLocation()), takeDamage(1)),
      ),
      ifThereAre(atAnExtradimensionalLocation, { max: 0 }, whenRevealed(takeDamage(2))),
    ],
  }),
  build.treachery({
    code: codes.wormhole,
    name: 'Wormhole',
    traits: ['Hazard'],
    quantity: 2,
    abilities: [
      whenRevealed(
        discardEncounterCardsUntil({ typeCode: 'location' }),
        // One pick names the location for both effects, so the move waits for the revelation to
        // have put it into play.
        onChosen(
          { ref: 'pick', among: discardedLocation, chooser: 'you' },
          resolveItsRevelation('you'),
          moveTo(thatCard()),
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.vastExpanse,
    name: 'Vast Expanse',
    traits: ['Terror'],
    quantity: 3,
    abilities: vastExpanse,
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Dunwich sets, and Agents of Yog-Sothoth
 * as The Devourer Below plays it.
 */
export const lostInTimeAndSpaceCardDefs: readonly CardStats[] = [
  ...lostInTimeAndSpaceOwnCardDefs,
  ...dunwichEncounterCardDefs,
  ...theDevourerBelowCardDefs.filter((card) => card.encounterCode === sets.agentsOfYogSothoth),
];

/** Card data for Lost in Time and Space; put it in the `EngineContext` to play it. */
export const lostInTimeAndSpaceCards: CardDb = cardDbFrom(lostInTimeAndSpaceCardDefs);
