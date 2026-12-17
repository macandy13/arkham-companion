import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { returnToTheGatheringCards } from './cards';

describe('Return to the Gathering card data', () => {
  // Read from the cards' pictures, since ArkhamDB's data has no field for connection symbols.
  it.each([
    { code: '50013', name: 'Study', symbol: 'circle', connectsTo: ['t'] },
    {
      code: '50014',
      name: 'Guest Hall',
      symbol: 't',
      connectsTo: ['circle', 'heart', 'star', 'square'],
    },
    { code: '50015', name: 'Bedroom', symbol: 'heart', connectsTo: ['t'] },
    { code: '50016', name: 'Bathroom', symbol: 'star', connectsTo: ['t'] },
    {
      code: '50017',
      name: 'Hallway',
      symbol: 'square',
      connectsTo: ['t', 'triangle', 'plus', 'diamond'],
    },
    { code: '50018', name: 'Attic', symbol: 'triangle', connectsTo: ['square', 'moon'] },
    { code: '50019', name: 'Field of Graves', symbol: 'moon', connectsTo: ['triangle'] },
    { code: '50020', name: 'Cellar', symbol: 'plus', connectsTo: ['square', 'tilde'] },
    { code: '50021', name: 'Ghoul Pits', symbol: 'tilde', connectsTo: ['plus'] },
  ])(
    'gives the $name its printed symbol, the $symbol, and connections',
    ({ code, symbol, connectsTo }) => {
      expect(cardIn(returnToTheGatheringCards, code)).toMatchObject({ symbol, connectsTo });
    },
  );

  it.each([
    { code: '50017', name: 'Hallway', unrevealedConnectsTo: ['t'] },
    { code: '50018', name: 'Attic', unrevealedConnectsTo: ['square'] },
    { code: '50020', name: 'Cellar', unrevealedConnectsTo: ['square'] },
  ])(
    'connects the unrevealed $name only to $unrevealedConnectsTo',
    ({ code, unrevealedConnectsTo }) => {
      expect(cardIn(returnToTheGatheringCards, code).unrevealedConnectsTo).toEqual(
        unrevealedConnectsTo,
      );
    },
  );
});
