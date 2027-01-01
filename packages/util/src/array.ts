/**
 * The items that occur more than once in `items`, each listed once, in the
 * order of their second occurrence. Compares like a `Set` (`SameValueZero`).
 * Total: an empty or duplicate-free list yields `[]`.
 */
export function duplicates<T>(items: readonly T[]): T[] {
  return [...new Set(items.filter((item, i) => items.indexOf(item) !== i))];
}

/**
 * Whether `items` holds at least one of `wanted` (compared with `includes`). Total: an empty or
 * absent `wanted` holds none.
 */
export function includesAny<T>(items: readonly T[], wanted: readonly T[] | undefined): boolean {
  return (wanted ?? []).some((item) => items.includes(item));
}

/**
 * Each item of `items` once, in the order of its first occurrence, like the
 * distinct tokens of a bag. Compares like a `Set` (`SameValueZero`).
 */
export function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

/**
 * The first item of `items` for each distinct `key`, in the order of first occurrence: one card of
 * each name among several copies. Keys compare like a `Set` (`SameValueZero`).
 */
export function uniqueBy<T, K>(items: readonly T[], key: (item: T) => K): T[] {
  const seen = new Set<K>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * A copy of `items` without the first occurrence of `item` (compared with
 * `===`). Removes one copy, unlike `filter`, so it suits multisets such as a
 * bag of tokens. Total: an absent item leaves an equal copy.
 */
export function withoutFirst<T>(items: readonly T[], item: T): T[] {
  const index = items.indexOf(item);
  return index === -1 ? [...items] : [...items.slice(0, index), ...items.slice(index + 1)];
}

/**
 * `items` without one copy of each item in `out` (`withoutFirst` for each): the multiset
 * difference, such as the chaos bag less the tokens drawn from it. Items of `out` that `items`
 * lacks are skipped.
 */
export function withoutEach<T>(items: readonly T[], out: readonly T[]): T[] {
  return out.reduce<T[]>((left, item) => withoutFirst(left, item), [...items]);
}

/**
 * The items of `items` that `pool` still holds, in their order, each copy in `pool` used once:
 * the multiset intersection kept in the order of `items`, such as tokens pulled from the chaos bag
 * that are still in it after a step took some out. The inverse view of `withoutEach`.
 */
export function keptWithin<T>(items: readonly T[], pool: readonly T[]): T[] {
  const kept: T[] = [];
  let left = [...pool];
  for (const item of items) {
    if (!left.includes(item)) continue;
    kept.push(item);
    left = withoutFirst(left, item);
  }
  return kept;
}

/**
 * Each item of `items` with the running total of `valueOf` up to and
 * including it, starting from `start`: the last item's `total` is the sum of
 * all of them. Copies the items; empty for an empty list.
 */
export function withRunningTotals<T extends object>(
  items: readonly T[],
  valueOf: (item: T) => number,
  start = 0,
): (T & { total: number })[] {
  let total = start;
  return items.map((item) => {
    total += valueOf(item);
    return { ...item, total };
  });
}

/** The whole numbers from 0 up to `count`, excluding it: `range(3)` is `[0, 1, 2]`. Empty for 0. */
export function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

/**
 * A copy of `items` with the items that match first, each group keeping its order, e.g. to list
 * the current item ahead of the rest. Total: no match leaves an equal copy.
 */
export function matchingFirst<T>(items: readonly T[], matches: (item: T) => boolean): T[] {
  return [...items.filter(matches), ...items.filter((item) => !matches(item))];
}

/**
 * `items` cut into runs of neighbours that share `keyOf`, in order, each with its key: a key that
 * comes back after another one starts a new run. Total: empty for an empty list.
 */
export function runsBy<T, K>(items: readonly T[], keyOf: (item: T) => K): { key: K; items: T[] }[] {
  const runs: { key: K; items: T[] }[] = [];
  for (const item of items) {
    const key = keyOf(item);
    const last = runs.at(-1);
    if (last && last.key === key) last.items.push(item);
    else runs.push({ key, items: [item] });
  }
  return runs;
}

/**
 * `items` grouped by `keyOf`, each group with its key, in the order each key first appears; unlike
 * `runsBy`, a key that comes back joins its group. Total: empty for an empty list.
 */
export function groupBy<T, K>(
  items: readonly T[],
  keyOf: (item: T) => K,
): { key: K; items: T[] }[] {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups].map(([key, grouped]) => ({ key, items: grouped }));
}

/**
 * Each item of `items` with the one after it, in order: `[a, b, c]` gives `[[a, b], [b, c]]`.
 * Total: no pairs for fewer than two items.
 */
export function neighbourPairs<T>(items: readonly T[]): [T, T][] {
  const pairs: [T, T][] = [];
  // Boxed, so an item that is itself undefined still counts as one before the next.
  let previous: { item: T } | undefined;
  for (const item of items) {
    if (previous) pairs.push([previous.item, item]);
    previous = { item };
  }
  return pairs;
}

/**
 * `items` in the order their key (`keyOf`) has in `preferred`, those whose key it lacks after them
 * in their own order. Total: `items` as they are for an empty `preferred`.
 */
export function inOrderOf<T, K>(
  items: readonly T[],
  preferred: readonly K[],
  keyOf: (item: T) => K,
): T[] {
  const rank = (item: T) => {
    const at = preferred.indexOf(keyOf(item));
    return at === -1 ? preferred.length : at;
  };
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/**
 * `items` without repeats by `keyOf`, the one that comes most often first, ties in the order each
 * first appears; with `atLeast`, only those that come at least that often. Total: empty for an
 * empty list.
 */
export function mostFirst<T, K>(
  items: readonly T[],
  keyOf: (item: T) => K,
  { atLeast = 1 }: { atLeast?: number } = {},
): T[] {
  return groupBy(items, keyOf)
    .filter((group) => group.items.length >= atLeast)
    .sort((a, b) => b.items.length - a.items.length)
    .flatMap(({ items: [first] }) => (first === undefined ? [] : [first]));
}

/**
 * The first index at which `first` and `second` differ by `equals`, a list that ends early
 * counting as a difference there; `undefined` when they are equal. Total: two empty lists are equal.
 */
export function firstDifference<T>(
  first: readonly T[],
  second: readonly T[],
  equals: (a: T, b: T) => boolean,
): number | undefined {
  const length = Math.max(first.length, second.length);
  for (let i = 0; i < length; i++) {
    if (i >= first.length || i >= second.length || !equals(first[i]!, second[i]!)) return i;
  }
  return undefined;
}

/**
 * `items` turned round so that the one at `index` comes first and the rest follow in their cycle,
 * as when a table's order starts at another seat; an index out of range leaves them as they are.
 */
export function rotateTo<T>(items: readonly T[], index: number): T[] {
  if (index < 0 || index >= items.length) return [...items];
  return [...items.slice(index), ...items.slice(0, index)];
}

/**
 * `count` of `items` (at most all of them), drawn one by one without putting any back, each with
 * `pick(left)` choosing the index among the `left` still undrawn, and the items left over in their
 * order. `pick` is the caller's seeded random source, so the draw stays deterministic.
 */
export function drawWithoutReplacement<T>(
  items: readonly T[],
  count: number,
  pick: (left: number) => number,
): { drawn: T[]; left: T[] } {
  const left = [...items];
  const drawn = Array.from(
    { length: Math.min(count, left.length) },
    // Never undefined: `pick` returns an index below the length it is given.
    () => left.splice(pick(left.length), 1)[0]!,
  );
  return { drawn, left };
}

/**
 * Every way to choose `count` different items of `items`, each in the items' order ("choose 2
 * different locations"): none when there are fewer than `count`, one empty choice for 0.
 */
export function combinations<T>(items: readonly T[], count: number): T[][] {
  if (count === 0) return [[]];
  return items.flatMap((item, index) =>
    combinations(items.slice(index + 1), count - 1).map((rest) => [item, ...rest]),
  );
}

/** `value` as a list: itself when it is one, else a list of just it ("a zone or several zones"). */
export function asArray<T>(value: T | readonly T[]): readonly T[] {
  return isList(value) ? value : [value];
}

/** Narrows `T | readonly T[]`, which `Array.isArray` alone doesn't for a readonly list. */
function isList<T>(value: T | readonly T[]): value is readonly T[] {
  return Array.isArray(value);
}

/**
 * Every non-empty selection of `items`, largest first, each keeping `items`' order and, within a
 * size, in the order of their first differing item ("any number of their keys": all of them, then
 * each but one, …, then each alone).
 */
export function nonEmptySubsets<T>(items: readonly T[]): T[][] {
  return range(items.length)
    .map((missing) => items.length - missing)
    .flatMap((size) => combinations(items, size));
}

/**
 * The leading items of `items` that all satisfy `keep`, up to the first that doesn't: the cards
 * still on top of a deck in a row. Total: an empty list, or one whose first item fails, yields `[]`.
 */
export function takeWhile<T>(items: readonly T[], keep: (item: T) => boolean): T[] {
  const end = items.findIndex((item) => !keep(item));
  return items.slice(0, end === -1 ? items.length : end);
}

/**
 * Whether every item of `items` occurs in `pool` in the same order, with gaps allowed: the cards
 * left under a deck's top still in the order they had, as after draws and discards but not after a
 * shuffle. An empty `items` always is.
 */
export function isSubsequence<T>(items: readonly T[], pool: readonly T[]): boolean {
  let at = 0;
  for (const item of items) {
    at = pool.indexOf(item, at);
    if (at < 0) return false;
    at += 1;
  }
  return true;
}

/**
 * Every order of `items`, each item once per order: a test tries each deal of cards to places
 * with it. An empty list has one order, the empty one. The count grows as n!, so keep it short.
 */
export function permutationsOf<T>(items: readonly T[]): T[][] {
  if (items.length === 0) return [[]];
  return items.flatMap((item, index) =>
    permutationsOf([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}
