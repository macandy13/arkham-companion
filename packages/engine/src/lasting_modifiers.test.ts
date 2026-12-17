import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  effectiveValue,
  encounterDeck,
  instanceId,
  investigatorId,
  modify,
  newGame,
  PlayTable,
  skillTest,
  skillValues,
  thatCard,
  whenRevealed,
  you,
  type Command,
  type Modify,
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
const ghoulGets = (by: number, until: Modify['until']): Command => ({
  type: 'Modify',
  cardId: ghoul,
  value: 'fight',
  by,
  until,
  source: { cardId: darkRitual, window: 'revealed' },
});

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
      until: 'turn',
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

  it('ends with the card leaving play, so the ghoul doesn’t bring it back', () => {
    const { context, state } = aliceWithGhoul.start();
    const weakened = stateAfter(context, state, ghoulGets(-2, 'round'));

    const after = stateAfter(context, weakened, {
      type: 'MoveCard',
      cardId: ghoul,
      to: { kind: 'encounterDiscard' },
    });

    expect(after.meta.lastingModifiers).toBeUndefined();
  });
});

describe('how long a lasting modifier lasts', () => {
  /** Alice's turn in round 1 with the ghoul at -2 fight until `until`. */
  const ghoulWeakenedUntil = (until: Modify['until']) => {
    const table = PlayTable.start(aliceWithGhoul);
    table.nextPhase();
    table.startTurn(alice);
    table.play(ghoulGets(-2, until));
    return table;
  };
  const ghoulFight = (table: PlayTable) =>
    effectiveValue(table.ctx, table.state, requireCard(table.state.cards, ghoul), 'fight');

  it.each<{ until: Modify['until']; afterTurn: number }>([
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

  it('gives a card -2 fight with a card reference', () => {
    expect(modify(thatCard(), 'fight', -2, 'round')).toEqual({
      type: 'Modify',
      cardId: { ref: 'thatCard' },
      value: 'fight',
      by: -2,
      until: 'round',
    });
  });
});
