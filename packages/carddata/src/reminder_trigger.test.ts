import { describe, expect, it } from 'vitest';
import { reminderTriggerOf, type CardTrigger } from './reminder_trigger';

describe('reminderTriggerOf', () => {
  it.each<{ case: string; name: string; text: string; trigger: CardTrigger }>([
    {
      case: 'the end of the round',
      name: 'Whispering Fog',
      text: '<b>Forced</b> – At the end of the round: Place 1 doom on attached location, then discard Whispering Fog.',
      trigger: { on: 'roundEnds' },
    },
    {
      case: 'the round ending',
      name: 'Whispers in the Dark',
      text: '<b>Forced</b> – When the round ends: Discard Whispers in the Dark.',
      trigger: { on: 'roundEnds' },
    },
    {
      case: 'the end of your turn',
      name: 'Frozen in Fear',
      text: '<b>Forced</b> – At the end of your turn: Test [willpower] (3). If you succeed, discard Frozen in Fear.',
      trigger: { on: 'turnEnds' },
    },
    {
      case: 'the end of each investigator’s turn',
      name: 'Umôrdhoth',
      text: "<b>Forced</b> - At the end of each investigator's turn: Ready Umôrdhoth.",
      trigger: { on: 'turnEnds' },
    },
    {
      case: 'a turn ended at the location',
      name: 'Nameless Ruins',
      text: '<b>Forced</b> - After you end your turn at Nameless Ruins: Deal 1 direct damage to an [[Ally]] asset you control.',
      trigger: { on: 'turnEnds' },
    },
    {
      case: 'the start of your turn',
      name: 'Rising Tide',
      text: '<b>Forced</b> - When your turn begins, if you are at a fully flooded location: You struggle for air.',
      trigger: { on: 'turnBegins' },
    },
    {
      case: 'the end of the enemy phase',
      name: 'Tindalos Alpha',
      text: '<b>Forced</b> - At the end of the enemy phase: Discard Tindalos Alpha.',
      trigger: { on: 'phaseEnds', phase: 'enemy' },
    },
    {
      case: 'the end of the mythos phase',
      name: 'Elisabetta Magro',
      text: '<b>Forced</b> - When the mythos phase ends: Place 1 doom on Elisabetta Magro.',
      trigger: { on: 'phaseEnds', phase: 'mythos' },
    },
    {
      case: 'the end of the investigation phase',
      name: 'Lair of Hydra',
      text: '<b>Forced</b> - At the end of the investigation phase: Place 1 doom on this location.',
      trigger: { on: 'phaseEnds', phase: 'investigation' },
    },
    {
      case: 'an investigator entering the location',
      name: 'Bedroom',
      text: '<b>Forced</b> - After you enter this location: Test [willpower] (4). If you fail, take 1 horror.',
      trigger: { on: 'entered' },
    },
    {
      case: 'an investigator entering the location by its name',
      name: 'Secret Passage',
      text: '<b>Forced</b> - After you enter Secret Passage: You must either take 1 horror and 1 damage.',
      trigger: { on: 'entered' },
    },
    {
      case: 'a failed investigation of the location',
      name: 'Burned Ruins',
      text: '<b>Forced</b> - After you fail a skill test while investigating the Burned Ruins: Flip 1 clue token.',
      trigger: { on: 'tested', outcome: 'fail', action: 'investigate' },
    },
    {
      case: 'a failure to investigate the location',
      name: 'Bathroom',
      text: '<b>Forced</b> - After you fail to investigate this location: Take 1 horror.',
      trigger: { on: 'tested', outcome: 'fail', action: 'investigate' },
    },
    {
      case: 'a successful investigation of a location whose name holds a full stop',
      name: "Dr. Kensler's Office",
      text: "<b>Forced</b> - After you successfully investigate Dr. Kensler's Office: You must either take 1 horror.",
      trigger: { on: 'tested', outcome: 'pass', action: 'investigate' },
    },
    {
      case: 'a passed fight or evasion, which names no single action',
      name: 'The Nameless Madness',
      text: '<b>Forced</b> - When you successfully fight or evade this enemy: Discard it.',
      trigger: { on: 'tested', outcome: 'pass' },
    },
    {
      case: 'a passed test of anything, by an investigator at the location',
      name: 'Gallery',
      text: '<b>Forced</b> - After an investigator at this location succeeds at a skill test: Take 1 horror.',
      trigger: { on: 'succeeded' },
    },
    {
      case: 'clues discovered at the location',
      name: 'Vault',
      text: '<b>Forced</b> - After you discover 1 or more clues at this location: Take 1 damage.',
      trigger: { on: 'cluesDiscovered' },
    },
    {
      case: 'the enemy attacking',
      name: 'Lupine Hybrid',
      text: '<b>Forced</b> - After Lupine Hybrid attacks: Heal 1 damage from it.',
      trigger: { on: 'attacked' },
    },
    {
      case: 'the enemy engaging',
      name: 'Puppet of Hastur',
      text: '<b>Forced</b> - After Puppet of Hastur engages you: You must either take 1 horror.',
      trigger: { on: 'engaged' },
    },
    {
      case: 'the enemy defeated',
      name: 'Bertie Musgrave',
      text: '<b>Forced</b> - After Bertie Musgrave is defeated: Set him aside, out of play.',
      trigger: { on: 'defeated' },
    },
    {
      case: 'the enemy evaded',
      name: 'Grave-Eater',
      text: '<b>Forced</b> - After this enemy is evaded: It moves to a connecting location.',
      trigger: { on: 'evaded' },
    },
    {
      case: 'doom placed on the agenda',
      name: 'The Brood Stirs',
      text: '<b>Forced</b> - When doom is placed on this agenda: Reveal the Brood Queen.',
      trigger: { on: 'tokensPlaced', token: 'doom' },
    },
    {
      case: 'the agenda advancing',
      name: 'Time Runs Short',
      text: '<b>Forced</b> - When this agenda advances: Do not remove doom from locations in play.',
      trigger: { on: 'advanced' },
    },
    {
      case: 'a successful exploration',
      name: 'Expedition Camp',
      text: '<b>Forced</b> - After you successfully explore: Take 1 horror.',
      trigger: { on: 'explored' },
    },
    {
      case: 'a timing in the second line of a whole card',
      name: 'Frozen in Fear',
      text: 'Revelation – Put Frozen in Fear into play in your threat area.\n<b>Forced</b> – At the end of your turn: Test [willpower] (3).',
      trigger: { on: 'turnEnds' },
    },
  ])('waits for $case', ({ name, text, trigger }) => {
    expect(reminderTriggerOf(text, name)).toEqual(trigger);
  });

  it.each<{ case: string; name: string; text: string }>([
    {
      case: 'a lasting effect, which ends instead',
      name: 'Obscuring Fog',
      text: 'Attached location gets +2 shroud.',
    },
    {
      case: 'the start of the enemy phase, which no reminder waits for',
      name: 'Hunting Horror',
      text: '<b>Forced</b> - When the enemy phase begins, if this enemy is ready: Move it.',
    },
    {
      case: 'a card played, which the app does not see yet',
      name: 'Atychiphobia',
      text: '<b>Forced</b> - After you play an event: Take 1 horror.',
    },
    {
      case: 'a location revealed',
      name: 'Idol Chamber',
      text: '<b>Forced</b> - After Idol Chamber is revealed: Place the set-aside blue key on it.',
    },
    {
      case: 'any failed test, which opens no window of the treachery',
      name: 'Night Terrors',
      text: '<b>Forced</b> - After you fail a skill test: Take 1 horror.',
    },
    {
      case: 'a failed test merely at the location, which opens no window of the location',
      name: 'Chapultepec Park',
      text: '<b>Forced</b> - After you fail a skill test while at Chapultepec Park: Take 1 damage.',
    },
    {
      case: 'another enemy engaging, which only that enemy hears',
      name: 'Tangled Web',
      text: '<b>Forced</b> - After an enemy engages you: Take 1 horror.',
    },
    {
      case: 'an investigator defeated, which is no enemy’s defeat',
      name: 'Grim Reckoning',
      text: '<b>Forced</b> - After an investigator is defeated: Place 1 doom on this agenda.',
    },
    {
      case: 'an investigator attacking, which is not the enemy’s attack',
      name: 'Hulking Ghoul',
      text: '<b>Forced</b> - When an investigator attacks this enemy: It gets +1 fight.',
    },
    {
      case: 'an engage action among others',
      name: 'Dimensional Rift',
      text: '<b>Forced</b> - After you take a play, engage, or resource action: Take 1 damage.',
    },
    {
      case: 'a timing before the event, as the engine’s windows open after it',
      name: 'Ursine Hybrid',
      text: '<b>Forced</b> - When Ursine Hybrid would be defeated: Heal all damage from it.',
    },
    {
      case: 'a location put into play by exploring, which happens once',
      name: 'Hall of Idolatry',
      text: '<b>Forced</b> - After you put Hall of Idolatry into play by successfully exploring: Take 1 horror.',
    },
    {
      case: 'a failed exploration, as the app hears only a successful one',
      name: 'Path of Thorns',
      text: '<b>Forced</b> - After you explore while at Path of Thorns, if the exploration was not successful: Take 1 damage.',
    },
  ])('waits for nothing in $case', ({ name, text }) => {
    expect(reminderTriggerOf(text, name)).toBeUndefined();
  });
});
