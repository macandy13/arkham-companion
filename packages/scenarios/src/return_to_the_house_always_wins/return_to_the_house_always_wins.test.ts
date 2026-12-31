import { describe, expect, it } from 'vitest';
import {
  byName,
  cardDbWith,
  encounterDeck,
  investigatorCode,
  investigatorId,
  PlayTable,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import { codesIn, namesIn, onlyCopyOf, standardInvestigatorCards } from '@arkham/engine/test/utils';
import {
  HOUSE_ALWAYS_WINS_CODES,
  RETURN_TO_THE_HOUSE_ALWAYS_WINS_CODES,
  returnToTheHouseAlwaysWins,
  returnToTheHouseAlwaysWinsCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheHouseAlwaysWinsCards, standardInvestigatorCards),
  scenario: returnToTheHouseAlwaysWins,
};
const core = HOUSE_ALWAYS_WINS_CODES;
const codes = RETURN_TO_THE_HOUSE_ALWAYS_WINS_CODES;
const tank = investigatorId('tank');

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/** A standalone game of Return to The House Always Wins for the tank, shuffled by `seed`. */
function started(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { seed, investigators: tankAlone });
}

describe('Return to The House Always Wins setup', () => {
  it.each([
    { seed: 3, lounge: codes.cloverClubLounge, removed: core.cloverClubLounge },
    { seed: 1, lounge: core.cloverClubLounge, removed: codes.cloverClubLounge },
  ])(
    'puts Clover Club Lounge $lounge into play with seed $seed, the Pit Boss in it, and leaves $removed out of the game',
    ({ seed, lounge, removed }) => {
      const table = started(seed);
      const inPlay = table.board.location(byName('Clover Club Lounge'));

      expect(table.state.cards[inPlay.id]?.code).toBe(lounge);
      expect(table.state.cards[onlyCopyOf(table.state, core.cloverClubPitBoss)]?.zone).toEqual({
        kind: 'atLocation',
        locationId: inPlay.id,
      });
      expect(Object.values(table.state.cards).map(({ code }) => code)).not.toContain(removed);
    },
  );

  it('sets aside the Clover Club Stage and Erratic Fear in place of Striking Fear', () => {
    const aside = namesIn(ctx.cards, started(1).state, { kind: 'setAside' });

    expect(aside).toEqual(
      expect.arrayContaining([
        'Clover Club Stage',
        'Violent Commands',
        'Idle Hands',
        'Need for Knowledge',
      ]),
    );
    expect(aside).not.toContain('Frozen in Fear');
  });

  it('shuffles its own two treacheries into the encounter deck', () => {
    const deck = codesIn(started(1).state, encounterDeck);

    expect(deck.filter((code) => code === codes.caughtCheating)).toHaveLength(2);
    expect(deck.filter((code) => code === codes.raiseTheStakes)).toHaveLength(2);
  });
});

describe('the Return to Clover Club Lounge', () => {
  it('puts the Clover Club Stage into play as the tank reveals it, reachable from the Lounge and the Bar', () => {
    const table = started(3);
    table.nextPhase();
    table.startTurn(tank);
    const lounge = table.board.location(byName('Clover Club Lounge')).id;

    table.moveTo(tank, byName('Clover Club Lounge'));
    const stage = table.board.location(byName('Clover Club Stage')).id;
    const bar = table.board.location(byName('Clover Club Bar')).id;

    expect(table.board.connectedTo(lounge)).toContain(stage);
    expect(table.board.connectedTo(bar)).toContain(stage);
    expect(table.board.connectedTo(stage)).toEqual(expect.arrayContaining([lounge, bar]));
  });
});
