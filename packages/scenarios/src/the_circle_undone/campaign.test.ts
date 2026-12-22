import { describe, expect, it } from 'vitest';
import { campaign } from '@arkham/engine';
import { makeCampaignLog } from '@arkham/engine/test/utils';
import { CIRCLE_STORY, disappearanceAtTheTwilightEstate, theCircleUndone } from '../index';

describe('The Circle Undone: the tarot reading before The Witching Hour', () => {
  /** The team's log once the prologue is played. */
  const afterPrologue = makeCampaignLog({
    scenarioIds: theCircleUndone.scenarios,
    playedScenarios: [
      { scenarioId: disappearanceAtTheTwilightEstate.id, outcome: { kind: 'noResolution' } },
    ],
    position: 1,
  });
  const reading = campaign.findDueInterlude(theCircleUndone, afterPrologue);
  /** The commands the fate choice writes for the answer at `answer` (0 accept, 1 reject). */
  const written = (answer: number) => {
    const proposal = reading && campaign.proposeInterlude(afterPrologue, reading, [answer]);
    return proposal?.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
      : [];
  };

  it('is due once the prologue is played', () => {
    expect(reading?.afterScenario).toBe(disappearanceAtTheTwilightEstate.id);
  });

  it.each([
    { fate: 'accepting', answer: 0, record: CIRCLE_STORY.acceptedYourFate, token: 'tablet' },
    { fate: 'rejecting', answer: 1, record: CIRCLE_STORY.rejectedYourFate, token: 'elderThing' },
  ])('records $fate the fate and adds 2 $token tokens to the bag', ({ answer, record, token }) => {
    expect(written(answer)).toEqual(
      expect.arrayContaining([
        { type: 'RecordStory', key: record, value: { kind: 'flag', value: true } },
        { type: 'AddChaosToken', token },
      ]),
    );
    expect(written(answer).filter((command) => command.type === 'AddChaosToken')).toHaveLength(2);
  });

  it('lets the team pick who earns The Tower · XVI and Ace of Rods when accepting, the lead for both', () => {
    const proposal = reading && campaign.proposeInterlude(afterPrologue, reading, [0]);
    const earned =
      proposal?.kind === 'changes'
        ? proposal.changes.flatMap((change) =>
            change.kind === 'choice' && change.options[0]?.type === 'EarnCard'
              ? [change.options[0].card]
              : [],
          )
        : [];

    expect(earned).toEqual(['05042', '05040']);
  });
});
