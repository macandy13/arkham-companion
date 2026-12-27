import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { cardIn, pendingIds } from '@arkham/engine/test/utils';
import { ANTS_DECISION, HEART_OF_THE_ELDERS_CODES, heartOfTheEldersCards } from './cards';

describe('Ants!', () => {
  const alice = investigatorId('alice');
  const jungle = instanceId('jungle');

  it('asks alice to discard once for each of the 2 points she failed by', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(jungle, blankLocation('jungle'), { revealed: true })
        .withInvestigator(alice, { locationId: jungle })
        .withCard(
          instanceId('ants'),
          cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.ants),
          encounterDeck,
        ),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Ants!'));
    table.resolveTest({ failedBy: 2 });
    const asked = pendingIds(table.state);
    table.answerDecision(ANTS_DECISION, 'scenario.heartOfTheEldersPartOne.ants.hand');
    table.answerDecision(ANTS_DECISION, 'scenario.heartOfTheEldersPartOne.ants.playArea');
    const deferred = table.events.flatMap((event) =>
      event.type === 'CommandDeferred' ? [event.command.type] : [],
    );

    expect(asked).toEqual([ANTS_DECISION]);
    expect(deferred).toEqual(['DiscardFromHand', 'DiscardAsset']);
  });
});
