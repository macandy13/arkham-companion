import {
  campaign,
  campaignId,
  scenarioId,
  type CampaignLog,
  type CampaignDefinition,
  type CardCode,
  type ChaosToken,
  type Difficulty,
  type InterludeDefinition,
  type RecordStory,
} from '@arkham/engine';
import { campaignContext, daisy, roland } from '@arkham/engine/test/utils';
import { describe, expect, it } from 'vitest';
import { BLOOD_ON_THE_ALTAR_CODES } from '../blood_on_the_altar/cards';
import {
  ARMITAGES_FATE,
  DUNWICH_PROLOGUE,
  THE_SURVIVORS,
  returnToTheDunwichLegacy,
  theDunwichLegacy,
} from './campaign';
import { DUNWICH_STORY } from './story';
import { DUNWICH_STORY_CARD_CODES } from './story_cards';

const extracurricularActivity = scenarioId('extracurricular-activity');
const theHouseAlwaysWins = scenarioId('the-house-always-wins');
const theMiskatonicMuseum = scenarioId('the-miskatonic-museum');
const theEssexCountyExpress = scenarioId('the-essex-county-express');
const bloodOnTheAltar = scenarioId('blood-on-the-altar');
const undimensionedAndUnseen = scenarioId('undimensioned-and-unseen');
const whereDoomAwaits = scenarioId('where-doom-awaits');
const lostInTimeAndSpace = scenarioId('lost-in-time-and-space');

/** A new Dunwich campaign of roland and daisy, before the prologue, of `definition`. */
function newCampaign(definition: CampaignDefinition = theDunwichLegacy): CampaignLog {
  return campaign.executeCommand(
    campaignContext,
    campaign.createEmptyLog(),
    campaign.compileStart(definition, {
      campaignId: campaignId('dunwich_legacy'),
      difficulty: 'standard',
      investigators: [roland.code, daisy.code],
    }),
  ).log;
}

/** The prologue's options, in the order it asks them. */
const LOOK_FOR = { 'Professor Rice': 0, 'Dr. Morgan': 1 } as const;

/**
 * `log` with its prologue written (`prologue`, the original campaign's by default), the players
 * having chosen to look for `first` first.
 */
function afterPrologue(
  log: CampaignLog,
  first: keyof typeof LOOK_FOR,
  prologue: InterludeDefinition = DUNWICH_PROLOGUE,
): CampaignLog {
  const proposal = campaign.proposeInterlude(log, prologue, [LOOK_FOR[first]]);
  const confirmed =
    proposal.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
      : [];
  return campaign.applyInterlude(campaignContext, log, prologue, confirmed).log;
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
  it('plays Extracurricular Activity, The House Always Wins, The Miskatonic Museum, The Essex County Express, Blood on the Altar, Undimensioned and Unseen, Where Doom Awaits, then Lost in Time and Space', () => {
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
      'undimensioned-and-unseen',
      'where-doom-awaits',
      'lost-in-time-and-space',
    ]);
  });

  it('shows the names sacrificed to Yog-Sothoth as a list and the brood escaped as a tally on the campaign log', () => {
    expect(theDunwichLegacy.log.sheets).toEqual([
      { kind: 'nameList', record: 'sacrificedToYogSothoth' },
      { kind: 'tally', record: 'broodEscapedIntoTheWild' },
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
        undimensionedAndUnseen,
        whereDoomAwaits,
        lostInTimeAndSpace,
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
        undimensionedAndUnseen,
        whereDoomAwaits,
        lostInTimeAndSpace,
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

describe("The Dunwich Legacy's Interlude II, The Survivors", () => {
  const story = DUNWICH_STORY;
  const codes = BLOOD_ON_THE_ALTAR_CODES;

  /**
   * A campaign that has played through Blood on the Altar, its log holding `records` (and the
   * cards in `earned` in roland's deck).
   */
  function afterBloodOnTheAltar(
    records: readonly RecordStory[],
    earned: readonly CardCode[] = [],
  ): CampaignLog {
    let log = afterPrologue(newCampaign(), 'Professor Rice');
    for (let i = 0; i < 5; i++) log = played(log, { unconsciousForSeveralHours: false });
    return campaign.executeCommands(campaignContext, log, [
      ...records,
      ...earned.map((card) => ({ type: 'EarnCard' as const, code: roland.code, card })),
    ]).log;
  }

  /** The log records "Sacrificed to Yog-Sothoth": `names`. */
  const sacrificed = (...names: string[]): RecordStory => ({
    type: 'RecordStory',
    key: story.sacrificedToYogSothoth,
    value: { kind: 'list', entries: names },
  });

  /** What The Survivors proposes for `log`, each record by its key, each card offer by its card. */
  function proposed(log: CampaignLog): string[] {
    const proposal = campaign.proposeInterlude(log, THE_SURVIVORS, []);
    if (proposal.kind !== 'changes') return [];
    return proposal.changes.flatMap((change) => {
      if (change.kind === 'choice') {
        const [first] = change.options;
        return first?.type === 'EarnCard' ? [`may earn ${first.card}`] : [];
      }
      return change.kind === 'command' && change.command.type === 'RecordStory'
        ? [change.command.key]
        : [];
    });
  }

  it.each([
    { ritual: 'not completed', records: [], due: THE_SURVIVORS },
    {
      ritual: 'completed',
      records: [
        {
          type: 'RecordStory' as const,
          key: story.ritualWasCompleted,
          value: { kind: 'flag' as const, value: true },
        },
      ],
      due: undefined,
    },
  ])('is due after Blood on the Altar with the ritual $ritual: $due.id', ({ records, due }) => {
    expect(campaign.findDueInterlude(theDunwichLegacy, afterBloodOnTheAltar(records))).toBe(due);
  });

  it('records each one not sacrificed as surviving and offers their cards, then the Powder of Ibn-Ghazi once', () => {
    const log = afterBloodOnTheAltar([sacrificed('Zebulon Whateley', 'Dr. Henry Armitage')]);

    expect(proposed(log)).toEqual([
      story.warrenRiceSurvived,
      `may earn ${codes.professorWarrenRice}`,
      story.francisMorganSurvived,
      `may earn ${codes.drFrancisMorgan}`,
      story.earlSawyerSurvived,
      `may earn ${codes.earlSawyer}`,
      `may earn ${codes.powderOfIbnGhazi}`,
    ]);
  });

  it('offers no Powder of Ibn-Ghazi once Dr. Armitage, Professor Rice and Dr. Morgan were all sacrificed', () => {
    const log = afterBloodOnTheAltar([
      sacrificed('Dr. Henry Armitage', 'Professor Warren Rice', 'Dr. Francis Morgan'),
    ]);

    expect(proposed(log)).toEqual([
      story.zebulonWhateleySurvived,
      `may earn ${codes.zebulonWhateley}`,
      story.earlSawyerSurvived,
      `may earn ${codes.earlSawyer}`,
    ]);
  });

  it("records Professor Rice surviving but offers no second copy while he and the Powder of Ibn-Ghazi are already in roland's deck", () => {
    const log = afterBloodOnTheAltar(
      [sacrificed('Dr. Henry Armitage', 'Dr. Francis Morgan', 'Zebulon Whateley', 'Earl Sawyer')],
      [codes.professorWarrenRice, codes.powderOfIbnGhazi],
    );

    expect(proposed(log)).toEqual([story.warrenRiceSurvived]);
  });
});

describe('Return to The Dunwich Legacy', () => {
  /** The Return to campaign's own prologue, which offers its versions of the two openers. */
  const returnToPrologue = (): InterludeDefinition => {
    const prologue = campaign.findDueInterlude(
      returnToTheDunwichLegacy,
      newCampaign(returnToTheDunwichLegacy),
    );
    if (!prologue) throw new Error('no prologue due');
    return prologue;
  };

  it('plays each scenario’s Return to version, Return to The House Always Wins first once the players look for Dr. Morgan first', () => {
    const log = afterPrologue(
      newCampaign(returnToTheDunwichLegacy),
      'Dr. Morgan',
      returnToPrologue(),
    );

    expect(log.scenarioIds).toEqual([
      scenarioId('return-to-the-house-always-wins'),
      scenarioId('return-to-extracurricular-activity'),
      scenarioId('return-to-the-miskatonic-museum'),
      scenarioId('return-to-the-essex-county-express'),
      scenarioId('return-to-blood-on-the-altar'),
      scenarioId('return-to-undimensioned-and-unseen'),
      scenarioId('return-to-where-doom-awaits'),
      scenarioId('return-to-lost-in-time-and-space'),
    ]);
  });

  it.each([
    { pick: 'Professor Rice' as const, first: 'return-to-extracurricular-activity' },
    { pick: 'Dr. Morgan' as const, first: 'return-to-the-house-always-wins' },
  ])('plays $first first once the players look for $pick first', ({ pick, first }) => {
    const log = afterPrologue(newCampaign(returnToTheDunwichLegacy), pick, returnToPrologue());

    expect(log.scenarioIds[0]).toBe(scenarioId(first));
  });

  it('reads Armitage’s Fate once both Return to openers are played', () => {
    let log = afterPrologue(
      newCampaign(returnToTheDunwichLegacy),
      'Professor Rice',
      returnToPrologue(),
    );
    log = played(log, { unconsciousForSeveralHours: false });
    log = played(log, { unconsciousForSeveralHours: false });

    expect(campaign.findDueInterlude(returnToTheDunwichLegacy, log)?.id).toBe(ARMITAGES_FATE.id);
  });

  it('reads The Survivors after Return to Blood on the Altar', () => {
    const survivors = returnToTheDunwichLegacy.interludes?.find(
      ({ id }) => id === THE_SURVIVORS.id,
    );

    expect(survivors?.afterScenario).toBe(scenarioId('return-to-blood-on-the-altar'));
  });
});
