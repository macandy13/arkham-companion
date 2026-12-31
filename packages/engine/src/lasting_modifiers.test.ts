import { describe, expect, it } from 'vitest';
import {
  atEndOfRound,
  atEndOfTurn,
  atLocation,
  threatAreaOf,
  blankEnemy,
  blankLocation,
  blankTreachery,
  decisionId,
  effectiveValue,
  encounterDeck,
  instanceId,
  investigatorId,
  leadDecides,
  modify,
  newGame,
  PlayTable,
  skillTest,
  skillValues,
  thatCard,
  whenRevealed,
  whenRoundEnds,
  you,
  type Command,
  type GameState,
  type ModifierDuration,
} from './index';
import { requireInvestigator } from './investigators';
import { requireCard } from './lookup';
import { answer, rejectionFrom, resolveRevelation, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const ghoul = instanceId('ghoul');
const cellar = instanceId('cellar');
const darkRitual = instanceId('dark_ritual');

/**
 * Alice (willpower 2) in the hall with the dark ritual whose effect it is, and a ghoul (fight 3)
 * in the cellar, out of her way.
 */
const aliceWithGhoul = newGame()
  .withLocation(hall, blankLocation('hall'), { revealed: true })
  .withLocation(cellar, blankLocation('cellar'), { revealed: true })
  .withInvestigator(alice, {
    locationId: hall,
    skills: { willpower: 2, intellect: 2, combat: 2, agility: 2 },
  })
  .withCard(ghoul, blankEnemy('ghoul', { fight: 3 }), atLocation(cellar))
  .withCard(darkRitual, blankTreachery('dark_ritual'), atLocation(hall));

/** "The ghoul gets `by` fight until `until`", asked by the dark ritual. */
const ghoulGets = (by: number, until: ModifierDuration): Command => ({
  type: 'Modify',
  cardId: ghoul,
  value: 'fight',
  by,
  until,
  source: { cardId: darkRitual, window: 'revealed' },
});

/** The ghoul's fight now, with what changes it. */
const ghoulFight = (table: PlayTable) =>
  effectiveValue(table.ctx, table.state, requireCard(table.state.cards, ghoul), 'fight');

describe('Modify', () => {
  it('gives the ghoul -2 fight, named by the dark ritual', () => {
    const { context, state } = aliceWithGhoul.start();

    const after = stateAfter(context, state, ghoulGets(-2, 'round'));

    expect(effectiveValue(context, after, requireCard(after.cards, ghoul), 'fight')).toBe(1);
    expect(after.meta.lastingModifiers).toEqual([
      { cardId: ghoul, value: 'fight', by: -2, until: 'round', sourceId: darkRitual },
    ]);
  });

  it('gives alice +2 willpower', () => {
    const { context, state } = aliceWithGhoul.start();

    const after = stateAfter(context, state, {
      type: 'Modify',
      investigatorId: alice,
      value: 'willpower',
      by: 2,
      until: 'round',
      source: { cardId: darkRitual, window: 'revealed' },
    });

    expect(skillValues(context, after, requireInvestigator(after, alice)).willpower).toBe(4);
  });

  it('adds nothing for a change of 0', () => {
    const { context, state } = aliceWithGhoul.start();

    const after = stateAfter(context, state, ghoulGets(0, 'round'));

    expect(after.meta.lastingModifiers).toBeUndefined();
  });

  it('rejects a modifier that no card asked for', () => {
    const { context, state } = aliceWithGhoul.start();

    const rejection = rejectionFrom(context, state, {
      type: 'Modify',
      cardId: ghoul,
      value: 'fight',
      by: -2,
      until: 'round',
    });

    expect(rejection).toEqual({ code: 'modifierWithoutCard' });
  });

  it('ends with the ghoul leaving play', () => {
    const { context, state } = aliceWithGhoul.start();
    const weakened = stateAfter(context, state, ghoulGets(-2, 'round'));

    const after = stateAfter(context, weakened, {
      type: 'MoveCard',
      cardId: ghoul,
      to: { kind: 'encounterDiscard' },
    });

    expect(after.meta.lastingModifiers).toBeUndefined();
  });

  it('ends with the ghoul defeated', () => {
    const { context, state } = aliceWithGhoul.start();
    const weakened = stateAfter(context, state, ghoulGets(-2, 'round'));

    const after = stateAfter(context, weakened, { type: 'DefeatEnemy', enemyId: ghoul });

    expect(after.meta.lastingModifiers).toBeUndefined();
  });

  it('stays on the ghoul when the dark ritual whose effect it is leaves play', () => {
    const { context, state } = aliceWithGhoul.start();
    const weakened = stateAfter(context, state, ghoulGets(-2, 'round'));

    const after = stateAfter(context, weakened, {
      type: 'MoveCard',
      cardId: darkRitual,
      to: { kind: 'encounterDiscard' },
    });

    expect(effectiveValue(context, after, requireCard(after.cards, ghoul), 'fight')).toBe(1);
  });

  it('adds nothing for a ghoul out of play', () => {
    const { context, state } = aliceWithGhoul.start();
    const discarded = stateAfter(context, state, {
      type: 'MoveCard',
      cardId: ghoul,
      to: { kind: 'encounterDiscard' },
    });

    const after = stateAfter(context, discarded, ghoulGets(-2, 'round'));

    expect(after.meta.lastingModifiers).toBeUndefined();
  });

  it.each<{ how: string; leaves: Command }>([
    { how: 'is defeated', leaves: { type: 'DefeatInvestigator', investigatorId: alice } },
    { how: 'resigns', leaves: { type: 'Resign', investigatorId: alice, immediately: true } },
  ])('ends alice’s +2 willpower as she $how', ({ leaves }) => {
    const { context, state } = aliceWithGhoul.start();
    const boosted = stateAfter(context, state, {
      type: 'Modify',
      investigatorId: alice,
      value: 'willpower',
      by: 2,
      until: 'round',
      source: { cardId: darkRitual, window: 'revealed' },
    });

    const after = stateAfter(context, boosted, leaves);

    expect(after.meta.lastingModifiers).toBeUndefined();
  });
});

describe('how long a lasting modifier lasts', () => {
  /** Alice's turn in round 1 with the ghoul at -2 fight until `until`. */
  const ghoulWeakenedUntil = (until: ModifierDuration) => {
    const table = PlayTable.start(aliceWithGhoul);
    table.nextPhase();
    table.startTurn(alice);
    table.play(ghoulGets(-2, until));
    return table;
  };

  it.each<{ until: ModifierDuration; afterTurn: number }>([
    { until: 'turn', afterTurn: 3 },
    { until: 'round', afterTurn: 1 },
  ])(
    'keeps -2 fight until the $until ends: fight $afterTurn after alice’s turn',
    ({ until, afterTurn }) => {
      const table = ghoulWeakenedUntil(until);

      table.endTurn(alice);

      expect(ghoulFight(table)).toBe(afterTurn);
    },
  );

  it('ends a modifier until the end of the round as the round ends', () => {
    const table = ghoulWeakenedUntil('round');
    table.endTurn(alice);

    table.nextPhase();
    table.nextPhase();

    expect(ghoulFight(table)).toBe(3);
  });

  it.each([
    { asks: 'when the round ends', omen: whenRoundEnds, fight: 1 },
    { asks: 'at the end of the round', omen: atEndOfRound, fight: 3 },
  ])(
    'has the ghoul at fight $fight, -2 until the end of the round, as an omen asks $asks',
    ({ omen, fight }) => {
      const omenDecision = decisionId('omen');
      const omenCard = blankTreachery('omen', {
        abilities: [
          omen(leadDecides(omenDecision, 'omen', [{ id: 'heed', label: 'heed', effects: [] }])),
        ],
      });
      const table = PlayTable.start(
        aliceWithGhoul.withCard(instanceId('omen'), omenCard, atLocation(hall)).withTurnOf(alice),
      );
      table.play(ghoulGets(-2, 'round'));
      table.endTurn(alice);
      table.nextPhase();
      table.nextPhase();

      expect(table.state.pending.map(({ id }) => id)).toEqual([omenDecision]);
      expect(ghoulFight(table)).toBe(fight);
    },
  );

  it('keeps a modifier for the rest of the game when the round ends', () => {
    const table = ghoulWeakenedUntil('game');
    table.endTurn(alice);

    table.nextPhase();
    table.nextPhase();

    expect(ghoulFight(table)).toBe(1);
  });

  it('adds nothing until the end of the turn while nobody takes a turn', () => {
    const table = PlayTable.start(aliceWithGhoul);
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();

    table.play(ghoulGets(-2, 'turn'));

    expect(table.state.meta.lastingModifiers).toBeUndefined();
  });

  it('ends a modifier left over until the end of a test as the round ends', () => {
    const table = PlayTable.start(aliceWithGhoul);
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.play(ghoulGets(-2, 'test'));
    expect(table.state.meta.lastingModifiers).toHaveLength(1);

    // From the enemy phase, the upkeep phase runs to the end of the round on its own.
    table.nextPhase();

    expect(table.state.meta.lastingModifiers).toBeUndefined();
  });
});

describe('a modifier until the end of the turn and an ability at the end of the turn', () => {
  const haunting = instanceId('haunting');
  /** "Forced – At the end of your turn: Test [willpower] (3)." in alice's threat area. */
  const hauntingCard = blankTreachery('haunting', {
    abilities: [atEndOfTurn(skillTest('willpower', 3))],
  });

  it('tests alice’s willpower 2 without the +2 that lasted until the end of her turn', () => {
    const table = PlayTable.start(
      aliceWithGhoul.withCard(haunting, hauntingCard, threatAreaOf(alice)),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.play({
      type: 'Modify',
      investigatorId: alice,
      value: 'willpower',
      by: 2,
      until: 'turn',
      source: { cardId: darkRitual, window: 'revealed' },
    });

    table.endTurn(alice);

    expect(table.state.pending[0]?.suggestion).toMatchObject({ skill: 2, outcome: 'fail' });
  });
});

describe('a modifier for this test', () => {
  const omen = instanceId('omen');
  /** "Revelation – You get +2 [willpower] for this test. Test [willpower] (4)." */
  const omenCard = blankTreachery('omen', {
    abilities: [whenRevealed(modify(you(), 'willpower', 2, 'test'), skillTest('willpower', 4))],
  });
  const omenOnTop = aliceWithGhoul
    .withCard(omen, omenCard, { kind: 'encounterDeck' })
    .withCard(instanceId('next_card'), blankTreachery('plain'), { kind: 'encounterDeck' });
  const draw: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it('counts in the test, named by the omen, so alice’s 2 willpower passes 4', () => {
    const { context, state } = omenOnTop.start();

    const asked = stateAfter(context, state, draw, resolveRevelation('omen'));

    expect(asked.pending[0]?.suggestion).toMatchObject({ skill: 4, outcome: 'pass' });
    expect(asked.pending[0]?.suggestion?.trace).toContainEqual(
      expect.objectContaining({ source: { kind: 'card', cardId: omen }, change: 2 }),
    );
  });

  it('ends with the test', () => {
    const { context, state } = omenOnTop.start();
    const asked = stateAfter(context, state, draw, resolveRevelation('omen'));

    const after = stateAfter(context, asked, answer('test:omen', 'pass'));

    expect(skillValues(context, after, requireInvestigator(after, alice)).willpower).toBe(2);
  });

  it('ends when a card defeats the ghoul alice fights, whose test then gets no result', () => {
    const { context, state } = aliceWithGhoul.start();
    const fighting = stateAfter(
      context,
      state,
      { type: 'MoveInvestigator', investigatorId: alice, to: cellar, ignoreConnections: true },
      { type: 'Fight', investigatorId: alice, enemyId: ghoul },
    );
    /** The table with the +2 combat alice has for this test. */
    const boosted: GameState = {
      ...fighting,
      meta: {
        ...fighting.meta,
        lastingModifiers: [
          { investigatorId: alice, value: 'combat', by: 2, until: 'test', sourceId: darkRitual },
        ],
      },
    };

    const defeated = stateAfter(context, boosted, { type: 'DefeatEnemy', enemyId: ghoul });

    const combat = (at: GameState) =>
      skillValues(context, at, requireInvestigator(at, alice)).combat;
    expect(combat(boosted)).toBe(4);
    expect(combat(defeated)).toBe(2);
    expect(defeated.pending).toEqual([]);
  });
});

describe('a fight set to a number for the rest of the game', () => {
  /** "Set the ghoul's fight to `setTo` for the remainder of the game", asked by the dark ritual. */
  const ghoulsFightIsSetTo = (setTo: number): Command => ({
    type: 'Modify',
    cardId: ghoul,
    value: 'fight',
    setTo,
    until: 'game',
    source: { cardId: darkRitual, window: 'revealed' },
  });

  it.each<{ changed: string; commands: readonly Command[]; fight: number }>([
    { changed: 'set to 0', commands: [ghoulsFightIsSetTo(0)], fight: 0 },
    { changed: 'set to 5', commands: [ghoulsFightIsSetTo(5)], fight: 5 },
    {
      changed: 'given +2 until the end of the round, then set to 0',
      commands: [ghoulGets(2, 'round'), ghoulsFightIsSetTo(0)],
      fight: 0,
    },
    {
      changed: 'set to 0, then given +2 until the end of the round',
      commands: [ghoulsFightIsSetTo(0), ghoulGets(2, 'round')],
      fight: 0,
    },
    {
      changed: 'set to 0, then set to 5',
      commands: [ghoulsFightIsSetTo(0), ghoulsFightIsSetTo(5)],
      fight: 5,
    },
  ])('makes the ghoul’s printed fight 3, $changed, a $fight', ({ commands, fight }) => {
    const { context, state } = aliceWithGhoul.start();

    const after = stateAfter(context, state, ...commands);

    expect(effectiveValue(context, after, requireCard(after.cards, ghoul), 'fight')).toBe(fight);
  });

  it('outlasts the round', () => {
    const table = PlayTable.start(aliceWithGhoul.withTurnOf(alice));
    table.play(ghoulsFightIsSetTo(0));

    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();

    expect(ghoulFight(table)).toBe(0);
  });

  it('ends with the ghoul leaving play, and sets nothing on it out of play', () => {
    const { context, state } = aliceWithGhoul.start();
    const discarded = stateAfter(context, state, ghoulsFightIsSetTo(0), {
      type: 'MoveCard',
      cardId: ghoul,
      to: { kind: 'encounterDiscard' },
    });

    const after = stateAfter(context, discarded, ghoulsFightIsSetTo(0));

    expect(discarded.meta.lastingModifiers).toBeUndefined();
    expect(after.meta.lastingModifiers).toBeUndefined();
  });
});

describe('modify', () => {
  it('names a card for a card value', () => {
    expect(modify(thatCard(), 'fight', -2, 'round')).toEqual({
      type: 'Modify',
      cardId: { ref: 'thatCard' },
      value: 'fight',
      by: -2,
      until: 'round',
    });
  });

  it('names an investigator for a skill', () => {
    expect(modify(you(), 'willpower', 2, 'test')).toEqual({
      type: 'Modify',
      investigatorId: { ref: 'windowInvestigator' },
      value: 'willpower',
      by: 2,
      until: 'test',
    });
  });
});
