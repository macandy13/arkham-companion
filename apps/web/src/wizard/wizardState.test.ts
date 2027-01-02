// @vitest-environment jsdom
import { toCardCode } from '@arkham/carddata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  chosenScenario,
  clearChoices,
  defaultChoices,
  loadChoices,
  offeredTargets,
  parseMode,
  parseStep,
  saveChoices,
  setupAskedFor,
} from './wizardState';

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('parseMode and parseStep', () => {
  it('accepts the two entry points only', () => {
    expect(parseMode('campaign')).toBe('campaign');
    expect(parseMode('quick')).toBe('quick');
    expect(parseMode('other')).toBeUndefined();
    expect(parseMode(null)).toBeUndefined();
  });

  it('falls back to the first step for unknown values', () => {
    expect(parseStep('summary')).toBe('summary');
    expect(parseStep('nonsense')).toBe('scenario');
    expect(parseStep(null)).toBe('scenario');
  });
});

describe('setupAskedFor', () => {
  it.each([
    { mode: 'quick' as const, target: 'the-gathering', asked: 'the-gathering' },
    { mode: 'campaign' as const, target: 'night-of-the-zealot', asked: 'the-gathering' },
    { mode: 'campaign' as const, target: 'the-dunwich-legacy', asked: undefined },
    { mode: 'campaign' as const, target: 'the-forgotten-age', asked: undefined },
  ])(
    'asks the setup questions of $asked when $target starts (none before a prologue)',
    ({ mode, target, asked }) => {
      const choices = { ...defaultChoices(mode), targetId: target };

      expect(setupAskedFor(choices)?.id).toBe(asked);
    },
  );
});

describe('chosenScenario', () => {
  it('starts the chosen scenario in a quick game', () => {
    const choices = { ...defaultChoices('quick'), targetId: 'the-gathering' };

    expect(chosenScenario(choices)?.id).toBe('the-gathering');
  });

  it("starts a campaign's first scenario", () => {
    const choices = { ...defaultChoices('campaign'), targetId: 'night-of-the-zealot' };

    expect(chosenScenario(choices)?.id).toBe('the-gathering');
  });

  it('is undefined for unknown ids', () => {
    expect(chosenScenario({ ...defaultChoices('quick'), targetId: 'nope' })).toBeUndefined();
    expect(chosenScenario({ ...defaultChoices('campaign'), targetId: 'nope' })).toBeUndefined();
  });
});

describe('offeredTargets', () => {
  const ids = (mode: 'campaign' | 'quick', owned?: string[]) =>
    offeredTargets(mode, owned && new Set(owned)).map((target) => target.entry.id);

  it.each([
    {
      owned: undefined,
      scenarios: [
        'the-gathering',
        'the-midnight-masks',
        'the-devourer-below',
        'return-to-the-gathering',
        'return-to-the-midnight-masks',
        'return-to-the-devourer-below',
        'spreading-flames',
        'smoke-and-mirrors',
        'queen-of-ash',
        'river-of-blood',
        'new-horizons',
        'blood-money',
        'extracurricular-activity',
        'the-house-always-wins',
        'the-miskatonic-museum',
        'the-essex-county-express',
        'blood-on-the-altar',
        'undimensioned-and-unseen',
        'where-doom-awaits',
        'lost-in-time-and-space',
        'return-to-extracurricular-activity',
        'return-to-the-house-always-wins',
        'return-to-the-miskatonic-museum',
        'return-to-the-essex-county-express',
        'return-to-blood-on-the-altar',
        'return-to-undimensioned-and-unseen',
        'return-to-where-doom-awaits',
        'return-to-lost-in-time-and-space',
        'the-untamed-wilds',
        'the-doom-of-eztli',
        'threads-of-fate',
        'the-boundary-beyond',
        'heart-of-the-elders-part-1',
        'heart-of-the-elders-part-2',
        'the-city-of-archives',
        'the-depths-of-yoth',
        'shattered-aeons',
        'turn-back-time',
        'return-to-the-untamed-wilds',
        'return-to-the-doom-of-eztli',
        'return-to-threads-of-fate',
        'return-to-the-boundary-beyond',
        'return-to-heart-of-the-elders-part-1',
        'return-to-heart-of-the-elders-part-2',
        'return-to-the-city-of-archives',
        'return-to-the-depths-of-yoth',
        'return-to-shattered-aeons',
        'return-to-turn-back-time',
        'disappearance-at-the-twilight-estate',
        'the-witching-hour',
        'at-deaths-doorstep',
        'the-secret-name',
        'the-wages-of-sin',
        'for-the-greater-good',
        'union-and-disillusion',
        'in-the-clutches-of-chaos',
        'before-the-black-throne',
        'return-to-disappearance-at-the-twilight-estate',
        'return-to-the-witching-hour',
        'return-to-at-deaths-doorstep',
        'return-to-the-secret-name',
        'return-to-the-wages-of-sin',
        'return-to-for-the-greater-good',
        'return-to-union-and-disillusion',
        'return-to-in-the-clutches-of-chaos',
        'return-to-before-the-black-throne',
        'the-pit-of-despair',
        'the-vanishing-of-elina-harper',
        'in-too-deep',
        'devil-reef',
        'horror-in-high-gear',
        'a-light-in-the-fog',
        'the-lair-of-dagon',
        'into-the-maelstrom',
      ],
    },
    {
      owned: ['rcore'],
      scenarios: ['the-gathering', 'the-midnight-masks', 'the-devourer-below'],
    },
    // The Return to box only plays with its Core Set, so its owners are offered the campaign too.
    {
      owned: ['rtnotz'],
      scenarios: [
        'the-gathering',
        'the-midnight-masks',
        'the-devourer-below',
        'return-to-the-gathering',
        'return-to-the-midnight-masks',
        'return-to-the-devourer-below',
      ],
    },
    {
      owned: ['rcore', 'rtnotz'],
      scenarios: [
        'the-gathering',
        'the-midnight-masks',
        'the-devourer-below',
        'return-to-the-gathering',
        'return-to-the-midnight-masks',
        'return-to-the-devourer-below',
      ],
    },
    {
      owned: ['core_2026'],
      scenarios: ['spreading-flames', 'smoke-and-mirrors', 'queen-of-ash'],
    },
    { owned: ['cob'], scenarios: ['river-of-blood', 'new-horizons', 'blood-money'] },
    {
      owned: ['tfa'],
      scenarios: [
        'the-untamed-wilds',
        'the-doom-of-eztli',
        'threads-of-fate',
        'the-boundary-beyond',
        'heart-of-the-elders-part-1',
        'heart-of-the-elders-part-2',
        'the-city-of-archives',
        'the-depths-of-yoth',
        'shattered-aeons',
        'turn-back-time',
      ],
    },
    // The Return to box plays with The Forgotten Age's cycle, which its owners are offered too.
    {
      owned: ['tfa', 'rttfa'],
      scenarios: [
        'the-untamed-wilds',
        'the-doom-of-eztli',
        'threads-of-fate',
        'the-boundary-beyond',
        'heart-of-the-elders-part-1',
        'heart-of-the-elders-part-2',
        'the-city-of-archives',
        'the-depths-of-yoth',
        'shattered-aeons',
        'turn-back-time',
        'return-to-the-untamed-wilds',
        'return-to-the-doom-of-eztli',
        'return-to-threads-of-fate',
        'return-to-the-boundary-beyond',
        'return-to-heart-of-the-elders-part-1',
        'return-to-heart-of-the-elders-part-2',
        'return-to-the-city-of-archives',
        'return-to-the-depths-of-yoth',
        'return-to-shattered-aeons',
        'return-to-turn-back-time',
      ],
    },
    {
      owned: ['tcu'],
      scenarios: [
        'disappearance-at-the-twilight-estate',
        'the-witching-hour',
        'at-deaths-doorstep',
        'the-secret-name',
        'the-wages-of-sin',
        'for-the-greater-good',
        'union-and-disillusion',
        'in-the-clutches-of-chaos',
        'before-the-black-throne',
      ],
    },
    {
      owned: ['dwl'],
      scenarios: [
        'extracurricular-activity',
        'the-house-always-wins',
        'the-miskatonic-museum',
        'the-essex-county-express',
        'blood-on-the-altar',
        'undimensioned-and-unseen',
        'where-doom-awaits',
        'lost-in-time-and-space',
      ],
    },
    {
      owned: ['tic'],
      scenarios: [
        'the-pit-of-despair',
        'the-vanishing-of-elina-harper',
        'in-too-deep',
        'devil-reef',
        'horror-in-high-gear',
        'a-light-in-the-fog',
        'the-lair-of-dagon',
        'into-the-maelstrom',
      ],
    },
    { owned: ['ptc'], scenarios: [] },
  ])('offers the scenarios of the packs $owned', ({ owned, scenarios }) => {
    expect(ids('quick', owned)).toEqual(scenarios);
  });

  it.each([
    {
      owned: undefined,
      campaigns: [
        'night-of-the-zealot',
        'return-to-the-night-of-the-zealot',
        'brethren-of-ash',
        'children-of-blood',
        'the-dunwich-legacy',
        'return-to-the-dunwich-legacy',
        'the-forgotten-age',
        'return-to-the-forgotten-age',
        'the-circle-undone',
        'return-to-the-circle-undone',
        'the-innsmouth-conspiracy',
      ],
    },
    { owned: ['core'], campaigns: ['night-of-the-zealot'] },
    {
      owned: ['rcore', 'rtnotz'],
      campaigns: ['night-of-the-zealot', 'return-to-the-night-of-the-zealot'],
    },
    { owned: ['core_2026'], campaigns: ['brethren-of-ash'] },
    { owned: ['cob'], campaigns: ['children-of-blood'] },
    { owned: ['tfa'], campaigns: ['the-forgotten-age'] },
    {
      owned: ['tfa', 'rttfa'],
      campaigns: ['the-forgotten-age', 'return-to-the-forgotten-age'],
    },
    { owned: ['tcu'], campaigns: ['the-circle-undone'] },
    { owned: ['dwl'], campaigns: ['the-dunwich-legacy'] },
    { owned: ['tic'], campaigns: ['the-innsmouth-conspiracy'] },
    { owned: ['ptc'], campaigns: [] },
  ])('offers the campaigns of the packs $owned', ({ owned, campaigns }) => {
    expect(ids('campaign', owned)).toEqual(campaigns);
  });
});

describe('saved choices', () => {
  it('restores what was saved for the same mode', () => {
    const choices = {
      ...defaultChoices('quick'),
      difficulty: 'hard' as const,
      seats: [toCardCode('a'), toCardCode('b')],
      setupChoices: { 'Search the facility': 'After dark' },
    };
    saveChoices(choices);

    expect(loadChoices('quick')).toEqual(choices);
  });

  it('starts fresh for the other mode', () => {
    saveChoices({ ...defaultChoices('quick'), seats: [toCardCode('a')] });

    expect(loadChoices('campaign')).toEqual(defaultChoices('campaign'));
  });

  it('starts fresh after clearChoices', () => {
    saveChoices({ ...defaultChoices('quick'), seats: [toCardCode('a')] });
    clearChoices();

    expect(loadChoices('quick')).toEqual(defaultChoices('quick'));
  });

  it.each([
    'not json',
    '{"mode":"quick"}',
    '{"mode":"quick","targetId":"x","difficulty":"easy","seats":[1]}',
    '{"mode":"quick","targetId":"x","difficulty":"easy","seats":[],"setupChoices":{"Search":1}}',
    '5',
  ])('ignores unusable stored value %s', (stored) => {
    sessionStorage.setItem('arkham.newGameWizard', stored);

    expect(loadChoices('quick')).toEqual(defaultChoices('quick'));
  });

  it('works without usable storage, warning for each failed access', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error('blocked');
      });
    }

    saveChoices(defaultChoices('quick'));
    clearChoices();

    expect(loadChoices('quick')).toEqual(defaultChoices('quick'));
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('save'), expect.any(Error));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('clear'), expect.any(Error));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('restore'), expect.any(Error));
  });
});
