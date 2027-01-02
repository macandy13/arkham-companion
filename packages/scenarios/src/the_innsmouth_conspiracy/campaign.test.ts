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
import { INTO_THE_MAELSTROM_RESOLUTIONS } from '../into_the_maelstrom/cards';
import { intoTheMaelstrom } from '../into_the_maelstrom/scenario';
import { VANISHING_OF_ELINA_HARPER_CODES } from '../the_vanishing_of_elina_harper/cards';
import { describe, expect, it } from 'vitest';
import {
  BENEATH_THE_WAVES,
  HIDDEN_TRUTHS,
  INNSMOUTH_EPILOGUE,
  PUZZLE_PIECES,
  THE_SYZYGY,
  theInnsmouthConspiracy,
} from './campaign';
import {
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  THE_HORRIBLE_TRUTH,
  type InnsmouthMemory,
} from './story';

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
  it('plays The Pit of Despair, The Vanishing of Elina Harper, In Too Deep, Devil Reef, Horror in High Gear, A Light in the Fog, The Lair of Dagon, then Into the Maelstrom', () => {
    expect(theInnsmouthConspiracy.scenarios).toEqual([
      scenarioId('the-pit-of-despair'),
      scenarioId('the-vanishing-of-elina-harper'),
      scenarioId('in-too-deep'),
      scenarioId('devil-reef'),
      scenarioId('horror-in-high-gear'),
      scenarioId('a-light-in-the-fog'),
      scenarioId('the-lair-of-dagon'),
      scenarioId('into-the-maelstrom'),
    ]);
  });

  it('notes the mission’s outcome, each Suspect out for blood, the underlined Hideout, how In Too Deep and Devil Reef ended and what was brought to the lighthouse, when Falcon Point was reached, whether they possess the map of and the key to Y’ha-nthlei, how the Order’s ritual, Dagon, the gatekeeper and the gateway fared, and how Into the Maelstrom ended', () => {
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
      'theTideHasGrownStronger',
      'theTerrorOfDevilReefIsStillAlive',
      'theTerrorOfDevilReefIsDead',
      'theIdolWasBroughtToTheLighthouse',
      'theMantleWasBroughtToTheLighthouse',
      'theHeaddressWasBroughtToTheLighthouse',
      'reachedFalconPointBeforeSunrise',
      'reachedFalconPointAfterSunrise',
      'possessAMapOfYhanthlei',
      'possessTheKeyToYhanthlei',
      'theOrdersRitualWasDisrupted',
      'dagonStillSlumbers',
      'dagonHasAwakened',
      'theGatekeeperHasBeenDefeated',
      'theGuardianOfYhanthleiIsDispatched',
      'theGatewayRecognizesYouAsItsRightfulKeeper',
      'escapedYhanthlei',
      'thePlotOfTheDeepOnesWasThwarted',
      'theFloodHasBegun',
      'agentHarpersMissionIsComplete',
      'theRichesOfTheDeepAreLostForever',
      'agentHarpersMissionIsCompleteAtWhatCost',
      'theRichesOfTheDeepAreDestroyedAtWhatCost',
      'theDeepOnesHaveFloodedTheEarth',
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

describe('Interlude III, Beneath the Waves', () => {
  const yesTheKeyWasThere = 0;
  const noItWasNot = 1;
  const log = makeCampaignLog({ investigators: [rolandMember, daisyMember] });

  it('is due after Devil Reef', () => {
    const throughDevilReef = [
      scenarioId('the-pit-of-despair'),
      scenarioId('the-vanishing-of-elina-harper'),
      scenarioId('in-too-deep'),
      scenarioId('devil-reef'),
    ];
    const afterDevilReef = makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: theInnsmouthConspiracy.scenarios,
      playedInterludes: [PUZZLE_PIECES.id, THE_SYZYGY.id],
      playedScenarios: throughDevilReef.map((played) => ({
        scenarioId: played,
        outcome: { kind: 'noResolution' as const },
      })),
      position: throughDevilReef.length,
    });

    expect(campaign.findDueInterlude(theInnsmouthConspiracy, afterDevilReef)).toBe(
      BENEATH_THE_WAVES,
    );
  });

  it('asks first whether the purple key was on the act or held when Devil Reef ended', () => {
    expect(campaign.proposeInterlude(log, BENEATH_THE_WAVES, [])).toMatchObject({
      kind: 'question',
      question: { questionKey: 'story.theInnsmouthConspiracy.beneathTheWaves.purpleKey.question' },
    });
  });

  /** The by-hand reminders that end the interlude, whatever the keys. */
  const reminders = [
    {
      kind: 'byHand',
      textKey: 'story.theInnsmouthConspiracy.beneathTheWaves.returnThomasDawson',
    },
    { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.beneathTheWaves.spendExperience' },
  ];

  it.each<{ key: string; answers: number[]; token: ChaosToken; record: string }>([
    {
      key: 'purple',
      answers: [yesTheKeyWasThere, noItWasNot, noItWasNot],
      token: 'cultist',
      record: INNSMOUTH_STORY.theIdolWasBroughtToTheLighthouse,
    },
    {
      key: 'white',
      answers: [noItWasNot, yesTheKeyWasThere, noItWasNot],
      token: 'tablet',
      record: INNSMOUTH_STORY.theMantleWasBroughtToTheLighthouse,
    },
    {
      key: 'black',
      answers: [noItWasNot, noItWasNot, yesTheKeyWasThere],
      token: 'elderThing',
      record: INNSMOUTH_STORY.theHeaddressWasBroughtToTheLighthouse,
    },
  ])(
    'gives Roland and Daisy 2 experience each, adds the $token and records $record for the $key key alone',
    ({ answers, token, record }) => {
      expect(campaign.proposeInterlude(log, BENEATH_THE_WAVES, answers)).toEqual({
        kind: 'changes',
        changes: [
          { kind: 'command', command: { type: 'AwardXp', code: rolandMember.code, amount: 2 } },
          { kind: 'command', command: { type: 'AwardXp', code: daisyMember.code, amount: 2 } },
          { kind: 'command', command: { type: 'AddChaosToken', token } },
          {
            kind: 'command',
            command: { type: 'RecordStory', key: record, value: { kind: 'flag', value: true } },
          },
          ...reminders,
        ],
      });
    },
  );

  it('only reminds the players of Thomas Dawson and their experience when no key was there', () => {
    expect(
      campaign.proposeInterlude(log, BENEATH_THE_WAVES, [noItWasNot, noItWasNot, noItWasNot]),
    ).toEqual({ kind: 'changes', changes: reminders });
  });

  it('gives Roland 6 experience for all three keys', () => {
    const all = campaign.proposeInterlude(log, BENEATH_THE_WAVES, [
      yesTheKeyWasThere,
      yesTheKeyWasThere,
      yesTheKeyWasThere,
    ]);

    expect(
      all.kind === 'changes'
        ? all.changes.flatMap((change) =>
            change.kind === 'command' &&
            change.command.type === 'AwardXp' &&
            change.command.code === rolandMember.code
              ? [change.command.amount]
              : [],
          )
        : [],
    ).toEqual([2, 2, 2]);
  });
});

describe('Interlude IV, Hidden Truths', () => {
  const yesADeckHoldsOne = 0;
  const noDeckHoldsOne = 1;

  const flag = { kind: 'flag', value: true } as const;

  /** Roland's and Daisy's log holding `records` and the memories `recovered`. */
  const logWith = (records: readonly string[], recovered: readonly InnsmouthMemory[] = []) =>
    makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story: {
        ...Object.fromEntries(records.map((key) => [key, flag])),
        [INNSMOUTH_STORY.memoriesRecovered]: { kind: 'list', entries: [...recovered] },
      },
    });

  /** The by-hand reminders that end the interlude. */
  const reminders = [
    { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.hiddenTruths.returnThomasDawson' },
    { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.hiddenTruths.spendExperience' },
  ];

  /** The proposal's change recording `key`. */
  const recording = (key: string) => ({
    kind: 'command',
    command: { type: 'RecordStory', key, value: flag },
  });

  it('is due after The Lair of Dagon', () => {
    const throughTheLair = [
      scenarioId('the-pit-of-despair'),
      scenarioId('the-vanishing-of-elina-harper'),
      scenarioId('in-too-deep'),
      scenarioId('devil-reef'),
      scenarioId('horror-in-high-gear'),
      scenarioId('a-light-in-the-fog'),
      scenarioId('the-lair-of-dagon'),
    ];
    const afterTheLair = makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: theInnsmouthConspiracy.scenarios,
      playedInterludes: [PUZZLE_PIECES.id, THE_SYZYGY.id, BENEATH_THE_WAVES.id],
      playedScenarios: throughTheLair.map((played) => ({
        scenarioId: played,
        outcome: { kind: 'noResolution' as const },
      })),
      position: throughTheLair.length,
    });

    expect(campaign.findDueInterlude(theInnsmouthConspiracy, afterTheLair)).toBe(HIDDEN_TRUTHS);
  });

  it.each<{ name: string; records: string[]; recovered: InnsmouthMemory[]; dispatched: boolean }>([
    {
      name: 'the Terror dead and the lifecycle of a Deep One recovered',
      records: [INNSMOUTH_STORY.theTerrorOfDevilReefIsDead],
      recovered: [INNSMOUTH_MEMORIES.theLifecycleOfADeepOne],
      dispatched: true,
    },
    {
      name: 'the Terror dead without the lifecycle',
      records: [INNSMOUTH_STORY.theTerrorOfDevilReefIsDead],
      recovered: [],
      dispatched: false,
    },
    {
      name: 'the lifecycle recovered with the Terror still alive',
      records: [INNSMOUTH_STORY.theTerrorOfDevilReefIsStillAlive],
      recovered: [INNSMOUTH_MEMORIES.theLifecycleOfADeepOne],
      dispatched: false,
    },
  ])(
    'records the guardian of Y’ha-nthlei dispatched: $dispatched, with $name',
    ({ records, recovered, dispatched }) => {
      expect(campaign.proposeInterlude(logWith(records, recovered), HIDDEN_TRUTHS, [])).toEqual({
        kind: 'changes',
        changes: [
          ...(dispatched ? [recording(INNSMOUTH_STORY.theGuardianOfYhanthleiIsDispatched)] : []),
          ...reminders,
        ],
      });
    },
  );

  it('asks, once the gatekeeper has been defeated, whether a deck holds one of the three relics', () => {
    const log = logWith([INNSMOUTH_STORY.theGatekeeperHasBeenDefeated]);

    expect(campaign.proposeInterlude(log, HIDDEN_TRUTHS, [])).toMatchObject({
      kind: 'question',
      question: { questionKey: 'story.theInnsmouthConspiracy.hiddenTruths.relic.question' },
    });
  });

  it.each<{ answer: string; index: number; recognized: boolean }>([
    { answer: 'yes', index: yesADeckHoldsOne, recognized: true },
    { answer: 'no', index: noDeckHoldsOne, recognized: false },
  ])(
    'records that the gateway recognizes the investigators: $recognized, when the players answer $answer',
    ({ index, recognized }) => {
      const log = logWith([INNSMOUTH_STORY.theGatekeeperHasBeenDefeated]);

      expect(campaign.proposeInterlude(log, HIDDEN_TRUTHS, [index])).toEqual({
        kind: 'changes',
        changes: [
          ...(recognized
            ? [recording(INNSMOUTH_STORY.theGatewayRecognizesYouAsItsRightfulKeeper)]
            : []),
          ...reminders,
        ],
      });
    },
  );
});

describe('The Innsmouth Conspiracy epilogue', () => {
  /** Roland's and Daisy's log with the memories `recovered` under Memories Recovered. */
  const logRecovering = (recovered: readonly string[]) =>
    makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story: { [INNSMOUTH_STORY.memoriesRecovered]: { kind: 'list', entries: [...recovered] } },
    });

  /** The fourteen memories the epilogue counts, as the campaign guide lists them. */
  const allFourteen = [
    'a meeting with Thomas Dawson',
    'a battle with a horrifying devil',
    'a decision to stick together',
    'an encounter with a secret cult',
    'a deal with Joe Sargent',
    'a followed lead',
    'an intervention',
    'a jailbreak',
    'discovery of a strange idol',
    'discovery of an unholy mantle',
    'discovery of a mystical relic',
    'a conversation with Mr. Moore',
    'the lifecycle of a "Deep One"',
    'a stinging betrayal',
  ];

  it('is due after Into the Maelstrom, the last scenario, when it did not end the campaign', () => {
    const earlier = [
      scenarioId('the-pit-of-despair'),
      scenarioId('the-vanishing-of-elina-harper'),
      scenarioId('in-too-deep'),
      scenarioId('devil-reef'),
      scenarioId('horror-in-high-gear'),
      scenarioId('a-light-in-the-fog'),
      scenarioId('the-lair-of-dagon'),
    ];
    const afterTheMaelstrom = makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [...earlier, intoTheMaelstrom.id],
      playedInterludes: [PUZZLE_PIECES.id, THE_SYZYGY.id, BENEATH_THE_WAVES.id, HIDDEN_TRUTHS.id],
      playedScenarios: [
        ...earlier.map((scenario) => ({
          scenarioId: scenario,
          outcome: { kind: 'noResolution' as const },
        })),
        {
          scenarioId: intoTheMaelstrom.id,
          outcome: { kind: 'resolution' as const, id: INTO_THE_MAELSTROM_RESOLUTIONS.escaped },
        },
      ],
      position: 8,
    });

    expect(campaign.findDueInterlude(theInnsmouthConspiracy, afterTheMaelstrom)).toBe(
      INNSMOUTH_EPILOGUE,
    );
  });

  it('has the players read Flashback XV and records the horrible truth once all fourteen memories were recovered, then the campaign is won', () => {
    expect(campaign.proposeInterlude(logRecovering(allFourteen), INNSMOUTH_EPILOGUE, [])).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.epilogue.one' },
        { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.epilogue.flashbackFifteen' },
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: INNSMOUTH_STORY.memoriesRecovered,
            value: { kind: 'list', entries: [...allFourteen, THE_HORRIBLE_TRUTH] },
          },
        },
        { kind: 'command', command: { type: 'EndCampaign', result: 'won' } },
      ],
    });
  });

  it('has the players read Epilogue 2 instead with a stinging betrayal missing, and the campaign is won all the same', () => {
    const thirteen = allFourteen.filter((name) => name !== INNSMOUTH_MEMORIES.aStingingBetrayal);

    expect(campaign.proposeInterlude(logRecovering(thirteen), INNSMOUTH_EPILOGUE, [])).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.epilogue.one' },
        { kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.epilogue.two' },
        { kind: 'command', command: { type: 'EndCampaign', result: 'won' } },
      ],
    });
  });
});
