/**
 * How long a lasting effect of card text lasts, as a reminder of it ends (`lastingEndOf`): the end
 * of the turn, the phase or the round, or not before the players remove it. The same values as the
 * engine's `ReminderEnd`, which carddata cannot import (it never depends on the engine).
 */
export type LastingEnd = 'turn' | 'phase' | 'round' | 'scenario';

/** "Until the end of" or "for the remainder / rest of", the wordings cards give a duration in. */
const LASTING = String.raw`(?:until the end|for the (?:remainder|rest)) of`;

/** Whose turn, phase or round a duration names: "the", "this", "your", "that investigator's" … */
const WHOSE = String.raw`(?:the|this|that|your|their|the active investigator's|that investigator's)`;

/**
 * When a reminder of card text should end, read off the text (MH.8): a duration that ends with the
 * turn, the phase or the round ("until the end of your turn", "for the remainder of the round")
 * ends it then; any other text lasts while the card that prints it stays in play ("Attached
 * location gets +2 shroud"), so until the players remove it. "At the end of the round: …" names
 * when a forced ability fires, not how long anything lasts, so it doesn't count. Durations a
 * reminder can't end at (the next turn, a skill test, the current act, the rest of the campaign)
 * fall back to until removed on purpose. With several durations the shortest wins. English card
 * text only; text in another language lasts until removed. Either way it is only where the
 * reminder's dialog starts: the players change it there.
 */
export function lastingEndOf(text: string): LastingEnd {
  const words = text.toLowerCase().replaceAll('’', "'");
  const ends = (what: string) => new RegExp(`${LASTING} ${WHOSE} ${what}`).test(words);
  if (ends('turn')) return 'turn';
  if (ends('(?:(?:mythos|investigation|enemy|upkeep) )?phase')) return 'phase';
  if (ends('round')) return 'round';
  return 'scenario';
}
