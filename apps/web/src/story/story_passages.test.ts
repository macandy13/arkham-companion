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
import { guidePageUrl, passageFor, sectionsFor } from './story_passages';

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
    ['the-jungle-beckons', 'gasoline', undefined, 'Out of Gas'],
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

  it('opens Expedition’s End 1 and 4 and offers 2 and 3, which hang on the interlude’s question, closed', () => {
    expect(
      sectionsFor(interludeId('expeditions-end'), campaign.createEmptyLog()).map(
        ({ found, open }) => [found.passage.heading, open],
      ),
    ).toEqual([
      ['Expedition’s End 1', true],
      ['Expedition’s End 2', false],
      ['Expedition’s End 3', false],
      ['Expedition’s End 4', true],
    ]);
  });

  it('offers A Mind Recovered and Forever Lost closed, as the interlude asks about The Custodian', () => {
    const sections = sectionsFor(interludeId('those-held-captive'), campaign.createEmptyLog());

    expect(
      sections
        .filter(({ found }) => ['A Mind Recovered', 'Forever Lost'].includes(found.passage.heading))
        .map(({ open }) => open),
    ).toEqual([false, false]);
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
