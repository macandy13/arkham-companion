import { describe, expect, it } from 'vitest';
import { lastingEndOf, type LastingEnd } from './lasting_end';

describe('lastingEndOf', () => {
  it.each<[string, string, LastingEnd]>([
    [
      'a penalty until the end of the round',
      'You get -1 [willpower] until the end of the round.',
      'round',
    ],
    [
      'a restriction until the end of your turn',
      'You cannot move until the end of your turn.',
      'turn',
    ],
    [
      'a change until the end of the phase',
      'Each enemy gets +1 fight until the end of the phase.',
      'phase',
    ],
    [
      'a change until the end of a named phase',
      'You cannot draw cards until the end of the investigation phase.',
      'phase',
    ],
    [
      'a constant change while the card is attached',
      'Attached location gets +2 shroud.',
      'scenario',
    ],
    [
      'a forced ability at the end of the round, which lasts no time',
      '<b>Forced</b> – At the end of the round: Place 1 doom on attached location, then discard Whispering Fog.',
      'scenario',
    ],
    [
      'a whole card whose last sentence has an end',
      'Revelation – Attach to your location. Attached location gets +2 shroud until the end of the round.',
      'round',
    ],
  ])('reads %s', (_case, text, end) => {
    expect(lastingEndOf(text)).toBe(end);
  });
});
