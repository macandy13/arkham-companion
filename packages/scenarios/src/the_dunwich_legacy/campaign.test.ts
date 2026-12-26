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
const theMiskatonicMuseum = scenarioId('the-miskatonic-museum');
const theEssexCountyExpress = scenarioId('the-essex-county-express');
const bloodOnTheAltar = scenarioId('blood-on-the-altar');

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

/** The prologue's options, in the order it asks them. */
const LOOK_FOR = { 'Professor Rice': 0, 'Dr. Morgan': 1 } as const;

/** `log` with its prologue written, the players having chosen to look for `first` first. */
function afterPrologue(log: CampaignLog, first: keyof typeof LOOK_FOR): CampaignLog {
  const proposal = campaign.proposeInterlude(log, DUNWICH_PROLOGUE, [LOOK_FOR[first]]);
  const confirmed =
    proposal.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
      : [];
  return campaign.applyInterlude(campaignContext, log, DUNWICH_PROLOGUE, confirmed).log;
}

/** `log` with its next scenario played, its game having left the investigators as `ending` says. */
function played(log: CampaignLog, ending: { unconsciousForSeveralHours: boolean }): CampaignLog {
  const commands = [
    ...(ending.unconsciousForSeveralHours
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
  it('plays Extracurricular Activity, The House Always Wins, The Miskatonic Museum, The Essex County Express, then Blood on the Altar', () => {
    const start = campaign.compileStart(theDunwichLegacy, {
      campaignId: campaignId('dunwich_legacy'),
      difficulty: 'standard',
      investigators: [roland.code],
    });

    expect(start.scenarioIds).toEqual([
      'extracurricular-activity',
      'the-house-always-wins',
      'the-miskatonic-museum',
      'the-essex-county-express',
      'blood-on-the-altar',
    ]);
  });

  it('shows the names sacrificed to Yog-Sothoth as a list on the campaign log', () => {
    expect(theDunwichLegacy.log.sheets).toEqual([
      { kind: 'nameList', record: 'sacrificedToYogSothoth' },
    ]);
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
      pick: 'Professor Rice' as const,
      order: [
        extracurricularActivity,
        theHouseAlwaysWins,
        theMiskatonicMuseum,
        theEssexCountyExpress,
        bloodOnTheAltar,
      ],
    },
    {
      pick: 'Dr. Morgan' as const,
      order: [
        theHouseAlwaysWins,
        extracurricularActivity,
        theMiskatonicMuseum,
        theEssexCountyExpress,
        bloodOnTheAltar,
      ],
    },
  ])(
    'plays the scenarios in the order $order once the players look for $pick first',
    ({ pick, order }) => {
      expect(afterPrologue(newCampaign(), pick).scenarioIds).toEqual(order);
    },
  );
});

describe("The Dunwich Legacy's Interlude I, Armitage's Fate", () => {
  it.each([
    { first: 'Professor Rice' as const, after: 'one scenario', scenarios: 1, due: undefined },
    { first: 'Professor Rice' as const, after: 'both', scenarios: 2, due: ARMITAGES_FATE },
    { first: 'Dr. Morgan' as const, after: 'one scenario', scenarios: 1, due: undefined },
    { first: 'Dr. Morgan' as const, after: 'both', scenarios: 2, due: ARMITAGES_FATE },
  ])(
    'is due after $after when the players looked for $first first: $due.id',
    ({ first, scenarios, due }) => {
      let log = afterPrologue(newCampaign(), first);
      for (let i = 0; i < scenarios; i++) log = played(log, { unconsciousForSeveralHours: false });

      expect(campaign.findDueInterlude(theDunwichLegacy, log)).toBe(due);
    },
  );

  it('records Armitage kidnapped and gives roland and daisy 2 bonus experience after the investigators were unconscious for several hours', () => {
    const log = played(
      played(afterPrologue(newCampaign(), 'Professor Rice'), { unconsciousForSeveralHours: false }),
      { unconsciousForSeveralHours: true },
    );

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
    const log = played(
      played(afterPrologue(newCampaign(), 'Professor Rice'), { unconsciousForSeveralHours: false }),
      { unconsciousForSeveralHours: false },
    );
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
