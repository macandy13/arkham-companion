import type { TFunction } from 'i18next';
import type { Reminder } from '@arkham/engine';

/**
 * A reminder's words as the players read them: the line of card text or the typed words it holds,
 * or the translation of its i18n key when a card effect added it (`Reminder.textIsKey`). Still in
 * card markup; `cardText` and `plainCardText` take it from there.
 */
export function reminderWords(
  t: TFunction,
  { text, textIsKey }: { text: string } & Pick<Reminder, 'textIsKey'>,
): string {
  return textIsKey === true ? t(text) : text;
}
