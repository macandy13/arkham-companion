import { describe, expect, it } from 'vitest';
import {
  permutationsOf,
  combinations,
  asArray,
  drawWithoutReplacement,
  duplicates,
  includesAny,
  keptWithin,
  firstDifference,
  matchingFirst,
  takeWhile,
  isSubsequence,
  nonEmptySubsets,
  range,
  rotateTo,
  groupBy,
  neighbourPairs,
  inOrderOf,
  mostFirst,
  runsBy,
  unique,
  uniqueBy,
  withoutEach,
  withoutFirst,
  withRunningTotals,
} from './index';

describe('duplicates', () => {
  it('lists each repeated item once', () => {
    const cultists = ['Herman Collins', 'Peter Warren', 'Herman Collins', 'Herman Collins'];

    expect(duplicates(cultists)).toEqual(['Herman Collins']);
  });

  it('is empty for a list without repeats', () => {
    expect(duplicates(['roland', 'daisy'])).toEqual([]);
  });

  it('is empty for an empty list', () => {
    expect(duplicates([])).toEqual([]);
  });
});

describe('unique', () => {
  it('keeps each item once, in the order it first occurs', () => {
    const bag = ['-1', 'skull', '-1', '0', 'skull'];

    expect(unique(bag)).toEqual(['-1', 'skull', '0']);
  });

  it('is empty for an empty list', () => {
    expect(unique([])).toEqual([]);
  });
});

describe('uniqueBy', () => {
  it('keeps the first item of each key, in the order the keys first occur', () => {
    const copies = ['templo_mayor#1', 'sacred_woods#1', 'templo_mayor#2'];

    expect(uniqueBy(copies, (copy) => copy.split('#')[0])).toEqual([
      'templo_mayor#1',
      'sacred_woods#1',
    ]);
  });
});

describe('withoutEach', () => {
  it.each<{ name: string; out: string[]; left: string[] }>([
    { name: 'one copy of each', out: ['-1', 'skull'], left: ['-1'] },
    { name: 'both copies when both are out', out: ['-1', '-1'], left: ['skull'] },
    { name: 'nothing for an item the bag lacks', out: ['cultist'], left: ['-1', 'skull', '-1'] },
  ])('takes $name', ({ out, left }) => {
    expect(withoutEach(['-1', 'skull', '-1'], out)).toEqual(left);
  });
});

describe('keptWithin', () => {
  it.each<{ name: string; pulled: string[]; kept: string[] }>([
    { name: 'every item the pool holds, in order', pulled: ['skull', '-1'], kept: ['skull', '-1'] },
    { name: 'no item the pool lacks', pulled: ['cultist', '-1'], kept: ['-1'] },
    { name: 'no more copies than the pool holds', pulled: ['skull', 'skull'], kept: ['skull'] },
  ])('keeps $name', ({ pulled, kept }) => {
    expect(keptWithin(pulled, ['-1', 'skull', '-1'])).toEqual(kept);
  });
});

describe('withoutFirst', () => {
  it('removes only the first copy of the item', () => {
    const bag = ['-1', 'skull', '-1'];

    expect(withoutFirst(bag, '-1')).toEqual(['skull', '-1']);
  });

  it('leaves an equal copy when the item is absent', () => {
    const bag = ['skull'];

    expect(withoutFirst(bag, 'cultist')).toEqual(['skull']);
  });

  it('leaves the original untouched', () => {
    const bag = ['skull', 'cultist'];

    withoutFirst(bag, 'skull');

    expect(bag).toEqual(['skull', 'cultist']);
  });
});

describe('withRunningTotals', () => {
  it('adds each value to the total so far', () => {
    const payments = [{ amount: 3 }, { amount: 1 }, { amount: -2 }];

    expect(withRunningTotals(payments, (payment) => payment.amount)).toEqual([
      { amount: 3, total: 3 },
      { amount: 1, total: 4 },
      { amount: -2, total: 2 },
    ]);
  });

  it('starts from the given total', () => {
    const payments = [{ amount: 1 }, { amount: -2 }];

    expect(withRunningTotals(payments, (payment) => payment.amount, 4)).toEqual([
      { amount: 1, total: 5 },
      { amount: -2, total: 3 },
    ]);
  });

  it('leaves the items untouched', () => {
    const payments = [{ amount: 3 }];

    withRunningTotals(payments, (payment) => payment.amount);

    expect(payments).toEqual([{ amount: 3 }]);
  });

  it('is empty for an empty list', () => {
    expect(withRunningTotals([], () => 1, 4)).toEqual([]);
  });
});

describe('range', () => {
  it.each([
    { count: 3, numbers: [0, 1, 2] },
    { count: 1, numbers: [0] },
    { count: 0, numbers: [] },
  ])('counts $count numbers from 0', ({ count, numbers }) => {
    expect(range(count)).toEqual(numbers);
  });
});

describe('matchingFirst', () => {
  it.each<{ items: string[]; first: string; expected: string[] }>([
    {
      items: ['agnes', 'roland', 'daisy'],
      first: 'roland',
      expected: ['roland', 'agnes', 'daisy'],
    },
    { items: ['agnes', 'daisy'], first: 'roland', expected: ['agnes', 'daisy'] },
    { items: [], first: 'roland', expected: [] },
  ])('puts $first ahead of $items', ({ items, first, expected }) => {
    expect(matchingFirst(items, (item) => item === first)).toEqual(expected);
  });
});

describe('groupBy', () => {
  it('puts every item with its key in one group, in the order the keys first appear', () => {
    const steps = ['move-hall', 'draw-ghoul', 'move-cellar'];

    expect(groupBy(steps, (step) => step.split('-')[0])).toEqual([
      { key: 'move', items: ['move-hall', 'move-cellar'] },
      { key: 'draw', items: ['draw-ghoul'] },
    ]);
  });

  it('has no groups for no items', () => {
    expect(groupBy([], (step: string) => step)).toEqual([]);
  });
});

describe('neighbourPairs', () => {
  it.each<{ items: string[]; pairs: [string, string][] }>([
    {
      items: ['chamber', 'hall', 'entryway'],
      pairs: [
        ['chamber', 'hall'],
        ['hall', 'entryway'],
      ],
    },
    { items: ['chamber'], pairs: [] },
    { items: [], pairs: [] },
  ])('pairs $items as $pairs', ({ items, pairs }) => {
    expect(neighbourPairs(items)).toEqual(pairs);
  });
});

describe('inOrderOf', () => {
  it.each<{ case: string; preferred: string[]; ordered: string[] }>([
    {
      case: 'the preferred keys first, the rest after in their order',
      preferred: ['fight', 'draw'],
      ordered: ['fight', 'draw', 'move', 'evade'],
    },
    {
      case: 'a preferred key no item has',
      preferred: ['rest', 'evade'],
      ordered: ['evade', 'move', 'draw', 'fight'],
    },
    { case: 'no preference', preferred: [], ordered: ['move', 'draw', 'fight', 'evade'] },
  ])('puts $case', ({ preferred, ordered }) => {
    const steps = ['move', 'draw', 'fight', 'evade'];

    expect(inOrderOf(steps, preferred, (step) => step)).toEqual(ordered);
  });
});

describe('mostFirst', () => {
  it.each<{ case: string; atLeast?: number; first: string[] }>([
    {
      case: 'each once, the most often first, ties in first order',
      first: ['move', 'draw', 'fight'],
    },
    { case: 'only those that come twice', atLeast: 2, first: ['move', 'draw'] },
  ])('keeps $case', ({ atLeast, first }) => {
    const steps = ['draw', 'move', 'fight', 'move', 'draw', 'move'];

    expect(mostFirst(steps, (step) => step, atLeast === undefined ? {} : { atLeast })).toEqual(
      first,
    );
  });
});

describe('runsBy', () => {
  it('cuts neighbours with the same key into one run, and a returning key into a new one', () => {
    const steps = ['move-hall', 'move-attic', 'draw-ghoul', 'move-cellar'];

    expect(runsBy(steps, (step) => step.split('-')[0])).toEqual([
      { key: 'move', items: ['move-hall', 'move-attic'] },
      { key: 'draw', items: ['draw-ghoul'] },
      { key: 'move', items: ['move-cellar'] },
    ]);
  });

  it('is empty for an empty list', () => {
    expect(runsBy([], (item) => item)).toEqual([]);
  });
});

describe('firstDifference', () => {
  const same = (a: string, b: string) => a === b;

  it.each([
    { first: [], second: [], at: undefined },
    { first: ['a', 'b'], second: ['a', 'b'], at: undefined },
    { first: ['a', 'b'], second: ['a', 'c'], at: 1 },
    { first: ['a', 'b'], second: ['a'], at: 1 },
    { first: ['a'], second: ['a', 'b'], at: 1 },
  ])('finds $at for $first and $second', ({ first, second, at }) => {
    expect(firstDifference(first, second, same)).toBe(at);
  });
});

describe('rotateTo', () => {
  it.each([
    { index: 2, rotated: ['c', 'd', 'a', 'b'] },
    { index: 0, rotated: ['a', 'b', 'c', 'd'] },
    { index: 4, rotated: ['a', 'b', 'c', 'd'] },
    { index: -1, rotated: ['a', 'b', 'c', 'd'] },
  ])('turns a b c d to start at index $index', ({ index, rotated }) => {
    expect(rotateTo(['a', 'b', 'c', 'd'], index)).toEqual(rotated);
  });
});

describe('drawWithoutReplacement', () => {
  const alwaysLast = (left: number) => left - 1;
  const alwaysFirst = () => 0;

  it.each([
    { pick: 'the first', picker: alwaysFirst, count: 2, drawn: ['a', 'b'], left: ['c', 'd'] },
    { pick: 'the last', picker: alwaysLast, count: 2, drawn: ['d', 'c'], left: ['a', 'b'] },
    { pick: 'the first', picker: alwaysFirst, count: 6, drawn: ['a', 'b', 'c', 'd'], left: [] },
    { pick: 'the first', picker: alwaysFirst, count: 0, drawn: [], left: ['a', 'b', 'c', 'd'] },
  ])(
    'draws $drawn from a b c d, $count times picking $pick left, leaving $left',
    ({ picker, count, drawn, left }) => {
      expect(drawWithoutReplacement(['a', 'b', 'c', 'd'], count, picker)).toEqual({ drawn, left });
    },
  );
});

describe('includesAny', () => {
  it.each([
    { name: 'one shared item', wanted: ['Elite', 'Ghoul'], holds: true },
    { name: 'no shared item', wanted: ['Cultist'], holds: false },
    { name: 'nothing wanted', wanted: [], holds: false },
    { name: 'wanted absent', wanted: undefined, holds: false },
  ])('finds $name', ({ wanted, holds }) => {
    expect(includesAny(['Elite', 'Monster'], wanted)).toBe(holds);
  });
});

describe('asArray', () => {
  it.each([
    { name: 'wraps a single item', value: 'roland', list: ['roland'] },
    { name: 'keeps a list as it is', value: ['roland', 'daisy'], list: ['roland', 'daisy'] },
    { name: 'keeps an empty list empty', value: [], list: [] },
  ])('$name', ({ value, list }) => {
    expect(asArray<string>(value)).toEqual(list);
  });
});

describe('nonEmptySubsets', () => {
  it.each([
    { items: [], subsets: [] },
    { items: ['skull'], subsets: [['skull']] },
    {
      items: ['skull', 'cultist', 'tablet'],
      subsets: [
        ['skull', 'cultist', 'tablet'],
        ['skull', 'cultist'],
        ['skull', 'tablet'],
        ['cultist', 'tablet'],
        ['skull'],
        ['cultist'],
        ['tablet'],
      ],
    },
  ])('selects $subsets from $items', ({ items, subsets }) => {
    expect(nonEmptySubsets(items)).toEqual(subsets);
  });
});

describe('combinations', () => {
  it.each<{ items: string[]; count: number; chosen: string[][] }>([
    {
      items: ['a', 'b', 'c'],
      count: 2,
      chosen: [
        ['a', 'b'],
        ['a', 'c'],
        ['b', 'c'],
      ],
    },
    { items: ['a', 'b', 'c'], count: 3, chosen: [['a', 'b', 'c']] },
    { items: ['a', 'b'], count: 3, chosen: [] },
    { items: ['a', 'b'], count: 0, chosen: [[]] },
  ])('chooses $count of $items as $chosen', ({ items, count, chosen }) => {
    expect(combinations(items, count)).toEqual(chosen);
  });
});

describe('takeWhile', () => {
  it.each<{ items: string[]; kept: string[]; expected: string[] }>([
    {
      items: ['first', 'second', 'third'],
      kept: ['first', 'second'],
      expected: ['first', 'second'],
    },
    { items: ['first', 'second', 'third'], kept: ['first', 'third'], expected: ['first'] },
    { items: ['first', 'second'], kept: ['first', 'second'], expected: ['first', 'second'] },
    { items: ['first', 'second'], kept: ['second'], expected: [] },
    { items: [], kept: ['first'], expected: [] },
  ])('keeps the leading items of $items found in $kept', ({ items, kept, expected }) => {
    expect(takeWhile(items, (item) => kept.includes(item))).toEqual(expected);
  });
});

describe('isSubsequence', () => {
  it.each<{ items: string[]; pool: string[]; expected: boolean }>([
    { items: ['first', 'third'], pool: ['first', 'second', 'third'], expected: true },
    { items: ['third', 'first'], pool: ['first', 'second', 'third'], expected: false },
    { items: ['first', 'fourth'], pool: ['first', 'second', 'third'], expected: false },
    { items: [], pool: ['first'], expected: true },
    { items: ['first'], pool: [], expected: false },
  ])('$items within $pool is $expected', ({ items, pool, expected }) => {
    expect(isSubsequence(items, pool)).toBe(expected);
  });
});

describe('permutationsOf', () => {
  it.each<{ items: string[]; expected: string[][] }>([
    {
      items: ['first', 'second', 'third'],
      expected: [
        ['first', 'second', 'third'],
        ['first', 'third', 'second'],
        ['second', 'first', 'third'],
        ['second', 'third', 'first'],
        ['third', 'first', 'second'],
        ['third', 'second', 'first'],
      ],
    },
    { items: ['first'], expected: [['first']] },
    { items: [], expected: [[]] },
  ])('orders $items every way', ({ items, expected }) => {
    expect(permutationsOf(items)).toEqual(expected);
  });
});
