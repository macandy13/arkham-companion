import { describe, expect, it } from 'vitest';
import { blankLocation, encounterDeck, instanceId, investigatorId, newGame } from '@arkham/engine';
import {
  answer,
  cardIn,
  pendingIds,
  resolveRevelation,
  runFrom,
  stateAfter,
} from '@arkham/engine/test/utils';
import { ANTS_DECISION, HEART_OF_THE_ELDERS_CODES, heartOfTheEldersCards } from './cards';

describe('Ants!', () => {
  const alice = investigatorId('alice');
  const jungle = instanceId('jungle');
  /** Alice drew Ants! in the jungle, resolved it and failed its agility test by 2. */
  const failedByTwo = () => {
    const { context, state } = newGame()
      .withLocation(jungle, blankLocation('jungle'), { revealed: true })
      .withInvestigator(alice, { locationId: jungle })
      .withCard(
        instanceId('ants'),
        cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.ants),
        encounterDeck,
      )
      .start();
    return {
      context,
      state: stateAfter(
        context,
        state,
        { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
        resolveRevelation('ants'),
        { ...answer('test:ants', 'fail'), margin: 2 },
      ),
    };
  };

  it('asks alice to discard once for each of the 2 points she failed by', () => {
    const { context, state } = failedByTwo();

    const { events } = runFrom(context, state, [
      answer(ANTS_DECISION, 'hand'),
      answer(ANTS_DECISION, 'playArea'),
    ]);
    const deferred = events.flatMap((event) =>
      event.type === 'CommandDeferred' ? [event.command.type] : [],
    );

    expect(pendingIds(state)).toEqual([ANTS_DECISION]);
    expect(deferred).toEqual(['DiscardFromHand', 'DiscardAsset']);
  });
});
