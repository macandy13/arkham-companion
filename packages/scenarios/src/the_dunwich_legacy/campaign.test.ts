import {
  campaign,
  campaignId,
  scenarioId,
  type CampaignLog,
  type ChaosToken,
  type Difficulty,
} from '@arkham/engine';
import { campaignContext, daisy, roland } from '@arkham/engine/test/utils';
import { describe, expect, it } from 'vitest';
import { ARMITAGES_FATE, DUNWICH_PROLOGUE, theDunwichLegacy } from './campaign';
import { DUNWICH_STORY } from './story';
import { DUNWICH_STORY_CARD_CODES } from './story_cards';

const extracurricularActivity = scenarioId('extracurricular-activity');
const theHouseAlwaysWins = scenarioId('the-house-always-wins');

/** A new Dunwich campaign of roland and daisy, before the prologue. */
function newCampaign(): CampaignLog {
  return campaign.executeCommand(
    campaignContext,
    campaign.createEmptyLog(),
    campaign.compileStart(theDunwichLegacy, {
      campaignId: campaignId('dunwich_legacy'),
      difficulty: 'standard',
      investigators: [roland.code, daisy.code],
    }),
  ).log;
}

/** `log` with its prologue written, the players having picked the option `answer`. */
function afterPrologue(log: CampaignLog, answer: number): CampaignLog {
  const proposal = campaign.proposeInterlude(log, DUNWICH_PROLOGUE, [answer]);
  const confirmed =
    proposal.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
      : [];
  return campaign.applyInterlude(campaignContext, log, DUNWICH_PROLOGUE, confirmed).log;
}

/** `log` with its next scenario played; with `unconscious` its game left the investigators unconscious for several hours. */
function played(log: CampaignLog, unconscious = false): CampaignLog {
  const commands = [
    ...(unconscious
      ? [
          {
            type: 'RecordStory' as const,
            key: DUNWICH_STORY.unconsciousForSeveralHours,
            value: { kind: 'flag' as const, value: true },
          },
        ]
      : []),
    { type: 'AdvanceScenario' as const, outcome: { kind: 'noResolution' as const } },
  ];
  return campaign.executeCommands(campaignContext, log, commands).log;
}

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

describe('The Dunwich Legacy prologue', () => {
  it('is read before the first scenario', () => {
    expect(campaign.findDueInterlude(theDunwichLegacy, newCampaign())).toBe(DUNWICH_PROLOGUE);
  });

  it.each([
    {
      pick: 'Professor Rice',
      answer: 0,
      order: [extracurricularActivity, theHouseAlwaysWins],
    },
    {
      pick: 'Dr. Morgan',
      answer: 1,
      order: [theHouseAlwaysWins, extracurricularActivity],
    },
  ])(
    'plays the scenarios in the order $order once the players look for $pick first',
    ({ answer, order }) => {
      expect(afterPrologue(newCampaign(), answer).scenarioIds).toEqual(order);
    },
  );
});

describe("The Dunwich Legacy's Interlude I, Armitage's Fate", () => {
  it.each([
    { first: 'Professor Rice', answer: 0, after: 'one scenario', scenarios: 1, due: undefined },
    { first: 'Professor Rice', answer: 0, after: 'both', scenarios: 2, due: ARMITAGES_FATE },
    { first: 'Dr. Morgan', answer: 1, after: 'one scenario', scenarios: 1, due: undefined },
    { first: 'Dr. Morgan', answer: 1, after: 'both', scenarios: 2, due: ARMITAGES_FATE },
  ])(
    'is due after $after when the players looked for $first first: $due.id',
    ({ answer, scenarios, due }) => {
      let log = afterPrologue(newCampaign(), answer);
      for (let i = 0; i < scenarios; i++) log = played(log);

      expect(campaign.findDueInterlude(theDunwichLegacy, log)).toBe(due);
    },
  );

  it('records Armitage kidnapped and gives roland and daisy 2 bonus experience after the investigators were unconscious for several hours', () => {
    const log = played(played(afterPrologue(newCampaign(), 0)), true);

    expect(campaign.proposeInterlude(log, ARMITAGES_FATE, [])).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: DUNWICH_STORY.henryArmitageKidnapped,
            value: { kind: 'flag', value: true },
          },
        },
        { kind: 'command', command: { type: 'AwardXp', code: roland.code, amount: 2 } },
        { kind: 'command', command: { type: 'AwardXp', code: daisy.code, amount: 2 } },
      ],
    });
  });

  it('records Armitage rescued and lets roland or daisy add him to their deck otherwise', () => {
    const log = played(played(afterPrologue(newCampaign(), 0)));
    const armitage = DUNWICH_STORY_CARD_CODES.drHenryArmitage;

    expect(campaign.proposeInterlude(log, ARMITAGES_FATE, [])).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: DUNWICH_STORY.rescuedHenryArmitage,
            value: { kind: 'flag', value: true },
          },
        },
        {
          kind: 'choice',
          options: [
            { type: 'EarnCard', code: roland.code, card: armitage },
            { type: 'EarnCard', code: daisy.code, card: armitage },
          ],
        },
      ],
    });
  });
});
