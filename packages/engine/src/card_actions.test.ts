import { describe, expect, it } from 'vitest';
import {
  amountForEach,
  eachEnemy,
  thereAre,
  chaosTokensInBagOrSealed,
  discoverClues,
  tokensOn,
  trait,
  type ChaosToken,
  direct,
  discard,
  eachInPlay,
  eachInvestigator,
  yourLocation,
  you,
  atLocation,
  attachedTo,
  blankAct,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  engagedWith,
  execute,
  heal,
  instanceId,
  investigatorId,
  move,
  newGame,
  parleyAction,
  payWith,
  perInvestigator,
  PlayTable,
  byName,
  resignAction,
  exploreAction,
  explorationDeck,
  scenarioDeck,
  setAside,
  self,
  takeDamage,
  takeHorror,
  threatAreaOf,
  playAreaOf,
  blankAsset,
  cardCode,
  onlyCopy,
  timesValueOf,
  enemyValueOf,
  dealDamageTo,
  optionId,
  decisionId,
  drawCards,
  gainClues,
  loseClues,
  type AbilityEffect,
  fixed,
  skillTestDecision,
  victoryDisplay,
  youMustEither,
  investigateInstead,
  gainResources,
  type ActionCost,
  type UsageLimit,
  type Command,
  type CardAction,
  type InstanceId,
  type InvestigatorId,
  type ActAdvance,
  type UseCardAction,
  atEndOfRound,
  placeDoomOnSelf,
  evadeAutomatically,
  type CardStats,
  type Zone,
} from './index';
import {
  answer,
  cluesAndDoomOn,
  deferredCommands,
  investigatorOf,
  pendingIds,
  rejectionFrom,
  rejectionOf,
  stateAfter,
  tokensOf,
} from '../test/utils';
import { heldTokens } from './tokens';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const ghoul = instanceId('ghoul');

/** A plain card action: the investigator who takes it takes 1 horror. */
const scareAction: CardAction = { effects: [direct(takeHorror(1))] };
/**
 * A Parley that scares the investigator who takes it: a Parley provokes no attack of
 * opportunity, so an enemy engaged with them can offer it without attacking first.
 */
const scaryParley = parleyAction({ effects: [direct(takeHorror(1))] });

/** An ally with 1 health: "[action] Exhaust this card: Take 1 horror", for its controller. */
const exhaustingAlly = blankAsset('ally', {
  health: fixed(1),
  actions: [{ ...scareAction, whileControlled: true, cost: { spend: 'exhaust' } }],
});

/** Hall and cellar, connected, with alice in the hall and bob in the cellar. */
const aliceInHallBobInCellar = newGame()
  .withLocation(hall, blankLocation('hall'))
  .withLocation(cellar, blankLocation('cellar'))
  .withConnection(hall, cellar)
  .withInvestigator(alice, { locationId: hall })
  .withInvestigator(bob, { locationId: cellar });

/** `investigator` takes action number `action` of the card `cardId`. */
function useCardAction(
  investigator: InvestigatorId,
  cardId: InstanceId,
  action = 0,
): UseCardAction {
  return { type: 'UseCardAction', investigatorId: investigator, cardId, action };
}

describe('UseCardAction', () => {
  it('resolves the effects of the action for the investigator who takes it', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { actions: [scareAction] }), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, useCardAction(alice, hall));

    expect(tokensOf(after, alice).horror).toBe(1);
  });

  it.each<{ kind: string; action: CardAction; left: number }>([
    { kind: 'an action', action: scareAction, left: 2 },
    { kind: 'a free action', action: { ...scareAction, free: true }, left: 3 },
  ])('leaves alice, who takes $kind of the hall, $left actions of her 3', ({ action, left }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { actions: [action] }), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, useCardAction(alice, hall));

    expect(investigatorOf(after, alice).actionsRemaining).toBe(left);
  });

  it("logs the hall's action as spent on that card, not as a correction of alice's count", () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { actions: [scareAction] }), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();

    const { events } = execute(context, state, useCardAction(alice, hall));

    expect(events[0]).toEqual({
      type: 'ActionsSpent',
      investigatorId: alice,
      amount: 1,
      for: { kind: 'card', cardId: hall, action: 0 },
    });
  });

  it('resigns the investigator who takes a Resign action', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('parlor', { actions: [resignAction()] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, useCardAction(alice, hall));

    expect(investigatorOf(after, alice).status).toBe('resigned');
  });

  it.each([
    {
      name: 'the current agenda, from the cellar',
      setup: () =>
        aliceInHallBobInCellar.withAgenda(
          instanceId('agenda'),
          blankAgenda('scary_agenda', null, { actions: [scareAction] }),
        ),
      cardId: instanceId('agenda'),
    },
    {
      name: 'the act of the second act deck, from the cellar',
      setup: () =>
        aliceInHallBobInCellar
          .withAct(instanceId('first_act'), blankAct('first_act'))
          .withAct(
            instanceId('second_deck_act'),
            blankAct('second_deck_act', { actions: [scareAction] }),
            2,
          ),
      cardId: instanceId('second_deck_act'),
    },
    {
      name: 'an enemy at the cellar (a Parley)',
      setup: () =>
        aliceInHallBobInCellar.withCard(
          ghoul,
          blankEnemy('scary_ghoul', { actions: [scaryParley] }),
          atLocation(cellar),
        ),
      cardId: ghoul,
    },
    {
      name: 'an enemy engaged with bob (a Parley)',
      setup: () =>
        aliceInHallBobInCellar.withCard(
          ghoul,
          blankEnemy('scary_ghoul', { actions: [scaryParley] }),
          engagedWith(bob),
        ),
      cardId: ghoul,
    },
    {
      name: 'a treachery in bob`s threat area',
      setup: () =>
        aliceInHallBobInCellar.withCard(
          instanceId('curse'),
          blankTreachery('scary_curse', { actions: [scareAction] }),
          threatAreaOf(bob),
        ),
      cardId: instanceId('curse'),
    },
    {
      name: 'a treachery in the threat area of alice, at his location',
      setup: () =>
        newGame()
          .withLocation(hall, blankLocation('hall'))
          .withInvestigator(alice, { locationId: hall })
          .withInvestigator(bob, { locationId: hall })
          .withCard(
            instanceId('curse'),
            blankTreachery('scary_curse', { actions: [scareAction] }),
            threatAreaOf(alice),
          ),
      cardId: instanceId('curse'),
    },
    {
      name: 'a treachery attached to the cellar (Locked Door)',
      setup: () =>
        aliceInHallBobInCellar.withCard(
          instanceId('door'),
          blankTreachery('scary_door', { actions: [scareAction] }),
          attachedTo(cellar),
        ),
      cardId: instanceId('door'),
    },
  ])('lets bob take the action of $name', ({ setup, cardId }) => {
    const { context, state } = setup().withTurnOf(bob).start();

    const after = stateAfter(context, state, useCardAction(bob, cardId));

    expect(tokensOf(after, bob).horror).toBe(1);
  });

  it('offers bob, wherever he is, the action of a treachery attached to the current agenda', () => {
    const agenda = instanceId('agenda');
    const table = PlayTable.start(
      aliceInHallBobInCellar
        .withAgenda(agenda, blankAgenda('agenda', fixed(3)))
        .withCard(
          instanceId('plot'),
          blankTreachery('plot', { actions: [scareAction] }),
          attachedTo(agenda),
        )
        .withTurnOf(bob),
    );

    expect(table.board.cardActions(bob)).toHaveLength(1);
  });

  it.each([
    { cellar: 'connecting to the hall', connected: true, offered: 1 },
    { cellar: 'not connected to the hall', connected: false, offered: 0 },
  ])(
    'offers bob in a cellar $cellar $offered actions of a treachery attached to the hall that investigators at a connecting location may take too',
    ({ connected, offered }) => {
      const hallAndCellar = newGame()
        .withLocation(hall, blankLocation('hall'))
        .withLocation(cellar, blankLocation('cellar'));
      const table = PlayTable.start(
        (connected ? hallAndCellar.withConnection(hall, cellar) : hallAndCellar)
          .withInvestigator(bob, { locationId: cellar })
          .withCard(
            instanceId('cave_in'),
            blankTreachery('cave_in', { actions: [{ ...scareAction, alsoFromConnecting: true }] }),
            attachedTo(hall),
          )
          .withTurnOf(bob),
      );

      expect(table.board.cardActions(bob)).toHaveLength(offered);
    },
  );

  it.each([
    { side: 'revealed', revealed: true, offered: 1 },
    { side: 'unrevealed', revealed: false, offered: 0 },
  ])(
    'offers bob in the cellar $offered actions of the $side hall, whose action can be used at any location',
    ({ revealed, offered }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(
            hall,
            blankLocation('hall', { actions: [{ ...scareAction, fromAnyLocation: true }] }),
            { revealed },
          )
          .withLocation(cellar, blankLocation('cellar'))
          .withInvestigator(bob, { locationId: cellar })
          .withTurnOf(bob),
      );

      expect(table.board.cardActions(bob)).toHaveLength(offered);
    },
  );

  it.each([
    {
      name: 'a location bob is not at',
      setup: () =>
        newGame()
          .withLocation(hall, blankLocation('hall', { actions: [scareAction] }), { revealed: true })
          .withLocation(cellar, blankLocation('cellar'))
          .withInvestigator(bob, { locationId: cellar }),
      cardId: hall,
    },
    {
      name: 'the unrevealed location he is at',
      setup: () =>
        newGame()
          .withLocation(hall, blankLocation('hall', { actions: [scareAction] }))
          .withInvestigator(bob, { locationId: hall }),
      cardId: hall,
    },
    {
      name: 'an enemy at another location',
      setup: () =>
        aliceInHallBobInCellar.withCard(
          ghoul,
          blankEnemy('scary_ghoul', { actions: [scareAction] }),
          atLocation(hall),
        ),
      cardId: ghoul,
    },
    {
      name: 'a treachery attached to the hall',
      setup: () =>
        aliceInHallBobInCellar.withCard(
          instanceId('door'),
          blankTreachery('scary_door', { actions: [scareAction] }),
          attachedTo(hall),
        ),
      cardId: instanceId('door'),
    },
    {
      name: 'a treachery in the threat area of alice, at another location',
      setup: () =>
        aliceInHallBobInCellar.withCard(
          instanceId('curse'),
          blankTreachery('scary_curse', { actions: [scareAction] }),
          threatAreaOf(alice),
        ),
      cardId: instanceId('curse'),
    },
    {
      name: 'an ally alice controls, at his location',
      setup: () =>
        newGame()
          .withLocation(hall, blankLocation('hall'))
          .withInvestigator(alice, { locationId: hall })
          .withInvestigator(bob, { locationId: hall })
          .withCard(
            instanceId('ally'),
            blankAsset('scary_ally', { actions: [scaryParley] }),
            playAreaOf(alice),
          ),
      cardId: instanceId('ally'),
    },
  ])('rejects bob taking the action of $name', ({ setup, cardId }) => {
    const { context, state } = setup().withTurnOf(bob).start();

    expect(rejectionFrom(context, state, useCardAction(bob, cardId))).toEqual({
      code: 'cardActionUnavailable',
      cardId,
      investigatorId: bob,
    });
  });

  describe('with an ally in the hall whose action is for its controller', () => {
    const ally = instanceId('ally');
    const allyCard = blankAsset('scary_ally', {
      actions: [{ ...scareAction, whileControlled: true }],
    });
    const aliceAndBobInHall = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall });

    it('lets alice, who controls it, take the action for 1 of her 3 actions', () => {
      const { context, state } = aliceAndBobInHall
        .withCard(ally, allyCard, playAreaOf(alice))
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, useCardAction(alice, ally));

      expect(tokensOf(after, alice).horror).toBe(1);
      expect(investigatorOf(after, alice).actionsRemaining).toBe(2);
    });

    it.each([
      { where: 'alice controls it', zone: playAreaOf(alice) },
      { where: 'nobody controls it', zone: atLocation(hall) },
    ])('refuses bob the action while $where', ({ zone }) => {
      const { context, state } = aliceAndBobInHall
        .withCard(ally, allyCard, zone)
        .withTurnOf(bob)
        .start();

      expect(rejectionFrom(context, state, useCardAction(bob, ally))).toEqual({
        code: 'cardActionUnavailable',
        cardId: ally,
        investigatorId: bob,
      });
    });
  });

  it('rejects an action outside the investigator`s turn', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { actions: [scareAction] }), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withTurnOf(bob)
      .start();

    expect(rejectionFrom(context, state, useCardAction(alice, hall))).toMatchObject({
      code: 'turnNotInProgress',
      investigatorId: alice,
    });
  });

  it('rejects an action the card does not print', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { actions: [scareAction] }), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();

    expect(rejectionFrom(context, state, useCardAction(alice, hall, 1))).toEqual({
      code: 'unknownCardAction',
      cardId: hall,
      action: 1,
    });
  });

  describe('with alice engaged with a ready ghoul', () => {
    const scaryHallCard = blankLocation('hall', {
      actions: [scareAction, resignAction()],
    });
    const ghoulOnAlice = newGame()
      .withLocation(hall, scaryHallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
      .withTurnOf(alice);

    it('provokes an attack of opportunity for a plain action', () => {
      const { context, state } = ghoulOnAlice.start();

      const after = stateAfter(context, state, useCardAction(alice, hall, 0));

      expect(after.pending).toMatchObject([{ id: `attackOfOpportunity:${ghoul}` }]);
      expect(tokensOf(after, alice).horror).toBe(0);
    });

    it('resolves the action once the attack of opportunity is answered', () => {
      const { context, state } = ghoulOnAlice.start();

      const after = stateAfter(
        context,
        state,
        useCardAction(alice, hall, 0),
        answer(`attackOfOpportunity:${ghoul}`, 'attack'),
      );

      expect(after.pending).toEqual([]);
      expect(tokensOf(after, alice)).toMatchObject({ damage: 1, horror: 1 });
    });

    it('provokes none for Resign', () => {
      const { context, state } = ghoulOnAlice.start();

      const after = stateAfter(context, state, useCardAction(alice, hall, 1));

      expect(after.pending).toEqual([]);
      expect(investigatorOf(after, alice).status).toBe('resigned');
    });

    it('provokes none for a Parley, which adds the ghoul to the victory display', () => {
      const { context, state } = newGame()
        .withLocation(hall, scaryHallCard, { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(
          ghoul,
          blankEnemy('talkative_ghoul', {
            damage: 1,
            actions: [parleyAction({ effects: [move(self(), victoryDisplay)] })],
          }),
          engagedWith(alice),
        )
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, useCardAction(alice, ghoul));

      expect(after.pending).toEqual([]);
      expect(after.cards[ghoul]?.zone).toEqual({ kind: 'victoryDisplay' });
      expect(tokensOf(after, alice).damage).toBe(0);
    });
  });
});

describe('action limits', () => {
  /** Alice and bob in the hall, whose one action scares its taker, limited by `limit`; round 1's investigation phase. */
  const bothInHallWith = (limit: UsageLimit) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall', { actions: [{ ...scareAction, limit }] }), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall }),
    );
    table.nextPhase();
    return table;
  };
  /** Ends round 1 after alice's turn and bob's, and starts alice's turn in round 2. */
  const toAlicesTurnInRound2 = (table: PlayTable) => {
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    expect(table.board).toMatchObject({ round: 2, phase: 'investigation' });
    table.startTurn(alice);
  };
  const limitReached = expect.objectContaining({
    rejection: expect.objectContaining({ code: 'cardActionLimitReached' }),
  });

  it.each([{ per: 'turn' } as const, { per: 'game' } as const])(
    'rejects a second use in the same turn with a limit once per $per',
    (limit) => {
      const table = bothInHallWith(limit);
      table.startTurn(alice);
      table.useCardAction(alice, hall);

      expect(() => table.useCardAction(alice, hall)).toThrow(limitReached);
      expect(table.board.investigator(alice).horror).toBe(1);
    },
  );

  it('lets alice take an action limited once per turn again in her next turn', () => {
    const table = bothInHallWith({ per: 'turn' });
    table.startTurn(alice);
    table.useCardAction(alice, hall);
    toAlicesTurnInRound2(table);

    table.useCardAction(alice, hall);

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it('rejects an action limited once per game in alice`s next turn', () => {
    const table = bothInHallWith({ per: 'game' });
    table.startTurn(alice);
    table.useCardAction(alice, hall);
    toAlicesTurnInRound2(table);

    expect(() => table.useCardAction(alice, hall)).toThrow(limitReached);
    expect(table.board.cardActions(alice)).toEqual([]);
  });

  it.each([
    { limit: { per: 'game' } as const, bobsActions: 1 },
    { limit: { per: 'game', group: true } as const, bobsActions: 0 },
  ])(
    'counts alice`s use against bob only for a group limit: bob is offered $bobsActions',
    ({ limit, bobsActions }) => {
      const table = bothInHallWith(limit);
      table.startTurn(alice);
      table.useCardAction(alice, hall);
      table.endTurn(alice);
      table.startTurn(bob);

      expect(table.board.cardActions(bob)).toHaveLength(bobsActions);
    },
  );
});

describe('limits of a free action', () => {
  /** Alice and bob in the hall, whose free action scares its taker, limited by `limit`; alice's turn in round 1. */
  const freeScareInHall = (limit: UsageLimit) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          hall,
          blankLocation('hall', { actions: [{ ...scareAction, free: true, limit }] }),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    return table;
  };
  const limitReached = expect.objectContaining({
    rejection: expect.objectContaining({ code: 'cardActionLimitReached' }),
  });

  it('lets alice take it once per turn again in bob`s turn', () => {
    const table = freeScareInHall({ per: 'turn' });
    table.useCardAction(alice, hall);
    table.endTurn(alice);
    table.startTurn(bob);

    table.useCardAction(alice, hall);

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it('rejects it once per round in bob`s turn', () => {
    const table = freeScareInHall({ per: 'round' });
    table.useCardAction(alice, hall);
    table.endTurn(alice);
    table.startTurn(bob);

    expect(() => table.useCardAction(alice, hall)).toThrow(limitReached);
  });

  /** Ends both turns of round 1 and moves on to its enemy phase. */
  const toEnemyPhase = (table: PlayTable) => {
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    expect(table.board.phase).toBe('enemy');
  };

  it('lets alice take it once per phase again in the enemy phase', () => {
    const table = freeScareInHall({ per: 'phase' });
    table.useCardAction(alice, hall);
    toEnemyPhase(table);

    table.useCardAction(alice, hall);

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it('rejects it once per round in the enemy phase after a use in her turn', () => {
    const table = freeScareInHall({ per: 'round' });
    table.useCardAction(alice, hall);
    toEnemyPhase(table);

    expect(() => table.useCardAction(alice, hall)).toThrow(limitReached);
  });

  it('counts the uses outside every turn in one phase as one turn: once per turn in the enemy phase', () => {
    const table = freeScareInHall({ per: 'turn' });
    toEnemyPhase(table);
    table.useCardAction(alice, hall);

    expect(() => table.useCardAction(alice, hall)).toThrow(limitReached);
  });

  it('allows two uses in a turn, not three, when limited twice per round', () => {
    const table = freeScareInHall({ per: 'round', times: 2 });
    table.useCardAction(alice, hall);
    table.useCardAction(alice, hall);

    expect(() => table.useCardAction(alice, hall)).toThrow(limitReached);
    expect(table.board.investigator(alice).horror).toBe(2);
  });
});

describe('actions that would change nothing', () => {
  /** The hall's one action heals 3 damage, once per game, like St. Mary's Hospital; alice is there on her turn. */
  const hospitalHall = (damage: number) =>
    newGame()
      .withLocation(
        hall,
        blankLocation('hall', {
          actions: [{ effects: [heal('damage', 3)], limit: { per: 'game' } }],
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: hall, health: 9, tokens: { damage } })
      .withTurnOf(alice);

  it('neither offers nor accepts healing alice with no damage', () => {
    const table = PlayTable.start(hospitalHall(0));

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, hall))).toEqual({
      code: 'changesNothing',
      command: 'UseCardAction',
    });
  });

  it('offers and heals alice with 1 damage', () => {
    const table = PlayTable.start(hospitalHall(1));

    expect(table.board.cardActions(alice)).toMatchObject([{ cardId: hall, action: 0 }]);
    table.play(useCardAction(alice, hall));
    expect(table.board.investigator(alice).damage).toBe(0);
  });
});

describe('the costs of an action that provokes an attack of opportunity', () => {
  /** Alice in the hall on her turn with 1 health left, 2 resources and 2 clues, bob beside her, and a ready ghoul engaged with her that deals 1 horror and `ghoulDamage`; the hall's action scares its taker and has the given cost or limit. */
  const aliceWithGhoulAndAction = ({
    ghoulDamage,
    ...costOrLimit
  }: Pick<CardAction, 'cost' | 'limit'> & { ghoulDamage: number }) =>
    PlayTable.start(
      newGame()
        .withLocation(
          hall,
          blankLocation('hall', { actions: [{ ...scareAction, ...costOrLimit }] }),
          {
            revealed: true,
          },
        )
        .withInvestigator(alice, {
          locationId: hall,
          health: 1,
          tokens: { resource: 2, clue: 2 },
        })
        .withInvestigator(bob, { locationId: hall })
        .withCard(
          ghoul,
          blankEnemy('ghoul', { damage: ghoulDamage, horror: 1 }),
          engagedWith(alice),
        )
        .withTurnOf(alice),
    );

  it.each<{ cost: ActionCost; left: { resources: number; clues: number } }>([
    { cost: { spend: 'resources', amount: 2 }, left: { resources: 0, clues: 2 } },
    { cost: { spend: 'clues', amount: 2 }, left: { resources: 2, clues: 0 } },
    { cost: { spend: 'groupClues', amount: fixed(2) }, left: { resources: 2, clues: 0 } },
  ])(
    'leave alice $left as the ghoul attacks, $cost being paid once, before the scare',
    ({ cost, left }) => {
      const table = aliceWithGhoulAndAction({ cost, ghoulDamage: 0 });

      table.useCardAction(alice, hall);

      expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${ghoul}`]);
      expect(table.board.investigator(alice)).toMatchObject({ ...left, horror: 0 });
      table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');
      // 1 horror from the ghoul, then 1 from the action.
      expect(table.board.investigator(alice)).toMatchObject({ ...left, horror: 2 });
    },
  );

  it('stay paid when the attack defeats alice, whose action then scares nobody', () => {
    const table = aliceWithGhoulAndAction({
      cost: { spend: 'clues', amount: 2 },
      ghoulDamage: 1,
    });
    table.useCardAction(alice, hall);

    table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');

    expect(investigatorOf(table.state, alice)).toMatchObject({ status: 'defeated' });
    expect(tokensOf(table.state, alice).horror).toBe(1);
    expect(table.board.location(hall)?.clues).toBe(0);
  });

  it.each([
    { spend: 'handCards', told: 'DiscardFromHand' } as const,
    { spend: 'deckCards', told: 'DiscardFromDeck' } as const,
  ])('have alice told once, before the attack, to pay 2 $spend', ({ spend, told }) => {
    const table = aliceWithGhoulAndAction({ cost: { spend, amount: 2 }, ghoulDamage: 0 });
    const toldToPay = [{ type: told, investigatorId: alice, amount: 2 }];

    table.useCardAction(alice, hall);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${ghoul}`]);
    expect(deferredCommands(table.events)).toMatchObject(toldToPay);
    table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');
    expect(deferredCommands(table.events)).toMatchObject(toldToPay);
    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it('have alice take the horror that pays for the action before the ghoul attacks, and the scare after it', () => {
    const table = aliceWithGhoulAndAction({ cost: payWith(direct(takeHorror(1))), ghoulDamage: 0 });

    table.useCardAction(alice, hall);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${ghoul}`]);
    expect(table.board.investigator(alice).horror).toBe(1);
    table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');
    // The cost's 1, the ghoul's 1 and the action's 1.
    expect(table.board.investigator(alice).horror).toBe(3);
  });

  it('hold back the ghoul’s attack until alice has said who takes the horror that pays for the action', () => {
    const table = aliceWithGhoulAndAction({ cost: payWith(takeHorror(1)), ghoulDamage: 0 });

    table.useCardAction(alice, hall);

    expect(pendingIds(table.state)).not.toContain(`attackOfOpportunity:${ghoul}`);
    table.takeWounds(alice);
    expect(table.board.investigator(alice).horror).toBe(1);
    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${ghoul}`]);
  });

  it('count as paid when alice’s ally takes the damage that pays for the action, the ghoul attacking and the scare following', () => {
    const ally = instanceId('ally');
    const scareForDamage = { ...scareAction, cost: payWith(takeDamage(1)) };
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall', { actions: [scareForDamage] }), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ally, blankAsset('ally', { health: fixed(2) }), playAreaOf(alice))
        .withCard(ghoul, blankEnemy('ghoul', { horror: 1 }), engagedWith(alice))
        .withTurnOf(alice),
    );

    table.useCardAction(alice, hall);
    table.play({
      type: 'ResolveDecision',
      decisionId: decisionId('wounds:hall:alice'),
      optionId: optionId('take'),
      amounts: { damage: 0 },
      assets: [{ cardId: ally, damage: 1, horror: 0 }],
    });
    table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');

    expect(table.state.cards[ally]?.tokens.damage).toBe(1);
    // The ghoul's 1 horror and the action's 1.
    expect(table.board.investigator(alice)).toMatchObject({ damage: 0, horror: 2 });
  });

  it('defeat alice with the damage that pays for the action, so the ghoul attacks nobody and nobody is scared', () => {
    const table = aliceWithGhoulAndAction({ cost: payWith(direct(takeDamage(1))), ghoulDamage: 0 });

    table.useCardAction(alice, hall);

    expect(investigatorOf(table.state, alice)).toMatchObject({ status: 'defeated' });
    expect(tokensOf(table.state, alice).horror ?? 0).toBe(0);
    expect(pendingIds(table.state)).toEqual([]);
  });

  it('count alice’s use against a group limit although the attack defeats her, so bob is not offered the action', () => {
    const table = aliceWithGhoulAndAction({ limit: { per: 'game', group: true }, ghoulDamage: 1 });
    table.useCardAction(alice, hall);
    table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');

    table.startTurn(bob);

    expect(table.board.cardActions(bob)).toEqual([]);
  });

  it('let alice’s one use of the turn resolve after the attack, and refuse a second', () => {
    const table = aliceWithGhoulAndAction({ limit: { per: 'turn' }, ghoulDamage: 0 });
    table.useCardAction(alice, hall);

    table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');

    expect(table.board.investigator(alice).horror).toBe(2);
    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, hall))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('buy alice the scare of the ally she exhausted, although she has the ghoul’s attack defeat him', () => {
    const ally = instanceId('ally');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ally, exhaustingAlly, playAreaOf(alice))
        .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
        .withTurnOf(alice),
    );

    table.useCardAction(alice, ally);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${ghoul}`]);
    expect(table.state.cards[ally]?.exhausted).toBe(true);
    table.play({
      type: 'ResolveDecision',
      decisionId: decisionId(`attackOfOpportunity:${ghoul}`),
      optionId: optionId('attack'),
      amounts: { damage: 0, horror: 0 },
      assets: [{ cardId: ally, damage: 1, horror: 0 }],
    });
    expect(table.state.cards[ally]?.zone.kind).not.toBe('playArea');
    expect(table.board.investigator(alice)).toMatchObject({ damage: 0, horror: 1 });
  });

  it('buy alice the scare of her trap although the ghoul’s attack discards the trap', () => {
    const trap = instanceId('trap');
    const trapCard = blankTreachery('trap', {
      actions: [{ ...scareAction, cost: { spend: 'resources', amount: 2 } }],
    });
    const trapDiscardingGhoul = blankEnemy('ghoul', {
      abilities: [{ window: { on: 'attacked' }, effects: [discard(onlyCopy(cardCode('trap')))] }],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { resource: 2 } })
        .withCard(trap, trapCard, threatAreaOf(alice))
        .withCard(ghoul, trapDiscardingGhoul, engagedWith(alice))
        .withTurnOf(alice),
    );
    table.useCardAction(alice, trap);

    table.answerDecision(decisionId(`attackOfOpportunity:${ghoul}`), 'attack');

    expect(table.state.cards[trap]?.zone).toEqual({ kind: 'encounterDiscard' });
    expect(table.board.investigator(alice)).toMatchObject({ resources: 0, horror: 1 });
  });
});

describe('a cost paid by a card effect', () => {
  /** Alice in the hall on her turn with `health` left, engaged with nobody; the hall's action scares its taker and costs 1 damage. */
  const aliceInHallWith = (health: number, action: Omit<CardAction, 'effects'>) =>
    PlayTable.start(
      newGame()
        .withLocation(
          hall,
          blankLocation('hall', {
            actions: [{ ...scareAction, ...action, cost: payWith(direct(takeDamage(1))) }],
          }),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: hall, health })
        .withTurnOf(alice),
    );

  it.each<{ kind: string; action: Omit<CardAction, 'effects'> }>([
    { kind: 'plain action', action: {} },
    { kind: 'Parley', action: { designator: 'parley' } },
    { kind: 'free action', action: { free: true } },
  ])(
    'is paid before the effect of a $kind, which scares alice only if she survives it',
    ({ action }) => {
      const healthy = aliceInHallWith(2, action);
      const dying = aliceInHallWith(1, action);

      healthy.useCardAction(alice, hall);
      dying.useCardAction(alice, hall);

      expect(healthy.board.investigator(alice)).toMatchObject({ damage: 1, horror: 1 });
      expect(investigatorOf(dying.state, alice)).toMatchObject({ status: 'defeated' });
      expect(tokensOf(dying.state, alice).horror ?? 0).toBe(0);
    },
  );

  it('is not paid for an action that would change nothing, which is refused', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          hall,
          blankLocation('hall', {
            // Judged before the cost, which would give alice the damage to heal.
            actions: [{ effects: [heal('damage', 1)], cost: payWith(direct(takeDamage(1))) }],
          }),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );

    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, hall))).toEqual({
      code: 'changesNothing',
      command: 'UseCardAction',
    });
    expect(table.board.cardActions(alice)).toEqual([]);
  });
});

describe('action costs', () => {
  /** Alice in the hall on her turn, with `resources` resources and 1 clue; the hall's action scares its taker for 2 resources. */
  const aliceInHallWith = (resources: number) =>
    newGame()
      .withLocation(
        hall,
        blankLocation('hall', {
          actions: [{ ...scareAction, cost: { spend: 'resources', amount: 2 } }],
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: hall, tokens: { resource: resources, clue: 1 } })
      .withTurnOf(alice);

  it('makes alice with 5 resources pay 2 before the action scares her', () => {
    const { context, state } = aliceInHallWith(5).start();

    const after = stateAfter(context, state, useCardAction(alice, hall));

    expect(tokensOf(after, alice)).toMatchObject({ resource: 3, horror: 1 });
  });

  it('neither offers nor accepts the action from alice with 1 resource', () => {
    const table = PlayTable.start(aliceInHallWith(1));

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, hall))).toEqual({
      code: 'cardActionCostUnpaid',
      cardId: hall,
      action: 0,
      investigatorId: alice,
    });
  });

  it('neither offers nor accepts the action of an ally that is already exhausted for "exhaust this card"', () => {
    const ally = instanceId('ally');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ally, exhaustingAlly, playAreaOf(alice))
        .withTurnOf(alice),
    );
    table.play({ type: 'ExhaustCard', cardId: ally });

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, ally))).toMatchObject({
      code: 'cardActionCostUnpaid',
    });
  });

  it.each([
    { others: [bob], resources: 3 },
    { others: [bob, investigatorId('carol')], resources: 2 },
  ])(
    'makes alice with 5 resources pay 1 per investigator, leaving her $resources with $others there too',
    ({ others, resources }) => {
      const perInvestigatorScare = blankLocation('hall', {
        actions: [{ ...scareAction, cost: { spend: 'resources', amount: perInvestigator(1) } }],
      });
      const withAlice = newGame()
        .withLocation(hall, perInvestigatorScare, { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { resource: 5 } });
      const { context, state } = others
        .reduce((game, other) => game.withInvestigator(other, { locationId: hall }), withAlice)
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, useCardAction(alice, hall));

      expect(tokensOf(after, alice).resource).toBe(resources);
    },
  );
});

describe('free actions', () => {
  /** The hall's one action scares its taker without costing an action. */
  const freeScare: CardAction = { ...scareAction, free: true };
  /** Alice in the hall with a ready ghoul engaged, bob there too; it is alice's turn. */
  const ghoulOnAliceBobAlongside = newGame()
    .withLocation(hall, blankLocation('hall', { actions: [freeScare] }), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall })
    .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
    .withTurnOf(alice);

  it.each([
    { who: 'alice take it while engaged with the ready ghoul', investigator: alice },
    { who: 'bob take it outside his turn', investigator: bob },
  ])('lets $who, provoking no attack', ({ investigator }) => {
    const { context, state } = ghoulOnAliceBobAlongside.start();

    const after = stateAfter(context, state, useCardAction(investigator, hall));

    expect(after.pending).toEqual([]);
    expect(tokensOf(after, investigator).horror).toBe(1);
  });

  describe('in the player windows of a skill test alice makes in her turn', () => {
    /** Alice tests her willpower against 2; nothing hangs on the result. */
    const willpowerTest: Command = {
      type: 'RequestDecision',
      decision: skillTestDecision(
        {
          id: decisionId('test_willpower'),
          prompt: 'decision.skillTest',
          decider: { kind: 'investigator', investigatorId: alice },
          test: { skill: 'willpower', difficulty: 2 },
        },
        { onPass: [], onFail: [] },
      ),
    };

    it('lets bob take the free action, the test still asked', () => {
      const { context, state } = ghoulOnAliceBobAlongside.start();
      const testing = stateAfter(context, state, willpowerTest);

      const after = stateAfter(context, testing, useCardAction(bob, hall));

      expect(tokensOf(after, bob).horror).toBe(1);
      expect(after.pending.map((decision) => decision.id)).toEqual(['test_willpower']);
    });

    it('refuses alice the same ability printed with an action cost', () => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall', { actions: [scareAction] }), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice)
        .start();
      const testing = stateAfter(context, state, willpowerTest);

      expect(rejectionFrom(context, testing, useCardAction(alice, hall))).toEqual({
        code: 'decisionPending',
        decisionId: 'test_willpower',
      });
    });
  });

  it('offers it as free', () => {
    const table = PlayTable.start(ghoulOnAliceBobAlongside);

    expect(table.board.cardActions(bob)).toMatchObject([{ cardId: hall, action: 0, free: true }]);
  });
});

describe('actions that cost two actions', () => {
  /** "[action][action]: Take 1 horror": the hall's one action, costing two. */
  const slowScare: CardAction = { ...scareAction, actions: 2 };
  /** Alice in the hall on her turn. */
  const aliceInSlowHall = newGame()
    .withLocation(hall, blankLocation('hall', { actions: [slowScare] }), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withTurnOf(alice);

  it('offers it with its cost of two actions', () => {
    const table = PlayTable.start(aliceInSlowHall);

    expect(table.board.cardActions(alice)).toMatchObject([{ cardId: hall, action: 0, actions: 2 }]);
  });

  it('prints its cost of two actions on the location', () => {
    const table = PlayTable.start(aliceInSlowHall);

    expect(table.board.location(hall)).toMatchObject({ printedActions: [{ actions: 2 }] });
  });
});

describe('action conditions', () => {
  const lita = instanceId('lita');
  /** The hall's one action scares its taker "if Lita is at your location"; alice is in the hall, on her turn. */
  const hallAskingForLita = newGame()
    .withLocation(
      hall,
      blankLocation('hall', {
        actions: [
          {
            ...scareAction,
            condition: {
              kind: 'countOf',
              of: eachInPlay({ code: cardCode('lita'), at: yourLocation() }),
              min: 1,
            },
          },
        ],
      }),
      { revealed: true },
    )
    .withLocation(cellar, blankLocation('cellar'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withTurnOf(alice);

  it('lets alice take the action with Lita in the hall', () => {
    const table = PlayTable.start(
      hallAskingForLita.withCard(lita, blankAsset('lita'), atLocation(hall)),
    );

    table.play(useCardAction(alice, hall));

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it.each([
    {
      where: 'in the cellar',
      setup: () => hallAskingForLita.withCard(lita, blankAsset('lita'), atLocation(cellar)),
    },
    { where: 'nowhere in the game', setup: () => hallAskingForLita },
  ])('neither offers nor accepts the action from alice with Lita $where', ({ setup }) => {
    const table = PlayTable.start(setup());

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, hall))).toEqual({
      code: 'cardActionConditionUnmet',
      cardId: hall,
      action: 0,
      investigatorId: alice,
    });
  });
});

describe('a fast action during your turn with 1 or 2 investigators in the game', () => {
  const carol = investigatorId('carol');
  /** "[fast] During your turn, if there are exactly 1 or 2 investigators in the game: take 1 horror." */
  const hallCard = blankLocation('hall', {
    actions: [
      {
        ...scareAction,
        free: true,
        condition: {
          kind: 'allOf',
          conditions: [
            { kind: 'turn', of: you() },
            { kind: 'countOf', of: eachInvestigator(), min: 1, max: 2 },
          ],
        },
      },
    ],
  });

  it.each([
    { game: 'alice alone, in her turn', others: [], turn: alice, offered: true },
    { game: 'alice and bob, in her turn', others: [bob], turn: alice, offered: true },
    { game: 'alice and bob, in bob`s turn', others: [bob], turn: bob, offered: false },
    {
      game: 'alice, bob and carol, in her turn',
      others: [bob, carol],
      turn: alice,
      offered: false,
    },
    {
      game: 'alice, bob and the defeated carol, in her turn',
      others: [bob, carol],
      defeated: carol,
      turn: alice,
      offered: true,
    },
  ])('offers alice the action with $game: $offered', ({ others, defeated, turn, offered }) => {
    let builder = newGame()
      .withLocation(hall, hallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall });
    for (const other of others)
      builder = builder.withInvestigator(other, {
        locationId: hall,
        ...(other === defeated ? { status: 'defeated' as const } : {}),
      });
    const table = PlayTable.start(builder.withTurnOf(turn));

    expect(table.board.cardActions(alice).length > 0).toBe(offered);
  });
});

describe('withAdvance', () => {
  const printed: CardAction = { effects: [] };

  it.each([
    {
      rule: { kind: 'spendClues', clues: fixed(2) },
      adds: { actions: [printed, { cost: { spend: 'groupClues', amount: fixed(2) } }] },
    },
    {
      rule: { kind: 'spendCluesAtRoundEnd', clues: fixed(2), decision: decisionId('at_round_end') },
      adds: { actions: [printed], abilities: [{ window: { on: 'roundEnds' } }] },
    },
    {
      rule: { kind: 'cluesOnSelf', clues: fixed(2) },
      adds: { actions: [printed], abilities: [{ window: { on: 'tokensPlaced', token: 'clue' } }] },
    },
  ] as const)('adds what $rule.kind asks for after the act’s own actions', ({ rule, adds }) => {
    expect(blankAct('act', { actions: [printed], advance: rule })).toMatchObject(adds);
  });
});

describe('advancing the act by spending clues', () => {
  const firstAct = instanceId('first_act');
  /**
   * The first act advances for 1 clue per investigator, spent as a group; alice and bob hold 1
   * clue each in the hall, before anyone's turn.
   */
  const firstActForOneCluePerInvestigator = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withAct(
      firstAct,
      blankAct('first_act', { advance: { kind: 'spendClues', clues: perInvestigator(1) } }),
    )
    .withAct(instanceId('second_act'), blankAct('second_act'))
    .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
    .withInvestigator(bob, { locationId: hall, tokens: { clue: 1 } });

  it('lets alice advance it in bob`s turn, both paying a clue', () => {
    const table = PlayTable.start(firstActForOneCluePerInvestigator.withTurnOf(bob));

    table.play(useCardAction(alice, firstAct));

    expect(table.board.act?.name).toBe('second_act');
    expect(table.board.perInvestigator('clues')).toEqual({ alice: 0, bob: 0 });
  });

  it('neither offers nor accepts it before anyone`s turn', () => {
    const table = PlayTable.start(firstActForOneCluePerInvestigator);

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, firstAct))).toEqual({
      code: 'cardActionConditionUnmet',
      cardId: firstAct,
      action: 0,
      investigatorId: alice,
    });
  });

  it('shows the clues alice and bob hold against its cost for two investigators', () => {
    const table = PlayTable.start(firstActForOneCluePerInvestigator);

    expect(table.board.act?.advance).toEqual({ kind: 'spendClues', held: 2, threshold: 2 });
  });
});

describe('an act the investigators must advance as soon as they hold its clues (atOnce)', () => {
  const firstAct = instanceId('first_act');
  const secondAct = instanceId('second_act');
  /**
   * The first act "must immediately" be advanced for 1 clue per investigator, 2 in all; alice in
   * the hall, whose action gives each investigator 1 clue, bob in the hall or the cellar; alice's
   * turn.
   */
  function firstActAtOnce(clues: { alice: number; bob: number }, bobIn = hall) {
    return newGame()
      .withLocation(
        hall,
        blankLocation('hall', { actions: [{ effects: [gainClues(1, eachInvestigator())] }] }),
        { revealed: true },
      )
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: { kind: 'spendClues', clues: perInvestigator(1), atOnce: true },
        }),
      )
      .withAct(secondAct, blankAct('second_act'))
      .withInvestigator(alice, { locationId: hall, tokens: { clue: clues.alice } })
      .withInvestigator(bob, { locationId: bobIn, tokens: { clue: clues.bob } })
      .withTurnOf(alice);
  }

  it.each<{
    held: string;
    clues: { alice: number; bob: number };
    act: string;
    left: { alice: number; bob: number };
  }>([
    {
      held: 'nobody holds any',
      clues: { alice: 0, bob: 0 },
      act: 'second_act',
      left: { alice: 0, bob: 0 },
    },
  ])('leaves $act current as each gains 1 where $held', ({ clues, act, left }) => {
    const table = PlayTable.start(firstActAtOnce(clues));

    table.play(useCardAction(alice, hall));

    expect([
      table.board.act?.name,
      { alice: tokensOf(table.state, alice).clue, bob: tokensOf(table.state, bob).clue },
    ]).toEqual([act, left]);
  });

  it.each<{
    case: string;
    bob: number;
    bobIn: InstanceId;
    gained: number;
    act: string;
    left: { alice: number; bob: number };
  }>([
    {
      case: 'alone holds 3',
      bob: 0,
      bobIn: hall,
      gained: 3,
      act: 'second_act',
      left: { alice: 1, bob: 0 },
    },
    {
      case: 'holds 1 beside bob’s 1 in the cellar',
      bob: 1,
      bobIn: cellar,
      gained: 1,
      act: 'second_act',
      left: { alice: 0, bob: 0 },
    },
  ])(
    'leaves $act current as alice gains $gained and $case',
    ({ bob: bobClues, bobIn, gained, act, left }) => {
      const table = PlayTable.start(firstActAtOnce({ alice: 0, bob: bobClues }, bobIn));

      table.play(gainClues(gained, alice));

      expect([
        table.board.act?.name,
        { alice: tokensOf(table.state, alice).clue, bob: tokensOf(table.state, bob).clue },
      ]).toEqual([act, left]);
    },
  );

  it.each<{ case: string; clues: { alice: number; bob: number }; gains: Command }>([
    {
      case: 'alice gains 2 beside bob’s 1',
      clues: { alice: 0, bob: 1 },
      gains: gainClues(2, alice),
    },
    {
      case: 'each gains 1 while alice holds 1',
      clues: { alice: 1, bob: 0 },
      gains: useCardAction(alice, hall),
    },
  ])('asks the lead at once who pays the 2 of 3 clues as $case', ({ clues, gains }) => {
    const table = PlayTable.start(firstActAtOnce(clues));

    table.play(gains);

    expect(table.board.decisions.map(({ prompt, splitsClues }) => [prompt, splitsClues])).toEqual([
      ['decision.advanceAtOnce', { 'advance at once': 2 }],
    ]);
  });

  it('advances as alice and bob pay 1 each of her 2 and his 1', () => {
    const table = PlayTable.start(firstActAtOnce({ alice: 0, bob: 1 }));
    table.play(gainClues(2, alice));

    table.play({
      ...answer(decisionId('advanceAtOnce'), 'split'),
      spend: [
        { investigatorId: alice, amount: 1 },
        { investigatorId: bob, amount: 1 },
      ],
    });

    expect([
      table.board.act?.name,
      { alice: tokensOf(table.state, alice).clue, bob: tokensOf(table.state, bob).clue },
    ]).toEqual(['second_act', { alice: 1, bob: 0 }]);
  });

  it('spends alice’s 2 of her 3 without asking while bob, beside her with 1, may not spend clues', () => {
    const curse = instanceId('curse');
    const table = PlayTable.start(
      firstActAtOnce({ alice: 0, bob: 1 }).withCard(
        curse,
        blankTreachery('curse', {
          restrictions: [{ cannot: ['spend'], what: 'clues', of: 'threatArea' }],
        }),
        threatAreaOf(bob),
      ),
    );

    table.play(gainClues(3, alice));

    expect([
      table.board.act?.name,
      { alice: tokensOf(table.state, alice).clue, bob: tokensOf(table.state, bob).clue },
    ]).toEqual(['second_act', { alice: 1, bob: 1 }]);
  });

  it('waits as alice gains 1 while bob, beside her with 1, may not spend clues', () => {
    const curse = instanceId('curse');
    const table = PlayTable.start(
      firstActAtOnce({ alice: 0, bob: 1 }).withCard(
        curse,
        blankTreachery('curse', {
          restrictions: [{ cannot: ['spend'], what: 'clues', of: 'threatArea' }],
        }),
        threatAreaOf(bob),
      ),
    );

    table.play(gainClues(1, alice));

    expect([
      table.board.act?.name,
      { alice: tokensOf(table.state, alice).clue, bob: tokensOf(table.state, bob).clue },
    ]).toEqual(['first_act', { alice: 1, bob: 1 }]);
  });

  it('waits while alice and bob hold 1 of the 2 clues between them', () => {
    const table = PlayTable.start(firstActAtOnce({ alice: 0, bob: 0 }));

    table.play(gainClues(1, alice));

    expect(table.board.act?.name).toBe('first_act');
  });
});

describe('advancing an act whose objective also asks for no clues left on the cave', () => {
  const firstAct = instanceId('first_act');
  const cave = instanceId('cave');
  /**
   * The first act advances for 2 clues, "There must be no clues remaining on the cave in order to
   * advance this act"; alice is in the cave, holding 2 clues, with `caveClues` left on it.
   */
  const caveActWith = (caveClues: number) =>
    newGame()
      .withLocation(cave, blankLocation('cave'), { revealed: true, clues: caveClues })
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: {
            kind: 'spendClues',
            clues: fixed(2),
            onlyIf: {
              kind: 'valueOf',
              value: { kind: 'tokens', token: 'clue', on: onlyCopy(cardCode('cave')) },
              max: 0,
            },
          },
        }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alice, { locationId: cave, tokens: { clue: 2 } })
      .withTurnOf(alice);

  it.each<{ caveClues: number; shown: string; advance: ActAdvance }>([
    {
      caveClues: 1,
      shown: 'unmet, so not offered',
      advance: { kind: 'spendClues', held: 2, threshold: 2, unmet: true },
    },
    { caveClues: 0, shown: 'ready', advance: { kind: 'spendClues', held: 2, threshold: 2 } },
  ])('shows the advance as $shown with $caveClues clues on the cave', ({ caveClues, advance }) => {
    const table = PlayTable.start(caveActWith(caveClues));

    expect(table.board.act?.advance).toEqual(advance);
  });

  it('refuses it while 1 clue is left on the cave, though alice holds the 2', () => {
    const table = PlayTable.start(caveActWith(1));

    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, firstAct))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('advances it once the cave is cleared', () => {
    const table = PlayTable.start(caveActWith(0));

    table.play(useCardAction(alice, firstAct));

    expect(table.board.act?.name).toBe('second_act');
  });
});

describe('advancing an act whose clues only the investigators in the guest hall may spend', () => {
  const firstAct = instanceId('first_act');
  const guestHall = instanceId('guest_hall');
  /**
   * The first act advances for 3 clues that only the investigators in the guest hall spend
   * (Mysterious Gateway's objective); alice is there with `aliceClues` clues and bob in the hall
   * with 4, on alice's turn.
   */
  const guestHallActWith = (aliceClues: number) =>
    newGame()
      .withLocation(guestHall, blankLocation('guest_hall'), { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: { kind: 'spendClues', clues: fixed(3), location: cardCode('guest_hall') },
        }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alice, { locationId: guestHall, tokens: { clue: aliceClues } })
      .withInvestigator(bob, { locationId: hall, tokens: { clue: 4 } })
      .withTurnOf(alice);

  it('shows only alice’s 2 clues in the guest hall against its 3, not bob’s 4 in the hall', () => {
    const table = PlayTable.start(guestHallActWith(2));

    expect(table.board.act?.advance).toEqual({ kind: 'spendClues', held: 2, threshold: 3 });
  });

  it('refuses it while alice holds 2 of the 3 clues, though bob holds 4 in the hall', () => {
    const table = PlayTable.start(guestHallActWith(2));

    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, firstAct))).toEqual({
      code: 'cardActionCostUnpaid',
      cardId: firstAct,
      action: 0,
      investigatorId: alice,
    });
  });

  it('advances it with alice’s 3 clues, bob keeping his 4', () => {
    const table = PlayTable.start(guestHallActWith(3));

    table.play(useCardAction(alice, firstAct));

    expect(table.board.act?.name).toBe('second_act');
    expect(table.board.perInvestigator('clues')).toEqual({ alice: 0, bob: 4 });
  });

  it('refuses bob paying from the hall', () => {
    const table = PlayTable.start(guestHallActWith(3));
    const bobPays: UseCardAction = {
      ...useCardAction(alice, firstAct),
      spend: [{ investigatorId: bob, amount: 3 }],
    };

    expect(rejectionFrom(table.ctx, table.state, bobPays)).toEqual({
      code: 'investigatorNotAtLocation',
      investigatorId: bob,
      locationId: guestHall,
    });
  });

  it('offers only alice in the guest hall as a payer', () => {
    const table = PlayTable.start(guestHallActWith(3));

    expect(table.board.cluePayers(alice, 3, firstAct)).toEqual([
      { id: alice, name: 'alice', clues: 3, pays: 3 },
    ]);
  });
});

describe('advancing an act whose clues are spent in a location printed as two cards', () => {
  const firstAct = instanceId('first_act');
  const dayVault = instanceId('day_vault');
  const nightVault = instanceId('night_vault');
  /**
   * The first act advances for 3 clues spent by the investigators in the vault, printed as a day
   * and a night card (Templo Mayor's two versions); the night vault is on the map with alice in it
   * holding 3 clues, the day vault set aside, on alice's turn.
   */
  const nightVaultOnTheMap = () =>
    newGame()
      .withLocation(nightVault, blankLocation('night_vault'), { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(dayVault, blankLocation('day_vault'), setAside)
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: {
            kind: 'spendClues',
            clues: fixed(3),
            location: [cardCode('day_vault'), cardCode('night_vault')],
          },
        }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alice, { locationId: nightVault, tokens: { clue: 3 } })
      .withInvestigator(bob, { locationId: hall, tokens: { clue: 4 } })
      .withTurnOf(alice);

  it('counts alice’s 3 clues in the night vault on the map, not the set-aside day vault', () => {
    const table = PlayTable.start(nightVaultOnTheMap());

    expect(table.board.act?.advance).toEqual({ kind: 'spendClues', held: 3, threshold: 3 });
  });

  it('advances it with alice’s 3 clues in the night vault, bob keeping his 4 in the hall', () => {
    const table = PlayTable.start(nightVaultOnTheMap());

    table.play(useCardAction(alice, firstAct));

    expect(table.board.act?.name).toBe('second_act');
    expect(table.board.perInvestigator('clues')).toEqual({ alice: 0, bob: 4 });
  });
});

describe('advancing the act by spending clues at the end of the round', () => {
  const firstAct = instanceId('first_act');
  const spendAtRoundEnd = decisionId('spend_at_round_end');
  /** Both turns, then the enemy and upkeep phases, which end the round. */
  const endTheRound: Command[] = [
    { type: 'EndTurn', investigatorId: alice },
    { type: 'StartTurn', investigatorId: bob },
    { type: 'EndTurn', investigatorId: bob },
    { type: 'NextPhase' },
    { type: 'NextPhase' },
  ];
  /**
   * The first act lets the investigators in the hall spend 1 clue per investigator as the round
   * ends; alice holds 1 clue in the hall and it is her turn, bob holds 1 clue at `bobAt`.
   */
  const firstActWithBobAt = (bobAt: InstanceId) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: {
            kind: 'spendCluesAtRoundEnd',
            decision: spendAtRoundEnd,
            clues: perInvestigator(1),
            location: cardCode('hall'),
          },
        }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
      .withInvestigator(bob, { locationId: bobAt, tokens: { clue: 1 } })
      .withTurnOf(alice);

  it('offers no spend during alice`s turn', () => {
    const table = PlayTable.start(firstActWithBobAt(hall));

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(table.board.act?.advance).toEqual({
      kind: 'spendCluesAtRoundEnd',
      held: 2,
      threshold: 2,
    });
  });

  it('asks as the round ends with alice and bob in the hall, and both pay a clue to advance', () => {
    const { context, state } = firstActWithBobAt(hall).start();
    const asked = stateAfter(context, state, ...endTheRound);

    const spent = stateAfter(context, asked, answer(spendAtRoundEnd, 'spend'));

    expect(asked.pending.map((decision) => decision.id)).toEqual([spendAtRoundEnd]);
    expect(spent.act.current).toBe(instanceId('second_act'));
    expect(spent.investigators.map((inv) => [inv.id, heldTokens(inv, 'clue')])).toEqual([
      [alice, 0],
      [bob, 0],
    ]);
  });

  it('asks “when the round ends” before a clock gets its 1 doom at the end of the round, which it gets once the act has advanced', () => {
    const clock = instanceId('clock');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        // An agenda hears the round end ahead of the act.
        .withAgenda(
          clock,
          blankAgenda('clock', null, { abilities: [atEndOfRound(placeDoomOnSelf(1))] }),
        )
        .withAct(
          firstAct,
          blankAct('first_act', {
            advance: {
              kind: 'spendCluesAtRoundEnd',
              decision: spendAtRoundEnd,
              on: 'whenRoundEnds',
              clues: fixed(1),
              location: cardCode('hall'),
            },
          }),
        )
        .withAct(instanceId('second_act'), blankAct('second_act'))
        .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();

    expect(table.state.pending.map(({ id }) => id)).toEqual([spendAtRoundEnd]);
    expect(table.board.agenda?.doom).toBe(0);

    table.play(answer(spendAtRoundEnd, 'spend'));
    table.nextPhase();

    expect(table.state.act.current).toBe(instanceId('second_act'));
    expect(table.board.agenda?.doom).toBe(1);
  });

  const mist = instanceId('mist');
  /**
   * The first act lets alice, alone in the hall with `clues` clues, spend 1 clue in the window
   * `on`. The mist, a treachery attached to the hall that came into play after the act, has the
   * forced ability `mistsForced` in the same window.
   */
  const roundEndsInHallWith = (
    clues: number,
    on: 'whenRoundEnds' | 'roundEnds',
    mistsForced: AbilityEffect,
  ) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withAct(
          firstAct,
          blankAct('first_act', {
            advance: {
              kind: 'spendCluesAtRoundEnd',
              decision: spendAtRoundEnd,
              ...(on === 'whenRoundEnds' ? { on } : {}),
              clues: fixed(1),
              location: cardCode('hall'),
            },
          }),
        )
        .withAct(instanceId('second_act'), blankAct('second_act'))
        .withCard(
          mist,
          blankTreachery('mist', { abilities: [{ window: { on }, effects: [mistsForced] }] }),
          attachedTo(hall),
          { faceUp: true },
        )
        .withInvestigator(alice, { locationId: hall, tokens: { clue: clues } })
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    return table;
  };

  it.each<{ moment: string; on: 'whenRoundEnds' | 'roundEnds' }>([
    { moment: '“when the round ends”', on: 'whenRoundEnds' },
    { moment: '“at the end of the round”', on: 'roundEnds' },
  ])('asks $moment after the mist’s forced ability has put 1 doom on the mist', ({ on }) => {
    const table = roundEndsInHallWith(1, on, placeDoomOnSelf(1));

    expect(table.state.pending.map(({ id }) => id)).toEqual([spendAtRoundEnd]);
    expect(table.state.cards[mist]?.tokens.doom).toBe(1);
  });

  it('does not ask once the mist’s forced ability has taken alice’s only clue', () => {
    const table = roundEndsInHallWith(1, 'roundEnds', loseClues(1, eachInvestigator()));

    expect(table.state.pending).toEqual([]);
    expect(table.board.perInvestigator('clues')).toEqual({ alice: 0 });
  });

  it('asks once the mist’s forced ability has given alice her first clue', () => {
    const table = roundEndsInHallWith(0, 'roundEnds', gainClues(1, eachInvestigator()));

    expect(table.state.pending.map(({ id }) => id)).toEqual([spendAtRoundEnd]);
  });

  it('leaves the act and both clues as they are when the lead keeps them', () => {
    const { context, state } = firstActWithBobAt(hall).start();
    const asked = stateAfter(context, state, ...endTheRound);

    const kept = stateAfter(context, asked, answer(spendAtRoundEnd, 'keep'));

    expect(kept.act.current).toBe(firstAct);
    expect(kept.investigators.map((inv) => [inv.id, heldTokens(inv, 'clue')])).toEqual([
      [alice, 1],
      [bob, 1],
    ]);
  });

  it('does not ask with bob in the cellar, as alice alone holds 1 of the 2 clues', () => {
    const table = PlayTable.start(firstActWithBobAt(cellar));

    endTheRound.forEach((command) => table.play(command));

    expect(table.board.act?.advance).toEqual({
      kind: 'spendCluesAtRoundEnd',
      held: 1,
      threshold: 2,
    });
    expect(table.state.pending).toEqual([]);
  });

  it('counts the clues at the night storage, the one in play of the two storage cards the act names', () => {
    const nightStorage = instanceId('night_storage#1');
    const game = newGame()
      .withLocation(nightStorage, blankLocation('night_storage'), { revealed: true })
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: {
            kind: 'spendCluesAtRoundEnd',
            decision: spendAtRoundEnd,
            clues: perInvestigator(1),
            location: [cardCode('day_storage'), cardCode('night_storage')],
          },
        }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alice, { locationId: nightStorage, tokens: { clue: 1 } })
      .withInvestigator(bob, { locationId: nightStorage, tokens: { clue: 1 } })
      .withTurnOf(alice);
    const table = PlayTable.start(game);
    const held = table.board.act?.advance;

    endTheRound.forEach((command) => table.play(command));

    expect(held).toEqual({ kind: 'spendCluesAtRoundEnd', held: 2, threshold: 2 });
    expect(table.state.pending.map((decision) => decision.id)).toEqual([spendAtRoundEnd]);
  });

  it('offers only alice in the hall as payer while bob holds his clue in the cellar', () => {
    const table = PlayTable.start(firstActWithBobAt(cellar));

    expect(table.board.cluePayers(alice, 1, firstAct).map(({ id }) => id)).toEqual([alice]);
  });

  it('rejects bob in the cellar paying for the investigators in the hall', () => {
    const { context, state } = firstActWithBobAt(cellar).start();

    const rejection = rejectionFrom(context, state, {
      type: 'SpendCluesAsGroup',
      amount: perInvestigator(1),
      locationId: hall,
      spend: [
        { investigatorId: alice, amount: 1 },
        { investigatorId: bob, amount: 1 },
      ],
    });

    expect(rejection).toEqual({
      code: 'investigatorNotAtLocation',
      investigatorId: bob,
      locationId: hall,
    });
  });
});

describe('advancing the act by spending clues anywhere at the end of the round', () => {
  const firstAct = instanceId('first_act');
  const spendAnywhere = decisionId('spend_anywhere');
  /** Both turns, then the enemy and upkeep phases, which end the round. */
  const endTheRound: Command[] = [
    { type: 'EndTurn', investigatorId: alice },
    { type: 'StartTurn', investigatorId: bob },
    { type: 'EndTurn', investigatorId: bob },
    { type: 'NextPhase' },
    { type: 'NextPhase' },
  ];
  /**
   * The first act names no location: the investigators anywhere spend 1 clue per investigator as
   * the round ends. Alice holds 1 clue in the hall, bob 1 in the cellar.
   */
  const actWithoutLocation = () =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: {
            kind: 'spendCluesAtRoundEnd',
            decision: spendAnywhere,
            clues: perInvestigator(1),
          },
        }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
      .withInvestigator(bob, { locationId: cellar, tokens: { clue: 1 } })
      .withTurnOf(alice);

  it('counts the clues of alice in the hall and bob in the cellar together', () => {
    const table = PlayTable.start(actWithoutLocation());

    expect(table.board.act?.advance).toEqual({
      kind: 'spendCluesAtRoundEnd',
      held: 2,
      threshold: 2,
    });
  });

  it('asks as the round ends, and alice and bob each pay a clue to advance', () => {
    const { context, state } = actWithoutLocation().start();
    const asked = stateAfter(context, state, ...endTheRound);

    const spent = stateAfter(context, asked, answer(spendAnywhere, 'spend'));

    expect(asked.pending.map((decision) => decision.id)).toEqual([spendAnywhere]);
    expect(spent.act.current).toBe(instanceId('second_act'));
    expect(spent.investigators.map((inv) => [inv.id, heldTokens(inv, 'clue')])).toEqual([
      [alice, 0],
      [bob, 0],
    ]);
  });
});

describe('advancing the act by spending clues at any non-Campsite location at the end of the round', () => {
  const camp = instanceId('camp');
  const jungle = instanceId('jungle');
  const ruins = instanceId('ruins');
  const firstAct = instanceId('first_act');
  const spendAwayFromCamp = decisionId('spend_away_from_camp');
  /** Alice's and bob's turns, then the enemy and upkeep phases, which end the round. */
  const endTheRound = (table: PlayTable) => {
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();
  };
  /**
   * The first act lets investigators at any non-Campsite location spend 1 clue per investigator
   * as the round ends; alice holds `alicesClues` at `aliceAt`, bob `bobsClues` in the ruins.
   */
  const actAwayFromCamp = (aliceAt: InstanceId, alicesClues: number, bobsClues: number) =>
    newGame()
      .withLocation(camp, blankLocation('camp', { traits: [trait('Campsite')] }), {
        revealed: true,
      })
      .withLocation(jungle, blankLocation('jungle'), { revealed: true })
      .withLocation(ruins, blankLocation('ruins'), { revealed: true })
      .withAct(
        firstAct,
        blankAct('first_act', {
          advance: {
            kind: 'spendCluesAtRoundEnd',
            decision: spendAwayFromCamp,
            clues: perInvestigator(1),
            locationWith: { withoutTrait: trait('Campsite') },
          },
        }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alice, { locationId: aliceAt, tokens: { clue: alicesClues } })
      .withInvestigator(bob, { locationId: ruins, tokens: { clue: bobsClues } })
      .withTurnOf(alice);

  it('counts alice in the jungle and bob in the ruins together, asks, and both pay to advance', () => {
    const table = PlayTable.start(actAwayFromCamp(jungle, 1, 1));
    const held = table.board.act?.advance;
    endTheRound(table);

    table.answerDecision(spendAwayFromCamp, 'spend clues');

    expect(held).toEqual({ kind: 'spendCluesAtRoundEnd', held: 2, threshold: 2 });
    expect(table.state.act.current).toBe(instanceId('second_act'));
    expect(table.board.perInvestigator('clues')).toEqual({ alice: 0, bob: 0 });
  });

  it('does not ask while alice holds 5 clues in the camp, as bob alone holds 1 of the 2', () => {
    const table = PlayTable.start(actAwayFromCamp(camp, 5, 1));

    endTheRound(table);

    expect(table.board.act?.advance).toEqual({
      kind: 'spendCluesAtRoundEnd',
      held: 1,
      threshold: 2,
    });
    expect(table.state.pending).toEqual([]);
  });

  it('asks who pays how many as alice in the jungle and bob in the ruins hold 2 clues each for the 2, and each pays 1', () => {
    const table = PlayTable.start(actAwayFromCamp(jungle, 2, 2));
    endTheRound(table);
    const splitsClues = table.board.decisions[0]?.splitsClues;

    table.play({
      ...answer(spendAwayFromCamp, 'spend'),
      spend: [
        { investigatorId: alice, amount: 1 },
        { investigatorId: bob, amount: 1 },
      ],
    });

    expect(splitsClues).toEqual({ 'spend clues': 2 });
    expect(table.state.act.current).toBe(instanceId('second_act'));
    expect(table.board.perInvestigator('clues')).toEqual({ alice: 1, bob: 1 });
  });

  it('offers only bob in the ruins as payer while alice holds 5 clues in the camp', () => {
    const table = PlayTable.start(actAwayFromCamp(camp, 5, 2));

    const payers = table.board.cluePayers(alice, 2, firstAct);

    expect(payers.map(({ id, pays }) => ({ id, pays }))).toEqual([{ id: bob, pays: 2 }]);
  });

  it('rejects alice in the camp paying for bob in the ruins', () => {
    const { context, state } = actAwayFromCamp(camp, 5, 1).start();

    const rejection = rejectionFrom(context, state, {
      type: 'SpendCluesAsGroup',
      amount: perInvestigator(1),
      locationWith: { withoutTrait: trait('Campsite') },
      spend: [
        { investigatorId: alice, amount: 1 },
        { investigatorId: bob, amount: 1 },
      ],
    });

    expect(rejection).toEqual({ code: 'cannotPayCluesFromHere', investigatorId: alice });
  });
});

describe('the card a deferred step came from', () => {
  const library = instanceId('library');
  const choiceId = decisionId('library.choice');
  /** The library's actions: "Draw 2 cards", and "You must either draw 1 card or take 1 horror". */
  const aliceInTheLibrary = newGame()
    .withLocation(
      library,
      blankLocation('library', {
        actions: [
          { effects: [drawCards(2)] },
          {
            effects: [
              youMustEither(choiceId, 'library.prompt', [
                { id: 'draw', label: 'library.draw', effects: [drawCards(1)] },
                { id: 'horror', label: 'library.horror', effects: [direct(takeHorror(1))] },
              ]),
            ],
          },
        ],
      }),
      { revealed: true },
    )
    .withInvestigator(alice, { locationId: library })
    .withTurnOf(alice);

  const drawnFromLibrary = (amount: number) => ({
    type: 'CommandDeferred',
    command: {
      type: 'DrawCards',
      investigatorId: alice,
      amount,
      source: { cardId: library, window: 'action' },
    },
  });

  it('names the library on the draw its action asks for', () => {
    const { context, state } = aliceInTheLibrary.start();

    const { events } = execute(context, state, useCardAction(alice, library, 0));

    expect(events).toContainEqual(drawnFromLibrary(2));
  });

  it('names the library on the draw alice picks as an option of its choice', () => {
    const { context, state } = aliceInTheLibrary.start();
    const asked = stateAfter(context, state, useCardAction(alice, library, 1));

    const { events } = execute(context, asked, answer(choiceId, 'draw'));

    expect(events).toContainEqual(drawnFromLibrary(1));
  });
});

describe('hand and deck card costs', () => {
  it.each<{ cost: 'handCards' | 'deckCards'; left: 'DiscardFromHand' | 'DiscardFromDeck' }>([
    { cost: 'handCards', left: 'DiscardFromHand' },
    { cost: 'deckCards', left: 'DiscardFromDeck' },
  ])('leaves alice’s $left of 4 cards to the players and still scares her', ({ cost, left }) => {
    const { context, state } = newGame()
      .withLocation(
        hall,
        blankLocation('hall', {
          actions: [{ ...scareAction, cost: { spend: cost, amount: 4 } }],
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();

    const { state: after, events } = execute(context, state, useCardAction(alice, hall));

    expect(events).toContainEqual({
      type: 'CommandDeferred',
      command: {
        type: left,
        investigatorId: alice,
        amount: 4,
        source: { cardId: hall, window: 'action' },
      },
    });
    expect(tokensOf(after, alice)).toMatchObject({ horror: 1 });
  });
});

describe('group clue costs', () => {
  /**
   * Alice in the hall on her turn with `aliceClues`, bob in the cellar with `bobClues`; the hall's
   * action scares its taker for 2 clues per investigator, paid as a group: 4 clues for the two.
   */
  const groupWith = (aliceClues: number, bobClues: number) =>
    newGame()
      .withLocation(
        hall,
        blankLocation('hall', {
          actions: [{ ...scareAction, cost: { spend: 'groupClues', amount: perInvestigator(2) } }],
        }),
        { revealed: true },
      )
      .withLocation(cellar, blankLocation('cellar'))
      .withInvestigator(alice, { locationId: hall, tokens: { clue: aliceClues } })
      .withInvestigator(bob, { locationId: cellar, tokens: { clue: bobClues } })
      .withTurnOf(alice);

  it('takes the 4 clues from alice and bob as they name them, bob paying from the cellar', () => {
    const { context, state } = groupWith(3, 3).start();

    const after = stateAfter(context, state, {
      ...useCardAction(alice, hall),
      spend: [
        { investigatorId: alice, amount: 1 },
        { investigatorId: bob, amount: 3 },
      ],
    });

    expect(tokensOf(after, alice)).toMatchObject({ clue: 2, horror: 1 });
    expect(tokensOf(after, bob)).toMatchObject({ clue: 0 });
  });

  it('takes all of alice’s 1 clue and 3 of bob’s 5 when nobody names the payers', () => {
    const { context, state } = groupWith(1, 5).start();

    const after = stateAfter(context, state, useCardAction(alice, hall));

    expect(tokensOf(after, alice)).toMatchObject({ clue: 0 });
    expect(tokensOf(after, bob)).toMatchObject({ clue: 2 });
  });

  it('takes 3 of bob’s 3 first and alice’s 1 when bob, in the second seat, takes it', () => {
    const { context, state } = newGame()
      .withLocation(
        hall,
        blankLocation('hall', {
          actions: [{ ...scareAction, cost: { spend: 'groupClues', amount: perInvestigator(2) } }],
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 3 } })
      .withInvestigator(bob, { locationId: hall, tokens: { clue: 3 } })
      .withTurnOf(bob)
      .start();

    const after = stateAfter(context, state, useCardAction(bob, hall));

    expect(tokensOf(after, bob)).toMatchObject({ clue: 0, horror: 1 });
    expect(tokensOf(after, alice)).toMatchObject({ clue: 2 });
  });

  it('neither offers nor accepts the action while the group holds only 3 clues', () => {
    const table = PlayTable.start(groupWith(1, 2));

    expect(table.board.cardActions(alice)).toEqual([]);
    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, hall))).toMatchObject({
      code: 'cardActionCostUnpaid',
    });
  });

  it('rejects payers whose clues add up to 3 of the 4', () => {
    const { context, state } = groupWith(3, 3).start();

    expect(
      rejectionFrom(context, state, {
        ...useCardAction(alice, hall),
        spend: [{ investigatorId: bob, amount: 3 }],
      }),
    ).toEqual({ code: 'wrongClueTotal', required: 4, spent: 3 });
  });

  it('rejects named payers for an action whose cost alice pays alone', () => {
    const { context, state } = newGame()
      .withLocation(
        hall,
        blankLocation('hall', {
          actions: [{ ...scareAction, cost: { spend: 'clues', amount: 1 } }],
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
      .withTurnOf(alice)
      .start();

    expect(
      rejectionFrom(context, state, {
        ...useCardAction(alice, hall),
        spend: [{ investigatorId: alice, amount: 1 }],
      }),
    ).toEqual({ code: 'noGroupCost' });
  });
});

describe('the agenda’s explore action', () => {
  const camp = instanceId('expedition_camp');
  const agenda = instanceId('expedition_into_the_wild');
  const riverCanyon = instanceId('river_canyon');
  /**
   * Alice's turn at the Expedition Camp (square, connecting to circle), the current agenda
   * printing "[action]: Explore.", and the River Canyon (circle) on top of the exploration deck.
   */
  const aliceAtCampWithTheAgenda = newGame()
    .withLocation(
      camp,
      blankLocation('expedition_camp', { symbol: 'square', connectsTo: ['circle'] }),
      { revealed: true },
    )
    .withInvestigator(alice, { locationId: camp })
    .withScenarioDecks([explorationDeck])
    .withAgenda(
      agenda,
      blankAgenda('expedition_into_the_wild', null, { actions: [exploreAction()] }),
    )
    .withCard(
      riverCanyon,
      blankLocation('river_canyon', { symbol: 'circle', connectsTo: ['square'] }),
      scenarioDeck(explorationDeck),
    )
    .withTurnOf(alice);

  it('sets the River Canyon aside for alice, who took it, to move to', () => {
    const { context, state } = aliceAtCampWithTheAgenda.start();

    const after = stateAfter(context, state, useCardAction(alice, agenda));

    expect(after.cards[riverCanyon]).toMatchObject({ zone: setAside, exploredBy: alice });
  });

  it('offers alice the action as one that explores the exploration deck', () => {
    const table = PlayTable.start(aliceAtCampWithTheAgenda);

    expect(table.board.cardActions(alice)).toEqual([
      { cardId: agenda, action: 0, explores: explorationDeck, card: 'expedition_into_the_wild' },
    ]);
  });

  it('offers the same action by two names of their own, unnumbered, the plain one beside them too', () => {
    const table = PlayTable.start(
      aliceAtCampWithTheAgenda.withAct(
        instanceId('passages'),
        blankAct('passages', {
          actions: [
            exploreAction(),
            { ...exploreAction(), label: 'with binoculars' },
            { ...exploreAction(), label: 'without binoculars', actions: 2 },
          ],
        }),
      ),
    );

    expect(
      table.board.cardActions(alice).filter(({ cardId }) => cardId === instanceId('passages')),
    ).toEqual([
      { cardId: 'passages', action: 0, explores: explorationDeck, card: 'passages' },
      {
        cardId: 'passages',
        action: 1,
        label: 'with binoculars',
        explores: explorationDeck,
        card: 'passages',
      },
      {
        cardId: 'passages',
        action: 2,
        actions: 2,
        label: 'without binoculars',
        explores: explorationDeck,
        card: 'passages',
      },
    ]);
  });

  it('offers alice no explore action while a treachery attached to the camp forbids exploring there', () => {
    /** "You cannot explore at attached location." */
    const brush = blankTreachery('brush', { restrictions: [{ cannot: 'explore', of: 'host' }] });
    const table = PlayTable.start(
      aliceAtCampWithTheAgenda.withCard(instanceId('brush'), brush, {
        kind: 'attachedTo',
        hostId: camp,
      }),
    );

    expect(table.board.cardActions(alice)).toEqual([]);
  });

  it('offers alice no explore action while a treachery in her threat area forbids her to explore', () => {
    /** "You cannot move or explore." */
    const lost = blankTreachery('lost', {
      restrictions: [{ cannot: ['move', 'explore'], what: 'self', of: 'threatArea' }],
    });
    const table = PlayTable.start(
      aliceAtCampWithTheAgenda.withCard(instanceId('lost'), lost, threatAreaOf(alice)),
    );

    expect(table.board.cardActions(alice)).toEqual([]);
  });

  it('provokes an attack of opportunity from the ghoul engaged with alice before she explores', () => {
    const { context, state } = aliceAtCampWithTheAgenda
      .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
      .start();

    const after = stateAfter(context, state, useCardAction(alice, agenda));

    expect(after.pending).toMatchObject([{ id: `attackOfOpportunity:${ghoul}` }]);
    expect(after.cards[riverCanyon]?.zone).toEqual(scenarioDeck(explorationDeck));
  });
});

describe('an action once 3 tablet tokens are in the chaos bag or sealed on cards', () => {
  /** "[action] If there are at least 3 [tablet] tokens in the chaos bag or sealed on cards in play: Take 1 horror." */
  const tabletAction: CardAction = {
    ...scareAction,
    condition: { kind: 'valueOf', value: chaosTokensInBagOrSealed('tablet'), min: 3 },
  };
  /** Alice's turn in the hall with that action, the chaos bag holding `chaosBag`. */
  const aliceWithBag = (chaosBag: readonly ChaosToken[]) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall', { actions: [tabletAction] }), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice)
        .withChaosBag([...chaosBag]),
    );

  it('is open to alice with 3 tablets in the bag', () => {
    const table = aliceWithBag(['tablet', 'tablet', 'tablet', 'cultist']);

    table.useCardAction(alice, hall);

    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 1 });
  });

  it('counts a tablet sealed on alice with the 2 left in the bag', () => {
    const table = aliceWithBag(['tablet', 'tablet', 'tablet']);
    table.play({ type: 'SealChaosToken', token: 'tablet', investigatorId: alice });

    table.useCardAction(alice, hall);

    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 1 });
  });

  it('is refused with 2 tablets and 2 cultists in the bag', () => {
    const table = aliceWithBag(['tablet', 'tablet', 'cultist', 'cultist']);

    expect(rejectionFrom(table.ctx, table.state, useCardAction(alice, hall))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });
});

describe('an action that discovers all clues of the hall and draws that many cards', () => {
  /** "[action]: Discover all of the clues on the hall and draw that many cards." */
  const emptyTheHall: CardAction = {
    effects: [amountForEach(tokensOn(self(), 'clue'), discoverClues(1, self()), drawCards(1))],
  };
  /** Alice's turn in the hall with that action and `clues` clues on it. */
  const aliceAtClues = (clues: number) =>
    newGame()
      .withLocation(hall, blankLocation('hall', { actions: [emptyTheHall] }), {
        revealed: true,
        clues,
      })
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();

  it('gives alice its 3 clues and hands her one draw of 3 cards, counted before the clues left', () => {
    const { context, state } = aliceAtClues(3);

    const { state: after, events } = execute(context, state, useCardAction(alice, hall));

    expect(tokensOf(after, alice).clue).toBe(3);
    expect(cluesAndDoomOn(after, hall).clue).toBe(0);
    expect(deferredCommands(events)).toEqual([
      expect.objectContaining({ type: 'DrawCards', investigatorId: alice, amount: 3 }),
    ]);
  });

  it('is refused with no clue on the hall, as it would change nothing', () => {
    const { context, state } = aliceAtClues(0);

    expect(rejectionFrom(context, state, useCardAction(alice, hall))).toMatchObject({
      code: 'changesNothing',
    });
  });
});

describe('an investigate action that does something instead of discovering clues', () => {
  /**
   * Alice in the hall, which has shroud 3, holds 2 clues and whose action is "Investigate. If you succeed,
   * instead of discovering clues, gain 2 resources"; alice holds no resources and is in her turn
   * after taking it.
   */
  function aliceInvestigatesTheHall(): PlayTable {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          hall,
          blankLocation('hall', {
            shroud: 3,
            actions: [{ effects: [investigateInstead(gainResources(2))] }],
          }),
          { revealed: true, clues: 2 },
        )
        .withInvestigator(alice, { locationId: hall, tokens: { resource: 0 } }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.useCardAction(alice, byName('hall'));
    return table;
  }

  it('gives alice 2 resources and leaves both clues in the hall when she passes', () => {
    const table = aliceInvestigatesTheHall();

    table.resolveTest('pass', { for: alice });

    expect(tokensOf(table.state, alice)).toMatchObject({ clue: 0, resource: 2 });
    expect(cluesAndDoomOn(table.state, hall).clue).toBe(2);
  });

  it('gives alice nothing when she fails', () => {
    const table = aliceInvestigatesTheHall();

    table.resolveTest('fail', { for: alice });

    expect(tokensOf(table.state, alice)).toMatchObject({ clue: 0, resource: 0 });
  });

  it("tests alice's intellect against the hall's shroud as an investigation", () => {
    const table = aliceInvestigatesTheHall();

    expect(table.state.pending).toEqual([
      expect.objectContaining({
        prompt: 'decision.investigate',
        subject: hall,
        skillTest: { skill: 'intellect', difficulty: 3, action: 'investigate' },
      }),
    ]);
  });

  it('takes only the card action from her 3, no second action for the investigation', () => {
    const table = aliceInvestigatesTheHall();

    expect(investigatorOf(table.state, alice).actionsRemaining).toBe(2);
  });
});

describe('A card action with the Evade designator', () => {
  const serpent = instanceId('serpent');
  /** "[action]: Evade. You automatically evade the serpent and gain 1 resource." */
  const slipAway: CardAction = {
    designator: 'evade',
    effects: [evadeAutomatically(self()), gainResources(1, you())],
  };
  /** Alice and bob in the hall on alice's turn, the serpent in `zone`. */
  const aliceAndTheSerpent = (zone: Zone, stats: Partial<CardStats> = {}) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(serpent, blankEnemy('serpent', { actions: [slipAway], ...stats }), zone)
      .withTurnOf(alice);

  it.each<{ where: string; zone: Zone; stats?: Partial<CardStats>; offered: boolean }>([
    { where: 'engaged with alice', zone: engagedWith(alice), offered: true },
    { where: 'engaged with bob beside her', zone: engagedWith(bob), offered: false },
    {
      where: 'aloof and engaged with nobody',
      zone: atLocation(hall),
      stats: { keywords: [{ name: 'aloof' }] },
      offered: false,
    },
    {
      where: 'massive at her location',
      zone: atLocation(hall),
      stats: { keywords: [{ name: 'massive' }] },
      offered: true,
    },
    {
      where: 'engaged with alice, but impossible to evade',
      zone: engagedWith(alice),
      stats: { restrictions: [{ cannot: 'beEvaded', of: 'self' }] },
      offered: false,
    },
  ])('is offered to alice, on a serpent $where: $offered', ({ zone, stats, offered }) => {
    const table = PlayTable.start(aliceAndTheSerpent(zone, stats));

    expect(table.board.cardAction(alice, serpent, 0) !== undefined).toBe(offered);
  });

  it('evades the serpent for 1 action, the ghoul engaged with alice making no attack of opportunity', () => {
    const table = PlayTable.start(
      aliceAndTheSerpent(engagedWith(alice)).withCard(
        ghoul,
        blankEnemy('ghoul', { damage: 1 }),
        engagedWith(alice),
      ),
    );

    table.useCardAction(alice, serpent);

    expect(table.state.cards[serpent]).toMatchObject({ zone: atLocation(hall), exhausted: true });
    expect(table.board.investigator(alice)).toMatchObject({ damage: 0, actions: 2 });
    expect(table.state.pending).toEqual([]);
  });

  it('costs alice 2 actions while her first evade of the round costs 1 more, and is that evade', () => {
    const table = PlayTable.start(
      aliceAndTheSerpent(engagedWith(alice)).withCard(
        instanceId('frozen'),
        blankTreachery('frozen', {
          modifiers: [
            {
              value: 'actionCost',
              of: 'threatArea',
              actions: ['evade'],
              limit: { per: 'round' },
              by: 1,
            },
          ],
        }),
        threatAreaOf(alice),
      ),
    );
    expect(table.board.cardAction(alice, serpent, 0)).toMatchObject({ actions: 2 });

    table.useCardAction(alice, serpent);

    expect(table.board.investigator(alice).actions).toBe(1);
    expect(table.board.actionCost(alice, 'evade')).toBe(1);
  });

  it('can turn the evaded serpent’s 2 damage on the ghoul', () => {
    const turnOnTheGhoul: CardAction = {
      designator: 'evade',
      effects: [
        evadeAutomatically(self()),
        timesValueOf(enemyValueOf(self(), 'damage'), dealDamageTo(onlyCopy(cardCode('ghoul')), 1)),
      ],
    };
    const table = PlayTable.start(
      aliceAndTheSerpent(engagedWith(alice), { damage: 2, actions: [turnOnTheGhoul] }).withCard(
        ghoul,
        blankEnemy('ghoul', { health: fixed(3) }),
        engagedWith(bob),
      ),
    );

    table.useCardAction(alice, serpent);

    expect(table.state.cards[ghoul]?.tokens).toEqual({ damage: 2 });
  });
});

describe('A card action with the Draw designator, on the act during alice’s turn', () => {
  const studies = instanceId('studies');
  /** "[action]: Draw. Draw 2 cards instead of 1." */
  const drawTwo: CardAction = { designator: 'draw', effects: [drawCards(2)] };
  const aliceUnderTheAct = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withAct(studies, blankAct('studies', { actions: [drawTwo] }))
    .withTurnOf(alice);

  it('has alice draw 2 cards after the attack of opportunity of the ghoul engaged with her', () => {
    const table = PlayTable.start(
      aliceUnderTheAct.withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice)),
    );

    table.useCardAction(alice, studies);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${ghoul}`]);
    expect(deferredCommands(table.events)).toEqual([]);

    table.takeAttackOfOpportunity(ghoul);

    expect(table.board.investigator(alice)).toMatchObject({ damage: 1, actions: 2 });
    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DrawCards', investigatorId: alice, amount: 2 },
    ]);
  });

  it('is refused to alice, and not offered, while she cannot take draw actions', () => {
    const interrogations = instanceId('interrogations');
    const table = PlayTable.start(
      aliceUnderTheAct.withCard(
        interrogations,
        blankTreachery('interrogations', {
          restrictions: [{ cannot: ['draw'], what: 'actions', of: 'threatArea' }],
        }),
        threatAreaOf(alice),
      ),
    );

    expect(table.board.cardAction(alice, studies, 0)).toBeUndefined();
    expect(rejectionOf(() => table.useCardAction(alice, studies))).toEqual({
      code: 'restrictedFor',
      cannot: 'draw',
      what: 'actions',
      investigatorId: alice,
      cardId: interrogations,
    });
  });

  it('costs alice 2 actions while her first draw of the round costs 1 more, and is that draw', () => {
    const table = PlayTable.start(
      aliceUnderTheAct.withCard(
        instanceId('drained'),
        blankTreachery('drained', {
          modifiers: [
            {
              value: 'actionCost',
              of: 'threatArea',
              actions: ['draw'],
              limit: { per: 'round' },
              by: 1,
            },
          ],
        }),
        threatAreaOf(alice),
      ),
    );
    expect(table.board.cardAction(alice, studies, 0)).toMatchObject({ actions: 2 });

    table.useCardAction(alice, studies);

    expect(table.board.investigator(alice).actions).toBe(1);
    expect(table.board.actionCost(alice, 'draw')).toBe(1);
  });
});

describe('A card action of an enemy that must be ready and engaged with you', () => {
  const [scholar, otherScholar] = [instanceId('scholar'), instanceId('other_scholar')];
  const parley: CardAction = {
    designator: 'parley',
    condition: thereAre(eachEnemy({ itself: true, ready: true, engagedWith: you() }), { min: 1 }),
    effects: [gainResources(1, you())],
  };
  const scholarCard = blankEnemy('scholar', { actions: [parley] });

  it.each<{ where: string; zone: Zone; exhausted?: true; offered: boolean }>([
    { where: 'ready and engaged with her', zone: engagedWith(alice), offered: true },
    {
      where: 'exhausted and engaged with her',
      zone: engagedWith(alice),
      exhausted: true,
      offered: false,
    },
    { where: 'ready and engaged with bob beside her', zone: engagedWith(bob), offered: false },
  ])(
    'is offered to alice, another scholar engaged with her, on a scholar $where: $offered',
    ({ zone, exhausted, offered }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withInvestigator(bob, { locationId: hall })
          .withCard(scholar, scholarCard, zone)
          .withCard(otherScholar, scholarCard, engagedWith(alice))
          .withTurnOf(alice),
      );

      if (exhausted) table.play({ type: 'ExhaustCard', cardId: scholar });

      expect(table.board.cardAction(alice, scholar, 0) !== undefined).toBe(offered);
    },
  );
});
