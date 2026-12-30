import { campaign, campaignId, type ChaosToken, type Difficulty } from '@arkham/engine';
import { roland } from '@arkham/engine/test/utils';
import { describe, expect, it } from 'vitest';
import { theInnsmouthConspiracy } from './campaign';

describe('The Innsmouth Conspiracy campaign definition', () => {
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
