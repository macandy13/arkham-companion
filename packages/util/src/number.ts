/** Whether `value` is a whole number of at least 1 (false for `NaN`, infinities and fractions). */
export function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

/** Whether `value` is a whole number of at least 0 (false for `NaN`, infinities and fractions). */
export function isNonNegativeInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

/** Whether `value` is a whole number other than 0, e.g. a valid correction delta. */
export function isNonZeroInteger(value: number): boolean {
  return Number.isInteger(value) && value !== 0;
}

/**
 * The index `step` places on from `index` in a list of `length` items, wrapping round at either
 * end, as arrow keys move through a row of tabs. `length` must be at least 1.
 */
export function cycledIndex(index: number, step: number, length: number): number {
  return (((index + step) % length) + length) % length;
}

/** The sum of `values`, 0 for none. */
export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

const ROMAN_DIGITS: readonly (readonly [number, string])[] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/**
 * `value` as a Roman numeral ("Flashback XIV"), for a whole number of at least 1; anything else
 * comes back as its plain digits, as there is no numeral for it.
 */
export function romanNumeral(value: number): string {
  if (!isPositiveInteger(value)) return String(value);
  let rest = value;
  let numeral = '';
  for (const [amount, digits] of ROMAN_DIGITS) {
    while (rest >= amount) {
      numeral += digits;
      rest -= amount;
    }
  }
  return numeral;
}
