import type { Page } from '@playwright/test';
import {
  addReminder,
  setFloodLevel,
  changeBarriersBetween,
  byName,
  cardCode,
  cardDbWith,
  cosmosDeck,
  decisionId,
  encounterDeck,
  explorationDeck,
  explore,
  gameId,
  investigatorCardStats,
  investigatorCode,
  investigatorId,
  mapId,
  PlayTable,
  placeDoomOn,
  placeLocationInFrontOf,
  placeTokens,
  pursuit,
  putAssetIntoPlay,
  scenarioDeck,
  zoneOf,
  type CardCode,
  type CardStats,
  type Difficulty,
  type InstanceId,
  type InvestigatorCard,
  type ScenarioDefinition,
  type Zone,
} from '@arkham/engine';
import {
  beforeTheBlackThrone,
  blackThroneCards,
  DEPTHS_OF_YOTH_CODES,
  depthsOfYothCards,
  devilReef,
  devilReefCards,
  DEVOURER_BELOW_CODES,
  FORGOTTEN_AGE_CODES,
  GATHERING_CODES,
  horrorInHighGear,
  horrorInHighGearCards,
  laboratoryAssistant,
  MIDNIGHT_MASKS_CODES,
  RETURN_TO_THE_DEVOURER_BELOW_CODES,
  returnToTheDevourerBelow,
  returnToTheDevourerBelowCards,
  SMOKE_AND_MIRRORS_CODES,
  smokeAndMirrors,
  smokeAndMirrorsCards,
  spreadingFlames,
  spreadingFlamesCards,
  theDevourerBelow,
  theDevourerBelowCards,
  theDepthsOfYoth,
  theGathering,
  theGatheringCards,
  theGatheringHouse,
  theMidnightMasks,
  theMidnightMasksCards,
  theUntamedWilds,
  theWagesOfSin,
  untamedWildsCards,
  wagesOfSinCards,
} from '@arkham/scenarios';
import { serialiseGameExport } from '../../src/storage/gameExport';
import { soakAssetCardStats } from '../../src/catalog/soakAssetCards';
import { ROLAND_PICTURE } from './mock_card_art';
import { waitUntilSettled } from './test';

/**
 * Roland Banks with his printed stats, entered by hand: the exported game reads him from its log,
 * never from card data. His picture (`ROLAND_PICTURE`) is answered with a mock portrait, so the
 * shots show the investigator card's art crop.
 */
const roland: InvestigatorCard = {
  code: investigatorCode('01001'),
  name: 'Roland Banks',
  imageSrc: ROLAND_PICTURE,
  health: 9,
  sanity: 5,
  skills: { willpower: 3, intellect: 3, combat: 4, agility: 2 },
};
const rolandId = investigatorId('roland');

/**
 * A solo game of `scenario` (The Gathering or a variant of it), played until act 1 opens the
 * house: Roland Banks takes the Study's two clues and spends them. `replaced` stand in for the
 * scenario's cards of the same code. With `atTable`, as in a game started in the app, the players
 * say they drew in the upkeep before the resources come
 * (`SetupOptions.atTable`).
 */
function houseOpened(
  scenario: ScenarioDefinition,
  replaced: readonly CardStats[] = [],
  difficulty: Difficulty = 'standard',
  { atTable = false }: { atTable?: boolean } = {},
): PlayTable {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [investigatorCardStats(roland), ...replaced]),
      scenario,
    },
    {
      investigators: [{ id: rolandId, code: roland.code }],
      seed: 3,
      difficulty,
      ...(atTable && { atTable: true }),
    },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.investigate(rolandId);
  table.investigate(rolandId);
  table.spendCluesToAdvanceAct([[rolandId, 2]]);
  if (atTable) table.readReverseSide(byName('Trapped'));
  // The investigations only set the scene: the scenes built on it open on Roland Banks' full
  // turn, as their goldens show, so the two actions they cost are given back by hand.
  table.adjustActions(rolandId, 2);
  return table;
}

/** Daisy Walker with her printed stats, entered by hand like Roland Banks; no picture. */
const daisy: InvestigatorCard = {
  code: investigatorCode('01002'),
  name: 'Daisy Walker',
  health: 5,
  sanity: 9,
  skills: { willpower: 3, intellect: 5, combat: 2, agility: 2 },
};
const daisyId = investigatorId('daisy');

/**
 * An export file of a two-player game of The Gathering titled `title`, on Roland Banks' first
 * turn, where Roland Banks and Daisy Walker hold 3 clues each, given by hand to keep the script
 * short. Trapped needs 4 for two, so the players choose who pays them.
 */
export function cluesToShareExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [
        investigatorCardStats(roland),
        investigatorCardStats(daisy),
      ]),
      scenario: theGathering,
    },
    {
      investigators: [
        { id: rolandId, code: roland.code },
        { id: daisyId, code: daisy.code },
      ],
      seed: 3,
    },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  for (const investigator of [rolandId, daisyId])
    table.play({
      type: 'AdjustInvestigator',
      investigatorId: investigator,
      token: 'clue',
      delta: 3,
    });
  return exportOf(title, table, 'clues_to_share');
}

/**
 * An export file of a two-player game of The Gathering titled `title`, on Roland Banks' first
 * turn, where Roland Banks has drawn Grasping Hands, moved by hand to the top of the encounter
 * deck: its question before the revelation waits, and Daisy Walker could take it over.
 */
export function graspingHandsForTwoExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [
        investigatorCardStats(roland),
        investigatorCardStats(daisy),
      ]),
      scenario: theGathering,
    },
    {
      investigators: [
        { id: rolandId, code: roland.code },
        { id: daisyId, code: daisy.code },
      ],
      seed: 3,
    },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, cardCode('01162')),
      to: { kind: 'encounterDeck' },
      index: 0,
    },
  });
  table.drawEncounterCard(rolandId);
  return exportOf(title, table, 'grasping_hands_for_two');
}

/**
 * An export file of a two-player game of The Gathering titled `title`, on Roland Banks' first
 * turn, with the house's rooms put into play in front of the investigators by hand, as The
 * Witching Hour's woods are: the Hallway and the Cellar in front of Roland Banks, the Attic in
 * front of Daisy Walker. The Gathering's act forbids no lane, so none is greyed.
 */
export function roomsInFrontExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [
        investigatorCardStats(roland),
        investigatorCardStats(daisy),
      ]),
      scenario: theGathering,
    },
    {
      investigators: [
        { id: rolandId, code: roland.code },
        { id: daisyId, code: daisy.code },
      ],
      seed: 3,
    },
  );
  const room = (code: CardCode) =>
    Object.values(table.state.cards).find((card) => card.code === code)!.id;
  const codes = GATHERING_CODES;
  for (const [code, investigator] of [
    [codes.hallway, rolandId],
    [codes.cellar, rolandId],
    [codes.attic, daisyId],
  ] as const)
    table.play(placeLocationInFrontOf(room(code), mapId('study'), investigator));
  table.nextPhase();
  table.startTurn(rolandId);
  return exportOf(title, table, 'rooms_in_front');
}

/** When the first step of an export with its own steps was stored, and the time between steps. */
const STEPS_START = Date.UTC(2026, 9, 28, 19, 0);
const MINUTE = 60_000;

/**
 * The export file of `table`'s game, titled `title`, as the home screen's import reads it. With a
 * `commandId` the whole game is one undo group, so the screen opens with nothing to undo;
 * without, it keeps the table's own steps, as the game log shows them.
 */
function exportOf(title: string, table: PlayTable, commandId?: string): Buffer {
  const steps: string[] = [];
  const events = table.entries.map((entry, seq) => {
    if (steps.at(-1) !== entry.commandId) steps.push(entry.commandId);
    return {
      gameId: gameId('export'),
      seq: seq + 1,
      // A step a minute from 19:00 UTC on a fixed day, so the game log shows plausible times.
      timestamp: commandId ? seq : STEPS_START + (steps.length - 1) * MINUTE,
      commandId: commandId ?? entry.commandId,
      event: entry.event,
      ...(entry.cause === undefined ? {} : { cause: entry.cause }),
    };
  });
  return Buffer.from(serialiseGameExport(title, 0, events));
}

/**
 * An export file of a solo game of The Gathering titled `title`, played until act 1 opens the
 * house. Played through the engine rather than kept as a file, so it always matches the current
 * event format. The screen has no actions for this yet, so flows that need the house import it.
 * With `atTable`, the upkeep asks the players to draw before it gives the resources,
 * as in a game started in the app.
 */
export function houseOpenedExport(
  title: string,
  { atTable = false }: { atTable?: boolean } = {},
): Buffer {
  return exportOf(title, houseOpened(theGathering, [], 'standard', { atTable }), 'house_opened');
}

/**
 * An export file of a solo game of The Gathering titled `title`, on Roland Banks' first turn, once he
 * has taken the Study's two clues: the 2 act 1 (Trapped) needs, not spent yet. With
 * `atTable`, the players read Trapped's back before The Barrier comes, as in a game
 * started in the app (`SetupOptions.atTable`).
 */
export function studyCluesTakenExport(
  title: string,
  { atTable = false }: { atTable?: boolean } = {},
): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [investigatorCardStats(roland)]),
      scenario: theGathering,
    },
    {
      investigators: [{ id: rolandId, code: roland.code }],
      seed: 3,
      ...(atTable && { atTable: true }),
    },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.investigate(rolandId);
  table.investigate(rolandId);
  // As in `houseOpened`, the scene opens on Roland Banks' full turn.
  table.adjustActions(rolandId, 2);
  return exportOf(title, table, 'study_clues_taken');
}

/**
 * Like `houseOpenedExport`, but the setup set two Ghoul Priests aside, and Roland Banks holds the 3 clues
 * act 2 (The Barrier) needs in the Hallway, given by hand to keep the script short. Advancing the act
 * at the end of the round then cannot tell which Ghoul Priest to spawn, so the screen asks the
 * players to do it by hand.
 */
export function twoGhoulPriestsExport(title: string): Buffer {
  const twoPriests: ScenarioDefinition = {
    ...theGathering,
    setup: theGathering.setup.map((step) =>
      step.kind === 'setAside'
        ? { ...step, codes: [...step.codes, GATHERING_CODES.ghoulPriest] }
        : step,
    ),
  };
  const table = houseOpened(twoPriests);
  table.play({ type: 'AdjustInvestigator', investigatorId: rolandId, token: 'clue', delta: 3 });
  return exportOf(title, table, 'two_ghoul_priests');
}

/**
 * Like `houseOpenedExport`, but played on to the investigation phase of round 3, so the mythos
 * phases of rounds 2 and 3 have drawn from the encounter deck (each "Next" runs one phase:
 * enemy, upkeep, mythos, investigation): Dissonant Voices, drawn in round 2, lies on the discard
 * pile.
 */
export function mythosDrawnExport(title: string): Buffer {
  return exportOf(title, mythosDrawn(), 'mythos_drawn');
}

/** Like `mythosDrawnExport`, but every step its own undo group, so the game log lists them. */
export function mythosDrawnStepsExport(title: string): Buffer {
  return exportOf(title, mythosDrawn());
}

/** The game of `mythosDrawnExport`. */
function mythosDrawn(): PlayTable {
  const table = houseOpened(theGathering);
  table.endTurn(rolandId);
  table.nextPhase();
  table.nextPhase();
  table.nextPhase();
  table.resolveRevelation(byName('Dissonant Voices'));
  table.nextPhase();
  table.startTurn(rolandId);
  table.endTurn(rolandId);
  table.nextPhase();
  table.nextPhase();
  table.nextPhase();
  table.nextPhase();
  return table;
}

/**
 * Like `mythosDrawnExport`, played on to the upkeep of round 3: Roland Banks took his turn and the
 * Ravenous Ghoul engaged with him attacked, so the next phase is the mythos of round 4.
 */
export function beforeFourthMythosExport(title: string): Buffer {
  const table = mythosDrawn();
  table.startTurn(rolandId);
  table.endTurn(rolandId);
  table.nextPhase();
  table.resolveEnemyAttacks();
  table.nextPhase();
  return exportOf(title, table, 'before_fourth_mythos');
}

/**
 * Like `houseOpenedExport`, but Roland Banks draws Grasping Hands, moved by hand to the top of the
 * encounter deck: its agility (3) test, 1 damage for each point he fails it by, waits for its result.
 */
export function graspingHandsDrawnExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, cardCode('01162')),
      to: { kind: 'encounterDeck' },
      index: 0,
    },
  });
  table.drawEncounterCard(rolandId);
  table.resolveRevelation(byName('Grasping Hands'));
  return exportOf(title, table, 'grasping_hands_drawn');
}

/**
 * Like `houseOpenedExport`, but with every header pile holding cards, all moved by hand to keep the
 * script short: seven encounter cards lie on the discard pile, and the Ghoul Priest (2
 * victory) has left the set-aside cards for the victory display, so the header fans each pile.
 */
export function pilesFilledExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const move = (cardId: InstanceId, to: Zone) =>
    table.play({ type: 'ManualAdjust', adjustment: { kind: 'moveCard', cardId, to, index: 0 } });
  const deck = Object.values(table.state.cards)
    .filter((card) => zoneOf(table.state, card.id).kind === 'encounterDeck')
    .map((card) => card.id);
  for (const card of deck.slice(0, 7)) move(card, { kind: 'encounterDiscard' });
  move(cardIn(table, GATHERING_CODES.ghoulPriest), { kind: 'victoryDisplay' });
  return exportOf(title, table, 'piles_filled');
}

/**
 * Like `houseOpenedExport`, but the Ghoul Priest is in the victory display and the Attic is revealed
 * with its clues taken, both by hand to keep the script short: the Ghoul Priest's 2 victory points
 * and the Attic's 1, which it adds as the scenario ends, make 3.
 */
export function victoryEarnedExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, GATHERING_CODES.ghoulPriest),
      to: { kind: 'victoryDisplay' },
      index: 0,
    },
  });
  const attic = cardIn(table, GATHERING_CODES.attic);
  table.play({ type: 'RevealLocation', locationId: attic });
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'tokens',
      cardId: attic,
      token: 'clue',
      delta: -(table.state.cards[attic]?.tokens.clue ?? 0),
    },
  });
  return exportOf(title, table, 'victory_earned');
}

/**
 * An export file of a two-player game of The Gathering titled `title`, just set up for Roland Banks
 * and Daisy Walker: nobody has played a step, so it opens asking for their opening hands.
 */
export function gatheringStartedForTwoExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [
        investigatorCardStats(roland),
        investigatorCardStats(daisy),
      ]),
      scenario: theGathering,
    },
    {
      investigators: [
        { id: rolandId, code: roland.code },
        { id: daisyId, code: daisy.code },
      ],
      seed: 3,
    },
  );
  return exportOf(title, table, 'gathering_started_for_two');
}

/**
 * An export file of a two-player game of The Gathering titled `title` in the upkeep of round 1,
 * Roland Banks and Daisy Walker having ended their turns, with a Ghoul Minion and then the Ravenous
 * Ghoul moved by hand to the top of the encounter deck: the next phase, the mythos, draws the Ghoul
 * Minion for Roland Banks and the Ravenous Ghoul for Daisy Walker, and both spawn engaged with
 * them without a question. With `atTable`, as in a game started in the app
 * (`SetupOptions.atTable`), each waits on its page for Done before it spawns instead.
 */
export function twoGhoulsOnTopExport(
  title: string,
  { atTable = false }: { atTable?: boolean } = {},
): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [
        investigatorCardStats(roland),
        investigatorCardStats(daisy),
      ]),
      scenario: theGathering,
    },
    {
      investigators: [
        { id: rolandId, code: roland.code },
        { id: daisyId, code: daisy.code },
      ],
      seed: 3,
      ...(atTable && { atTable: true }),
    },
  );
  table.nextPhase();
  for (const investigator of [rolandId, daisyId]) {
    table.startTurn(investigator);
    table.endTurn(investigator);
  }
  table.nextPhase();
  table.nextPhase();
  const ravenousGhoul = cardCode('01161');
  const moveToTop = (code: CardCode) =>
    table.play({
      type: 'ManualAdjust',
      adjustment: {
        kind: 'moveCard',
        cardId: cardIn(table, code),
        to: { kind: 'encounterDeck' },
        index: 0,
      },
    });
  // The Ravenous Ghoul goes first, so the Ghoul Minion moved after it lies on top.
  moveToTop(ravenousGhoul);
  moveToTop(GATHERING_CODES.ghoulMinion);
  if (atTable) {
    // At the table the upkeep waits for the players' draw and resources: given here as its page
    // does, so the game stands where the bot's upkeep ends.
    for (const investigator of [rolandId, daisyId]) table.gainResources(investigator, 1);
    table.answerDecision(decisionId('upkeepDraw:1'), 'upkeep drawn');
  }
  return exportOf(title, table, 'two_ghouls_on_top');
}

/**
 * An export file of a solo game of The Gathering titled `title` in which the house map is in
 * play while Roland Banks is still in the Study, so two maps are visible at once. No scenario reaches
 * this yet (act 1 removes the Study as it opens the house), so the house is added directly; it
 * shows the map tabs.
 */
export function twoMapsExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [investigatorCardStats(roland)]),
      scenario: theGathering,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  const cardOf = (code: CardCode) => cardIn(table, code);
  const house = theGatheringHouse;
  table.step(() =>
    table.play({
      type: 'AddMap',
      mapId: house.mapId,
      map: {
        name: house.name,
        connections: (house.connections ?? []).map(({ from, to }) => ({
          from: cardOf(from),
          to: cardOf(to),
          oneWay: false,
        })),
      },
      locations: house.locations.map(({ code, at }) => ({ id: cardOf(code), at })),
    }),
  );
  return exportOf(title, table, 'two_maps');
}

/**
 * An export file of a solo game titled `title` of The Gathering laid out with two agenda decks and
 * two act decks side by side, as Black Stars Rise lays out its agendas: They're Getting Out! tops
 * a second agenda deck and What Have You Done? a second act deck. No scenario of ours has two
 * decks yet, so The Gathering's own cards stand in.
 */
export function twoDecksExport(title: string): Buffer {
  const codes = GATHERING_CODES;
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theGatheringCards, [investigatorCardStats(roland)]),
      scenario: {
        ...theGathering,
        agendaDeck: [codes.whatsGoingOn, codes.riseOfTheGhouls],
        furtherAgendaDecks: [[codes.theyreGettingOut]],
        actDeck: [codes.trapped, codes.theBarrier],
        furtherActDecks: [[codes.whatHaveYouDone]],
      },
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  return exportOf(title, table, 'two_decks');
}

/**
 * Like `houseOpenedExport`, but Roland Banks spends their last action investigating the Hallway and the
 * players have not reported the test yet, so the screen opens with the decision dialog asking
 * for its result.
 */
export function investigationOpenExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.investigate(rolandId, { result: 'open' });
  return exportOf(title, table, 'investigation_open');
}

/**
 * Like `investigationOpenExport`, but on Hard, where The Gathering's cultist token says "Reveal
 * another token", so a cultist the players draw in the dialog brings out one more.
 */
export function hardInvestigationOpenExport(title: string): Buffer {
  const table = houseOpened(theGathering, [], 'hard');
  table.investigate(rolandId, { result: 'open' });
  return exportOf(title, table, 'hard_investigation_open');
}

/**
 * Like `houseOpenedExport`, but Obscuring Fog (+2 shroud) is attached to the Hallway where Roland
 * Banks stands, put there by hand to keep the script short, so its card peeks out at the tile.
 */
export function fogOnHallwayExport(title: string): Buffer {
  return exportOf(title, fogOnHallway());
}

/**
 * Like `investigationOpenExport`, but Obscuring Fog (+2 shroud) is attached to the Hallway
 * (`fogOnHallway`), so the dialog names it under the test line.
 */
export function fogInvestigationExport(title: string): Buffer {
  const table = fogOnHallway();
  table.investigate(rolandId, { result: 'open' });
  return exportOf(title, table, 'fog_investigation');
}

/** The house opened, with Obscuring Fog attached to the Hallway by hand. */
function fogOnHallway(): PlayTable {
  const table = houseOpened(theGathering);
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, GATHERING_CODES.obscuringFog),
      to: { kind: 'attachedTo', hostId: cardIn(table, GATHERING_CODES.hallway) },
    },
  });
  return table;
}

/**
 * A game like `houseOpenedExport`'s in its first enemy phase, where the Ghoul Minion engaged with
 * Roland Banks, spawned by hand to keep the script short, is about to attack him.
 */
export function minionAttackingExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.play({
    type: 'SpawnEnemy',
    enemyId: cardIn(table, GATHERING_CODES.ghoulMinion),
    at: cardIn(table, GATHERING_CODES.hallway),
  });
  table.endTurn(rolandId);
  // Not `table.nextPhase()`, which resolves the attacks as well.
  table.play({ type: 'NextPhase' });
  return exportOf(title, table, 'minion_attacking');
}

/**
 * Like `houseOpenedExport`, but the Attic is revealed, by hand to keep the script short, so its
 * pills show the horror it deals on entering and the victory point it prints, and the players put
 * a reminder on it ("Smoke-filled"), which hangs under them.
 */
export function atticRevealedExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const attic = cardIn(table, GATHERING_CODES.attic);
  table.play({ type: 'RevealLocation', locationId: attic });
  table.play(addReminder({ on: { card: attic }, text: 'Smoke-filled', ends: 'scenario' }));
  return exportOf(title, table, 'attic_revealed');
}

/**
 * Like `houseOpenedExport`, but the Parlor is revealed, by hand to keep the script short (act 2
 * reveals it), and Roland Banks spends their last action moving into it, so their turn row offers the
 * Parlor's Resign.
 */
export function inTheParlorExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const parlor = cardIn(table, GATHERING_CODES.parlor);
  table.play({ type: 'RevealLocation', locationId: parlor });
  table.moveTo(rolandId, parlor);
  return exportOf(title, table, 'in_the_parlor');
}

/**
 * Like `houseOpenedExport`, but the Parlor is revealed with Lita Chantler standing in it with 2
 * clues, beside a Ghoul Minion, all by hand: a story asset lying at a location, as Threads of
 * Fate's acts put Bystanders into play, which the map draws as a token beside the enemy.
 */
export function litaInTheParlorExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const parlor = cardIn(table, GATHERING_CODES.parlor);
  const lita = cardIn(table, GATHERING_CODES.litaChantler);
  table.play({ type: 'RevealLocation', locationId: parlor });
  table.play({
    type: 'ManualAdjust',
    adjustment: { kind: 'moveCard', cardId: lita, to: { kind: 'atLocation', locationId: parlor } },
  });
  table.play({
    type: 'SpawnEnemy',
    enemyId: cardIn(table, GATHERING_CODES.ghoulMinion),
    at: parlor,
  });
  table.play({
    type: 'ManualAdjust',
    adjustment: { kind: 'tokens', cardId: lita, token: 'clue', delta: 2 },
  });
  return exportOf(title, table, 'lita_in_the_parlor');
}

/**
 * Like `houseOpenedExport`, but Roland Banks controls Lita Chantler, as after her Parley at the
 * Parlor; put into their play area by hand to keep the script short.
 */
export function litaControlledExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, GATHERING_CODES.litaChantler),
      to: { kind: 'playArea', investigatorId: rolandId },
    },
  });
  return exportOf(title, table, 'lita_controlled');
}

/**
 * Like `houseOpenedExport`, but Roland Banks controls a Laboratory Assistant, so their maximum
 * hand size is 10. No screen puts an ally into play, so it is attached to the Hallway and moved
 * into their play area by hand. The app's own card data has it (`playerCardDefs`).
 */
export function labAssistantControlledExport(title: string): Buffer {
  const table = houseOpened(theGathering, [laboratoryAssistant]);
  const hallway = cardIn(table, GATHERING_CODES.hallway);
  table.play({ type: 'AttachPlayerCard', hostId: hallway, code: laboratoryAssistant.code });
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, laboratoryAssistant.code),
      to: { kind: 'playArea', investigatorId: rolandId },
    },
  });
  return exportOf(title, table, 'lab_assistant_controlled');
}

/**
 * Like `houseOpenedExport`, but the Ghoul Priest, set aside at setup, has spawned in the Cellar,
 * given by hand to keep the script short, so a spec has an enemy to drag around the house.
 */
export function ghoulPriestInCellarExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.play({
    type: 'SpawnEnemy',
    enemyId: cardIn(table, GATHERING_CODES.ghoulPriest),
    at: cardIn(table, GATHERING_CODES.cellar),
  });
  return exportOf(title, table, 'ghoul_priest_in_cellar');
}

/**
 * Like `ghoulPriestInCellarExport`, with four keys the players set aside and placed by hand, as
 * For the Greater Good's setup and cards do (The Gathering has none): the skull key on the Hallway,
 * the cultist key on the Ghoul Priest, the tablet key controlled by Roland Banks and the elder thing
 * key still set aside.
 */
export function keysPlacedExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const ghoulPriest = cardIn(table, GATHERING_CODES.ghoulPriest);
  table.play({
    type: 'SpawnEnemy',
    enemyId: ghoulPriest,
    at: cardIn(table, GATHERING_CODES.cellar),
  });
  for (const key of ['skull', 'cultist', 'tablet', 'elderThing'] as const) {
    table.play({ type: 'MoveKey', key, to: { kind: 'setAside' } });
  }
  table.play({
    type: 'MoveKey',
    key: 'skull',
    to: { kind: 'card', cardId: cardIn(table, GATHERING_CODES.hallway) },
  });
  table.play({ type: 'MoveKey', key: 'cultist', to: { kind: 'card', cardId: ghoulPriest } });
  table.play({
    type: 'MoveKey',
    key: 'tablet',
    to: { kind: 'investigator', investigatorId: rolandId },
  });
  return exportOf(title, table, 'keys_placed');
}

/**
 * Like `houseOpenedExport`, with The Innsmouth Conspiracy's coloured keys (The Gathering has none):
 * set aside at setup as The Pit of Despair sets them aside, blue and green face up, red, yellow
 * and purple face down; then the blue key placed on the Hallway, a random face-down one on the
 * Attic, and the green key controlled by Roland Banks.
 */
export function colouredKeysExport(title: string): Buffer {
  const table = houseOpened({
    ...theGathering,
    setup: [
      ...theGathering.setup,
      { kind: 'setAsideKeys', keys: ['blue', 'green'] },
      { kind: 'setAsideKeys', keys: ['red', 'yellow', 'purple'], faceDown: true },
    ],
  });
  table.play({
    type: 'MoveKey',
    key: 'blue',
    to: { kind: 'card', cardId: cardIn(table, GATHERING_CODES.hallway) },
  });
  table.play({
    type: 'MoveKey',
    key: { random: 'setAside', faceDown: true },
    to: { kind: 'card', cardId: cardIn(table, GATHERING_CODES.attic) },
  });
  table.play({
    type: 'MoveKey',
    key: 'green',
    to: { kind: 'investigator', investigatorId: rolandId },
  });
  return exportOf(title, table, 'coloured_keys');
}

/**
 * Like `houseOpenedExport`, with empty space laid by hand right of the Attic and of the Cellar, as
 * Before the Black Throne lays it in the Cosmos, so the map's right column is full.
 */
export function emptySpaceLaidExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  for (const row of [0, 6]) {
    table.play({ type: 'PlaceEmptySpace', mapId: mapId('house'), at: { column: 3, row } });
  }
  return exportOf(title, table, 'empty_space_laid');
}

/**
 * Like `ghoulPriestInCellarExport`, with the Ghoul Priest exhausted, given by hand, so its token
 * lies on its side in a grey ring.
 */
export function ghoulPriestExhaustedExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const ghoulPriest = cardIn(table, GATHERING_CODES.ghoulPriest);
  table.play({
    type: 'SpawnEnemy',
    enemyId: ghoulPriest,
    at: cardIn(table, GATHERING_CODES.cellar),
  });
  table.play({ type: 'ExhaustCard', cardId: ghoulPriest });
  return exportOf(title, table, 'ghoul_priest_exhausted');
}

/**
 * Like `houseOpenedExport`, but the Ghoul Priest has spawned in the Hallway, so it is engaged with
 * Roland Banks, and was then exhausted by hand, as after an evasion that left it engaged.
 */
export function ghoulPriestEngagedExhaustedExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const ghoulPriest = cardIn(table, GATHERING_CODES.ghoulPriest);
  table.play({
    type: 'SpawnEnemy',
    enemyId: ghoulPriest,
    at: cardIn(table, GATHERING_CODES.hallway),
  });
  table.play({ type: 'ExhaustCard', cardId: ghoulPriest });
  return exportOf(title, table, 'ghoul_priest_engaged_exhausted');
}

/**
 * Like `houseOpenedExport`, with Roland Banks hurt: 3 damage and 1 horror, given by hand, so his
 * health and sanity show what is left with some pips greyed.
 */
export function rolandHurtExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.play({ type: 'AdjustInvestigator', investigatorId: rolandId, token: 'damage', delta: 3 });
  table.play({ type: 'AdjustInvestigator', investigatorId: rolandId, token: 'horror', delta: 1 });
  return exportOf(title, table, 'roland_hurt');
}

/**
 * Like `ghoulPriestInCellarExport`, with doom beside damage: the Ghoul Priest has taken 2 damage
 * and carries 1 doom, placed by hand as on a cultist, and the Cellar holds 1 doom, all given by hand.
 */
export function doomBesideDamageExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const ghoulPriest = cardIn(table, GATHERING_CODES.ghoulPriest);
  const cellar = cardIn(table, GATHERING_CODES.cellar);
  table.play({ type: 'SpawnEnemy', enemyId: ghoulPriest, at: cellar });
  table.play({
    type: 'ManualAdjust',
    adjustment: { kind: 'tokens', cardId: ghoulPriest, token: 'damage', delta: 2 },
  });
  table.play(placeDoomOn(ghoulPriest, 1));
  table.play(placeDoomOn(cellar, 1));
  return exportOf(title, table, 'doom_beside_damage');
}

/**
 * Like `houseOpenedExport`, with 2 breaches (In the Clutches of Chaos's tokens) and 1 doom on the
 * Hallway, given by hand: The Gathering uses no breaches, but a tile shows whatever lies on it.
 */
export function breachesOnHallwayExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const hallway = cardIn(table, GATHERING_CODES.hallway);
  table.play({
    type: 'ManualAdjust',
    adjustment: { kind: 'tokens', cardId: hallway, token: 'breach', delta: 2 },
  });
  table.play(placeDoomOn(hallway, 1));
  return exportOf(title, table, 'breaches_on_hallway');
}

/**
 * Like `houseOpenedExport`, with the Hallway fully flooded and the Attic partially flooded by
 * hand, as an Innsmouth Conspiracy card would flood them: the map shows water over both tiles' art,
 * to the top and to the middle.
 */
export function floodedHouseExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  table.play(setFloodLevel(cardIn(table, GATHERING_CODES.hallway), 'full'));
  table.play(setFloodLevel(cardIn(table, GATHERING_CODES.attic), 'partial'));
  return exportOf(title, table, 'flooded_house');
}

/**
 * Like `houseOpenedExport`, with 2 barriers between the Hallway and the Attic and 1 between the
 * Hallway and the Parlor, placed by hand as In Too Deep's setup places them: the map shows a
 * resource token with its count on a line between rows and on one between tiles side by side.
 */
export function barriersInHouseExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const hallway = cardIn(table, GATHERING_CODES.hallway);
  table.play(changeBarriersBetween(hallway, cardIn(table, GATHERING_CODES.attic), 2));
  table.play(changeBarriersBetween(hallway, cardIn(table, GATHERING_CODES.parlor), 1));
  return exportOf(title, table, 'barriers_in_house');
}

/**
 * Like `houseOpenedExport`, but with Roland Banks threatened: the Ghoul Priest has spawned in the Hallway,
 * engaged Roland Banks and taken 2 damage, and both Dissonant Voices and both Frozen in Fear sit in
 * Roland Banks' threat area, all given by hand to keep the script short. That is five cards, one more
 * than the threat area shows, so a spec shows it full and scrolling.
 */
export function rolandThreatenedExport(title: string): Buffer {
  return exportOf(title, rolandThreatened(), 'roland_threatened');
}

/** Roland Banks threatened as above (`rolandThreatened`), and the treacheries in his threat area. */
function rolandThreatened(): PlayTable {
  const table = houseOpened(theGathering);
  const ghoulPriest = cardIn(table, GATHERING_CODES.ghoulPriest);
  table.play({
    type: 'SpawnEnemy',
    enemyId: ghoulPriest,
    at: cardIn(table, GATHERING_CODES.hallway),
  });
  table.play({
    type: 'ManualAdjust',
    adjustment: { kind: 'tokens', cardId: ghoulPriest, token: 'damage', delta: 2 },
  });
  for (const treachery of Object.values(table.state.cards).filter(({ code }) =>
    THREAT_AREA_TREACHERIES.includes(code),
  ))
    table.play({
      type: 'ManualAdjust',
      adjustment: {
        kind: 'moveCard',
        cardId: treachery.id,
        to: { kind: 'threatArea', investigatorId: rolandId },
      },
    });
  return table;
}

/**
 * Roland Banks threatened (`rolandThreatenedExport`) with one Frozen in Fear attached to the current
 * agenda by hand, as Conspiracy of Blood attaches itself in Threads of Fate: the agenda fans it at
 * its corner.
 */
export function frozenInFearOnAgendaExport(title: string): Buffer {
  const table = rolandThreatened();
  const frozen = Object.values(table.state.cards).find(({ code }) => code === FROZEN_IN_FEAR)!;
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: frozen.id,
      to: { kind: 'attachedTo', hostId: table.board.agendas[0]!.id },
    },
  });
  return exportOf(title, table, 'frozen_in_fear_on_agenda');
}

/**
 * Roland Banks threatened (`rolandThreatenedExport`) with Frozen in Fear discarded, on his turn,
 * with a reminder on Dissonant Voices in his threat area that comes back as his turn ends (MF.20):
 * ending it shows its page.
 */
export function dissonantVoicesReminderExport(title: string): Buffer {
  const table = rolandThreatened();
  // Frozen in Fear's own test would come first as the turn ends; this scene shows only the reminder.
  for (const frozen of Object.values(table.state.cards).filter(
    ({ code }) => code === FROZEN_IN_FEAR,
  ))
    table.play({
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: frozen.id, to: { kind: 'encounterDiscard' } },
    });
  table.play(
    addReminder({
      on: { card: cardIn(table, DISSONANT_VOICES) },
      text: 'Test willpower (3), then decide',
      ends: 'scenario',
      trigger: { on: 'turnEnds' },
    }),
  );
  return exportOf(title, table, 'dissonant_voices_reminder');
}

/** The invented catalog's two allies (`cards.json`), as the app adds them to a game's card data. */
const fakeHound = soakAssetCardStats({
  code: cardCode('90201'),
  name: 'Fake Hound',
  traits: ['Ally', 'Creature'],
  health: 3,
  sanity: 1,
  xp: 0,
});
const fakeConstable = soakAssetCardStats({
  code: cardCode('90202'),
  name: 'Fake Constable',
  traits: ['Ally', 'Police'],
  health: 2,
  sanity: 2,
  xp: 0,
});

/** Puts the Fake Hound with 2 damage and the Fake Constable with 1 horror into Roland Banks' play area. */
function putRolandsAllies(table: PlayTable): void {
  table.play(putAssetIntoPlay(rolandId, fakeHound.code));
  table.play(putAssetIntoPlay(rolandId, fakeConstable.code));
  const [hound, constable] = table.board.cardsIn({ kind: 'playArea', investigatorId: rolandId });
  if (hound === undefined || constable === undefined)
    throw new Error('Roland controls both allies');
  table.play(placeTokens(hound.id, 'damage', 2));
  table.play(placeTokens(constable.id, 'horror', 1));
}

/**
 * Like `houseOpenedExport`, but Roland Banks controls the invented catalog's two allies: the Fake
 * Hound with 2 damage, one from its health, and the Fake Constable with 1 horror.
 */
export function rolandWithAlliesExport(title: string): Buffer {
  const table = houseOpened(theGathering, [fakeHound, fakeConstable]);
  putRolandsAllies(table);
  return exportOf(title, table, 'roland_with_allies');
}

/**
 * Like `houseOpenedExport`, but Roland Banks controls one ally, the invented catalog's Fake Hound,
 * with 1 damage: a row of its own beside the portrait, as the players have at the start.
 */
export function rolandWithOneAllyExport(title: string): Buffer {
  const table = houseOpened(theGathering, [fakeHound, fakeConstable]);
  table.play(putAssetIntoPlay(rolandId, fakeHound.code));
  const [hound] = table.board.cardsIn({ kind: 'playArea', investigatorId: rolandId });
  if (hound === undefined) throw new Error('Roland controls the Fake Hound');
  table.play(placeTokens(hound.id, 'damage', 1));
  return exportOf(title, table, 'roland_with_one_ally');
}

/**
 * Like `rolandWithAlliesExport`, but the Ghoul Priest has spawned in the Hallway, by hand to keep
 * the script short, so it is engaged with Roland Banks and attacks when an action provokes it.
 */
export function rolandWithAlliesEngagedExport(title: string): Buffer {
  const table = houseOpened(theGathering, [fakeHound, fakeConstable]);
  putRolandsAllies(table);
  table.play({
    type: 'SpawnEnemy',
    enemyId: cardIn(table, GATHERING_CODES.ghoulPriest),
    at: cardIn(table, GATHERING_CODES.hallway),
  });
  return exportOf(title, table, 'roland_with_allies_engaged');
}

/**
 * Like `houseOpenedExport`, but the Ghoul Priest and two Ghoul Minions have spawned in the Hallway,
 * by hand to keep the script short, so all three are engaged with Roland Banks and each attacks
 * when an action provokes them.
 */
export function rolandSurroundedExport(title: string): Buffer {
  const table = houseOpened(theGathering);
  const minions = Object.values(table.state.cards)
    .filter(({ code }) => code === GATHERING_CODES.ghoulMinion)
    .slice(0, 2)
    .map(({ id }) => id);
  for (const enemyId of [cardIn(table, GATHERING_CODES.ghoulPriest), ...minions])
    table.play({ type: 'SpawnEnemy', enemyId, at: cardIn(table, GATHERING_CODES.hallway) });
  return exportOf(title, table, 'roland_surrounded');
}

/**
 * Like `houseOpenedExport`, but a Ghoul Minion spawns at "any empty location", so the players
 * choose where: the Attic, the Cellar or the Parlor, since Roland Banks stands in the Hallway. No
 * card of The Gathering lets the players choose a location, so this game's Ghoul Minion prints that
 * instruction, entered by hand; the screen reads the choice from the game, not from the card.
 */
export function ghoulMinionToSpawnExport(title: string): Buffer {
  const printed = theGatheringCards.get(GATHERING_CODES.ghoulMinion);
  if (!printed) throw new Error('The Gathering has a Ghoul Minion');
  const table = houseOpened(theGathering, [
    { ...printed, keywords: [{ name: 'spawn', detail: 'Any empty location' }] },
  ]);
  const [minion] = Object.values(table.state.cards).filter(
    ({ code }) => code === GATHERING_CODES.ghoulMinion,
  );
  if (!minion) throw new Error('The Gathering has a Ghoul Minion');
  table.play({ type: 'SpawnEnemy', enemyId: minion.id });
  return exportOf(title, table, 'ghoul_minion_to_spawn');
}

/** The Gathering's Dissonant Voices and Frozen in Fear, treacheries that go into the threat area; two copies each. */
const DISSONANT_VOICES = cardCode('01165');
const FROZEN_IN_FEAR = cardCode('01164');
const THREAT_AREA_TREACHERIES: readonly CardCode[] = [DISSONANT_VOICES, FROZEN_IN_FEAR];

/** The card of `table`'s game with `code`; only for cards the game has one copy of. */
/**
 * An export file of a solo game of The Midnight Masks titled `title`, started from the catalog's
 * card data: on Roland Banks' first turn they move from Rivertown, where a standalone game
 * starts, into the Graveyard, whose willpower test waits for its result, so the screen opens with
 * its decision.
 */
export function graveyardTestExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theMidnightMasksCards, [investigatorCardStats(roland)]),
      scenario: theMidnightMasks,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.moveTo(rolandId, cardIn(table, MIDNIGHT_MASKS_CODES.graveyard));
  return exportOf(title, table, 'graveyard_test');
}

/**
 * An export file of a solo game of The Midnight Masks titled `title`, started from the catalog's
 * card data and left at the start of the investigation phase, Roland Banks in Rivertown: the map
 * shows every location of Arkham with its connection symbol.
 */
export function midnightMasksStartedExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theMidnightMasksCards, [investigatorCardStats(roland)]),
      scenario: theMidnightMasks,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  return exportOf(title, table, 'midnight_masks_started');
}

/**
 * Like `midnightMasksStartedExport`, at a table that reads each back (`SetupOptions.atTable`), as in
 * a game started in the app, once agenda 1, Predator or Prey?, has advanced by hand: it is printed
 * with The Masked Hunter on its back, which the game opens on for the players to read.
 */
export function maskedHunterTurnedExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theMidnightMasksCards, [investigatorCardStats(roland)]),
      scenario: theMidnightMasks,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3, atTable: true },
  );
  table.nextPhase();
  table.play({ type: 'Advance', deck: 'agenda' });
  return exportOf(title, table, 'masked_hunter_turned');
}

/**
 * An export file of a solo game of The Wages of Sin titled `title`, set up from the hand-entered
 * scenario cards with seed 3: Roland Banks at Hangman's Brook, the Spectral encounter deck beside
 * the standard one with its 20 cards, Trapped Spirits on top, and both discard piles empty.
 */
export function wagesOfSinStartedExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(wagesOfSinCards, [investigatorCardStats(roland)]),
      scenario: theWagesOfSin,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  return exportOf(title, table, 'wages_of_sin_started');
}

/**
 * An export file of a solo game of The Untamed Wilds titled `title`, set up from the hand-entered
 * scenario cards with seed 3, with a Pit Viper (Vengeance 1) moved by hand from the encounter deck
 * into the victory display: the display holds 1 vengeance point and no victory points.
 */
export function pitViperDefeatedExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(untamedWildsCards, [investigatorCardStats(roland)]),
      scenario: theUntamedWilds,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, FORGOTTEN_AGE_CODES.pitViper),
      to: { kind: 'victoryDisplay' },
      index: 0,
    },
  });
  return exportOf(title, table, 'pit_viper_defeated');
}

/**
 * An export file of a solo game of The Untamed Wilds titled `title`, set up from the hand-entered
 * scenario cards with seed 3, in which Roland Banks explored from the Expedition Camp and found the
 * Path of Thorns, moved by hand to the top of the exploration deck first: it waits set aside for
 * the players to put it into play.
 */
export function pathOfThornsFoundExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(untamedWildsCards, [investigatorCardStats(roland)]),
      scenario: theUntamedWilds,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, FORGOTTEN_AGE_CODES.pathOfThorns),
      to: scenarioDeck(explorationDeck),
      index: 0,
    },
  });
  table.play(explore(rolandId, explorationDeck));
  return exportOf(title, table, 'path_of_thorns_found');
}

/**
 * An export file of a solo game of Devil Reef titled `title`, set up with seed 3, its by-hand
 * player-card steps (Elina Harper, Thomas Dawson) marked done and round 1's investigation phase
 * begun: Roland Banks sits in the Fishing Vessel at fully flooded Churning Waters among the five
 * unrevealed islands, as the scenario starts.
 */
export function inTheFishingVesselExport(title: string): Buffer {
  const setupKey = 'scenario.devilReef.setup';
  const table = PlayTable.setUp(
    { cards: cardDbWith(devilReefCards, [investigatorCardStats(roland)]), scenario: devilReef },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  for (const step of ['removeElina', 'dawsonInDeck']) {
    table.answerDecision(decisionId(`setupByHand:${setupKey}.${step}`), 'setup by hand done');
  }
  table.nextPhase();
  return exportOf(title, table, 'in_the_fishing_vessel');
}

/**
 * An export file of a solo game of Horror in High Gear titled `title`, set up with seed 1: Roland
 * Banks sits in Thomas Dawson's Car at revealed Cliffside Road, with two unrevealed Old Innsmouth
 * Roads behind it and one ahead. His first turn is over, so the next step ends the investigation
 * phase, when the car drives on.
 */
export function onTheRoadExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(horrorInHighGearCards, [investigatorCardStats(roland)]),
      scenario: horrorInHighGear,
    },
    {
      investigators: [{ id: rolandId, code: roland.code }],
      seed: 1,
      choices: {
        'scenario.horrorInHighGear.setup.vehicles.question':
          'scenario.horrorInHighGear.setup.vehicles.thomas',
      },
    },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.endTurn(rolandId);
  return exportOf(title, table, 'on_the_road');
}

/**
 * An export file of a solo game of The Depths of Yoth titled `title`, set up with seed 3 and 5 marks
 * under Yig's Fury, with Yig moved by hand from set aside and a Pit Warden from the encounter deck
 * into the pursuit area, in that order.
 */
export function pursuitFilledExport(title: string): Buffer {
  const setupKey = 'scenario.theDepthsOfYoth.setup';
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(depthsOfYothCards, [investigatorCardStats(roland)]),
      scenario: theDepthsOfYoth,
    },
    {
      investigators: [{ id: rolandId, code: roland.code }],
      seed: 3,
      choices: { [`${setupKey}.yigsFury`]: `${setupKey}.yigsFury5` },
    },
  );
  table.answerDecision(decisionId(`setupByHand:${setupKey}.poisoned`), 'setup by hand done');
  table.nextPhase();
  for (const code of [DEPTHS_OF_YOTH_CODES.yig, DEPTHS_OF_YOTH_CODES.pitWarden])
    table.play({
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: cardIn(table, code), to: pursuit, index: 0 },
    });
  return exportOf(title, table, 'pursuit_filled');
}

/**
 * Before the Black Throne on Roland Banks' turn, with seed 3, which puts Dancer's Mist and the
 * Cosmic Gate on top of the Cosmos, and the setup's empty space and path laid out by hand. He
 * holds 2 clues, enough for the act's action to draw both.
 */
function blackThroneOnRolandsTurn(): PlayTable {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(blackThroneCards, [investigatorCardStats(roland)]),
      scenario: beforeTheBlackThrone,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  for (const step of ['emptySpace', 'pathWinds'])
    table.answerDecision(
      decisionId(`setupByHand:scenario.beforeTheBlackThrone.setup.${step}`),
      'setup by hand done',
    );
  table.nextPhase();
  table.play({ type: 'AdjustInvestigator', investigatorId: rolandId, token: 'clue', delta: 2 });
  table.startTurn(rolandId);
  return table;
}

/** `blackThroneOnRolandsTurn`: the act's action to draw from the Cosmos is Roland Banks' to take. */
export function blackThroneOnRolandsTurnExport(title: string): Buffer {
  return exportOf(title, blackThroneOnRolandsTurn(), 'black_throne_turn');
}

/** Like `blackThroneOnRolandsTurnExport`, with Dancer's Mist and the Cosmic Gate drawn for 2 clues. */
export function cosmosDrawnExport(title: string): Buffer {
  const table = blackThroneOnRolandsTurn();
  table.play({ type: 'DrawFromCosmos', investigatorId: rolandId, deck: cosmosDeck, count: 2 });
  return exportOf(title, table, 'cosmos_drawn');
}

/**
 * Like `cosmosDrawnExport`, with the Cosmic Gate picked: it connects next to the Cosmic Ingress, the
 * one revealed location, and the players pick the side on the map.
 */
export function cosmicGatePickedExport(title: string): Buffer {
  const table = blackThroneOnRolandsTurn();
  table.play({ type: 'DrawFromCosmos', investigatorId: rolandId, deck: cosmosDeck, count: 2 });
  table.answerDecision(decisionId(`cosmosCard:${rolandId}`), 'Cosmic Gate');
  return exportOf(title, table, 'cosmic_gate_picked');
}

/** The invented catalog's Fake Seeker (`cards.json`), a seeker, with the stats it lists. */
const fakeSeeker: InvestigatorCard = {
  code: investigatorCode('90001'),
  name: 'Fake Seeker',
  health: 6,
  sanity: 8,
  skills: { willpower: 3, intellect: 4, combat: 2, agility: 3 },
};
const fakeSeekerId = investigatorId('fake_seeker');

/**
 * Like `midnightMasksStartedExport`, but for two: Roland Banks, a guardian, and the Fake Seeker,
 * on Roland Banks' turn, so their pawns show two class colours and one turn ring.
 */
export function midnightMasksForTwoExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theMidnightMasksCards, [
        investigatorCardStats(roland),
        investigatorCardStats(fakeSeeker),
      ]),
      scenario: theMidnightMasks,
    },
    {
      investigators: [
        { id: rolandId, code: roland.code },
        { id: fakeSeekerId, code: fakeSeeker.code },
      ],
      seed: 3,
    },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  return exportOf(title, table, 'midnight_masks_for_two');
}

/**
 * Like `midnightMasksStartedExport`, but the setup picked Downtown's First Bank of Arkham (shroud 3)
 * and set its other version, Arkham Asylum (shroud 4), aside instead of leaving it out of the game,
 * so the players can swap one Downtown for the other, as a card replacing a location with a set-aside
 * version asks.
 */
export function downtownVersionAsideExport(title: string): Buffer {
  const versionAside: ScenarioDefinition = {
    ...theMidnightMasks,
    setup: [
      ...theMidnightMasks.setup,
      { kind: 'setAside', codes: [MIDNIGHT_MASKS_CODES.downtownArkhamAsylum] },
    ],
  };
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theMidnightMasksCards, [investigatorCardStats(roland)]),
      scenario: versionAside,
    },
    // The seed that picks the First Bank, so Arkham Asylum is the version left to set aside.
    { investigators: [{ id: rolandId, code: roland.code }], seed: 4 },
  );
  if (
    !Object.values(table.state.cards).some(
      ({ code }) => code === MIDNIGHT_MASKS_CODES.downtownFirstBank,
    )
  )
    throw new Error('seed 4 puts the First Bank into play');
  table.nextPhase();
  return exportOf(title, table, 'downtown_version_aside');
}

/**
 * Like `midnightMasksStartedExport`, but a Locked Door is attached to Rivertown by hand, so
 * Rivertown's tile has its slip with the chip that crosses out investigating.
 */
export function lockedDoorOnRivertownExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theMidnightMasksCards, [investigatorCardStats(roland)]),
      scenario: theMidnightMasks,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  table.play({
    type: 'ManualAdjust',
    adjustment: {
      kind: 'moveCard',
      cardId: cardIn(table, MIDNIGHT_MASKS_CODES.lockedDoor),
      to: { kind: 'attachedTo', hostId: cardIn(table, MIDNIGHT_MASKS_CODES.rivertown) },
    },
  });
  return exportOf(title, table, 'locked_door_on_rivertown');
}

/**
 * An export file of a solo game of The Devourer Below titled `title`, started from the catalog's
 * card data: on Roland Banks' first turn they move from the Main Path into the Arkham Woods
 * (Tangled Thicket), one of the four woods seed 3 sets out, which reveals it, so its double slash
 * shows while the other three still show the square of their unrevealed side.
 */
export function tangledThicketRevealedExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(theDevourerBelowCards, [investigatorCardStats(roland)]),
      scenario: theDevourerBelow,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.moveTo(rolandId, cardIn(table, DEVOURER_BELOW_CODES.arkhamWoodsTangledThicket));
  return exportOf(title, table, 'tangled_thicket_revealed');
}

/**
 * An export file of a solo game of Return to the Devourer Below titled `title`, started from the
 * catalog's card data: on Roland Banks' first turn they move from the Main Path into the new Arkham
 * Woods Corpse-Ridden Clearing, one of the four woods seed 8 sets out, which reveals it, so its
 * comma shows while the other three still show the square of their unrevealed side.
 */
export function corpseRiddenClearingRevealedExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(returnToTheDevourerBelowCards, [investigatorCardStats(roland)]),
      scenario: returnToTheDevourerBelow,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 8 },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.moveTo(
    rolandId,
    cardIn(table, RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsCorpseRiddenClearing),
  );
  return exportOf(title, table, 'corpse_ridden_clearing_revealed');
}

/**
 * An export file of a solo game of Smoke and Mirrors titled `title`, started from the catalog's
 * card data: on Roland Banks' first turn the suspect Naomi O'Bannion is in play at his location,
 * as the act's action draws her, for the players to interrogate and put beneath Augurs of Flame.
 */
export function naomiInPlayExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(smokeAndMirrorsCards, [investigatorCardStats(roland)]),
      scenario: smokeAndMirrors,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  const at = table.state.investigators.find(({ id }) => id === rolandId)?.locationId;
  if (at === undefined) throw new Error('Roland Banks is at no location');
  table.play({
    type: 'SpawnEnemy',
    enemyId: cardIn(table, SMOKE_AND_MIRRORS_CODES.naomiOBannion),
    at,
  });
  return exportOf(title, table, 'naomi_in_play');
}

function cardIn(table: PlayTable, code: CardCode): InstanceId {
  const card = Object.values(table.state.cards).find((candidate) => candidate.code === code);
  if (!card) throw new Error(`no card ${code} in the game`);
  return card.id;
}

/** Imports `file` (an export like `houseOpenedExport`) on the home screen, which lists it there. */
export async function importGame(page: Page, file: Buffer): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Load a saved game').setInputFiles({
    name: 'game.arkham.json',
    mimeType: 'application/json',
    buffer: file,
  });
}

/**
 * Imports `file` (an export like `houseOpenedExport`) on the home screen and resumes the game
 * titled `title`, so a spec starts on the game screen of a prepared game.
 */
export async function resumeImportedGame(page: Page, title: string, file: Buffer): Promise<void> {
  await importGame(page, file);
  await page
    .getByRole('list', { name: 'Your games' })
    .locator(':scope > li')
    .filter({ has: page.getByText(title, { exact: true }) })
    .getByRole('link', { name: 'Continue' })
    .click();
  await waitUntilSettled(page);
}

/**
 * An export file of a solo game of Spreading Flames titled `title`, started from the catalog's
 * card data: on Roland Banks' first turn he draws Extraplanar Visions, whose question waits: test
 * willpower or intellect, against the cards in his hand after committing.
 */
export function extraplanarVisionsExport(title: string): Buffer {
  const table = PlayTable.setUp(
    {
      cards: cardDbWith(spreadingFlamesCards, [investigatorCardStats(roland)]),
      scenario: spreadingFlames,
    },
    { investigators: [{ id: rolandId, code: roland.code }], seed: 3 },
  );
  table.nextPhase();
  table.startTurn(rolandId);
  table.play({
    type: 'DrawCard',
    investigatorId: rolandId,
    from: encounterDeck,
    pick: { match: { name: 'Extraplanar Visions' } },
  });
  table.resolveRevelation(byName('Extraplanar Visions'));
  return exportOf(title, table, 'extraplanar_visions');
}
