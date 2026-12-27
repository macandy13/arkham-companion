import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  placeLocation,
  scenarioDeck,
  setAside,
} from '@arkham/engine';
import { cardIn, stateAfter } from '@arkham/engine/test/utils';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES, returnToTheDoomOfEztliCards } from './cards';

describe('Return to The Doom of Eztli card data', () => {
  it.each([
    {
      code: '53019',
      name: 'Entryway',
      symbol: 'circle',
      connectsTo: ['square', 'diamond', 'star'],
    },
    {
      code: '53020',
      name: 'Sealed Passage',
      symbol: 'diamond',
      connectsTo: ['circle', 'square', 'star'],
    },
    {
      code: '53021',
      name: 'Mosaic Chamber',
      symbol: 'heart',
      connectsTo: ['square', 'plus', 't', 'triangle'],
    },
    {
      code: '53022',
      name: 'Tomb of the Ancients',
      symbol: 'triangle',
      connectsTo: ['heart', 'plus', 't', 'hourglass'],
    },
    {
      code: '53023',
      name: 'Throne Room',
      symbol: 'plus',
      connectsTo: ['star', 'heart', 't', 'triangle'],
    },
    {
      code: '53024',
      name: 'Snake Pit',
      symbol: 't',
      connectsTo: ['heart', 'plus', 'triangle', 'hourglass'],
    },
    {
      code: '53025',
      name: 'Ancient Hall',
      symbol: 'square',
      connectsTo: ['circle', 'diamond', 'heart'],
    },
    {
      code: '53026',
      name: 'Grand Chamber',
      symbol: 'star',
      connectsTo: ['circle', 'diamond', 'plus'],
    },
    {
      code: '53027',
      name: 'Chamber of Time',
      symbol: 'hourglass',
      connectsTo: ['tilde', 'triangle', 't'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToTheDoomOfEztliCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it('spends act 2’s clues (Magic and Science, 04058) only at the new Chamber of Time (53027)', () => {
    expect(cardIn(returnToTheDoomOfEztliCards, '04058').advance).toMatchObject({
      kind: 'spendClues',
      location: '53027',
    });
  });
});

describe('Return to Chamber of Time', () => {
  const alice = investigatorId('alice');
  const camp = instanceId('camp');
  const chamberOfTime = instanceId('chamber_of_time');
  const relicOfAges = instanceId('relic_of_ages');

  it('takes the set-aside Relic of Ages and 1 doom as alice puts it into play by exploring', () => {
    const { context, state } = newGame()
      .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['hourglass'] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(
        relicOfAges,
        cardIn(returnToTheDoomOfEztliCards, DOOM_OF_EZTLI_CODES.relicOfAges),
        setAside,
      )
      .withCard(
        chamberOfTime,
        cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.chamberOfTime),
        scenarioDeck(explorationDeck),
      )
      .start();

    const after = stateAfter(
      context,
      state,
      explore(alice, explorationDeck),
      placeLocation(chamberOfTime, mapId('main'), { column: 1, row: 0 }),
    );

    expect(after.cards[relicOfAges]?.zone).toEqual({ kind: 'attachedTo', hostId: chamberOfTime });
    expect(after.cards[chamberOfTime]?.tokens.doom).toBe(1);
  });
});
