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
  type GameState,
  type EngineContext,
} from '@arkham/engine';
import { answer, cardIn, pendingIds, stateAfter } from '@arkham/engine/test/utils';
import { BURIAL_PIT_DECISION, DOOM_OF_EZTLI_CODES, doomOfEztliCards } from './cards';

describe('Burial Pit', () => {
  const alice = investigatorId('alice');
  const camp = instanceId('camp');
  const burialPit = instanceId('burial_pit');
  /**
   * Alice at a camp printing Burial Pit's triangle explored and found it; she puts it onto the
   * map, which asks her what it costs. Two blank cards wait in the encounter deck.
   */
  const placed = (): { context: EngineContext; state: GameState } => {
    const { context, state } = newGame()
      .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['triangle'] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(
        burialPit,
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.burialPit),
        scenarioDeck(explorationDeck),
      )
      .start();
    return {
      context,
      state: stateAfter(
        context,
        state,
        explore(alice, explorationDeck),
        placeLocation(burialPit, mapId('main'), { column: 1, row: 0 }),
      ),
    };
  };

  it('asks alice, who put it into play by exploring, to draw or place doom', () => {
    const { state } = placed();

    expect(pendingIds(state)).toEqual([BURIAL_PIT_DECISION]);
  });

  it.each([
    { optionId: 'doom', doom: 2 },
    { optionId: 'mixed', doom: 1 },
  ])('places $doom doom on Burial Pit when alice picks $optionId', ({ optionId, doom }) => {
    const { context, state } = placed();

    const after = stateAfter(context, state, answer(BURIAL_PIT_DECISION, optionId));

    expect(after.cards[burialPit]?.tokens.doom).toBe(doom);
  });
});
