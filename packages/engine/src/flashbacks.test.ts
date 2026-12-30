import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  execute,
  instanceId,
  investigatorId,
  newGame,
  readFlashback,
  addToStoryList,
  removeChaosToken,
  type StoryValue,
  type UseCardAction,
} from './index';
import { makeCampaignLog } from '../test/utils';

const bonePit = instanceId('bone_ridden_pit');
const alice = investigatorId('alice');
const memoriesRecovered = 'memories_recovered';
const devilBattle = 'a battle with a horrifying devil';
const dawsonMeeting = 'a meeting with Thomas Dawson';
const memories = (...entries: string[]): StoryValue => ({ kind: 'list', entries });

/**
 * Alice on her turn in the Bone-Ridden Pit, whose action reads Flashback II: it records "a battle
 * with a horrifying devil" under "Memories Recovered" and removes 1 cultist token from the bag for the rest of the campaign.
 * The bag holds a skull and a cultist.
 */
const pitGame = newGame()
  .withLocation(
    bonePit,
    blankLocation('bone_ridden_pit', {
      actions: [
        {
          effects: [
            readFlashback(2),
            addToStoryList(memoriesRecovered, [devilBattle]),
            removeChaosToken('cultist', 'campaign'),
          ],
        },
      ],
    }),
    { revealed: true },
  )
  .withInvestigator(alice, { locationId: bonePit })
  .withTurnOf(alice)
  .withChaosBag(['skull', 'cultist']);
/** The same table in a campaign whose log holds no memories yet. */
const inCampaign = pitGame.withCampaign(makeCampaignLog({}));
const takesThePitsAction: UseCardAction = {
  type: 'UseCardAction',
  investigatorId: alice,
  cardId: bonePit,
  action: 0,
};

describe('a card that reads a flashback (The Innsmouth Conspiracy)', () => {
  it('leaves Flashback II to Alice to read in the campaign guide', () => {
    const { context, state } = inCampaign.start();

    const { events } = execute(context, state, takesThePitsAction);

    expect(events).toContainEqual({
      type: 'CommandDeferred',
      command: {
        type: 'ReadFlashback',
        investigatorId: alice,
        flashback: 2,
        source: { cardId: bonePit, window: 'action' },
      },
    });
  });

  it('records the memory and removes the cultist token for the campaign', () => {
    const { context, state } = inCampaign.start();

    const { state: after } = execute(context, state, takesThePitsAction);

    expect([
      after.campaign?.story[memoriesRecovered],
      after.chaosBag,
      after.chaosBagChanges,
    ]).toEqual([memories(devilBattle), ['skull'], [{ token: 'cultist', change: 'remove' }]]);
  });

  it('records nothing in a standalone game but still removes the cultist token', () => {
    const { context, state } = pitGame.start();

    const { state: after } = execute(context, state, takesThePitsAction);

    expect([after.campaign, after.chaosBag]).toEqual([undefined, ['skull']]);
  });

  it('records nothing again for a memory the log holds already, still removing the token', () => {
    const { context, state } = pitGame
      .withCampaign(makeCampaignLog({ story: { [memoriesRecovered]: memories(devilBattle) } }))
      .start();

    const { state: after } = execute(context, state, takesThePitsAction);

    expect([after.storyRecordedInGame ?? [], after.chaosBag]).toEqual([[], ['skull']]);
  });

  it('adds the memory after the meeting with Thomas Dawson the log holds already', () => {
    const { context, state } = pitGame
      .withCampaign(makeCampaignLog({ story: { [memoriesRecovered]: memories(dawsonMeeting) } }))
      .start();

    const { state: after } = execute(context, state, takesThePitsAction);

    expect(after.campaign?.story[memoriesRecovered]).toEqual(memories(dawsonMeeting, devilBattle));
  });
});
