import { describe, expect, it } from 'vitest';
import {
  apply,
  ifValue,
  takeDividedWounds,
  tokensOn,
  yourLocation,
  blankAct,
  blankAgenda,
  blankLocation,
  blankTreachery,
  execute,
  fixed,
  forEachPoint,
  instanceId,
  investigatorId,
  newGame,
  placeBreachesAtRandom,
  placeBreachesOn,
  placeDoomOnAgenda,
  placeTokens,
  skillTest,
  whenAdvanced,
  whenRevealed,
  type LocationsPickedAtRandom,
  type ScaledValue,
} from './index';
import { encounterDraw } from './handle_encounter';
import { answer, resolveRevelation, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const rivertown = instanceId('rivertown');
const southside = instanceId('southside');
const frenchHill = instanceId('french_hill');
const merchantDistrict = instanceId('merchant_district');
const agenda = instanceId('agenda');

/**
 * Rivertown in the middle, connected to Southside and French Hill; Southside also connects to the
 * Merchant District. Alice and Bob are in Rivertown.
 */
function arkham(breaches: { rivertown?: number; southside?: number; frenchHill?: number } = {}) {
  return newGame()
    .withScenarioTokens(['breach'])
    .withLocation(rivertown, blankLocation('rivertown'), { breaches: breaches.rivertown })
    .withLocation(southside, blankLocation('southside'), { breaches: breaches.southside })
    .withLocation(frenchHill, blankLocation('french_hill'), { breaches: breaches.frenchHill })
    .withLocation(merchantDistrict, blankLocation('merchant_district'))
    .withConnection(rivertown, southside)
    .withConnection(rivertown, frenchHill)
    .withConnection(southside, merchantDistrict)
    .withInvestigator(alice, { locationId: rivertown })
    .withInvestigator(bob, { locationId: rivertown });
}

describe('placing breaches on a location', () => {
  it('places them on a location with fewer than 3 breaches, up to its 3rd', () => {
    const { context, state } = arkham({ rivertown: 1 }).start();

    const after = stateAfter(context, state, placeBreachesOn(rivertown, 2));

    expect(after.cards[rivertown]!.tokens).toEqual({ breach: 3 });
  });

  it('resolves an incursion instead of a 4th breach: breaches off, 1 doom on, 1 breach on each connecting location', () => {
    const { context, state } = arkham({ rivertown: 3 }).start();

    const after = stateAfter(context, state, placeBreachesOn(rivertown, 1));

    expect(after.cards[rivertown]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[southside]!.tokens).toEqual({ breach: 1 });
    expect(after.cards[frenchHill]!.tokens).toEqual({ breach: 1 });
    expect(after.cards[merchantDistrict]!.tokens).toEqual({});
    expect(after.meta.incursions).toEqual([rivertown]);
  });

  it('places the breaches after an incursion on the emptied location again, one at a time', () => {
    const { context, state } = arkham({ rivertown: 3 }).start();

    const after = stateAfter(context, state, placeBreachesOn(rivertown, 3));

    expect(after.cards[rivertown]!.tokens).toEqual({ doom: 1, breach: 2 });
  });

  it('chain-reacts: an incursion that breaches a location with 3 resolves one there, which places no breach back where one resolved', () => {
    const { context, state } = arkham({ rivertown: 3, southside: 3 }).start();

    const after = stateAfter(context, state, placeBreachesOn(rivertown, 1));

    expect(after.cards[rivertown]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[southside]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[merchantDistrict]!.tokens).toEqual({ breach: 1 });
    expect(after.cards[frenchHill]!.tokens).toEqual({ breach: 1 });
    expect(after.meta.incursions).toEqual([rivertown, southside]);
  });
});

describe('ResolveIncursion', () => {
  it('resolves an incursion at a location with fewer than 3 breaches too', () => {
    const { context, state } = arkham({ rivertown: 1 }).start();

    const after = stateAfter(context, state, { type: 'ResolveIncursion', locationId: rivertown });

    expect(after.cards[rivertown]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[southside]!.tokens).toEqual({ breach: 1 });
    expect(after.cards[frenchHill]!.tokens).toEqual({ breach: 1 });
  });

  it('keeps breaches from a later incursion off a location that had one this phase, but not a breach placed on it directly', () => {
    const { context, state } = arkham({ frenchHill: 2 }).start();

    const after = stateAfter(
      context,
      state,
      { type: 'ResolveIncursion', locationId: rivertown },
      { type: 'ResolveIncursion', locationId: southside },
      placeBreachesOn(rivertown, 1),
    );

    expect(after.cards[rivertown]!.tokens).toEqual({ doom: 1, breach: 1 });
    expect(after.cards[southside]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[merchantDistrict]!.tokens).toEqual({ breach: 1 });
  });

  it('forgets the incursions of a phase as the next one begins', () => {
    const { context, state } = arkham().start();
    const incursion = stateAfter(context, state, {
      type: 'ResolveIncursion',
      locationId: rivertown,
    });

    const nextPhase = apply(incursion, {
      type: 'PhaseChanged',
      ended: 'investigation',
      phase: 'enemy',
      round: 1,
      steps: [],
    });

    expect(incursion.meta.incursions).toEqual([rivertown]);
    expect(nextPhase.meta.incursions).toBeUndefined();
  });
});

describe('breaches placed at random for each point a test fails by', () => {
  const manifest = instanceId('manifest');
  /** A treachery testing willpower (3); each point failed by places 1 breach at random. */
  const manifestTreachery = blankTreachery('manifest_treachery', {
    abilities: [
      whenRevealed(skillTest('willpower', 3, { onFail: [forEachPoint(placeBreachesAtRandom(1))] })),
    ],
  });

  it('places 1 breach on each of 3 different random locations as alice fails by 3', () => {
    const { context, state } = arkham()
      .withCard(manifest, manifestTreachery, { kind: 'encounterDeck' })
      .start();

    const result = execute(
      context,
      stateAfter(
        context,
        state,
        { type: 'DrawCard', investigatorId: alice, from: { kind: 'encounterDeck' } },
        resolveRevelation('manifest'),
      ),
      { ...answer('test:manifest', 'fail'), margin: 3 },
    );

    const picks = result.events.filter(
      (event): event is LocationsPickedAtRandom => event.type === 'LocationsPickedAtRandom',
    );
    expect(picks.map(({ locationIds }) => new Set(locationIds).size)).toEqual([3]);
    for (const id of picks[0]!.locationIds)
      expect(result.state.cards[id]!.tokens).toEqual({ breach: 1 });
  });
});

describe('a breach on your location if it has none, then damage or horror by its doom and breaches', () => {
  const terror = instanceId('terror');
  /**
   * "If there are no breaches on your location, place 1 breach on your location. You must take X
   * damage or horror, divided as you wish. X is the total amount of doom and breaches on your
   * location."
   */
  const terrorTreachery = blankTreachery('terror_treachery', {
    abilities: [
      ifValue(
        tokensOn(yourLocation(), 'breach'),
        { max: 0 },
        whenRevealed(placeBreachesOn(yourLocation(), 1)),
      ),
      whenRevealed(
        takeDividedWounds({
          kind: 'total',
          of: [
            { kind: 'sum', of: tokensOn(yourLocation(), 'doom') },
            { kind: 'sum', of: tokensOn(yourLocation(), 'breach') },
          ],
        }),
      ),
    ],
  });

  it.each([
    { what: 'no breach, so 1 is placed', breaches: 0, after: 1, total: 3 },
    { what: '2 breaches, so none is placed', breaches: 2, after: 2, total: 4 },
  ])(
    'asks alice to divide $total with $what on Rivertown and its 2 doom',
    ({ breaches, after: breachesAfter, total }) => {
      const { context, state } = newGame()
        .withScenarioTokens(['breach'])
        .withLocation(rivertown, blankLocation('rivertown'), { breaches, doom: 2 })
        .withInvestigator(alice, { locationId: rivertown })
        .withCard(terror, terrorTreachery, { kind: 'encounterDeck' })
        .start();

      const asked = stateAfter(context, state, encounterDraw(alice), resolveRevelation('terror'));

      expect(asked.cards[rivertown]!.tokens).toEqual({ doom: 2, breach: breachesAfter });
      expect(asked.pending).toMatchObject([
        { id: 'dividedWounds:terror:alice', options: [{ amountsAtMost: total }] },
      ]);
    },
  );
});

describe('PlaceBreachesAtRandom', () => {
  it.each<{ what: string; count: ScaledValue; picked: number }>([
    { what: '1 more than the 2 investigators', count: { fixed: 1, perInvestigator: 1 }, picked: 3 },
    { what: '9, more than the 4 locations in play', count: fixed(9), picked: 4 },
  ])(
    'picks $picked different locations for $what and places 1 breach on each',
    ({ count, picked }) => {
      const { context, state } = arkham().start();

      const result = execute(context, state, placeBreachesAtRandom(count));

      const [pick] = result.events.filter(
        (event): event is LocationsPickedAtRandom => event.type === 'LocationsPickedAtRandom',
      );
      expect(new Set(pick!.locationIds).size).toBe(picked);
      for (const id of pick!.locationIds)
        expect(result.state.cards[id]!.tokens).toEqual({ breach: 1 });
    },
  );

  it('picks the same locations when replayed from the same state, and moves the RNG on', () => {
    const { context, state } = arkham().start();

    const first = execute(context, state, placeBreachesAtRandom(fixed(2)));
    const again = execute(context, state, placeBreachesAtRandom(fixed(2)));

    expect(again.events).toEqual(first.events);
    expect(first.state.meta.rngState).not.toEqual(state.meta.rngState);
  });
});

describe('an agenda whose doom becomes breaches (doomInstead)', () => {
  const chariot = {
    ...blankAgenda('the_chariot', fixed(7)),
    doomInstead: placeBreachesAtRandom({ fixed: 1, perInvestigator: 1 }),
  };

  it('places 1 breach on 1 more random locations than investigators instead of doom on the agenda', () => {
    const { context, state } = arkham().withAgenda(agenda, chariot).start();

    const after = stateAfter(context, state, placeDoomOnAgenda(1));

    const breached = Object.values(after.cards).filter((card) => card.tokens.breach === 1);
    expect(after.cards[agenda]!.tokens).toEqual({});
    expect(breached).toHaveLength(3);
  });
});

describe('an act that hands its breaches on to the next act (passesTokensOn)', () => {
  const darkKnowledge = { ...blankAct('dark_knowledge'), passesTokensOn: ['breach'] as const };
  const beyondTheGrave = blankAct('beyond_the_grave');
  const firstAct = instanceId('dark_knowledge');
  const nextAct = instanceId('beyond_the_grave');

  it('moves the 4 breaches on act 1 onto act 2 as act 1 advances, and takes its clue off as usual', () => {
    const { context, state } = arkham()
      .withAct(firstAct, darkKnowledge)
      .withAct(nextAct, beyondTheGrave)
      .start();
    const breached = stateAfter(
      context,
      state,
      placeTokens(firstAct, 'breach', 4),
      placeTokens(firstAct, 'clue', 1),
    );

    const after = stateAfter(context, breached, { type: 'Advance', deck: 'act' });

    expect(after.act.current).toBe(nextAct);
    expect(after.cards[nextAct]!.tokens).toEqual({ breach: 4 });
    expect(after.cards[firstAct]!.tokens).toEqual({});
  });

  it('keeps the breaches on act 1 while its reverse side resolves, so a breach it removes there is not handed on', () => {
    const removesOneBreach = {
      ...darkKnowledge,
      abilities: [
        whenAdvanced({
          type: 'MoveTokens',
          token: 'breach',
          amount: 1,
          from: { card: { ref: 'self' } },
          to: 'pool',
        }),
      ],
    };
    const { context, state } = arkham()
      .withAct(firstAct, removesOneBreach)
      .withAct(nextAct, beyondTheGrave)
      .start();
    const breached = stateAfter(context, state, placeTokens(firstAct, 'breach', 4));

    const after = stateAfter(context, breached, { type: 'Advance', deck: 'act' });

    expect(after.cards[nextAct]!.tokens).toEqual({ breach: 3 });
  });
});

describe('removing breaches from the current act (currentAct)', () => {
  const actOne = instanceId('act_one');
  const otherDeckAct = instanceId('other_deck_act');
  const secondActDeck = 2;
  const removeThree = {
    type: 'MoveTokens',
    token: 'breach',
    amount: 3,
    from: 'currentAct',
    to: 'pool',
  } as const;

  it('takes 3 of the 4 breaches off the one act in play in one move', () => {
    const { context, state } = arkham().withAct(actOne, blankAct('act_one')).start();
    const placed = stateAfter(context, state, placeTokens(actOne, 'breach', 4));

    const result = execute(context, placed, removeThree);

    expect([
      result.state.cards[actOne]!.tokens.breach,
      result.events.filter((event) => event.type === 'TokensChanged'),
    ]).toEqual([1, [expect.objectContaining({ delta: -3 })]]);
  });

  it('asks which act counts as the current one with a second act deck, and takes them off the one picked', () => {
    const { context, state } = arkham()
      .withAct(actOne, blankAct('act_one'))
      .withAct(otherDeckAct, blankAct('other_deck_act'), secondActDeck)
      .start();
    const placed = stateAfter(context, state, placeTokens(otherDeckAct, 'breach', 3));

    const asked = stateAfter(context, placed, removeThree);
    const removed = stateAfter(context, asked, answer('whichAct:1', 'act:other_deck_act'));

    expect([asked.pending.map(({ id }) => id), removed.cards[otherDeckAct]!.tokens.breach]).toEqual(
      [['whichAct:1'], undefined],
    );
  });
});
