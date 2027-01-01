import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  blankLocation,
  blankTreachery,
  encounterDiscard,
  host,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  tokensOn,
} from './index';

/** "Forced – If there are no clues on attached location: Discard the notice" (Nobody's Home). */
describe('a treachery discarded once its location has no clues', () => {
  const alice = investigatorId('alice');
  const house = instanceId('house');
  const yard = instanceId('yard');
  const notice = instanceId('notice');
  const noticeCard = blankTreachery('notice', {
    discardedIf: { kind: 'valueOf', value: tokensOn(host(), 'clue'), max: 0 },
  });

  /** The notice attached to the house with 1 clue; the yard next door has none. */
  const noticeAtTheHouse = () =>
    PlayTable.start(
      newGame()
        .withLocation(house, blankLocation('House'), { revealed: true, clues: 1 })
        .withLocation(yard, blankLocation('Yard'), { revealed: true, clues: 0 })
        .withInvestigator(alice, { locationId: house })
        .withCard(notice, noticeCard, attachedTo(house))
        .withTurnOf(alice),
    );

  it('stays at the house with 1 clue though the yard has none', () => {
    const table = noticeAtTheHouse();

    table.takeResource(alice);

    expect(table.state.cards[notice]?.zone).toEqual(attachedTo(house));
  });

  it('goes to the discard pile as alice discovers the last clue', () => {
    const table = noticeAtTheHouse();

    table.investigate(alice, { result: 'pass', clues: 1 });

    expect(table.state.cards[notice]?.zone).toEqual(encounterDiscard);
  });

  it('goes as well when a card moves the last clue away, so nobody discovers it', () => {
    const table = noticeAtTheHouse();

    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 1,
      from: { card: house },
      to: { card: yard },
    });

    expect(table.state.cards[notice]?.zone).toEqual(encounterDiscard);
  });

  it('stays without a clue while its text box is blank', () => {
    const table = noticeAtTheHouse();
    table.play({ type: 'BlankCard', cardId: notice, until: 'turn' });

    table.investigate(alice, { result: 'pass', clues: 1 });

    expect(table.state.cards[notice]?.zone).toEqual(attachedTo(house));
  });
});
