/** `value` as at least two digits, as ISO 8601 writes months, days, hours and minutes. */
function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * `date` as an ISO 8601 calendar date and 24-hour time in the device's time zone, such as
 * `2026-12-26 11:31`: the same in every language, unlike `toLocaleString`, and without the `T`
 * and UTC offset of `toISOString`, which would show the time in UTC.
 */
export function localIsoDateTime(date: Date): string {
  const day = `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
  return `${day} ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}
