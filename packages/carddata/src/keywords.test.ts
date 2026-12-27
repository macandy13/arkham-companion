import { describe, expect, it } from 'vitest';
import { normaliseCard } from './schema';
import {
  attachesToLocation,
  entersNextToAgenda,
  entersThreatArea,
  entersVictoryDisplay,
  offersThreatArea,
  parseKeywords,
  revelationDoom,
  revelationTests,
  revelationWounds,
  setsItselfAside,
} from './keywords';

// Hand-written fake texts in ArkhamDB's markup – never real card text.
describe('parseKeywords', () => {
  it('reads plain keyword sentences from one line', () => {
    expect(parseKeywords('Hunter. Retaliate.\nFake body.', [])).toEqual([
      { name: 'hunter' },
      { name: 'retaliate' },
    ]);
  });

  it('reads Predator among the keywords of its line', () => {
    expect(parseKeywords('Hunter. Predator. Prey (fake detail).\nFake body.', [])).toEqual([
      { name: 'hunter' },
      { name: 'predator' },
      { name: 'prey', detail: 'fake detail' },
    ]);
  });

  it('reads keywords wrapped in bold markup', () => {
    expect(parseKeywords('<b>Surge.</b>\n<b>Peril.</b>', [])).toEqual([
      { name: 'surge' },
      { name: 'peril' },
    ]);
  });

  it('does not read victory from the text', () => {
    expect(parseKeywords('Victory 2.', [])).toEqual([]);
  });

  it('keeps the other keywords on a line that also prints victory', () => {
    expect(parseKeywords('Hunter. Victory 1.', [])).toEqual([{ name: 'hunter' }]);
  });

  it('reads spawn and prey with their text, with and without bold', () => {
    expect(parseKeywords('<b>Spawn</b> - Fake Room.\nPrey - Highest [agility].', [])).toEqual([
      { name: 'spawn', detail: 'Fake Room' },
      { name: 'prey', detail: 'Highest [agility]' },
    ]);
  });

  it('keeps an "Otherwise" fallback as part of the spawn text', () => {
    expect(parseKeywords('Spawn - Fake Room. Otherwise, Fake Hall. Hunter.', [])).toEqual([
      { name: 'spawn', detail: 'Fake Room. Otherwise, Fake Hall' },
      { name: 'hunter' },
    ]);
  });

  it('reads no keywords from a line that starts with an "Otherwise" sentence', () => {
    expect(parseKeywords('Otherwise, Fake Hall. Hunter.', [])).toEqual([]);
  });

  it('reads patrol written with a location in parentheses', () => {
    expect(parseKeywords('Patrol (Fake Hall).', [])).toEqual([
      { name: 'patrol', detail: 'Fake Hall' },
    ]);
  });

  it('strips trait markup before reading the text', () => {
    expect(parseKeywords('Spawn - [[Fake]] location.', [])).toEqual([
      { name: 'spawn', detail: 'Fake location' },
    ]);
  });

  it('reads massive, aloof, alert, elusive and doomed case-insensitively', () => {
    expect(parseKeywords('MASSIVE. aloof. Alert. Elusive. DOOMED.', [])).toEqual([
      { name: 'massive' },
      { name: 'aloof' },
      { name: 'alert' },
      { name: 'elusive' },
      { name: 'doomed' },
    ]);
  });

  it('takes elite from the traits', () => {
    expect(parseKeywords('Hunter.', ['Monster', 'Elite'])).toEqual([
      { name: 'hunter' },
      { name: 'elite' },
    ]);
  });

  it('ignores a keyword word inside a sentence of the body', () => {
    expect(parseKeywords('Fake rule: gain Surge. when it rains.', [])).toEqual([]);
  });

  it('ignores a line that mixes keywords and other text', () => {
    expect(parseKeywords('Hunter. Fake sentence.', [])).toEqual([]);
  });

  it('ignores keywords inside italic reminder text', () => {
    expect(parseKeywords('Hunter. <i>(Surge.)</i>\n<i>Peril.</i>', [])).toEqual([
      { name: 'hunter' },
    ]);
  });

  it('returns nothing for a missing text', () => {
    expect(parseKeywords(undefined, [])).toEqual([]);
  });
});

describe('parseKeywords with malformed markup', () => {
  it('leaves no tag fragments from nested or malformed tags', () => {
    expect(parseKeywords('<b<b>>Surge.</b>', [])).toEqual([{ name: 'surge' }]);
    expect(parseKeywords('<<b>b>Surge.</b>', [])).toEqual([]);
    expect(parseKeywords('<<i>i>Fake reminder.</i></i>Hunter.', [])).toEqual([{ name: 'hunter' }]);
  });

  it('removes stray angle brackets', () => {
    expect(parseKeywords('Surge.>', [])).toEqual([{ name: 'surge' }]);
  });

  it.each([
    ['nested unclosed reminder text', '<i>a<i>b</i>\nHunter.', [{ name: 'hunter' }]],
    ['unterminated reminder text', '<i>Surge.', [{ name: 'surge' }]],
    ['upper-case reminder tags', '<I>Surge.</I>Hunter.', [{ name: 'hunter' }]],
    ['unterminated tag', 'Surge.\n<b', [{ name: 'surge' }]],
    ['reminder text closed after other tags', '<i>x<b>y</b></i>Peril.', [{ name: 'peril' }]],
  ])('handles %s', (_name, text, expected) => {
    expect(parseKeywords(text, [])).toEqual(expected);
  });

  it('finishes quickly on many < followed by a reminder tag', () => {
    const started = performance.now();
    parseKeywords(`${'<'.repeat(50_000)}<i>Surge.`, []);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it.each([
    ['trait markup', '[[Surge]].', [{ name: 'surge' }]],
    ['an unmatched [[', '[[Hunter.', []],
    ['an empty [[]]', '[[]]Hunter.', []],
    ['a ] inside [[ ]]', '[[a]b]]Hunter.', []],
  ])('handles %s', (_name, text, expected) => {
    expect(parseKeywords(text, [])).toEqual(expected);
  });

  it.each([
    ['prey- and many spaces', `prey-${' '.repeat(50_000)}x`, [{ name: 'prey', detail: 'x' }]],
    ['spawn, many spaces and (', `spawn${' '.repeat(50_000)}(`, []],
    ['many put words', 'put '.repeat(50_000), []],
  ])('finishes quickly on %s', (_name, text, expected) => {
    const started = performance.now();
    const keywords = parseKeywords(text, []);
    expect(entersThreatArea(text)).toBe(false);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(keywords).toEqual(expected);
  });

  it.each([
    [
      'an en dash',
      'Prey \u2013 Lowest [willpower].',
      [{ name: 'prey', detail: 'Lowest [willpower]' }],
    ],
    ['an em dash', 'Spawn\u2014Fake Room.', [{ name: 'spawn', detail: 'Fake Room' }]],
    ['parentheses', 'Patrol (Fake Hall).', [{ name: 'patrol', detail: 'Fake Hall' }]],
    ['no detail', 'Prey.', []],
    ['an empty dash detail', 'Prey - .', []],
    ['empty parentheses', 'Spawn ().', []],
    ['an unclosed parenthesis', 'Spawn (Fake Room.', []],
    ['a name run into other letters', 'Preyx - Fake.', []],
  ])('parses details with %s', (_name, text, expected) => {
    expect(parseKeywords(text, [])).toEqual(expected);
  });

  it.each([
    ['unmatched <i>', '<i>'],
    ['unmatched <', '<'],
    ['unmatched </i>', '</i>'],
    ['closing >', '>'],
    ['unmatched [[', '[['],
    ['[[ followed by a backslash', '[[\\'],
  ])('finishes quickly on many repetitions of %s', (_name, unit) => {
    const started = performance.now();
    const keywords = parseKeywords(`${unit.repeat(50_000)}\nSurge.`, []);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(keywords).toEqual([{ name: 'surge' }]);
  });
});

describe('entersThreatArea', () => {
  it('is true when the text puts the card into the threat area', () => {
    expect(entersThreatArea('Revelation - Put Fake into play in your threat area.')).toBe(true);
  });

  it('is true when the text adds the card to the threat area', () => {
    expect(entersThreatArea('Revelation - Add Fake to your threat area.')).toBe(true);
  });

  it('is false when the text adds something to a card in the threat area', () => {
    expect(entersThreatArea('Revelation - Add 1 doom to each Fake in your threat area.')).toBe(
      false,
    );
  });

  it('is false for text that only mentions the threat area', () => {
    expect(entersThreatArea('Revelation - Discard each Fake in your threat area.')).toBe(false);
  });

  it('is false for a missing text', () => {
    expect(entersThreatArea(undefined)).toBe(false);
  });
});

describe('normaliseCard keywords', () => {
  const base = { code: '99100', name: 'Fake', type_code: 'enemy', pack_code: 'fake', position: 1 };

  it('fills keywords and the threat area flag from text and traits', () => {
    const card = normaliseCard({
      ...base,
      traits: 'Monster. Elite.',
      text: 'Hunter.\nRevelation - Put Fake into play in your threat area.',
    });

    expect(card.keywords).toEqual([{ name: 'hunter' }, { name: 'elite' }]);
    expect(card.entersThreatArea).toBe(true);
  });

  it('takes victory from the ArkhamDB victory field, not from the text', () => {
    const card = normaliseCard({ ...base, text: 'Hunter.\nVictory 1.', victory: 2 });

    expect(card.victory).toBe(2);
    expect(card.keywords).toEqual([{ name: 'hunter' }]);
  });

  it('defaults to no keywords without text', () => {
    const card = normaliseCard(base);

    expect(card.keywords).toEqual([]);
    expect(card.entersThreatArea).toBe(false);
  });
});

describe('entersThreatArea for another card', () => {
  it('is false when the text puts a set-aside card into the threat area', () => {
    expect(
      entersThreatArea('Revelation - Put a set-aside Fake weakness into play in your threat area.'),
    ).toBe(false);
  });
});

describe('offersThreatArea', () => {
  it.each([
    ["Revelation - Add Fake to any investigator's threat area.", true, false],
    ['Revelation - Put Fake into play in your threat area.', true, true],
    ['Revelation - Put a set-aside Fake weakness into play in your threat area.', false, false],
  ])('reads %j as offered %s, entered by itself %s', (text, offered, entered) => {
    expect([offersThreatArea(text), entersThreatArea(text)]).toEqual([offered, entered]);
  });
});

describe('attachesToLocation', () => {
  it.each([
    ['Revelation - Attach to your location.', true],
    [
      'Revelation - Take 1 horror and attach Fake to the nearest location without a copy of Fake.',
      true,
    ],
    ['Revelation - Attach Fake to your location and test [agility] (3).', true],
    ['<b>Revelation</b> - Attach Fake to a [[Bayou]] location.', true],
    ['Revelation - Attach Fake to the nearest [[Monster]] enemy.', false],
    ['Revelation - Attach Fake to a non-permanent asset you control.', false],
    ['Revelation - Attach Fake to the current agenda.', false],
    ['Attached location gets +2 shroud.', false],
    ['Revelation - Put Fake into play in your threat area. Its location is haunted.', false],
  ])('reads %j as %s', (text, expected) => {
    expect(attachesToLocation(text)).toBe(expected);
  });
});

describe('revelationTests', () => {
  it.each([
    ['<b>Revelation</b> - Test [willpower] (3).', [{ skill: 'willpower', difficulty: 3 }]],
    [
      'Revelation - Test [intellect] or [agility] (4).',
      [
        { skill: 'intellect', difficulty: 4 },
        { skill: 'agility', difficulty: 4 },
      ],
    ],
    [
      "Revelation - Test [agility] (X), where X is your location's printed shroud.",
      [{ skill: 'agility' }],
    ],
    [
      'Revelation - Each investigator at your location tests [combat] (2).',
      [{ skill: 'combat', difficulty: 2 }],
    ],
    [
      'Revelation - You must either (choose one):\n- Take 2 horror.\n- Test [willpower] (4).',
      [{ skill: 'willpower', difficulty: 4 }],
    ],
    [
      '<b>(Day [day]) Revelation</b> - Test [combat] (3).\n<b>(Night [night]) Revelation</b> - Test [willpower] (3).',
      [
        { skill: 'combat', difficulty: 3 },
        { skill: 'willpower', difficulty: 3 },
      ],
    ],
    ['Revelation - Put Fake into play in your threat area.\n[action]: Test [intellect] (3).', []],
    [
      'Revelation - Test [willpower] (4) or [agility] (3).',
      [
        { skill: 'willpower', difficulty: 4 },
        { skill: 'agility', difficulty: 3 },
      ],
    ],
    ['Revelation - Test [intellect] + [combat] (5).', []],
    ['Forced - When you leave attached location: Test [agility] (4).', []],
  ])('reads %j as %j', (text, expected) => {
    expect(revelationTests(text)).toEqual(expected);
  });
});

describe('revelationWounds', () => {
  it.each([
    ['Revelation - Take 2 horror.', [{ damage: 0, horror: 2 }]],
    [
      'Revelation - Test [agility] (3). If you fail, take 1 damage and 1 horror.',
      [{ damage: 1, horror: 1 }],
    ],
    ['Revelation - Take 1 direct horror.', [{ damage: 0, horror: 1, direct: true }]],
    [
      'Revelation - You must either (choose one):\n- Take 2 damage.\n- Take 2 horror.',
      [
        { damage: 2, horror: 0 },
        { damage: 0, horror: 2 },
      ],
    ],
    [
      'Revelation - Test [agility] (3). For each point you fail by, take 1 damage.',
      [{ damage: 1, horror: 0 }],
    ],
    ['Revelation - Each investigator at your location takes 1 horror.', [{ damage: 0, horror: 1 }]],
    ['Revelation - Each investigator takes 1 damage.', [{ damage: 1, horror: 0 }]],
    ['Revelation - An investigator with a Fake in their threat area takes 2 damage.', []],
    ['Revelation - Each investigator who is cursed takes 1 horror.', []],
    [
      'Revelation - Test [willpower] (3). If you fail, take 2 damage or 2 horror.',
      [
        { damage: 2, horror: 0 },
        { damage: 0, horror: 2 },
      ],
    ],
    [
      'Revelation - Reveal a fake token.\nIf you reveal a fake symbol, take 2 horror.',
      [{ damage: 0, horror: 2 }],
    ],
    [
      'Revelation - Put Fake next to the agenda deck.\nIf there are 3 copies of Fake next to the agenda deck, each investigator takes 3 horror.',
      [],
    ],
    ['Revelation - Take 1 damage, plus 1 additional damage for each fake you control.', []],
    ['Revelation - Take X horror, where X is the number of cards in your hand.', []],
    ['Revelation - Take damage equal to half your alarm level.', []],
    ['Revelation - Put Fake into play in your threat area.\n[action]: Take 1 horror.', []],
  ])('reads %j as %j', (text, expected) => {
    expect(revelationWounds(text)).toEqual(expected);
  });
});

describe('revelationDoom', () => {
  it.each([
    ['Revelation - Place 1 doom on the current agenda.', [{ doom: 1, on: 'agenda' }]],
    [
      'Revelation - Test [willpower] (3). If you fail, place 2 doom on the current agenda (this may cause it to advance).',
      [{ doom: 2, on: 'agenda' }],
    ],
    ['Revelation - Place 1 doom on your location.', [{ doom: 1, on: 'location' }]],
    ['Revelation - Place 1 doom on the nearest [[Cultist]] enemy.', []],
    [
      'Revelation - Put Fake into play in your threat area.\n[action]: Place 1 doom on the current agenda.',
      [],
    ],
  ])('reads %j as %j', (text, expected) => {
    expect(revelationDoom(text)).toEqual(expected);
  });
});

describe('the rarer usual places', () => {
  it.each([
    ['Revelation - Put Fake into play next to the agenda deck.', 'next to the agenda', true],
    [
      'Revelation - You must either take 1 damage, or put Fake into play next to the agenda deck.',
      'next to the agenda',
      true,
    ],
    [
      'Forced - When the round ends: put Fake into play next to the agenda deck.',
      'next to the agenda',
      false,
    ],
    ['Revelation - Place Fake in the victory display.', 'victory display', true],
    ['Revelation - Add this card to the victory display.', 'victory display', true],
    ['Revelation - Add 1 strength to the abyss.', 'victory display', false],
    [
      'Revelation - Take 1 horror.\nForced - After you explore: Add Fake to the victory display.',
      'victory display',
      false,
    ],
    ['Revelation - Set Fake aside, out of play.', 'set aside', true],
    ['Revelation - If you fail, set it aside.', 'set aside', true],
    ['Revelation - Search for a set-aside Fake and put it into play.', 'set aside', false],
  ])('reads %j as putting it %s: %s', (text, place, expected) => {
    const reader = {
      'next to the agenda': entersNextToAgenda,
      'victory display': entersVictoryDisplay,
      'set aside': setsItselfAside,
    }[place];
    expect(reader?.(text)).toBe(expected);
  });
});
