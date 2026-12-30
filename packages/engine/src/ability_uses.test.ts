import { describe, expect, it } from 'vitest';
import {
  afterEntering,
  afterTokensPlaced,
  atEndOfRound,
  blankLocation,
  blankTreachery,
  discardSelf,
  encounterDiscard,
  direct,
  forEachInvestigator,
  heal,
  instanceId,
  investigatorId,
  mapId,
  limited,
  newGame,
  nextToDeck,
  placeDoomOnSelf,
  PlayTable,
  takeHorror,
  type UsageLimit,
} from './index';

describe('a forced ability with a limit', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const hall = instanceId('hall');
  const attic = instanceId('attic');
  /** "Forced – After you enter the attic: Take 1 horror.", fired no more often than `limit` allows. */
  const atticWith = (limit: UsageLimit) =>
    blankLocation('attic', { abilities: [limited(afterEntering(direct(takeHorror(1))), limit)] });
  /** Alice and bob in the hall next to the attic, whose forced ability has `limit`; alice's turn in round 1. */
  const bothInHallNextTo = (limit: UsageLimit) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(attic, atticWith(limit), { revealed: true })
        .withConnection(hall, attic)
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    return table;
  };

  it('fires only the first time alice enters the attic in a round with a limit once per round', () => {
    const table = bothInHallNextTo({ per: 'round' });
    table.moveTo(alice, attic);
    table.moveTo(alice, hall);

    table.moveTo(alice, attic);

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('fires again for alice after the attic has left play and come back', () => {
    const table = bothInHallNextTo({ per: 'game' });
    table.moveTo(alice, attic);

    table.play({
      type: 'RemoveLocation',
      locationId: attic,
      moveTo: hall,
      to: { kind: 'setAside' },
    });
    table.play({ type: 'PutLocationIntoPlay', locationId: attic, mapId: mapId('main') });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: attic,
      ignoreConnections: true,
    });

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it.each([
    { limit: { per: 'round' } as const, bobsHorror: 1 },
    { limit: { per: 'round', group: true } as const, bobsHorror: 0 },
  ])(
    'counts alice’s entry against bob only for a group limit: bob takes $bobsHorror horror',
    ({ limit, bobsHorror }) => {
      const table = bothInHallNextTo(limit);
      table.moveTo(alice, attic);
      table.endTurn(alice);
      table.startTurn(bob);

      table.moveTo(bob, attic);

      expect(table.board.investigator(bob).horror).toBe(bobsHorror);
    },
  );

  it('fires again for alice in the next round with a limit once per round', () => {
    const table = bothInHallNextTo({ per: 'round' });
    table.moveTo(alice, attic);
    table.moveTo(alice, hall);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.startTurn(alice);

    table.moveTo(alice, attic);

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it('fires once per game however many investigators it repeats for', () => {
    /** "Forced – At the end of the round: Each investigator takes 1 horror. (Limit once per game.)" */
    const hauntedHall = blankLocation('haunted_hall', {
      abilities: [
        limited(forEachInvestigator(atEndOfRound(direct(takeHorror(1)))), { per: 'game' }),
      ],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, hauntedHall, { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();

    expect(table.board.investigator(alice).horror).toBe(1);
    expect(table.board.investigator(bob).horror).toBe(1);
  });

  it('records a firing that names no investigator, so a limit once per game stops the next', () => {
    /** "Forced – At the end of the round: Place 1 doom on the vault. (Limit once per game.)" */
    const vault = blankLocation('vault', {
      abilities: [limited(atEndOfRound(placeDoomOnSelf(1)), { per: 'game' })],
    });
    const vaultId = instanceId('vault');
    const table = PlayTable.start(
      newGame()
        .withLocation(vaultId, vault, { revealed: true })
        .withInvestigator(alice, { locationId: vaultId }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);

    table.nextPhase();
    table.nextPhase();

    expect(table.state.cards[vaultId]?.tokens.doom).toBe(1);
  });
});

describe('a limited forced ability that would change nothing', () => {
  const alice = investigatorId('alice');
  const hall = instanceId('hall');
  const chapel = instanceId('chapel');
  /** "Forced – After you enter the chapel: Heal 1 horror. (Limit once per round.)" */
  const chapelCard = blankLocation('chapel', {
    abilities: [limited(afterEntering(heal('horror', 1)), { per: 'round' })],
  });

  it('uses none of its limit while alice has no horror, so it heals her on her next entry', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(chapel, chapelCard, { revealed: true })
        .withConnection(hall, chapel)
        .withInvestigator(alice, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.moveTo(alice, chapel);
    table.moveTo(alice, hall);
    table.takeHorror(alice, 1);

    table.moveTo(alice, chapel);

    expect(table.board.investigator(alice).horror).toBe(0);
  });

  it('records its use before it looks ahead, so one that places doom on itself places it once', () => {
    /**
     * "Forced – At the end of the round: Place 1 doom on the shrine." and "Forced – After doom is
     * placed on the shrine: Place 1 doom on it. (Limit once per round.)"
     */
    const shrine = instanceId('shrine');
    const table = PlayTable.start(
      newGame()
        .withLocation(
          shrine,
          blankLocation('shrine', {
            abilities: [
              atEndOfRound(placeDoomOnSelf(1)),
              limited(afterTokensPlaced('doom', placeDoomOnSelf(1)), { per: 'round' }),
            ],
          }),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: shrine }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();

    expect(table.state.cards[shrine]?.tokens.doom).toBe(2);
  });
});

describe('a forced ability limited for all copies of its card (Max)', () => {
  const alice = investigatorId('alice');
  const hall = instanceId('hall');
  const firstDark = instanceId('first_dark');
  const secondDark = instanceId('second_dark');
  /** Like Deep Dark: "Forced – At the end of the round: Discard 1 copy of this card from play. (Max once per round.)" */
  const darkCard = blankTreachery('dark', {
    abilities: [limited(atEndOfRound(discardSelf()), { per: 'round', max: true })],
  });
  /** Two copies of the dark card next to the agenda deck, after alice ended her turn in the hall in round 1. */
  const twoCopiesInPlay = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(firstDark, darkCard, nextToDeck('agenda'))
        .withCard(secondDark, darkCard, nextToDeck('agenda')),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    return table;
  };

  it('still counts the use of a copy that has left play: alice takes no horror in the second attic', () => {
    const firstAttic = instanceId('first_attic');
    const secondAttic = instanceId('second_attic');
    /** "Forced – After you enter the attic: Take 1 horror. (Max once per game.)" */
    const atticCard = blankLocation('attic', {
      abilities: [limited(afterEntering(direct(takeHorror(1))), { per: 'game', max: true })],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(firstAttic, atticCard, { revealed: true })
        .withLocation(secondAttic, atticCard, { revealed: true })
        .withConnection(hall, firstAttic)
        .withConnection(hall, secondAttic)
        .withInvestigator(alice, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.moveTo(alice, firstAttic);
    table.play({ type: 'RemoveLocation', locationId: firstAttic, moveTo: hall });

    table.moveTo(alice, secondAttic);

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('discards only the first copy as the first round ends', () => {
    const table = twoCopiesInPlay();

    table.nextPhase();
    table.nextPhase();

    expect([table.state.cards[firstDark]?.zone, table.state.cards[secondDark]?.zone]).toEqual([
      encounterDiscard,
      nextToDeck('agenda'),
    ]);
  });
});
