import { describe, expect, it } from 'vitest';
import { reminderTriggerOf, type CardTrigger } from './reminder_trigger';

describe('reminderTriggerOf', () => {
  it.each<[string, string, CardTrigger]>([
    [
      'the end of the round',
      '<b>Forced</b> – At the end of the round: Place 1 doom on attached location, then discard Whispering Fog.',
      { on: 'roundEnds' },
    ],
    [
      'the round ending',
      '<b>Forced</b> – When the round ends: Discard Whispers in the Dark.',
      { on: 'roundEnds' },
    ],
    [
      'the end of your turn',
      '<b>Forced</b> – At the end of your turn: Test [willpower] (3). If you succeed, discard Frozen in Fear.',
      { on: 'turnEnds' },
    ],
    [
      'the end of each investigator’s turn',
      "<b>Forced</b> - At the end of each investigator's turn: Ready Umôrdhoth.",
      { on: 'turnEnds' },
    ],
    [
      'a turn ended at a location',
      '<b>Forced</b> - After you end your turn at Nameless Ruins: Deal 1 direct damage to an [[Ally]] asset you control.',
      { on: 'turnEnds' },
    ],
    [
      'the start of your turn',
      '<b>Forced</b> - When your turn begins, if you are at a fully flooded location: You struggle for air.',
      { on: 'turnBegins' },
    ],
    [
      'the end of the enemy phase',
      '<b>Forced</b> - At the end of the enemy phase: Discard Tindalos Alpha.',
      { on: 'phaseEnds', phase: 'enemy' },
    ],
    [
      'the end of the mythos phase',
      '<b>Forced</b> - When the mythos phase ends: Place 1 doom on Elisabetta Magro.',
      { on: 'phaseEnds', phase: 'mythos' },
    ],
    [
      'an investigator entering the location',
      '<b>Forced</b> - After you enter this location: Test [willpower] (4). If you fail, take 1 horror.',
      { on: 'entered' },
    ],
    [
      'an investigator entering a location by its name',
      '<b>Forced</b> - After you enter Secret Passage: You must either take 1 horror and 1 damage.',
      { on: 'entered' },
    ],
    [
      'a failed investigation',
      '<b>Forced</b> - After you fail a skill test while investigating the Burned Ruins: Flip 1 clue token.',
      { on: 'tested', outcome: 'fail', action: 'investigate' },
    ],
    [
      'a successful investigation of a location whose name holds a full stop',
      "<b>Forced</b> - After you successfully investigate Dr. Kensler's Office: You must either take 1 horror.",
      { on: 'tested', outcome: 'pass', action: 'investigate' },
    ],
    [
      'a passed test of any action, from an investigator at the location',
      '<b>Forced</b> - After an investigator at this location succeeds at a skill test on a treachery: Take 1 horror.',
      { on: 'succeeded' },
    ],
    [
      'a passed fight or evasion, which names no single action',
      '<b>Forced</b> - After you successfully evade or attack The Nameless Madness: Discard it.',
      { on: 'tested', outcome: 'pass' },
    ],
    [
      'an enemy attacking',
      '<b>Forced</b> - After Lupine Hybrid attacks: Heal 1 damage from it.',
      { on: 'attacked' },
    ],
    [
      'an enemy engaging',
      '<b>Forced</b> - After Puppet of Hastur engages you: You must either take 1 horror.',
      { on: 'engaged' },
    ],
    [
      'an enemy defeated',
      '<b>Forced</b> - After Bertie Musgrave is defeated: Set him aside, out of play.',
      { on: 'defeated' },
    ],
    [
      'doom placed on the agenda',
      '<b>Forced</b> - When doom is placed on this agenda, if the Brood Queen enemy is set aside: Reveal it.',
      { on: 'tokensPlaced', token: 'doom' },
    ],
    [
      'the agenda advancing',
      '<b>Forced</b> - When this agenda advances: Do not remove doom from locations in play.',
      { on: 'advanced' },
    ],
    [
      'a location put into play by exploring',
      '<b>Forced</b> - After you put Hall of Idolatry into play by successfully exploring: Take 1 horror.',
      { on: 'explored' },
    ],
    [
      'a failure to investigate',
      '<b>Forced</b> - After you fail to investigate this location: Take 1 horror.',
      { on: 'tested', outcome: 'fail', action: 'investigate' },
    ],
    [
      'the end of the investigation phase',
      '<b>Forced</b> - At the end of the investigation phase: Place 1 doom on this location.',
      { on: 'phaseEnds', phase: 'investigation' },
    ],
    [
      'clues discovered',
      '<b>Forced</b> - After you discover 1 or more clues at this location: Take 1 damage.',
      { on: 'cluesDiscovered' },
    ],
    [
      'an enemy evaded',
      '<b>Forced</b> - After this enemy is evaded: It moves to a connecting location.',
      { on: 'evaded' },
    ],
    [
      'a timing in the second line of a whole card',
      'Revelation – Put Frozen in Fear into play in your threat area.\n<b>Forced</b> – At the end of your turn: Test [willpower] (3).',
      { on: 'turnEnds' },
    ],
  ])('waits for %s', (_case, text, trigger) => {
    expect(reminderTriggerOf(text)).toEqual(trigger);
  });

  it.each<[string, string]>([
    ['a lasting effect, which ends instead', 'Attached location gets +2 shroud.'],
    [
      'the start of the enemy phase, which no reminder waits for',
      '<b>Forced</b> - When the enemy phase begins, if this enemy is ready: Move it.',
    ],
    [
      'a card played, which the app does not see yet',
      '<b>Forced</b> - After you play an event: Take 1 horror.',
    ],
    [
      'a location revealed',
      '<b>Forced</b> - After Idol Chamber is revealed: Place the set-aside blue key on it.',
    ],
  ])('waits for nothing in %s', (_case, text) => {
    expect(reminderTriggerOf(text)).toBeUndefined();
  });
});
