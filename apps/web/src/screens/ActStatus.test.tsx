// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  attachedTo,
  blankAct,
  blankLocation,
  blankTreachery,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ActStatus } from './ActStatus';

const study = instanceId('study');
const ritual = instanceId('ritual');
const alder = investigatorId('alder');

describe('ActStatus', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('places a clue on an act that takes clues on it from the bubble a double tap opens', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(
          ritual,
          blankAct('ritual_act', { advance: { kind: 'cluesOnSelf', clues: fixed(3) } }),
        )
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <ActStatus
          board={table.board}
          act={table.board.act!}
          full={false}
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );
    const card = within(screen.getByRole('region', { name: 'Act' })).getByRole('img', {
      name: 'Clues 0 / 3',
    });

    fireEvent.click(card);
    fireEvent.click(card);
    fireEvent.click(
      within(screen.getByRole('complementary', { name: 'ritual_act' })).getByRole('button', {
        name: 'Add a clue',
      }),
    );

    await expect.poll(() => table.board.act?.clues).toBe(1);
  });

  it('places a breach on the act from the bubble when the scenario uses breaches', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(
          ritual,
          blankAct('ritual_act', { advance: { kind: 'cluesOnSelf', clues: fixed(3) } }),
        )
        .withInvestigator(alder, { locationId: study })
        .withScenarioTokens(['breach']),
    );
    render(
      <PlayingOn table={table}>
        <ActStatus
          board={table.board}
          act={table.board.act!}
          full={false}
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );
    const card = within(screen.getByRole('region', { name: 'Act' })).getByRole('img', {
      name: 'Clues 0 / 3',
    });

    fireEvent.click(card);
    fireEvent.click(card);
    fireEvent.click(
      within(screen.getByRole('complementary', { name: 'ritual_act' })).getByRole('button', {
        name: 'Add a breach',
      }),
    );

    await expect.poll(() => table.board.tokensOn(ritual).breach).toBe(1);
  });

  it('opens the expanded act full screen to read when its name is tapped, as on a phone', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(ritual, blankAct('ritual_act'))
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <ActStatus
          board={table.board}
          act={table.board.act!}
          full
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );

    fireEvent.click(
      within(screen.getByRole('region', { name: 'Act' })).getByRole('button', {
        name: 'ritual_act',
      }),
    );

    expect(screen.getByRole('dialog', { name: 'ritual_act' }).dataset.dialog).toBe('card-zoom');
  });

  it('advances the second act deck by hand from its full card, leaving first_act current', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(instanceId('first_act'), blankAct('first_act'))
        .withAct(instanceId('second_deck_act1'), blankAct('second_deck_act1'), 2)
        .withAct(
          instanceId('second_deck_act2'),
          blankAct('second_deck_act2', { stage: { number: 2 } }),
          2,
        )
        .withInvestigator(alder, { locationId: study }),
    );
    const secondDeckAct = table.board.acts[1]!;
    render(
      <PlayingOn table={table}>
        <ActStatus
          board={table.board}
          act={secondDeckAct}
          full={false}
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );
    const slot = screen.getByRole('region', { name: 'Act · deck 2' });

    fireEvent.click(within(slot).getByRole('button', { name: 'second_deck_act1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Advance second_deck_act1 by hand' }));
    fireEvent.click(
      within(
        await screen.findByRole('alertdialog', { name: 'Advance second_deck_act1 by hand?' }),
      ).getByRole('button', { name: 'Advance' }),
    );

    await expect
      .poll(() => table.board.acts.map(({ name }) => name))
      .toEqual(['first_act', 'second_deck_act2']);
  });

  it.each([
    { name: 'the compact header', full: false },
    { name: 'the phone’s expanded header', full: true },
  ])(
    'fans Hunted by Corsairs attached to the act in $name and tucks it under its details',
    ({ full }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withAct(ritual, blankAct('ritual_act'))
          .withCard(
            instanceId('hunted_by_corsairs'),
            blankTreachery('Hunted by Corsairs'),
            attachedTo(ritual),
          )
          .withInvestigator(alder, { locationId: study }),
      );
      render(
        <PlayingOn table={table}>
          <ActStatus
            board={table.board}
            act={table.board.act!}
            full={full}
            piles={{ board: table.board, onPutIntoPlay: () => {} }}
            onOpen={undefined}
          />
        </PlayingOn>,
      );

      fireEvent.click(
        within(screen.getByRole('region', { name: 'Act' })).getByRole('button', {
          name: '1 card attached to ritual_act',
        }),
      );

      const details = screen.getByRole('dialog', { hidden: true, name: 'ritual_act' });
      expect(
        within(details).getByRole('button', { hidden: true, name: 'Read Hunted by Corsairs' }),
      ).toBeDefined();
    },
  );
});
