import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardDbFrom,
  dealDamageTo,
  encounterDeck,
  engagedWith,
  explorationDeck,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  scenarioDeck,
  explore,
  placeLocation,
  mapId,
} from '@arkham/engine';
import { cardIn, deferredCommands, idsIn, logCarrying } from '@arkham/engine/test/utils';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import {
  RETURN_TO_THE_FORGOTTEN_AGE_CODES,
  RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS,
  returnToTheForgottenAgeEncounterCardDefs,
} from './encounter_sets';

const rainforestCards = cardDbFrom(returnToTheForgottenAgeEncounterCardDefs);
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const carol = investigatorId('carol');
const camp = instanceId('camp');

describe('Waterfall', () => {
  const waterfall = instanceId('waterfall');
  const { rope } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn and bob at the Waterfall, carol at the camp. */
  const atTheWaterfall = () =>
    newGame()
      .withLocation(
        waterfall,
        cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.waterfall),
        {
          revealed: true,
        },
      )
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: waterfall })
      .withInvestigator(bob, { locationId: waterfall })
      .withInvestigator(carol, { locationId: camp })
      .withTurnOf(alice);

  it.each([
    { who: 'alice', supplies: { alice: [rope], bob: [], carol: [] } },
    { who: 'bob beside her', supplies: { alice: [], bob: [rope], carol: [] } },
  ])('is investigated by alice at shroud 1 when she uses the rope of $who', ({ supplies }) => {
    const table = PlayTable.start(atTheWaterfall().withCampaign(logCarrying(supplies)));

    table.investigate(alice, { result: 'open' });
    table.answerDecision(
      RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.waterfall,
      'scenario.theForgottenAge.waterfall.rope',
    );

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 1 } }]);
    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it('is investigated at shroud 4 when alice declines to use her rope', () => {
    const table = PlayTable.start(
      atTheWaterfall().withCampaign(logCarrying({ alice: [rope], bob: [], carol: [] })),
    );

    table.investigate(alice, { result: 'open' });
    table.answerDecision(
      RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.waterfall,
      'scenario.theForgottenAge.waterfall.none',
    );

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 4 } }]);
  });

  it('is investigated at shroud 4 without a question when only carol, at the camp, has rope', () => {
    const table = PlayTable.start(
      atTheWaterfall().withCampaign(logCarrying({ alice: [], bob: [], carol: [rope] })),
    );

    table.investigate(alice, { result: 'open' });

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 4 } }]);
  });

  it('is investigated at shroud 1 by carol from the camp when she uses her own rope, as if she were there', () => {
    const table = PlayTable.start(
      atTheWaterfall()
        .withCampaign(logCarrying({ alice: [], bob: [], carol: [rope] }))
        .withTurnOf(carol),
    );

    table.play({ type: 'Investigate', investigatorId: carol, locationId: waterfall });
    table.answerDecision(
      RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.waterfall,
      'scenario.theForgottenAge.waterfall.rope',
    );

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 1 } }]);
  });

  it('asks alice about a rope in a standalone game that doesn’t know who has one', () => {
    const table = PlayTable.start(atTheWaterfall());

    table.investigate(alice, { result: 'open' });

    expect(table.state.pending).toMatchObject([
      { id: RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.waterfall, decider: { investigatorId: alice } },
    ]);
  });

  /** Alice's game without rope anywhere, after she investigated the Waterfall with `result`. */
  const afterAliceInvestigates = (result: 'pass' | 'fail') => {
    const table = PlayTable.start(
      atTheWaterfall().withCampaign(logCarrying({ alice: [], bob: [], carol: [] })),
    );
    table.investigate(alice, { result });
    return table;
  };

  it('has alice, not bob, discard 1 card at random after her investigation failed', () => {
    const table = afterAliceInvestigates('fail');

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromHand', investigatorId: alice, amount: 1, atRandom: true },
    ]);
  });

  it('has alice discard nothing after her investigation passed', () => {
    const table = afterAliceInvestigates('pass');

    expect(deferredCommands(table.events)).toEqual([]);
  });
});

describe('Riverside Temple', () => {
  const temple = instanceId('temple');
  const snake = instanceId('snake');
  const vines = instanceId('vines');
  const mist = instanceId('mist');
  const { chalk } = FORGOTTEN_AGE_SUPPLIES;

  /**
   * Alice on her turn and bob at Riverside Temple with 3 clues, carol at the camp; the encounter
   * deck is the snake, the vines and the mist from the top.
   */
  const atTheTemple = () =>
    newGame()
      .withLocation(
        temple,
        cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.riversideTemple),
        { revealed: true, clues: 3 },
      )
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: temple })
      .withInvestigator(bob, { locationId: temple })
      .withInvestigator(carol, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(snake, blankTreachery('snake'), encounterDeck)
      .withCard(vines, blankTreachery('vines'), encounterDeck)
      .withCard(mist, blankTreachery('mist'), encounterDeck)
      .withTurnOf(alice);
  const explorationCards = (table: PlayTable) =>
    new Set(idsIn(table.state, scenarioDeck(explorationDeck)));
  const nobodyThereHasChalk = logCarrying({ alice: [], bob: [], carol: [chalk] });

  it('shuffles the top 2 encounter cards into the exploration deck when alice discovers 2 clues and only carol, at the camp, has chalk', () => {
    const table = PlayTable.start(atTheTemple().withCampaign(nobodyThereHasChalk));

    table.investigate(alice, { clues: 2 });

    expect(explorationCards(table)).toEqual(new Set([snake, vines]));
    expect(idsIn(table.state, encounterDeck)).toEqual([mist]);
    expect(table.state.pending).toEqual([]);
  });

  it('shuffles nothing when bob, beside alice, has chalk', () => {
    const table = PlayTable.start(
      atTheTemple().withCampaign(logCarrying({ alice: [], bob: [chalk], carol: [] })),
    );

    table.investigate(alice, { clues: 2 });

    expect(explorationCards(table)).toEqual(new Set());
    expect(table.state.pending).toEqual([]);
  });

  it.each([
    { answered: 'chalk', shuffled: [] },
    { answered: 'none', shuffled: [snake] },
  ])(
    'asks alice about chalk in a standalone game that doesn’t know: “$answered” shuffles $shuffled for her 1 clue',
    ({ answered, shuffled }) => {
      const table = PlayTable.start(atTheTemple());

      table.investigate(alice, { clues: 1 });
      table.answerDecision(
        RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.riversideTemple,
        `scenario.theForgottenAge.riversideTemple.${answered}`,
      );

      expect(explorationCards(table)).toEqual(new Set(shuffled));
    },
  );
});

describe('Cloud Forest', () => {
  const forest = instanceId('forest');
  const ghoul = instanceId('ghoul');
  const { torches } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn at Cloud Forest, bob at the camp. */
  const atCloudForest = () =>
    newGame()
      .withLocation(
        forest,
        cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.cloudForest),
        {
          revealed: true,
        },
      )
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: forest })
      .withInvestigator(bob, { locationId: camp })
      .withTurnOf(alice);
  const threeHealthGhoul = blankEnemy('ghoul', { health: fixed(3) });
  const onlyBobHasTorches = logCarrying({ alice: [], bob: [torches] });

  it('cancels the damage of alice’s passed fight when only bob, elsewhere, has torches', () => {
    const table = PlayTable.start(
      atCloudForest()
        .withCard(ghoul, threeHealthGhoul, engagedWith(alice))
        .withCampaign(onlyBobHasTorches),
    );

    table.fight(alice, ghoul);

    expect(table.state.cards[ghoul]?.tokens.damage ?? 0).toBe(0);
  });

  it.each([
    { where: 'at Cloud Forest, where nobody has torches', zone: atLocation(forest), damage: 0 },
    { where: 'at the camp with bob and his torches', zone: atLocation(camp), damage: 2 },
  ])('deals a ghoul $where $damage of an effect’s 2 damage', ({ zone, damage }) => {
    const table = PlayTable.start(
      atCloudForest().withCard(ghoul, threeHealthGhoul, zone).withCampaign(onlyBobHasTorches),
    );

    table.play(dealDamageTo(ghoul, 2));

    expect(table.state.cards[ghoul]?.tokens.damage ?? 0).toBe(damage);
  });

  it('lets 1 damage moved from a rat land on a ghoul there, as it isn’t dealt', () => {
    const rat = instanceId('rat');
    const table = PlayTable.start(
      atCloudForest()
        .withCard(ghoul, threeHealthGhoul, atLocation(forest))
        .withCard(rat, blankEnemy('rat', { health: fixed(3) }), atLocation(camp), {
          tokens: { damage: 1 },
        })
        .withCampaign(onlyBobHasTorches),
    );

    table.play({
      type: 'MoveTokens',
      token: 'damage',
      amount: 1,
      from: { card: rat },
      to: { card: ghoul },
    });

    expect(table.state.cards[ghoul]?.tokens.damage).toBe(1);
  });

  it('lets a ghoul there take the 2 damage once alice there has torches', () => {
    const table = PlayTable.start(
      atCloudForest()
        .withCard(ghoul, threeHealthGhoul, atLocation(forest))
        .withCampaign(logCarrying({ alice: [torches], bob: [] })),
    );

    table.play(dealDamageTo(ghoul, 2));

    expect(table.state.cards[ghoul]?.tokens.damage).toBe(2);
  });

  it('lets a ghoul there take the 2 damage in a standalone game that doesn’t know who has torches', () => {
    const table = PlayTable.start(
      atCloudForest().withCard(ghoul, threeHealthGhoul, atLocation(forest)),
    );

    table.play(dealDamageTo(ghoul, 2));

    expect(table.state.cards[ghoul]?.tokens.damage).toBe(2);
  });
});

describe('Trail of the Dead', () => {
  const trail = instanceId('trail');
  const fern = instanceId('fern');
  const river = instanceId('river');
  const { binoculars } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn and bob at the Trail, carol at the camp; the exploration deck is empty. */
  const atTheTrail = () =>
    newGame()
      .withLocation(
        trail,
        cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.trailOfTheDead),
        {
          revealed: true,
        },
      )
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: trail })
      .withInvestigator(bob, { locationId: trail })
      .withInvestigator(carol, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withTurnOf(alice);
  /** The same with the fern, a treachery that does nothing, as the exploration deck. */
  const atTheTrailOverTheFern = () =>
    atTheTrail().withCard(fern, blankTreachery('fern'), scenarioDeck(explorationDeck));
  const onlyCarolHasBinoculars = logCarrying({ alice: [], bob: [], carol: [binoculars] });
  const bobHasBinoculars = logCarrying({ alice: [], bob: [binoculars], carol: [] });

  it('has alice take 1 horror after a passed investigation when only carol, at the camp, has binoculars', () => {
    const table = PlayTable.start(atTheTrail().withCampaign(onlyCarolHasBinoculars));

    table.investigate(alice, { result: 'pass' });
    table.takeWounds(alice);

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('has alice take 1 horror after a failed investigation when only carol, at the camp, has binoculars', () => {
    const table = PlayTable.start(atTheTrail().withCampaign(onlyCarolHasBinoculars));

    table.investigate(alice, { result: 'fail' });
    table.takeWounds(alice);

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('has carol take 1 horror once she investigated it from the camp, though she has binoculars there', () => {
    const table = PlayTable.start(
      atTheTrail().withCampaign(onlyCarolHasBinoculars).withTurnOf(carol),
    );

    table.play({ type: 'Investigate', investigatorId: carol, locationId: trail });
    table.resolveTest('pass');
    table.takeWounds(carol);

    expect(table.board.investigator(carol).horror).toBe(1);
  });

  it('has alice take 1 horror after her exploration drew the fern when only carol, at the camp, has binoculars', () => {
    const table = PlayTable.start(atTheTrailOverTheFern().withCampaign(onlyCarolHasBinoculars));

    table.play(explore(alice, explorationDeck));
    table.takeWounds(alice);

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('leaves alice alone after an investigation and an exploration when bob, beside her, has binoculars', () => {
    const table = PlayTable.start(atTheTrailOverTheFern().withCampaign(bobHasBinoculars));

    table.investigate(alice, { result: 'pass' });
    table.play(explore(alice, explorationDeck));

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(alice).horror).toBe(0);
  });

  it('has alice take 1 horror once her own binoculars have left the Trail with her for the river she found', () => {
    const table = PlayTable.start(
      atTheTrail()
        .withCard(river, blankLocation('River', { symbol: 'tilde' }), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: [binoculars], bob: [], carol: [] })),
    );

    table.play(explore(alice, explorationDeck));
    table.play(placeLocation(river, mapId('main'), { column: 4, row: 2 }));
    table.takeWounds(alice);

    expect(table.board.location(river).investigators).toEqual([alice]);
    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it.each([
    { answered: 'binoculars', horror: 0 },
    { answered: 'none', horror: 1 },
  ])(
    'asks alice about binoculars in a standalone game that doesn’t know: “$answered” means $horror horror',
    ({ answered, horror }) => {
      const table = PlayTable.start(atTheTrail());

      table.investigate(alice, { result: 'pass' });
      table.answerDecision(
        RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.trailOfTheDead,
        `scenario.theForgottenAge.trailOfTheDead.${answered}`,
      );
      if (horror > 0) table.takeWounds(alice);

      expect(table.board.investigator(alice).horror).toBe(horror);
    },
  );
});
