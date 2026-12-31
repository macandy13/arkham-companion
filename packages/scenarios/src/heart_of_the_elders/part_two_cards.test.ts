import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankEnemy,
  type Command,
  blankLocation,
  blankTreachery,
  encounterDiscard,
  engagedWith,
  explorationDeck,
  instanceId,
  type InstanceId,
  investigatorId,
  type InvestigatorId,
  mapId,
  newGame,
  PlayTable,
  scenarioDeck,
  type SupplyId,
  type GameBuilder,
} from '@arkham/engine';
import { answer, cardIn, logCarrying, rejectionOf } from '@arkham/engine/test/utils';
import {
  HEART_OF_THE_ELDERS_PART_TWO_CODES,
  NO_TURNING_BACK_DECISION,
  heartOfTheEldersPartTwoCards,
} from './part_two_cards';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const codes = HEART_OF_THE_ELDERS_PART_TWO_CODES;

describe('Mouth of K’n-yan, The Depths Beneath', () => {
  const mouth = instanceId('mouth');
  const topTrap = instanceId('top_trap');
  const sidePassage = instanceId('side_passage');
  const thirdTrap = instanceId('third_trap');

  /**
   * Alice, who carries `supplies` by the campaign log, takes the Mouth's map action. The exploration
   * deck holds, from the top, a treachery, a location and another treachery.
   */
  const aliceChecksForAMap = (supplies: readonly SupplyId[]) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(mouth, cardIn(heartOfTheEldersPartTwoCards, codes.theDepthsBeneath), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: mouth })
        .withScenarioDecks([explorationDeck])
        .withCard(topTrap, blankTreachery('top_trap'), scenarioDeck(explorationDeck))
        .withCard(sidePassage, blankLocation('side_passage'), scenarioDeck(explorationDeck))
        .withCard(thirdTrap, blankTreachery('third_trap'), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: supplies }))
        .withTurnOf(alice),
    );
    table.useCardAction(alice, mouth);
    return table;
  };

  it('discards only the treachery among the top 2 cards when alice has a map, then shuffles the exploration deck', () => {
    const table = aliceChecksForAMap([FORGOTTEN_AGE_SUPPLIES.map]);

    expect(table.state.cards[topTrap]?.zone).toEqual(encounterDiscard);
    expect(table.state.cards[sidePassage]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.state.cards[thirdTrap]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.events.at(-1)).toMatchObject({
      type: 'DeckShuffled',
      zone: scenarioDeck(explorationDeck),
    });
  });

  it('discards nothing but still shuffles the exploration deck and costs alice the action when she has no map', () => {
    const table = aliceChecksForAMap([]);

    expect(table.state.cards[topTrap]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.events.at(-1)).toMatchObject({
      type: 'DeckShuffled',
      zone: scenarioDeck(explorationDeck),
    });
    expect(table.board.investigator(alice).actions).toBe(2);
  });
});

describe('Dark Hollow', () => {
  const cave = instanceId('cave');
  const darkHollow = instanceId('dark_hollow');
  const { map } = FORGOTTEN_AGE_SUPPLIES;

  it.each([
    { carrier: 'alice, who is still in the cave,', aliceCarries: [map], clues: 2 },
    { carrier: 'nobody', aliceCarries: [], clues: 4 },
  ])(
    'has $clues clues for two investigators after bob explored it when $carrier has a map',
    ({ aliceCarries, clues }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(
            cave,
            blankLocation('cave', { symbol: 'circle', connectsTo: ['triangle'] }),
            {
              revealed: true,
            },
          )
          .withInvestigator(alice, { locationId: cave })
          .withInvestigator(bob, { locationId: cave })
          .withCampaign(logCarrying({ alice: aliceCarries, bob: [] }))
          .withScenarioDecks([explorationDeck])
          .withCard(
            darkHollow,
            cardIn(heartOfTheEldersPartTwoCards, codes.darkHollow),
            scenarioDeck(explorationDeck),
          )
          .withTurnOf(bob),
      );
      table.play({ type: 'Explore', investigatorId: bob, deck: explorationDeck });
      table.play({ type: 'PutLocationIntoPlay', locationId: darkHollow, mapId: mapId('main') });

      expect(table.state.pending).toEqual([]);
      expect(table.state.cards[darkHollow]?.tokens.clue).toBe(clues);
    },
  );
});

describe('Perilous Gulch', () => {
  const gulch = instanceId('gulch');
  const camp = instanceId('camp');
  const { rope } = FORGOTTEN_AGE_SUPPLIES;

  /**
   * Alice investigates Perilous Gulch on her turn, with `result`, without rope by the campaign log;
   * bob is at `bobAt` and has `bobCarries`.
   */
  const aliceInvestigates = (
    result: 'pass' | 'fail',
    { bobAt, bobCarries }: { bobAt: InstanceId; bobCarries: readonly SupplyId[] },
  ) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(gulch, cardIn(heartOfTheEldersPartTwoCards, codes.perilousGulch), {
          revealed: true,
          clues: 1,
        })
        .withLocation(camp, blankLocation('camp'), { revealed: true })
        .withInvestigator(alice, { locationId: gulch })
        .withInvestigator(bob, { locationId: bobAt })
        .withCampaign(logCarrying({ alice: [], bob: bobCarries }))
        .withTurnOf(alice),
    );
    table.investigate(alice, { result });
    return table;
  };

  it.each([
    { whoHasIt: 'bob, there with her, has rope', bobAt: gulch, bobCarries: [rope], doom: 0 },
    { whoHasIt: 'only bob, at the camp, has rope', bobAt: camp, bobCarries: [rope], doom: 1 },
  ])(
    'has $doom doom after alice failed to investigate it when $whoHasIt',
    ({ bobAt, bobCarries, doom }) => {
      const table = aliceInvestigates('fail', { bobAt, bobCarries });

      expect(table.state.pending).toEqual([]);
      expect(table.state.cards[gulch]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  it('has no doom after alice investigated it successfully, though nobody has rope', () => {
    const table = aliceInvestigates('pass', { bobAt: gulch, bobCarries: [] });

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[gulch]?.tokens.doom ?? 0).toBe(0);
  });
});

describe('No Turning Back', () => {
  const cave = instanceId('cave');
  const tunnel = instanceId('tunnel');
  const noTurningBack = instanceId('no_turning_back');

  /**
   * Alice in the tunnel, No Turning Back attached to the cave it connects to, in the game `played`
   * makes of the table: a standalone one that doesn't know her supplies unless given.
   */
  const aliceNextToIt = (played: (table: GameBuilder) => GameBuilder = (table) => table) =>
    PlayTable.start(
      played(newGame())
        .withLocation(cave, blankLocation('cave'), { revealed: true })
        .withLocation(tunnel, blankLocation('tunnel'), { revealed: true })
        .withConnection(cave, tunnel)
        .withInvestigator(alice, { locationId: tunnel })
        .withInvestigator(bob, { locationId: cave })
        .withCard(
          noTurningBack,
          cardIn(heartOfTheEldersPartTwoCards, codes.noTurningBack),
          attachedTo(cave),
        )
        .withTurnOf(alice),
    );

  it('lets alice draw it onto the tunnel or the cave next to it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(cave, blankLocation('cave'), { revealed: true })
        .withLocation(tunnel, blankLocation('tunnel'), { revealed: true })
        .withConnection(cave, tunnel)
        .withInvestigator(alice, { locationId: tunnel })
        .withCard(noTurningBack, cardIn(heartOfTheEldersPartTwoCards, codes.noTurningBack), {
          kind: 'encounterDeck',
        }),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(noTurningBack);
    expect(table.state.pending[0]?.options.map(({ id }) => id)).toEqual([cave, tunnel]);

    table.play(answer('pick:no_turning_back', 'cave'));

    expect(table.state.cards[noTurningBack]?.zone).toEqual(attachedTo(cave));
  });

  it('keeps alice out of the cave and bob in it', () => {
    expect(aliceNextToIt().board.location(cave).forbidden).toEqual(['moveInto', 'leave']);
  });

  it('is discarded when alice, from the tunnel, answers that she has a pickaxe', () => {
    const table = aliceNextToIt();
    table.useCardAction(alice, noTurningBack);

    table.answerDecision(
      NO_TURNING_BACK_DECISION,
      'scenario.heartOfTheEldersPartTwo.noTurningBack.pickaxe',
    );

    expect(table.state.cards[noTurningBack]?.zone).toEqual(encounterDiscard);
  });

  it('asks alice, whose campaign log lists a pickaxe, whether she uses it or takes the combat (3) test', () => {
    const table = aliceNextToIt((game) =>
      game.withCampaign(logCarrying({ alice: [FORGOTTEN_AGE_SUPPLIES.pickaxe] })),
    );

    table.useCardAction(alice, noTurningBack);

    expect(table.state.pending).toMatchObject([
      { id: NO_TURNING_BACK_DECISION, options: [{ id: 'pickaxe' }, { id: 'test' }] },
    ]);
  });

  it('has alice take the test at once when the campaign log lists a pickaxe only for bob', () => {
    const table = aliceNextToIt((game) =>
      game.withCampaign(logCarrying({ alice: [], bob: [FORGOTTEN_AGE_SUPPLIES.pickaxe] })),
    );

    table.useCardAction(alice, noTurningBack);

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'combat', difficulty: 3 });
  });

  it.each([
    { result: 'pass' as const, zone: encounterDiscard },
    { result: 'fail' as const, zone: attachedTo(cave) },
  ])('ends in $zone.kind after alice’s combat (3) test: $result', ({ result, zone }) => {
    const table = aliceNextToIt();
    table.useCardAction(alice, noTurningBack);
    table.answerDecision(
      NO_TURNING_BACK_DECISION,
      'scenario.heartOfTheEldersPartTwo.noTurningBack.test',
    );
    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'combat', difficulty: 3 });

    table.resolveTest(result);

    expect(table.state.cards[noTurningBack]?.zone).toEqual(zone);
  });
});

describe('Descent into Dark', () => {
  const descentIntoDark = instanceId('descent_into_dark');
  const descentToYoth = instanceId('descent_to_yoth');
  const tunnel = instanceId('tunnel');

  /** Alice at Descent to Yoth, which holds `doom`, on the turn of bob, who is at `bobAt`. */
  const aliceAtTheDescent = ({ doom, bobAt }: { doom: number; bobAt: InstanceId }) =>
    PlayTable.start(
      newGame()
        .withAct(descentIntoDark, cardIn(heartOfTheEldersPartTwoCards, codes.descentIntoDark))
        .withLocation(descentToYoth, cardIn(heartOfTheEldersPartTwoCards, codes.descentToYoth), {
          revealed: true,
          doom,
        })
        .withLocation(tunnel, blankLocation('tunnel'), { revealed: true })
        .withConnection(tunnel, descentToYoth)
        .withInvestigator(alice, { locationId: descentToYoth })
        .withInvestigator(bob, { locationId: bobAt })
        .withTurnOf(bob),
    );

  const offeredTo = (table: PlayTable) =>
    table.board.cardActions(alice).filter(({ cardId }) => cardId === descentIntoDark);

  it('offers alice to advance for free once bob joins her at the Descent, but does not advance by itself', () => {
    const table = aliceAtTheDescent({ doom: 0, bobAt: tunnel });

    table.moveTo(bob, descentToYoth, { free: true });

    expect(table.board.act?.name).toBe('Descent into Dark');
    expect(offeredTo(table)).toMatchObject([{ free: true }]);
  });

  it('advances the act, which ends the game, when alice takes the offer on bob’s turn', () => {
    const table = aliceAtTheDescent({ doom: 0, bobAt: descentToYoth });

    table.useCardAction(alice, descentIntoDark);

    expect(table.state.meta.ended).toBe(true);
  });

  it.each([
    { why: 'there is 1 doom on the Descent', doom: 1, bobAt: descentToYoth },
    { why: 'bob is still in the tunnel', doom: 0, bobAt: tunnel },
  ])('offers nothing while $why', ({ doom, bobAt }) => {
    expect(offeredTo(aliceAtTheDescent({ doom, bobAt }))).toEqual([]);
  });

  it.each<{ leaves: string; command: Command }>([
    { leaves: 'resigned', command: { type: 'Resign', investigatorId: bob } },
    {
      leaves: 'been defeated',
      command: { type: 'DefeatInvestigator', investigatorId: bob },
    },
  ])('offers it once bob, in the tunnel, has $leaves', ({ command }) => {
    const table = aliceAtTheDescent({ doom: 0, bobAt: tunnel });

    table.play(command);

    expect(offeredTo(table)).toHaveLength(1);
  });
});

describe('Vast Passages', () => {
  const lonelyCaverns = instanceId('the_lonely_caverns');
  const vastPassages = instanceId('vast_passages');
  const tunnel = instanceId('tunnel');
  const cavern = instanceId('cavern');
  const withBinoculars = 'scenario.heartOfTheEldersPartTwo.vastPassages.binoculars';
  const withoutBinoculars = 'scenario.heartOfTheEldersPartTwo.vastPassages.none';

  /**
   * Alice's turn at Vast Passages, which holds `clues`, or in the tunnel, with a cavern to find. By
   * the campaign log only bob has binoculars, and he is `bobAt`, in the tunnel unless told otherwise.
   */
  const aliceAt = (locationId: InstanceId, { clues = 0, bobAt = tunnel } = {}) =>
    PlayTable.start(
      newGame()
        .withAgenda(lonelyCaverns, cardIn(heartOfTheEldersPartTwoCards, codes.theLonelyCaverns))
        .withLocation(vastPassages, cardIn(heartOfTheEldersPartTwoCards, codes.vastPassages), {
          revealed: true,
          clues,
        })
        .withLocation(tunnel, blankLocation('tunnel'), { revealed: true })
        .withInvestigator(alice, { locationId })
        .withInvestigator(bob, { locationId: bobAt })
        .withCampaign(logCarrying({ alice: [], bob: [FORGOTTEN_AGE_SUPPLIES.binoculars] }))
        .withScenarioDecks([explorationDeck])
        .withCard(cavern, blankLocation('cavern'), scenarioDeck(explorationDeck))
        .withTurnOf(alice),
    );

  /** The Explore actions the agenda offers alice, by name and cost in actions. */
  const exploresOffered = (table: PlayTable) =>
    table.board.cardActions(alice).map(({ label, actions = 1 }) => ({ label, actions }));

  it('offers alice to explore from there for 1 action with bob, who has binoculars, there too', () => {
    expect(exploresOffered(aliceAt(vastPassages, { bobAt: vastPassages }))).toEqual([
      { label: withBinoculars, actions: 1 },
    ]);
  });

  it('offers alice to explore from there only for 2 actions while bob, who has binoculars, is in the tunnel', () => {
    expect(exploresOffered(aliceAt(vastPassages, { bobAt: tunnel }))).toEqual([
      { label: withoutBinoculars, actions: 2 },
    ]);
  });

  it('leaves the plain Explore for 1 action at any other location', () => {
    expect(exploresOffered(aliceAt(tunnel))).toEqual([{ label: undefined, actions: 1 }]);
  });

  it('refuses alice, with 1 action left, the Explore for 2', () => {
    const table = aliceAt(vastPassages);
    table.spendAction(alice, 2);

    const exploreForTwo = table.board
      .cardActions(alice)
      .find(({ label }) => label === withoutBinoculars);
    expect(
      rejectionOf(() => table.useCardAction(alice, lonelyCaverns, exploreForTwo?.action)),
    ).toMatchObject({ code: 'invalidActionAdjustment', delta: -2, actionsRemaining: 1 });
  });

  it('offers no Explore while a clue is left on Vast Passages', () => {
    expect(exploresOffered(aliceAt(vastPassages, { clues: 1 }))).toEqual([]);
  });
});

describe('Cavern of the Forgotten Age', () => {
  const cavernOfTheForgottenAge = instanceId('cavern_of_the_forgotten_age');
  const mouth = instanceId('mouth');
  const nearTunnel = instanceId('near_tunnel');
  const farTunnel = instanceId('far_tunnel');
  const cave = instanceId('cave');
  const serpent = instanceId('serpent');
  const jaguar = instanceId('jaguar');
  const { chalk } = FORGOTTEN_AGE_SUPPLIES;

  /**
   * Act 1 advances with alice, the lead, at the Mouth, and bob in the cave, engaged with a
   * serpent, an unengaged jaguar there too; the lead chooses `scout`. By the campaign log only
   * `chalkWith` has chalk. The
   * cave connects to the near tunnel, next to the Mouth, and to the far one behind it, which is
   * next to the Mouth too with `farTunnelNextToTheMouth`; No Turning Back is on `noTurningBackOn`.
   * No location holds a clue before.
   */
  const actAdvances = (
    scout: InvestigatorId,
    chalkWith: InvestigatorId,
    {
      noTurningBackOn,
      farTunnelNextToTheMouth = false,
    }: { noTurningBackOn?: InstanceId; farTunnelNextToTheMouth?: boolean } = {},
  ) => {
    let game = newGame()
      .withAct(
        cavernOfTheForgottenAge,
        cardIn(heartOfTheEldersPartTwoCards, codes.cavernOfTheForgottenAge),
      )
      .withAct(
        instanceId('descent_into_dark'),
        cardIn(heartOfTheEldersPartTwoCards, codes.descentIntoDark),
      )
      .withLocation(mouth, cardIn(heartOfTheEldersPartTwoCards, codes.theDepthsBeneath), {
        revealed: true,
        clues: 0,
      })
      .withLocation(nearTunnel, blankLocation('near_tunnel'), { revealed: true })
      .withLocation(farTunnel, blankLocation('far_tunnel'), { revealed: true })
      .withLocation(cave, blankLocation('cave'), { revealed: true })
      .withConnection(mouth, nearTunnel)
      .withConnection(nearTunnel, farTunnel)
      .withConnection(nearTunnel, cave)
      .withConnection(farTunnel, cave)
      .withInvestigator(alice, { locationId: mouth })
      .withInvestigator(bob, { locationId: cave })
      .withCampaign(
        logCarrying({
          alice: chalkWith === alice ? [chalk] : [],
          bob: chalkWith === bob ? [chalk] : [],
        }),
      )
      .withCard(serpent, blankEnemy('serpent'), engagedWith(bob))
      .withCard(jaguar, blankEnemy('jaguar'), atLocation(cave))
      .withScenarioDecks([explorationDeck])
      .withCard(
        instanceId('descent_to_yoth'),
        cardIn(heartOfTheEldersPartTwoCards, codes.descentToYoth),
        { kind: 'setAside' },
      );
    if (noTurningBackOn !== undefined)
      game = game.withCard(
        instanceId('no_turning_back'),
        cardIn(heartOfTheEldersPartTwoCards, codes.noTurningBack),
        attachedTo(noTurningBackOn),
      );
    if (farTunnelNextToTheMouth) game = game.withConnection(mouth, farTunnel);
    const table = PlayTable.start(game);
    table.play({ type: 'Advance', deck: 'act' });
    expect(table.state.pending[0]?.decider).toEqual({ kind: 'lead' });
    table.play(answer('pick:cavern_of_the_forgotten_age', scout));
    return table;
  };
  const cluesOn = (table: PlayTable, ...locations: InstanceId[]) =>
    locations.map((location) => table.state.cards[location]?.tokens.clue ?? 0);

  it('does nothing to bob, the scout, who has chalk', () => {
    const table = actAdvances(bob, bob);

    expect(table.state.pending).toEqual([]);
    expect(cluesOn(table, mouth, nearTunnel, farTunnel, cave)).toEqual([0, 0, 0, 0]);
    expect(table.board.locationOf(bob)).toBe(cave);
  });

  it('shuffles the cave of bob, the scout without chalk, into the exploration deck after placing the clues, and moves him with the serpent engaged with him to the near tunnel', () => {
    const table = actAdvances(bob, alice);

    expect(cluesOn(table, mouth, nearTunnel, farTunnel, cave)).toEqual([1, 1, 1, 0]);
    expect(table.state.cards[cave]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.board.locationOf(bob)).toBe(nearTunnel);
    expect(table.state.cards[serpent]?.zone).toEqual(engagedWith(bob));
  });

  it('moves bob, the scout without chalk, to the near tunnel although No Turning Back closes it', () => {
    const table = actAdvances(bob, alice, { noTurningBackOn: nearTunnel });

    expect(table.state.cards[cave]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.board.locationOf(bob)).toBe(nearTunnel);
  });

  it('moves bob, the scout without chalk, to the far tunnel when it is as near to the Mouth as the near one, which No Turning Back closes', () => {
    const table = actAdvances(bob, alice, {
      noTurningBackOn: nearTunnel,
      farTunnelNextToTheMouth: true,
    });

    expect(table.board.locationOf(bob)).toBe(farTunnel);
  });

  it('asks alice, the lead, between two tunnels next to the Mouth, and moves bob and the roaming jaguar to the one she picks', () => {
    const table = actAdvances(bob, alice, { farTunnelNextToTheMouth: true });

    expect(table.state.pending[0]?.decider).toEqual({ kind: 'lead' });
    table.play(answer('pick:cavern_of_the_forgotten_age', farTunnel));

    expect(table.board.locationOf(bob)).toBe(farTunnel);
    expect(table.state.cards[jaguar]?.zone).toEqual(engagedWith(bob));
  });

  it('only places the clues with alice, at the double-sided Mouth, as the scout without chalk', () => {
    const table = actAdvances(alice, bob);

    expect(cluesOn(table, mouth, nearTunnel, farTunnel, cave)).toEqual([1, 1, 1, 1]);
    expect(table.board.locationOf(alice)).toBe(mouth);
  });
});
