import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAgenda,
  blankLocation,
  blankTreachery,
  byName,
  encounterDeck,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
  victoryDisplay,
  type CardStats,
  type Zone,
} from '@arkham/engine';
import { cardIn, rejectionOf } from '@arkham/engine/test/utils';
import { returnToTheMidnightMasksCards } from './cards';

/** The card with `code` in the scenario's card data. */
const cardOf = (code: string): CardStats => cardIn(returnToTheMidnightMasksCards, code);

const alice = investigatorId('alice');

describe('Return to the Midnight Masks card data', () => {
  it.each([
    { code: '50027', name: 'Easttown', symbol: 'moon' },
    { code: '50028', name: 'Northside', symbol: 't' },
    { code: '50029', name: 'Miskatonic University', symbol: 'diamond' },
    { code: '50030', name: 'Rivertown', symbol: 'circle' },
  ])('gives the Return to $name its printed connection symbol, the $symbol', ({ code, symbol }) => {
    expect(cardOf(code).symbol).toBe(symbol);
  });

  // The ArkhamDB check skips Narôgath: ArkhamDB lists it only as the agenda's linked side.
  it('gives Narôgath, the reverse side of the new first agenda, its keywords and health', () => {
    expect(cardOf('50026b')).toMatchObject({
      name: 'Narôgath',
      health: { fixed: 4, perInvestigator: 3 },
      keywords: [
        { name: 'spawn', detail: 'Engaged with prey' },
        { name: 'prey', detail: 'Nearest to another Cultist enemy' },
        { name: 'hunter' },
      ],
    });
  });
});

describe('Return to the Midnight Masks locations', () => {
  const northside = instanceId('northside');
  const graveyard = instanceId('graveyard');
  const university = instanceId('miskatonic_university');

  it('moves alice from the Return to Northside to an Arkham location, once per game', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(northside, cardOf('50028'), { revealed: true })
        .withLocation(graveyard, blankLocation('graveyard', { traits: [trait('Arkham')] }), {
          revealed: true,
        })
        .withConnection(northside, graveyard)
        .withInvestigator(alice, { locationId: northside })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, northside);
    expect(table.board.perInvestigator('at')).toEqual({ alice: 'graveyard' });
    table.moveTo(alice, byName('Northside'), { free: true });

    expect(rejectionOf(() => table.useCardAction(alice, northside))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('gives alice 1 clue for 2 horror at the Return to Miskatonic University', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(university, cardOf('50029'), { revealed: true })
        .withInvestigator(alice, { locationId: university })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, university);
    table.takeWounds(alice);

    expect(table.board.investigator(alice)).toMatchObject({ horror: 2, clues: 1 });
  });
});

describe('Return Cult of Umôrdhoth', () => {
  const rivertown = instanceId('rivertown');
  const agenda = instanceId('agenda');
  const jeremiah = instanceId('jeremiah_pierce');
  const alma = instanceId('alma_hill');

  it('adds Jeremiah Pierce to the victory display and places 2 doom when alice fails by 2', () => {
    const table = PlayTable.start(
      newGame()
        .withAgenda(agenda, blankAgenda('agenda', fixed(10)))
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(jeremiah, cardOf('50044'), atLocation(rivertown))
        .withInvestigator(alice, { locationId: rivertown })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, jeremiah);
    table.resolveTest({ failedBy: 2 }, { for: alice });

    expect(table.state.cards[jeremiah]?.zone).toEqual(victoryDisplay);
    expect(table.board.agenda?.doom).toBe(2);
  });

  it('advances the agenda when the doom alice fails Jeremiah Pierce by reaches its threshold', () => {
    const table = PlayTable.start(
      newGame()
        .withAgenda(agenda, blankAgenda('agenda', fixed(2)))
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(jeremiah, cardOf('50044'), atLocation(rivertown))
        .withInvestigator(alice, { locationId: rivertown })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, jeremiah);
    table.resolveTest({ failedBy: 2 }, { for: alice });

    expect(table.board.agenda?.doom).toBe(2);
    expect(table.state.pending.map((decision) => decision.id)).toEqual(['advanceAgenda:agenda']);
  });

  it('adds Alma Hill to the victory display, leaving her 3 encounter draws to the players', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(alma, cardOf('50046'), atLocation(rivertown))
        .withCard(instanceId('first_curse'), blankTreachery('first_curse'), encounterDeck)
        .withInvestigator(alice, { locationId: rivertown })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, alma);

    expect(table.state.cards[alma]?.zone).toEqual(victoryDisplay);
    expect(table.board.namesIn(encounterDeck)).toEqual(['first_curse']);
  });
});

describe('Narôgath', () => {
  const rivertown = instanceId('rivertown');
  const easttown = instanceId('easttown');
  const southside = instanceId('southside');
  const narogath = instanceId('narogath');
  const jeremiah = instanceId('jeremiah_pierce');

  /**
   * Rivertown – Easttown – Southside in a row, Narôgath at Rivertown (or engaged with alice there),
   * Jeremiah Pierce with alice.
   */
  const streetsWithNarogath = (
    aliceAt: typeof rivertown,
    narogathIn: Zone = atLocation(rivertown),
  ) =>
    newGame()
      .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
      .withLocation(easttown, blankLocation('easttown'), { revealed: true })
      .withLocation(southside, blankLocation('southside'), { revealed: true })
      .withConnection(rivertown, easttown)
      .withConnection(easttown, southside)
      .withCard(narogath, cardOf('50026b'), narogathIn)
      .withCard(jeremiah, cardOf('50044'), atLocation(aliceAt))
      .withInvestigator(alice, { locationId: aliceAt })
      .withTurnOf(alice);

  it.each([
    { where: "at Narôgath's location", aliceAt: rivertown },
    { where: 'at a location connecting to it', aliceAt: easttown },
  ])('keeps alice from parleying with Jeremiah Pierce $where', ({ aliceAt }) => {
    const table = PlayTable.start(streetsWithNarogath(aliceAt));

    expect(table.board.investigator(alice).forbidden).toEqual({ actions: ['parley'] });
    expect(table.board.cardActions(alice)).toEqual([]);
    expect(rejectionOf(() => table.useCardAction(alice, jeremiah))).toMatchObject({
      code: 'restrictedFor',
      cannot: 'parley',
      what: 'actions',
    });
  });

  it('lets alice parley with Jeremiah Pierce two locations away from Narôgath', () => {
    const table = PlayTable.start(streetsWithNarogath(southside));

    table.useCardAction(alice, jeremiah);
    table.resolveTest('pass', { for: alice });

    expect(table.state.cards[jeremiah]?.zone).toEqual(victoryDisplay);
  });

  it('lets alice parley once she has evaded Narôgath and it is exhausted', () => {
    const table = PlayTable.start(streetsWithNarogath(rivertown, engagedWith(alice)));
    expect(table.board.cardActions(alice)).toEqual([]);

    table.evade(alice, narogath);

    expect(table.board.cardActions(alice).map(({ card }) => card)).toEqual(['Jeremiah Pierce']);
  });
});

describe("The Devourer's Cult", () => {
  it('places 1 doom on the Corpse-Taker as the mythos phase of round 2 ends', () => {
    const rivertown = instanceId('rivertown');
    const graveyard = instanceId('graveyard');
    const corpseTaker = instanceId('corpse_taker');
    // The Corpse-Taker waits at the Graveyard, away from alice, so it attacks nobody.
    const table = PlayTable.start(
      newGame()
        .withAgenda(instanceId('agenda'), blankAgenda('agenda', fixed(10)))
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withLocation(graveyard, blankLocation('graveyard'), { revealed: true })
        .withCard(corpseTaker, cardOf('50042'), atLocation(graveyard))
        .withInvestigator(alice, { locationId: rivertown }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    expect(table.state.cards[corpseTaker]?.tokens.doom).toBeUndefined();

    expect(table.nextPhase()).toEqual({ round: 2, phase: 'investigation' });

    expect(table.state.cards[corpseTaker]?.tokens.doom).toBe(1);
  });
});
