import {
  discard,
  eachInZone,
  explorationDeck,
  scenarioDeck,
  shuffleScenarioDeck,
  youMustEither,
  type CardAction,
  type DecisionId,
} from '@arkham/engine';

/**
 * "[action]: Check your supplies. If you have [`supply`], look at the top 2 cards of the
 * exploration deck. Discard each treachery looked at by this effect. Shuffle the exploration
 * deck.": the Entryway's torches and the map at the Mouth of K'n-yan. The app doesn't know who
 * carries what in a standalone game, so having it is an answer to `decision`; the action is spent
 * and the deck shuffled either way, as the shuffle is a sentence of its own. The question's words
 * are at `key`: `prompt`, one named like the supply, and `none`.
 */
export function discardTopTreacheriesWith(
  supply: 'torches' | 'map',
  decision: DecisionId,
  key: string,
): CardAction {
  return {
    effects: [
      youMustEither(decision, `${key}.prompt`, [
        {
          id: supply,
          label: `${key}.${supply}`,
          effects: [
            discard(eachInZone(scenarioDeck(explorationDeck), { top: 2, typeCode: 'treachery' })),
          ],
        },
        { id: 'none', label: `${key}.none`, effects: [] },
      ]),
      shuffleScenarioDeck(explorationDeck),
    ],
  };
}
