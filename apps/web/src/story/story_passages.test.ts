import { describe, expect, it, vi } from 'vitest';
import {
  campaign,
  interludeId,
  investigatorCode,
  resolutionId,
  scenarioId,
  supplyId,
  type CampaignInvestigator,
  type CampaignLog,
  type ChaosToken,
} from '@arkham/engine';
import { guidePageUrl, introFor, passageFor, sectionsFor } from './story_passages';

describe('passageFor', () => {
  const forgottenAgeGuide =
    'https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/ahc73_campaign_guide_v2-compressed.pdf';

  it.each([
    [
      "The Untamed Wilds' Resolution 2",
      'the-untamed-wilds',
      { kind: 'resolution', id: resolutionId('R2') },
      { page: 6, heading: 'Resolution 2' },
    ],
    [
      "The Untamed Wilds' own passage without a resolution",
      'the-untamed-wilds',
      { kind: 'noResolution' },
      { page: 5, heading: 'If no resolution was reached' },
    ],
    [
      'the resolution Shattered Aeons sends no resolution to',
      'shattered-aeons',
      { kind: 'noResolution' },
      { page: 36, heading: 'Resolution 4' },
    ],
  ] as const)('finds %s', (_, scenario, outcome, passage) => {
    expect(passageFor(scenarioId(scenario), outcome)).toEqual({
      pdf: forgottenAgeGuide,
      passage,
      campaignTextKey: 'theForgottenAge',
    });
  });

  it.each([
    ['a campaign without a guide in the app', 'the-gathering', { kind: 'noResolution' }],
    [
      'a resolution the guide has no place for',
      'the-untamed-wilds',
      { kind: 'resolution', id: resolutionId('R9') },
    ],
    [
      'no resolution where the guide picks one by how the game ended',
      'the-doom-of-eztli',
      { kind: 'noResolution' },
    ],
  ] as const)('finds nothing for %s', (_, scenario, outcome) => {
    expect(passageFor(scenarioId(scenario), outcome)).toBeUndefined();
  });

  it('opens the guide at the passage’s page', () => {
    const found = passageFor(scenarioId('threads-of-fate'), {
      kind: 'resolution',
      id: resolutionId('R1'),
    });

    expect(found && guidePageUrl(found)).toBe(`${forgottenAgeGuide}#page=15`);
  });
});

describe('sectionsFor', () => {
  const theDarkness = interludeId('the-darkness');
  const torches = supplyId('torches');
  const leo: CampaignInvestigator = {
    code: investigatorCode('04001'),
    name: 'Leo Anderson',
    health: 8,
    sanity: 6,
    physicalTrauma: 0,
    mentalTrauma: 0,
    xpEarned: 0,
    xpSpent: 0,
    fate: 'alive',
    earnedCards: [],
  };
  /** Leo carries torches; the log says the investigators fell into the depths and the relic is missing. */
  const fellWithTorches: CampaignLog = {
    ...campaign.createEmptyLog(),
    investigators: [{ ...leo, supplies: { [torches]: 1 } }],
    story: {
      fellIntoTheDepths: { kind: 'flag', value: true },
      relicIsMissing: { kind: 'flag', value: true },
    },
  };
  const headings = (log: CampaignLog) =>
    sectionsFor(theDarkness, log).map(({ found, open }) => [found.passage.heading, open]);

  it('reads the sections whose checks the log passes, open, in the guide’s order', () => {
    expect(headings(fellWithTorches)).toEqual([
      ['The Darkness 1', true],
      ['The Darkness 2', true],
      ['Growing Concern', true],
      ['Torchlight', true],
    ]);
  });

  it('reads The Abyss instead of Torchlight when nobody carries torches', () => {
    expect(headings({ ...fellWithTorches, investigators: [leo] })).toEqual([
      ['The Darkness 1', true],
      ['The Darkness 2', true],
      ['Growing Concern', true],
      ['The Abyss', true],
    ]);
  });

  it('offers the sections only the table can pick closed, the lookout’s only with binoculars', () => {
    const binoculars = supplyId('binoculars');
    const headingsIn = (log: CampaignLog) =>
      sectionsFor(interludeId('restless-nights'), log).map(({ found, open }) => [
        found.passage.heading,
        open,
      ]);

    const leoAlone = { ...campaign.createEmptyLog(), investigators: [leo] };

    expect(headingsIn(leoAlone)).toEqual([
      ['Restful Sleep', false],
      ['Tossing and Turning', false],
      ['Low on Rations', false],
      ['Eyes in the Dark', false],
      ['The Poison Spreads', false],
    ]);
    expect(
      headingsIn({
        ...fellWithTorches,
        investigators: [{ ...leo, supplies: { [binoculars]: 1 } }],
      }),
    ).toContainEqual(['Shapes in the Trees', false]);
  });

  const flag = { kind: 'flag', value: true } as const;
  it.each<[string, CampaignLog['story'], string, string]>([
    ['the-drive-south', { forgedABondWithIchtaca: flag }, 'Ichtaca’s Quest', 'Silent Journey'],
    ['the-drive-south', { ichtacaIsInTheDark: flag }, 'Silent Journey', 'Ichtaca’s Quest'],
    ['the-drive-south', { foundTheMissingRelic: flag }, 'Arcane Thrumming', 'Growing Concern'],
    ['the-drive-south', { rescuedAlejandro: flag }, 'Alejandro’s Thoughts', 'An Empty Seat'],
    ['the-drive-south', { alejandroIsMissing: flag }, 'An Empty Seat', 'Alejandro’s Thoughts'],
    [
      'the-darkness',
      { foundTheMissingRelic: flag, investigatorsRecoveredTheRelic: flag, forgingOwnPath: flag },
      'Final Dawning',
      'Growing Concern',
    ],
    ['the-darkness', { relicIsMissing: flag }, 'Growing Concern', 'Final Dawning'],
    ['the-darkness', {}, 'The Darkness 2', 'The Darkness 1'],
  ])('reads %s with %o: %s, not %s', (id, story, read, notRead) => {
    const picked = sectionsFor(interludeId(id), { ...campaign.createEmptyLog(), story }).map(
      ({ found }) => found.passage.heading,
    );

    expect(picked).toContain(read);
    expect(picked).not.toContain(notRead);
  });

  it.each([
    ['the-drive-south', 'gasoline', undefined, 'Out of Gas'],
    ['the-jungle-beckons', 'map', 'A Path Discovered', undefined],
    ['the-jungle-beckons', 'canteen', 'Patterns in the Stone', 'Secrets in the Stone'],
    ['those-held-captive', 'chalk', 'The Way Is Open', 'The Way Is Shut'],
    ['the-darkness', 'torches', 'Torchlight', 'The Abyss'],
  ])('reads %s with a carried %s: %s, and without it: %s', (id, supply, carried, lacked) => {
    const carrying = { ...leo, supplies: { [supplyId(supply)]: 1 } };
    const headingsOf = (log: CampaignLog) =>
      sectionsFor(interludeId(id), log).map(({ found }) => found.passage.heading);
    const withIt = headingsOf({ ...campaign.createEmptyLog(), investigators: [carrying] });
    const without = headingsOf({ ...campaign.createEmptyLog(), investigators: [leo] });

    if (carried)
      expect([withIt.includes(carried), without.includes(carried)]).toEqual([true, false]);
    if (lacked) expect([withIt.includes(lacked), without.includes(lacked)]).toEqual([false, true]);
  });

  it('reads Reading Signs only with torches and a map', () => {
    const carrying = (...names: string[]) => ({
      ...campaign.createEmptyLog(),
      investigators: [
        { ...leo, supplies: Object.fromEntries(names.map((name) => [supplyId(name), 1])) },
      ],
    });
    const headingsOf = (log: CampaignLog) =>
      sectionsFor(interludeId('the-darkness'), log).map(({ found }) => found.passage.heading);

    expect(headingsOf(carrying('torches', 'map'))).toContain('Reading Signs');
    expect(headingsOf(carrying('torches'))).not.toContain('Reading Signs');
  });

  it('passes on which step each of Expedition’s End’s sections leads to and which record picks it', () => {
    expect(
      sectionsFor(interludeId('expeditions-end'), campaign.createEmptyLog()).map(
        ({ found, open, step, recorded }) => [found.passage.heading, open, step, recorded],
      ),
    ).toEqual([
      ['Expedition’s End 1', true, 0, undefined],
      ['Expedition’s End 2', true, 0, 'gaveRelicToAlejandro'],
      ['Expedition’s End 3', true, 0, 'gaveRelicToHarlan'],
      ['Expedition’s End 4', true, undefined, undefined],
    ]);
  });

  it.each<[string, ChaosToken[], string[], boolean]>([
    ['all three', ['cultist', 'cultist'], ['forgedABondWithIchtaca', 'ichtacaHasConfidence'], true],
    ['one cultist token', ['cultist'], ['forgedABondWithIchtaca', 'ichtacaHasConfidence'], false],
    ['no bond', ['cultist', 'cultist'], ['ichtacaHasConfidence'], false],
    ['no confidence', ['cultist', 'cultist'], ['forgedABondWithIchtaca'], false],
  ])('reads Faith Restored with %s: %s', (_, chaosBag, flags, read) => {
    const log: CampaignLog = {
      ...campaign.createEmptyLog(),
      chaosBag,
      story: Object.fromEntries(flags.map((key) => [key, flag])),
    };
    const headings = sectionsFor(interludeId('the-jungle-beckons'), log).map(
      ({ found }) => found.passage.heading,
    );

    expect(headings.includes('Faith Restored')).toBe(read);
  });

  it('offers a section closed and warns when the log cannot answer its check', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const relicAsAList: CampaignLog = {
      ...fellWithTorches,
      story: { ...fellWithTorches.story, relicIsMissing: { kind: 'list', entries: [] } },
    };

    expect(headings(relicAsAList)).toContainEqual(['Growing Concern', false]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('finds no sections for an interlude of a campaign without a guide', () => {
    expect(sectionsFor(interludeId('the-survivors'), fellWithTorches)).toEqual([]);
  });
});

describe('introFor', () => {
  const said = { kind: 'flag', value: true } as const;
  const logSaying = (...flags: string[]): CampaignLog => ({
    ...campaign.createEmptyLog(),
    story: Object.fromEntries(flags.map((key) => [key, said])),
  });
  const headingsOf = (id: string, log: CampaignLog) =>
    introFor(scenarioId(id), log).map(({ found }) => found.passage.heading);

  it.each([
    ['forging their own path', ['forgingOwnPath', 'foundTheMissingRelic'], ['Intro 1', 'Intro 2']],
    ['Ichtaca’s faith restored', ['ichtacasFaithRestored'], ['Intro 1', 'Intro 3']],
    ['the relic missing', ['relicIsMissing'], ['Intro 1', 'Intro 4', 'Intro 5']],
    ['the relic found', ['foundTheMissingRelic'], ['Intro 1', 'Intro 4', 'Intro 6', 'Intro 8']],
  ])('reads The Depths of Yoth’s intro with %s', (_, flags, headings) => {
    expect(headingsOf('the-depths-of-yoth', logSaying(...flags))).toEqual(headings);
  });

  it.each([
    ['the-doom-of-eztli', ['waitedForAdditionalSupplies'], ['Intro 1']],
    ['the-doom-of-eztli', ['clearedAPathToTheRuins'], ['Intro 2']],
    ['turn-back-time', ['waitedForAdditionalSupplies'], ['Intro 1']],
    ['turn-back-time', ['clearedAPathToTheRuins'], ['Intro 2']],
    [
      'shattered-aeons',
      ['braziersAreLit', 'foundTheMissingRelic'],
      ['Intro 1', 'Intro 3', 'Intro 4'],
    ],
    [
      'shattered-aeons',
      ['braziersRemainUnlit', 'relicIsMissing'],
      ['Intro 2', 'Intro 3', 'Intro 5'],
    ],
    ['heart-of-the-elders-part-2', [], ['Scenario V']],
    ['the-city-of-archives', [], ['Intro 1', 'Intro 2', 'Intro 3']],
  ])('reads %s’s intro with the log saying %j', (id, flags, headings) => {
    expect(headingsOf(id, logSaying(...flags))).toEqual(headings);
  });

  it('asks The City of Archives’ captivity question after Intro 1, each answer picking its own section', () => {
    expect(
      introFor(scenarioId('the-city-of-archives'), logSaying()).map(({ found, asks, chosen }) => [
        found.passage.heading,
        asks,
        chosen?.answer,
      ]),
    ).toEqual([
      ['Intro 1', 'scenario.theCityOfArchives.setup.captivity', undefined],
      ['Intro 2', undefined, 'scenario.theCityOfArchives.setup.cooperate'],
      ['Intro 3', undefined, 'scenario.theCityOfArchives.setup.resist'],
    ]);
  });

  it('reads Threads of Fate’s Intro 2 and no Intro 6 when Alejandro recovered the relic', () => {
    expect(headingsOf('threads-of-fate', logSaying('alejandroRecoveredTheRelic'))).toEqual([
      'Intro 1',
      'Intro 2',
      'Intro 4',
      'Intro 5',
    ]);
  });

  it('reads the pocketknife’s Intro 7 instead of Intro 8 when an investigator carries one', () => {
    const withKnife: CampaignLog = {
      ...logSaying('foundTheMissingRelic'),
      investigators: [
        {
          code: investigatorCode('04001'),
          name: 'Leo Anderson',
          health: 8,
          sanity: 6,
          physicalTrauma: 0,
          mentalTrauma: 0,
          xpEarned: 0,
          xpSpent: 0,
          fate: 'alive',
          earnedCards: [],
          supplies: { [supplyId('pocketknife')]: 1 },
        },
      ],
    };

    expect(headingsOf('the-depths-of-yoth', withKnife)).toEqual([
      'Intro 1',
      'Intro 4',
      'Intro 6',
      'Intro 7',
    ]);
  });

  it('passes on the question each of Threads of Fate’s sections asks and the answer picking it', () => {
    expect(
      introFor(scenarioId('threads-of-fate'), logSaying('gaveRelicToHarlan')).map(
        ({ found, asks, chosen }) => [found.passage.heading, asks, chosen?.answer],
      ),
    ).toEqual([
      ['Intro 1', undefined, undefined],
      ['Intro 3', 'scenario.threadsOfFate.setup.ichtaca', undefined],
      ['Intro 4', undefined, 'scenario.threadsOfFate.setup.stopHer'],
      ['Intro 5', undefined, 'scenario.threadsOfFate.setup.letHerGo'],
      ['Intro 6', 'scenario.threadsOfFate.setup.ownPath', 'scenario.threadsOfFate.setup.letHerGo'],
    ]);
  });

  it('offers whom Heart of the Elders consults closed, for the table to pick', () => {
    expect(
      introFor(scenarioId('heart-of-the-elders-part-1'), logSaying()).map(({ found, open }) => [
        found.passage.heading,
        open,
      ]),
    ).toEqual([
      ['Intro 1', true],
      ['Intro 2', false],
      ['Intro 3', false],
      ['Intro 4', false],
    ]);
  });

  it('finds no intro for a scenario of a campaign without a guide', () => {
    expect(introFor(scenarioId('the-gathering'), logSaying())).toEqual([]);
  });
});
