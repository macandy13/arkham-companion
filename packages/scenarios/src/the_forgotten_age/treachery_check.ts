import {
  discard,
  discardSelf,
  skillTest,
  type AbilityEffect,
  type SkillName,
  eachInZone,
  explorationDeck,
  scenarioDeck,
  shuffleScenarioDeck,
  youMustEither,
  type CardAction,
  type DecisionId,
  type RelativeCard,
} from '@arkham/engine';
import { FORGOTTEN_AGE_SUPPLIES } from './supplies';
import { mayHave, mayLack } from './supply_checks';

/** "Each treachery looked at by this effect", among the top 2 cards of the exploration deck. */
const eachTreacheryOnTop = eachInZone(scenarioDeck(explorationDeck), {
  top: 2,
  typeCode: 'treachery',
});

/**
 * The treacheries and enemies among the top 2 cards of the exploration deck, which the Return to
 * versions of these checks can discard: encounter cards join that deck during the game there.
 */
export const eachTreacheryAndEnemyOnTop = eachInZone(scenarioDeck(explorationDeck), {
  top: 2,
  typeCode: ['treachery', 'enemy'],
});

/**
 * "[action]: Check your supplies. If you have [`supply`], look at the top 2 cards of the
 * exploration deck. Discard each treachery looked at by this effect. Shuffle the exploration
 * deck.": the Entryway's torches and the map at the Mouth of K'n-yan; `discarded` when a Return to
 * version discards something else. The campaign log says who
 * carries it; where the game can't tell (`mayHave`), it is an answer to `decision`. The action is
 * offered, spent and the deck shuffled either way, as the shuffle is a sentence of its own. The question's words
 * are at `key`: `prompt`, one named like the supply, and `none`.
 */
export function discardFromTheTopTwoWith(
  supply: 'torches' | 'map',
  decision: DecisionId,
  key: string,
  discarded: RelativeCard = eachTreacheryOnTop,
): CardAction {
  return {
    effects: [
      youMustEither(decision, `${key}.prompt`, [
        {
          id: supply,
          label: `${key}.${supply}`,
          when: mayHave(FORGOTTEN_AGE_SUPPLIES[supply], 'you'),
          effects: [discard(discarded)],
        },
        {
          id: 'none',
          label: `${key}.none`,
          when: mayLack(FORGOTTEN_AGE_SUPPLIES[supply], 'you'),
          effects: [],
        },
      ]),
      shuffleScenarioDeck(explorationDeck),
    ],
  };
}

/**
 * "Test [`skill`] (3) or check your supplies. If you succeed, or if you have [`supply`], discard
 * [this card].": what the actions of Creeping Darkness (torches) and No Turning Back (a pickaxe)
 * do. With the supply by the campaign log, or where the game can't tell (`mayHave`), the investigator
 * picks one of the two at `decision`, as "or" leaves it to them; without it they take the test,
 * unasked. The question's words are at `key`: `prompt`, one named like the supply, and `test`.
 */
export function discardSelfByTestOrSupply({
  skill,
  supply,
  decision,
  key,
}: {
  skill: SkillName;
  supply: 'torches' | 'pickaxe';
  decision: DecisionId;
  key: string;
}): AbilityEffect {
  return youMustEither(decision, `${key}.prompt`, [
    {
      id: supply,
      label: `${key}.${supply}`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES[supply], 'you'),
      effects: [discardSelf()],
    },
    {
      id: 'test',
      label: `${key}.test`,
      effects: [skillTest(skill, 3, { onPass: [discardSelf()] })],
    },
  ]);
}
