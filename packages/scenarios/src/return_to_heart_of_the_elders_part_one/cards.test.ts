import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  explorationDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  scenarioDeck,
  zoneKey,
} from '@arkham/engine';
import { cardIn, logCarrying } from '@arkham/engine/test/utils';
import { HEART_OF_THE_ELDERS_CODES } from '../heart_of_the_elders/cards';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { returnToHeartOfTheEldersPartOneCards } from './cards';

describe('Return to Heart of the Elders, Part 1 card data', () => {
  it('spends 2 clues per investigator to advance the new act 1, A Familiar Pattern (53046)', () => {
    expect(cardIn(returnToHeartOfTheEldersPartOneCards, '53046').advance).toMatchObject({
      kind: 'spendClues',
      clues: { fixed: 0, perInvestigator: 2 },
    });
  });
});

describe('Return to Heart of the Elders, Part 1’s Mouth of K’n-yan', () => {
  const alice = investigatorId('alice');
  const mouth = instanceId('mouth');
  const camp = instanceId('camp');
  const checkForACompass = 1;
  const first = instanceId('first');
  const second = instanceId('second');
  const third = instanceId('third');

  it('has alice at the camp, who has a compass, put 1 of the top 3 cards of the exploration deck on the bottom', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          mouth,
          cardIn(returnToHeartOfTheEldersPartOneCards, HEART_OF_THE_ELDERS_CODES.mouthOfKnYan),
          { revealed: true },
        )
        .withLocation(camp, blankLocation('camp'), { revealed: true })
        .withInvestigator(alice, { locationId: camp })
        .withScenarioDecks([explorationDeck])
        .withCard(first, blankLocation('first'), scenarioDeck(explorationDeck))
        .withCard(second, blankLocation('second'), scenarioDeck(explorationDeck))
        .withCard(third, blankLocation('third'), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: [FORGOTTEN_AGE_SUPPLIES.compass] }))
        .withTurnOf(alice),
    );

    table.useCardAction(alice, mouth, checkForACompass);
    table.answerOnly('first');
    table.answerOnly('second');

    expect(table.state.order[zoneKey(scenarioDeck(explorationDeck))]).toEqual([
      second,
      third,
      first,
    ]);
  });
});
