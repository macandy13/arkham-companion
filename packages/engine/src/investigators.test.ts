import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  checkInvariants,
  type Command,
  engagedWith,
  execute,
  instanceId,
  investigatorId,
  newGame,
  perInvestigator,
  placeYourClues,
  takeDamageAndHorror,
  type WoundKind,
} from './index';
import { answer, investigatorOf, rejectionFrom, stateAfter, tokensOf } from '../test/utils';
import { heal } from './abilities/dsl';

const hall = instanceId('hall');
const cellar = instanceId('cellar');
const attic = instanceId('attic');
const alice = investigatorId('alice');
const bob = investigatorId('bob');

/** 1 clue per investigator. */
const hallCard = blankLocation('hall', { clues: perInvestigator(1) });
/** 2 clues per investigator. */
const cellarCard = blankLocation('cellar', { clues: perInvestigator(2) });
const atticCard = blankLocation('attic', { clues: perInvestigator(1) });

/**
 * The hall, revealed with its clues, connected to the unrevealed cellar; the
 * unrevealed attic is unconnected. No investigators yet.
 */
const hallCellarAttic = newGame()
  .withLocation(hall, hallCard, { revealed: true })
  .withLocation(cellar, cellarCard)
  .withLocation(attic, atticCard)
  .withConnection(hall, cellar);

/**
 * The table with alice (seat 0) in the hall and bob (seat 1) without a
 * location: two investigators, so the hall has 2 clues and the cellar 4.
 */
const aliceInHallBobNowhere = hallCellarAttic
  .withInvestigator(alice, { locationId: hall })
  .withInvestigator(bob);

describe('MoveInvestigator', () => {
  const { context, state } = aliceInHallBobNowhere.start();

  it('moves along a connection and reveals the destination with its clues', () => {
    const result = execute(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: cellar,
    });

    expect(result.events.map((e) => e.type)).toEqual([
      'InvestigatorMoved',
      'CardFlipped',
      'TokensChanged',
    ]);
    expect(investigatorOf(result.state, alice).locationId).toBe(cellar);
    expect(result.state.cards[cellar]).toMatchObject({ faceUp: true, tokens: { clue: 4 } });
    expect(checkInvariants(result.state)).toEqual([]);
  });

  it('does not reveal a destination that is already revealed', () => {
    const atCellar = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: cellar,
    });

    const result = execute(context, atCellar, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: hall,
    });

    expect(result.events.map((e) => e.type)).toEqual(['InvestigatorMoved']);
  });

  it('rejects a location that is not connected', () => {
    expect(
      rejectionFrom(context, state, { type: 'MoveInvestigator', investigatorId: alice, to: attic }),
    ).toEqual({
      code: 'notConnected',
      from: hall,
      to: attic,
    });
  });

  it('allows an unconnected destination when connections are ignored', () => {
    const moved = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: attic,
      ignoreConnections: true,
    });

    expect(investigatorOf(moved, alice).locationId).toBe(attic);
    expect(moved.cards[attic]?.faceUp).toBe(true);
  });

  it('places an investigator without a location anywhere in play', () => {
    const placed = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: bob,
      to: attic,
    });

    expect(investigatorOf(placed, bob).locationId).toBe(attic);
  });

  it('rejects moving to the current location', () => {
    expect(
      rejectionFrom(context, state, { type: 'MoveInvestigator', investigatorId: alice, to: hall }),
    ).toEqual({
      code: 'alreadyAtLocation',
      investigatorId: alice,
      locationId: hall,
    });
  });

  it('rejects an unknown investigator', () => {
    const rejection = rejectionFrom(context, state, {
      type: 'MoveInvestigator',
      investigatorId: investigatorId('nobody'),
      to: cellar,
    });

    expect(rejection.code).toBe('unknownInvestigator');
  });

  it('rejects a destination that is not on a map', () => {
    const rejection = rejectionFrom(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: instanceId('nowhere'),
    });

    expect(rejection.code).toBe('unknownCard');
  });

  it('rejects a defeated investigator', () => {
    const defeated = stateAfter(context, state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'damage',
      delta: 8,
    });

    expect(
      rejectionFrom(context, defeated, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: cellar,
      }),
    ).toEqual({
      code: 'investigatorNotActive',
      investigatorId: alice,
    });
  });
});

describe('heal', () => {
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, {
      locationId: hall,
      health: 5,
      sanity: 5,
      tokens: { damage: 2, horror: 1 },
    })
    .start();

  it.each<{ stat: WoundKind; amount: number; left: { damage: number; horror: number } }>([
    { stat: 'damage', amount: 1, left: { damage: 1, horror: 1 } },
    { stat: 'damage', amount: 3, left: { damage: 0, horror: 1 } },
    { stat: 'horror', amount: 3, left: { damage: 2, horror: 0 } },
  ])(
    'heals $amount $stat of 2 damage and 1 horror, as much as there is',
    ({ stat, amount, left }) => {
      const healed = stateAfter(context, state, heal(stat, amount, alice));

      expect(tokensOf(healed, alice)).toMatchObject(left);
    },
  );

  it('changes nothing once the horror is healed', () => {
    const unhurt = stateAfter(context, state, heal('horror', 1, alice));

    expect(execute(context, unhurt, heal('horror', 1, alice)).events).toEqual([]);
  });

  it.each([0, -1, 1.5])('rejects healing %s', (amount) => {
    expect(rejectionFrom(context, state, heal('damage', amount, alice))).toMatchObject({
      code: 'invalidTokenDelta',
    });
  });
});

describe('DrawCards', () => {
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall })
    .start();
  const drawThree: Command = { type: 'DrawCards', investigatorId: alice, amount: 3 };

  it('leaves drawing 3 cards to alice, as the game holds no player cards, and changes nothing', () => {
    const { events, state: after } = execute(context, state, drawThree);

    expect(events).toEqual([
      {
        type: 'CommandDeferred',
        command: { type: 'DrawCards', investigatorId: alice, amount: 3 },
      },
    ]);
    expect(after).toEqual(state);
  });

  it('leaves discarding 4 cards from her hand to alice, and changes nothing', () => {
    const discard: Command = { type: 'DiscardFromHand', investigatorId: alice, amount: 4 };

    const { events, state: after } = execute(context, state, discard);

    expect(events).toEqual([{ type: 'CommandDeferred', command: discard }]);
    expect(after).toEqual(state);
  });

  it('rejects alice once she is defeated', () => {
    const defeated = stateAfter(context, state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'damage',
      delta: 8,
    });

    expect(rejectionFrom(context, defeated, drawThree)).toEqual({
      code: 'investigatorNotActive',
      investigatorId: alice,
    });
  });
});

describe('GainResources', () => {
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, { locationId: hall, tokens: { resource: 5 } })
    .start();

  it('gives alice, at 5 resources, the 2 resources of a card effect', () => {
    const after = stateAfter(context, state, {
      type: 'GainResources',
      investigatorId: alice,
      amount: 2,
    });

    expect(tokensOf(after, alice).resource).toBe(7);
  });

  it.each([0, -1, 1.5])('rejects gaining %s resources', (amount) => {
    expect(
      rejectionFrom(context, state, { type: 'GainResources', investigatorId: alice, amount }),
    ).toMatchObject({ code: 'invalidTokenDelta' });
  });
});

describe('SpendResources', () => {
  const ghoul = instanceId('ghoul');
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, { locationId: hall, tokens: { resource: 2 } })
    .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
    .withTurnOf(alice)
    .start();

  it('takes the cost of a card off alice, at 2 resources', () => {
    const after = stateAfter(context, state, {
      type: 'SpendResources',
      investigatorId: alice,
      amount: 1,
    });

    expect(tokensOf(after, alice).resource).toBe(1);
  });

  it('pays while the attack of opportunity her resource action provoked is open', () => {
    const attacked = stateAfter(context, state, {
      type: 'GainResources',
      investigatorId: alice,
      amount: 1,
      asAction: true,
    });

    const after = stateAfter(context, attacked, {
      type: 'SpendResources',
      investigatorId: alice,
      amount: 1,
    });

    expect(after.pending).toHaveLength(1);
    expect(tokensOf(after, alice).resource).toBe(1);
  });

  it.each([
    { amount: 3, code: 'tooFewTokens' },
    { amount: 0, code: 'invalidTokenDelta' },
  ])('rejects spending $amount of her 2 resources', ({ amount, code }) => {
    expect(
      rejectionFrom(context, state, { type: 'SpendResources', investigatorId: alice, amount }),
    ).toMatchObject({ code });
  });
});

describe('PlayCard', () => {
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, { locationId: hall, tokens: { resource: 3 } })
    .start();

  it('leaves the card alice plays to the players, as the game holds no player cards', () => {
    const { events } = execute(context, state, { type: 'PlayCard', investigatorId: alice });

    expect(events).toEqual([
      { type: 'CommandDeferred', command: { type: 'PlayCard', investigatorId: alice } },
    ]);
  });

  it.each([
    { cost: 0, left: 3 },
    { cost: 2, left: 1 },
    { cost: 3, left: 0 },
  ])('spends a cost of $cost of her 3 resources, leaving $left', ({ cost, left }) => {
    const played = stateAfter(context, state, { type: 'PlayCard', investigatorId: alice, cost });

    expect(tokensOf(played, alice).resource).toBe(left);
  });

  it('spends the cost before leaving the card to the players', () => {
    const play: Command = { type: 'PlayCard', investigatorId: alice, cost: 2 };

    expect(execute(context, state, play).events).toEqual([
      { type: 'TokensChanged', investigatorId: alice, token: 'resource', delta: -2 },
      { type: 'CommandDeferred', command: play },
    ]);
  });

  it('rejects a cost of 4, more than her 3 resources', () => {
    expect(
      rejectionFrom(context, state, { type: 'PlayCard', investigatorId: alice, cost: 4 }),
    ).toMatchObject({ code: 'tooFewTokens', token: 'resource', held: 3, delta: -4 });
  });

  it.each([-1, 1.5])('rejects a cost of %s', (cost) => {
    expect(
      rejectionFrom(context, state, { type: 'PlayCard', investigatorId: alice, cost }),
    ).toMatchObject({ code: 'invalidTokenDelta' });
  });
});

describe('AdjustInvestigator', () => {
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, {
      locationId: hall,
      health: 3,
      sanity: 2,
      tokens: { clue: 1 },
    })
    .start();

  it('changes damage, horror, clues and resources', () => {
    const adjusted = stateAfter(
      context,
      state,
      { type: 'AdjustInvestigator', investigatorId: alice, token: 'damage', delta: 2 },
      { type: 'AdjustInvestigator', investigatorId: alice, token: 'horror', delta: 1 },
      { type: 'AdjustInvestigator', investigatorId: alice, token: 'clue', delta: 2 },
      { type: 'AdjustInvestigator', investigatorId: alice, token: 'resource', delta: -3 },
    );

    expect(investigatorOf(adjusted, alice)).toMatchObject({ status: 'active' });
    expect(tokensOf(adjusted, alice)).toMatchObject({ damage: 2, horror: 1, clue: 3, resource: 2 });
  });

  it('defeats the investigator when damage reaches health', () => {
    const result = execute(context, state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'damage',
      delta: 3,
    });

    expect(result.events.slice(0, 2).map((e) => e.type)).toEqual([
      'TokensChanged',
      'InvestigatorDefeated',
    ]);
    expect(result.events[1]).toMatchObject({ cause: 'damage' });
    expect(investigatorOf(result.state, alice).status).toBe('defeated');
  });

  it('defeats the investigator when horror reaches sanity', () => {
    const defeated = stateAfter(context, state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'horror',
      delta: 5,
    });

    expect(investigatorOf(defeated, alice)).toMatchObject({ status: 'defeated' });
    expect(tokensOf(defeated, alice)).toMatchObject({ horror: 5 });
  });

  it('does not defeat the investigator while health and sanity remain', () => {
    const hurt = stateAfter(context, state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'damage',
      delta: 2,
    });

    expect(investigatorOf(hurt, alice).status).toBe('active');
  });

  it('rejects a counter dropping below zero', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'AdjustInvestigator',
        investigatorId: alice,
        token: 'clue',
        delta: -2,
      }),
    ).toEqual({
      code: 'tooFewTokens',
      investigatorId: alice,
      token: 'clue',
      held: 1,
      delta: -2,
    });
  });

  it('rejects a zero delta', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'AdjustInvestigator',
        investigatorId: alice,
        token: 'clue',
        delta: 0,
      }).code,
    ).toBe('invalidTokenDelta');
  });

  it('rejects adjusting a defeated investigator', () => {
    // Bob stays in the game, so the scenario goes on after Alice's defeat.
    const withBob = hallCellarAttic
      .withInvestigator(alice, { locationId: hall, health: 3 })
      .withInvestigator(bob)
      .start();
    const defeated = stateAfter(withBob.context, withBob.state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'damage',
      delta: 3,
    });

    expect(
      rejectionFrom(withBob.context, defeated, {
        type: 'AdjustInvestigator',
        investigatorId: alice,
        token: 'resource',
        delta: 1,
      }).code,
    ).toBe('investigatorNotActive');
  });

  it('keeps the starting player count after a defeat', () => {
    const { context, state } = aliceInHallBobNowhere.start();

    const defeated = stateAfter(context, state, {
      type: 'AdjustInvestigator',
      investigatorId: alice,
      token: 'damage',
      delta: 8,
    });

    expect(defeated.meta.playerCount).toBe(2);
  });
});

describe('TakeDamageAndHorror', () => {
  /** Alice is 1 damage and 1 horror from defeat: health 3 with 2 damage, sanity 2 with 1 horror. */
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, {
      locationId: hall,
      health: 3,
      sanity: 2,
      tokens: { damage: 2, horror: 1 },
    })
    .start();
  const aliceTakes = (damage: number, horror: number): Command =>
    takeDamageAndHorror({ damage, horror }, alice);

  it('places both on alice before the defeat either causes, so neither is lost', () => {
    const result = execute(context, state, aliceTakes(1, 1));

    expect(result.events.slice(0, 3)).toMatchObject([
      { type: 'TokensChanged', token: 'damage', delta: 1 },
      { type: 'TokensChanged', token: 'horror', delta: 1 },
      { type: 'InvestigatorDefeated', cause: 'damageAndHorror' },
    ]);
    expect(investigatorOf(result.state, alice)).toMatchObject({ status: 'defeated' });
    expect(tokensOf(result.state, alice)).toMatchObject({ damage: 3, horror: 2 });
  });

  it.each([
    { damage: 1, horror: 0, cause: 'damage' },
    { damage: 0, horror: 1, cause: 'horror' },
    { damage: 1, horror: 1, cause: 'damageAndHorror' },
  ])(
    'defeats alice by $cause with $damage damage and $horror horror',
    ({ damage, horror, cause }) => {
      const result = execute(context, state, aliceTakes(damage, horror));

      expect(result.events).toContainEqual(
        expect.objectContaining({ type: 'InvestigatorDefeated', cause }),
      );
    },
  );

  it('places no horror when the horror is 0', () => {
    const result = execute(context, state, aliceTakes(1, 0));

    expect(
      result.events.filter((event) => event.type === 'TokensChanged' && 'investigatorId' in event),
    ).toEqual([{ type: 'TokensChanged', investigatorId: alice, token: 'damage', delta: 1 }]);
    expect(tokensOf(result.state, alice).horror).toBe(1);
  });

  it.each([
    { damage: 0, horror: 0 },
    { damage: -1, horror: 1 },
    { damage: 1, horror: 0.5 },
  ])('rejects $damage damage and $horror horror', ({ damage, horror }) => {
    expect(rejectionFrom(context, state, aliceTakes(damage, horror))).toEqual({
      code: 'invalidWounds',
      damage,
      horror,
    });
  });
});

describe('damage and horror a card deals', () => {
  const curse = instanceId('curse');
  /** Alice in the hall, unhurt: health 5, sanity 5. */
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, {
      locationId: hall,
      health: 5,
      sanity: 5,
    })
    .start();
  /** The curse's revelation deals alice 2 damage and 1 horror, `direct` or not. */
  const curseDeals = (wounds: { direct?: true } = {}): Command => ({
    ...takeDamageAndHorror({ damage: 2, horror: 1 }, alice),
    ...wounds,
    source: { cardId: curse, window: 'revealed' },
  });

  it('asks alice first, starting from 2 damage and 1 horror, as her assets may take some', () => {
    const asked = stateAfter(context, state, curseDeals());

    expect(asked.pending).toMatchObject([
      {
        id: 'wounds:curse:alice',
        subject: curse,
        decider: { kind: 'investigator', investigatorId: alice },
        options: [
          {
            id: 'take',
            amounts: {
              damage: { default: 2, min: 0, max: 2 },
              horror: { default: 1, min: 0, max: 1 },
            },
          },
        ],
      },
    ]);
    expect(tokensOf(asked, alice)).toMatchObject({ damage: 0, horror: 0 });
  });

  it.each([
    { left: 'all of it', amounts: { damage: 2, horror: 1 }, damage: 2, horror: 1 },
    {
      left: '1 damage, as an ally takes the other and the horror',
      amounts: { damage: 1, horror: 0 },
      damage: 1,
      horror: 0,
    },
    {
      left: 'nothing, as her assets take it all',
      amounts: { damage: 0, horror: 0 },
      damage: 0,
      horror: 0,
    },
  ])('places on alice what she leaves on herself: $left', ({ amounts, damage, horror }) => {
    const asked = stateAfter(context, state, curseDeals());

    const after = stateAfter(context, asked, { ...answer('wounds:curse:alice', 'take'), amounts });

    expect(after.pending).toEqual([]);
    expect(tokensOf(after, alice)).toMatchObject({ damage, horror });
  });

  it('places direct damage and horror on alice at once', () => {
    const after = stateAfter(context, state, curseDeals({ direct: true }));

    expect(after.pending).toEqual([]);
    expect(tokensOf(after, alice)).toMatchObject({ damage: 2, horror: 1 });
  });
});

describe('damage and horror divided as the investigator wishes (TakeDividedWounds)', () => {
  const terror = instanceId('terror');
  /** Alice in the hall, unhurt: health 5, sanity 5. */
  const { context, state } = hallCellarAttic
    .withInvestigator(alice, { locationId: hall, health: 5, sanity: 5 })
    .start();
  /** The terror's revelation: alice takes 3 damage or horror, divided as she wishes. */
  const terrorDeals3: Command = {
    type: 'TakeDividedWounds',
    investigatorId: alice,
    total: 3,
    source: { cardId: terror, window: 'revealed' },
  };

  it('asks alice for damage and horror of 0 to 3 each, at most 3 together, starting from 1 and 2', () => {
    const asked = stateAfter(context, state, terrorDeals3);

    expect(asked.pending).toMatchObject([
      {
        id: 'dividedWounds:terror:alice',
        subject: terror,
        decider: { kind: 'investigator', investigatorId: alice },
        options: [
          {
            id: 'take',
            amounts: {
              damage: { default: 1, min: 0, max: 3 },
              horror: { default: 2, min: 0, max: 3 },
            },
            amountsAtMost: 3,
          },
        ],
      },
    ]);
    expect(tokensOf(asked, alice)).toMatchObject({ damage: 0, horror: 0 });
  });

  it.each([
    { split: 'all 3 as damage', amounts: { damage: 3, horror: 0 } },
    { split: 'all 3 as horror', amounts: { damage: 0, horror: 3 } },
    { split: '1 and 1, as an ally takes the third', amounts: { damage: 1, horror: 1 } },
  ])('places on alice what she keeps: $split', ({ amounts }) => {
    const asked = stateAfter(context, state, terrorDeals3);

    const after = stateAfter(context, asked, {
      ...answer('dividedWounds:terror:alice', 'take'),
      amounts,
    });

    expect(after.pending).toEqual([]);
    expect(tokensOf(after, alice)).toMatchObject(amounts);
  });

  it('refuses 2 damage and 2 horror, more than the 3 to divide', () => {
    const asked = stateAfter(context, state, terrorDeals3);

    const rejection = rejectionFrom(context, asked, {
      ...answer('dividedWounds:terror:alice', 'take'),
      amounts: { damage: 2, horror: 2 },
    });

    expect(rejection).toMatchObject({ code: 'amountsAboveTotal', total: 4, max: 3 });
  });

  it('asks nothing and places nothing when there is nothing to divide', () => {
    const after = stateAfter(context, state, { ...terrorDeals3, total: 0 });

    expect(after.pending).toEqual([]);
    expect(tokensOf(after, alice)).toMatchObject({ damage: 0, horror: 0 });
  });
});

describe('DiscoverClues', () => {
  const { context, state } = aliceInHallBobNowhere.start();

  it('moves clues from the location to the investigator', () => {
    const discovered = stateAfter(context, state, {
      type: 'DiscoverClues',
      investigatorId: alice,
      locationId: hall,
      amount: 1,
    });

    expect(discovered.cards[hall]?.tokens.clue).toBe(1);
    expect(tokensOf(discovered, alice).clue).toBe(1);
    expect(checkInvariants(discovered)).toEqual([]);
  });

  it('rejects more clues than the location has', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: hall,
        amount: 3,
      }),
    ).toEqual({ code: 'notEnoughClues', cardId: hall, available: 2, requested: 3 });
  });

  it('rejects an investigator who is elsewhere', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'DiscoverClues',
        investigatorId: bob,
        locationId: hall,
        amount: 1,
      }),
    ).toEqual({ code: 'investigatorNotAtLocation', investigatorId: bob, locationId: hall });
  });

  it('rejects a non-positive amount', () => {
    expect(
      rejectionFrom(context, state, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: hall,
        amount: 0,
      }).code,
    ).toBe('invalidTokenDelta');
  });
});

describe('placing your clues on your location (placeYourClues)', () => {
  it.each([
    { clues: 2, amount: 1, kept: 1, onHall: 1 },
    { clues: 1, amount: 3, kept: 0, onHall: 1 },
    { clues: 0, amount: 2, kept: 0, onHall: 0 },
  ])(
    "places $amount of alice's $clues clues on the hall: she keeps $kept",
    ({ clues, amount, kept, onHall }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 0 })
        .withInvestigator(alice, { locationId: hall, tokens: { clue: clues } })
        .start();

      const placed = stateAfter(context, state, placeYourClues(amount, alice));

      expect(tokensOf(placed, alice).clue).toBe(kept);
      expect(placed.cards[hall]?.tokens.clue ?? 0).toBe(onHall);
      expect(checkInvariants(placed)).toEqual([]);
    },
  );

  it('places nothing for an investigator who is not on the map', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(bob, { tokens: { clue: 1 } })
      .start();

    const placed = stateAfter(context, state, placeYourClues(1, bob));

    expect(tokensOf(placed, bob).clue).toBe(1);
  });

  it('places no clues for an investigator who has left the scenario', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 0 })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall, status: 'resigned', tokens: { clue: 2 } })
      .start();

    const { events } = execute(context, state, placeYourClues(1, bob));

    expect(events).toEqual([]);
  });

  it('rejects an amount that is not positive', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
      .start();

    expect(rejectionFrom(context, state, placeYourClues(0, alice))).toEqual({
      code: 'invalidTokenDelta',
      delta: 0,
    });
  });
});

describe('investigator state over a sequence of adjustments', () => {
  const adjust = (token: 'damage' | 'horror' | 'clue' | 'resource', delta: number): Command => ({
    type: 'AdjustInvestigator',
    investigatorId: alice,
    token,
    delta,
  });

  it.each([
    ['damage below health', [adjust('damage', 2)], 'active'],
    ['damage reaching health', [adjust('damage', 2), adjust('damage', 1)], 'defeated'],
    ['horror reaching sanity', [adjust('horror', 1), adjust('horror', 1)], 'defeated'],
    ['damage healed before health runs out', [adjust('damage', 2), adjust('damage', -2)], 'active'],
    ['clues and resources only', [adjust('clue', 4), adjust('resource', -5)], 'active'],
  ] as const)(
    'after %s the investigator is %s and the state is consistent',
    (_, commands, status) => {
      const { context, state } = hallCellarAttic
        .withInvestigator(alice, {
          locationId: hall,
          health: 3,
          sanity: 2,
        })
        .start();

      const end = stateAfter(context, state, ...commands);

      expect(investigatorOf(end, alice).status).toBe(status);
      expect(checkInvariants(end)).toEqual([]);
    },
  );
});
