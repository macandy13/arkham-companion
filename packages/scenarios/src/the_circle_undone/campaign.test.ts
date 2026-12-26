import { describe, expect, it } from 'vitest';
import { campaign, campaignId, interludeId } from '@arkham/engine';
import { makeCampaignLog, roland } from '@arkham/engine/test/utils';
import {
  atDeathsDoorstep,
  CIRCLE_STORY,
  disappearanceAtTheTwilightEstate,
  forTheGreaterGood,
  theCircleUndone,
  theSecretName,
  theWagesOfSin,
  theWitchingHour,
} from '../index';
import { returnToDisappearanceAtTheTwilightEstate } from '../return_to_disappearance_at_the_twilight_estate/scenario';
import { returnToTheCircleUndone } from './campaign';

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
  /** The answers to "Where is Josef Meiger?", in the order the guide lists them. */
  const josef = { inVictoryDisplay: 0, beneathEntryHall: 1, neither: 2 };
  /** The answers to the comparison of Silver Twilight enemies, asked when Josef is neither. */
  const moreEnemies = { inVictoryDisplay: 0, equal: 1, beneathEntryHall: 2 };
  /** The answers to Carl Sanford's offer. */
  const lodge = { refuse: 0, agree: 1, lie: 2 };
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
    { where: 'in the victory display', answers: [josef.inVictoryDisplay] },
    {
      where: 'nowhere, with more Silver Twilight enemies in the victory display',
      answers: [josef.neither, moreEnemies.inVictoryDisplay],
    },
    {
      where: 'nowhere, with as many Silver Twilight enemies in each',
      answers: [josef.neither, moreEnemies.equal],
    },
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
    expect(written([josef.beneathEntryHall, lodge.refuse])).toEqual(
      expect.arrayContaining([
        flag(CIRCLE_STORY.rescuedJosef),
        expect.objectContaining({ type: 'AwardXp', amount: 2 }),
      ]),
    );
  });

  it('records Josef alive with more Silver Twilight enemies beneath the Entry Hall', () => {
    expect(written([josef.neither, moreEnemies.beneathEntryHall, lodge.refuse])).toEqual([
      flag(CIRCLE_STORY.josefIsAlive),
      flag(CIRCLE_STORY.enemiesOfTheLodge),
    ]);
  });

  it.each<{ where: string; answers: number[] }>([
    { where: 'in the victory display', answers: [josef.inVictoryDisplay] },
    { where: 'beneath the Entry Hall', answers: [josef.beneathEntryHall, lodge.agree] },
  ])('ends with the deck upgrade R1 left to it, Josef $where', ({ answers }) => {
    const proposal = interlude && campaign.proposeInterlude(escaped, interlude, answers);

    expect(proposal?.kind === 'changes' && proposal.changes.at(-1)).toEqual({
      kind: 'byHand',
      textKey: 'scenario.atDeathsDoorstep.resolution.upgradeDecks',
    });
  });

  it.each<{ answer: keyof typeof lodge; flags: string[]; cultists: number }>([
    { answer: 'refuse', flags: [CIRCLE_STORY.enemiesOfTheLodge], cultists: 0 },
    { answer: 'agree', flags: [CIRCLE_STORY.membersOfTheLodge], cultists: 1 },
    {
      answer: 'lie',
      flags: [CIRCLE_STORY.membersOfTheLodge, CIRCLE_STORY.deceivingTheLodge],
      cultists: 1,
    },
  ])(
    'answers the Lodge with $answer after finding Josef alive: $flags and $cultists cultist token',
    ({ answer, flags, cultists }) => {
      const commands = written([josef.neither, moreEnemies.beneathEntryHall, lodge[answer]]);

      expect(commands.filter((command) => command.type === 'RecordStory')).toEqual([
        flag(CIRCLE_STORY.josefIsAlive),
        ...flags.map(flag),
      ]);
      expect(commands.filter((command) => command.type === 'AddChaosToken')).toEqual(
        Array(cultists).fill({ type: 'AddChaosToken', token: 'cultist' }),
      );
    },
  );
});

describe("The Circle Undone: the Lodge's question before The Secret Name", () => {
  /** The team's log after At Death's Doorstep and Interlude II, which wrote the flag `note`. */
  const afterInterlude = (note: string) =>
    makeCampaignLog({
      scenarioIds: theCircleUndone.scenarios,
      playedScenarios: [
        { scenarioId: disappearanceAtTheTwilightEstate.id, outcome: { kind: 'noResolution' } },
        { scenarioId: theWitchingHour.id, outcome: { kind: 'noResolution' } },
        { scenarioId: atDeathsDoorstep.id, outcome: { kind: 'noResolution' } },
      ],
      playedInterludes: [interludeId('your-fate'), interludeId('the-price-of-progress')],
      position: 3,
      story: {
        [CIRCLE_STORY.escapedTheSpectralRealm]: { kind: 'flag', value: true },
        [note]: { kind: 'flag', value: true },
      },
    });
  const members = afterInterlude(CIRCLE_STORY.membersOfTheLodge);
  const question = campaign.findDueInterlude(theCircleUndone, members);
  /** The answers to Carl Sanford's question. */
  const answers = { tell: 0, lie: 1 };
  const written = (answer: number) => {
    const proposal = question && campaign.proposeInterlude(members, question, [answer]);
    return proposal?.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
      : [];
  };
  const flag = (key: string) => ({
    type: 'RecordStory',
    key,
    value: { kind: 'flag', value: true },
  });

  it('is due once Interlude II made the investigators members of the Lodge', () => {
    expect(question?.id).toBe(interludeId('tell-the-lodge'));
  });

  it('is skipped for enemies of the Lodge', () => {
    expect(
      campaign.findDueInterlude(theCircleUndone, afterInterlude(CIRCLE_STORY.enemiesOfTheLodge)),
    ).toBeUndefined();
  });

  it.each<{ answer: keyof typeof answers; writes: unknown[] }>([
    {
      answer: 'tell',
      writes: [
        flag(CIRCLE_STORY.toldTheLodgeAboutTheCoven),
        { type: 'AddChaosToken', token: 'cultist' },
      ],
    },
    { answer: 'lie', writes: [flag(CIRCLE_STORY.hidTheirKnowledgeOfTheCoven)] },
  ])('writes $writes when the investigators $answer', ({ answer, writes }) => {
    expect(written(answers[answer])).toEqual(writes);
  });
});

describe('The Circle Undone: Interlude III after For the Greater Good', () => {
  const yes = { kind: 'flag', value: true } as const;
  /**
   * The team's log after For the Greater Good, as members of the Lodge holding Gilman's Journal
   * and the Worn Crucifix, with the flags `notes` written.
   */
  const afterGreaterGood = (...notes: string[]) =>
    makeCampaignLog({
      scenarioIds: theCircleUndone.scenarios,
      playedScenarios: [
        disappearanceAtTheTwilightEstate.id,
        theWitchingHour.id,
        atDeathsDoorstep.id,
        theSecretName.id,
        theWagesOfSin.id,
        forTheGreaterGood.id,
      ].map((scenarioId) => ({ scenarioId, outcome: { kind: 'noResolution' } as const })),
      playedInterludes: [
        interludeId('your-fate'),
        interludeId('the-price-of-progress'),
        interludeId('tell-the-lodge'),
      ],
      position: 6,
      story: {
        [CIRCLE_STORY.membersOfTheLodge]: yes,
        [CIRCLE_STORY.mementosDiscovered]: {
          kind: 'list',
          entries: ["Gilman's Journal", 'Worn Crucifix'],
        },
        ...Object.fromEntries(notes.map((note) => [note, yes])),
      },
    });
  /** The answers to Carl Sanford's request for the mementos. */
  const answers = { give: 0, lie: 1 };
  /** The commands the interlude writes for `log` when the investigators `answer`. */
  const written = (log: ReturnType<typeof afterGreaterGood>, answer: keyof typeof answers) => {
    const interlude = campaign.findDueInterlude(theCircleUndone, log);
    const proposal = interlude && campaign.proposeInterlude(log, interlude, [answers[answer]]);
    return proposal?.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
      : [];
  };
  const flag = (key: string) => ({ type: 'RecordStory', key, value: yes });
  const noMementos = {
    type: 'RecordStory',
    key: CIRCLE_STORY.mementosDiscovered,
    value: { kind: 'list', entries: [] },
  };

  it('is due once Resolution 1 opened the puzzle box for members of the Lodge', () => {
    const afterR1 = afterGreaterGood(CIRCLE_STORY.discoveredHowToOpenThePuzzleBox);

    expect(campaign.findDueInterlude(theCircleUndone, afterR1)?.id).toBe(
      interludeId('the-inner-circle'),
    );
  });

  it.each<{ resolution: string; notes: string[]; members: boolean }>([
    {
      resolution: 'Resolution 2, hidden from the Lodge',
      notes: [CIRCLE_STORY.discoveredHowToOpenThePuzzleBox],
      members: false,
    },
    {
      resolution: 'Resolution 3, the guardian defeated',
      notes: [CIRCLE_STORY.guardianOfTheTrapEmergedAndWasDefeated],
      members: true,
    },
  ])('is skipped after $resolution, for the point of no return', ({ notes, members }) => {
    const log = afterGreaterGood(...notes);
    const story = members
      ? log.story
      : { ...log.story, [CIRCLE_STORY.membersOfTheLodge]: { kind: 'flag' as const, value: false } };

    expect(campaign.findDueInterlude(theCircleUndone, { ...log, story })?.id).toBe(
      interludeId('the-point-of-no-return'),
    );
  });

  it.each<{ answer: keyof typeof answers }>([{ answer: 'give' }, { answer: 'lie' }])(
    'ends with the deck upgrade R1 left to it when the investigators $answer their mementos',
    ({ answer }) => {
      const afterR1 = afterGreaterGood(CIRCLE_STORY.discoveredHowToOpenThePuzzleBox);
      const interlude = campaign.findDueInterlude(theCircleUndone, afterR1);
      const proposal =
        interlude && campaign.proposeInterlude(afterR1, interlude, [answers[answer]]);

      expect(proposal?.kind === 'changes' && proposal.changes.at(-1)).toEqual({
        kind: 'byHand',
        textKey: 'scenario.forTheGreaterGood.resolution.upgradeDecks',
      });
    },
  );

  it.each<{
    story: string;
    notes: string[];
    answer: keyof typeof answers;
    result: string;
    writes: unknown[];
  }>([
    {
      story: 'rescued Josef and told the Lodge about the coven',
      notes: [CIRCLE_STORY.rescuedJosef, CIRCLE_STORY.toldTheLodgeAboutTheCoven],
      answer: 'give',
      result: 'crosses off the mementos and joins the Inner Circle',
      writes: [noMementos, flag(CIRCLE_STORY.inductedIntoTheInnerCircle)],
    },
    {
      story: 'rescued Josef but hid the coven',
      notes: [CIRCLE_STORY.rescuedJosef, CIRCLE_STORY.hidTheirKnowledgeOfTheCoven],
      answer: 'give',
      result: 'only crosses off the mementos',
      writes: [noMementos],
    },
    {
      story: 'found Josef alive but did not rescue him and told the Lodge about the coven',
      notes: [CIRCLE_STORY.josefIsAlive, CIRCLE_STORY.toldTheLodgeAboutTheCoven],
      answer: 'give',
      result: 'only crosses off the mementos',
      writes: [noMementos],
    },
    {
      story: 'rescued Josef and told the Lodge about the coven',
      notes: [CIRCLE_STORY.rescuedJosef, CIRCLE_STORY.toldTheLodgeAboutTheCoven],
      answer: 'lie',
      result: 'keeps the mementos hidden',
      writes: [flag(CIRCLE_STORY.keptTheirMementosHidden)],
    },
  ])(
    '$result when investigators who $story $answer their mementos',
    ({ notes, answer, writes }) => {
      const afterR1 = afterGreaterGood(CIRCLE_STORY.discoveredHowToOpenThePuzzleBox, ...notes);

      expect(written(afterR1, answer)).toEqual(writes);
    },
  );
});

describe('The Circle Undone: the point of no return before Union and Disillusion', () => {
  /**
   * The team's log after For the Greater Good, every interlude before it played; `innerCircle`
   * says whether The Inner Circle was played too.
   */
  const afterGreaterGood = (innerCircle: boolean) =>
    makeCampaignLog({
      scenarioIds: theCircleUndone.scenarios,
      playedScenarios: [
        disappearanceAtTheTwilightEstate.id,
        theWitchingHour.id,
        atDeathsDoorstep.id,
        theSecretName.id,
        theWagesOfSin.id,
        forTheGreaterGood.id,
      ].map((scenarioId) => ({ scenarioId, outcome: { kind: 'noResolution' } as const })),
      playedInterludes: [
        interludeId('your-fate'),
        interludeId('the-price-of-progress'),
        interludeId('tell-the-lodge'),
        ...(innerCircle ? [interludeId('the-inner-circle')] : []),
      ],
      position: 6,
      story: {
        [CIRCLE_STORY.membersOfTheLodge]: { kind: 'flag', value: true },
        [CIRCLE_STORY.discoveredHowToOpenThePuzzleBox]: { kind: 'flag', value: true },
      },
    });
  /** The answers to the point of no return. */
  const answers = { help: 0, stop: 1 };

  it.each<{ played: string; innerCircle: boolean; due: string }>([
    { played: 'before The Inner Circle', innerCircle: false, due: 'the-inner-circle' },
    { played: 'after The Inner Circle', innerCircle: true, due: 'the-point-of-no-return' },
  ])('is due $played', ({ innerCircle, due }) => {
    expect(campaign.findDueInterlude(theCircleUndone, afterGreaterGood(innerCircle))?.id).toBe(
      interludeId(due),
    );
  });

  it.each<{ answer: keyof typeof answers; side: string }>([
    { answer: 'help', side: CIRCLE_STORY.sidedWithTheLodge },
    { answer: 'stop', side: CIRCLE_STORY.sidedWithTheCoven },
  ])(
    'records that the investigators sided with $side when they $answer the ritual',
    ({ answer, side }) => {
      const log = afterGreaterGood(true);
      const interlude = campaign.findDueInterlude(theCircleUndone, log);
      const proposal = interlude && campaign.proposeInterlude(log, interlude, [answers[answer]]);

      expect(proposal?.kind === 'changes' && proposal.changes).toEqual([
        {
          kind: 'command',
          command: { type: 'RecordStory', key: side, value: { kind: 'flag', value: true } },
        },
      ]);
    },
  );
});

describe('Return to The Circle Undone campaign definition', () => {
  const start = campaign.compileStart(returnToTheCircleUndone, {
    campaignId: campaignId('return_to_circle_undone'),
    difficulty: 'standard',
    investigators: [roland.code],
  });

  it('plays the Return to version of each scenario in the same order', () => {
    expect(start.scenarioIds).toEqual([
      'return-to-disappearance-at-the-twilight-estate',
      'return-to-the-witching-hour',
      'return-to-at-deaths-doorstep',
      'return-to-the-secret-name',
      'return-to-the-wages-of-sin',
      'return-to-for-the-greater-good',
      'return-to-union-and-disillusion',
      'return-to-in-the-clutches-of-chaos',
      'return-to-before-the-black-throne',
    ]);
  });

  it("fills The Circle Undone's chaos bag of standard", () => {
    // prettier-ignore
    expect(start.chaosBag).toEqual(['+1', '0', '0', '-1', '-1', '-2', '-2', '-3', '-4', 'skull', 'skull', 'autoFail', 'elderSign']);
  });

  it.each([
    { interlude: 'your-fate', after: 'return-to-disappearance-at-the-twilight-estate' },
    { interlude: 'the-price-of-progress', after: 'return-to-at-deaths-doorstep' },
    { interlude: 'tell-the-lodge', after: 'return-to-at-deaths-doorstep' },
    { interlude: 'the-inner-circle', after: 'return-to-for-the-greater-good' },
    { interlude: 'the-point-of-no-return', after: 'return-to-for-the-greater-good' },
    { interlude: 'twist-of-fate', after: 'return-to-in-the-clutches-of-chaos' },
  ])('reads $interlude after $after', ({ interlude, after }) => {
    const found = returnToTheCircleUndone.interludes?.find(({ id }) => id === interlude);

    expect(found?.afterScenario).toBe(after);
  });

  it('asks the tarot reading once the Return to prologue is played', () => {
    const afterPrologue = makeCampaignLog({
      scenarioIds: returnToTheCircleUndone.scenarios,
      playedScenarios: [
        {
          scenarioId: returnToDisappearanceAtTheTwilightEstate.id,
          outcome: { kind: 'noResolution' },
        },
      ],
      position: 1,
    });

    expect(campaign.findDueInterlude(returnToTheCircleUndone, afterPrologue)?.id).toBe(
      interludeId('your-fate'),
    );
  });

  it.each([
    { note: CIRCLE_STORY.erynnWantsToMeet, writtenBy: 'Return to The Witching Hour' },
    { note: CIRCLE_STORY.erynnJoinedTheInvestigators, writtenBy: 'Return to The Wages of Sin' },
    {
      note: CIRCLE_STORY.covenOfKeziahHoldsTheWorldInItsGrasp,
      writtenBy: 'Return to Union and Disillusion',
    },
  ])('shows $note, written by $writtenBy, on the log', ({ note }) => {
    expect(returnToTheCircleUndone.log.notes).toContain(note);
  });
});
