import { describe, expect, it } from 'vitest';
import { withoutEach } from '@arkham/util';
import type { RevealRules } from './skill_modifiers';
import type { ChaosToken } from './state';
import {
  answeredTokens,
  type DrawnTokenState,
  continueDraw,
  drawFinished,
  drawnTokens,
  drawTokens,
  redrawToken,
  replaceToken,
  resolvedTokens,
  revealAnother,
  revealedTokens,
  revealTokens,
  testFinished,
  treatTokenAs,
  withTokenState,
  type TestDraw,
} from './draw_tokens';

/** A `random` that picks the bag's tokens in turn: the first left, then the first left again. */
const firstLeft = () => 0;

describe('answeredTokens', () => {
  it.each<{ name: string; draw: TestDraw; sent: ReturnType<typeof answeredTokens> }>([
    {
      name: 'sends the revealed tokens alone when each resolves as itself',
      draw: [
        { token: 'elderSign', state: 'resolved' },
        { token: '-1', state: 'resolved' },
      ],
      sent: { revealed: ['elderSign', '-1'] },
    },
    {
      name: 'sends the tokens as they resolve too when the elder sign is treated as a skull',
      draw: [
        { token: 'elderSign', state: 'resolved', treatedAs: 'skull' },
        { token: '-1', state: 'resolved' },
      ],
      sent: { revealed: ['elderSign', '-1'], resolved: ['skull', '-1'] },
    },
  ])('$name', ({ draw, sent }) => {
    expect(answeredTokens(draw)).toEqual(sent);
  });
});

describe('testFinished', () => {
  it.each<{ revealed: ChaosToken[]; finished: boolean }>([
    { revealed: [], finished: false },
    { revealed: ['frost'], finished: false },
    { revealed: ['frost', 'autoFail'], finished: true },
    { revealed: ['elderSign'], finished: true },
    // A second frost ends the reveals at once, though frost says to reveal another.
    { revealed: ['frost', 'bless', 'frost'], finished: true },
  ])('$revealed finishes the test: $finished', ({ revealed, finished }) => {
    expect(testFinished(revealed)).toBe(finished);
  });
});

describe('drawTokens', () => {
  it.each<{ bag: ChaosToken[]; revealed: ChaosToken[]; drawn: ChaosToken[] }>([
    { bag: ['-1', 'bless'], revealed: [], drawn: ['-1'] },
    { bag: ['bless', 'curse', '-2'], revealed: [], drawn: ['bless', 'curse', '-2'] },
    // The bless on the table is not in the bag any more, so the next one is the −2.
    { bag: ['bless', '-2'], revealed: ['bless'], drawn: ['bless', '-2'] },
    { bag: ['-3', '+1'], revealed: ['+1'], drawn: ['-3'] },
    // The second frost fails the test and ends the draw before the 0.
    { bag: ['frost', 'frost', '0'], revealed: [], drawn: ['frost', 'frost'] },
    // A bag of only blesses runs out before the test ends.
    { bag: ['bless'], revealed: [], drawn: ['bless'] },
  ])('from $bag after $revealed draws $drawn', ({ bag, revealed, drawn }) => {
    expect(drawTokens(bag, revealed, firstLeft)).toEqual(drawn);
  });
});

describe('a draw with a symbol token that says "Reveal another token"', () => {
  it.each<{ revealing: ChaosToken[]; drawn: ChaosToken[] }>([
    { revealing: ['cultist'], drawn: ['cultist', 'cultist', '-1'] },
    { revealing: [], drawn: ['cultist'] },
  ])(
    'draws $drawn from two cultists and a −1 while $revealing reveal another',
    ({ revealing, drawn }) => {
      expect(
        drawTokens(['cultist', 'cultist', '-1'], [], firstLeft, { revealing, extra: 0 }),
      ).toEqual(drawn);
    },
  );

  it('goes on from a drawn cultist that reveals another, and then is finished', () => {
    const cultist: TestDraw = [{ token: 'cultist', state: 'resolved' }];

    const cultistRevealsAnother = { revealing: ['cultist'], extra: 0 } as const;

    const drawn = continueDraw(['cultist', '-1'], cultist, firstLeft, cultistRevealsAnother);

    expect(drawnTokens(drawn)).toEqual(['cultist', '-1']);
    expect(drawFinished(cultist, cultistRevealsAnother)).toBe(false);
    expect(drawFinished(drawn, cultistRevealsAnother)).toBe(true);
  });
});

describe('a draw at a location where the first skull or cultist reveals another token', () => {
  const firstRevealsAnother: RevealRules = {
    revealing: [],
    firstRevealing: ['skull', 'cultist'],
    extra: 0,
  };

  it.each<{ bag: ChaosToken[]; drawn: ChaosToken[] }>([
    { bag: ['skull', '-1', '0'], drawn: ['skull', '-1'] },
    { bag: ['-1', 'skull', '0'], drawn: ['-1'] },
    { bag: ['skull', 'skull', '0'], drawn: ['skull', 'skull'] },
    { bag: ['skull', 'cultist', '0'], drawn: ['skull', 'cultist'] },
    { bag: ['bless', 'skull', '-1', '0'], drawn: ['bless', 'skull', '-1'] },
    { bag: ['skull', 'bless', 'cultist', '0'], drawn: ['skull', 'bless', 'cultist'] },
    { bag: ['skull'], drawn: ['skull'] },
  ])('draws $drawn from $bag', ({ bag, drawn }) => {
    expect(drawTokens(bag, [], firstLeft, firstRevealsAnother)).toEqual(drawn);
  });

  it('puts the 0 the skull revealed back as the skull is ignored, and lets the cultist drawn next reveal another', () => {
    const bag: ChaosToken[] = ['skull', '0', 'cultist', '-1'];
    const drawn = continueDraw(bag, [], firstLeft, firstRevealsAnother);

    const ignored = withTokenState(drawn, 0, 'ignored');
    const goneOn = revealAnother(
      ['skull', 'cultist', '-1'],
      ignored,
      firstLeft,
      firstRevealsAnother,
    );

    expect(drawnTokens(drawn)).toEqual(['skull', '0']);
    expect(drawnTokens(ignored)).toEqual(['skull']);
    expect(drawnTokens(goneOn)).toEqual(['skull', 'cultist', '-1']);
  });

  it('adds the reveal of a location’s extra token to the one the skull calls for', () => {
    const alsoOneExtra: RevealRules = { ...firstRevealsAnother, extra: 1 };

    expect(drawTokens(['skull', '-1', 'cultist', '0'], [], firstLeft, alsoOneExtra)).toEqual([
      'skull',
      '-1',
      'cultist',
    ]);
  });
});

describe('a draw at a location that adds a chaos token to the test', () => {
  const oneExtra = { revealing: [], extra: 1 } as const;

  it.each<{ bag: ChaosToken[]; drawn: ChaosToken[] }>([
    { bag: ['-1', '-2', '0'], drawn: ['-1', '-2'] },
    { bag: ['bless', '-1', '-2'], drawn: ['bless', '-1', '-2'] },
    { bag: ['-1', 'curse', '-2'], drawn: ['-1', 'curse', '-2'] },
    { bag: ['frost', 'frost', '-1'], drawn: ['frost', 'frost'] },
    { bag: ['-1'], drawn: ['-1'] },
  ])('draws $drawn from $bag, one reveal and an extra one', ({ bag, drawn }) => {
    expect(drawTokens(bag, [], firstLeft, oneExtra)).toEqual(drawn);
  });

  it('starts the extra reveal anew, so redrawing the first token keeps it', () => {
    const bag: ChaosToken[] = ['-1', '-2', '0', '-3'];
    const drawn = continueDraw(bag, [], firstLeft, oneExtra);

    const lastLeft = () => 0.99;
    const redrawn = redrawToken(bag, drawn, 0, lastLeft, oneExtra);

    expect(drawn).toEqual([
      { token: '-1', state: 'resolved' },
      { token: '-2', state: 'resolved' },
    ]);
    expect(drawnTokens(redrawn)).toEqual(['-3', '-2']);
  });

  it.each<{ what: string; index: number; state: DrawnTokenState }>([
    { what: 'the first token', index: 0, state: 'ignored' },
    { what: 'the extra token', index: 1, state: 'ignored' },
    { what: 'the first token', index: 0, state: 'cancelled' },
  ])(
    'stays finished once $what is $state, as the extra reveal is once per test',
    ({ index, state }) => {
      const drawn = continueDraw(['-1', '-2', '0'], [], firstLeft, oneExtra);

      expect(drawFinished(withTokenState(drawn, index, state), oneExtra)).toBe(true);
    },
  );
});

describe('a test draw', () => {
  const minusTwo: TestDraw = [{ token: '-2', state: 'resolved' }];
  /** A bless and the −1 it made the tester reveal. */
  const blessThenMinusOne: TestDraw = [
    { token: 'bless', state: 'resolved' },
    { token: '-1', state: 'resolved', chained: true },
  ];

  it.each<{ name: string; draw: TestDraw; resolved: ChaosToken[]; finished: boolean }>([
    { name: 'no token yet', draw: [], resolved: [], finished: false },
    { name: 'a −2', draw: minusTwo, resolved: ['-2'], finished: true },
    {
      name: 'a cancelled −2, which leaves nothing to resolve',
      draw: [{ token: '-2', state: 'cancelled' }],
      resolved: [],
      finished: true,
    },
    {
      name: 'a bless still waiting for its next token',
      draw: [{ token: 'bless', state: 'resolved' }],
      resolved: ['bless'],
      finished: false,
    },
    {
      name: 'an ignored bless, which no longer reveals another',
      draw: [{ token: 'bless', state: 'ignored' }],
      resolved: [],
      finished: true,
    },
    {
      name: 'an elder sign treated as a skull',
      draw: [{ token: 'elderSign', state: 'resolved', treatedAs: 'skull' }],
      resolved: ['skull'],
      finished: true,
    },
  ])('resolves $resolved from $name', ({ draw, resolved, finished }) => {
    expect([resolvedTokens(draw), drawFinished(draw)]).toEqual([resolved, finished]);
  });

  it('lists every drawn token, and as revealed only the resolved ones as they came out', () => {
    const draw: TestDraw = [
      { token: 'bless', state: 'cancelled' },
      { token: 'elderSign', state: 'resolved', treatedAs: 'skull' },
    ];

    expect(drawnTokens(draw)).toEqual(['bless', 'elderSign']);
    expect(revealedTokens(draw)).toEqual(['elderSign']);
  });

  it.each<{ name: string; bag: ChaosToken[]; draw: TestDraw; after: ChaosToken[] }>([
    { name: 'draws one token', bag: ['-1', '0'], draw: [], after: ['-1'] },
    {
      name: 'draws on after a bless',
      bag: ['bless', '-1'],
      draw: [{ token: 'bless', state: 'resolved' }],
      after: ['bless', '-1'],
    },
    { name: 'starts again once the draw is done', bag: ['-2', '0'], draw: minusTwo, after: ['-2'] },
  ])('continueDraw $name', ({ bag, draw, after }) => {
    expect(drawnTokens(continueDraw(bag, draw, firstLeft))).toEqual(after);
  });

  it.each<{ name: string; bag: ChaosToken[]; after: ChaosToken[] }>([
    { name: 'reveals one more token', bag: ['-2', '0', '+1'], after: ['-2', '0'] },
    {
      name: 'goes on while the new one is a curse',
      bag: ['-2', 'curse', '+1'],
      after: ['-2', 'curse', '+1'],
    },
    { name: 'reveals none from a bag with no other token', bag: ['-2'], after: ['-2'] },
  ])('revealAnother $name', ({ bag, after }) => {
    expect(drawnTokens(revealAnother(bag, minusTwo, firstLeft))).toEqual(after);
  });

  it('puts back the −1 a cancelled bless made the tester reveal', () => {
    const cancelled = withTokenState(blessThenMinusOne, 0, 'cancelled');

    expect(cancelled).toEqual([{ token: 'bless', state: 'cancelled' }]);
    expect(drawFinished(cancelled)).toBe(true);
  });

  it('asks for another token once the cancelled bless resolves again', () => {
    const resolvedAgain = withTokenState([{ token: 'bless', state: 'cancelled' }], 0, 'resolved');

    expect([resolvedTokens(resolvedAgain), drawFinished(resolvedAgain)]).toEqual([
      ['bless'],
      false,
    ]);
  });

  it('ignores the −1 alone, keeping the bless', () => {
    const ignored = withTokenState(blessThenMinusOne, 1, 'ignored');

    expect(resolvedTokens(ignored)).toEqual(['bless']);
  });

  it('treats a token as another and back as itself', () => {
    const asElderSign = treatTokenAs(minusTwo, 0, 'elderSign');

    expect(asElderSign).toEqual([{ token: '-2', state: 'resolved', treatedAs: 'elderSign' }]);
    expect(treatTokenAs(asElderSign, 0)).toEqual(minusTwo);
  });

  it.each<{
    name: string;
    bag: ChaosToken[];
    draw: TestDraw;
    redrawn: ChaosToken;
    after: ChaosToken[];
  }>([
    {
      name: 'puts the token back and draws one in its place',
      bag: ['0', '-2'],
      draw: minusTwo,
      redrawn: '-2',
      after: ['0'],
    },
    {
      name: 'draws on when the new token is a bless',
      bag: ['bless', '-2', '+1'],
      draw: minusTwo,
      redrawn: '-2',
      after: ['bless', '-2'],
    },
    {
      name: 'puts back the −1 the redrawn bless made the tester reveal',
      bag: ['0', 'bless', '-1'],
      draw: blessThenMinusOne,
      redrawn: 'bless',
      after: ['0'],
    },
    {
      name: 'keeps the tokens before it in their place',
      bag: ['bless', '0', '-1'],
      draw: blessThenMinusOne,
      redrawn: '-1',
      after: ['bless', '0'],
    },
    {
      name: 'can draw the same token again',
      bag: ['-2'],
      draw: minusTwo,
      redrawn: '-2',
      after: ['-2'],
    },
  ])('redrawToken $name', ({ bag, draw, redrawn, after }) => {
    const index = draw.findIndex(({ token }) => token === redrawn);

    expect(drawnTokens(redrawToken(bag, draw, index, firstLeft))).toEqual(after);
  });

  it.each<{
    name: string;
    bag: ChaosToken[];
    draw: TestDraw;
    replaced: ChaosToken;
    by: ChaosToken;
    after: ChaosToken[];
    left: ChaosToken[];
  }>([
    {
      name: 'swaps the −2 for the +1, so the −2 is the one left in the bag',
      bag: ['-2', '+1'],
      draw: minusTwo,
      replaced: '-2',
      by: '+1',
      after: ['+1'],
      left: ['-2'],
    },
    {
      name: 'draws on when the new token is a bless',
      bag: ['-2', 'bless', '0'],
      draw: minusTwo,
      replaced: '-2',
      by: 'bless',
      after: ['bless', '-2'],
      left: ['0'],
    },
    {
      name: 'puts back the −1 the replaced bless made the tester reveal',
      bag: ['bless', '-1', '0'],
      draw: blessThenMinusOne,
      replaced: 'bless',
      by: '0',
      after: ['0'],
      left: ['bless', '-1'],
    },
    {
      name: 'keeps the draw when the bag holds no token of that kind',
      bag: ['-2'],
      draw: minusTwo,
      replaced: '-2',
      by: '+1',
      after: ['-2'],
      left: [],
    },
  ])('replaceToken $name', ({ bag, draw, replaced, by, after, left }) => {
    const index = draw.findIndex(({ token }) => token === replaced);

    const replacedDraw = replaceToken(bag, draw, index, by, firstLeft);

    expect(drawnTokens(replacedDraw)).toEqual(after);
    expect(withoutEach(bag, drawnTokens(replacedDraw))).toEqual(left);
  });
});

describe('revealTokens', () => {
  it.each<{ bag: ChaosToken[]; count: number; revealed: ChaosToken[] }>([
    { bag: ['-1', 'skull', 'elderSign'], count: 2, revealed: ['-1', 'skull'] },
    // Outside a test a bless makes the players reveal no other token.
    { bag: ['bless', '-2', 'curse'], count: 1, revealed: ['bless'] },
    { bag: ['-1'], count: 3, revealed: ['-1'] },
    { bag: [], count: 1, revealed: [] },
  ])('reveals $count of $bag: $revealed', ({ bag, count, revealed }) => {
    expect(revealTokens(bag, count, firstLeft)).toEqual(revealed);
  });
});
