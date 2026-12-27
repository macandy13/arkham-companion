/**
 * A shallow copy of `object` without the property `key`. Unlike setting it to
 * `undefined`, the key is really gone, so a serialised or compared copy has no
 * trace of it. Total: a missing key leaves an equal copy.
 */
export function withoutKey<T extends object, K extends keyof T>(object: T, key: K): Omit<T, K> {
  const copy = { ...object };
  delete copy[key];
  return copy;
}

/**
 * `{ [key]: copy of list }` when the list has entries, else the empty object.
 * Meant for spreading into an object literal so that empty lists stay out of
 * a view instead of showing up as `key: []`. The list is copied, never shared.
 */
export function listIfAny<K extends string, T>(key: K, list: readonly T[]): { [P in K]?: T[] } {
  return list.length > 0 ? ({ [key]: [...list] } as { [P in K]: T[] }) : {};
}

/**
 * `record` without the keys whose list is empty, so a view lists only what applies (an
 * investigator's forbidden verbs by noun) instead of showing `key: []`.
 */
export function withoutEmptyLists<T extends { [key: string]: readonly unknown[] }>(
  record: T,
): Partial<T> {
  // Object.fromEntries loses the key types; the filter keeps only keys and values from `record`.
  return Object.fromEntries(
    Object.entries(record).filter(([, list]) => list.length > 0),
  ) as Partial<T>;
}

/**
 * `{ [key]: record }` when the record has own keys, else the empty object: `listIfAny` for a
 * record, so an empty one stays out of a view instead of showing up as `key: {}`.
 */
export function recordIfAny<K extends string, T extends object>(
  key: K,
  record: T,
): { [P in K]?: T } {
  return Object.keys(record).length > 0 ? ({ [key]: record } as { [P in K]: T }) : {};
}

/**
 * Whether `a` and `b` have the same own keys with the same values (`Object.is`),
 * one level deep. For small flat records compared as values, such as a timing
 * window and its parameters.
 */
export function shallowEqual<T extends object>(a: T, b: T): boolean {
  const left = Object.entries(a);
  const right = new Map(Object.entries(b));
  return (
    left.length === right.size &&
    left.every(([key, value]) => right.has(key) && Object.is(value, right.get(key)))
  );
}

/** The first key of `record` whose value is `value`, in key order; `undefined` when none has it. */
export function keyOf<T>(record: Readonly<Record<string, T>>, value: T): string | undefined {
  return Object.entries(record).find(([, each]) => each === value)?.[0];
}

/** A shallow copy of `record` without the entries whose value is `value`; the original stays. */
export function withoutValue<K extends string, T>(
  record: Readonly<Partial<Record<K, T>>>,
  value: T,
): Partial<Record<K, T>> {
  return Object.fromEntries(Object.entries(record).filter(([, each]) => each !== value)) as Partial<
    Record<K, T>
  >;
}

/**
 * Adds `times` to the count `counts` keeps for `key`, starting from 0 for a key it has none for.
 * Mutates `counts`: it is meant for a tally built inside one function.
 */
export function addCount<K extends string>(
  counts: Partial<Record<K, number>>,
  key: K,
  times = 1,
): void {
  counts[key] = (counts[key] ?? 0) + times;
}

/** A copy of `record` with each value replaced by `change(value)`, keys and their order kept. */
export function mapValues<K extends string, T, U>(
  record: Readonly<Record<K, T>>,
  change: (value: T) => U,
): Record<K, U> {
  // `Object.entries` widens the keys to string; they are `record`'s own keys, so still K.
  return Object.fromEntries(
    Object.entries<T>(record).map(([key, value]) => [key, change(value)]),
  ) as Record<K, U>;
}

/**
 * Whether `a` and `b` are the same plain data: equal primitives (`Object.is`), or arrays and
 * plain objects with the same own keys whose values are deeply equal, in any key order. For
 * values built from JSON-like data, such as two lists of game events; it knows no `Map`, `Set`
 * or class instance beyond their own enumerable keys.
 */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = Object.entries(a);
  const right = new Map(Object.entries(b));
  return (
    left.length === right.size &&
    left.every(([key, value]) => right.has(key) && deepEqual(value, right.get(key)))
  );
}
