import { describe, expect, it } from 'vitest';
import { campaign, interludeId } from '@arkham/engine';
import { makeCampaignLog } from '@arkham/engine/test/utils';
import {
  atDeathsDoorstep,
  CIRCLE_STORY,
  disappearanceAtTheTwilightEstate,
  theCircleUndone,
  theWitchingHour,
} from '../index';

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

describe("The Circle Undone: Interlude II after At Death's Doorstep", () => {
  /** The team's log once At Death's Doorstep is played and wrote the flag `ending`. */
  const afterDoorstep = (ending: string) =>
    makeCampaignLog({
      scenarioIds: theCircleUndone.scenarios,
      playedScenarios: [
        { scenarioId: disappearanceAtTheTwilightEstate.id, outcome: { kind: 'noResolution' } },
        { scenarioId: theWitchingHour.id, outcome: { kind: 'noResolution' } },
        { scenarioId: atDeathsDoorstep.id, outcome: { kind: 'noResolution' } },
      ],
      playedInterludes: [interludeId('your-fate')],
      position: 3,
      story: { [ending]: { kind: 'flag', value: true } },
    });
  const escaped = afterDoorstep(CIRCLE_STORY.escapedTheSpectralRealm);
  const interlude = campaign.findDueInterlude(theCircleUndone, escaped);
  /** The commands the interlude writes for the players' `answers`, in the order it asks them. */
  const written = (answers: number[]) => {
    const proposal = interlude && campaign.proposeInterlude(escaped, interlude, answers);
    return proposal?.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
      : [];
  };
  const flag = (key: string) => ({
    type: 'RecordStory',
    key,
    value: { kind: 'flag', value: true },
  });

  it('is due once the investigators escaped the spectral realm (R1)', () => {
    expect(interlude?.id).toBe(interludeId('the-price-of-progress'));
  });

  it.each([
    ['learned nothing of the Lodge’s schemes (R2)', CIRCLE_STORY.learnedNothingOfTheLodgesSchemes],
    ['are never seen or heard from again (R3)', CIRCLE_STORY.neverSeenOrHeardFromAgain],
  ])('is skipped when the investigators %s', (_, ending) => {
    expect(campaign.findDueInterlude(theCircleUndone, afterDoorstep(ending))).toBeUndefined();
  });

  it.each<{ where: string; answers: number[] }>([
    { where: 'in the victory display', answers: [0] },
    { where: 'nowhere, with more Silver Twilight enemies in the victory display', answers: [2, 0] },
    { where: 'nowhere, with as many Silver Twilight enemies in each', answers: [2, 1] },
  ])(
    'records Josef gone into the mist and the team enemies of the Lodge with Josef $where',
    ({ answers }) => {
      expect(written(answers)).toEqual([
        flag(CIRCLE_STORY.josefDisappearedIntoTheMist),
        flag(CIRCLE_STORY.enemiesOfTheLodge),
      ]);
    },
  );

  it('records Josef rescued and gives 2 bonus experience with Josef beneath the Entry Hall', () => {
    expect(written([1, 0])).toEqual(
      expect.arrayContaining([
        flag(CIRCLE_STORY.rescuedJosef),
        expect.objectContaining({ type: 'AwardXp', amount: 2 }),
      ]),
    );
  });

  it('records Josef alive with more Silver Twilight enemies beneath the Entry Hall', () => {
    expect(written([2, 2, 0])).toEqual([
      flag(CIRCLE_STORY.josefIsAlive),
      flag(CIRCLE_STORY.enemiesOfTheLodge),
    ]);
  });

  it.each<{ answer: string; lodge: number; flags: string[]; cultists: number }>([
    { answer: 'refusing', lodge: 0, flags: [CIRCLE_STORY.enemiesOfTheLodge], cultists: 0 },
    { answer: 'agreeing', lodge: 1, flags: [CIRCLE_STORY.membersOfTheLodge], cultists: 1 },
    {
      answer: 'lying',
      lodge: 2,
      flags: [CIRCLE_STORY.membersOfTheLodge, CIRCLE_STORY.deceivingTheLodge],
      cultists: 1,
    },
  ])(
    'answers the Lodge by $answer: $flags and $cultists cultist token',
    ({ lodge, flags, cultists }) => {
      const commands = written([2, 2, lodge]);

      expect(commands.filter((command) => command.type === 'RecordStory').slice(1)).toEqual(
        flags.map(flag),
      );
      expect(commands.filter((command) => command.type === 'AddChaosToken')).toEqual(
        Array(cultists).fill({ type: 'AddChaosToken', token: 'cultist' }),
      );
    },
  );
});
