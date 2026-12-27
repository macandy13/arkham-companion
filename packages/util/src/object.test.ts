import { describe, expect, it } from 'vitest';
import {
  addCount,
  deepEqual,
  keyOf,
  listIfAny,
  mapValues,
  recordIfAny,
  shallowEqual,
  withoutEmptyLists,
  withoutKey,
  withoutValue,
} from './index';

describe('withoutKey', () => {
  it('removes the key from the copy', () => {
    const turn = { investigatorId: 'roland', actionsTaken: 2 };

    expect(withoutKey(turn, 'actionsTaken')).toStrictEqual({ investigatorId: 'roland' });
  });

  it('leaves the original untouched', () => {
    const turn = { investigatorId: 'roland', actionsTaken: 2 };

    withoutKey(turn, 'actionsTaken');

    expect(turn).toStrictEqual({ investigatorId: 'roland', actionsTaken: 2 });
  });

  it('copies an object that lacks the optional key', () => {
    const meta: { round: number; turn?: string } = { round: 1 };

    expect(withoutKey(meta, 'turn')).toStrictEqual({ round: 1 });
  });
});

describe('listIfAny', () => {
  it.each([
    { list: [], expected: {} },
    { list: ['study'], expected: { cards: ['study'] } },
    { list: ['study', 'hallway'], expected: { cards: ['study', 'hallway'] } },
  ])('returns $expected for $list', ({ list, expected }) => {
    expect(listIfAny('cards', list)).toStrictEqual(expected);
  });

  it('returns a copy, not the list itself', () => {
    const list = ['study'];

    expect(listIfAny('cards', list).cards).not.toBe(list);
  });
});

describe('withoutEmptyLists', () => {
  it.each([
    { record: { clues: [], cards: [] }, expected: {} },
    { record: { clues: ['spend'], cards: [] }, expected: { clues: ['spend'] } },
    {
      record: { clues: ['spend'], cards: ['play'] },
      expected: { clues: ['spend'], cards: ['play'] },
    },
  ])('returns $expected for $record', ({ record, expected }) => {
    expect(withoutEmptyLists(record)).toStrictEqual(expected);
  });
});

describe('recordIfAny', () => {
  it.each([
    { record: {}, expected: {} },
    { record: { clues: ['spend'] }, expected: { forbidden: { clues: ['spend'] } } },
  ])('returns $expected for $record', ({ record, expected }) => {
    expect(recordIfAny('forbidden', record)).toStrictEqual(expected);
  });
});

describe('shallowEqual', () => {
  it.each([
    {
      name: 'the same keys and values',
      a: { kind: 'won', round: 2 },
      b: { round: 2, kind: 'won' },
      equal: true,
    },
    {
      name: 'a different value',
      a: { kind: 'won', round: 2 },
      b: { kind: 'won', round: 3 },
      equal: false,
    },
    {
      name: 'a key only one of them has',
      a: { kind: 'won' },
      b: { kind: 'won', round: 2 },
      equal: false,
    },
    {
      name: 'the same number of keys, but different ones',
      a: { kind: 'won', round: 2 },
      b: { kind: 'won', turn: 2 },
      equal: false,
    },
    {
      name: 'equal nested objects that are not the same object',
      a: { at: { row: 0 } },
      b: { at: { row: 0 } },
      equal: false,
    },
  ])('compares two objects with $name', ({ a, b, equal }) => {
    expect(shallowEqual<object>(a, b)).toBe(equal);
  });
});

describe('deepEqual', () => {
  it.each([
    {
      name: 'equal nested objects in another key order',
      a: { at: { row: 0, column: 1 } },
      b: { at: { column: 1, row: 0 } },
      equal: true,
    },
    {
      name: 'equal lists of objects',
      a: [{ type: 'CardMoved' }],
      b: [{ type: 'CardMoved' }],
      equal: true,
    },
    {
      name: 'a different nested value',
      a: { at: { row: 0 } },
      b: { at: { row: 1 } },
      equal: false,
    },
    {
      name: 'lists in another order',
      a: ['attic', 'cellar'],
      b: ['cellar', 'attic'],
      equal: false,
    },
    {
      name: 'a list and an object with the same keys',
      a: ['attic'],
      b: { 0: 'attic' },
      equal: false,
    },
    {
      name: 'a key only one of them has',
      a: { kind: 'won' },
      b: { kind: 'won', round: 2 },
      equal: false,
    },
    { name: 'null and an empty object', a: null, b: {}, equal: false },
    { name: 'equal numbers', a: 2, b: 2, equal: true },
  ])('compares $name', ({ a, b, equal }) => {
    expect(deepEqual(a, b)).toBe(equal);
  });
});

describe('keyOf', () => {
  const rooms = { Attic: 'attic_card', Cellar: 'cellar_card', Basement: 'cellar_card' };

  it.each([
    { value: 'attic_card', key: 'Attic' },
    { value: 'cellar_card', key: 'Cellar' },
    { value: 'hallway_card', key: undefined },
  ])('finds $key for $value', ({ value, key }) => {
    expect(keyOf(rooms, value)).toBe(key);
  });
});

describe('withoutValue', () => {
  it('drops every entry with the value and keeps the others', () => {
    const marks = { drawn: 'step_two', skipped: 'step_one', tokens: 'step_two' };

    expect(withoutValue(marks, 'step_two')).toStrictEqual({ skipped: 'step_one' });
    expect(marks).toStrictEqual({ drawn: 'step_two', skipped: 'step_one', tokens: 'step_two' });
  });

  it('copies a record without the value unchanged', () => {
    expect(withoutValue({ skipped: 'step_one' }, 'step_two')).toStrictEqual({
      skipped: 'step_one',
    });
  });
});

describe('addCount', () => {
  it.each([
    { case: 'a new key', key: 'b' as const, times: 2, counts: { a: 1, b: 2 } },
    { case: 'a counted key', key: 'a' as const, times: 3, counts: { a: 4 } },
  ])('adds to $case', ({ key, times, counts }) => {
    const tally: Partial<Record<'a' | 'b', number>> = { a: 1 };

    addCount(tally, key, times);

    expect(tally).toEqual(counts);
  });

  it('adds one by default', () => {
    const tally: Partial<Record<'a', number>> = {};

    addCount(tally, 'a');

    expect(tally).toEqual({ a: 1 });
  });
});

describe('mapValues', () => {
  it('changes each value and keeps the keys in order', () => {
    const clues = { study: 2, hallway: 0, attic: 1 };

    const doubled = mapValues(clues, (count) => count * 2);

    expect(Object.entries(doubled)).toEqual([
      ['study', 4],
      ['hallway', 0],
      ['attic', 2],
    ]);
  });

  it('leaves the original untouched', () => {
    const clues = { study: 2 };

    mapValues(clues, (count) => count + 1);

    expect(clues).toEqual({ study: 2 });
  });
});
