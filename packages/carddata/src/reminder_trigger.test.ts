import { describe, expect, it } from 'vitest';
import { cardTriggerKey, reminderTriggerOf, type CardTrigger } from './reminder_trigger';

describe('reminderTriggerOf', () => {
  it.each<{ case: string; name: string; text: string; trigger: CardTrigger }>([
    {
      case: 'the end of the round',
      name: 'Creeping Mist',
      text: '<b>Forced</b> – At the end of the round: Place 1 doom on attached location.',
      trigger: { on: 'roundEnds' },
    },
    {
      case: 'the round ending',
      name: 'Faint Murmurs',
      text: '<b>Forced</b> – When the round ends: Discard Faint Murmurs.',
      trigger: { on: 'roundEnds' },
    },
    {
      case: 'the end of your turn',
      name: 'Gnawing Dread',
      text: '<b>Forced</b> – At the end of your turn: Test [willpower] (3). If you succeed, discard Gnawing Dread.',
      trigger: { on: 'turnEnds' },
    },
    {
      case: 'the end of each investigator’s turn',
      name: 'The Sleeper',
      text: "<b>Forced</b> - At the end of each investigator's turn: Ready The Sleeper.",
      trigger: { on: 'turnEnds' },
    },
    {
      case: 'a turn ended at the location',
      name: 'Sunken Nave',
      text: '<b>Forced</b> - After you end your turn at Sunken Nave: Take 1 damage.',
      trigger: { on: 'turnEnds' },
    },
    {
      case: 'the start of your turn',
      name: 'Rising Water',
      text: '<b>Forced</b> - When your turn begins, if you are at a flooded location: Take 1 damage.',
      trigger: { on: 'turnBegins' },
    },
    {
      case: 'the end of the enemy phase',
      name: 'Pale Hound',
      text: '<b>Forced</b> - At the end of the enemy phase: Discard Pale Hound.',
      trigger: { on: 'phaseEnds', phase: 'enemy' },
    },
    {
      case: 'the end of the mythos phase',
      name: 'Whispering Priest',
      text: '<b>Forced</b> - When the mythos phase ends: Place 1 doom on Whispering Priest.',
      trigger: { on: 'phaseEnds', phase: 'mythos' },
    },
    {
      case: 'the end of the investigation phase, though an enemy is named after it',
      name: 'Drowned Crypt',
      text: '<b>Forced</b> - At the end of the investigation phase, if an enemy is at this location: Place 1 doom on it.',
      trigger: { on: 'phaseEnds', phase: 'investigation' },
    },
    {
      case: 'an investigator entering the location',
      name: 'Dusty Attic',
      text: '<b>Forced</b> - After you enter this location: Test [willpower] (4). If you fail, take 1 horror.',
      trigger: { on: 'entered' },
    },
    {
      case: 'an investigator entering the location by its name',
      name: 'Hidden Stair',
      text: '<b>Forced</b> - After you enter Hidden Stair: Take 1 horror.',
      trigger: { on: 'entered' },
    },
    {
      case: 'a failed investigation of the location',
      name: 'Charred Library',
      text: '<b>Forced</b> - After you fail a skill test while investigating the Charred Library: Take 1 damage.',
      trigger: { on: 'tested', outcome: 'fail', action: 'investigate' },
    },
    {
      case: 'a failure to investigate the location',
      name: 'Cold Cellar',
      text: '<b>Forced</b> - After you fail to investigate this location: Take 1 horror.',
      trigger: { on: 'tested', outcome: 'fail', action: 'investigate' },
    },
    {
      case: 'a successful investigation of a location whose name holds a full stop',
      name: "Dr. Vane's Study",
      text: "<b>Forced</b> - After you successfully investigate Dr. Vane's Study: Take 1 horror.",
      trigger: { on: 'tested', outcome: 'pass', action: 'investigate' },
    },
    {
      case: 'a passed fight or evasion, which names no single action',
      name: 'Shifting Shape',
      text: '<b>Forced</b> - When you successfully fight or evade this enemy: Discard it.',
      trigger: { on: 'tested', outcome: 'pass' },
    },
    {
      case: 'a passed test of anything, by an investigator at the location',
      name: 'Echoing Hall',
      text: '<b>Forced</b> - After an investigator at this location succeeds at a skill test: Take 1 horror.',
      trigger: { on: 'succeeded' },
    },
    {
      case: 'clues discovered at the location',
      name: 'Sealed Vault',
      text: '<b>Forced</b> - After you discover 1 or more clues at this location: Take 1 damage.',
      trigger: { on: 'cluesDiscovered' },
    },
    {
      case: 'the enemy attacking',
      name: 'Gaunt Stalker',
      text: '<b>Forced</b> - After Gaunt Stalker attacks: Heal 1 damage from it.',
      trigger: { on: 'attacked' },
    },
    {
      case: 'the enemy engaging',
      name: 'Grinning Mask',
      text: '<b>Forced</b> - After Grinning Mask engages you: Take 1 horror.',
      trigger: { on: 'engaged' },
    },
    {
      case: 'the enemy defeated',
      name: 'Lost Wanderer',
      text: '<b>Forced</b> - After Lost Wanderer is defeated: Set him aside, out of play.',
      trigger: { on: 'defeated' },
    },
    {
      case: 'the enemy evaded',
      name: 'Burrowing Thing',
      text: '<b>Forced</b> - After this enemy is evaded: It moves to a connecting location.',
      trigger: { on: 'evaded' },
    },
    {
      case: 'doom placed on the agenda',
      name: 'The Hive Wakes',
      text: '<b>Forced</b> - When doom is placed on this agenda: Take 1 horror.',
      trigger: { on: 'tokensPlaced', token: 'doom' },
    },
    {
      case: 'the agenda advancing',
      name: 'Night Falls',
      text: '<b>Forced</b> - When this agenda advances: Each investigator takes 1 horror.',
      trigger: { on: 'advanced' },
    },
    {
      case: 'a successful exploration',
      name: 'Base Camp',
      text: '<b>Forced</b> - After you successfully explore: Take 1 horror.',
      trigger: { on: 'explored' },
    },
    {
      case: 'a timing in the second line of a whole card',
      name: 'Gnawing Dread',
      text: 'Revelation – Put Gnawing Dread into play in your threat area.\n<b>Forced</b> – At the end of your turn: Take 1 horror.',
      trigger: { on: 'turnEnds' },
    },
  ])('waits for $case', ({ name, text, trigger }) => {
    expect(reminderTriggerOf(text, name)).toEqual(trigger);
  });

  it.each<{ case: string; name: string; text: string }>([
    {
      case: 'a lasting effect, which ends instead',
      name: 'Thick Fog',
      text: 'Attached location gets +2 shroud.',
    },
    {
      case: 'the start of the enemy phase, which no reminder waits for',
      name: 'Pale Hound',
      text: '<b>Forced</b> - When the enemy phase begins, if this enemy is ready: Move it.',
    },
    {
      case: 'a card played, which the app does not see yet',
      name: 'Nagging Doubt',
      text: '<b>Forced</b> - After you play an event: Take 1 horror.',
    },
    {
      case: 'a location revealed',
      name: 'Shrine of Teeth',
      text: '<b>Forced</b> - After Shrine of Teeth is revealed: Place 1 doom on it.',
    },
    {
      case: 'any failed test, which opens no window of the treachery',
      name: 'Bad Dreams',
      text: '<b>Forced</b> - After you fail a skill test: Take 1 horror.',
    },
    {
      case: 'a failed test merely at the location, which opens no window of the location',
      name: 'Overgrown Square',
      text: '<b>Forced</b> - After you fail a skill test while at Overgrown Square: Take 1 damage.',
    },
    {
      case: 'another enemy engaging, which only that enemy hears',
      name: 'Sticky Web',
      text: '<b>Forced</b> - After an enemy engages you: Take 1 horror.',
    },
    {
      case: 'an investigator defeated, which is no enemy’s defeat',
      name: 'Last Rites',
      text: '<b>Forced</b> - After an investigator is defeated: Place 1 doom on this agenda.',
    },
    {
      case: 'an investigator attacking, which is not the enemy’s attack',
      name: 'Hulking Brute',
      text: '<b>Forced</b> - When an investigator attacks this enemy: It gets +1 fight.',
    },
    {
      case: 'an engage action among others',
      name: 'Restless Air',
      text: '<b>Forced</b> - After you take a play, engage, or resource action: Take 1 damage.',
    },
    {
      case: 'a timing before the event, as the engine’s windows open after it',
      name: 'Stubborn Beast',
      text: '<b>Forced</b> - When Stubborn Beast would be defeated: Heal all damage from it.',
    },
    {
      case: 'a location put into play by exploring, which happens once',
      name: 'Carved Hall',
      text: '<b>Forced</b> - After you put Carved Hall into play by successfully exploring: Take 1 horror.',
    },
    {
      case: 'a failed exploration, as the app hears only a successful one',
      name: 'Thorny Path',
      text: '<b>Forced</b> - After you explore while at Thorny Path, if the exploration was not successful: Take 1 damage.',
    },
    {
      case: 'the attached enemy’s location, whose windows the attachment doesn’t hear',
      name: 'Beastly Mark',
      text: "<b>Forced</b> - When you enter attached enemy's location: Take 1 horror.",
    },
    {
      case: 'its location, another card',
      name: 'Lurking Shade',
      text: '<b>Forced</b> - After you enter its location: Take 1 horror.',
    },
    {
      case: 'a longer name that only starts with the card’s',
      name: 'Vault',
      text: '<b>Forced</b> - After you enter the Vault of Secrets: Take 1 horror.',
    },
  ])('waits for nothing in $case', ({ name, text }) => {
    expect(reminderTriggerOf(text, name)).toBeUndefined();
  });

  it('waits for nothing in the location of this enemy, another card, also without a name', () => {
    expect(
      reminderTriggerOf("<b>Forced</b> - After you enter this enemy's location: Take 1 horror."),
    ).toBeUndefined();
  });
});

describe('cardTriggerKey', () => {
  it.each<{ trigger: CardTrigger; key: string }>([
    { trigger: { on: 'roundEnds' }, key: 'roundEnds' },
    { trigger: { on: 'phaseEnds', phase: 'enemy' }, key: 'phaseEnds.enemy' },
    {
      trigger: { on: 'tested', action: 'investigate', outcome: 'fail' },
      key: 'tested.investigate.fail',
    },
    { trigger: { on: 'tokensPlaced', token: 'doom' }, key: 'tokensPlaced.doom' },
  ])('names $trigger.on as $key', ({ trigger, key }) => {
    expect(cardTriggerKey(trigger)).toBe(key);
  });
});
