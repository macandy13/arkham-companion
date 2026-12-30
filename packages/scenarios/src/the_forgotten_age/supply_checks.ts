import {
  eachInZone,
  explorationDeck,
  move,
  not,
  scenarioDeck,
  thereAre,
  youMustEither,
  type CardAction,
  type DecisionId,
} from '@arkham/engine';

/** "Place 1 [of the top 3 cards] on the bottom": the taker, who looks at them, picks it. */
const placeOneOnTheBottom = move(
  { ref: 'pick', among: eachInZone(scenarioDeck(explorationDeck), { top: 3 }), chooser: 'you' },
  scenarioDeck(explorationDeck),
);

/** "… and the other 2 on top, in any order": they lie on top already, so the taker picks the first. */
const orderTheOtherTwo = move(
  { ref: 'pick', among: eachInZone(scenarioDeck(explorationDeck), { top: 2 }), chooser: 'you' },
  scenarioDeck(explorationDeck),
  'top',
);

/** The exploration deck holds 3 cards or more. */
const threeCardsToLookAt = thereAre(eachInZone(scenarioDeck(explorationDeck)), { min: 3 });

/**
 * "[action]: Check your supplies. If you have a [`supply`], look at the top 3 cards of the
 * exploration deck. Place 1 on the bottom and the other 2 on top, in any order.": the Expedition
 * Camp's map and the Mouth of K'n-yan's compass. A standalone game knows no supplies, so having it
 * is an answer to `decision`, as the torches are at the Entryway. The question's words are at
 * `key`: `prompt`, one named like the supply, and `none`. With 2 cards left, the one not put on
 * the bottom is on top already.
 */
export function lookAtTheTopThreeWith(
  supply: 'map' | 'compass',
  decision: DecisionId,
  key: string,
): CardAction {
  return {
    effects: [
      youMustEither(decision, `${key}.prompt`, [
        {
          id: supply,
          label: `${key}.${supply}`,
          when: threeCardsToLookAt,
          effects: [placeOneOnTheBottom, orderTheOtherTwo],
        },
        {
          id: `${supply}ForTheLastTwo`,
          label: `${key}.${supply}`,
          when: not(threeCardsToLookAt),
          effects: [placeOneOnTheBottom],
        },
        { id: 'none', label: `${key}.none`, effects: [] },
      ]),
    ],
  };
}
