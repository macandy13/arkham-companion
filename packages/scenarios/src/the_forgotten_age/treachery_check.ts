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
} from '@arkham/engine';
import { FORGOTTEN_AGE_SUPPLIES } from './supplies';
import { mayHave, mayLack } from './supply_checks';

/**
 * "[action]: Check your supplies. If you have [`supply`], look at the top 2 cards of the
 * exploration deck. Discard each treachery looked at by this effect. Shuffle the exploration
 * deck.": the Entryway's torches and the map at the Mouth of K'n-yan. The campaign log says who
 * carries it; where the game can't tell (`mayHave`), it is an answer to `decision`. The action is
 * offered, spent and the deck shuffled either way, as the shuffle is a sentence of its own. The question's words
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
          when: mayHave(FORGOTTEN_AGE_SUPPLIES[supply], 'you'),
          effects: [
            discard(eachInZone(scenarioDeck(explorationDeck), { top: 2, typeCode: 'treachery' })),
          ],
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
 * do. With the supply by the campaign log it is discarded at once, without it the investigator takes
 * the test; where the game can't tell (`mayHave`), that is an answer to `decision`. The question's
 * words are at `key`: `prompt`, one named like the supply, and `test`.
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
      when: mayLack(FORGOTTEN_AGE_SUPPLIES[supply], 'you'),
      effects: [skillTest(skill, 3, { onPass: [discardSelf()] })],
    },
  ]);
}
