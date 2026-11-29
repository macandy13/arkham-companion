// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  decisionId,
  encounterDeck,
  encounterDiscard,
  encounterSetCode,
  instanceId,
  investigatorId,
  newGame,
  outOfGame,
  PlayTable,
  putIntoThreatArea,
  skillTest,
  threatAreaOf,
  whenRevealed,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { DecisionHostContext, type OpenDecision } from '../screens/DetailsDialog';
import { PlayingOn } from '../state/gameActions.test_support';
import { CardDetails } from './CardDetails';

const study = instanceId('study');
const fear = instanceId('fear');
const alder = investigatorId('alder');

describe('CardDetails', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * Frozen in Fear in alder's threat area, on alder's turn, with an action that tests willpower
   * (3), as a test to discard it would.
   */
  const fearOnAlder = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withCard(
          fear,
          blankTreachery('frozen_in_fear', { actions: [{ effects: [skillTest('willpower', 3)] }] }),
          threatAreaOf(alder),
        )
        .withTurnOf(alder),
    );

  /** Frozen in Fear's details under a game screen whose open decision is `decision`. */
  const fearDetailsWith = (
    table: PlayTable,
    setHosted: (hosted: boolean) => void,
    decision?: OpenDecision,
  ) => {
    const card = table.board.cardFace(fear);
    return (
      <DecisionHostContext.Provider value={{ decision, setHosted }}>
        <PlayingOn table={table}>
          <CardDetails
            board={table.board}
            card={card}
            owner={table.board.investigator(alder)}
            heldIn="threatArea"
            onClose={() => {}}
          />
        </PlayingOn>
      </DecisionHostContext.Provider>
    );
  };

  it("names alder's threat area in the kicker and offers the card's action", () => {
    render(fearDetailsWith(fearOnAlder(), vi.fn()));

    const details = screen.getByRole('dialog', { hidden: true, name: 'frozen_in_fear' });
    expect(within(details).getByText("In alder's threat area")).toBeDefined();
    expect(
      within(details).getByRole('button', { hidden: true, name: 'Action · frozen_in_fear' }),
    ).toBeDefined();
  });

  it('shows the test its action starts in the same dialog, the card still beside it', () => {
    const table = fearOnAlder();
    const setHosted = vi.fn();
    const { rerender } = render(fearDetailsWith(table, setHosted));
    const details = screen.getByRole('dialog', { hidden: true, name: 'frozen_in_fear' });

    fireEvent.click(
      within(details).getByRole('button', { hidden: true, name: 'Action · frozen_in_fear' }),
    );
    const [test] = table.board.decisions;
    if (!test) throw new Error('the willpower test waits to be drawn');
    rerender(fearDetailsWith(table, setHosted, { view: test, id: decisionId('the_test') }));

    expect(setHosted).toHaveBeenCalledWith(true);
    expect(screen.getByRole('dialog', { hidden: true, name: 'Test for frozen_in_fear' })).toBe(
      details,
    );
    expect(
      within(details).getByRole('button', { hidden: true, name: 'Read frozen_in_fear' }),
    ).toBeDefined();
    expect(within(details).queryByText("In alder's threat area")).toBeNull();
  });

  it('blanks the treachery until the end of the turn and says so in place of the button', () => {
    const table = fearOnAlder();
    const { rerender } = render(fearDetailsWith(table, vi.fn()));
    const details = screen.getByRole('dialog', { hidden: true, name: 'frozen_in_fear' });

    fireEvent.click(
      within(details).getByRole('button', {
        hidden: true,
        name: 'Blank until the end of the turn',
      }),
    );
    rerender(fearDetailsWith(table, vi.fn()));

    expect(table.board.cardFace(fear).blank).toBe(true);
    expect(
      within(details).getByText('Its text box counts as blank until the end of the turn.'),
    ).toBeDefined();
    expect(
      within(details).queryByRole('button', {
        hidden: true,
        name: 'Blank until the end of the turn',
      }),
    ).toBeNull();
  });

  describe('the Adjust group of a treachery of an encounter set', () => {
    const voices = instanceId('voices');
    /** Dissonant Voices, of the Midnight Masks' set, in alder's threat area on alder's turn. */
    const voicesOnAlder = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withCard(
            voices,
            blankTreachery('dissonant_voices', { encounterCode: encounterSetCode('masks') }),
            threatAreaOf(alder),
          )
          .withTurnOf(alder),
      );
    const voicesDetails = (table: PlayTable) => (
      <PlayingOn table={table}>
        <CardDetails
          board={table.board}
          card={table.board.cardFace(voices)}
          owner={table.board.investigator(alder)}
          heldIn="threatArea"
          onClose={() => {}}
        />
      </PlayingOn>
    );

    it.each([
      { button: 'Discard dissonant_voices', pile: encounterDiscard },
      { button: 'Shuffle into the encounter deck', pile: encounterDeck },
    ])('puts the treachery into $pile.kind on $button', async ({ button, pile }) => {
      const table = voicesOnAlder();
      render(voicesDetails(table));

      fireEvent.click(screen.getByRole('button', { hidden: true, name: button }));
      await act(async () => {});

      expect(table.board.cardsIn(pile).map((card) => card.name)).toEqual(['dissonant_voices']);
      expect(table.board.cardsIn(threatAreaOf(alder))).toEqual([]);
    });
  });

  it('offers no shuffle for frozen_in_fear, which belongs to no encounter set', () => {
    render(fearDetailsWith(fearOnAlder(), vi.fn()));

    expect(
      screen.queryByRole('button', { hidden: true, name: 'Shuffle into the encounter deck' }),
    ).toBeNull();
  });

  it('shuffles alder’s weakness back into alder’s deck, which takes it off the table', async () => {
    const weakness = blankTreachery('lingering_weakness', {
      abilities: [whenRevealed(putIntoThreatArea())],
    });
    const alderWeakness = instanceId('alder:weakness:1');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withCardData(weakness)
        .withTurnOf(alder),
    );
    table.play({ type: 'DrawWeakness', investigatorId: alder, code: weakness.code });
    table.resolveRevelation(alderWeakness);
    render(
      <PlayingOn table={table}>
        <CardDetails
          board={table.board}
          card={table.board.cardFace(alderWeakness)}
          owner={table.board.investigator(alder)}
          heldIn="threatArea"
          onClose={() => {}}
        />
      </PlayingOn>,
    );

    fireEvent.click(
      screen.getByRole('button', { hidden: true, name: 'Shuffle back into the player deck' }),
    );
    await act(async () => {});

    expect(table.board.cardsIn(threatAreaOf(alder))).toEqual([]);
    expect(table.state.cards[alderWeakness]?.zone).toEqual(outOfGame);
  });
});
