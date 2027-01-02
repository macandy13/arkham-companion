import { cardCode, resolutionId, scenarioId, supplyId } from '../ids';
import { describe, expect, it } from 'vitest';
import {
  daisyMember,
  makeCampaignLog,
  rejectionOf,
  rolandMember,
  wendyMember,
} from '../../test/utils';
import type { LogSection, NotedSection, StoryWrite } from './campaign_log';
import {
  countAvailableXp,
  sectionEntry,
  tableNoteEntry,
  tableNoteLines,
  tableNoteRemoval,
  tableNotePlace,
  writeStory,
  findInvestigator,
  findCurrentScenarioId,
  createEmptyLog,
  isStarted,
  findTraumaFate,
  countTrauma,
  changeTrauma,
  storyHolds,
  logConditionAnswer,
  logConditionHolds,
  type LogCondition,
  type LogFacts,
  sameStoryValue,
  type CampaignInvestigator,
  type StoryValue,
} from './campaign_log';

describe('campaign log queries', () => {
  const woundedRoland: CampaignInvestigator = {
    code: rolandMember.code,
    name: 'Roland Banks',
    health: 9,
    sanity: 5,
    physicalTrauma: 2,
    mentalTrauma: 1,
    xpEarned: 5,
    xpSpent: 2,
    fate: 'alive',
    earnedCards: [],
  };

  it('an empty log has not started, a started one has', () => {
    expect(isStarted(createEmptyLog())).toBe(false);
    expect(isStarted(makeCampaignLog())).toBe(true);
  });

  it('finds a current team member by code', () => {
    const log = makeCampaignLog({ investigators: [rolandMember, daisyMember] });
    const notOnTeam = wendyMember.code;
    expect(findInvestigator(log, daisyMember.code)).toBe(daisyMember);
    expect(findInvestigator(log, notOnTeam)).toBeUndefined();
  });

  it('available XP is earned minus spent', () => {
    expect(countAvailableXp(woundedRoland)).toBe(3);
  });

  it('reads and raises trauma of one kind without touching the other', () => {
    expect(countTrauma(woundedRoland, 'physical')).toBe(2);
    expect(countTrauma(woundedRoland, 'mental')).toBe(1);
    expect(changeTrauma(woundedRoland, 'physical', 3)).toMatchObject({
      physicalTrauma: 5,
      mentalTrauma: 1,
    });
    expect(changeTrauma(woundedRoland, 'mental', 3)).toMatchObject({
      physicalTrauma: 2,
      mentalTrauma: 4,
    });
  });

  it.each([
    {
      name: 'physical trauma 8 of health 9',
      trauma: { physicalTrauma: 8 },
      kind: 'physical',
      fate: undefined,
    },
    {
      name: 'physical trauma 9 of health 9',
      trauma: { physicalTrauma: 9 },
      kind: 'physical',
      fate: 'killed',
    },
    {
      name: 'mental trauma 4 of sanity 5',
      trauma: { mentalTrauma: 4 },
      kind: 'mental',
      fate: undefined,
    },
    {
      name: 'mental trauma 5 of sanity 5',
      trauma: { mentalTrauma: 5 },
      kind: 'mental',
      fate: 'insane',
    },
  ] as const)('$name leads to $fate', ({ trauma, kind, fate }) => {
    expect(findTraumaFate({ ...woundedRoland, ...trauma }, kind)).toBe(fate);
  });

  it('the current scenario is the one at the position, none once complete', () => {
    const log = makeCampaignLog({
      scenarioIds: [scenarioId('the-gathering'), scenarioId('the-midnight-masks')],
    });
    expect(findCurrentScenarioId(log)).toBe('the-gathering');
    expect(findCurrentScenarioId({ ...log, position: 2 })).toBeUndefined();
  });
});

describe('storyHolds', () => {
  const cultistsWhoGotAway = {
    kind: 'crossableList',
    entries: [
      { name: 'Wolf-Man Drew', crossedOut: false },
      { name: 'Herman Collins', crossedOut: true },
      { name: 'Peter Warren', crossedOut: false },
    ],
  } as const;

  it.each([
    ['a flag that matches', { houseStillStanding: { kind: 'flag', value: true } }, true],
    ['a flag that does not match', { houseStillStanding: { kind: 'flag', value: false } }, false],
    ['a flag never written', {}, false],
  ] as const)('answers "the house still stands" for %s', (_, story, holds) => {
    expect(storyHolds(story, { kind: 'flag', key: 'houseStillStanding', value: true })).toBe(holds);
  });

  it('reads a flag never written as false', () => {
    expect(storyHolds({}, { kind: 'flag', key: 'houseStillStanding', value: false })).toBe(true);
  });

  it.each([
    [2, true],
    [3, false],
  ])('counts only names not crossed out: at least %i is %s', (count, holds) => {
    expect(
      storyHolds(
        { cultistsWhoGotAway },
        { kind: 'atLeastNames', key: 'cultistsWhoGotAway', count },
      ),
    ).toBe(holds);
  });

  it.each([
    ['a plain list', { cultistsWhoGotAway: { kind: 'list', entries: ['Wolf-Man Drew'] } }, 1, true],
    ['a list never written', {}, 1, false],
    ['a list never written, asked for none', {}, 0, true],
  ] as const)('counts the names of %s', (_, story, count, holds) => {
    expect(storyHolds(story, { kind: 'atLeastNames', key: 'cultistsWhoGotAway', count })).toBe(
      holds,
    );
  });

  it.each([
    ['Peter Warren', true],
    ['Herman Collins', false],
    ['Ruth Turner', false],
  ])('finds %s on the list only while not crossed out: %s', (name, holds) => {
    expect(
      storyHolds({ cultistsWhoGotAway }, { kind: 'listsName', key: 'cultistsWhoGotAway', name }),
    ).toBe(holds);
  });

  it.each<{ marks: string; story: Record<string, StoryValue>; holds: boolean }>([
    { marks: '4 marks', story: { yigsFury: { kind: 'count', value: 4 } }, holds: true },
    { marks: '3 marks', story: { yigsFury: { kind: 'count', value: 3 } }, holds: false },
    { marks: 'no marks yet', story: {}, holds: false },
  ])('reads Yig’s Fury with $marks as 4 or more: $holds', ({ story, holds }) => {
    expect(storyHolds(story, { kind: 'atLeastCount', key: 'yigsFury', count: 4 })).toBe(holds);
  });

  it('has no answer for a record of another kind than the condition asks about', () => {
    expect(
      storyHolds(
        { cultistsWhoGotAway: { kind: 'flag', value: true } },
        { kind: 'atLeastNames', key: 'cultistsWhoGotAway', count: 1 },
      ),
    ).toBeUndefined();
  });
});

describe('logConditionHolds', () => {
  const litaChantler = cardCode('01117');
  const alejandroVela = cardCode('04051');
  /**
   * Roland, carrying a map, and Daisy, who earned Lita Chantler and whose house still stands, on
   * Hard with 0, -1, 2 blood tokens and a cultist token.
   */
  const houseStanding: LogFacts = {
    story: { houseStillStanding: { kind: 'flag', value: true } },
    playerCount: 2,
    difficulty: 'hard',
    chaosBag: ['0', '-1', 'blood', 'blood', 'cultist'],
    investigators: [
      { ...rolandMember, supplies: { [supplyId('map')]: 1 } },
      { ...daisyMember, earnedCards: [litaChantler] },
    ],
    playedScenarios: [],
  };

  it.each([
    [
      'the house still stands',
      { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
      true,
    ],
    [
      'the house burned',
      { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: false } },
      false,
    ],
    ['2 or more investigators play', { kind: 'players', atLeast: 2 }, true],
    ['3 or more investigators play', { kind: 'players', atLeast: 3 }, false],
    ['the game is played on Hard or Expert', { kind: 'difficulty', in: ['hard', 'expert'] }, true],
    [
      'the game is played on Easy or Standard',
      { kind: 'difficulty', in: ['easy', 'standard'] },
      false,
    ],
    ['the bag holds exactly 2 blood tokens', { kind: 'chaosBag', token: 'blood', count: 2 }, true],
    ['the bag holds exactly 3 blood tokens', { kind: 'chaosBag', token: 'blood', count: 3 }, false],
    ['the bag holds exactly 1 blood token', { kind: 'chaosBag', token: 'blood', count: 1 }, false],
    [
      'the bag holds 2 or more blood tokens',
      { kind: 'chaosBag', token: 'blood', atLeast: 2 },
      true,
    ],
    [
      'the bag holds 1 or more blood tokens',
      { kind: 'chaosBag', token: 'blood', atLeast: 1 },
      true,
    ],
    [
      'the bag holds 3 or more blood tokens',
      { kind: 'chaosBag', token: 'blood', atLeast: 3 },
      false,
    ],
    ['the bag holds no tablet token', { kind: 'chaosBag', token: 'tablet', count: 0 }, true],
    [
      'the bag holds more blood tokens than cultist tokens',
      { kind: 'chaosBag', token: 'blood', moreThan: 'cultist' },
      true,
    ],
    [
      'the bag holds more cultist tokens than blood tokens',
      { kind: 'chaosBag', token: 'cultist', moreThan: 'blood' },
      false,
    ],
    [
      'the bag holds more cultist tokens than tablet tokens',
      { kind: 'chaosBag', token: 'cultist', moreThan: 'tablet' },
      true,
    ],
    [
      'the bag holds more tablet tokens than elder thing tokens, with none of either',
      { kind: 'chaosBag', token: 'tablet', moreThan: 'elderThing' },
      false,
    ],
    ['an investigator has a map', { kind: 'supply', supply: supplyId('map') }, true],
    ['an investigator has rope', { kind: 'supply', supply: supplyId('rope') }, false],
    ['an investigator earned Lita Chantler', { kind: 'earnedCard', card: litaChantler }, true],
    ['an investigator earned Alejandro Vela', { kind: 'earnedCard', card: alejandroVela }, false],
    [
      'the house still stands and the game is played on Hard',
      {
        kind: 'allOf',
        conditions: [
          { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
          { kind: 'difficulty', in: ['hard'] },
        ],
      },
      true,
    ],
    [
      'the house still stands and 3 or more investigators play',
      {
        kind: 'allOf',
        conditions: [
          { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
          { kind: 'players', atLeast: 3 },
        ],
      },
      false,
    ],
    [
      'the house still stands or 3 or more investigators play',
      {
        kind: 'anyOf',
        conditions: [
          { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
          { kind: 'players', atLeast: 3 },
        ],
      },
      true,
    ],
    [
      'an investigator has rope or the game is played on Easy',
      {
        kind: 'anyOf',
        conditions: [
          { kind: 'supply', supply: supplyId('rope') },
          { kind: 'difficulty', in: ['easy'] },
        ],
      },
      false,
    ],
    [
      'at least 2 of: the house still stands, the game is played on Hard, an investigator has rope',
      {
        kind: 'atLeastOf',
        count: 2,
        conditions: [
          { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
          { kind: 'difficulty', in: ['hard'] },
          { kind: 'supply', supply: supplyId('rope') },
        ],
      },
      true,
    ],
    [
      'at least 2 of: the house still stands, the game is played on Easy, an investigator has rope',
      {
        kind: 'atLeastOf',
        count: 2,
        conditions: [
          { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
          { kind: 'difficulty', in: ['easy'] },
          { kind: 'supply', supply: supplyId('rope') },
        ],
      },
      false,
    ],
  ] satisfies [string, LogCondition, boolean][])(
    'answers "%s" for Roland with a map and Daisy with Lita on Hard, whose house still stands, with 0, -1, 2 blood tokens and a cultist token in the bag',
    (_, condition, holds) => {
      expect(logConditionHolds(houseStanding, condition)).toBe(holds);
    },
  );

  it.each<{ game: string; team: LogFacts['investigators']; standalone: boolean }>([
    { game: 'a standalone game, with no team', team: [], standalone: true },
    { game: 'a campaign game of Roland', team: [rolandMember], standalone: false },
  ])('answers "standalone" with $standalone for $game', ({ team, standalone }) => {
    const facts: LogFacts = {
      story: {},
      playerCount: 1,
      difficulty: 'standard',
      chaosBag: [],
      investigators: team,
      playedScenarios: [],
    };

    expect(logConditionHolds(facts, { kind: 'standalone' })).toBe(standalone);
  });

  it.each<{ case: string; played: LogFacts['playedScenarios']; holds: boolean }>([
    {
      case: 'a campaign that completed The House Always Wins',
      played: [
        { scenarioId: scenarioId('the-house-always-wins'), outcome: { kind: 'noResolution' } },
      ],
      holds: true,
    },
    {
      case: 'a campaign that completed only Extracurricular Activity',
      played: [
        {
          scenarioId: scenarioId('extracurricular-activity'),
          outcome: { kind: 'resolution', id: resolutionId('R1') },
        },
      ],
      holds: false,
    },
    {
      case: 'a campaign whose House Always Wins ended in "replay this scenario"',
      played: [
        {
          scenarioId: scenarioId('the-house-always-wins'),
          outcome: { kind: 'noResolution' },
          replayed: true,
        },
      ],
      holds: false,
    },
    { case: 'a standalone game', played: [], holds: false },
  ])('answers "completed The House Always Wins" with $holds for $case', ({ played, holds }) => {
    const facts: LogFacts = {
      story: {},
      playerCount: 1,
      difficulty: 'standard',
      chaosBag: [],
      investigators: [rolandMember],
      playedScenarios: played,
    };

    expect(
      logConditionHolds(facts, { kind: 'played', scenario: scenarioId('the-house-always-wins') }),
    ).toBe(holds);
  });

  it('counts no map a killed investigator carried', () => {
    const killedWithMap: LogFacts = {
      story: {},
      playerCount: 1,
      difficulty: 'standard',
      chaosBag: [],
      investigators: [{ ...rolandMember, fate: 'killed', supplies: { [supplyId('map')]: 1 } }],
      playedScenarios: [],
    };

    expect(logConditionHolds(killedWithMap, { kind: 'supply', supply: supplyId('map') })).toBe(
      false,
    );
  });

  it.each<{ fate: 'killed' | 'insane' }>([{ fate: 'killed' }, { fate: 'insane' }])(
    'counts no card an investigator $fate earned',
    ({ fate }) => {
      const goneWithLita: LogFacts = {
        story: {},
        playerCount: 1,
        difficulty: 'standard',
        chaosBag: [],
        investigators: [{ ...rolandMember, fate, earnedCards: [litaChantler] }],
        playedScenarios: [],
      };

      expect(logConditionHolds(goneWithLita, { kind: 'earnedCard', card: litaChantler })).toBe(
        false,
      );
    },
  );

  it('has no answer for a story record of another kind than the condition asks about', () => {
    const asksAList: LogCondition = {
      kind: 'story',
      story: { kind: 'atLeastNames', key: 'houseStillStanding', count: 1 },
    };

    expect(logConditionHolds(houseStanding, asksAList)).toBeUndefined();
    expect(rejectionOf(() => logConditionAnswer(houseStanding, asksAList))).toEqual({
      code: 'storyConditionMismatch',
      key: 'houseStillStanding',
      condition: 'atLeastNames',
    });
  });

  it('has no answer for an anyOf whose other part is no, and names its mismatched story record', () => {
    const asksAListOrEasy: LogCondition = {
      kind: 'anyOf',
      conditions: [
        { kind: 'difficulty', in: ['easy'] },
        { kind: 'story', story: { kind: 'atLeastNames', key: 'houseStillStanding', count: 1 } },
      ],
    };

    expect(logConditionHolds(houseStanding, asksAListOrEasy)).toBeUndefined();
    expect(rejectionOf(() => logConditionAnswer(houseStanding, asksAListOrEasy))).toEqual({
      code: 'storyConditionMismatch',
      key: 'houseStillStanding',
      condition: 'atLeastNames',
    });
  });

  it('answers an atLeastOf once enough parts hold, though another part reads a record of the wrong kind', () => {
    const houseOrHardOrAList: LogCondition = {
      kind: 'atLeastOf',
      count: 2,
      conditions: [
        { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
        { kind: 'difficulty', in: ['hard'] },
        { kind: 'story', story: { kind: 'atLeastNames', key: 'houseStillStanding', count: 1 } },
      ],
    };

    expect(logConditionHolds(houseStanding, houseOrHardOrAList)).toBe(true);
  });

  it('has no answer for an atLeastOf that needs its mismatched part, and names that record', () => {
    const houseOrEasyAndAList: LogCondition = {
      kind: 'atLeastOf',
      count: 2,
      conditions: [
        { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
        { kind: 'difficulty', in: ['easy'] },
        { kind: 'story', story: { kind: 'atLeastNames', key: 'houseStillStanding', count: 1 } },
      ],
    };

    expect(logConditionHolds(houseStanding, houseOrEasyAndAList)).toBeUndefined();
    expect(rejectionOf(() => logConditionAnswer(houseStanding, houseOrEasyAndAList))).toEqual({
      code: 'storyConditionMismatch',
      key: 'houseStillStanding',
      condition: 'atLeastNames',
    });
  });

  it('names the mismatched story record inside an allOf', () => {
    const asksAListOnHard: LogCondition = {
      kind: 'allOf',
      conditions: [
        { kind: 'difficulty', in: ['hard'] },
        { kind: 'story', story: { kind: 'atLeastNames', key: 'houseStillStanding', count: 1 } },
      ],
    };

    expect(logConditionHolds(houseStanding, asksAListOnHard)).toBeUndefined();
    expect(rejectionOf(() => logConditionAnswer(houseStanding, asksAListOnHard))).toEqual({
      code: 'storyConditionMismatch',
      key: 'houseStillStanding',
      condition: 'atLeastNames',
    });
  });
});

describe('sameStoryValue', () => {
  it.each([
    {
      written: { kind: 'list' as const, entries: ['Lita Chantler'] },
      same: true,
      label: 'the same list',
    },
    {
      written: { kind: 'list' as const, entries: ['Lita Chantler', 'Herman Collins'] },
      same: false,
      label: 'a list with one more name',
    },
    {
      written: {
        kind: 'crossableList' as const,
        entries: [{ name: 'Lita Chantler', crossedOut: false }],
      },
      same: false,
      label: 'a crossable list of the same name',
    },
  ])('compares the list of Lita Chantler with $label: $same', ({ written, same }) => {
    expect(sameStoryValue(written, { kind: 'list', entries: ['Lita Chantler'] })).toBe(same);
  });

  it.each([
    { crossedOut: false, same: true },
    { crossedOut: true, same: false },
  ])(
    'compares a crossable list of Lita Chantler with one where she is crossed out $crossedOut: $same',
    ({ crossedOut, same }) => {
      expect(
        sameStoryValue(
          { kind: 'crossableList', entries: [{ name: 'Lita Chantler', crossedOut }] },
          { kind: 'crossableList', entries: [{ name: 'Lita Chantler', crossedOut: false }] },
        ),
      ).toBe(same);
    },
  );
});

describe('writeStory', () => {
  it('builds the RecordStory of a tally "Doubt" at 2', () => {
    expect(writeStory('byHand:Doubt', { kind: 'count', value: 2 })).toEqual({
      type: 'RecordStory',
      key: 'byHand:Doubt',
      value: { kind: 'count', value: 2 },
    });
  });
});

describe('sectionEntry (log: the line We found the key, the struck line Leo fell, Cultists Who Got Away: Ruth; Interrogated: Peter crossed out; Doubt tally at 2)', () => {
  const log = makeCampaignLog({
    story: {
      'byHand:We found the key': { kind: 'flag', value: true },
      'byHand:Leo fell': { kind: 'flag', value: false },
      gotAway: { kind: 'list', entries: ['Ruth'] },
      interrogated: { kind: 'crossableList', entries: [{ name: 'Peter', crossedOut: true }] },
      doubt: { kind: 'count', value: 2 },
    },
  });

  it.each<{ write: string; section: LogSection; words: string; entry: StoryWrite }>([
    {
      write: 'a new line into the notes',
      section: { kind: 'notes' },
      words: ' Leo found the relic ',
      entry: { key: 'byHand:Leo found the relic', value: { kind: 'flag', value: true } },
    },
    {
      write: 'a struck-out line back into the notes',
      section: { kind: 'notes' },
      words: 'Leo fell',
      entry: { key: 'byHand:Leo fell', value: { kind: 'flag', value: true } },
    },
    {
      write: 'a name onto a list',
      section: { kind: 'nameList', record: 'gotAway' },
      words: 'Herman',
      entry: { key: 'gotAway', value: { kind: 'list', entries: ['Ruth', 'Herman'] } },
    },
    {
      write: 'a name onto a crossable list, not crossed out',
      section: { kind: 'nameList', record: 'interrogated' },
      words: 'Victoria',
      entry: {
        key: 'interrogated',
        value: {
          kind: 'crossableList',
          entries: [
            { name: 'Peter', crossedOut: true },
            { name: 'Victoria', crossedOut: false },
          ],
        },
      },
    },
    {
      write: 'a first name onto a list not written yet',
      section: { kind: 'nameList', record: 'mementos' },
      words: 'Gilman’s Journal',
      entry: { key: 'mementos', value: { kind: 'list', entries: ['Gilman’s Journal'] } },
    },
    {
      write: 'one more mark onto a tally',
      section: { kind: 'tally', record: 'doubt' },
      words: '',
      entry: { key: 'doubt', value: { kind: 'count', value: 3 } },
    },
  ])('writes $write', ({ section, words, entry }) => {
    expect(sectionEntry(log, section, words)).toEqual(entry);
  });

  it.each<{ held: string; section: LogSection; words: string }>([
    {
      held: 'a line the notes already hold',
      section: { kind: 'notes' },
      words: 'We found the key',
    },
    { held: 'blank words', section: { kind: 'notes' }, words: '  ' },
    {
      held: 'a name the list holds',
      section: { kind: 'nameList', record: 'gotAway' },
      words: 'Ruth',
    },
    {
      held: 'a name crossed out on the list',
      section: { kind: 'nameList', record: 'interrogated' },
      words: 'Peter',
    },
  ])('writes nothing for $held', ({ section, words }) => {
    expect(sectionEntry(log, section, words)).toBeUndefined();
  });
});

describe('table notes (log: the note on Cultists Who Got Away reads "Ruth fled to the docks"; the list itself holds Ruth)', () => {
  const log = makeCampaignLog({
    story: {
      gotAway: { kind: 'list', entries: ['Ruth'] },
      'tableNote:gotAway': { kind: 'list', entries: ['Ruth fled to the docks'] },
    },
  });
  const gotAway: NotedSection = { kind: 'nameList', record: 'gotAway' };

  it.each<{ section: NotedSection; lines: readonly string[] }>([
    { section: gotAway, lines: ['Ruth fled to the docks'] },
    { section: { kind: 'notes' }, lines: [] },
    { section: { kind: 'fallen' }, lines: [] },
  ])('reads the note on $section.kind as $lines', ({ section, lines }) => {
    expect(tableNoteLines(log, section)).toEqual(lines);
  });

  it('adds a line under the ones the note holds, trimmed, leaving the list of names alone', () => {
    expect(tableNoteEntry(log, gotAway, ' Check Northside first ')).toEqual({
      key: 'tableNote:gotAway',
      value: { kind: 'list', entries: ['Ruth fled to the docks', 'Check Northside first'] },
    });
  });

  it('starts the note of the killed and insane investigators with its first line', () => {
    expect(tableNoteEntry(log, { kind: 'fallen' }, 'Roland went mad in the attic')).toEqual({
      key: 'tableNote:fallen',
      value: { kind: 'list', entries: ['Roland went mad in the attic'] },
    });
  });

  it.each<{ words: string }>([{ words: '  ' }, { words: 'Ruth fled to the docks' }])(
    'writes nothing for "$words"',
    ({ words }) => {
      expect(tableNoteEntry(log, gotAway, words)).toBeUndefined();
    },
  );

  it('takes a line off the note', () => {
    expect(tableNoteRemoval(log, gotAway, 'Ruth fled to the docks')).toEqual({
      key: 'tableNote:gotAway',
      value: { kind: 'list', entries: [] },
    });
  });

  it.each<{ key: string; place: string | undefined }>([
    { key: 'tableNote:gotAway', place: 'gotAway' },
    { key: 'tableNote:notes', place: 'notes' },
    { key: 'tableNote:fallen', place: 'fallen' },
    { key: 'gotAway', place: undefined },
    { key: 'byHand:Ruth', place: undefined },
  ])('finds where $key is stuck: $place', ({ key, place }) => {
    expect(tableNotePlace(key)).toBe(place);
  });
});
