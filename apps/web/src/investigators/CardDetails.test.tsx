// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blankAsset,
  blankLocation,
  blankTreachery,
  decisionId,
  encounterDeck,
  encounterDiscard,
  setAside,
  victoryDisplay,
  encounterSetCode,
  instanceId,
  investigatorId,
  newGame,
  playAreaOf,
  PlayTable,
  skillTest,
  threatAreaOf,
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
      { menu: [], button: 'Discard dissonant_voices', pile: encounterDiscard },
      {
        menu: ['Move dissonant_voices to…'],
        button: 'Shuffle into the encounter deck',
        pile: encounterDeck,
      },
      { menu: ['Move dissonant_voices to…'], button: 'Set aside', pile: setAside },
      {
        menu: ['Move dissonant_voices to…'],
        button: 'Into the victory display',
        pile: victoryDisplay,
      },
    ])('puts the treachery into $pile.kind on $button', async ({ menu, button, pile }) => {
      const table = voicesOnAlder();
      render(voicesDetails(table));

      for (const opener of menu)
        fireEvent.click(screen.getByRole('button', { hidden: true, name: opener }));
      fireEvent.click(screen.getByRole('button', { hidden: true, name: button }));
      await act(async () => {});

      expect(table.board.cardsIn(pile).map((card) => card.name)).toEqual(['dissonant_voices']);
      expect(table.board.cardsIn(threatAreaOf(alder))).toEqual([]);
    });

    it('closes and asks the players to tap the location dissonant_voices is attached to', () => {
      const table = voicesOnAlder();
      const pickOnMap = vi.fn();
      const onClose = vi.fn();
      render(
        <PlayingOn table={table} pickOnMap={pickOnMap}>
          <CardDetails
            board={table.board}
            card={table.board.cardFace(voices)}
            owner={table.board.investigator(alder)}
            heldIn="threatArea"
            onClose={onClose}
          />
        </PlayingOn>,
      );

      fireEvent.click(
        screen.getByRole('button', { hidden: true, name: 'Move dissonant_voices to…' }),
      );
      fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Attach to a location' }));

      expect(pickOnMap).toHaveBeenCalledWith({
        kind: 'attach',
        card: expect.objectContaining({ id: voices, name: 'dissonant_voices' }),
      });
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('offers no shuffle for frozen_in_fear, which belongs to no encounter set', () => {
    render(fearDetailsWith(fearOnAlder(), vi.fn()));
    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Move frozen_in_fear to…' }));

    expect(
      screen.queryByRole('button', { hidden: true, name: 'Shuffle into the encounter deck' }),
    ).toBeNull();
  });

  it('shuffles alder’s weakness back into alder’s deck, which takes it off alder’s threat area', async () => {
    const lingeringWeakness = instanceId('lingering_weakness');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withCard(lingeringWeakness, blankTreachery('lingering_weakness'), threatAreaOf(alder), {
          owner: alder,
        })
        .withTurnOf(alder),
    );
    render(
      <PlayingOn table={table}>
        <CardDetails
          board={table.board}
          card={table.board.cardFace(lingeringWeakness)}
          owner={table.board.investigator(alder)}
          heldIn="threatArea"
          onClose={() => {}}
        />
      </PlayingOn>,
    );

    fireEvent.click(
      screen.getByRole('button', { hidden: true, name: 'Move lingering_weakness to…' }),
    );
    fireEvent.click(
      screen.getByRole('button', { hidden: true, name: "Shuffle back into alder's deck" }),
    );
    await act(async () => {});

    expect(table.board.cardsIn(threatAreaOf(alder))).toEqual([]);
  });

  it('exhausts the story asset alder controls, says so, and readies it again', async () => {
    const lita = instanceId('lita');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withCard(lita, blankAsset('lita'), playAreaOf(alder))
        .withTurnOf(alder),
    );
    const litaDetails = () => (
      <PlayingOn table={table}>
        <CardDetails
          board={table.board}
          card={table.board.cardFace(lita)}
          owner={table.board.investigator(alder)}
          heldIn="playArea"
          onClose={() => {}}
        />
      </PlayingOn>
    );
    const { rerender } = render(litaDetails());

    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Exhaust' }));
    await act(async () => {});
    rerender(litaDetails());
    const exhausted = table.board.cardFace(lita).exhausted;
    const said = screen.queryByText(
      'It is exhausted until it is readied, at the latest in the upkeep phase.',
    );
    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Ready' }));
    await act(async () => {});

    expect(exhausted).toBe(true);
    expect(said).not.toBeNull();
    expect(table.board.cardFace(lita).exhausted).toBeUndefined();
  });
});
