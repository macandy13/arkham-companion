import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  atLocation,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  checkInvariants,
  decisionId,
  describeDecision,
  engagedWith,
  execute,
  instanceId,
  investigatorId,
  newGame,
  perInvestigator,
  playAreaOf,
  playerOrder,
  threatAreaOf,
  type BuiltGame,
  type Command,
  type GameState,
  type InvestigatorId,
  takeDamage,
  takeHorror,
} from './index';
import { answer, idsIn, investigatorOf, rejectionFrom, stateAfter, tokensOf } from '../test/utils';
import { heldTokens } from './tokens';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const carol = investigatorId('carol');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const aliceGhoul = instanceId('alice_ghoul');
const bobGhoul = instanceId('bob_ghoul');
const frozenInFear = instanceId('frozen_in_fear');
const aliceAlly = instanceId('alice_ally');

const hallCard = blankLocation('hall');
/** 2 health per investigator, so a ghoul with 1 damage is still in play. */
const ghoulCard = blankEnemy('ghoul', { health: perInvestigator(2), damage: 1, horror: 1 });
const frozenInFearCard = blankTreachery('frozen_in_fear');

const nextPhase: Command = { type: 'NextPhase' };
const startTurn = (investigator: InvestigatorId): Command => ({
  type: 'StartTurn',
  investigatorId: investigator,
});
const endTurn = (investigator: InvestigatorId): Command => ({
  type: 'EndTurn',
  investigatorId: investigator,
});
const resign = (investigator: InvestigatorId): Command => ({
  type: 'Resign',
  investigatorId: investigator,
});
const defeat = (investigator: InvestigatorId): Command => ({
  type: 'DefeatInvestigator',
  investigatorId: investigator,
});

/**
 * Hall - cellar. Alice (seat 0, the lead) and bob (seat 1) are in the hall,
 * carol (seat 2) in the cellar. Alice holds 2 clues, has a ghoul with 1 damage
 * engaged, Frozen in Fear with 1 doom in her threat area and an ally she
 * controls; bob has a ghoul engaged.
 */
const threeInvestigators = newGame()
  .withLocation(hall, hallCard)
  .withLocation(cellar, blankLocation('cellar'))
  .withConnection(hall, cellar)
  .withInvestigator(alice, { locationId: hall, tokens: { clue: 2 } })
  .withInvestigator(bob, { locationId: hall })
  .withInvestigator(carol, { locationId: cellar })
  .withCard(aliceGhoul, ghoulCard, engagedWith(alice), { tokens: { damage: 1 } })
  .withCard(bobGhoul, ghoulCard, engagedWith(bob))
  .withCard(frozenInFear, frozenInFearCard, threatAreaOf(alice), { tokens: { doom: 1 } })
  .withCard(aliceAlly, blankAsset('ally'), playAreaOf(alice));

/** Round 1's investigation phase with alice's turn in progress and her ghoul exhausted. */
function aliceTurn(): BuiltGame {
  const { context, state } = threeInvestigators.withTurnOf(alice).start();
  return {
    context,
    state: stateAfter(context, state, {
      type: 'ExhaustCard',
      cardId: aliceGhoul,
    }),
  };
}

describe('a weakness of an encounter set in alice’s threat area', () => {
  const poison = instanceId('poison');
  const encounterSetWeakness = blankTreachery('encounter_set_weakness', { weakness: true });

  it.each<{ how: string; leave: Command }>([
    { how: 'is defeated', leave: defeat(alice) },
    { how: 'resigns', leave: resign(alice) },
  ])(
    'leaves the game as alice $how, while her Frozen in Fear goes to the encounter discard',
    ({ leave }) => {
      const { context, state } = threeInvestigators
        .withCard(poison, encounterSetWeakness, threatAreaOf(alice))
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, leave);

      expect(after.cards[poison]?.zone).toEqual({ kind: 'outOfGame' });
      expect(idsIn(after, { kind: 'encounterDiscard' })).toEqual([frozenInFear]);
    },
  );
});

describe.each([
  ['is defeated by damage', takeDamage(8, alice)],
  ['is defeated by horror', takeHorror(6, alice)],
  ['is defeated by a card effect', defeat(alice)],
  ['resigns', resign(alice)],
])('an investigator who %s', (_, leave) => {
  const after = () => {
    const { context, state } = aliceTurn();
    return stateAfter(context, state, leave);
  };

  it('puts their clues on their location', () => {
    expect(heldTokens(investigatorOf(after(), alice), 'clue')).toBe(0);
    expect(after().cards[hall]?.tokens.clue).toBe(2);
  });

  it('leaves their enemy at the location, unengaged, with its damage and exhaustion', () => {
    const ghoul = after().cards[aliceGhoul];

    expect(ghoul?.zone).toEqual(atLocation(hall));
    expect(ghoul?.tokens).toEqual({ damage: 1 });
    expect(ghoul?.exhausted).toBe(true);
  });

  it('leaves the enemies of the others engaged', () => {
    expect(after().cards[bobGhoul]?.zone).toEqual(engagedWith(bob));
  });

  it('discards the cards in their threat area without their doom', () => {
    expect(idsIn(after(), { kind: 'encounterDiscard' })).toEqual([frozenInFear]);
    expect(after().cards[frozenInFear]?.tokens).toEqual({});
  });

  it('removes the cards they control from the game', () => {
    expect(after().cards[aliceAlly]?.zone).toEqual({ kind: 'outOfGame' });
  });

  it('ends their turn', () => {
    expect(after().meta.turn).toBeUndefined();
    expect(after().meta.turnsTaken).toEqual([alice]);
  });

  it('leaves a consistent state', () => {
    expect(checkInvariants(after())).toEqual([]);
  });
});

describe('an investigator who leaves', () => {
  it('is not waited for at the end of the investigation phase', () => {
    const { context, state } = aliceTurn();
    const bobDone = stateAfter(
      context,
      state,
      resign(alice),
      answer('newLeadInvestigator', bob),
      startTurn(bob),
      endTurn(bob),
      startTurn(carol),
      endTurn(carol),
    );

    expect(stateAfter(context, bobDone, nextPhase).meta.phase).toBe('enemy');
  });

  it('cannot start a turn', () => {
    const { context, state } = aliceTurn();
    const resigned = stateAfter(context, state, resign(alice), answer('newLeadInvestigator', bob));

    expect(rejectionFrom(context, resigned, startTurn(alice))).toEqual({
      code: 'investigatorNotActive',
      investigatorId: alice,
    });
  });

  it('keeps the clues of an investigator without a location with them', () => {
    const { context, state: unplaced } = newGame()
      .withLocation(hall, hallCard)
      .withInvestigator(alice, { tokens: { clue: 2 } })
      .withInvestigator(bob, { locationId: hall })
      .start();

    const defeated = stateAfter(context, unplaced, takeDamage(8, alice));

    expect(tokensOf(defeated, alice).clue).toBe(2);
    expect(defeated.cards[hall]?.tokens.clue).toBeUndefined();
  });

  it('discards the enemies of an investigator without a location, without their damage', () => {
    const unplacedGhoul = instanceId('unplaced_ghoul');
    const { context, state: unplaced } = newGame()
      .withLocation(hall, hallCard)
      .withInvestigator(alice)
      .withInvestigator(bob, { locationId: hall })
      .withCard(unplacedGhoul, ghoulCard, engagedWith(alice), { tokens: { damage: 1 } })
      .start();

    const defeated = stateAfter(context, unplaced, takeDamage(8, alice));

    expect(idsIn(defeated, { kind: 'encounterDiscard' })).toEqual([unplacedGhoul]);
    expect(defeated.cards[unplacedGhoul]?.tokens).toEqual({});
    expect(checkInvariants(defeated)).toEqual([]);
  });

  it('discards the cards attached to a threat-area card along with it', () => {
    const attachedFear = instanceId('attached_fear');
    const { context, state: withAttachment } = threeInvestigators
      .withCard(attachedFear, frozenInFearCard, attachedTo(frozenInFear), { tokens: { doom: 1 } })
      .withTurnOf(alice)
      .start();

    const resigned = stateAfter(context, withAttachment, resign(alice));

    expect(idsIn(resigned, { kind: 'encounterDiscard' })).toEqual([frozenInFear, attachedFear]);
    expect(resigned.cards[attachedFear]?.tokens).toEqual({});
    expect(checkInvariants(resigned)).toEqual([]);
  });

  it('is cleaned up the same way when an enemy attack defeats them', () => {
    const secondAliceGhoul = instanceId('second_alice_ghoul');
    const { context, state } = threeInvestigators
      .withCard(secondAliceGhoul, ghoulCard, engagedWith(alice))
      .start();
    const attackPhase = stateAfter(
      context,
      state,
      nextPhase,
      startTurn(alice),
      endTurn(alice),
      startTurn(bob),
      endTurn(bob),
      startTurn(carol),
      endTurn(carol),
      takeDamage(7, alice),
      nextPhase,
    );

    const defeated = stateAfter(
      context,
      attackPhase,
      answer(`enemyAttack:${aliceGhoul}:${alice}`, 'attack'),
    );

    expect(investigatorOf(defeated, alice).status).toBe('defeated');
    expect(defeated.cards[hall]?.tokens.clue).toBe(2);
    // Ready and left unengaged where bob stands, it engages him at once.
    expect(defeated.cards[secondAliceGhoul]?.zone).toEqual(engagedWith(bob));
    // The question about alice's second ghoul went with her; bob's own stays, and the group picks
    // a new lead first.
    expect(defeated.pending.map((decision) => decision.id)).toEqual([
      'newLeadInvestigator',
      `enemyAttack:${bobGhoul}:${bob}`,
    ]);
  });
});

describe('the lead investigator leaving', () => {
  it('asks the group for a new lead when several investigators remain', () => {
    const { context, state } = aliceTurn();
    const resigned = stateAfter(context, state, resign(alice));

    const [decision] = resigned.pending;

    expect(decision).toMatchObject({
      id: decisionId('newLeadInvestigator'),
      kind: 'chooseInvestigator',
      decider: { kind: 'group' },
    });
    expect(decision?.options.map((option) => option.target)).toEqual([bob, carol]);
    expect(resigned.meta.leadInvestigator).toBe(alice);
  });

  it('reads as a question about the lead investigator', () => {
    const { context, state } = aliceTurn();
    const resigned = stateAfter(context, state, resign(alice));

    expect(describeDecision(context, resigned, resigned.pending[0]!)).toBe(
      'Who becomes the lead investigator? bob / carol [chooseInvestigator]',
    );
  });

  it('makes the chosen investigator the lead, which player order follows', () => {
    const { context, state } = aliceTurn();
    const resigned = stateAfter(context, state, resign(alice));

    const chosen = stateAfter(context, resigned, answer('newLeadInvestigator', carol));

    expect(chosen.meta.leadInvestigator).toBe(carol);
    expect(chosen.pending).toEqual([]);
    expect(playerOrder(chosen).map((inv) => inv.id)).toEqual([carol, bob]);
  });

  it('asks about a defeated lead too', () => {
    const { context, state } = threeInvestigators.start();
    const defeated = stateAfter(context, state, takeHorror(6, alice));

    expect(defeated.pending.map((decision) => decision.id)).toEqual([
      decisionId('newLeadInvestigator'),
    ]);
  });

  it('makes the last remaining investigator the lead without asking', () => {
    const { context, state } = aliceTurn();
    const carolDefeatedFirst = stateAfter(context, state, takeDamage(8, carol));

    const bobAlone = stateAfter(context, carolDefeatedFirst, resign(alice));

    expect(bobAlone.pending).toEqual([]);
    expect(bobAlone.meta.leadInvestigator).toBe(bob);
  });

  describe('while the group still chooses, the enemy phase defeats bob too', () => {
    /**
     * The enemy phase with alice (the lead) and bob 1 damage from defeat, their ghouls about to
     * attack, carol and `others` in the cellar. Alice's attack defeats her, so the group is asked
     * for a new lead; bob's attack, answered next, defeats him.
     */
    const bothAttacked = (others: readonly InvestigatorId[]) => {
      const { context, state } = others
        .reduce(
          (game, other) => game.withInvestigator(other, { locationId: cellar }),
          threeInvestigators,
        )
        .start();
      const turns = [alice, bob, carol, ...others].flatMap((investigator) => [
        startTurn(investigator),
        endTurn(investigator),
      ]);
      const aliceDefeated = stateAfter(
        context,
        state,
        nextPhase,
        ...turns,
        takeDamage(7, alice),
        takeDamage(7, bob),
        nextPhase,
        answer(`enemyAttack:${aliceGhoul}:${alice}`, 'attack'),
      );
      return { context, aliceDefeated };
    };

    it('makes carol, the one left, the lead', () => {
      const { context, aliceDefeated } = bothAttacked([]);

      const bobDefeated = stateAfter(
        context,
        aliceDefeated,
        answer(`enemyAttack:${bobGhoul}:${bob}`, 'attack'),
      );

      expect(bobDefeated.pending.map((decision) => decision.id)).not.toContain(
        'newLeadInvestigator',
      );
      expect(bobDefeated.meta.leadInvestigator).toBe(carol);
    });

    it('asks again among carol and dave, who are still in', () => {
      const dave = investigatorId('dave');
      const { context, aliceDefeated } = bothAttacked([dave]);

      const bobDefeated = stateAfter(
        context,
        aliceDefeated,
        answer(`enemyAttack:${bobGhoul}:${bob}`, 'attack'),
      );

      const newLead = bobDefeated.pending.find(({ id }) => id === 'newLeadInvestigator');
      expect(newLead?.options.map((option) => option.target)).toEqual([carol, dave]);
    });
  });

  it('does not ask when another investigator leaves', () => {
    const { context, state } = threeInvestigators.start();
    const defeated = stateAfter(context, state, takeHorror(6, bob));

    expect(defeated.pending).toEqual([]);
    expect(defeated.meta.leadInvestigator).toBe(alice);
  });
});

describe('the last investigator leaving', () => {
  const lastInvestigator = (): BuiltGame => {
    const { context, state } = aliceTurn();
    return { context, state: stateAfter(context, state, takeDamage(8, bob), takeDamage(8, carol)) };
  };

  it('ends the scenario without a resolution', () => {
    const { context, state: last } = lastInvestigator();
    const { events, state } = execute(context, last, resign(alice));

    expect(events.at(-1)).toEqual({ type: 'ScenarioEnded' });
    expect(state.meta.resolution).toBeUndefined();
  });

  it('asks nobody for a new lead', () => {
    const { context, state } = lastInvestigator();

    expect(stateAfter(context, state, resign(alice)).pending).toEqual([]);
  });

  it('does not end the scenario while an investigator remains', () => {
    const { context, state } = aliceTurn();
    const { events } = execute(context, state, resign(alice));

    expect(events.map((event) => event.type)).not.toContain('ScenarioEnded');
  });

  it('rejects further play, but still takes a correction of the final board', () => {
    const { context, state } = lastInvestigator();
    const ended = stateAfter(context, state, resign(alice));
    const removeOneHallClue: Command = {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: hall, token: 'clue', delta: -1 },
    };
    const hallClues = (board: GameState) => board.cards[hall]?.tokens.clue ?? 0;

    expect(ended.meta.ended).toBe(true);
    expect(rejectionFrom(context, ended, nextPhase)).toEqual({
      code: 'scenarioEnded',
      command: 'NextPhase',
    });
    expect(hallClues(stateAfter(context, ended, removeOneHallClue))).toBe(hallClues(ended) - 1);
  });
});

describe('DefeatInvestigator', () => {
  it('records that a card effect defeated the investigator', () => {
    const { context, state } = aliceTurn();
    const { events } = execute(context, state, defeat(bob));

    expect(events[0]).toEqual({
      type: 'InvestigatorDefeated',
      investigatorId: bob,
      cause: 'cardEffect',
    });
  });

  it('defeats an investigator outside their turn and the investigation phase', () => {
    const { context, state } = threeInvestigators.start();
    const defeated = stateAfter(context, state, defeat(carol));

    expect(investigatorOf(defeated, carol).status).toBe('defeated');
  });

  it('rejects an investigator who already left', () => {
    const { context, state } = aliceTurn();
    const resigned = stateAfter(context, state, resign(alice), answer('newLeadInvestigator', bob));

    expect(rejectionFrom(context, resigned, defeat(alice))).toEqual({
      code: 'investigatorNotActive',
      investigatorId: alice,
    });
  });
});

describe('Resign', () => {
  it('rejects resigning outside the investigation phase', () => {
    const { context, state } = threeInvestigators.start();

    expect(rejectionFrom(context, state, resign(alice))).toEqual({
      code: 'wrongPhase',
      expected: 'investigation',
      actual: 'setup',
    });
  });

  it('rejects resigning when no turn is in progress', () => {
    const { context, state } = threeInvestigators.start();
    const investigation = stateAfter(context, state, nextPhase);

    expect(rejectionFrom(context, investigation, resign(alice))).toEqual({
      code: 'turnNotInProgress',
      investigatorId: alice,
    });
  });

  it("rejects resigning in someone else's turn", () => {
    const { context, state } = aliceTurn();

    expect(rejectionFrom(context, state, resign(bob))).toEqual({
      code: 'turnNotInProgress',
      investigatorId: bob,
      activeInvestigatorId: alice,
    });
  });

  it('rejects an investigator who already left', () => {
    const { context, state } = aliceTurn();
    const resigned = stateAfter(
      context,
      state,
      resign(alice),
      answer('newLeadInvestigator', bob),
      startTurn(bob),
    );

    expect(rejectionFrom(context, resigned, resign(alice))).toEqual({
      code: 'investigatorNotActive',
      investigatorId: alice,
    });
  });

  it('lets an effect resign Bob immediately outside the investigation phase', () => {
    const { context, state } = threeInvestigators.start();

    const after = stateAfter(context, state, {
      type: 'Resign',
      investigatorId: bob,
      immediately: true,
    });

    expect(after.investigators.find((inv) => inv.id === bob)?.status).toBe('resigned');
  });

  it('rejects an unknown investigator', () => {
    const { context, state } = aliceTurn();

    expect(rejectionFrom(context, state, resign(investigatorId('dave')))).toEqual({
      code: 'unknownInvestigator',
      investigatorId: investigatorId('dave'),
    });
  });
});

describe('SetLeadInvestigator', () => {
  const setLead = (investigator: InvestigatorId): Command => ({
    type: 'SetLeadInvestigator',
    investigatorId: investigator,
  });

  it('makes another active investigator the lead', () => {
    const { context, state } = threeInvestigators.start();
    const changed = stateAfter(context, state, setLead(bob));

    expect(changed.meta.leadInvestigator).toBe(bob);
  });

  it('rejects the investigator who already is the lead', () => {
    const { context, state } = threeInvestigators.start();

    expect(rejectionFrom(context, state, setLead(alice))).toEqual({
      code: 'alreadyLeadInvestigator',
      investigatorId: alice,
    });
  });

  it('rejects an investigator who left the scenario', () => {
    const { context, state } = threeInvestigators.start();
    const defeated = stateAfter(context, state, takeHorror(6, bob));

    expect(rejectionFrom(context, defeated, setLead(bob))).toEqual({
      code: 'investigatorNotActive',
      investigatorId: bob,
    });
  });
});
