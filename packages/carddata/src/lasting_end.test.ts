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
    [
      'the remainder of the round',
      'Each investigator gets -1 shroud for the remainder of the round.',
      'round',
    ],
    ['the end of this round', 'You cannot draw cards until the end of this round.', 'round'],
    [
      'the remainder of the active investigator’s turn',
      'It gets +1 fight until the end of the active investigator’s turn.',
      'turn',
    ],
    ['the end of this phase', 'Enemies cannot move until the end of this phase.', 'phase'],
    [
      'a skill test, which a reminder cannot end at',
      'You get +2 [intellect] for the remainder of this test.',
      'scenario',
    ],
    [
      'the next round, which a reminder cannot end at',
      'You cannot move until the end of the next round.',
      'scenario',
    ],
    [
      'several durations, the shortest first',
      'You get -1 [agility] until the end of the round. You cannot move until the end of your turn.',
      'turn',
    ],
  ])('reads %s', (_case, text, end) => {
    expect(lastingEndOf(text)).toBe(end);
  });
});
