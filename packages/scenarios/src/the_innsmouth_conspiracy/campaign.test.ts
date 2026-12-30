import {
  campaign,
  campaignId,
  type CampaignLog,
  type ChaosToken,
  type Difficulty,
  scenarioId,
} from '@arkham/engine';
import {
  campaignContext,
  daisy,
  daisyMember,
  makeCampaignLog,
  roland,
  rolandMember,
} from '@arkham/engine/test/utils';
import { VANISHING_OF_ELINA_HARPER_CODES } from '../the_vanishing_of_elina_harper/cards';
import { describe, expect, it } from 'vitest';
import { PUZZLE_PIECES, THE_SYZYGY, theInnsmouthConspiracy } from './campaign';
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
  it('plays The Pit of Despair, The Vanishing of Elina Harper, then In Too Deep', () => {
    expect(theInnsmouthConspiracy.scenarios).toEqual([
      scenarioId('the-pit-of-despair'),
      scenarioId('the-vanishing-of-elina-harper'),
      scenarioId('in-too-deep'),
    ]);
  });

  it('notes the mission’s outcome, each Suspect out for blood, the underlined Hideout and how In Too Deep ended', () => {
    expect(theInnsmouthConspiracy.log.notes).toEqual([
      'theMissionFailed',
      'theMissionWasSuccessful',
      'brianBurnhamIsOutForBlood',
      'otheraGilmanIsOutForBlood',
      'joyceLittleIsOutForBlood',
      'barnabasMarshIsOutForBlood',
      'zadokAllenIsOutForBlood',
      'robertFriendlyIsOutForBlood',
      'innsmouthJailIsUnderlined',
      'shorewardSlumsIsUnderlined',
      'sawboneAlleyIsUnderlined',
      'theHouseOnWaterStreetIsUnderlined',
      'esotericOrderOfDagonIsUnderlined',
      'newChurchGreenIsUnderlined',
      'madeItSafelyToTheirVehicles',
      'innsmouthWasConsumedByTheRisingTide',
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

describe("The Innsmouth Conspiracy's Interlude II, The Syzygy", () => {
  const takeElina = 0;
  const leaveElinaOut = 1;
  const spendExperience = {
    kind: 'byHand',
    textKey: 'story.theInnsmouthConspiracy.theSyzygy.spendExperience',
  } as const;

  /** Roland and Daisy after The Vanishing of Elina Harper, whose resolution recorded `record`. */
  function afterTheVanishing(
    record:
      typeof INNSMOUTH_STORY.theMissionFailed | typeof INNSMOUTH_STORY.theMissionWasSuccessful,
  ): CampaignLog {
    return makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story: { [record]: { kind: 'flag', value: true } },
    });
  }

  it('is due after The Vanishing of Elina Harper, which follows Puzzle Pieces', () => {
    const afterTheInterlude = campaign.applyInterlude(
      campaignContext,
      afterThePit([]),
      PUZZLE_PIECES,
      [],
    ).log;
    const log = campaign.executeCommands(campaignContext, afterTheInterlude, [
      { type: 'AdvanceScenario', outcome: { kind: 'noResolution' } },
    ]).log;

    expect(campaign.findDueInterlude(theInnsmouthConspiracy, log)).toBe(THE_SYZYGY);
  });

  it('asks whether anyone takes Elina Harper after the mission was successful', () => {
    const log = afterTheVanishing(INNSMOUTH_STORY.theMissionWasSuccessful);

    expect(campaign.proposeInterlude(log, THE_SYZYGY, [])).toMatchObject({
      kind: 'question',
      question: { questionKey: 'story.theInnsmouthConspiracy.theSyzygy.elinaHarper.question' },
    });
  });

  it('lets the investigator the players pick add Elina Harper, then reminds them to spend their experience', () => {
    const log = afterTheVanishing(INNSMOUTH_STORY.theMissionWasSuccessful);

    expect(campaign.proposeInterlude(log, THE_SYZYGY, [takeElina])).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [rolandMember, daisyMember].map(({ code }) => ({
            type: 'EarnCard',
            code,
            card: VANISHING_OF_ELINA_HARPER_CODES.elinaHarper,
          })),
        },
        spendExperience,
      ],
    });
  });

  it('only reminds them to spend their experience when the players leave Elina Harper out', () => {
    const log = afterTheVanishing(INNSMOUTH_STORY.theMissionWasSuccessful);

    expect(campaign.proposeInterlude(log, THE_SYZYGY, [leaveElinaOut])).toEqual({
      kind: 'changes',
      changes: [spendExperience],
    });
  });

  it('offers no Elina Harper after the mission failed', () => {
    const log = afterTheVanishing(INNSMOUTH_STORY.theMissionFailed);

    expect(campaign.proposeInterlude(log, THE_SYZYGY, [])).toEqual({
      kind: 'changes',
      changes: [spendExperience],
    });
  });
});
