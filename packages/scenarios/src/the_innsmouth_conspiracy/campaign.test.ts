import {
  campaign,
  campaignId,
  type CampaignLog,
  type ChaosToken,
  type Difficulty,
  scenarioId,
} from '@arkham/engine';
import { campaignContext, daisy, roland } from '@arkham/engine/test/utils';
import { describe, expect, it } from 'vitest';
import { PUZZLE_PIECES, theInnsmouthConspiracy } from './campaign';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY, type InnsmouthMemory } from './story';

/** An Innsmouth campaign of roland and daisy after The Pit of Despair, which recovered `memories`. */
function afterThePit(memories: readonly InnsmouthMemory[]): CampaignLog {
  const start = campaign.executeCommand(
    campaignContext,
    campaign.createEmptyLog(),
    campaign.compileStart(theInnsmouthConspiracy, {
      campaignId: campaignId('innsmouth_conspiracy'),
      difficulty: 'standard',
      investigators: [roland.code, daisy.code],
    }),
  ).log;
  return campaign.executeCommands(campaignContext, start, [
    ...(memories.length > 0
      ? [
          {
            type: 'RecordStory' as const,
            key: INNSMOUTH_STORY.memoriesRecovered,
            value: { kind: 'list' as const, entries: memories },
          },
        ]
      : []),
    { type: 'AdvanceScenario' as const, outcome: { kind: 'noResolution' as const } },
  ]).log;
}

describe('The Innsmouth Conspiracy campaign definition', () => {
  it('plays The Pit of Despair, then The Vanishing of Elina Harper', () => {
    expect(theInnsmouthConspiracy.scenarios).toEqual([
      scenarioId('the-pit-of-despair'),
      scenarioId('the-vanishing-of-elina-harper'),
    ]);
  });

  it('notes the mission’s outcome and each Suspect out for blood', () => {
    expect(theInnsmouthConspiracy.log.notes).toEqual([
      'theMissionFailed',
      'theMissionWasSuccessful',
      'brianBurnhamIsOutForBlood',
      'otheraGilmanIsOutForBlood',
      'joyceLittleIsOutForBlood',
      'barnabasMarshIsOutForBlood',
      'zadokAllenIsOutForBlood',
      'robertFriendlyIsOutForBlood',
    ]);
  });

  it('lists the memories the flashbacks recovered as names under Memories Recovered', () => {
    expect(theInnsmouthConspiracy.log.sheets).toEqual([
      { kind: 'nameList', record: 'memoriesRecovered' },
    ]);
  });

  // prettier-ignore
  it.each<{ difficulty: Difficulty; bag: ChaosToken[] }>([
    { difficulty: 'easy', bag: ['+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2', 'skull', 'skull', 'cultist', 'cultist', 'tablet', 'tablet', 'elderThing', 'elderThing', 'autoFail', 'elderSign'] },
    { difficulty: 'standard', bag: ['+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4', 'skull', 'skull', 'cultist', 'cultist', 'tablet', 'tablet', 'elderThing', 'elderThing', 'autoFail', 'elderSign'] },
    { difficulty: 'hard', bag: ['0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5', 'skull', 'skull', 'cultist', 'cultist', 'tablet', 'tablet', 'elderThing', 'elderThing', 'autoFail', 'elderSign'] },
    { difficulty: 'expert', bag: ['0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8', 'skull', 'skull', 'cultist', 'cultist', 'tablet', 'tablet', 'elderThing', 'elderThing', 'autoFail', 'elderSign'] },
  ])('fills the chaos bag of $difficulty as the campaign guide lists it', ({ difficulty, bag }) => {
    const start = campaign.compileStart(theInnsmouthConspiracy, {
      campaignId: campaignId('innsmouth_conspiracy'),
      difficulty,
      investigators: [roland.code],
    });

    expect(start.chaosBag).toEqual(bag);
  });
});

describe("The Innsmouth Conspiracy's Interlude I, Puzzle Pieces", () => {
  it('is due after The Pit of Despair', () => {
    expect(campaign.findDueInterlude(theInnsmouthConspiracy, afterThePit([]))).toBe(PUZZLE_PIECES);
  });

  it('gives roland and daisy 1 experience for each of the two memories recovered, then reminds them not to spend it yet', () => {
    const log = afterThePit([
      INNSMOUTH_MEMORIES.aMeetingWithThomasDawson,
      INNSMOUTH_MEMORIES.anEncounterWithASecretCult,
    ]);

    expect(campaign.proposeInterlude(log, PUZZLE_PIECES, [])).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: { type: 'AwardXp', code: roland.code, amount: 1 } },
        { kind: 'command', command: { type: 'AwardXp', code: daisy.code, amount: 1 } },
        { kind: 'command', command: { type: 'AwardXp', code: roland.code, amount: 1 } },
        { kind: 'command', command: { type: 'AwardXp', code: daisy.code, amount: 1 } },
        { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.puzzlePieces.doNotSpend' },
      ],
    });
  });

  it('changes nothing when no memory was recovered', () => {
    expect(campaign.proposeInterlude(afterThePit([]), PUZZLE_PIECES, [])).toEqual({
      kind: 'changes',
      changes: [],
    });
  });
});
