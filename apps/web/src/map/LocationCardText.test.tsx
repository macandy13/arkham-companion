// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, instanceId, newGame, PlayTable, trait } from '@arkham/engine';
import { initI18n } from '../i18n';
import { CardTextsContext } from '../catalog/cardTexts';
import { LocationCardText } from './LocationCardText';

const hallway = instanceId('hallway');
const attic = instanceId('attic');

describe('LocationCardText', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * The Hallway, revealed, a Room worth Victory 1; and the Attic, a Room not yet revealed. The
   * catalog prints a front and a back text for every card here.
   */
  const table = PlayTable.start(
    newGame()
      .withLocation(hallway, blankLocation('hallway', { traits: [trait('Room')], victory: 1 }), {
        revealed: true,
      })
      .withLocation(attic, blankLocation('attic', { traits: [trait('Room')] })),
  );

  // The side the players see prints it: a revealed location its front and its Victory, an
  // unrevealed one its back, whose Victory isn't printed there.
  it.each([
    { side: 'revealed', location: hallway, printed: ['Room.', 'Front text.', 'Victory 1.'] },
    { side: 'unrevealed', location: attic, printed: ['Room.', 'Back text.'] },
  ])('prints the $side $location’s traits, text and Victory: $printed', ({ location, printed }) => {
    render(
      <CardTextsContext value={() => ({ text: 'Front text.', backText: 'Back text.' })}>
        <LocationCardText
          card={table.board.cardFace(location)}
          location={table.board.location(location)}
        />
      </CardTextsContext>,
    );

    const text = screen.getByRole('region', { name: 'Card text' });
    expect(Array.from(text.children, (part) => part.textContent)).toEqual(printed);
  });
});
