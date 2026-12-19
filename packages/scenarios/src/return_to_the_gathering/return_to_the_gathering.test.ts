import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  cardDbWith,
  encounterDeck,
  newGame,
  checkInvariants,
  instanceId,
  investigatorId,
  mapId,
  PlayTable,
  type ChaosToken,
  type Command,
  type CardCode,
  type InvestigatorId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  codesIn,
  investigatorSeats,
  randomHandDiscards,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { GATHERING_CODES, WHATS_GOING_ON_DECISION } from '../the_gathering/cards';
import {
  CHILL_FROM_BELOW_DECISION,
  RETURN_TO_THE_GATHERING_CODES,
  ZEALOTS_SEAL_DECISION,
  returnToTheGatheringCards,
} from './cards';
import { returnToTheGathering } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheGatheringCards, standardInvestigatorCards),
  scenario: returnToTheGathering,
};
const house = mapId('house');
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
/** The encounter deck's one Grave-Eater (Ghouls of Umôrdhoth). */
const graveEater = instanceId('50038#1');
/** The encounter deck's one Flesh-Eater (the Gathering's set), "Spawn – Attic". */
const fleshEater = instanceId('01118#1');

/** Two investigators, tank (the lead) and seeker, at a table shuffled with `seed`. */
function twoPlayerTable(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { investigators: investigatorSeats(2), seed });
}

/** One investigator, tank, at a table shuffled with `seed`. */
function soloTable(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { investigators: investigatorSeats(1), seed });
}

/** The players give `investigator` `clues` clues by hand, as if found earlier. */
function giveClues(table: PlayTable, investigator: InvestigatorId, clues: number): void {
  table.play({
    type: 'AdjustInvestigator',
    investigatorId: investigator,
    token: 'clue',
    delta: clues,
  });
}

/**
 * Round 1 of a solo game shuffled with `seed`: tank, with 3 clues given by hand, walks into the
 * Guest Hall and advances Mysterious Gateway, which moves tank into the Hole in the Wall; tank
 * passes its test.
 */
function throughTheGateway(seed: number): PlayTable {
  const table = soloTable(seed);
  table.nextPhase();
  giveClues(table, tank, 3);
  table.startTurn(tank);
  table.moveTo(tank, byName('Guest Hall'));
  table.spendCluesToAdvanceAct();
  table.resolveTest('pass', { for: tank });
  return table;
}

describe('Return to the Gathering setup', () => {
  it('replaces act 1 with Mysterious Gateway and keeps the Core Set agendas and acts 2 and 3', () => {
    const table = soloTable(1);

    expect(table.board.namesIn({ kind: 'agendaDeck' })).toEqual([
      "What's Going On?!",
      'Rise of the Ghouls',
      "They're Getting Out!",
    ]);
    expect(table.board.namesIn({ kind: 'actDeck' })).toEqual([
      'Mysterious Gateway',
      'The Barrier',
      'What Have You Done?',
    ]);
  });

  it('starts the investigators in the Study, next to the Guest Hall, Bedroom and Bathroom', () => {
    const table = twoPlayerTable(1);

    expect(table.board.locationsOn(house)).toEqual(['Study', 'Bedroom', 'Guest Hall', 'Bathroom']);
    expect(table.board.perInvestigator('at')).toEqual({ tank: 'Study', seeker: 'Study' });
    expect(table.board.location(byName('Study'))).toMatchObject({ revealed: true, clues: 2 });
  });

  const returnToAttic = RETURN_TO_THE_GATHERING_CODES.attic;
  const returnToCellar = RETURN_TO_THE_GATHERING_CODES.cellar;
  const coreAttic = GATHERING_CODES.attic;
  const coreCellar = GATHERING_CODES.cellar;

  it.each([
    { seed: 1, attic: 'Return to', cellar: 'Return to', kept: [returnToAttic, returnToCellar] },
    { seed: 3, attic: 'Core Set', cellar: 'Core Set', kept: [coreAttic, coreCellar] },
    { seed: 4, attic: 'Return to', cellar: 'Core Set', kept: [returnToAttic, coreCellar] },
  ])(
    'sets aside the $attic Attic and the $cellar Cellar with seed $seed, leaving the others out',
    ({ seed, kept }) => {
      const table = soloTable(seed);

      expect(table.board.namesIn({ kind: 'setAside' })).toEqual([
        'Attic',
        'Cellar',
        'Hallway',
        'Parlor',
        'Field of Graves',
        'Ghoul Pits',
        'Ghoul Priest',
        'Lita Chantler',
      ]);
      expect(codesIn(table.state, { kind: 'setAside' }).slice(0, 2)).toEqual(kept);
    },
  );

  it('builds the encounter deck from the Ghouls of Umôrdhoth instead of the Core Set Ghouls', () => {
    const table = soloTable(1);

    const deck = table.board.namesIn({ kind: 'encounterDeck' });

    expect(deck).toEqual(
      expect.arrayContaining([
        'Corpse-Hungry Ghoul',
        'Ghoul from the Depths',
        "The Zealot's Seal",
        'Grave-Eater',
        'Acolyte of Umôrdhoth',
        'Chill from Below',
      ]),
    );
    expect(deck).not.toContain('Ghoul Minion');
    expect(deck).not.toContain('Ravenous Ghoul');
    expect(deck).not.toContain('Grasping Hands');
  });
});

describe('Return to the Gathering act 1, Mysterious Gateway', () => {
  /**
   * Round 1: tank (3 clues, given by hand) walks into the Guest Hall; seeker (3 clues) stays in
   * the Study unless `seekerToo`, then goes there first.
   */
  function inTheGuestHall({ seekerToo }: { seekerToo: boolean }): PlayTable {
    const table = twoPlayerTable(1);
    table.nextPhase();
    giveClues(table, tank, 3);
    giveClues(table, seeker, 3);
    if (seekerToo) {
      table.startTurn(seeker);
      table.moveTo(seeker, byName('Guest Hall'));
      table.endTurn(seeker);
    }
    table.startTurn(tank);
    table.moveTo(tank, byName('Guest Hall'));
    return table;
  }

  it.each([
    { seekerToo: false, held: 3 },
    { seekerToo: true, held: 6 },
  ])(
    'counts $held clues towards its 6 when seeker joins tank in the Guest Hall: $seekerToo',
    ({ seekerToo, held }) => {
      const table = inTheGuestHall({ seekerToo });

      expect(table.board.act?.advance).toMatchObject({ held, threshold: 6 });
    },
  );

  it('puts the Hole in the Wall into play and the lead picks who in the Guest Hall moves there', () => {
    const table = inTheGuestHall({ seekerToo: true });

    table.spendCluesToAdvanceAct();

    expect(table.board.locationsOn(house)).toContain('Hole in the Wall');
    expect(table.board.decisions).toMatchObject([
      { kind: 'chooseInvestigator', options: ['tank', 'seeker'] },
    ]);
  });

  it('reveals the Hole in the Wall as seeker enters, putting the Attic, Cellar and Parlor into play', () => {
    const table = inTheGuestHall({ seekerToo: true });
    table.spendCluesToAdvanceAct();

    table.answer(byName('Mysterious Gateway'), 'seeker');

    expect(table.board.perInvestigator('at')).toEqual({ tank: 'Guest Hall', seeker: 'Hallway' });
    expect(table.board.location(byName('Hallway')).revealed).toBe(true);
    expect(table.board.locationsOn(house)).toEqual([
      'Study',
      'Bedroom',
      'Guest Hall',
      'Bathroom',
      'Hallway',
      'Attic',
      'Cellar',
      'Parlor',
    ]);
    expect(checkInvariants(table.state)).toEqual([]);
  });

  it('has seeker test willpower (4) and discard 1 random card for each point failed by', () => {
    const table = inTheGuestHall({ seekerToo: true });
    table.spendCluesToAdvanceAct();
    table.answer(byName('Mysterious Gateway'), 'seeker');
    const asked = table.state.pending;
    const logged = table.events.length;

    table.resolveTest({ failedBy: 2 }, { for: seeker });

    expect(asked).toMatchObject([
      { kind: 'skillTestResult', skillTest: { skill: 'willpower', difficulty: 4 } },
    ]);
    const discardOne = {
      type: 'CommandDeferred',
      command: expect.objectContaining({
        type: 'DiscardFromHand',
        investigatorId: seeker,
        amount: 1,
        atRandom: true,
      }),
    };
    expect(table.events.slice(logged).filter((e) => e.type === 'CommandDeferred')).toEqual([
      discardOne,
      discardOne,
    ]);
    expect(table.board.act?.name).toBe('The Barrier');
  });
});

describe('Return to the Gathering house', () => {
  it.each([
    { room: 'Attic', puts: 'Field of Graves', unrevealed: 'Far Above Your House' },
    { room: 'Cellar', puts: 'Ghoul Pits', unrevealed: 'Deep Below Your House' },
  ])(
    'puts the $puts, still "$unrevealed", into play as tank enters the Return to $room',
    ({ room, unrevealed }) => {
      // Seed 1 sets aside the Return to Attic and Cellar.
      const table = throughTheGateway(1);

      table.moveTo(tank, byName(room));

      expect(table.board.locationsOn(house)).toContain(unrevealed);
      expect(checkInvariants(table.state)).toEqual([]);
    },
  );

  it('keeps the Field of Graves set aside when the Core Set Attic was chosen', () => {
    // Seed 3 sets aside the Core Set Attic and Cellar.
    const table = throughTheGateway(3);

    table.moveTo(tank, byName('Attic'));

    expect(table.board.namesIn({ kind: 'setAside' })).toContain('Field of Graves');
  });

  it("counts tank's clues in the Hole in the Wall towards The Barrier's spend as the round ends", () => {
    const table = throughTheGateway(1);

    giveClues(table, tank, 3);

    expect(table.board.act).toMatchObject({
      name: 'The Barrier',
      advance: { kind: 'spendCluesAtRoundEnd', held: 3, threshold: 3 },
    });
  });

  it('spawns the Ghoul Priest in the Hole in the Wall, engaging tank there, as The Barrier advances', () => {
    const table = throughTheGateway(1);

    // The round-end spend is the engine's (card_actions.test.ts); this is only its reverse side.
    table.play({ type: 'Advance', deck: 'act' });

    expect(table.board.investigator(tank).at).toBe('Hallway');
    expect(table.board.enemiesEngagedWith(tank).map((enemy) => enemy.name)).toEqual([
      'Ghoul Priest',
    ]);
  });
});

describe("Return to the Gathering agenda 3, They're Getting Out!", () => {
  // No table verb advances an agenda without its doom, so these advance it directly.
  const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };

  /** `table` at agenda 3, agenda 1's choice answered with the random discards. */
  function toAgenda3(table: PlayTable): PlayTable {
    table.play(advanceAgenda);
    table.play(answer(WHATS_GOING_ON_DECISION, 'discard'));
    table.play(advanceAgenda);
    return table;
  }

  it('traps the investigators (R3) when it advances during Mysterious Gateway', () => {
    const table = toAgenda3(soloTable(1));

    table.play(advanceAgenda);

    expect(table.state.meta).toMatchObject({ ended: true, resolution: 'R3' });
  });

  it('places 1 doom for the Flesh-Eater engaged with tank in the Hole in the Wall as the round ends', () => {
    // Seed 1: agenda 2 has tank draw the Flesh-Eater, which spawns at the Attic.
    const table = toAgenda3(throughTheGateway(1));
    table.moveEnemy(byName('Flesh-Eater'), byName('Hallway'));
    table.endTurn(tank);
    table.nextPhase();
    table.resolveEnemyAttacks();
    expect(table.board.agenda?.doom).toBe(0);

    expect(table.nextPhase()).toEqual({ round: 1, phase: 'upkeep' });

    expect(table.board.agenda?.doom).toBe(1);
  });
});

describe('Return to the Gathering location and enemy abilities', () => {
  /**
   * Round 1 with two investigators (seed 1, the Return to Attic and Cellar): tank, given the act's
   * 6 clues by hand, walks into the Guest Hall alone and advances Mysterious Gateway, which moves
   * tank into the Hole in the Wall; tank passes its test. Seeker stays in the Study.
   */
  function twoThroughTheGateway(): PlayTable {
    const table = twoPlayerTable(1);
    table.nextPhase();
    giveClues(table, tank, 6);
    table.startTurn(tank);
    table.moveTo(tank, byName('Guest Hall'));
    table.spendCluesToAdvanceAct();
    table.resolveTest('pass', { for: tank });
    return table;
  }

  it('lets tank, the lead, spend 2 actions in the Study to draw 3 cards, but not seeker', () => {
    const table = twoPlayerTable(1);
    const study = table.board.location(byName('Study')).id;
    table.nextPhase();
    table.startTurn(seeker);
    const seekersActions = table.board.cardActions(seeker);
    table.endTurn(seeker);
    table.startTurn(tank);

    table.useCardAction(tank, byName('Study'));

    expect(table.board.perInvestigator('at')).toEqual({ tank: 'Study', seeker: 'Study' });
    expect(seekersActions).toEqual([]);
    expect(table.events).toContainEqual({
      type: 'CommandDeferred',
      command: {
        type: 'DrawCards',
        investigatorId: tank,
        amount: 3,
        source: { cardId: study, window: 'action' },
      },
    });
    expect(table.board.investigator(tank)).toMatchObject({ actions: 1 });
  });

  it('forbids tank the draw action in the Guest Hall, not seeker elsewhere', () => {
    const table = twoPlayerTable(1);
    table.nextPhase();
    table.startTurn(tank);
    table.moveTo(tank, byName('Guest Hall'));

    expect(table.board.perInvestigator('forbidden')).toEqual({
      tank: { actions: ['draw'] },
      seeker: undefined,
    });
  });

  it('has tank discard 1 random card after failing to investigate the Bedroom', () => {
    const table = soloTable(1);
    table.nextPhase();
    table.startTurn(tank);
    table.moveTo(tank, byName('Guest Hall'));
    table.moveTo(tank, byName('Bedroom'));
    const logged = table.events.length;

    table.investigate(tank, { result: 'fail' });

    expect(randomHandDiscards(table.events.slice(logged), tank)).toBe(1);
  });

  it.each<{
    revealing: string;
    revealed?: readonly ChaosToken[];
    result: 'pass' | 'fail';
    turn?: InvestigatorId;
    actions: number;
  }>([
    { revealing: 'a skull', revealed: ['skull'], result: 'pass', actions: 0 },
    { revealing: 'the auto-fail', revealed: ['autoFail'], result: 'fail', actions: 0 },
    {
      revealing: 'a bless, then a tablet',
      revealed: ['bless', 'tablet'],
      result: 'pass',
      actions: 0,
    },
    {
      revealing: 'an elder thing',
      revealed: ['elderThing'],
      result: 'fail',
      turn: tank,
      actions: 2,
    },
    { revealing: 'tokens from a real bag', result: 'fail', turn: tank, actions: 2 },
  ])(
    'after tank investigates the Bathroom revealing $revealing, leaves $actions actions to tank',
    ({ revealed, result, turn, actions }) => {
      const table = soloTable(1);
      table.nextPhase();
      table.startTurn(tank);
      table.moveTo(tank, byName('Guest Hall'), { free: true });
      table.moveTo(tank, byName('Bathroom'), { free: true });
      table.investigate(tank, { result: 'open' });

      table.resolveTest(result, revealed === undefined ? {} : { revealed });

      expect(table.board.turn).toBe(turn);
      expect(table.board.investigator(tank).actions).toBe(actions);
    },
  );

  it('has each investigator discard 1 random card per point tank fails the Field of Graves by', () => {
    const table = twoThroughTheGateway();
    table.moveTo(tank, byName('Attic'), { free: true });
    table.moveTo(tank, byName('Field of Graves'), { free: true });
    const logged = table.events.length;

    table.resolveTest({ failedBy: 2 }, { for: tank });

    const events = table.events.slice(logged);
    expect([randomHandDiscards(events, tank), randomHandDiscards(events, seeker)]).toEqual([2, 2]);
  });

  it('has tank draw a Swarm of Rats per point failed in the Ghoul Pits, then shuffles the deck', () => {
    const table = twoThroughTheGateway();
    table.moveTo(tank, byName('Cellar'), { free: true });
    table.moveTo(tank, byName('Ghoul Pits'), { free: true });
    const logged = table.events.length;

    table.resolveTest({ failedBy: 2 }, { for: tank });

    expect(table.board.enemiesEngagedWith(tank).map((enemy) => enemy.name)).toEqual([
      'Swarm of Rats',
      'Swarm of Rats',
    ]);
    expect(table.events.slice(logged).map((event) => event.type)).toContain('DeckShuffled');
  });

  it('shuffles the encounter deck after tank passes the Ghoul Pits test too', () => {
    const table = twoThroughTheGateway();
    table.moveTo(tank, byName('Cellar'), { free: true });
    table.moveTo(tank, byName('Ghoul Pits'), { free: true });
    const logged = table.events.length;

    table.resolveTest('pass', { for: tank });

    const events = table.events.slice(logged);
    expect(table.board.enemiesEngagedWith(tank)).toEqual([]);
    expect(events.map((event) => event.type)).toContain('DeckShuffled');
  });

  it('puts the set-aside Attic into play when Flesh-Eater spawns there', () => {
    const table = soloTable(1);
    table.nextPhase();
    // No draw brings Flesh-Eater out on a fixed seed, so tank spawns it by hand as if drawn.
    table.play({ type: 'SpawnEnemy', enemyId: fleshEater, investigatorId: tank });

    const attic = table.board.location(byName('Attic'));
    expect(table.board.locationsOn(house)).toContain('Attic');
    expect(attic.revealed).toBe(false);
    expect(table.board.enemiesAt(attic.id).map((enemy) => enemy.name)).toEqual(['Flesh-Eater']);
  });

  it('has tank discard 1 random card after the Grave-Eater attacks', () => {
    const table = soloTable(1);
    table.nextPhase();
    // No draw brings the Grave-Eater out on a fixed seed, so it spawns engaged with tank by hand.
    table.play({ type: 'SpawnEnemy', enemyId: graveEater, engagedWith: tank });
    table.startTurn(tank);
    table.endTurn(tank);
    table.nextPhase();
    const logged = table.events.length;

    table.resolveEnemyAttacks();

    expect(randomHandDiscards(table.events.slice(logged), tank)).toBe(1);
  });
});

describe('Return to the Gathering treacheries that ask about hands', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const hall = instanceId('hall');
  /** Alice and Bob in the hall, the treachery `code` on top of the encounter deck. */
  const tableWith = (code: CardCode) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall })
        .withCard(instanceId('treachery'), cardIn(returnToTheGatheringCards, code), encounterDeck),
    );

  it("asks alice, then bob, about The Zealot's Seal: alice answers 3 or fewer cards and takes 1 damage and 1 horror, bob answers 4 or more, fails willpower (2) and discards 2 at random", () => {
    const table = tableWith(RETURN_TO_THE_GATHERING_CODES.zealotsSeal);
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName("The Zealot's Seal"));
    const logged = table.events.length;

    table.play(answer(ZEALOTS_SEAL_DECISION, 'few'));
    table.takeWounds(alice);
    table.play(answer(ZEALOTS_SEAL_DECISION, 'many'));
    table.resolveTest('fail', { for: bob });

    expect(table.board.investigator(alice)).toMatchObject({ damage: 1, horror: 1 });
    expect(table.board.investigator(bob)).toMatchObject({ damage: 0, horror: 0 });
    expect(table.events.slice(logged)).toContainEqual(
      expect.objectContaining({
        type: 'CommandDeferred',
        command: expect.objectContaining({
          type: 'DiscardFromHand',
          investigatorId: bob,
          amount: 2,
          atRandom: true,
        }),
      }),
    );
    expect(randomHandDiscards(table.events.slice(logged), alice)).toBe(0);
  });

  it('asks alice once for each point she fails Chill from Below by: 1 random discard, then 1 damage for the card her empty hand lacks', () => {
    const table = tableWith(RETURN_TO_THE_GATHERING_CODES.chillFromBelow);
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Chill from Below'));
    const logged = table.events.length;

    table.resolveTest({ failedBy: 2 }, { for: alice });
    table.play(answer(CHILL_FROM_BELOW_DECISION, 'discard'));
    table.play(answer(CHILL_FROM_BELOW_DECISION, 'handEmpty'));
    table.takeWounds(alice);

    expect(randomHandDiscards(table.events.slice(logged), alice)).toBe(1);
    expect(table.board.investigator(alice)).toMatchObject({ damage: 1, horror: 0 });
  });
});
