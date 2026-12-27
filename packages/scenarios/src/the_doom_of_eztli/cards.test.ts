import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  encounterDeck,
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
   * map, which asks her what it costs. Three blank treacheries wait in the encounter deck, the
   * third so the deck never runs out.
   */
  const placed = (): { context: EngineContext; state: GameState } => {
    const { context, state } = newGame()
      .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['triangle'] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('top_card'), blankTreachery('top_card'), encounterDeck)
      .withCard(instanceId('second_card'), blankTreachery('second_card'), encounterDeck)
      .withCard(instanceId('deck_card'), blankTreachery('deck_card'), encounterDeck)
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

  it('asks alice once she stands in Burial Pit, so a drawn enemy spawns there', () => {
    const { state } = placed();

    expect(state.investigators.find(({ id }) => id === alice)?.locationId).toBe(burialPit);
  });

  it.each([
    { optionId: 'doom', doom: 2, drawn: [] },
    { optionId: 'mixed', doom: 1, drawn: ['top_card'] },
    { optionId: 'draw', doom: 0, drawn: ['top_card', 'second_card'] },
  ])(
    'places $doom doom on Burial Pit and draws $drawn when alice picks $optionId',
    ({ optionId, doom, drawn }) => {
      const { context, state } = placed();

      const after = stateAfter(context, state, answer(BURIAL_PIT_DECISION, optionId));
      const stillInDeck = ['top_card', 'second_card'].filter(
        (id) => after.cards[instanceId(id)]?.zone.kind === 'encounterDeck',
      );

      expect(after.cards[burialPit]?.tokens.doom ?? 0).toBe(doom);
      expect(['top_card', 'second_card'].filter((id) => !stillInDeck.includes(id))).toEqual(drawn);
    },
  );
});
