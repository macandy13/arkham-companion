/**
 * How long a lasting effect of card text lasts, as a reminder of it ends (`lastingEndOf`): the end
 * of the turn, the phase or the round, or not before the players remove it. The same values as the
 * engine's `ReminderEnd`, which carddata cannot import (it never depends on the engine).
 */
export type LastingEnd = 'turn' | 'phase' | 'round' | 'scenario';

/**
 * When a reminder of card text should end, read off the text (MH.8): "until the end of your turn",
 * "… of the phase" or "… of the round" end it then; any other text lasts while the card that
 * prints it stays in play ("Attached location gets +2 shroud"), so until the players remove it.
 * "At the end of the round: …" names when a forced ability fires, not how long anything lasts, so
 * only "until" counts. English card text only; text in another language lasts until removed, which
 * the players change in the reminder's dialog.
 */
export function lastingEndOf(text: string): LastingEnd {
  const words = text.toLowerCase();
  if (/until the end of (your|the|that|this) turn/.test(words)) return 'turn';
  if (/until the end of the (mythos |investigation |enemy |upkeep )?phase/.test(words))
    return 'phase';
  if (/until the end of the round/.test(words)) return 'round';
  return 'scenario';
}
