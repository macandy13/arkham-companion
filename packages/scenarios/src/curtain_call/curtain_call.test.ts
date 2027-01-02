import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  instanceId,
  investigatorId,
  PlayTable,
  setAside,
  skillTestSuggestion,
  victoryDisplay,
  type CardCode,
  type ChaosToken,
  type Difficulty,
  type Command,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  daisyMember,
  makeCampaignLog,
  namesIn,
  rejectionOf,
  resolutionSummary,
  rolandMember,
} from '@arkham/engine/test/utils';
import {
  CURTAIN_CALL_CODES,
  CURTAIN_CALL_RESOLUTIONS,
  THE_WARD_THEATRE,
  WARD_THEATRE_CELLS,
  curtainCall,
  curtainCallCards,
  curtainCallResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(curtainCallCards, zealotInvestigatorCards),
  scenario: curtainCall,
};
const codes = CURTAIN_CALL_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const theatre = instanceId(`${codes.theatre}#1`);
const lobby = instanceId(`${codes.lobby}#1`);
const balcony = instanceId(`${codes.balcony}#1`);
const backstage = instanceId(`${codes.backstage}#1`);
const theMan = instanceId(`${codes.theManInThePallidMask}#1`);
const royalEmissary = instanceId(`${codes.royalEmissary}#1`);
const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
const advanceAct: Command = { type: 'Advance', deck: 'act' };

/** Roland's and Daisy's game on `difficulty` (Standard by default) once setup has run with seed 1, the setup's by-hand steps done. */
function started(difficulty: Difficulty = 'standard'): PlayTable {
  const table = PlayTable.setUp(ctx, { seed: 1, investigators, difficulty });
  table.doSetupByHand();
  return table;
}

/** The act deck of `table` from the current act on, by code. */
function actDeck(table: PlayTable): CardCode[] {
  return Object.values(table.state.cards)
    .filter(({ zone }) => zone.kind === 'actDeck')
    .map(({ code }) => code);
}

describe('Curtain Call setup', () => {
  it('puts Roland and Daisy in the Theatre, with the Lobby, Balcony and Backstage in the guide’s order', () => {
    const table = started();

    expect(table.state.investigators.map(({ locationId }) => locationId)).toEqual([
      theatre,
      theatre,
    ]);
    expect(table.state.board.maps[THE_WARD_THEATRE]?.layout).toEqual({
      [theatre]: WARD_THEATRE_CELLS.theatre,
      [lobby]: WARD_THEATRE_CELLS.lobby,
      [balcony]: WARD_THEATRE_CELLS.balcony,
      [backstage]: WARD_THEATRE_CELLS.backstage,
    });
  });

  it('sets The Man in the Pallid Mask, the Royal Emissary and the six doorways aside', () => {
    expect(namesIn(ctx.cards, started().state, setAside).sort()).toEqual([
      'Box Office',
      'Dressing Room',
      'Green Room',
      'Lighting Box',
      'Rehearsal Room',
      'Royal Emissary',
      'The Man in the Pallid Mask',
      'Trap Room',
    ]);
  });

  it('builds the act deck with one of the three act 2 versions, the others out of the game', () => {
    const deck = actDeck(started());
    const versions = [
      codes.theStrangerACityAflame,
      codes.theStrangerThePathIsMine,
      codes.theStrangerTheShoresOfHali,
    ];

    expect(deck).toHaveLength(3);
    expect(deck.filter((code) => versions.includes(code))).toHaveLength(1);
  });
});

describe('Curtain Call locations', () => {
  it('puts two of the Lobby Doorways into play as the Lobby is revealed, the Backstage Doorways staying aside', () => {
    const table = started();

    table.play({ type: 'RevealLocation', locationId: lobby });

    expect(
      table.board.locations
        .filter(({ name }) => name === 'Lobby Doorway')
        .map(({ revealed }) => revealed),
    ).toEqual([false, false]);
    expect(table.board.locations.filter(({ name }) => name === 'Backstage Doorway')).toEqual([]);
  });
});

describe('Curtain Call agendas', () => {
  it('spawns the set-aside Royal Emissary in the Theatre as agenda 1 advances', () => {
    const table = started();

    table.play(advanceAgenda);

    expect(table.state.cards[royalEmissary]?.zone).toEqual({
      kind: 'atLocation',
      locationId: theatre,
    });
  });

  it('turns back to agenda 1 with 3 doom once the Royal Emissary is added to the victory display during Encore', () => {
    const table = started();
    table.play(advanceAgenda);

    table.play({ type: 'MoveCard', cardId: royalEmissary, to: victoryDisplay });

    expect(table.board.agenda?.name).toBe('The Third Act');
    expect(table.board.agenda?.doom).toBe(3);
  });

  it('deals each investigator 100 horror that cannot be prevented as Encore advances', () => {
    const table = started();
    table.play(advanceAgenda);

    table.play(advanceAgenda);

    expect(table.state.investigators.map(({ tokens }) => tokens.horror)).toEqual([100, 100]);
  });

  it('spawns the Royal Emissary again from the victory display as agenda 1 advances a second time', () => {
    const table = started();
    table.play(advanceAgenda);
    table.play({ type: 'MoveCard', cardId: royalEmissary, to: victoryDisplay });

    table.play(advanceAgenda);

    expect(table.state.cards[royalEmissary]?.zone).toEqual({
      kind: 'atLocation',
      locationId: theatre,
    });
  });
});

describe('Curtain Call acts', () => {
  it('puts a random set-aside location into play with The Man in the Pallid Mask there as act 1 advances', () => {
    const table = started();

    table.play(advanceAct);

    const zone = table.state.cards[theMan]?.zone;
    expect(zone?.kind).toBe('atLocation');
    const at = zone?.kind === 'atLocation' ? zone.locationId : undefined;
    expect(table.board.locations.map(({ id }) => id)).toContain(at);
    expect(namesIn(ctx.cards, table.state, setAside)).toHaveLength(6);
  });

  it.each<{ version: string; seed: number; token: ChaosToken; horrorOn: string[] }>([
    { version: 'A City Aflame', seed: 1, token: 'cultist', horrorOn: ['Theatre'] },
    { version: 'The Path is Mine', seed: 2, token: 'tablet', horrorOn: [] },
    {
      version: 'The Shores of Hali',
      seed: 4,
      token: 'elderThing',
      // The two the Lobby's reveal put into play, and the one act 1 put The Man in the Pallid Mask in.
      horrorOn: ['Lobby Doorway', 'Lobby Doorway', 'Backstage Doorway'],
    },
  ])(
    'moves The Man in the Pallid Mask to the Lobby as he is defeated during $version, with 2 $token tokens for the campaign',
    ({ seed, token, horrorOn }) => {
      const table = PlayTable.setUp(ctx, { seed, investigators });
      table.doSetupByHand();
      table.play({ type: 'RevealLocation', locationId: lobby });
      table.play(advanceAct);

      table.play({ type: 'DefeatEnemy', enemyId: theMan });

      expect(table.board.act?.name).toBe('Curtain Call');
      expect(table.state.cards[theMan]?.zone).toEqual({ kind: 'atLocation', locationId: lobby });
      expect(table.state.chaosBagChanges.filter((change) => change.token === token)).toHaveLength(
        2,
      );
      expect(
        table.board.locations
          .filter(({ id }) => table.board.tokensOn(id).horror === 1)
          .map(({ name }) => name),
      ).toEqual(horrorOn);
    },
  );
});

describe('Curtain Call act 3', () => {
  /** Roland's and Daisy's game at act 3, The Man in the Pallid Mask defeated for good. */
  function atActThree(): PlayTable {
    const table = started();
    table.play(advanceAct);
    // Defeated during act 2 he comes back to the Lobby; the second defeat discards him.
    table.play({ type: 'DefeatEnemy', enemyId: theMan });
    table.play({ type: 'DefeatEnemy', enemyId: theMan });
    return table;
  }

  /** Roland and Daisy moved to the Lobby by hand, in the investigation phase, at Roland's turn. */
  function bothInTheLobby(table: PlayTable): void {
    for (const investigatorId of [roland, daisy]) {
      table.play({ type: 'MoveInvestigator', investigatorId, to: lobby, ignoreConnections: true });
    }
    table.nextPhase();
    table.startTurn(roland);
  }

  it('lets Roland resign from the Lobby during act 3 once The Man in the Pallid Mask is gone', () => {
    const table = atActThree();
    bothInTheLobby(table);

    table.useCardAction(roland, lobby);

    expect(table.state.investigators.find(({ id }) => id === roland)).toMatchObject({
      status: 'resigned',
    });
  });

  it.each<{ when: string; setUp: (table: PlayTable) => void }>([
    { when: 'during act 1', setUp: () => undefined },
    {
      when: 'during act 3 with The Man in the Pallid Mask back in play',
      setUp: (table) => {
        table.play(advanceAct);
        table.play({ type: 'DefeatEnemy', enemyId: theMan });
        table.play({ type: 'DefeatEnemy', enemyId: theMan });
        table.play({ type: 'SpawnEnemy', enemyId: theMan, at: balcony });
      },
    },
  ])('refuses Roland the Lobby’s resign $when', ({ setUp }) => {
    const table = started();
    setUp(table);
    bothInTheLobby(table);

    expect(rejectionOf(() => table.useCardAction(roland, lobby))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it.each<{ choice: string; resolution: string }>([
    { choice: 'police', resolution: CURTAIN_CALL_RESOLUTIONS.warnedThePolice },
    { choice: 'onOurOwn', resolution: CURTAIN_CALL_RESOLUTIONS.notToThePolice },
  ])(
    'ends with the resolution the investigators choose ($choice) once both resigned from the Lobby',
    ({ choice, resolution }) => {
      const table = atActThree();
      bothInTheLobby(table);
      table.useCardAction(roland, lobby);
      table.startTurn(daisy);
      table.useCardAction(daisy, lobby);

      table.answerOnly(`scenario.curtainCall.warnThePolice.${choice}`);

      expect(table.state.meta.ended).toBe(true);
      expect(table.state.meta.resolution).toBe(resolution);
    },
  );
});

describe('Curtain Call chaos token values in Roland’s test in the Theatre', () => {
  /** The change `token` makes to Roland's intellect test in the Theatre on `difficulty` with `horror` on him. */
  function tokenChange(difficulty: Difficulty, horror: number, token: ChaosToken): number {
    const table = started(difficulty);
    if (horror > 0)
      table.play({
        type: 'MoveTokens',
        token: 'horror',
        amount: horror,
        from: 'pool',
        to: { investigator: roland },
      });
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'intellect', difficulty: 3, locationId: theatre },
      { tokens: [token] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; horror: number; token: ChaosToken; change: number }>([
    { difficulty: 'standard', horror: 2, token: 'skull', change: -1 },
    { difficulty: 'standard', horror: 3, token: 'skull', change: -3 },
    { difficulty: 'hard', horror: 0, token: 'skull', change: -1 },
    { difficulty: 'hard', horror: 4, token: 'skull', change: -4 },
    { difficulty: 'standard', horror: 0, token: 'cultist', change: -4 },
    { difficulty: 'hard', horror: 0, token: 'elderThing', change: -5 },
  ])(
    'reads the $token as $change on $difficulty with $horror horror on Roland',
    ({ difficulty, horror, token, change }) => {
      expect(tokenChange(difficulty, horror, token)).toBe(change);
    },
  );
});

describe('Curtain Call chaos tokens, on Standard', () => {
  /** Roland's intellect test in the Theatre failed with `token`, the app drawing it. */
  function failedWith(table: PlayTable, token: ChaosToken): void {
    table.play({
      type: 'TestSkill',
      investigatorId: roland,
      cardId: theatre,
      test: { skill: 'intellect', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    table.resolveTest('fail', { revealed: [token] });
  }

  it.each<ChaosToken>(['cultist', 'tablet', 'elderThing'])(
    'places 1 horror on the Theatre for the %s while it has none',
    (token) => {
      const table = started();

      failedWith(table, token);

      expect(table.board.tokensOn(theatre).horror).toBe(1);
      expect(table.state.pending).toEqual([]);
    },
  );

  it('asks Roland to take 1 horror for the tablet while the Theatre has horror on it', () => {
    const table = started();
    table.play({
      type: 'MoveTokens',
      token: 'horror',
      amount: 1,
      from: 'pool',
      to: { card: theatre },
    });

    failedWith(table, 'tablet');

    expect(table.board.tokensOn(theatre).horror).toBe(1);
    expect(table.state.pending.map(({ id }) => id)).toContain(`wounds:${theatre}:${roland}`);
  });
});

describe('Curtain Call resolutions', () => {
  /** What the resolution `outcome` proposes for Roland's and Daisy's ended campaign game, its questions answered with `answers`. */
  function proposed(outcome: ScenarioOutcome, answers: readonly number[]): string[] {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember],
        scenarioIds: [curtainCall.id],
      }),
    });
    const ended = { ...table.state, meta: { ...table.state.meta, ended: true as const } };
    const proposal = campaign.askResolution(ctx, ended, curtainCallResolutions, outcome, answers);
    return resolutionSummary(proposal?.kind === 'changes' ? proposal.changes : undefined);
  }

  /** The answer "yes" to R1's question whether anyone stole from the box office (its first option). */
  const stoleFromTheBoxOffice = 0;

  it('marks a Conviction and the police’s suspicion after R1 when someone stole from the box office', () => {
    expect(
      proposed({ kind: 'resolution', id: CURTAIN_CALL_RESOLUTIONS.warnedThePolice }, [
        stoleFromTheBoxOffice,
      ]),
    ).toEqual([
      'youTriedToWarnThePolice: true',
      'conviction: 1',
      'thePoliceAreSuspiciousOfYou: true',
      'theStrangerIsOnToYou: true',
      `EarnCard ${codes.theManInThePallidMask}`,
      'chasingTheStranger: 2',
    ]);
  });

  it('marks a Doubt after R2, with two tally marks for the Stranger', () => {
    expect(
      proposed({ kind: 'resolution', id: CURTAIN_CALL_RESOLUTIONS.notToThePolice }, []),
    ).toEqual([
      'youChoseNotToGoToThePolice: true',
      'doubt: 1',
      'theStrangerIsOnToYou: true',
      `EarnCard ${codes.theManInThePallidMask}`,
      'chasingTheStranger: 2',
    ]);
  });

  it.each<{ times: number; summary: string[] }>([
    {
      times: 0,
      summary: ['theStrangerIsOnToYou: true', `EarnCard ${codes.theManInThePallidMask}`],
    },
    {
      times: 2,
      summary: [
        'theStrangerIsOnToYou: true',
        `EarnCard ${codes.theManInThePallidMask}`,
        'chasingTheStranger: 2',
      ],
    },
  ])(
    'tallies The Man in the Pallid Mask defeated $times times without a resolution',
    ({ times, summary }) => {
      expect(proposed({ kind: 'noResolution' }, [times])).toEqual(summary);
    },
  );
});
