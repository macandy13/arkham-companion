import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAct,
  blankEnemy,
  blankLocation,
  blankTreachery,
  atEndOfTurn,
  direct,
  discardSelf,
  encounterDiscard,
  engagedWith,
  perInvestigator,
  takeHorror,
  threatAreaOf,
  trait,
  instanceId,
  investigatorId,
  newGame,
  parleyAction,
  reaction,
  resignAction,
  removeLocation,
  explore,
  explorationDeck,
  fixed,
  statOf,
  you,
  gainResources,
  disengageEnemy,
  PlayTable,
  setAside,
  type Zone,
} from './index';
import {
  answer,
  deferredCommands,
  investigatorOf,
  rejectionFrom,
  rejectionOf,
  stateAfter,
  tokensOf,
} from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const parlor = instanceId('parlor');
const lockedDoor = instanceId('locked_door');

/** A location whose unrevealed side prints "You cannot move into the parlor". */
const parlorCard = blankLocation('parlor', {
  restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }],
});
/** A treachery whose attached location cannot be investigated. */
const lockedDoorCard = blankTreachery('locked_door', {
  restrictions: [{ cannot: 'investigate', of: 'host' }],
});

/** Alice in the revealed hall, connected to the parlor, revealed or not. */
const aliceNextToParlor = (revealed: boolean) =>
  newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(parlor, parlorCard, { revealed })
    .withConnection(hall, parlor)
    .withInvestigator(alice, { locationId: hall });

describe('a location nobody may move into while it is unrevealed (the Parlor)', () => {
  it.each([
    { move: 'the move action', command: { asAction: true } as const },
    { move: 'a move by hand that ignores connections', command: { ignoreConnections: true } },
    {
      move: "a card's effect",
      command: { source: { cardId: hall, window: 'revealed' } } as const,
    },
  ])('rejects $move into it while unrevealed', ({ command }) => {
    const { context, state } = aliceNextToParlor(false).start();

    expect(
      rejectionFrom(context, state, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: parlor,
        ...command,
      }),
    ).toEqual({ code: 'restricted', cannot: 'moveInto', locationId: parlor, cardId: parlor });
  });

  it('places alice, who has no location yet, in it while unrevealed, as refusing her would leave her at no location', () => {
    const { context, state } = newGame()
      .withLocation(parlor, parlorCard, { revealed: false })
      .withInvestigator(alice)
      .start();

    const placed = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: parlor,
    });

    expect(investigatorOf(placed, alice).locationId).toBe(parlor);
  });

  it('lets alice in once it is revealed', () => {
    const { context, state } = aliceNextToParlor(true).start();

    const moved = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: parlor,
    });

    expect(moved.investigators[0]?.locationId).toBe(parlor);
  });

  it.each([
    { side: 'unrevealed', revealed: false, forbidden: ['moveInto'] },
    { side: 'revealed', revealed: true, forbidden: undefined },
  ])('shows the move forbidden on its $side side', ({ revealed, forbidden }) => {
    const table = PlayTable.start(aliceNextToParlor(revealed));

    expect(table.board.location(parlor).forbidden).toEqual(forbidden);
  });
});

describe('a treachery whose attached location cannot be investigated (Locked Door)', () => {
  /** Alice in the revealed hall, with the locked door attached to it or set aside. */
  const aliceInHallWithLockedDoor = (zone: Zone) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(lockedDoor, lockedDoorCard, zone);

  it('rejects investigating the hall while the door is attached to it', () => {
    const { context, state } = aliceInHallWithLockedDoor(attachedTo(hall)).start();

    expect(rejectionFrom(context, state, { type: 'Investigate', investigatorId: alice })).toEqual({
      code: 'restricted',
      cannot: 'investigate',
      locationId: hall,
    });
    expect(
      PlayTable.start(aliceInHallWithLockedDoor(attachedTo(hall))).board.location(hall),
    ).toMatchObject({ forbidden: ['investigate'] });
  });

  it('lets alice investigate the hall while the door is set aside', () => {
    const { context, state } = aliceInHallWithLockedDoor(setAside).start();

    const investigating = stateAfter(context, state, {
      type: 'Investigate',
      investigatorId: alice,
    });

    expect(investigating.pending).toMatchObject([{ kind: 'skillTestResult' }]);
    expect(
      PlayTable.start(aliceInHallWithLockedDoor(setAside)).board.location(hall).forbidden,
    ).toBeUndefined();
  });
});

describe('a location that cannot be investigated while something holds (the Administration Office)', () => {
  const office = instanceId('office');
  /** "You cannot investigate the office while you have 4 or fewer resources." */
  const officeCard = blankLocation('office', {
    restrictions: [
      {
        cannot: 'investigate',
        of: 'self',
        while: { kind: 'valueOf', value: statOf(you(), 'resource'), max: 4 },
      },
    ],
  });

  /** Alice in the office, which holds 2 clues, with `resources` resources, on her turn. */
  const aliceInTheOfficeWith = (resources: number) =>
    PlayTable.start(
      newGame()
        .withLocation(office, officeCard, { revealed: true, clues: 2 })
        .withInvestigator(alice, { locationId: office, tokens: { resource: resources } })
        .withTurnOf(alice),
    );

  it('rejects alice investigating it with 4 resources', () => {
    const table = aliceInTheOfficeWith(4);

    expect(rejectionOf(() => table.investigate(alice))).toEqual({
      code: 'restricted',
      cannot: 'investigate',
      locationId: office,
    });
  });

  it('lets alice investigate it with 5 resources and discover a clue', () => {
    const table = aliceInTheOfficeWith(5);

    table.investigate(alice);

    expect(table.board.investigator(alice).clues).toBe(1);
  });
});

describe('an enemy whose engaged investigator cannot discover or spend clues (The Masked Hunter)', () => {
  const bob = investigatorId('bob');
  const hunter = instanceId('hunter');
  const act = instanceId('act');
  const cultist = instanceId('cultist');
  /** An enemy that forbids the investigator engaged with it to discover or spend clues. */
  const hunterCard = blankEnemy('hunter', {
    restrictions: [{ cannot: ['discover', 'spend'], what: 'clues', of: 'threatArea' }],
  });
  /**
   * Alice (2 clues) and bob (2 clues) in the hall with 3 clues, on alice's turn; the hunter is
   * `hunterZone`; the act advances for 1 clue per investigator, spent as a group.
   */
  const hallWithHunter = (hunterZone: Zone) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 3 })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 2 } })
      .withInvestigator(bob, { locationId: hall, tokens: { clue: 2 } })
      .withCard(hunter, hunterCard, hunterZone)
      .withAct(act, blankAct('act', { advance: { kind: 'spendClues', clues: perInvestigator(1) } }))
      .withTurnOf(alice);

  it('rejects alice discovering a clue while the hunter is engaged with her', () => {
    const { context, state } = hallWithHunter(engagedWith(alice)).start();

    expect(
      rejectionFrom(context, state, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: hall,
        amount: 1,
      }),
    ).toEqual({
      code: 'restrictedFor',
      cannot: 'discover',
      what: 'clues',
      investigatorId: alice,
      cardId: hunter,
    });
  });

  it.each([
    { hunter: 'engaged with alice', zone: engagedWith(alice), clues: 2 },
    { hunter: 'engaged with bob', zone: engagedWith(bob), clues: 3 },
  ])(
    'lets alice’s passed investigation end with $clues clues while the hunter is $hunter',
    ({ zone, clues }) => {
      const { context, state } = hallWithHunter(zone).start();

      const passed = stateAfter(
        context,
        state,
        { type: 'Investigate', investigatorId: alice },
        answer(`investigate:${alice}`, 'pass'),
      );

      expect(tokensOf(passed, alice).clue).toBe(clues);
    },
  );

  it('counts only bob’s 2 clues toward the act while the hunter is engaged with alice', () => {
    const table = PlayTable.start(hallWithHunter(engagedWith(alice)));

    expect(table.board.act?.advance).toMatchObject({ kind: 'spendClues', held: 2 });
    expect(table.board.investigator(alice).forbidden).toEqual({ clues: ['discover', 'spend'] });
    expect(table.board.investigator(bob).forbidden).toBeUndefined();
  });

  it('rejects alice paying for the act while the hunter is engaged with her', () => {
    const { context, state } = hallWithHunter(engagedWith(alice)).start();

    expect(
      rejectionFrom(context, state, {
        type: 'UseCardAction',
        investigatorId: alice,
        cardId: act,
        action: 0,
        spend: [
          { investigatorId: alice, amount: 1 },
          { investigatorId: bob, amount: 1 },
        ],
      }),
    ).toEqual({
      code: 'restrictedFor',
      cannot: 'spend',
      what: 'clues',
      investigatorId: alice,
      cardId: hunter,
    });
  });
  it('lets bob pay both clues of a group cost when nobody names the payers', () => {
    const cultistCard = blankEnemy('cultist', {
      // Free, so the hunter's attack of opportunity doesn't come first.
      actions: [
        {
          free: true,
          effects: [takeHorror(1)],
          cost: { spend: 'groupClues', amount: perInvestigator(1) },
        },
      ],
    });
    const { context, state } = hallWithHunter(engagedWith(alice))
      .withCard(cultist, cultistCard, engagedWith(bob))
      .start();

    const paid = stateAfter(context, state, {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: cultist,
      action: 0,
    });

    expect(tokensOf(paid, alice).clue).toBe(2);
    expect(tokensOf(paid, bob).clue).toBe(0);
  });

  it('neither offers nor accepts alice an action that costs her own clue', () => {
    const cultistCard = blankEnemy('cultist', {
      actions: [{ effects: [takeHorror(1)], cost: { spend: 'clues', amount: 1 } }],
    });
    const table = PlayTable.start(
      hallWithHunter(engagedWith(alice)).withCard(cultist, cultistCard, engagedWith(bob)),
    );

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(
      rejectionFrom(table.ctx, table.state, {
        type: 'UseCardAction',
        investigatorId: alice,
        cardId: cultist,
        action: 0,
      }),
    ).toEqual({ code: 'cardActionCostUnpaid', cardId: cultist, action: 0, investigatorId: alice });
  });
});

describe('a treachery whose investigator cannot play assets or events (Dissonant Voices)', () => {
  const bob = investigatorId('bob');
  /** A treachery that forbids the investigator whose threat area holds it to play assets or events. */
  const voicesCard = blankTreachery('voices', {
    restrictions: [
      { cannot: ['play'], what: 'cards', of: 'threatArea', cards: { types: ['asset', 'event'] } },
    ],
  });
  /** Alice and bob in the hall, the voices in alice's threat area. */
  const voicesOnAlice = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall })
    .withCard(instanceId('voices'), voicesCard, threatAreaOf(alice));

  it('rejects alice playing a card, and leaves bob’s play to the players', () => {
    const { context, state } = voicesOnAlice.start();

    expect(rejectionFrom(context, state, { type: 'PlayCard', investigatorId: alice })).toEqual({
      code: 'restrictedFor',
      cannot: 'play',
      what: 'cards',
      investigatorId: alice,
      cardId: instanceId('voices'),
    });
    expect(
      stateAfter(context, state, { type: 'PlayCard', investigatorId: bob }).investigators,
    ).toEqual(state.investigators);
  });

  it('shows the play forbidden on alice only', () => {
    const table = PlayTable.start(voicesOnAlice);

    expect(table.board.perInvestigator('forbidden')).toEqual({
      alice: { cards: ['play'] },
      bob: undefined,
    });
  });

  it.each([
    { cards: 'assets only', filter: { types: ['asset'] } as const },
    { cards: 'Firearm cards', filter: { traits: [trait('Firearm')] } },
  ])('leaves alice’s play to the players when a card forbids her $cards', ({ filter }) => {
    const narrower = blankTreachery('voices', {
      restrictions: [{ cannot: ['play'], what: 'cards', of: 'threatArea', cards: filter }],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(instanceId('voices'), narrower, threatAreaOf(alice))
      .start();

    expect(
      stateAfter(context, state, { type: 'PlayCard', investigatorId: alice }).investigators,
    ).toEqual(state.investigators);
  });
});

describe('a treachery whose attached location nobody can leave (No Turning Back)', () => {
  const caveIn = instanceId('cave_in');
  const caveInCard = blankTreachery('cave_in', {
    restrictions: [{ cannot: 'leave', of: 'host' }],
  });
  /** Alice in the hall next to the parlor, both revealed, the cave-in attached to the hall. */
  const aliceBlockedInHall = aliceNextToParlor(true).withCard(caveIn, caveInCard, attachedTo(hall));
  const cannotLeaveTheHall = {
    code: 'restricted',
    cannot: 'leave',
    locationId: hall,
    cardId: caveIn,
  };

  it.each([
    { move: 'the move action', command: { asAction: true } as const },
    { move: 'a move by hand that ignores connections', command: { ignoreConnections: true } },
  ])('rejects $move for alice', ({ command }) => {
    const { context, state } = aliceBlockedInHall.start();

    expect(
      rejectionFrom(context, state, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: parlor,
        ...command,
      }),
    ).toEqual(cannotLeaveTheHall);
  });

  it("leaves alice in the hall when a card's effect would move her out", () => {
    const { context, state } = aliceBlockedInHall.start();

    const moved = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: parlor,
      source: { cardId: parlor, window: 'revealed' },
    });

    expect(investigatorOf(moved, alice).locationId).toBe(hall);
  });

  it('rejects swapping alice with a ghoul in the parlor', () => {
    const ghoul = instanceId('ghoul');
    const { context, state } = aliceBlockedInHall
      .withCard(ghoul, blankEnemy('ghoul'), atLocation(parlor))
      .start();

    expect(
      rejectionFrom(context, state, {
        type: 'SwapPlaces',
        investigatorId: alice,
        enemyId: ghoul,
      }),
    ).toEqual(cannotLeaveTheHall);
  });

  it('moves alice to the parlor anyway when a card removes the hall', () => {
    const { context, state } = aliceBlockedInHall.start();

    const moved = stateAfter(context, state, removeLocation({ location: hall, moveTo: parlor }));

    expect(investigatorOf(moved, alice).locationId).toBe(parlor);
  });

  it('lets alice go into the hall while the cave-in is attached to it, only not out again', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(parlor, blankLocation('parlor'), { revealed: true })
      .withConnection(hall, parlor)
      .withInvestigator(alice, { locationId: parlor })
      .withCard(caveIn, caveInCard, attachedTo(hall))
      .start();

    const moved = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: hall,
    });

    expect(investigatorOf(moved, alice).locationId).toBe(hall);
  });
});

describe('a treachery whose investigator cannot move (Lost in the Wilds)', () => {
  const bob = investigatorId('bob');
  /** A treachery that forbids the investigator whose threat area holds it to move or explore. */
  const lostCard = blankTreachery('lost', {
    restrictions: [{ cannot: ['move', 'explore'], what: 'self', of: 'threatArea' }],
  });
  /** Alice and bob in the revealed hall next to the revealed parlor, the treachery on alice. */
  const lostOnAlice = aliceNextToParlor(true)
    .withInvestigator(bob, { locationId: hall })
    .withCard(instanceId('lost'), lostCard, threatAreaOf(alice));

  it.each([
    { move: 'the move action', command: { asAction: true } as const },
    { move: 'a move by hand that ignores connections', command: { ignoreConnections: true } },
  ])('rejects $move for alice', ({ command }) => {
    const { context, state } = lostOnAlice.start();

    expect(
      rejectionFrom(context, state, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: parlor,
        ...command,
      }),
    ).toEqual({
      code: 'restrictedFor',
      cannot: 'move',
      what: 'self',
      investigatorId: alice,
      cardId: instanceId('lost'),
    });
  });

  it("leaves alice in the hall when a card's effect would move her", () => {
    const { context, state } = lostOnAlice.start();

    const moved = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: parlor,
      source: { cardId: parlor, window: 'revealed' },
    });

    expect(investigatorOf(moved, alice).locationId).toBe(hall);
  });

  it('moves alice to the parlor anyway when a card removes the hall', () => {
    const { context, state } = lostOnAlice.start();

    const moved = stateAfter(context, state, removeLocation({ location: hall, moveTo: parlor }));

    expect(investigatorOf(moved, alice).locationId).toBe(parlor);
  });

  it('places alice, who has no location yet, on the map', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice)
      .withCard(instanceId('lost'), lostCard, threatAreaOf(alice))
      .start();

    const placed = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: hall,
    });

    expect(investigatorOf(placed, alice).locationId).toBe(hall);
  });

  it('swaps alice with a ghoul in the parlor, as a swap is no move for card effects', () => {
    const ghoul = instanceId('ghoul');
    const { context, state } = lostOnAlice
      .withCard(ghoul, blankEnemy('ghoul'), atLocation(parlor))
      .start();

    const swapped = stateAfter(context, state, {
      type: 'SwapPlaces',
      investigatorId: alice,
      enemyId: ghoul,
    });

    expect(investigatorOf(swapped, alice).locationId).toBe(parlor);
  });

  it('rejects alice exploring by a card effect', () => {
    const { context, state } = lostOnAlice.withScenarioDecks([explorationDeck]).start();

    expect(rejectionFrom(context, state, explore(alice, explorationDeck))).toEqual({
      code: 'restrictedFor',
      cannot: 'explore',
      what: 'self',
      investigatorId: alice,
      cardId: instanceId('lost'),
    });
  });

  it('lets bob move to the parlor', () => {
    const { context, state } = lostOnAlice.start();

    const moved = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: bob,
      to: parlor,
    });

    expect(investigatorOf(moved, bob).locationId).toBe(parlor);
  });

  it('shows the move and the explore forbidden on alice only', () => {
    const table = PlayTable.start(lostOnAlice);

    expect(table.board.perInvestigator('forbidden')).toEqual({
      alice: { self: ['move', 'explore'] },
      bob: undefined,
    });
  });
});

describe('a treachery whose investigator cannot disengage (Entombed)', () => {
  const bob = investigatorId('bob');
  const ghoul = instanceId('ghoul');
  const rat = instanceId('rat');
  /** A treachery that forbids the investigator whose threat area holds it to disengage. */
  const entombedCard = blankTreachery('entombed', {
    restrictions: [{ cannot: ['disengage'], what: 'self', of: 'threatArea' }],
  });
  /** Alice entombed in the hall with a ghoul engaged with her; bob there with a rat on him. */
  const entombedAlice = aliceNextToParlor(true)
    .withInvestigator(bob, { locationId: hall })
    .withCard(instanceId('entombed'), entombedCard, threatAreaOf(alice))
    .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alice))
    .withCard(rat, blankEnemy('rat'), engagedWith(bob));

  it('exhausts and evades the ghoul alice evades but keeps it engaged with her', () => {
    const table = PlayTable.start(entombedAlice);

    table.evade(alice, ghoul);

    expect(table.state.cards[ghoul]).toMatchObject({ exhausted: true, zone: engagedWith(alice) });
    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'EnemyEvaded', enemyId: ghoul, successful: true }),
    );
  });

  it.each([
    {
      breaks: 'a card effect that disengages it',
      act: (table: PlayTable) => table.play(disengageEnemy(ghoul)),
      exhausted: false,
    },
    {
      breaks: 'a forced move to the parlor',
      act: (table: PlayTable) => table.moveEnemy(ghoul, parlor, { forced: true }),
      exhausted: false,
    },
    {
      breaks: 'a card that makes it engage bob',
      act: (table: PlayTable) =>
        table.play({
          type: 'EngageEnemy',
          investigatorId: bob,
          enemyId: ghoul,
          source: { cardId: instanceId('lure'), window: 'revealed' },
        }),
      exhausted: false,
    },
    {
      breaks: 'an elusive retreat, which only exhausts it',
      act: (table: PlayTable) => table.play({ type: 'RetreatEnemy', enemyId: ghoul }),
      exhausted: true,
    },
  ])('keeps the ghoul engaged with alice through $breaks', ({ act, exhausted }) => {
    const table = PlayTable.start(entombedAlice);

    act(table);

    expect(table.state.cards[ghoul]).toMatchObject({ exhausted, zone: engagedWith(alice) });
  });

  it('refuses bob engaging the ghoul away from alice', () => {
    const table = PlayTable.start(entombedAlice);

    expect(rejectionOf(() => table.engage(bob, ghoul))).toEqual({
      code: 'restrictedFor',
      cannot: 'disengage',
      what: 'self',
      investigatorId: alice,
    });
  });

  it('frees the ghoul when alice is defeated, so it engages bob in the hall', () => {
    const table = PlayTable.start(entombedAlice);

    table.play({ type: 'DefeatInvestigator', investigatorId: alice });

    expect(table.state.cards[ghoul]?.zone).toEqual(engagedWith(bob));
  });

  it('lets bob evade and disengage from the rat', () => {
    const table = PlayTable.start(entombedAlice);

    table.evade(bob, rat);

    expect(table.state.cards[rat]).toMatchObject({ exhausted: true, zone: atLocation(hall) });
  });
});

describe('a location whose investigators cannot take draw actions (the Guest Hall)', () => {
  const bob = investigatorId('bob');
  const guestHall = instanceId('guest_hall');
  /** A location that forbids each investigator in it to take draw actions. */
  const guestHallCard = blankLocation('guest_hall', {
    restrictions: [{ cannot: ['draw'], what: 'actions', of: 'investigatorsHere' }],
  });
  /** Alice in the guest hall, bob in the hall next door. */
  const aliceInGuestHall = newGame()
    .withLocation(guestHall, guestHallCard, { revealed: true })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(guestHall, hall)
    .withInvestigator(alice, { locationId: guestHall })
    .withInvestigator(bob, { locationId: hall });

  it('rejects alice’s draw action and lets bob spend an action on his', () => {
    const { context, state } = aliceInGuestHall.start();

    expect(
      rejectionFrom(context, state, {
        type: 'DrawCards',
        investigatorId: alice,
        amount: 1,
        asAction: true,
      }),
    ).toEqual({
      code: 'restrictedFor',
      cannot: 'draw',
      what: 'actions',
      investigatorId: alice,
      cardId: guestHall,
    });
    expect(
      investigatorOf(
        stateAfter(context, state, {
          type: 'DrawCards',
          investigatorId: bob,
          amount: 1,
          asAction: true,
        }),
        bob,
      ).actionsRemaining,
    ).toBe(2);
  });

  it('rejects alice’s free draw action too, as it is still a draw action', () => {
    const { context, state } = aliceInGuestHall.start();

    expect(
      rejectionFrom(context, state, {
        type: 'DrawCards',
        investigatorId: alice,
        amount: 1,
        asAction: 'free',
      }),
    ).toEqual({
      code: 'restrictedFor',
      cannot: 'draw',
      what: 'actions',
      investigatorId: alice,
      cardId: guestHall,
    });
  });

  it('leaves a card effect’s draw for alice to the players', () => {
    const { context, state } = aliceInGuestHall.start();

    expect(
      stateAfter(context, state, { type: 'DrawCards', investigatorId: alice, amount: 1 })
        .investigators,
    ).toEqual(state.investigators);
  });

  it('shows the draw action forbidden on alice only', () => {
    const table = PlayTable.start(aliceInGuestHall);

    expect(table.board.perInvestigator('forbidden')).toEqual({
      alice: { actions: ['draw'] },
      bob: undefined,
    });
  });
});

describe('a location whose investigators cannot take resource actions (the new Village Commons)', () => {
  const bob = investigatorId('bob');
  const commons = instanceId('village_commons');
  /** A location that forbids each investigator in it to take draw or resource actions. */
  const commonsCard = blankLocation('village_commons', {
    restrictions: [{ cannot: ['draw', 'resource'], what: 'actions', of: 'investigatorsHere' }],
  });
  /** Alice in the village commons, bob in the hall next door. */
  const aliceInTheCommons = newGame()
    .withLocation(commons, commonsCard, { revealed: true })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(commons, hall)
    .withInvestigator(alice, { locationId: commons })
    .withInvestigator(bob, { locationId: hall });

  it.each<{ asAction: true | 'free' }>([{ asAction: true }, { asAction: 'free' }])(
    'rejects alice’s resource action (asAction $asAction)',
    ({ asAction }) => {
      const { context, state } = aliceInTheCommons.start();

      expect(
        rejectionFrom(context, state, {
          type: 'GainResources',
          investigatorId: alice,
          amount: 1,
          asAction,
        }),
      ).toEqual({
        code: 'restrictedFor',
        cannot: 'resource',
        what: 'actions',
        investigatorId: alice,
        cardId: commons,
      });
    },
  );

  it('gives bob, next door, his resource for an action: 6 with the 5 he starts with', () => {
    const { context, state } = aliceInTheCommons.start();

    const after = stateAfter(context, state, {
      type: 'GainResources',
      investigatorId: bob,
      amount: 1,
      asAction: true,
    });

    expect(investigatorOf(after, bob)).toMatchObject({
      actionsRemaining: 2,
      tokens: { resource: 6 },
    });
  });

  it('gives alice the 2 resources of a card effect: 7 with the 5 she starts with', () => {
    const { context, state } = aliceInTheCommons.start();

    const after = stateAfter(context, state, {
      type: 'GainResources',
      investigatorId: alice,
      amount: 2,
    });

    expect(investigatorOf(after, alice).tokens.resource).toBe(7);
  });

  it('shows the draw and resource actions forbidden on alice only', () => {
    const table = PlayTable.start(aliceInTheCommons);

    expect(table.board.perInvestigator('forbidden')).toEqual({
      alice: { actions: ['draw', 'resource'] },
      bob: undefined,
    });
  });
});

describe('a location whose investigators cannot gain resources (Xochimilco)', () => {
  const bob = investigatorId('bob');
  const market = instanceId('market');
  /** A location that forbids each investigator in it to gain resources. */
  const marketCard = blankLocation('market', {
    restrictions: [{ cannot: ['gain'], what: 'resources', of: 'investigatorsHere' }],
  });
  /** Alice in the market and bob in the hall next door, each with 2 resources, on alice’s turn. */
  const aliceInMarket = newGame()
    .withLocation(market, marketCard, { revealed: true })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(market, hall)
    .withInvestigator(alice, { locationId: market, tokens: { resource: 2 } })
    .withInvestigator(bob, { locationId: hall, tokens: { resource: 2 } })
    .withTurnOf(alice);

  it('refuses alice’s resource action, naming the market, and leaves her 3 actions', () => {
    const table = PlayTable.start(aliceInMarket);

    expect(rejectionOf(() => table.takeResource(alice))).toEqual({
      code: 'restrictedFor',
      cannot: 'gain',
      what: 'resources',
      investigatorId: alice,
      cardId: market,
    });
    expect(table.board.investigator(alice)).toMatchObject({ actions: 3, resources: 2 });
  });

  it('gives bob next door his resource', () => {
    const table = PlayTable.start(aliceInMarket);
    table.endTurn(alice);
    table.startTurn(bob);

    table.takeResource(bob);

    expect(table.board.investigator(bob).resources).toBe(3);
  });

  it('gives alice a resource again once she has moved to the hall', () => {
    const table = PlayTable.start(aliceInMarket);
    table.moveTo(alice, hall);

    table.takeResource(alice);

    expect(table.board.investigator(alice).resources).toBe(3);
  });

  it('gives bob a resource in the upkeep phase and alice none', () => {
    const table = PlayTable.start(aliceInMarket);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();

    expect(table.board.perInvestigator('resources')).toEqual({ alice: 2, bob: 3 });
  });

  it('still has alice draw her upkeep card, like bob', () => {
    const table = PlayTable.start(aliceInMarket);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();

    expect(deferredCommands(table.events)).toEqual([
      { type: 'DrawCards', investigatorId: alice, amount: 1 },
      { type: 'DrawCards', investigatorId: bob, amount: 1 },
    ]);
  });

  it('gives alice nothing and bob 2 for a card’s “each investigator gains 2 resources”', () => {
    const table = PlayTable.start(aliceInMarket);

    table.play(gainResources(2, alice));
    table.play(gainResources(2, bob));

    expect(table.board.perInvestigator('resources')).toEqual({ alice: 2, bob: 4 });
  });

  it('still lets alice spend and lose the resources she has', () => {
    const table = PlayTable.start(aliceInMarket);

    table.play({ type: 'SpendResources', investigatorId: alice, amount: 1 });
    // "Lose 1 resource".
    table.play({
      type: 'MoveTokens',
      token: 'resource',
      amount: 1,
      from: { investigator: alice },
      to: 'pool',
    });

    expect(table.board.investigator(alice).resources).toBe(0);
  });

  it('shows gaining resources forbidden on alice only', () => {
    const table = PlayTable.start(aliceInMarket);

    expect(table.board.perInvestigator('forbidden')).toEqual({
      alice: { resources: ['gain'] },
      bob: undefined,
    });
  });
});

describe('a location whose investigators cannot draw cards or gain resources during the upkeep phase (the VIP Area)', () => {
  const bob = investigatorId('bob');
  const lounge = instanceId('lounge');
  const duringUpkeep = { kind: 'phase', phase: 'upkeep' } as const;
  /** A location that forbids each investigator in it to draw cards or gain resources in the upkeep. */
  const loungeCard = blankLocation('lounge', {
    restrictions: [
      { cannot: ['draw'], what: 'cards', of: 'investigatorsHere', while: duringUpkeep },
      { cannot: ['gain'], what: 'resources', of: 'investigatorsHere', while: duringUpkeep },
    ],
  });
  /** Alice in the lounge and bob in the hall next door, each with 2 resources, on alice’s turn. */
  const aliceInLounge = newGame()
    .withLocation(lounge, loungeCard, { revealed: true })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(lounge, hall)
    .withInvestigator(alice, { locationId: lounge, tokens: { resource: 2 } })
    .withInvestigator(bob, { locationId: hall, tokens: { resource: 2 } })
    .withTurnOf(alice);
  /** Both turns ended, then on through the enemy phase into the upkeep. */
  const throughTheUpkeep = (table: PlayTable) => {
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();
  };

  it('lets alice take her resource action in the investigation phase', () => {
    const table = PlayTable.start(aliceInLounge);

    table.takeResource(alice);

    expect(table.board.investigator(alice).resources).toBe(3);
  });

  it('gives bob his upkeep resource and alice none', () => {
    const table = PlayTable.start(aliceInLounge);

    throughTheUpkeep(table);

    expect(table.board.perInvestigator('resources')).toEqual({ alice: 2, bob: 3 });
  });

  it('has only bob draw his upkeep card', () => {
    const table = PlayTable.start(aliceInLounge);

    throughTheUpkeep(table);

    expect(deferredCommands(table.events)).toEqual([
      { type: 'DrawCards', investigatorId: bob, amount: 1 },
    ]);
  });
});

describe('an enemy that cannot be evaded (Yog-Sothoth)', () => {
  const horror = instanceId('horror');
  /** An enemy engaged with alice that "cannot be evaded". */
  const aliceEngagedWithTheHorror = () =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(
          horror,
          blankEnemy('horror', { restrictions: [{ cannot: 'beEvaded', of: 'self' }] }),
          engagedWith(alice),
        )
        .withTurnOf(alice),
    );

  it('refuses alice’s evade action', () => {
    const table = aliceEngagedWithTheHorror();

    expect(rejectionOf(() => table.evade(alice, horror))).toEqual({
      code: 'enemyCannotBeEvaded',
      cardId: horror,
    });
  });

  it('stays ready and engaged with alice when a card evades it automatically', () => {
    const table = aliceEngagedWithTheHorror();

    table.play({ type: 'EvadeEnemy', enemyId: horror, investigatorId: alice });

    const { exhausted, engagedWith } = table.board.enemy(horror);
    expect({ exhausted, engagedWith }).toEqual({ exhausted: undefined, engagedWith: alice });
  });
});

describe('an enemy that forbids Parley with Cultists at and next to its location while ready (Narôgath)', () => {
  const street = instanceId('street');
  const farStreet = instanceId('far_street');
  const brute = instanceId('brute');
  const cultist = instanceId('cultist');
  const ghoul = instanceId('ghoul');
  /**
   * "While ready, each investigator at its location or a connecting location cannot Parley with
   * Cultist enemies."
   */
  const bruteCard = blankEnemy('brute', {
    restrictions: [
      {
        cannot: ['parley'],
        what: 'actions',
        with: { typeCode: 'enemy', trait: trait('Cultist') },
        of: 'investigatorsHereOrConnecting',
        whileReady: true,
      },
    ],
  });
  /** A Cultist enemy with a Parley, a free Parley, a plain action and a Resign. */
  const cultistCard = blankEnemy('cultist', {
    traits: [trait('Cultist')],
    actions: [
      parleyAction({ effects: [takeHorror(1)] }),
      parleyAction({ free: true, effects: [takeHorror(1)] }),
      { effects: [takeHorror(1)] },
      resignAction(),
    ],
  });
  /** A Ghoul enemy, no Cultist, with a Parley. */
  const ghoulCard = blankEnemy('ghoul', {
    traits: [trait('Ghoul')],
    actions: [parleyAction({ effects: [takeHorror(1)] })],
  });
  /**
   * hall – street – far street in a row, the brute in the hall (or engaged with alice), alice, the
   * cultist and the ghoul at `at`.
   */
  const aliceAt = (at: typeof hall, bruteIn: Zone = atLocation(hall)) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(street, blankLocation('street'), { revealed: true })
      .withLocation(farStreet, blankLocation('far_street'), { revealed: true })
      .withConnection(hall, street)
      .withConnection(street, farStreet)
      .withCard(brute, bruteCard, bruteIn)
      .withCard(cultist, cultistCard, atLocation(at))
      .withCard(ghoul, ghoulCard, atLocation(at))
      .withInvestigator(alice, { locationId: at })
      .withTurnOf(alice);
  /** The cards and designators of the card actions offered to alice. */
  const offered = (table: PlayTable) =>
    table.board
      .cardActions(alice)
      .map(({ card, designator }) => `${card} ${designator ?? 'plain'}`);

  it.each([
    {
      where: "at the brute's location",
      at: hall,
      bruteIn: atLocation(hall),
      cultistParleys: false,
    },
    {
      where: 'engaged with the brute',
      at: hall,
      bruteIn: engagedWith(alice),
      cultistParleys: false,
    },
    {
      where: 'at a connecting location',
      at: street,
      bruteIn: atLocation(hall),
      cultistParleys: false,
    },
    { where: 'two locations away', at: farStreet, bruteIn: atLocation(hall), cultistParleys: true },
  ])(
    'lets alice parley with the cultist $where: $cultistParleys',
    ({ at, bruteIn, cultistParleys }) => {
      const table = PlayTable.start(aliceAt(at, bruteIn));

      expect(offered(table)).toEqual([
        ...(cultistParleys ? ['cultist parley', 'cultist parley'] : []),
        'cultist plain',
        'cultist resign',
        'ghoul parley',
      ]);
    },
  );

  it.each([
    { kind: 'Parley', action: 0 },
    { kind: 'free Parley', action: 1 },
  ])('rejects alice’s $kind with the cultist next to the brute', ({ action }) => {
    const table = PlayTable.start(aliceAt(street));

    expect(rejectionOf(() => table.useCardAction(alice, cultist, action))).toEqual({
      code: 'restrictedFor',
      cannot: 'parley',
      what: 'actions',
      investigatorId: alice,
      cardId: brute,
    });
  });

  it('lets alice parley with the cultist once the brute is exhausted', () => {
    const table = PlayTable.start(aliceAt(hall, engagedWith(alice)));

    table.evade(alice, brute);

    expect(offered(table)).toEqual([
      'cultist parley',
      'cultist parley',
      'cultist plain',
      'cultist resign',
      'ghoul parley',
    ]);
  });
});

describe('a treachery that keeps its investigator from damaging enemies with doom and discovering clues where they are (Words of Power)', () => {
  const bob = investigatorId('bob');
  const doomedCultist = instanceId('doomed_cultist');
  const plainGhoul = instanceId('plain_ghoul');
  /** "If there are 1 or more enemies at your location with doom on them, you cannot damage those enemies or discover clues at your location." */
  const hexCard = blankTreachery('hex', {
    restrictions: [
      { cannot: ['damage'], what: 'enemies', of: 'threatArea', whileEnemyHereWith: 'doom' },
      { cannot: ['discover'], what: 'clues', of: 'threatArea', whileEnemyHereWith: 'doom' },
    ],
  });
  /**
   * Alice and bob in the hall (2 clues) next to the parlor (2 clues), the hex on alice, engaged
   * with a cultist with `cultistDoom` doom and a ghoul with none. Alice's turn.
   */
  const hexedAlice = (cultistDoom: number) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 2 })
      .withLocation(parlor, blankLocation('parlor'), { revealed: true, clues: 2 })
      .withConnection(hall, parlor)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(instanceId('hex'), hexCard, threatAreaOf(alice))
      .withCard(doomedCultist, blankEnemy('cultist', { health: fixed(3) }), engagedWith(alice), {
        tokens: { doom: cultistDoom },
      })
      .withCard(plainGhoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alice))
      .withTurnOf(alice);

  it('lets alice pass her fight against the cultist with 1 doom but deals it no damage', () => {
    const table = PlayTable.start(hexedAlice(1));

    table.fight(alice, doomedCultist);

    expect(table.state.cards[doomedCultist]?.tokens.damage).toBeUndefined();
  });

  it.each([
    { attacker: 'alice', target: 'the ghoul without doom', enemy: plainGhoul, cultistDoom: 1 },
    {
      attacker: 'alice',
      target: 'the cultist once it has no doom',
      enemy: doomedCultist,
      cultistDoom: 0,
    },
    { attacker: 'bob', target: 'the cultist with 1 doom', enemy: doomedCultist, cultistDoom: 1 },
  ])('lets $attacker deal 1 damage to $target', ({ attacker, enemy, cultistDoom }) => {
    const table = PlayTable.start(hexedAlice(cultistDoom).withTurnOf(investigatorId(attacker)));

    table.fight(investigatorId(attacker), enemy);

    expect(table.state.cards[enemy]?.tokens.damage).toBe(1);
  });

  it.each([
    { cultistDoom: 1, forbidden: { clues: ['discover'], enemies: ['damage'] } },
    { cultistDoom: 0, forbidden: undefined },
  ])(
    'shows alice $forbidden forbidden with $cultistDoom doom on the cultist',
    ({ cultistDoom, forbidden }) => {
      const table = PlayTable.start(hexedAlice(cultistDoom));

      expect(table.board.investigator(alice).forbidden).toEqual(forbidden);
    },
  );

  it('refuses alice a clue in the hall while the cultist there has doom', () => {
    const { context, state } = hexedAlice(1).start();

    expect(
      rejectionFrom(context, state, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: hall,
        amount: 1,
      }),
    ).toEqual({
      code: 'restrictedFor',
      cannot: 'discover',
      what: 'clues',
      investigatorId: alice,
      cardId: instanceId('hex'),
    });
  });

  it('leaves alice’s passed investigation in the hall without a clue while the cultist there has doom', () => {
    const { context, state } = hexedAlice(1).start();

    const investigated = stateAfter(context, state, {
      type: 'DiscoverClues',
      investigatorId: alice,
      locationId: hall,
      amount: 1,
      investigation: true,
    });

    expect(tokensOf(investigated, alice).clue).toBe(0);
    expect(investigated.cards[hall]?.tokens.clue).toBe(2);
  });

  it.each([
    {
      who: 'alice',
      where: 'the hall once the cultist has no doom',
      investigator: alice,
      location: hall,
      cultistDoom: 0,
    },
    { who: 'bob', where: 'the hall', investigator: bob, location: hall, cultistDoom: 1 },
    {
      who: 'alice',
      where: 'the parlor by an investigation',
      investigator: alice,
      location: parlor,
      cultistDoom: 1,
    },
  ])('lets $who discover a clue in $where', ({ investigator, location, cultistDoom }) => {
    const { context, state } = hexedAlice(cultistDoom).start();

    const discovered = stateAfter(context, state, {
      type: 'DiscoverClues',
      investigatorId: investigator,
      locationId: location,
      amount: 1,
      investigation: true,
    });

    expect(tokensOf(discovered, investigator).clue).toBe(1);
  });
});

describe('a treachery that keeps its investigator from investigating their location and triggering action abilities while a watcher is there (Yithian Presence)', () => {
  const bob = investigatorId('bob');
  const watcher = instanceId('watcher');
  /** "If there is a [[Watcher]] enemy at your location, you cannot investigate that location or trigger [action] abilities on encounter cards (including this card). [action]: Discard it." */
  const gazeCard = blankTreachery('gaze', {
    restrictions: [
      {
        cannot: ['investigate'],
        what: 'self',
        of: 'threatArea',
        whileEnemyHere: { trait: trait('Watcher') },
      },
      {
        cannot: ['trigger'],
        what: 'actions',
        of: 'threatArea',
        whileEnemyHere: { trait: trait('Watcher') },
      },
    ],
    actions: [{ effects: [discardSelf()] }],
  });
  /** A location with an [action] ability and a [free] one. */
  const leverHall = blankLocation('lever_hall', {
    actions: [{ effects: [takeHorror(1)] }, { free: true, effects: [takeHorror(1)] }],
  });
  /**
   * Alice and bob in the lever hall (2 clues) next to the revealed parlor (2 clues), the gaze in
   * alice's threat area, an enemy with `enemyTraits` engaged with her. Alice's turn.
   */
  const watchedAlice = (enemyTraits: readonly string[]) =>
    newGame()
      .withLocation(hall, leverHall, { revealed: true, clues: 2 })
      .withLocation(parlor, blankLocation('parlor'), { revealed: true, clues: 2 })
      .withConnection(hall, parlor)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(instanceId('gaze'), gazeCard, threatAreaOf(alice))
      .withCard(
        watcher,
        blankEnemy('watcher', { traits: enemyTraits.map(trait) }),
        engagedWith(alice),
      )
      .withTurnOf(alice);
  /** The card actions offered to alice: their card and whether they are free. */
  const offered = (table: PlayTable) =>
    table.board.cardActions(alice).map(({ card, free }) => ({ card, free: free === true }));

  it('refuses alice an investigation of the hall she stands in while the Watcher is there', () => {
    const table = PlayTable.start(watchedAlice(['Watcher']));

    expect(rejectionOf(() => table.investigate(alice))).toEqual({
      code: 'restrictedFor',
      cannot: 'investigate',
      what: 'self',
      investigatorId: alice,
      cardId: instanceId('gaze'),
    });
  });

  it.each([
    {
      who: 'alice',
      where: 'the hall with a Ghoul in place of the Watcher',
      traits: ['Ghoul'],
      at: hall,
    },
    {
      who: 'bob',
      where: 'the hall, the Watcher engaged with alice',
      traits: ['Watcher'],
      at: hall,
    },
    { who: 'alice', where: 'the parlor from the hall, by a card', traits: ['Watcher'], at: parlor },
  ])('asks $who the test of an investigation of $where', ({ who, traits, at }) => {
    const investigator = investigatorId(who);
    const table = PlayTable.start(watchedAlice(traits).withTurnOf(investigator));

    table.play({ type: 'Investigate', investigatorId: investigator, locationId: at });

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'intellect' });
  });

  it.each([
    { enemy: 'Watcher', forbidden: { actions: ['trigger'], self: ['investigate'] } },
    { enemy: 'Ghoul', forbidden: undefined },
  ])('shows alice $forbidden forbidden with a $enemy at her location', ({ enemy, forbidden }) => {
    const table = PlayTable.start(watchedAlice([enemy]));

    expect(table.board.investigator(alice).forbidden).toEqual(forbidden);
  });

  const hallsAction = { card: 'lever_hall', free: false };
  const hallsFreeAction = { card: 'lever_hall', free: true };
  const gazesAction = { card: 'gaze', free: false };

  it.each([
    { enemy: 'Watcher', only: 'only the hall’s free action', actions: [hallsFreeAction] },
    {
      enemy: 'Ghoul',
      only: 'the hall’s two actions and the gaze’s',
      actions: [hallsAction, hallsFreeAction, gazesAction],
    },
  ])('offers alice $only with a $enemy at her location', ({ enemy, actions }) => {
    const table = PlayTable.start(watchedAlice([enemy]));

    expect(offered(table)).toEqual(actions);
  });

  it.each([
    { of: 'the hall', cardId: hall },
    { of: 'the gaze itself', cardId: instanceId('gaze') },
  ])('refuses alice the action of $of while the Watcher is there', ({ cardId }) => {
    const table = PlayTable.start(watchedAlice(['Watcher']));

    expect(rejectionOf(() => table.useCardAction(alice, cardId))).toEqual({
      code: 'restrictedFor',
      cannot: 'trigger',
      what: 'actions',
      investigatorId: alice,
      cardId: instanceId('gaze'),
    });
  });

  it('lets bob take the hall’s action while the Watcher is engaged with alice', () => {
    const table = PlayTable.start(watchedAlice(['Watcher']).withTurnOf(bob));

    table.useCardAction(bob, hall);

    expect(table.state.pending).toMatchObject([{ decider: { investigatorId: bob } }]);
  });
});

describe('an enemy that keeps the abilities of the locations at and next to it from being triggered while ready (Hand of the Brotherhood)', () => {
  const street = instanceId('street');
  const farStreet = instanceId('far_street');
  const acolyte = instanceId('acolyte');
  const rat = instanceId('rat');
  /** "While ready, [action] and [reaction] abilities on its location and connecting locations cannot be triggered." */
  const acolyteCard = blankEnemy('acolyte', {
    restrictions: [
      {
        cannot: ['trigger'],
        what: 'actions',
        of: 'investigatorsHereOrConnecting',
        with: { typeCode: 'location' },
        whileReady: true,
      },
      {
        cannot: ['trigger'],
        what: 'reactions',
        of: 'investigatorsHereOrConnecting',
        with: { typeCode: 'location' },
        whileReady: true,
      },
    ],
  });
  /** A location with an [action], a [free] ability and "[reaction] At the end of your turn: Take 1 horror." */
  const busyCard = (name: string) =>
    blankLocation(name, {
      actions: [{ effects: [takeHorror(1)] }, { free: true, effects: [takeHorror(1)] }],
      abilities: [reaction(atEndOfTurn(takeHorror(1)))],
    });
  /** An enemy, no location, with "[action]: Take 1 horror". */
  const ratCard = blankEnemy('rat', { actions: [{ effects: [takeHorror(1)] }] });
  /** hall – street – far street in a row, the acolyte in the hall, alice and the rat at `at`, on alice's turn. */
  const aliceAt = (at: typeof hall, acolyteIn: Zone) =>
    newGame()
      .withLocation(hall, busyCard('hall'), { revealed: true })
      .withLocation(street, busyCard('street'), { revealed: true })
      .withLocation(farStreet, busyCard('far_street'), { revealed: true })
      .withConnection(hall, street)
      .withConnection(street, farStreet)
      .withCard(acolyte, acolyteCard, acolyteIn)
      .withCard(rat, ratCard, atLocation(at))
      .withInvestigator(alice, { locationId: at })
      .withTurnOf(alice);
  /** The card actions offered to alice, by card and whether they are free. */
  const offered = (table: PlayTable) =>
    table.board.cardActions(alice).map(({ card, free }) => `${card} ${free ? 'free' : 'action'}`);
  /** The questions open once alice ended her turn. */
  const askedAtTheEndOfHerTurn = (table: PlayTable) => {
    table.endTurn(alice);
    return table.state.pending.map(({ id }) => id);
  };

  it.each([
    { where: 'in the hall with it', at: hall, card: 'hall', acolyteIn: atLocation(hall) },
    { where: 'engaged with it', at: farStreet, card: 'far_street', acolyteIn: engagedWith(alice) },
    { where: 'in the connecting street', at: street, card: 'street', acolyteIn: atLocation(hall) },
  ])(
    'leaves alice $where only the location’s free ability and the rat’s action, and asks no reaction',
    ({ at, card, acolyteIn }) => {
      const table = PlayTable.start(aliceAt(at, acolyteIn));

      expect(offered(table)).toEqual([`${card} free`, 'rat action']);
      expect(askedAtTheEndOfHerTurn(table)).toEqual([]);
    },
  );

  it.each([
    { where: 'two locations away from it', at: farStreet, card: 'far_street', exhausted: false },
    { where: 'in the hall with it exhausted', at: hall, card: 'hall', exhausted: true },
  ])(
    'leaves alice $where every ability, and asks her about the reaction',
    ({ at, card, exhausted }) => {
      const table = PlayTable.start(aliceAt(at, atLocation(hall)));
      if (exhausted) table.play({ type: 'ExhaustCard', cardId: acolyte });

      expect(offered(table)).toEqual([`${card} action`, `${card} free`, 'rat action']);
      expect(askedAtTheEndOfHerTurn(table)).toEqual([`reaction:${card}:0`]);
    },
  );

  it('lets alice defeat it with the basic fight action', () => {
    const table = PlayTable.start(aliceAt(hall, atLocation(hall)));

    table.fight(alice, acolyte);

    expect(table.state.cards[acolyte]?.zone).toEqual(encounterDiscard);
  });

  it('still has alice take the 1 horror of a location’s forced ability next to it', () => {
    /** "Forced – At the end of your turn: Take 1 horror." */
    const eerieCard = blankLocation('eerie', { abilities: [atEndOfTurn(direct(takeHorror(1)))] });
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, eerieCard, { revealed: true })
        .withCard(acolyte, acolyteCard, atLocation(hall))
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );

    table.endTurn(alice);

    expect(tokensOf(table.state, alice).horror).toBe(1);
  });

  it('refuses alice the action of the street next to the acolyte', () => {
    const table = PlayTable.start(aliceAt(street, atLocation(hall)));

    expect(rejectionOf(() => table.useCardAction(alice, street))).toEqual({
      code: 'restrictedFor',
      cannot: 'trigger',
      what: 'actions',
      investigatorId: alice,
      cardId: acolyte,
    });
  });
});
