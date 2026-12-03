import { describe, expect, it } from 'vitest';
import {
  behaviours,
  newUiTexts,
  phoneMatch,
  pickBehaviours,
  type SpotlightRecord,
} from './spotlight.ts';

describe('newUiTexts', () => {
  it('reads the texts of added lines, with placeholders as patterns', () => {
    const diff = [
      '--- a/apps/web/src/i18n/en/app.ts',
      '+++ b/apps/web/src/i18n/en/app.ts',
      "     close: 'Back to the overview',",
      "+    exhaust: 'Exhaust',",
      '+    advanceTo:',
      "+      'Advance to {{act}}…',",
    ].join('\n');

    expect(newUiTexts(diff, "close: 'Back to the overview',")).toEqual([
      { text: 'Exhaust', pattern: '^Exhaust$' },
      { text: 'Advance to {{act}}…', pattern: '^Advance to .+?…$' },
    ]);
  });

  it.each([
    ['a text that only moved', ["-    ready: 'Ready',", "+  ready: 'Ready',"], "ready: 'Ready',"],
    ['a text a new key reuses', ["+    advanceAct: 'Advance',"], "caption: 'Advance',"],
    ['a text of placeholders and signs', ["+    because: '({{cause}})',"], ''],
    ['a text of two letters', ["+    short: 'OK',"], ''],
  ])('leaves out %s', (_case, lines, before) => {
    expect(newUiTexts(lines.join('\n'), before)).toEqual([]);
  });

  it('reads escaped quotes and each text once', () => {
    const diff = ["+    a: 'Roland\\'s deck',", '+    b: "Roland\'s deck",'].join('\n');

    expect(newUiTexts(diff, '')).toEqual([{ text: "Roland's deck", pattern: "^Roland's deck$" }]);
  });
});

/** A record of the PR's run or the base's replay, named by what it shows. */
function record(
  test: string,
  action: SpotlightRecord['action'],
  texts: readonly string[],
  project: SpotlightRecord['project'] = 'spotlight',
): SpotlightRecord {
  return { test, project, action, texts, picture: `${project}-${test}-${action}.png` };
}

describe('pickBehaviours', () => {
  it('keeps the fewest pictures that show every new text, the fullest first', () => {
    const menuInFlow = record('play_act.spec.ts › advance the act', 5, [
      'Advance by hand',
      'Advance to…',
    ]);
    const buttonInFlow = record('play_act.spec.ts › advance the act', 4, ['Advance']);
    const menuInShot = record('game_screen.spec.ts › the act opened', 'end', [
      'Advance',
      'Advance by hand',
      'Advance to…',
    ]);
    const dialog = record('play_act.spec.ts › advance the act', 6, ['Advance to Trapped?']);

    expect(pickBehaviours([buttonInFlow, menuInFlow, dialog, menuInShot])).toEqual([
      menuInShot,
      dialog,
    ]);
  });

  it('leaves out phone pictures and pictures without new texts', () => {
    const phone = record('play_phone.spec.ts › open the act', 3, ['Advance'], 'spotlight-phone');
    const replayed = record('play_act.spec.ts › advance the act', 4, []);

    expect(pickBehaviours([phone, replayed])).toEqual([]);
  });
});

describe('phoneMatch', () => {
  const pick = record('play_act.spec.ts › advance the act', 5, ['Advance by hand', 'Advance to…']);

  it('takes the same test on the phone first', () => {
    const sameTest = record(
      'play_act.spec.ts › advance the act',
      7,
      ['Advance to…'],
      'spotlight-phone',
    );
    const fuller = record(
      'play_phone.spec.ts › open the act',
      3,
      ['Advance by hand', 'Advance to…'],
      'spotlight-phone',
    );

    expect(phoneMatch(pick, [fuller, sameTest])).toBe(sameTest);
  });

  it('falls back to the phone picture of another test that shows the most of its texts', () => {
    const one = record('play_header.spec.ts › open the act', 2, ['Advance to…'], 'spotlight-phone');
    const both = record(
      'play_phone.spec.ts › open the act',
      3,
      ['Advance by hand', 'Advance to…'],
      'spotlight-phone',
    );

    expect(phoneMatch(pick, [one, both])).toBe(both);
  });
});

describe('behaviours', () => {
  it('pairs each pick with the base pictures of the same test and step, on each device', () => {
    const pick = record('play_act.spec.ts › advance the act', 6, ['Advance Trapped?']);
    const phone = record(
      'play_act.spec.ts › advance the act',
      8,
      ['Advance Trapped?'],
      'spotlight-phone',
    );
    const baseTablet = record('play_act.spec.ts › advance the act', 6, []);
    const otherStep = record('play_act.spec.ts › advance the act', 7, [], 'spotlight-phone');

    expect(behaviours([pick], [pick, phone], [baseTablet, otherStep])).toEqual([
      {
        texts: ['Advance Trapped?'],
        test: 'play_act.spec.ts › advance the act',
        tablet: { before: baseTablet.picture, after: pick.picture },
        phone: { after: phone.picture },
      },
    ]);
  });
});
