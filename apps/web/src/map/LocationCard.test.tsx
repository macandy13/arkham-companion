// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, fixed, instanceId, newGame, PlayTable, trait } from '@arkham/engine';
import { initI18n } from '../i18n';
import { CardTextsContext } from '../catalog/cardTexts';
import { LocationCard } from './LocationCard';

const hallway = instanceId('hallway');
const attic = instanceId('attic');

describe('LocationCard', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * The Hallway, revealed, shroud 2 with 3 clues on it, a Room worth Victory 1; and the Attic, not
   * yet revealed. The catalog prints a front and a back text for every card here.
   */
  const table = PlayTable.start(
    newGame()
      .withLocation(
        hallway,
        blankLocation('hallway', {
          shroud: 2,
          clues: fixed(3),
          traits: [trait('Room')],
          victory: 1,
        }),
        { revealed: true },
      )
      .withLocation(attic, blankLocation('attic', { shroud: 4, traits: [trait('Room')] })),
  );

  function renderCard(location: typeof hallway) {
    render(
      <CardTextsContext value={() => ({ text: 'Front text.', backText: 'Back text.' })}>
        <LocationCard
          location={table.board.location(location)}
          card={table.board.cardFace(location)}
        />
      </CardTextsContext>,
    );
    return screen.getByRole('img', { name: `The card of ${location}` });
  }

  // A revealed location prints its front, an unrevealed one its back, as the side the players see.
  it.each([
    { side: 'revealed', location: hallway, printed: ['Room.', 'Front text.', 'Victory 1.'] },
    { side: 'unrevealed', location: attic, printed: ['Room.', 'Back text.'] },
  ])(
    'prints the $side $location’s traits and text on its page: $printed',
    ({ location, printed }) => {
      const card = renderCard(location);

      expect(Array.from(card.querySelectorAll('foreignObject'), (box) => box.textContent)).toEqual(
        printed,
      );
    },
  );

  it('prints a side’s flavour text under its game text, as a quote', () => {
    render(
      <CardTextsContext value={() => ({ text: 'Front text.', flavor: 'Mock story.' })}>
        <LocationCard
          location={table.board.location(hallway)}
          card={table.board.cardFace(hallway)}
        />
      </CardTextsContext>,
    );
    const card = screen.getByRole('img', { name: 'The card of hallway' });

    expect(card.querySelector('[data-part="text"] > p')?.textContent).toBe('Front text.');
    expect(card.querySelector('[data-part="text"] > blockquote')?.textContent).toBe('Mock story.');
  });

  it.each([
    { side: 'revealed', location: hallway, type: 'Location', discs: ['Shroud 2', 'Clues 3'] },
    { side: 'unrevealed', location: attic, type: 'Unrevealed', discs: [] },
  ])(
    'names the $side $location a $type and shows its shroud and clues: $discs',
    ({ location, type, discs }) => {
      const card = renderCard(location);

      expect(
        Array.from(card.querySelectorAll('[data-token], [data-count]'), (disc) =>
          disc.getAttribute('aria-label'),
        ),
      ).toEqual(discs);
      expect(within(card).getByText(type)).toBeTruthy();
    },
  );
});
