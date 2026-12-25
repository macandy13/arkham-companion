import { campaign, campaignId, type ChaosToken, type Difficulty } from '@arkham/engine';
import { roland } from '@arkham/engine/test/utils';
import { describe, expect, it } from 'vitest';
import { theDunwichLegacy } from './campaign';

describe('The Dunwich Legacy campaign definition', () => {
  it('plays Extracurricular Activity, then The House Always Wins', () => {
    const start = campaign.compileStart(theDunwichLegacy, {
      campaignId: campaignId('dunwich_legacy'),
      difficulty: 'standard',
      investigators: [roland.code],
    });

    expect(start.scenarioIds).toEqual(['extracurricular-activity', 'the-house-always-wins']);
  });

  // prettier-ignore
  it.each<{ difficulty: Difficulty; bag: ChaosToken[] }>([
    { difficulty: 'easy', bag: ['+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'] },
    { difficulty: 'standard', bag: ['+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'] },
    { difficulty: 'hard', bag: ['0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'] },
    { difficulty: 'expert', bag: ['0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8', 'skull', 'skull', 'cultist', 'autoFail', 'elderSign'] },
  ])('fills the chaos bag of $difficulty as the campaign guide lists it', ({ difficulty, bag }) => {
    const start = campaign.compileStart(theDunwichLegacy, {
      campaignId: campaignId('dunwich_legacy'),
      difficulty,
      investigators: [roland.code],
    });

    expect(start.chaosBag).toEqual(bag);
  });
});
