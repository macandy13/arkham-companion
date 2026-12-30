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

/**
 * "[action]: Check your supplies. If you have [`supply`], look at the top 2 cards of the
 * exploration deck. Discard each treachery looked at by this effect. Shuffle the exploration
 * deck.": the Entryway's torches and the map at the Mouth of K'n-yan. Having it is an answer
 * to `decision`, as every supply check during a scenario is (`docs/rules/campaign.md`), never read
 * from the campaign log; the action is spent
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

/**
 * "Test [`skill`] (3) or check your supplies. If you succeed, or if you have [`supply`], discard
 * [this card].": what the actions of Creeping Darkness (torches) and No Turning Back (a pickaxe)
 * do. Having the supply is an answer to `decision`; without it the investigator takes the test. The
 * question's words are at `key`: `prompt`, one named like the supply, and `test`.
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
    { id: supply, label: `${key}.${supply}`, effects: [discardSelf()] },
    {
      id: 'test',
      label: `${key}.test`,
      effects: [skillTest(skill, 3, { onPass: [discardSelf()] })],
    },
  ]);
}
