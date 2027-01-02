import { describe, expect, it } from 'vitest';
import {
  resolutionId,
  blankAct,
  attachedTo,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  boardView,
  cardCode,
  checkInvariants,
  decisionId,
  doomInPlay,
  doomTowards,
  isInPlay,
  endScenario,
  engagedWith,
  execute,
  apply,
  fixed,
  instanceId,
  investigatorId,
  leadDecides,
  newGame,
  onlyCopy,
  nextToDeck,
  perInvestigator,
  whenAdvanced,
  whenTokensOnSelf,
  type ClueSpend,
  type Command,
  type EngineContext,
  type StageDeck,
  type Event,
  type GameState,
  type InstanceId,
  type UseCardAction,
  placeDoomOnAgenda,
  trait,
  atLocation,
  setAside,
  PlayTable,
  removeTokens,
  placeDoomOn,
  placeCluesOn,
  takeDamage,
  threatAreaOf,
} from './index';
import { agendaThreshold } from './doom';
import { handleMoveTokens } from './handle_tokens';
import { cardsInZone, requireCard } from './lookup';
import { answer, rejectionFrom, stateAfter, tokensOf } from '../test/utils';
import { heldTokens } from './tokens';

const hall = instanceId('hall');
const ghoul = instanceId('ghoul');
const deckTreachery = instanceId('deckTreachery');
const agenda1 = instanceId('agenda1');
const agenda2 = instanceId('agenda2');
const act1 = instanceId('act1');
const act2 = instanceId('act2');
const alice = investigatorId('alice');
const bob = investigatorId('bob');

/** The first agenda advances at 3 doom, the second (and last) at 5. */
const firstAgendaCard = blankAgenda('first_agenda', fixed(3));
const secondAgendaCard = blankAgenda('second_agenda', fixed(5), { stage: { number: 2 } });
/** The first act advances for 2 clues per investigator, the second (and last) for 3 per investigator. */
const firstActCard = blankAct('first_act', {
  advance: { kind: 'spendClues', clues: perInvestigator(2) },
});
const secondActCard = blankAct('second_act', {
  stage: { number: 2 },
  advance: { kind: 'spendClues', clues: perInvestigator(3) },
});
const hallCard = blankLocation('hall');
const ghoulCard = blankEnemy('ghoul');
const treacheryCard = blankTreachery('treachery');

/**
 * Agenda 1 then agenda 2, act 1 then act 2, the hall, a ghoul engaged with
 * alice (so a second investigator at the hall causes no engagement decision)
 * and a treachery in the encounter deck; without investigators.
 */
const doomTable = newGame()
  .withAgenda(agenda1, firstAgendaCard)
  .withAgenda(agenda2, secondAgendaCard)
  .withAct(act1, firstActCard)
  .withAct(act2, secondActCard)
  .withLocation(hall, hallCard, { revealed: true })
  .withCard(ghoul, ghoulCard, engagedWith(alice), { faceUp: true })
  .withCard(deckTreachery, treacheryCard, { kind: 'encounterDeck' });

/** The doom table with alice (seat 0) alone in the hall. */
const aliceAlone = doomTable.withInvestigator(alice, { locationId: hall });

/** The doom table with alice (seat 0) and bob (seat 1) in the hall. */
const aliceAndBob = aliceAlone.withInvestigator(bob, { locationId: hall });

function eventsOf(context: EngineContext, state: GameState, command: Command): Event[] {
  return execute(context, state, command).events;
}

describe('starting the scenario', () => {
  it('makes the top card of each deck current', () => {
    const { state } = aliceAlone.start();

    expect(state.agenda.current).toBe(agenda1);
    expect(state.act.current).toBe(act1);
  });
});

describe('placing doom (MoveTokens from the pool)', () => {
  const { context, state } = aliceAndBob.start();

  it('puts doom on the current agenda by default', () => {
    const next = stateAfter(context, state, placeDoomOnAgenda(2));

    expect(next.cards[agenda1]!.tokens.doom).toBe(2);
    expect(checkInvariants(next)).toEqual([]);
  });

  it('puts doom on another card in play', () => {
    const next = stateAfter(context, state, placeDoomOn(ghoul, 1));

    expect(next.cards[ghoul]!.tokens.doom).toBe(1);
  });

  it.each([
    { name: 'a treachery in the encounter deck', cardId: deckTreachery },
    { name: 'the agenda still waiting in the deck', cardId: agenda2 },
  ])('places no doom on $name, which is not in play', ({ cardId }) => {
    const { events } = execute(context, state, placeDoomOn(cardId, 1));

    expect(events).toEqual([]);
  });

  it('rejects an unknown card', () => {
    const missing = instanceId('missing');

    expect(rejectionFrom(context, state, placeDoomOn(missing, 1))).toEqual({
      code: 'unknownCard',
      cardId: missing,
    });
  });

  it('rejects a zero or fractional amount', () => {
    expect(rejectionFrom(context, state, placeDoomOnAgenda(0)).code).toBe('invalidTokenDelta');
    expect(rejectionFrom(context, state, placeDoomOnAgenda(1.5)).code).toBe('invalidTokenDelta');
  });

  it('rejects doom once the last agenda has ended the scenario', () => {
    const ended = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda', resolution: resolutionId('R1') },
    );

    expect(rejectionFrom(context, ended, placeDoomOnAgenda(1))).toEqual({
      code: 'scenarioEnded',
      command: 'MoveTokens',
    });
  });
});

/** Doom summed the long way: the current agenda, the hall and ghoul in play, then the counters. */
function expectedDoom(state: GameState): number {
  const onCard = (id: typeof hall): number => state.cards[id]!.tokens.doom ?? 0;
  const agenda = state.agenda.current === undefined ? 0 : onCard(state.agenda.current);
  const counters = state.investigators.reduce((sum, inv) => sum + heldTokens(inv, 'doom'), 0);
  return agenda + onCard(hall) + onCard(ghoul) + counters;
}

const placeDoom = (cardId: typeof hall | undefined, amount: number): Command =>
  cardId === undefined ? placeDoomOnAgenda(amount) : placeDoomOn(cardId, amount);
const playerCardDoom = (investigator: typeof alice, delta: number): Command => ({
  type: 'AdjustInvestigator',
  investigatorId: investigator,
  token: 'doom',
  delta,
});
const manualDoom = (cardId: typeof hall, delta: number): Command => ({
  type: 'ManualAdjust',
  adjustment: { kind: 'tokens', cardId, token: 'doom', delta },
});

describe('placing clues (MoveTokens from the pool)', () => {
  const { context, state } = doomTable
    .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
    .start();

  it('puts clues from the pool on the current act, not alice’s', () => {
    const next = stateAfter(context, state, placeCluesOn(act1, 1));

    expect(next.cards[act1]!.tokens.clue).toBe(1);
    expect(tokensOf(next, alice).clue).toBe(1);
  });

  it('puts 2 clues per investigator on the current act for alice alone', () => {
    const next = stateAfter(context, state, placeCluesOn(act1, perInvestigator(2)));

    expect(next.cards[act1]!.tokens.clue).toBe(2);
  });

  it('places no clues on the act still waiting in the deck', () => {
    const { events } = execute(context, state, placeCluesOn(act2, 1));

    expect(events).toEqual([]);
  });

  it.each([
    {
      move: { token: 'clue', amount: 0, from: 'pool', to: { card: act1 } },
      code: 'invalidTokenDelta',
    },
    {
      move: { token: 'clue', amount: 'all', from: 'pool', to: { card: act1 } },
      code: 'invalidTokenMove',
    },
    {
      move: { token: 'clue', amount: 1, from: 'pool', to: 'pool' },
      code: 'invalidTokenMove',
    },
  ] as const)('rejects card data that moves $move.amount $move.token: $code', ({ move, code }) => {
    expect(rejectionFrom(context, state, { type: 'MoveTokens', ...move }).code).toBe(code);
  });
});

describe('placing clues up to a count', () => {
  it.each([
    { held: 1, placed: 3 },
    { held: 4, placed: 0 },
    { held: 5, placed: 0 },
  ])(
    'tops the act up to 2 clues per investigator for alice and bob: holding $held, it gets $placed',
    ({ held, placed }) => {
      const { context, state } = aliceAndBob.start();
      const holding = stateAfter(context, state, {
        type: 'ManualAdjust',
        adjustment: { kind: 'tokens', cardId: act1, token: 'clue', delta: held },
      });

      const next = stateAfter(context, holding, placeCluesOn(act1, { upTo: perInvestigator(2) }));

      expect(next.cards[act1]!.tokens.clue).toBe(held + placed);
    },
  );
});

describe('doom total invariant', () => {
  it.each<{ name: string; commands: Command[]; total: number }>([
    { name: 'nothing placed', commands: [], total: 0 },
    { name: 'doom on the agenda only', commands: [placeDoom(undefined, 2)], total: 2 },
    {
      name: 'agenda, hall, ghoul and both counters',
      commands: [
        placeDoom(undefined, 1),
        placeDoom(hall, 2),
        placeDoom(ghoul, 3),
        playerCardDoom(alice, 1),
        playerCardDoom(bob, 2),
      ],
      total: 9,
    },
    {
      name: 'doom removed again',
      commands: [
        placeDoom(ghoul, 3),
        manualDoom(ghoul, -2),
        playerCardDoom(alice, 2),
        playerCardDoom(alice, -2),
      ],
      total: 1,
    },
    {
      name: 'manual doom on the waiting agenda and the encounter deck is not counted',
      commands: [manualDoom(agenda2, 2), manualDoom(deckTreachery, 3), placeDoom(ghoul, 1)],
      total: 1,
    },
    {
      name: 'an advancing agenda clears all doom',
      commands: [
        placeDoom(undefined, 1),
        placeDoom(hall, 2),
        playerCardDoom(bob, 2),
        { type: 'Advance', deck: 'agenda' },
        placeDoom(undefined, 1),
      ],
      total: 1,
    },
  ])('equals agenda, cards in play and counters after $name', ({ commands, total }) => {
    const { context, state: started } = aliceAndBob.start();
    const state = stateAfter(context, started, ...commands);

    expect(doomInPlay(state)).toBe(total);
    expect(doomInPlay(state)).toBe(expectedDoom(state));
    expect(checkInvariants(state)).toEqual([]);
  });
});

describe('doom total', () => {
  it('adds agenda, other cards in play and investigators player-card doom', () => {
    const { context, state: started } = aliceAndBob.start();

    const state = stateAfter(context, started, placeDoomOnAgenda(1), placeDoomOn(ghoul, 1), {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'doom',
      delta: 2,
    });

    expect(doomInPlay(state)).toBe(4);
  });

  it('counts the doom on tough_crowd, in play next to the agenda deck', () => {
    const { state } = aliceAlone
      .withCard(instanceId('tough_crowd'), blankTreachery('tough_crowd'), nextToDeck('agenda'), {
        tokens: { doom: 2 },
      })
      .start();

    expect(doomInPlay(state)).toBe(2);
  });

  it('ignores doom on cards outside play', () => {
    const { context, state: started } = aliceAlone.start();
    const state = stateAfter(
      context,
      started,
      {
        type: 'ManualAdjust',
        adjustment: { kind: 'tokens', cardId: deckTreachery, token: 'doom', delta: 2 },
      },
      {
        type: 'ManualAdjust',
        adjustment: { kind: 'tokens', cardId: agenda2, token: 'doom', delta: 2 },
      },
    );

    expect(doomInPlay(state)).toBe(0);
  });

  it('ignores the player-card doom of a defeated investigator', () => {
    const { context, state: started } = doomTable
      .withInvestigator(alice, { locationId: hall, health: 1 })
      .start();
    const state = stateAfter(
      context,
      started,
      { type: 'AdjustInvestigator', investigatorId: alice, token: 'doom', delta: 2 },
      takeDamage(1, alice),
    );

    expect(doomInPlay(state)).toBe(0);
  });
});

describe('a modified doom threshold', () => {
  const delay = instanceId('delay');
  /** A treachery: "The current agenda gets +1 doom threshold." */
  const delayCard = blankTreachery('delay', {
    modifiers: [{ value: 'doomThreshold', of: 'currentAgenda', by: 1 }],
  });
  /** Alice alone with the delay in her threat area; the first agenda advances at 3 doom. */
  const delayed = aliceAlone.withCard(delay, delayCard, threatAreaOf(alice));

  it.each([
    { doom: 3, asked: false },
    { doom: 4, asked: true },
  ])('asks to advance the first agenda (3 + 1) at $doom doom: $asked', ({ doom, asked }) => {
    const { context, state } = delayed.start();

    const next = stateAfter(context, state, placeDoomOnAgenda(doom), {
      type: 'CheckDoomThreshold',
    });

    expect(next.pending.length > 0).toBe(asked);
  });

  it('shows the first agenda’s threshold as 4', () => {
    const { context, state } = delayed.start();

    expect(boardView(context, state).agenda?.threshold).toBe(4);
  });

  it('adds +1 after scaling: an agenda printing 2 per investigator needs 5 doom for alice and bob', () => {
    const { context, state } = newGame()
      .withAgenda(agenda1, blankAgenda('scaled_agenda', perInvestigator(2)))
      .withLocation(hall, hallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(delay, delayCard, threatAreaOf(alice))
      .start();

    expect(agendaThreshold(context, state, requireCard(state.cards, agenda1))).toBe(5);
  });

  it('never goes below 0: the first agenda (3) with -5', () => {
    const { context, state } = aliceAlone
      .withCard(
        delay,
        blankTreachery('delay', {
          modifiers: [{ value: 'doomThreshold', of: 'currentAgenda', by: -5 }],
        }),
        threatAreaOf(alice),
      )
      .start();

    expect(agendaThreshold(context, state, requireCard(state.cards, agenda1))).toBe(0);
  });

  it('raises the threshold of each current agenda when two agenda decks are in play: 3 + 1 and 5 + 1', () => {
    const otherAgenda = instanceId('other_agenda');
    const { context, state } = aliceAlone
      .withAgenda(otherAgenda, blankAgenda('other_agenda', fixed(5)), 2)
      .withCard(delay, delayCard, threatAreaOf(alice))
      .start();

    expect(
      [agenda1, otherAgenda].map((id) =>
        agendaThreshold(context, state, requireCard(state.cards, id)),
      ),
    ).toEqual([4, 6]);
  });

  it('lowers only the threshold of the agenda a card is attached to, of two in play: 3 - 1 and 5', () => {
    const otherAgenda = instanceId('other_agenda');
    const { context, state } = aliceAlone
      .withAgenda(otherAgenda, blankAgenda('other_agenda', fixed(5)), 2)
      .withCard(
        instanceId('plot'),
        blankTreachery('plot', {
          modifiers: [{ value: 'doomThreshold', of: 'host', by: -1 }],
        }),
        attachedTo(agenda1),
      )
      .start();

    expect(
      [agenda1, otherAgenda].map((id) =>
        agendaThreshold(context, state, requireCard(state.cards, id)),
      ),
    ).toEqual([2, 5]);
  });

  it('raises the second agenda’s threshold once it is current: 5 + 1', () => {
    const { context, state } = delayed.start();

    const advanced = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(boardView(context, advanced).agenda?.threshold).toBe(6);
  });
});

describe('threshold check', () => {
  const { context, state } = aliceAlone.start();

  it('stays silent below the threshold', () => {
    const next = stateAfter(context, state, placeDoomOnAgenda(2), { type: 'CheckDoomThreshold' });

    expect(next.pending).toEqual([]);
  });

  it('does not ask when doom reaches the threshold outside a check', () => {
    const next = stateAfter(context, state, placeDoomOnAgenda(3));

    expect(next.pending).toEqual([]);
  });

  it('asks to advance the agenda when a check finds the threshold reached', () => {
    const next = stateAfter(context, state, placeDoomOnAgenda(3), { type: 'CheckDoomThreshold' });

    expect(next.pending).toEqual([
      {
        id: 'advanceAgenda:agenda1',
        kind: 'confirm',
        subject: agenda1,
        prompt: 'decision.advanceAgenda',
        decider: { kind: 'group' },
        options: [
          {
            id: 'yes',
            label: 'decision.yes',
            target: agenda1,
            commands: [{ type: 'Advance', deck: 'agenda' }],
          },
          { id: 'no', label: 'decision.no', commands: [] },
          {
            id: 'held',
            label: 'decision.agendaHeld',
            commands: [{ type: 'HoldAgendaAdvance', until: 'phase' }],
          },
        ],
      },
    ]);
    expect(next.cards[agenda1]!.faceUp).toBe(true);
  });

  it('counts doom on other cards and player cards towards the threshold', () => {
    const next = stateAfter(
      context,
      state,
      placeDoomOn(ghoul, 2),
      { type: 'AdjustInvestigator', investigatorId: alice, token: 'doom', delta: 1 },
      { type: 'CheckDoomThreshold' },
    );

    expect(next.pending.map((d) => d.kind)).toEqual(['confirm']);
  });

  it('rejects more doom while the question is open', () => {
    const asked = stateAfter(context, state, placeDoomOnAgenda(3), { type: 'CheckDoomThreshold' });

    const rejection = rejectionFrom(context, asked, placeDoomOnAgenda(1));

    expect(rejection).toEqual({
      code: 'decisionPending',
      decisionId: decisionId('advanceAgenda:agenda1'),
    });
  });

  it('asks again at the next check after the question was declined', () => {
    const declined = stateAfter(
      context,
      state,
      placeDoomOnAgenda(3),
      { type: 'CheckDoomThreshold' },
      answer('advanceAgenda:agenda1', 'no'),
    );

    const next = stateAfter(context, declined, { type: 'CheckDoomThreshold' });

    expect(declined.pending).toEqual([]);
    expect(next.pending.map((d) => d.id)).toEqual(['advanceAgenda:agenda1']);
  });

  it('asks nothing more this phase once a card holds the advance (Mystifying Song)', () => {
    const held = stateAfter(
      context,
      state,
      placeDoomOnAgenda(3),
      { type: 'CheckDoomThreshold' },
      answer('advanceAgenda:agenda1', 'held'),
    );

    const next = stateAfter(context, held, { type: 'CheckDoomThreshold' });

    expect(next.pending).toEqual([]);
    expect(next.agenda.current).toBe(agenda1);
  });

  it('still advances the agenda by a card effect while the advance by doom is held', () => {
    const held = stateAfter(
      context,
      state,
      placeDoomOnAgenda(3),
      { type: 'CheckDoomThreshold' },
      answer('advanceAgenda:agenda1', 'held'),
    );

    const next = stateAfter(context, held, { type: 'Advance', deck: 'agenda' });

    expect(next.agenda.current).toBe(agenda2);
  });

  it('asks again at the first check after the phase the advance was held in', () => {
    const held = stateAfter(
      context,
      state,
      placeDoomOnAgenda(3),
      { type: 'CheckDoomThreshold' },
      answer('advanceAgenda:agenda1', 'held'),
    );

    const next = stateAfter(context, held, { type: 'NextPhase' }, { type: 'CheckDoomThreshold' });

    expect(next.pending.map((d) => d.id)).toEqual(['advanceAgenda:agenda1']);
  });

  it('advances the agenda when the question is answered yes', () => {
    const asked = stateAfter(context, state, placeDoomOnAgenda(3), { type: 'CheckDoomThreshold' });

    const next = stateAfter(context, asked, answer('advanceAgenda:agenda1', 'yes'));

    expect(next.pending).toEqual([]);
    expect(next.agenda.current).toBe(agenda2);
  });

  it('leaves the agenda alone when the question is answered no', () => {
    const asked = stateAfter(context, state, placeDoomOnAgenda(3), { type: 'CheckDoomThreshold' });

    const next = stateAfter(context, asked, answer('advanceAgenda:agenda1', 'no'));

    expect(next.pending).toEqual([]);
    expect(next.agenda.current).toBe(agenda1);
  });

  it('removes player-card doom without asking', () => {
    const withDoom = stateAfter(context, state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'doom',
      delta: 2,
    });

    const events = eventsOf(context, withDoom, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'doom',
      delta: -1,
    });

    expect(events.map((e) => e.type)).toEqual(['TokensChanged']);
  });

  it('rejects player-card doom below zero', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'AdjustInvestigator',
        investigatorId: alice,
        token: 'doom',
        delta: -1,
      }).code,
    ).toBe('tooFewTokens');
  });
});

describe('an agenda that hands the doom its reverse side places on to the next agenda', () => {
  /** "Place 1 doom on agenda 2a as it is revealed" (Threads of Fate's Three Fates). */
  const handingAgendaCard = blankAgenda('handing_agenda', fixed(3), {
    onAdvance: { passesOn: ['doom'] },
    abilities: [whenAdvanced(placeDoomOnAgenda(1))],
  });

  it('puts 1 doom on agenda 2, not the 3 that made agenda 1 advance', () => {
    const { context, state } = newGame()
      .withAgenda(agenda1, handingAgendaCard)
      .withAgenda(agenda2, secondAgendaCard)
      .withLocation(hall, hallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();
    const doomed = stateAfter(context, state, placeDoomOnAgenda(3));

    const next = stateAfter(context, doomed, { type: 'Advance', deck: 'agenda' });

    expect(next.agenda.current).toBe(agenda2);
    expect(next.cards[agenda2]!.tokens.doom).toBe(1);
  });
});

describe('Advance the agenda', () => {
  const { context, state: started } = aliceAlone.start();
  const state = stateAfter(context, started, placeDoomOnAgenda(2), placeDoomOn(ghoul, 1), {
    type: 'AdjustInvestigator',
    investigatorId: alice,
    token: 'doom',
    delta: 1,
  });

  it('flips the agenda, removes it from the game and makes the next one current', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(next.agenda.current).toBe(agenda2);
    expect(next.cards[agenda1]!.faceUp).toBe(false);
    expect(next.cards[agenda1]!.zone).toEqual({ kind: 'outOfGame' });
    expect(checkInvariants(next)).toEqual([]);
  });

  it('removes all doom in play', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(doomInPlay(next)).toBe(0);
    expect(next.cards[ghoul]!.tokens.doom).toBeUndefined();
    expect(tokensOf(next, alice).doom).toBe(0);
  });

  it('drops the pending question about the old agenda', () => {
    const asked = stateAfter(context, state, { type: 'CheckDoomThreshold' });

    const next = apply(asked, { type: 'AgendaAdvanced', cardId: agenda1 });

    expect(asked.pending).toHaveLength(1);
    expect(next.pending).toEqual([]);
  });

  it('does not end the scenario while another agenda follows', () => {
    const events = eventsOf(context, state, { type: 'Advance', deck: 'agenda' });

    expect(events.map((e) => e.type)).not.toContain('ScenarioEnded');
  });

  it('ends the scenario with the resolution when the last agenda advances', () => {
    const lastAgenda = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    const ended = execute(context, lastAgenda, {
      type: 'Advance',
      deck: 'agenda',
      resolution: resolutionId('R1'),
    });

    expect(ended.events.at(-1)).toEqual({ type: 'ScenarioEnded', resolution: resolutionId('R1') });
    expect(ended.state.meta.resolution).toBe('R1');
    expect(ended.state.agenda.current).toBeUndefined();
  });

  it('rejects advancing the last agenda without a resolution', () => {
    const lastAgenda = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(rejectionFrom(context, lastAgenda, { type: 'Advance', deck: 'agenda' })).toEqual({
      code: 'resolutionRequired',
      deck: 'agenda',
    });
  });

  it('rejects a resolution while another agenda follows', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'Advance',
        deck: 'agenda',
        resolution: resolutionId('R1'),
      }),
    ).toEqual({
      code: 'unexpectedResolution',
      deck: 'agenda',
    });
  });
});

describe('Advance an agenda that leaves the doom on locations (The Doom of Eztli)', () => {
  const keepingAgenda = blankAgenda('keeping_agenda', fixed(3), {
    onAdvance: { keepsDoomOn: ['location'] },
  });
  const { context, state: started } = newGame()
    .withAgenda(agenda1, keepingAgenda)
    .withAgenda(agenda2, secondAgendaCard)
    .withLocation(hall, hallCard, { revealed: true })
    .withCard(ghoul, ghoulCard, engagedWith(alice), { faceUp: true })
    .withInvestigator(alice, { locationId: hall })
    .start();
  const state = stateAfter(context, started, placeDoomOn(hall, 2), placeDoomOn(ghoul, 1));

  it('keeps the 2 doom on the hall and removes the ghoul’s', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(next.cards[hall]!.tokens.doom).toBe(2);
    expect(next.cards[ghoul]!.tokens.doom).toBeUndefined();
  });
});

describe('Advance a last agenda after which the scenario goes on (The Final Countdown)', () => {
  const azathoth = instanceId('azathoth');
  const finalAgenda = blankAgenda('final_countdown', fixed(8), {
    goesOnWithoutAgenda: { doomOn: cardCode('azathoth') },
  });
  const { context, state } = newGame()
    .withAgenda(agenda1, finalAgenda)
    .withCard(azathoth, blankEnemy('azathoth'), nextToDeck('agenda'), { faceUp: true })
    .withLocation(hall, hallCard, { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .start();

  it('leaves no agenda and ends nothing as it advances', () => {
    const { events, state: after } = execute(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.agenda.current).toBeUndefined();
    expect(events.map((event) => event.type)).not.toContain('ScenarioEnded');
  });

  it('places the doom for the current agenda on Azathoth from then on', () => {
    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      placeDoomOnAgenda(1),
    );

    expect(after.cards[azathoth]!.tokens.doom).toBe(1);
  });
});

describe('All doom in play counts as on Azathoth after The Final Countdown', () => {
  const azathoth = instanceId('azathoth');
  const finalCountdown = blankAgenda('final_countdown', fixed(8), {
    goesOnWithoutAgenda: { doomOn: cardCode('azathoth') },
  });
  /** "If there is 10 or more doom on Azathoth: (→R1)." */
  const azathothCard = blankEnemy('azathoth', {
    abilities: [whenTokensOnSelf('doom', fixed(10), endScenario(resolutionId('R1')))],
  });
  const { context, state: started } = newGame()
    .withAgenda(agenda1, finalCountdown)
    .withCard(azathoth, azathothCard, nextToDeck('agenda'), { faceUp: true })
    .withLocation(hall, hallCard, { revealed: true })
    .withCard(ghoul, ghoulCard, engagedWith(alice), { faceUp: true })
    .withInvestigator(alice, { locationId: hall })
    .start();

  it('ends the game once doom on the ghoul brings all doom in play to 10', () => {
    const state = stateAfter(
      context,
      started,
      { type: 'Advance', deck: 'agenda' },
      placeDoomOn(azathoth, 9),
      placeDoomOn(ghoul, 1),
    );

    expect(state.meta.resolution).toBe(resolutionId('R1'));
  });

  it('goes on while all doom in play is 9', () => {
    const state = stateAfter(
      context,
      started,
      { type: 'Advance', deck: 'agenda' },
      placeDoomOn(azathoth, 8),
      placeDoomOn(ghoul, 1),
    );

    expect(state.meta.resolution).toBeUndefined();
  });

  it('ends the game once doom on alice brings all doom in play to 10', () => {
    const state = stateAfter(
      context,
      started,
      { type: 'Advance', deck: 'agenda' },
      placeDoomOn(azathoth, 9),
      { type: 'MoveTokens', token: 'doom', amount: 1, from: 'pool', to: { investigator: alice } },
    );

    expect(state.meta.resolution).toBe(resolutionId('R1'));
  });

  it('ends the game as The Final Countdown advances with 10 doom in play already', () => {
    const keepingCountdown = blankAgenda('keeping_countdown', fixed(8), {
      onAdvance: { keepsDoomOn: ['enemy'] },
      goesOnWithoutAgenda: { doomOn: cardCode('azathoth') },
    });
    const { context: keeping, state: before } = newGame()
      .withAgenda(agenda1, keepingCountdown)
      .withCard(azathoth, azathothCard, nextToDeck('agenda'), { faceUp: true })
      .withLocation(hall, hallCard, { revealed: true })
      .withCard(ghoul, ghoulCard, engagedWith(alice), { faceUp: true })
      .withInvestigator(alice, { locationId: hall })
      .start();
    const doomed = stateAfter(keeping, before, placeDoomOn(azathoth, 9), placeDoomOn(ghoul, 1));

    const state = stateAfter(keeping, doomed, { type: 'Advance', deck: 'agenda' });

    expect(state.meta.resolution).toBe(resolutionId('R1'));
  });

  it('counts only the doom on Azathoth while an agenda is current', () => {
    const state = stateAfter(context, started, placeDoomOn(azathoth, 9), placeDoomOn(ghoul, 1));

    expect(state.meta.resolution).toBeUndefined();
  });
});

describe('Advance an agenda that leaves the doom on enemies (Before the Black Throne)', () => {
  const keepingAgenda = blankAgenda('keeping_agenda', fixed(3), {
    onAdvance: { keepsDoomOn: ['enemy'] },
  });
  const { context, state: started } = newGame()
    .withAgenda(agenda1, keepingAgenda)
    .withAgenda(agenda2, secondAgendaCard)
    .withLocation(hall, hallCard, { revealed: true })
    .withCard(ghoul, ghoulCard, engagedWith(alice), { faceUp: true })
    .withInvestigator(alice, { locationId: hall })
    .start();
  const state = stateAfter(context, started, placeDoomOn(hall, 2), placeDoomOn(ghoul, 1));

  it('keeps the ghoul’s 1 doom and removes the 2 on the hall', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(next.cards[ghoul]!.tokens.doom).toBe(1);
    expect(next.cards[hall]!.tokens.doom).toBeUndefined();
  });
});

describe('Advance the act', () => {
  const { context, state } = doomTable
    .withInvestigator(alice, { locationId: hall, tokens: { clue: 3 } })
    .withInvestigator(bob, { locationId: hall, tokens: { clue: 2 } })
    .withTurnOf(alice)
    .start();
  /** Alice takes the first act's spend-clues action, the investigators paying `spend`. */
  const spendOnFirstAct = (spend: ClueSpend[]): UseCardAction => ({
    type: 'UseCardAction',
    investigatorId: alice,
    cardId: act1,
    action: 0,
    spend,
  });

  it('charges the clues per investigator and makes the next act current', () => {
    const next = stateAfter(
      context,
      state,
      spendOnFirstAct([
        { investigatorId: alice, amount: 3 },
        { investigatorId: bob, amount: 1 },
      ]),
    );

    expect(next.investigators.map((inv) => heldTokens(inv, 'clue'))).toEqual([0, 1]);
    expect(next.act.current).toBe(act2);
    expect(next.cards[act1]!.zone).toEqual({ kind: 'outOfGame' });
    expect(next.cards[act1]!.faceUp).toBe(false);
    expect(checkInvariants(next)).toEqual([]);
  });

  it('keeps doom in play when an act advances', () => {
    const withDoom = stateAfter(context, state, placeDoomOnAgenda(1));

    const next = stateAfter(context, withDoom, { type: 'Advance', deck: 'act' });

    expect(doomInPlay(next)).toBe(1);
  });

  it('does not count clues on the act towards its cost, and removes them as it advances', () => {
    const oneOnTheAct = stateAfter(context, state, {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: act1, token: 'clue', delta: 1 },
    });

    expect(
      rejectionFrom(context, oneOnTheAct, spendOnFirstAct([{ investigatorId: alice, amount: 3 }])),
    ).toEqual({ code: 'wrongClueTotal', required: 4, spent: 3 });
    expect(
      stateAfter(context, oneOnTheAct, { type: 'Advance', deck: 'act' }).cards[act1]!.tokens.clue,
    ).toBeUndefined();
  });

  it('rejects paying more clues than the investigator has', () => {
    expect(
      rejectionFrom(context, state, spendOnFirstAct([{ investigatorId: bob, amount: 4 }])),
    ).toEqual({
      code: 'tooFewTokens',
      investigatorId: bob,
      token: 'clue',
      held: 2,
      delta: -4,
    });
  });

  it('rejects the same investigator paying twice', () => {
    expect(
      rejectionFrom(
        context,
        state,
        spendOnFirstAct([
          { investigatorId: alice, amount: 2 },
          { investigatorId: alice, amount: 2 },
        ]),
      ).code,
    ).toBe('duplicateInvestigator');
  });

  it('rejects a payment of zero clues', () => {
    expect(
      rejectionFrom(
        context,
        state,
        spendOnFirstAct([
          { investigatorId: alice, amount: 0 },
          { investigatorId: bob, amount: 2 },
        ]),
      ).code,
    ).toBe('invalidTokenDelta');
  });

  it('keeps the starting player count after bob is defeated, so alice alone cannot pay', () => {
    const defeated = stateAfter(context, state, takeDamage(8, bob));

    expect(
      rejectionFrom(context, defeated, spendOnFirstAct([{ investigatorId: alice, amount: 3 }]))
        .code,
    ).toBe('cardActionCostUnpaid');
  });

  it('ends the scenario with the resolution when the last act advances', () => {
    const lastAct = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    const ended = execute(context, lastAct, {
      type: 'Advance',
      deck: 'act',
      resolution: resolutionId('R2'),
    });

    expect(ended.events.at(-1)).toEqual({ type: 'ScenarioEnded', resolution: resolutionId('R2') });
    expect(ended.state.act.current).toBeUndefined();
  });

  it('rejects advancing the last act without a resolution', () => {
    const lastAct = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(rejectionFrom(context, lastAct, { type: 'Advance', deck: 'act' })).toEqual({
      code: 'resolutionRequired',
      deck: 'act',
    });
  });

  it('rejects a resolution while another act follows', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'Advance',
        deck: 'act',
        resolution: resolutionId('R2'),
      }),
    ).toEqual({ code: 'unexpectedResolution', deck: 'act' });
  });

  it('rejects advancing once the last act has ended the scenario', () => {
    const ended = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act', resolution: resolutionId('R2') },
    );

    expect(rejectionFrom(context, ended, { type: 'Advance', deck: 'act' })).toEqual({
      code: 'scenarioEnded',
      command: 'Advance',
    });
  });
});

describe('a last act whose reverse side lets the lead investigator choose the resolution', () => {
  const chooseResolution = decisionId('chooseResolution');
  /** The last act's reverse side asks "R1 or R2?"; each answer ends the scenario. */
  const choosingAct = blankAct('choosing_act', {
    stage: { number: 2 },
    abilities: [
      whenAdvanced(
        leadDecides(chooseResolution, 'burn the house?', [
          { id: 'burn', label: 'burn it', effects: [endScenario(resolutionId('R1'))] },
          { id: 'spare', label: 'spare it', effects: [endScenario(resolutionId('R2'))] },
        ]),
      ),
    ],
  });
  /** Act 1, then the choosing act, with alice in the hall. */
  const { context: choosingContext, state } = newGame()
    .withAct(act1, firstActCard)
    .withAct(act2, choosingAct)
    .withLocation(hall, hallCard, { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .start();
  const lastAct = () =>
    stateAfter(choosingContext, state, {
      type: 'Advance',
      deck: 'act',
    });

  it('keeps the last act in play while the question is open instead of asking for a resolution', () => {
    const asked = stateAfter(choosingContext, lastAct(), { type: 'Advance', deck: 'act' });

    expect(asked.act.current).toBe(act2);
    expect(asked.meta.ended).toBeUndefined();
    expect(asked.pending.map((decision) => decision.id)).toEqual([chooseResolution]);
  });

  it('ends the scenario with the resolution the lead investigator picks', () => {
    const asked = stateAfter(choosingContext, lastAct(), { type: 'Advance', deck: 'act' });

    const ended = stateAfter(choosingContext, asked, answer(chooseResolution, 'spare'));

    expect(ended.meta).toMatchObject({ ended: true, resolution: resolutionId('R2') });
    expect(ended.act.current).toBeUndefined();
  });

  it('ignores a fallback resolution while the question is open', () => {
    const { events } = execute(choosingContext, lastAct(), {
      type: 'Advance',
      deck: 'act',
      resolution: resolutionId('R3'),
    });

    expect(events.map((event) => event.type)).not.toContain('ScenarioEnded');
  });
});

describe('a last act whose reverse side asks something that names no resolution', () => {
  const whoPays = decisionId('who_pays');
  /** The last act's reverse side only asks a question; the resolution comes from the command. */
  const askingAct = blankAct('asking_act', {
    stage: { number: 2 },
    abilities: [
      whenAdvanced(
        leadDecides(whoPays, 'take a horror?', [{ id: 'yes', label: 'yes', effects: [] }]),
      ),
    ],
  });
  /** Act 1, then the asking act, with alice in the hall. */
  const { context: askingContext, state } = newGame()
    .withAct(act1, firstActCard)
    .withAct(act2, askingAct)
    .withLocation(hall, hallCard, { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .start();

  it('ends the scenario with the fallback resolution once the question is answered', () => {
    const lastAct = stateAfter(askingContext, state, { type: 'Advance', deck: 'act' });
    const asked = stateAfter(askingContext, lastAct, {
      type: 'Advance',
      deck: 'act',
      resolution: resolutionId('R3'),
    });

    const answered = stateAfter(askingContext, asked, answer(whoPays, 'yes'));

    expect(asked.meta.ended).toBeUndefined();
    expect(answered.meta).toMatchObject({ ended: true, resolution: resolutionId('R3') });
  });
});

describe('advancing an act without paying clues', () => {
  it('advances an act that has a clue threshold when no clues are paid', () => {
    const { context, state } = doomTable
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 3 } })
      .start();

    const next = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(next.act.current).toBe(act2);
    expect(tokensOf(next, alice).clue).toBe(3);
  });

  it('emits no payment events when no clues are paid', () => {
    const { context, state } = doomTable
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 3 } })
      .start();

    expect(
      eventsOf(context, state, { type: 'Advance', deck: 'act' }).map((event) => event.type),
    ).toEqual(['CardFlipped', 'ActAdvanced', 'CardMoved', 'CurrentCardChanged']);
  });
});

describe('cards without a threshold', () => {
  const plainAgenda = instanceId('plainAgenda');
  const plainAct = instanceId('plainAct');
  const nextAct = instanceId('nextAct');
  /** An agenda without a printed doom threshold. */
  const plainAgendaCard = blankAgenda('plain_agenda', null);
  /** Two acts without a printed clue threshold. */
  const plainActCard = blankAct('plain_act');
  const nextActCard = blankAct('next_act', { stage: { number: 2 } });
  const { context, state } = newGame()
    .withAgenda(plainAgenda, plainAgendaCard)
    .withAct(plainAct, plainActCard)
    .withAct(nextAct, nextActCard)
    .withLocation(hall, hallCard, { revealed: true })
    .withInvestigator(alice, { locationId: hall, tokens: { clue: 3 } })
    .start();

  it('never asks to advance an agenda that has no doom threshold', () => {
    const next = stateAfter(context, state, placeDoomOnAgenda(50), { type: 'CheckDoomThreshold' });

    expect(next.pending).toEqual([]);
  });

  it('advances an act without a clue threshold when no clues are paid', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(next.act.current).toBe(nextAct);
  });
});

describe('manual doom corrections', () => {
  const { context, state: aliceAloneState } = aliceAlone.start();

  it.each([
    { name: 'reaches the threshold of 3', doom: 3, pending: ['advanceAgenda:agenda1'] },
    { name: 'stays below the threshold', doom: 2, pending: [] },
  ])('ask to advance the agenda only when the doom $name', ({ doom, pending }) => {
    const corrected = stateAfter(context, aliceAloneState, manualDoom(ghoul, doom));

    expect(corrected.pending.map((decision) => decision.id)).toEqual(pending);
    expect(corrected.agenda.current).toBe(agenda1);
  });

  it('do not ask once the scenario has ended', () => {
    const ended = stateAfter(context, aliceAloneState, {
      type: 'EndScenario',
      resolution: resolutionId('R1'),
    });

    expect(stateAfter(context, ended, manualDoom(ghoul, 3)).pending).toEqual([]);
  });

  it('do not ask again when doom is taken off above the threshold', () => {
    const answered = stateAfter(
      context,
      aliceAloneState,
      manualDoom(ghoul, 4),
      answer('advanceAgenda:agenda1', 'no'),
    );

    expect(stateAfter(context, answered, manualDoom(ghoul, -1)).pending).toEqual([]);
  });
});

describe('manual moves of agenda and act cards', () => {
  const { context, state } = aliceAlone.start();
  const removeFromGame = (cardId: InstanceId): Command => ({
    type: 'ManualAdjust',
    adjustment: { kind: 'moveCard', cardId, to: { kind: 'outOfGame' } },
  });

  it.each([
    { name: 'agenda', cardId: agenda1 },
    { name: 'act', cardId: act1 },
  ] as const)('reject moving the current $name', ({ name, cardId }) => {
    expect(rejectionFrom(context, state, removeFromGame(cardId))).toEqual({
      code: 'currentStageCard',
      cardId,
      deck: name,
    });
  });

  it('allow moving a later agenda', () => {
    const moved = stateAfter(context, state, removeFromGame(agenda2));

    expect(moved.cards[agenda2]!.zone).toEqual({ kind: 'outOfGame' });
    expect(checkInvariants(moved)).toEqual([]);
  });
});

describe('a card next to the act or agenda deck', () => {
  const toughCrowd = instanceId('tough_crowd');

  it.each<{ deck: StageDeck }>([{ deck: 'agenda' }, { deck: 'act' }])(
    'keeps tough_crowd next to the $deck deck and in play as the deck advances',
    ({ deck }) => {
      const { context, state: started } = aliceAlone
        .withCard(toughCrowd, blankTreachery('tough_crowd'), nextToDeck(deck))
        .start();

      const next = stateAfter(context, started, { type: 'Advance', deck });

      expect(next.cards[toughCrowd]!.zone).toEqual(nextToDeck(deck));
      expect(isInPlay(next, next.cards[toughCrowd]!)).toBe(true);
    },
  );

  it('loses the doom on tough_crowd as the agenda advances, like all doom in play', () => {
    const { context, state: started } = aliceAlone
      .withCard(toughCrowd, blankTreachery('tough_crowd'), nextToDeck('agenda'), {
        tokens: { doom: 2 },
      })
      .start();

    const next = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });

    expect(next.cards[toughCrowd]!.tokens.doom).toBeUndefined();
  });
});

describe('advancing to a chosen card (Advance with to)', () => {
  const agenda3 = instanceId('agenda3');
  const setAsideAct = instanceId('set_aside_act');
  /** Agendas 1 to 3, acts 1 and 2 and a set-aside act 2b, with alice alone in the hall. */
  const { context, state } = aliceAlone
    .withAgenda(agenda3, blankAgenda('third_agenda', fixed(7), { stage: { number: 3 } }))
    .withCard(setAsideAct, blankAct('set_aside_act', { stage: { number: 2, variant: 'b' } }), {
      kind: 'setAside',
    })
    .start();

  it('makes agenda3 current and takes the skipped agenda2 out of the game', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda', to: agenda3 });

    expect(next.agenda.current).toBe(agenda3);
    expect(cardsInZone(next, { kind: 'agendaDeck' })).toEqual([agenda3]);
    expect(next.cards[agenda2]!.zone).toEqual({ kind: 'outOfGame' });
    expect(next.cards[agenda1]!.zone).toEqual({ kind: 'outOfGame' });
    expect(checkInvariants(next)).toEqual([]);
  });

  it('makes the set-aside act 2b current in place of act2, which leaves the game', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'act', to: setAsideAct });

    expect(next.act.current).toBe(setAsideAct);
    expect(cardsInZone(next, { kind: 'actDeck' })).toEqual([setAsideAct]);
    expect(next.cards[act2]!.zone).toEqual({ kind: 'outOfGame' });
  });

  it('turns the set-aside face_down_act face up as it becomes the current act', () => {
    const faceDownAct = instanceId('face_down_act');
    const { context, state } = aliceAlone
      .withCard(
        faceDownAct,
        blankAct('face_down_act', { stage: { number: 2, variant: 'b' } }),
        { kind: 'setAside' },
        { faceUp: false },
      )
      .start();

    const next = stateAfter(context, state, { type: 'Advance', deck: 'act', to: faceDownAct });

    expect(next.act.current).toBe(faceDownAct);
    expect(next.cards[faceDownAct]!.faceUp).toBe(true);
  });

  it('still removes all doom in play as the agenda advances to agenda3', () => {
    const doomed = stateAfter(context, state, placeDoomOnAgenda(2), placeDoomOn(ghoul, 1));

    const next = stateAfter(context, doomed, { type: 'Advance', deck: 'agenda', to: agenda3 });

    expect(doomInPlay(next)).toBe(0);
  });

  it('resolves the reverse side of agenda1, a clue on the hall, before agenda3 follows', () => {
    const { context: clueContext, state: clueTable } = newGame()
      .withAgenda(
        agenda1,
        blankAgenda('clue_agenda', fixed(3), {
          abilities: [whenAdvanced(placeCluesOn(onlyCopy(hallCard.code), 1))],
        }),
      )
      .withAgenda(agenda2, secondAgendaCard)
      .withAgenda(agenda3, blankAgenda('third_agenda', fixed(7), { stage: { number: 3 } }))
      .withLocation(hall, hallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { events } = execute(clueContext, clueTable, {
      type: 'Advance',
      deck: 'agenda',
      to: agenda3,
    });

    const clueOnHall = events.findIndex(
      (event) => event.type === 'TokensChanged' && 'cardId' in event && event.cardId === hall,
    );
    const agenda3Current = events.findIndex(
      (event) => event.type === 'CurrentCardChanged' && event.cardId === agenda3,
    );
    expect(clueOnHall).toBeGreaterThan(-1);
    expect(clueOnHall).toBeLessThan(agenda3Current);
  });

  it('resolves the back of the set-aside act 2b when "advance to act 2b" advances it in turn', () => {
    const backAct = instanceId('back_act');
    const { context: backContext, state: backTable } = aliceAlone
      .withCard(
        backAct,
        blankAct('back_act', {
          stage: { number: 2, variant: 'b' },
          abilities: [whenAdvanced(placeCluesOn(onlyCopy(hallCard.code), 1))],
        }),
        { kind: 'setAside' },
      )
      .start();

    const advanced = stateAfter(
      backContext,
      backTable,
      { type: 'Advance', deck: 'act', to: backAct },
      { type: 'Advance', deck: 'act', resolution: resolutionId('R1') },
    );

    expect(advanced.cards[hall]!.tokens.clue).toBe(1);
    expect(advanced.meta.resolution).toBe(resolutionId('R1'));
  });

  it('advances agenda2, the last, to a set-aside agenda without asking for a resolution', () => {
    const extraAgenda = instanceId('extra_agenda');
    const { context: extraContext, state: extraTable } = aliceAlone
      .withCard(extraAgenda, blankAgenda('extra_agenda', fixed(4)), { kind: 'setAside' })
      .start();
    const atAgenda2 = stateAfter(extraContext, extraTable, { type: 'Advance', deck: 'agenda' });

    const next = stateAfter(extraContext, atAgenda2, {
      type: 'Advance',
      deck: 'agenda',
      to: extraAgenda,
    });

    expect(next.agenda.current).toBe(extraAgenda);
    expect(next.meta.ended).toBeUndefined();
  });

  it.each([
    { name: 'the current agenda1', deck: 'agenda', to: agenda1 },
    { name: 'act2, from the other deck', deck: 'agenda', to: act2 },
    { name: 'the set-aside act, for the agenda deck', deck: 'agenda', to: setAsideAct },
    { name: 'the encounter deck treachery', deck: 'act', to: deckTreachery },
    { name: 'the ghoul in play', deck: 'act', to: ghoul },
  ] as const)('rejects advancing the $deck to $name', ({ deck, to }) => {
    expect(rejectionFrom(context, state, { type: 'Advance', deck, to })).toEqual({
      code: 'notAnAdvanceTarget',
      deck,
      cardId: to,
    });
  });

  it('rejects advancing to agenda1 once it has left the game: that is a reset', () => {
    const second = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(
      rejectionFrom(context, second, { type: 'Advance', deck: 'agenda', to: agenda1 }),
    ).toEqual({ code: 'notAnAdvanceTarget', deck: 'agenda', cardId: agenda1 });
  });

  it('rejects a resolution, since agenda2 follows', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'Advance',
        deck: 'agenda',
        to: agenda2,
        resolution: resolutionId('R1'),
      }),
    ).toEqual({ code: 'unexpectedResolution', deck: 'agenda' });
  });

  it('names the third agenda as a card agenda1 can advance to, with its stage', () => {
    expect(boardView(context, state).advanceTargets('agenda')).toEqual([
      expect.objectContaining({ id: agenda2, from: 'deck' }),
      { id: agenda3, name: 'third_agenda', stage: { number: 3 }, from: 'deck' },
    ]);
  });

  it('offers act2 from the deck and the set-aside act 2b to advance the act to', () => {
    expect(boardView(context, state).advanceTargets('act')).toEqual([
      expect.objectContaining({ id: act2, from: 'deck' }),
      {
        id: setAsideAct,
        name: 'set_aside_act',
        stage: { number: 2, variant: 'b' },
        from: 'setAside',
      },
    ]);
  });
});

describe('resetting a deck (ResetDeck)', () => {
  const agenda3 = instanceId('agenda3');
  /** Agendas 1 to 3 (agenda 3 stage 3), with alice alone in the hall; agenda1 has advanced. */
  const { context, state: started } = aliceAlone
    .withAgenda(agenda3, blankAgenda('third_agenda', fixed(7), { stage: { number: 3 } }))
    .start();
  const atAgenda2 = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });

  it('puts agenda1 back face up as the current agenda, with agenda2 and agenda3 behind it', () => {
    const reset = stateAfter(context, atAgenda2, {
      type: 'ResetDeck',
      deck: 'agenda',
      to: agenda1,
    });

    expect(reset.agenda.current).toBe(agenda1);
    expect(reset.cards[agenda1]!.faceUp).toBe(true);
    expect(cardsInZone(reset, { kind: 'agendaDeck' })).toEqual([agenda1, agenda2, agenda3]);
    expect(checkInvariants(reset)).toEqual([]);
  });

  it('brings back agenda2 too when resetting from agenda3 to agenda1', () => {
    const atAgenda3 = stateAfter(context, atAgenda2, { type: 'Advance', deck: 'agenda' });

    const reset = stateAfter(context, atAgenda3, {
      type: 'ResetDeck',
      deck: 'agenda',
      to: agenda1,
    });

    expect(cardsInZone(reset, { kind: 'agendaDeck' })).toEqual([agenda1, agenda2, agenda3]);
    expect(reset.cards[agenda2]!.faceUp).toBe(true);
  });

  it('resolves no reverse side and keeps the doom in play', () => {
    const doomed = stateAfter(context, atAgenda2, placeDoomOn(ghoul, 1));

    const { events, state: reset } = execute(context, doomed, {
      type: 'ResetDeck',
      deck: 'agenda',
      to: agenda1,
    });

    expect(events.map((event) => event.type)).not.toContain('AgendaAdvanced');
    expect(reset.cards[ghoul]!.tokens.doom).toBe(1);
  });

  it('takes the doom off agenda2 as it goes back into the deck', () => {
    const doomed = stateAfter(context, atAgenda2, placeDoomOnAgenda(2));

    const reset = stateAfter(context, doomed, { type: 'ResetDeck', deck: 'agenda', to: agenda1 });

    expect(reset.cards[agenda2]!.tokens.doom).toBeUndefined();
  });

  it('resets to the current agenda2 itself, keeping its doom', () => {
    const doomed = stateAfter(context, atAgenda2, placeDoomOnAgenda(2));

    const reset = stateAfter(context, doomed, { type: 'ResetDeck', deck: 'agenda', to: agenda2 });

    expect(reset.agenda.current).toBe(agenda2);
    expect(cardsInZone(reset, { kind: 'agendaDeck' })).toEqual([agenda2, agenda3]);
    expect(reset.cards[agenda2]!.tokens.doom).toBe(2);
  });

  it('brings back only act 2b, not the act2 it replaced, when resetting the act deck to act1', () => {
    const setAsideAct = instanceId('set_aside_act');
    const { context: actContext, state: actTable } = aliceAlone
      .withCard(setAsideAct, blankAct('set_aside_act', { stage: { number: 2, variant: 'b' } }), {
        kind: 'setAside',
      })
      .start();
    const atAct2b = stateAfter(actContext, actTable, {
      type: 'Advance',
      deck: 'act',
      to: setAsideAct,
    });

    const reset = stateAfter(actContext, atAct2b, { type: 'ResetDeck', deck: 'act', to: act1 });

    expect(cardsInZone(reset, { kind: 'actDeck' })).toEqual([act1, setAsideAct]);
    expect(reset.cards[act2]!.zone).toEqual({ kind: 'outOfGame' });
  });

  it.each([
    { name: 'agenda3, still to come', to: agenda3 },
    { name: 'act1, of the other deck', to: act1 },
  ] as const)('rejects resetting the agenda deck to $name', ({ to }) => {
    expect(rejectionFrom(context, atAgenda2, { type: 'ResetDeck', deck: 'agenda', to })).toEqual({
      code: 'notAResetTarget',
      deck: 'agenda',
      cardId: to,
    });
  });

  it('offers the current agenda2 and agenda1, out of the game, to reset to', () => {
    expect(boardView(context, atAgenda2).resetTargets('agenda')).toEqual([
      expect.objectContaining({ id: agenda2, from: 'deck' }),
      expect.objectContaining({ id: agenda1, from: 'outOfGame' }),
    ]);
  });
});

describe('two agenda decks and two act decks side by side', () => {
  const secondDeckAgenda1 = instanceId('second_deck_agenda1');
  const secondDeckAgenda2 = instanceId('second_deck_agenda2');
  const secondDeckAct = instanceId('second_deck_act');
  /**
   * The doom table's agendas 1 and 2 and acts 1 and 2 as the first decks; a second agenda deck
   * of two agendas and a second act deck of one act; alice alone in the hall.
   */
  const { context, state } = aliceAlone
    .withAgenda(secondDeckAgenda1, blankAgenda('second_deck_agenda1', fixed(4)), 2)
    .withAgenda(
      secondDeckAgenda2,
      blankAgenda('second_deck_agenda2', fixed(6), { stage: { number: 2 } }),
      2,
    )
    .withAct(secondDeckAct, blankAct('second_deck_act'), 2)
    .start();

  it('makes the top card of each deck current, all four in play', () => {
    expect(state.agenda).toEqual({ current: agenda1, more: { 2: secondDeckAgenda1 } });
    expect(state.act).toEqual({ current: act1, more: { 2: secondDeckAct } });
    expect(isInPlay(state, state.cards[secondDeckAgenda1]!)).toBe(true);
    expect(isInPlay(state, state.cards[secondDeckAgenda2]!)).toBe(false);
  });

  it('lists both current agendas on the board, the second with its deck number', () => {
    expect(boardView(context, state).agendas.map(({ id, number }) => ({ id, number }))).toEqual([
      { id: agenda1, number: undefined },
      { id: secondDeckAgenda1, number: 2 },
    ]);
  });

  it('advances only the second agenda deck, leaving agenda1 current', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda', number: 2 });

    expect(next.agenda).toEqual({ current: agenda1, more: { 2: secondDeckAgenda2 } });
    expect(next.cards[secondDeckAgenda1]!.zone).toEqual({ kind: 'outOfGame' });
    expect(checkInvariants(next)).toEqual([]);
  });

  it('ends nothing when the second act deck runs out while act1 goes on', () => {
    const next = stateAfter(context, state, { type: 'Advance', deck: 'act', number: 2 });

    expect(next.act).toEqual({ current: act1 });
    expect(next.meta.ended).toBeUndefined();
  });

  it('ends the scenario when the last card of the second act deck names resolution R1', () => {
    const next = stateAfter(context, state, {
      type: 'Advance',
      deck: 'act',
      number: 2,
      resolution: resolutionId('R1'),
    });

    expect(next.meta.resolution).toBe(resolutionId('R1'));
  });

  it('advances the second act deck when its act asks for an advance, as "advance" on it means', () => {
    const next = stateAfter(context, state, {
      type: 'Advance',
      deck: 'act',
      source: { cardId: secondDeckAct, window: 'roundEnds' },
    });

    expect(next.act).toEqual({ current: act1 });
    expect(next.cards[secondDeckAct]!.zone).toEqual({ kind: 'outOfGame' });
  });

  it('offers only the second deck agenda2 to advance the second agenda deck to', () => {
    expect(boardView(context, state).advanceTargets('agenda', 2)).toEqual([
      expect.objectContaining({ id: secondDeckAgenda2, from: 'deck' }),
    ]);
  });

  it('rejects moving the second deck current agenda by hand', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'ManualAdjust',
        adjustment: { kind: 'moveCard', cardId: secondDeckAgenda1, to: { kind: 'outOfGame' } },
      }),
    ).toEqual({ code: 'currentStageCard', cardId: secondDeckAgenda1, deck: 'agenda' });
  });
});

describe('doom with two agenda decks (Black Stars Rise)', () => {
  const secondDeckAgenda1 = instanceId('second_deck_agenda1');
  const secondDeckAgenda2 = instanceId('second_deck_agenda2');
  /**
   * The doom table's agendas 1 (threshold 3) and 2 as the first deck; a second agenda deck of
   * second_deck_agenda1 (threshold 4) and second_deck_agenda2; the ghoul engaged with alice.
   */
  const { context, state } = aliceAlone
    .withAgenda(secondDeckAgenda1, blankAgenda('second_deck_agenda1', fixed(4)), 2)
    .withAgenda(
      secondDeckAgenda2,
      blankAgenda('second_deck_agenda2', fixed(6), { stage: { number: 2 } }),
      2,
    )
    .start();
  /** Doom on agenda1, on second_deck_agenda1 and on the ghoul. */
  const withDoom = (onAgenda1: number, onSecond: number, onGhoul: number) =>
    stateAfter(
      context,
      state,
      ...(onAgenda1 > 0 ? [placeDoomOn(agenda1, onAgenda1)] : []),
      ...(onSecond > 0 ? [placeDoomOn(secondDeckAgenda1, onSecond)] : []),
      ...(onGhoul > 0 ? [placeDoomOn(ghoul, onGhoul)] : []),
    );

  it('counts the doom on agenda1 and the ghoul towards agenda1, not that on the other agenda', () => {
    const doomed = withDoom(2, 3, 1);

    expect(doomTowards(doomed, agenda1)).toBe(3);
    expect(doomTowards(doomed, secondDeckAgenda1)).toBe(4);
  });

  it('asks only about agenda1 when it alone reaches its threshold', () => {
    const asked = stateAfter(context, withDoom(2, 0, 1), { type: 'CheckDoomThreshold' });

    expect(asked.pending.map(({ id, subject }) => ({ id, subject }))).toEqual([
      { id: decisionId('advanceAgenda:agenda1'), subject: agenda1 },
    ]);
  });

  it('lets the investigators pick which agenda advances when both reach their thresholds', () => {
    const asked = stateAfter(context, withDoom(2, 3, 1), { type: 'CheckDoomThreshold' });

    expect(asked.pending[0]).toMatchObject({
      id: decisionId('advanceWhichAgenda'),
      decider: { kind: 'group' },
    });
    expect(asked.pending[0]!.options.map(({ id }) => id)).toEqual([
      'advance:agenda1',
      'advance:second_deck_agenda1',
      'no',
      'held',
    ]);
  });

  it('holds the advance by doom of both agendas once the investigators answer held', () => {
    const held = stateAfter(
      context,
      withDoom(2, 3, 1),
      { type: 'CheckDoomThreshold' },
      answer('advanceWhichAgenda', 'held'),
    );

    const next = stateAfter(context, held, { type: 'CheckDoomThreshold' });

    expect(next.pending).toEqual([]);
  });

  it('advances the second agenda deck, keeping the doom on agenda1 and removing the ghoul doom', () => {
    const asked = stateAfter(context, withDoom(2, 3, 1), { type: 'CheckDoomThreshold' });

    const next = stateAfter(
      context,
      asked,
      answer('advanceWhichAgenda', 'advance:second_deck_agenda1'),
    );

    expect(next.agenda).toEqual({ current: agenda1, more: { 2: secondDeckAgenda2 } });
    expect(next.cards[agenda1]!.tokens.doom).toBe(2);
    expect(next.cards[ghoul]!.tokens.doom).toBeUndefined();
    expect(next.pending).toEqual([]);
  });

  it('checks agenda1 again after the second deck advances, asking once its own 3 doom still meet it', () => {
    const asked = stateAfter(context, withDoom(3, 4, 0), { type: 'CheckDoomThreshold' });

    const next = stateAfter(
      context,
      asked,
      answer('advanceWhichAgenda', 'advance:second_deck_agenda1'),
    );

    expect(next.pending.map(({ id }) => id)).toEqual([decisionId('advanceAgenda:agenda1')]);
  });

  it('asks which agenda the doom for the current agenda goes on, and places it on the one picked', () => {
    const asked = stateAfter(context, state, placeDoomOnAgenda(1));

    const placed = stateAfter(
      context,
      asked,
      answer('whichAgenda:1', 'agenda:second_deck_agenda1'),
    );

    expect(asked.pending[0]!.options.map(({ id }) => id)).toEqual([
      'agenda:agenda1',
      'agenda:second_deck_agenda1',
    ]);
    expect(placed.cards[secondDeckAgenda1]!.tokens.doom).toBe(1);
    expect(placed.cards[agenda1]!.tokens.doom).toBeUndefined();
  });

  it('places doom for the current agenda on the second deck agenda once the first deck has run out', () => {
    const firstDeckOut = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    const placed = stateAfter(context, firstDeckOut, placeDoomOnAgenda(1));

    expect(firstDeckOut.agenda).toEqual({ more: { 2: secondDeckAgenda1 } });
    expect(placed.cards[secondDeckAgenda1]!.tokens.doom).toBe(1);
  });

  it('asks a second time, under its own id, for doom placed while the first question is open', () => {
    const asked = stateAfter(context, state, placeDoomOnAgenda(1));

    const askedAgain = handleMoveTokens(context, asked, placeDoomOnAgenda(2));

    expect(askedAgain).toEqual([
      expect.objectContaining({
        decision: expect.objectContaining({ id: decisionId('whichAgenda:2') }),
      }),
    ]);
  });

  it('asks which agenda doom removed from the current agenda comes off, and removes it there', () => {
    const doomed = withDoom(2, 3, 0);

    const removed = stateAfter(
      context,
      doomed,
      removeTokens('currentAgenda', 'doom', 1),
      answer('whichAgenda:1', 'agenda:second_deck_agenda1'),
    );

    expect(removed.cards[secondDeckAgenda1]!.tokens.doom).toBe(2);
    expect(removed.cards[agenda1]!.tokens.doom).toBe(2);
  });
});

describe('PlaceDoomEvenly on the Cultists in play', () => {
  const [monk, priest, scribe] = [instanceId('monk'), instanceId('priest'), instanceId('scribe')];
  const cultistCard = (name: string) => blankEnemy(name, { traits: [trait('Cultist')] });
  const aloofCultist = (name: string) =>
    blankEnemy(name, { traits: [trait('Cultist')], keywords: [{ name: 'aloof' }] });
  /** The monk and the priest in the hall, the scribe and a ghoul engaged with bob. */
  const threeCultists = newGame()
    .withLocation(hall, hallCard, { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall })
    .withCard(monk, aloofCultist('monk'), atLocation(hall))
    .withCard(priest, aloofCultist('priest'), atLocation(hall))
    .withCard(scribe, cultistCard('scribe'), engagedWith(bob))
    .withCard(ghoul, ghoulCard, engagedWith(bob))
    .withCard(instanceId('set_aside_cultist'), cultistCard('set_aside_cultist'), setAside);
  const doomOnEach = (table: PlayTable) =>
    [monk, priest, scribe, ghoul, instanceId('set_aside_cultist')].map(
      (id) => table.state.cards[id]?.tokens.doom ?? 0,
    );
  const placeEvenly = (amount: number): Command => ({
    type: 'PlaceDoomEvenly',
    amount,
    match: { trait: trait('Cultist') },
  });

  it('puts 2 on each of the 3 for 6 without asking, none on the ghoul or the Cultist set aside', () => {
    const table = PlayTable.start(threeCultists);

    table.play(placeEvenly(6));

    expect(table.state.pending).toEqual([]);
    expect(doomOnEach(table)).toEqual([2, 2, 2, 0, 0]);
  });

  it('puts 1 on each and 1 more on the two the lead picks for 5, the second from those left', () => {
    const table = PlayTable.start(threeCultists);

    table.play(placeEvenly(5));
    expect(table.state.pending).toMatchObject([{ decider: { kind: 'lead' } }]);
    table.answerOnly('scribe');
    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ target: monk }, { target: priest }] },
    ]);
    expect(doomOnEach(table)).toEqual([0, 0, 0, 0, 0]);
    table.answerOnly('priest');

    expect(doomOnEach(table)).toEqual([1, 2, 2, 0, 0]);
  });

  it('places the whole share of a Cultist at once', () => {
    const table = PlayTable.start(threeCultists);

    table.play(placeEvenly(4));
    table.answerOnly('monk');

    expect(
      table.events.filter((event) => event.type === 'TokensChanged').map(({ delta }) => delta),
    ).toEqual([2, 1, 1]);
  });

  it('does nothing while no Cultist is in play', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, hallCard, { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ghoul, ghoulCard, atLocation(hall)),
    );

    table.play(placeEvenly(3));

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[ghoul]?.tokens.doom ?? 0).toBe(0);
  });
});
