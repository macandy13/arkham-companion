import { describe, expect, it } from 'vitest';
import {
  apply,
  engagedWith,
  PlayTable,
  whenEntersLocation,
  decisionId,
  encounterDiscard,
  forEachCard,
  eachInZone,
  resolveIncursion,
  resolveRevelationOf,
  thatCard,
  thereAre,
  youMustEither,
  attachAtRandom,
  attachedTo,
  thisLocation,
  atLocation,
  blankEnemy,
  enemyWithMost,
  gainSurge,
  ifNoCandidate,
  placeBreachesForEach,
  trait,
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
  type Event,
  type InstanceId,
  type ScaledValue,
  type CardStats,
} from './index';
import { encounterDraw } from './handle_encounter';
import {
  answer,
  drawnCards,
  rejectionFrom,
  resolveRevelation,
  runFrom,
  stateAfter,
} from '../test/utils';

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

    const picked = pickedCards(result.events);
    expect(new Set(picked).size).toBe(3);
    for (const id of picked) expect(result.state.cards[id]!.tokens).toEqual({ breach: 1 });
  });
});

describe('breaches placed for each doom on the Cultist enemy with the most doom', () => {
  const secrets = instanceId('secrets');
  const afterSurge = instanceId('after_surge');
  const cultistInFrenchHill = instanceId('cultist_in_french_hill');
  const cultistInSouthside = instanceId('cultist_in_southside');
  const ghoulInMerchantDistrict = instanceId('ghoul_in_merchant_district');
  const cultist = blankEnemy('cultist', { traits: [trait('Cultist')] });
  /** "Find the Cultist enemy with the most doom; 1 breach on its location per doom; else surge." */
  const mostDoomCultist = enemyWithMost('doom', { trait: trait('Cultist') });
  const secretsTreachery = blankTreachery('secrets_treachery', {
    abilities: [
      whenRevealed(placeBreachesForEach('doom', mostDoomCultist)),
      ifNoCandidate(mostDoomCultist, whenRevealed(gainSurge())),
    ],
  });
  const drawSecrets = encounterDraw(alice);

  /**
   * Secrets of the Beyond on top of the encounter deck, a plain treachery below it; a Cultist in
   * French Hill with `doom.frenchHill` doom, one in Southside with `doom.southside` and a non-Cultist
   * Ghoul in the Merchant District with 5 doom; French Hill holds `frenchHillBreaches`.
   */
  function withCultists(doom: { frenchHill: number; southside: number }, frenchHillBreaches = 0) {
    return arkham({ frenchHill: frenchHillBreaches })
      .withCard(secrets, secretsTreachery, { kind: 'encounterDeck' })
      .withCard(afterSurge, blankTreachery('after_surge'), { kind: 'encounterDeck' })
      .withCard(cultistInFrenchHill, cultist, atLocation(frenchHill), {
        tokens: { doom: doom.frenchHill },
      })
      .withCard(cultistInSouthside, cultist, atLocation(southside), {
        tokens: { doom: doom.southside },
      })
      .withCard(ghoulInMerchantDistrict, blankEnemy('ghoul'), atLocation(merchantDistrict), {
        tokens: { doom: 5 },
      })
      .start();
  }

  it.each([
    {
      what: 'the Southside Cultist has more',
      frenchHillDoom: 1,
      southsideDoom: 2,
      frenchHillBreaches: 0,
      southsideBreaches: 2,
    },
    {
      what: 'the French Hill Cultist has more',
      frenchHillDoom: 2,
      southsideDoom: 0,
      frenchHillBreaches: 2,
      southsideBreaches: 0,
    },
  ])(
    'places $frenchHillBreaches breaches in French Hill and $southsideBreaches in Southside when $what, none by the Ghoul',
    ({ frenchHillDoom, southsideDoom, frenchHillBreaches, southsideBreaches }) => {
      const { context, state } = withCultists({
        frenchHill: frenchHillDoom,
        southside: southsideDoom,
      });

      const { events, state: after } = runFrom(context, state, [
        drawSecrets,
        resolveRevelation('secrets'),
      ]);

      expect(after.cards[frenchHill]!.tokens.breach ?? 0).toBe(frenchHillBreaches);
      expect(after.cards[southside]!.tokens.breach ?? 0).toBe(southsideBreaches);
      expect(after.cards[merchantDistrict]!.tokens.breach ?? 0).toBe(0);
      expect(drawnCards(events)).toEqual([secrets]);
    },
  );

  it('asks the lead which of two Cultists with as much doom, and places its doom in breaches', () => {
    const { context, state } = withCultists({ frenchHill: 2, southside: 2 });
    const asked = stateAfter(context, state, drawSecrets, resolveRevelation('secrets'));

    const after = stateAfter(context, asked, answer('pick:secrets', cultistInSouthside));

    expect(after.cards[southside]!.tokens).toEqual({ breach: 2 });
    expect(after.cards[frenchHill]!.tokens).toEqual({});
  });

  it('resolves an incursion at French Hill, already holding 3 breaches, and does not surge', () => {
    const { context, state } = withCultists({ frenchHill: 1, southside: 0 }, 3);

    const { events, state: after } = runFrom(context, state, [
      drawSecrets,
      resolveRevelation('secrets'),
    ]);

    expect(after.cards[frenchHill]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[rivertown]!.tokens).toEqual({ breach: 1 });
    expect(drawnCards(events)).toEqual([secrets]);
  });

  it('places no breach and draws again (surge) when no Cultist has doom', () => {
    const { context, state } = withCultists({ frenchHill: 0, southside: 0 });

    const { events, state: after } = runFrom(context, state, [
      drawSecrets,
      resolveRevelation('secrets'),
    ]);

    expect(after.cards[frenchHill]!.tokens).toEqual({});
    expect(after.cards[southside]!.tokens).toEqual({});
    expect(drawnCards(events)).toEqual([secrets, afterSurge]);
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

describe('the topmost Power treachery in the discard resolving its revelation again, or an incursion at your location', () => {
  const toil = instanceId('toil');
  const hexOnTop = instanceId('hex_on_top');
  const topPower = instanceId('top_power');
  const lowerPower = instanceId('lower_power');
  const nextInDeck = instanceId('next_in_deck');
  const toilDecision = decisionId('toil');
  const topmostPower = eachInZone(encounterDiscard, {
    typeCode: 'treachery',
    trait: trait('Power'),
    first: fixed(1),
  });
  /** "You must either: resolve the topmost Power treachery's revelation in the discard, or an incursion here." */
  const toilTreachery = blankTreachery('toil_treachery', {
    abilities: [
      whenRevealed(
        youMustEither(toilDecision, 'toil.prompt', [
          {
            id: 'revelation',
            label: 'toil.revelation',
            when: thereAre(topmostPower, { min: 1 }),
            effects: [forEachCard(topmostPower, resolveRevelationOf(thatCard()))],
          },
          { id: 'incursion', label: 'toil.incursion', effects: [resolveIncursion(yourLocation())] },
        ]),
      ),
    ],
  });
  const power = { traits: [trait('Power')] };
  const oneBreachHere = blankTreachery('one_breach_here', {
    ...power,
    abilities: [whenRevealed(placeBreachesOn(yourLocation(), 1))],
  });
  const twoBreachesHere = blankTreachery('two_breaches_here', {
    ...power,
    abilities: [whenRevealed(placeBreachesOn(yourLocation(), 2))],
  });
  const hexTwoBreachesHere = blankTreachery('hex_two_breaches_here', {
    traits: [trait('Hex')],
    abilities: [whenRevealed(placeBreachesOn(yourLocation(), 2))],
  });

  /**
   * Toil and Trouble on top of the encounter deck, a plain treachery below it so the discard is not
   * shuffled back as the deck runs out. The discard holds, top down, a Hex treachery and
   * two Power treacheries; the top one places 1 breach on its drawer's location, the others 2.
   */
  const withPowersInDiscard = () =>
    arkham()
      .withCard(toil, toilTreachery, { kind: 'encounterDeck' })
      .withCard(nextInDeck, blankTreachery('next_in_deck'), { kind: 'encounterDeck' })
      .withCard(hexOnTop, hexTwoBreachesHere, encounterDiscard)
      .withCard(topPower, oneBreachHere, encounterDiscard)
      .withCard(lowerPower, twoBreachesHere, encounterDiscard)
      .start();

  it('resolves only the top Power treachery in the discard, 1 breach in Rivertown where alice is, and leaves it there', () => {
    const { context, state } = withPowersInDiscard();
    const asked = stateAfter(context, state, encounterDraw(alice), resolveRevelation('toil'));

    const after = stateAfter(context, asked, answer('toil', 'revelation'));

    expect(after.cards[rivertown]!.tokens).toEqual({ breach: 1 });
    expect(after.cards[topPower]!.zone).toEqual(encounterDiscard);
  });

  it('resolves an incursion at Rivertown, where alice is, when she picks that', () => {
    const { context, state } = withPowersInDiscard();
    const asked = stateAfter(context, state, encounterDraw(alice), resolveRevelation('toil'));

    const after = stateAfter(context, asked, answer('toil', 'incursion'));

    expect(after.cards[rivertown]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[southside]!.tokens).toEqual({ breach: 1 });
    expect(after.cards[frenchHill]!.tokens).toEqual({ breach: 1 });
  });

  it('resolves the incursion at Rivertown without asking when only a Hex treachery lies in the discard', () => {
    const { context, state } = arkham()
      .withCard(toil, toilTreachery, { kind: 'encounterDeck' })
      .withCard(nextInDeck, blankTreachery('next_in_deck'), { kind: 'encounterDeck' })
      .withCard(hexOnTop, hexTwoBreachesHere, encounterDiscard)
      .start();

    const after = stateAfter(context, state, encounterDraw(alice), resolveRevelation('toil'));

    expect(after.cards[rivertown]!.tokens).toEqual({ doom: 1 });
    expect(after.pending).toEqual([]);
  });

  it('asks bob, who drew it, not alice, the lead', () => {
    const { context, state } = withPowersInDiscard();

    const asked = stateAfter(context, state, encounterDraw(bob), resolveRevelation('toil'));

    expect(asked.pending.map((decision) => [decision.id, decision.decider])).toEqual([
      ['toil', { kind: 'investigator', investigatorId: bob }],
    ]);
  });

  it('opens the by-hand page of a Power treachery the game runs no rules of, which stays in the discard once done', () => {
    const byHandOnTop = instanceId('by_hand_on_top');
    const { context, state } = arkham()
      .withCard(toil, toilTreachery, { kind: 'encounterDeck' })
      .withCard(nextInDeck, blankTreachery('next_in_deck'), { kind: 'encounterDeck' })
      .withCard(
        byHandOnTop,
        blankTreachery('by_hand_power', { ...power, byHand: true }),
        encounterDiscard,
      )
      .start();
    const asked = stateAfter(context, state, encounterDraw(alice), resolveRevelation('toil'));

    const byHandPage = stateAfter(context, asked, answer('toil', 'revelation'));
    const done = stateAfter(context, byHandPage, answer('byHand:by_hand_on_top', 'done'));

    expect(byHandPage.pending.map((decision) => [decision.id, decision.kind])).toEqual([
      ['byHand:by_hand_on_top', 'byHand'],
    ]);
    expect(done.pending).toEqual([]);
    expect(done.cards[byHandOnTop]!.zone).toEqual(encounterDiscard);
  });

  it('takes a Power treachery whose revelation attaches it out of the discard, onto Rivertown filled to 3 breaches', () => {
    const gatewayOnTop = instanceId('gateway_on_top');
    const gatewayTreachery = blankTreachery('gateway_treachery', {
      ...power,
      abilities: [whenRevealed(attachAtRandom(), placeBreachesOn(thisLocation(), { upTo: 3 }))],
    });
    const { context, state } = newGame()
      .withScenarioTokens(['breach'])
      .withLocation(rivertown, blankLocation('rivertown'), { breaches: 1 })
      .withInvestigator(alice, { locationId: rivertown })
      .withCard(toil, toilTreachery, { kind: 'encounterDeck' })
      .withCard(nextInDeck, blankTreachery('next_in_deck'), { kind: 'encounterDeck' })
      .withCard(gatewayOnTop, gatewayTreachery, encounterDiscard)
      .start();
    const asked = stateAfter(context, state, encounterDraw(alice), resolveRevelation('toil'));

    const after = stateAfter(context, asked, answer('toil', 'revelation'));

    expect(after.cards[gatewayOnTop]!.zone).toEqual(attachedTo(rivertown));
    expect(after.cards[rivertown]!.tokens).toEqual({ breach: 3 });
  });

  it('refuses to resolve again the revelation of a drawn card that is resolving', () => {
    const { context, state } = arkham()
      .withCard(toil, toilTreachery, { kind: 'resolving' })
      .start();

    expect(
      rejectionFrom(context, state, {
        type: 'ResolveRevelationOf',
        cardId: toil,
        investigatorId: alice,
      }),
    ).toEqual({ code: 'resolvingRevelation', cardId: toil });
  });
});

describe('a treachery attached to a random location, which it fills up to 3 breaches', () => {
  const gateway = instanceId('gateway');
  /** "Attach to a random location. Place breaches on attached location until there are exactly 3." */
  const gatewayTreachery = blankTreachery('gateway_treachery', {
    abilities: [whenRevealed(attachAtRandom(), placeBreachesOn(thisLocation(), { upTo: 3 }))],
  });

  it('attaches to the one of the 4 locations picked at random and fills it up to 3 breaches', () => {
    const { context, state } = arkham()
      .withCard(gateway, gatewayTreachery, { kind: 'encounterDeck' })
      .start();

    const { events, state: after } = runFrom(context, state, [
      encounterDraw(alice),
      resolveRevelation('gateway'),
    ]);

    const [host] = events.flatMap((event) =>
      event.type === 'PickedAtRandom' && 'card' in event.picked ? [event.picked.card] : [],
    );
    expect(after.cards[gateway]!.zone).toEqual(attachedTo(host!));
    expect(after.cards[host!]!.tokens).toEqual({ breach: 3 });
  });

  it.each([
    { held: 0, what: 'places 3' },
    { held: 2, what: 'places 1' },
    { held: 3, what: 'places none, so no incursion' },
  ])('$what on the only location, holding $held breaches', ({ held }) => {
    const { context, state } = newGame()
      .withScenarioTokens(['breach'])
      .withLocation(rivertown, blankLocation('rivertown'), { breaches: held })
      .withInvestigator(alice, { locationId: rivertown })
      .withCard(gateway, gatewayTreachery, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(context, state, encounterDraw(alice), resolveRevelation('gateway'));

    expect(after.cards[gateway]!.zone).toEqual(attachedTo(rivertown));
    expect(after.cards[rivertown]!.tokens).toEqual({ breach: 3 });
    expect(after.meta.incursions).toBeUndefined();
  });
});

describe('an enemy that places 1 breach on each location it enters', () => {
  const witness = instanceId('witness');
  /** "Forced – After Witness of Chaos enters a location: Place 1 breach on that location." */
  const witnessEnemy = blankEnemy('witness_enemy', {
    abilities: [whenEntersLocation(placeBreachesOn(thisLocation(), 1))],
  });

  it('places 1 breach on Southside as it moves there from the Merchant District', () => {
    const table = PlayTable.start(
      arkham().withCard(witness, witnessEnemy, atLocation(merchantDistrict)).withTurnOf(alice),
    );

    table.moveEnemy(witness, southside);

    expect(table.state.cards[southside]!.tokens).toEqual({ breach: 1 });
    expect(table.state.cards[merchantDistrict]!.tokens).toEqual({});
  });

  it('places 1 breach on Rivertown as it spawns there, engaged with alice who drew it', () => {
    const { context, state } = arkham()
      .withCard(witness, witnessEnemy, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(context, state, encounterDraw(alice));

    expect(after.cards[witness]!.zone).toEqual(engagedWith(alice));
    expect(after.cards[rivertown]!.tokens).toEqual({ breach: 1 });
  });

  it('places 1 breach on Southside as alice, engaged with it, moves there from Rivertown', () => {
    const table = PlayTable.start(
      arkham().withCard(witness, witnessEnemy, engagedWith(alice)).withTurnOf(alice),
    );

    table.moveTo(alice, southside);
    table.play(answer('attackOfOpportunity:witness', 'skip'));

    expect(table.state.cards[southside]!.tokens).toEqual({ breach: 1 });
    expect(table.state.cards[rivertown]!.tokens).toEqual({});
  });

  it('places no breach on Southside as it engages alice who moves in there', () => {
    const table = PlayTable.start(
      arkham().withCard(witness, witnessEnemy, atLocation(southside)).withTurnOf(alice),
    );

    table.moveTo(alice, southside);

    expect(table.state.cards[witness]!.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[southside]!.tokens).toEqual({});
  });
});

describe('a treachery placing 1 breach on different random locations (placeBreachesAtRandom)', () => {
  const rift = instanceId('rift');

  it.each<{ what: string; count: ScaledValue; picked: number }>([
    { what: '1 more than the 2 investigators', count: { fixed: 1, perInvestigator: 1 }, picked: 3 },
    { what: '9, more than the 4 locations in play', count: fixed(9), picked: 4 },
  ])(
    'picks $picked different locations for $what and places 1 breach on each',
    ({ count, picked }) => {
      const riftTreachery = blankTreachery('rift_treachery', {
        abilities: [whenRevealed(placeBreachesAtRandom(count))],
      });
      const { context, state } = arkham()
        .withCard(rift, riftTreachery, { kind: 'encounterDeck' })
        .start();

      const { events, state: after } = runFrom(context, state, [
        encounterDraw(alice),
        resolveRevelation('rift'),
      ]);

      const locations = pickedCards(events);
      expect(new Set(locations).size).toBe(picked);
      for (const id of locations) expect(after.cards[id]!.tokens).toEqual({ breach: 1 });
    },
  );

  it('picks the same locations when replayed from the same state, and moves the RNG on', () => {
    const riftTreachery = blankTreachery('rift_treachery', {
      abilities: [whenRevealed(placeBreachesAtRandom(fixed(2)))],
    });
    const { context, state } = arkham()
      .withCard(rift, riftTreachery, { kind: 'encounterDeck' })
      .start();
    const steps = [encounterDraw(alice), resolveRevelation('rift')];

    const first = runFrom(context, state, steps);
    const again = runFrom(context, state, steps);

    expect(pickedCards(again.events)).toEqual(pickedCards(first.events));
    expect(first.state.meta.rngState).not.toEqual(state.meta.rngState);
  });
});

/** The cards `events` picked at random, in the order they were picked. */
function pickedCards(events: readonly Event[]): InstanceId[] {
  return events.flatMap((event) =>
    event.type === 'PickedAtRandom' && 'card' in event.picked ? [event.picked.card] : [],
  );
}

describe('breaches placed on 2 random locations one at a time', () => {
  const chaosManifest = instanceId('chaos_manifest');
  const chariot: CardStats = {
    ...blankAgenda('the_chariot', fixed(7)),
    tokenReplacements: [
      {
        token: 'doom',
        onto: 'self',
        change: { kind: 'breachesInstead', onRandomLocations: fixed(2) },
      },
    ],
  };

  /**
   * Only Rivertown and Southside, connected, each with 3 breaches. The first pick's breach is an
   * incursion whose breach on the other location is an incursion there too; only then does the
   * second pick's own breach go on, placed directly, so it lands on that emptied location.
   * Placing both breaches before any incursion would leave both locations without breaches.
   */
  const twoFullLocations = () =>
    newGame()
      .withScenarioTokens(['breach'])
      .withLocation(rivertown, blankLocation('rivertown'), { breaches: 3 })
      .withLocation(southside, blankLocation('southside'), { breaches: 3 })
      .withConnection(rivertown, southside)
      .withInvestigator(alice, { locationId: rivertown })
      .withAgenda(agenda, chariot);

  it('resolves the first pick’s incursion before the second pick’s breach, from a treachery', () => {
    const chaosManifestTreachery = blankTreachery('chaos_manifest_treachery', {
      abilities: [whenRevealed(placeBreachesAtRandom(fixed(2)))],
    });
    const { context, state } = twoFullLocations()
      .withCard(chaosManifest, chaosManifestTreachery, { kind: 'encounterDeck' })
      .withCard(instanceId('keeps_deck_from_reshuffling'), blankTreachery('filler'), {
        kind: 'encounterDeck',
      })
      .start();

    const { events, state: after } = runFrom(context, state, [
      encounterDraw(alice),
      resolveRevelation('chaos_manifest'),
    ]);

    const [first, second] = pickedCards(events);
    expect(after.cards[first!]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[second!]!.tokens).toEqual({ doom: 1, breach: 1 });
  });

  it('resolves the first pick’s incursion before the second pick’s breach, from doom The Chariot turns into breaches', () => {
    const { context, state } = twoFullLocations().start();

    const { events, state: after } = runFrom(context, state, [placeDoomOnAgenda(1)]);

    const [first, second] = pickedCards(events);
    expect(after.cards[first!]!.tokens).toEqual({ doom: 1 });
    expect(after.cards[second!]!.tokens).toEqual({ doom: 1, breach: 1 });
  });
});

describe('an agenda whose doom becomes breaches (tokenReplacements breachesInstead)', () => {
  const chariot: CardStats = {
    ...blankAgenda('the_chariot', fixed(7)),
    tokenReplacements: [
      {
        token: 'doom',
        onto: 'self',
        change: { kind: 'breachesInstead', onRandomLocations: { fixed: 1, perInvestigator: 1 } },
      },
    ],
  };

  it('places 1 breach on 1 more random locations than investigators instead of doom on the agenda', () => {
    const { context, state } = arkham().withAgenda(agenda, chariot).start();

    const after = stateAfter(context, state, placeDoomOnAgenda(1));

    const breached = Object.values(after.cards).filter((card) => card.tokens.breach === 1);
    expect(after.cards[agenda]!.tokens).toEqual({});
    expect(breached).toHaveLength(3);
  });
});

describe('an act that hands its breaches on to the next act (onAdvance passesOn)', () => {
  const darkKnowledge = {
    ...blankAct('dark_knowledge'),
    onAdvance: { passesOn: ['breach'] } as const,
  };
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
