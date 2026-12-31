import {
  eachInvestigator,
  eachInZone,
  explorationDeck,
  move,
  not,
  scenarioDeck,
  suppliesUnknown,
  thereAre,
  youCarry,
  youMustEither,
  type AbilityCondition,
  type CardAction,
  type DecisionId,
  type SupplyId,
} from '@arkham/engine';
import { FORGOTTEN_AGE_SUPPLIES } from './supplies';

/**
 * Whose supplies count: `'you'` is the investigator taking the action or named by the window, `{ at }`
 * anyone still in the game at that location, `{}` anyone still in the game.
 */
type Carrier = 'you' | Pick<Parameters<typeof eachInvestigator>[0] & object, 'at'>;

/**
 * "If [`by`] has [`supply`]" by the campaign log alone, for a constant ability, which can't ask:
 * false in a standalone game that doesn't know the supplies, where the players apply it by hand.
 */
export function carried(supply: SupplyId, by: Carrier): AbilityCondition {
  return by === 'you'
    ? youCarry(supply)
    : thereAre(eachInvestigator({ ...by, carrying: supply }), { min: 1 });
}

/**
 * "If you have [`supply`]", for a choice option's `when` or an action's condition: `by` carries it
 * by the campaign log, or the game can't tell (`suppliesUnknown`), so that the option of having it
 * is offered. Beside an option with `mayLack` of the same check, the game asks only when it can't
 * tell; else the one that is left applies by itself.
 */
export function mayHave(supply: SupplyId, by: Carrier): AbilityCondition {
  return { kind: 'anyOf', conditions: [suppliesUnknown(), carried(supply, by)] };
}

/** "If you do not have [`supply`]": the other answer to `mayHave`. */
export function mayLack(supply: SupplyId, by: Carrier): AbilityCondition {
  return { kind: 'anyOf', conditions: [suppliesUnknown(), not(carried(supply, by))] };
}

/** "If [`by`] has no [`supply`]" for a constant ability, the opposite of `carried` where the game knows the supplies. */
export function notCarried(supply: SupplyId, by: Carrier): AbilityCondition {
  return { kind: 'allOf', conditions: [not(suppliesUnknown()), not(carried(supply, by))] };
}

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
 * Camp's map and the Mouth of K'n-yan's compass. An investigator without it isn't offered the
 * action, which would change nothing; where the game can't tell (`mayHave`), it is an answer to
 * `decision`. The question's words are at `key`: `prompt`, one named like the supply, and `none`.
 * With 2 cards left, the one not put on the bottom is on top already.
 */
export function lookAtTheTopThreeWith(
  supply: 'map' | 'compass',
  decision: DecisionId,
  key: string,
): CardAction {
  const having = mayHave(FORGOTTEN_AGE_SUPPLIES[supply], 'you');
  return {
    condition: having,
    effects: [
      youMustEither(decision, `${key}.prompt`, [
        {
          id: supply,
          label: `${key}.${supply}`,
          when: { kind: 'allOf', conditions: [having, threeCardsToLookAt] },
          effects: [placeOneOnTheBottom, orderTheOtherTwo],
        },
        {
          id: `${supply}ForTheLastTwo`,
          label: `${key}.${supply}`,
          when: { kind: 'allOf', conditions: [having, not(threeCardsToLookAt)] },
          effects: [placeOneOnTheBottom],
        },
        {
          id: 'none',
          label: `${key}.none`,
          when: mayLack(FORGOTTEN_AGE_SUPPLIES[supply], 'you'),
          effects: [],
        },
      ]),
    ],
  };
}
