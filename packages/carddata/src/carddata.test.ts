import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cardsByEncounterCode, expandByQuantity, normaliseCard, normalisePack } from './index';
import { fetchWithRetry, packUrl } from './fetch';

// Hand-written fake cards – never real card text.
const raw = [
  {
    code: '99001',
    name: 'Fake Location',
    type_code: 'location',
    pack_code: 'fake',
    position: 1,
    quantity: 2,
    encounter_code: 'fake_set',
    encounter_position: 1,
    shroud: 2,
    clues: 1,
    traits: 'Test. Room.',
    extra_field: 'ignored',
  },
  {
    code: '99002',
    name: 'Fake Enemy',
    subname: 'Sub',
    type_code: 'enemy',
    pack_code: 'fake',
    position: 2,
    quantity: 3,
    encounter_code: 'fake_set',
    encounter_position: 2,
    enemy_fight: 3,
    enemy_evade: null,
    health: 4,
    is_unique: true,
  },
  {
    code: '99003',
    name: 'Other Treachery',
    type_code: 'treachery',
    pack_code: 'fake',
    position: 3,
    quantity: 1,
    encounter_code: 'other_set',
  },
  { code: '99004', name: 'Fake Asset', type_code: 'asset', pack_code: 'fake', position: 4 },
];

describe('normalise', () => {
  const cards = normalisePack(raw);

  it('maps fields and parses traits', () => {
    expect(cards[0]).toMatchObject({
      code: '99001',
      typeCode: 'location',
      encounterCode: 'fake_set',
      shroud: 2,
      traits: ['Test', 'Room'],
      doubleSided: false,
      isUnique: false,
    });
    expect(cards[1]).toMatchObject({ fight: 3, evade: undefined, isUnique: true });
    expect(cards[3]?.quantity).toBe(1);
  });

  it.each([
    { back: 'Fake Hole', backName: 'Fake Hole' },
    { back: 'Fake Location', backName: undefined },
    { back: null, backName: undefined },
  ])('keeps the back name $back only where it differs from the front', ({ back, backName }) => {
    const card = normaliseCard({ ...raw[0], back_name: back });

    expect(card.backName).toBe(backName);
  });

  it('rejects malformed cards', () => {
    expect(() => normaliseCard({ code: 1 })).toThrow();
    expect(() => normalisePack({})).toThrow();
  });
});

describe('helpers', () => {
  const cards = normalisePack(raw);

  it('lists cards by encounter code', () => {
    expect(cardsByEncounterCode(cards, 'fake_set').map((c) => c.code)).toEqual(['99001', '99002']);
    expect(cardsByEncounterCode(cards, 'nope')).toEqual([]);
  });

  it('expands by quantity', () => {
    const set = cardsByEncounterCode(cards, 'fake_set');
    expect(expandByQuantity(set).map((c) => c.code)).toEqual([
      '99001',
      '99001',
      '99002',
      '99002',
      '99002',
    ]);
  });
});

describe('fetch', () => {
  it('builds urls per language', () => {
    expect(packUrl('en', 'core_2026')).toBe(
      'https://arkhamdb.com/api/public/cards/core_2026.json?encounter=1',
    );
    expect(packUrl('de', 'core_2026')).toContain('https://de.arkhamdb.com/');
  });
});

describe('fetchWithRetry', () => {
  const url = 'https://de.arkhamdb.com/api/public/cards/core.json';
  const noWait = async (): Promise<void> => {};

  /** A fetch that plays back `answers` in order: a status code answers, `'timeout'` throws. */
  function scriptedFetch(answers: readonly (number | 'timeout')[]) {
    const calls: string[] = [];
    const fetchImpl = async (u: string): Promise<Response> => {
      calls.push(u);
      const answer = answers[calls.length - 1];
      if (answer === 'timeout') throw new TypeError('fetch failed');
      return new Response(null, { status: answer });
    };
    return { calls, fetchImpl };
  }

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it.each([
    { answers: [200], status: 200, attempts: 1 },
    { answers: ['timeout', 200], status: 200, attempts: 2 },
    { answers: [503, 'timeout', 200], status: 200, attempts: 3 },
    { answers: [429, 200], status: 200, attempts: 2 },
    { answers: [404], status: 404, attempts: 1 },
    { answers: [500, 500, 500], status: 500, attempts: 3 },
  ] as const)('answers $answers end with HTTP $status after $attempts attempts', async (c) => {
    const { calls, fetchImpl } = scriptedFetch(c.answers);

    const res = await fetchWithRetry(url, { fetchImpl, sleep: noWait, delaysMs: [1, 1] });

    expect(res.status).toBe(c.status);
    expect(calls).toHaveLength(c.attempts);
  });

  it('rethrows the network error of the last attempt', async () => {
    const { calls, fetchImpl } = scriptedFetch(['timeout', 'timeout', 'timeout']);

    await expect(
      fetchWithRetry(url, { fetchImpl, sleep: noWait, delaysMs: [1, 1] }),
    ).rejects.toThrow('fetch failed');
    expect(calls).toHaveLength(3);
  });

  it('waits the given delays between attempts', async () => {
    const { fetchImpl } = scriptedFetch(['timeout', 'timeout', 200]);
    const waits: number[] = [];

    await fetchWithRetry(url, {
      fetchImpl,
      sleep: async (ms) => {
        waits.push(ms);
      },
      delaysMs: [5_000, 15_000],
    });

    expect(waits).toEqual([5_000, 15_000]);
  });
});
