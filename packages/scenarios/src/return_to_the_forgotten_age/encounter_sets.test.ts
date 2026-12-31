import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  encounterDiscard,
  setAside,
  threatAreaOf,
  trait,
  victoryDisplay,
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
  type Zone,
} from '@arkham/engine';
import { cardIn, deferredCommands, idsIn, logCarrying } from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_CODES,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';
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

describe('Resentful Wilds', () => {
  const wilds = instanceId('wilds');
  const otherCopy = instanceId('other_copy');
  const cave = instanceId('cave');
  const river = instanceId('river');
  const wildsCard = cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.resentfulWilds);

  /** Alice on her turn and bob at the camp, which connects to the cave; the exploration deck is empty. */
  const atTheCamp = () =>
    newGame()
      .withLocation(camp, blankLocation('Camp', { connectsTo: ['tilde'] }), { revealed: true })
      .withLocation(cave, blankLocation('Cave'), { revealed: true })
      .withConnection(camp, cave)
      .withInvestigator(alice, { locationId: camp })
      .withInvestigator(bob, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withTurnOf(alice);
  /** The same with the river, which connects to the camp, as the exploration deck. */
  const atTheCampOverTheRiver = () =>
    atTheCamp().withCard(
      river,
      blankLocation('River', { symbol: 'tilde' }),
      scenarioDeck(explorationDeck),
    );
  /** Alice explores from the camp and finds the river. */
  const aliceFindsTheRiver = (table: PlayTable) => {
    table.play(explore(alice, explorationDeck));
    table.play(placeLocation(river, mapId('main'), { column: 4, row: 2 }));
  };

  it.each([
    { copies: 'no other copy in play', other: encounterDiscard, attachedAt: camp },
    { copies: 'a copy at her camp', other: attachedTo(camp), attachedAt: cave },
  ])(
    'deals alice 1 horror and attaches to the $attachedAt with $copies',
    ({ other, attachedAt }) => {
      const table = PlayTable.start(
        atTheCamp()
          .withCard(otherCopy, wildsCard, other)
          .withCard(wilds, wildsCard, encounterDeck)
          .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(wilds);
      table.takeWounds(alice);

      expect(table.board.investigator(alice).horror).toBe(1);
      expect(table.state.cards[wilds]?.zone).toEqual(attachedTo(attachedAt));
    },
  );

  it('goes to the victory display when the camp and the cave have a copy each', () => {
    const table = PlayTable.start(
      atTheCamp()
        .withCard(otherCopy, wildsCard, attachedTo(camp))
        .withCard(instanceId('third_copy'), wildsCard, attachedTo(cave))
        .withCard(wilds, wildsCard, encounterDeck)
        .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(wilds);
    table.takeWounds(alice);

    expect(table.state.cards[wilds]?.zone).toEqual(victoryDisplay);
  });

  it('goes to the victory display with its 1 vengeance point once alice explored successfully from the camp it is attached to', () => {
    const table = PlayTable.start(
      atTheCampOverTheRiver().withCard(wilds, wildsCard, attachedTo(camp)),
    );

    aliceFindsTheRiver(table);

    expect(table.state.cards[wilds]?.zone).toEqual(victoryDisplay);
    expect(table.board.vengeancePoints).toBe(1);
  });

  it('stays at the cave when alice explored successfully from the camp', () => {
    const table = PlayTable.start(
      atTheCampOverTheRiver().withCard(wilds, wildsCard, attachedTo(cave)),
    );

    aliceFindsTheRiver(table);

    expect(table.state.cards[wilds]?.zone).toEqual(attachedTo(cave));
  });

  it('stays at the camp when alice’s exploration there drew a treachery', () => {
    const table = PlayTable.start(
      atTheCamp()
        .withCard(instanceId('fern'), blankTreachery('fern'), scenarioDeck(explorationDeck))
        .withCard(wilds, wildsCard, attachedTo(camp)),
    );

    table.play(explore(alice, explorationDeck));

    expect(idsIn(table.state, scenarioDeck(explorationDeck))).toEqual([]);
    expect(table.state.cards[wilds]?.zone).toEqual(attachedTo(camp));
  });
});

describe('Best-Laid Plans', () => {
  const plans = instanceId('plans');
  const fern = instanceId('fern');
  const key = 'scenario.theForgottenAge.bestLaidPlans';

  /** Alice on her turn at the camp with the Plans on the encounter deck, then the fern. */
  const aliceDraws = ({ actionsUsed }: { actionsUsed: number }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(camp, blankLocation('Camp'), { revealed: true })
        .withInvestigator(alice, { locationId: camp })
        .withScenarioDecks([explorationDeck])
        .withCard(
          plans,
          cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.bestLaidPlans),
          encounterDeck,
        )
        .withCard(fern, blankTreachery('fern'), encounterDeck)
        .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck)
        .withTurnOf(alice),
    );
    if (actionsUsed > 0)
      table.play({ type: 'AdjustActions', investigatorId: alice, delta: -actionsUsed });
    table.drawEncounterCard(alice);
    table.resolveRevelation(plans);
    return table;
  };

  it.each([
    { answer: 'actions', actionsLeft: 1, explorationCards: [] },
    { answer: 'shuffle', actionsLeft: 3, explorationCards: [fern] },
  ])(
    'leaves alice $actionsLeft of 3 actions and $explorationCards in the exploration deck for “$answer”',
    ({ answer, actionsLeft, explorationCards }) => {
      const table = aliceDraws({ actionsUsed: 0 });

      table.answerDecision(RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.bestLaidPlans, `${key}.${answer}`);

      expect(table.board.investigator(alice).actions).toBe(actionsLeft);
      expect(idsIn(table.state, scenarioDeck(explorationDeck))).toEqual(explorationCards);
    },
  );

  it('takes the 1 action alice has left when she picks to lose 2', () => {
    const table = aliceDraws({ actionsUsed: 2 });

    table.answerDecision(RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.bestLaidPlans, `${key}.actions`);

    expect(table.board.investigator(alice).actions).toBe(0);
  });

  it('shuffles the fern in without asking when alice has no action left to lose', () => {
    const table = aliceDraws({ actionsUsed: 3 });

    expect(table.state.pending).toEqual([]);
    expect(idsIn(table.state, scenarioDeck(explorationDeck))).toEqual([fern]);
  });
});

describe('Wrath of Yig', () => {
  const wrath = instanceId('wrath');
  const poison = instanceId('poison');
  const forgottenAgeCards = cardDbFrom(forgottenAgeEncounterCardDefs);
  const poisonedCard = cardIn(forgottenAgeCards, FORGOTTEN_AGE_CODES.poisoned);

  /** Alice, with 8 health, at the camp with the Wrath on the encounter deck. */
  const aliceAtTheCamp = () =>
    newGame()
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: camp, health: 8 })
      .withCard(
        wrath,
        cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.wrathOfYig),
        encounterDeck,
      )
      .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck);
  const aliceDrawsTheWrath = (table: PlayTable) => {
    table.drawEncounterCard(alice);
    table.resolveRevelation(wrath);
  };

  it('tests alice’s willpower against 3 with a Pit Viper’s 1 vengeance point in the victory display', () => {
    const table = PlayTable.start(
      aliceAtTheCamp().withCard(
        instanceId('pit_viper'),
        cardIn(forgottenAgeCards, FORGOTTEN_AGE_CODES.pitViper),
        victoryDisplay,
      ),
    );

    aliceDrawsTheWrath(table);

    expect(table.state.pending).toMatchObject([
      { skillTest: { skill: 'willpower', difficulty: 3 } },
    ]);
  });

  it('puts the set-aside Poisoned into alice’s threat area, without damage, when she fails', () => {
    const table = PlayTable.start(aliceAtTheCamp().withCard(poison, poisonedCard, setAside));

    aliceDrawsTheWrath(table);
    table.resolveTest('fail');

    expect(table.state.cards[poison]?.zone).toEqual(threatAreaOf(alice));
    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(alice).damage).toBe(0);
  });

  it.each([
    {
      why: 'she is poisoned already, another Poisoned being set aside',
      setup: () =>
        aliceAtTheCamp()
          .withCard(instanceId('her_poison'), poisonedCard, threatAreaOf(alice))
          .withCard(poison, poisonedCard, setAside),
    },
    { why: 'no Poisoned is set aside', setup: aliceAtTheCamp },
  ])('deals alice 2 damage when she fails and $why', ({ setup }) => {
    const table = PlayTable.start(setup());

    aliceDrawsTheWrath(table);
    table.resolveTest('fail');
    table.takeWounds(alice);

    expect(table.board.investigator(alice).damage).toBe(2);
  });
});

describe('the Venomous Hate, Temporal Hunters and Cult of Pnakotus enemies', () => {
  const river = instanceId('river');
  const spare = instanceId('spare');
  const cardOf = (name: keyof typeof RETURN_TO_THE_FORGOTTEN_AGE_CODES) =>
    cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES[name]);
  const cultistCard = blankEnemy('cultist', { traits: [trait('Cultist')] });
  const aloofCultistCard = blankEnemy('aloof_cultist', {
    traits: [trait('Cultist')],
    keywords: [{ name: 'aloof' }],
  });

  /** Alice, on her turn, and bob at the camp (shroud 2); the river (shroud 2) connects to it. */
  const atTheCamp = () => aliceAtTheCamp().withInvestigator(bob, { locationId: camp });
  /** The same without bob. */
  const aliceAtTheCamp = () =>
    newGame()
      .withLocation(camp, blankLocation('Camp', { shroud: 2 }), { revealed: true })
      .withLocation(river, blankLocation('River', { shroud: 2 }), { revealed: true })
      .withConnection(camp, river)
      .withInvestigator(alice, { locationId: camp })
      .withTurnOf(alice);

  describe('Vengeful Serpent', () => {
    const drawn = instanceId('drawn');
    const defeated = instanceId('defeated');
    const alsoDefeated = instanceId('also_defeated');

    it('has alice draw both copies from the victory display after she drew the third, but not a rat', () => {
      const rat = instanceId('rat');
      const table = PlayTable.start(
        atTheCamp()
          .withCard(drawn, cardOf('vengefulSerpent'), encounterDeck)
          .withCard(spare, blankTreachery('spare'), encounterDeck)
          .withCard(defeated, cardOf('vengefulSerpent'), victoryDisplay)
          .withCard(alsoDefeated, cardOf('vengefulSerpent'), victoryDisplay)
          .withCard(rat, blankEnemy('rat'), victoryDisplay),
      );

      table.drawEncounterCard(alice);

      expect([drawn, defeated, alsoDefeated].map((id) => table.state.cards[id]?.zone)).toEqual([
        engagedWith(alice),
        engagedWith(alice),
        engagedWith(alice),
      ]);
      expect(idsIn(table.state, victoryDisplay)).toEqual([rat]);
      expect(idsIn(table.state, encounterDeck)).toEqual([spare]);
    });

    it('stays in the victory display when alice draws another card', () => {
      const table = PlayTable.start(
        atTheCamp()
          .withCard(instanceId('rat'), blankEnemy('rat'), encounterDeck)
          .withCard(spare, blankTreachery('spare'), encounterDeck)
          .withCard(defeated, cardOf('vengefulSerpent'), victoryDisplay),
      );

      table.drawEncounterCard(alice);

      expect(table.state.cards[defeated]?.zone).toEqual(victoryDisplay);
    });
  });

  describe('Serpent Guardian', () => {
    const guardian = instanceId('guardian');

    it('spawns at the river with 1 clue when alice draws it at the camp without clues', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, blankLocation('Camp'), { revealed: true, clues: 0 })
          .withLocation(river, blankLocation('River'), { revealed: true, clues: 1 })
          .withConnection(camp, river)
          .withInvestigator(alice, { locationId: camp })
          .withCard(guardian, cardOf('serpentGuardian'), encounterDeck)
          .withCard(spare, blankTreachery('spare'), encounterDeck)
          .withTurnOf(alice),
      );

      table.drawEncounterCard(alice);

      expect(table.state.cards[guardian]?.zone).toEqual(atLocation(river));
    });

    /** An enemy worth `vengeance` points in the victory display. */
    const withVengeance = (vengeance: number) =>
      aliceAtTheCamp().withCard(
        instanceId('avenged'),
        blankEnemy('avenged', { vengeance }),
        victoryDisplay,
      );

    it('raises the shroud of its river from 2 to 4 while unengaged, and not the camp’s', () => {
      const table = PlayTable.start(
        atTheCamp().withCard(guardian, cardOf('serpentGuardian'), atLocation(river)),
      );

      expect(table.board.location(river)).toMatchObject({ shroud: 4 });
      expect(table.board.location(camp)).toMatchObject({ shroud: 2 });
    });

    it('leaves the camp’s shroud at 2 while engaged with alice there', () => {
      const table = PlayTable.start(
        atTheCamp().withCard(guardian, cardOf('serpentGuardian'), engagedWith(alice)),
      );

      expect(table.board.location(camp)).toMatchObject({ shroud: 2 });
    });

    it.each([
      { vengeance: 2, stopsAt: atLocation(river) },
      { vengeance: 3, stopsAt: engagedWith(alice) },
    ])(
      'with $vengeance vengeance points in the victory display hunts alice from the river: $stopsAt.kind',
      ({ vengeance, stopsAt }) => {
        const table = PlayTable.start(
          withVengeance(vengeance).withCard(guardian, cardOf('serpentGuardian'), atLocation(river)),
        );

        table.endTurn(alice);
        table.nextPhase();

        expect(table.state.cards[guardian]?.zone).toEqual(stopsAt);
      },
    );

    it('engages alice at the camp at once when she defeats a viper worth the 3rd vengeance point', () => {
      const viper = instanceId('viper');
      const table = PlayTable.start(
        withVengeance(2)
          .withCard(
            viper,
            blankEnemy('viper', { vengeance: 1, health: fixed(1) }),
            engagedWith(alice),
          )
          .withCard(guardian, cardOf('serpentGuardian'), atLocation(camp)),
      );
      expect(table.state.cards[guardian]?.zone).toEqual(atLocation(camp));

      table.fight(alice, viper, { damage: 1 });

      expect(table.state.cards[guardian]?.zone).toEqual(engagedWith(alice));
    });
  });

  it('Brotherhood Acolyte, drawn by alice at the camp, spawns at the river with 2 Cultists and puts 1 doom on each of them, not on itself, the rat there or the Cultist at the camp', () => {
    const [acolyte, near, engaged, rat, far] = [
      instanceId('acolyte'),
      instanceId('near'),
      instanceId('engaged'),
      instanceId('rat'),
      instanceId('far'),
    ];
    const table = PlayTable.start(
      aliceAtTheCamp()
        .withInvestigator(bob, { locationId: river })
        .withCard(acolyte, cardOf('brotherhoodAcolyte'), encounterDeck)
        .withCard(spare, blankTreachery('spare'), encounterDeck)
        .withCard(near, aloofCultistCard, atLocation(river))
        .withCard(engaged, cultistCard, engagedWith(bob))
        .withCard(rat, blankEnemy('rat', { keywords: [{ name: 'aloof' }] }), atLocation(river))
        .withCard(far, aloofCultistCard, atLocation(camp)),
    );

    table.drawEncounterCard(alice);

    expect(table.state.cards[acolyte]?.zone).toEqual(atLocation(river));
    expect(
      [near, engaged, acolyte, rat, far].map((id) => table.state.cards[id]?.tokens.doom ?? 0),
    ).toEqual([1, 1, 0, 0, 0]);
  });

  describe('Stolen Mind', () => {
    const mind = instanceId('mind');

    it('gets 1 doom at the end of the mythos phase, and fight 2 with it instead of 1', () => {
      const table = PlayTable.start(
        aliceAtTheCamp().withCard(mind, cardOf('stolenMind'), atLocation(river)),
      );
      expect(table.board.enemyStats(mind)).toMatchObject({ fight: 1 });

      table.endTurn(alice);
      while (table.state.meta.phase !== 'mythos') table.nextPhase();
      expect(table.state.cards[mind]?.tokens.doom).toBeUndefined();
      table.nextPhase();

      expect(table.state.cards[mind]?.tokens.doom).toBe(1);
      expect(table.board.enemyStats(mind)).toMatchObject({ fight: 2 });
    });
  });

  describe('Tindalos Alpha', () => {
    const alpha = instanceId('alpha');

    it('is discarded after it attacked alice, who is told to shuffle an asset into her deck, moving its damage and horror to her', () => {
      const table = PlayTable.start(
        atTheCamp().withCard(alpha, cardOf('tindalosAlpha'), engagedWith(alice)),
      );

      table.play({ type: 'EnemyAttacks', enemyId: alpha, investigatorId: alice });
      table.answerOnly('attack');

      expect(table.board.investigator(alice)).toMatchObject({ damage: 1, horror: 1 });
      expect(deferredCommands(table.events)).toMatchObject([
        { type: 'ShuffleAssetIntoDeck', investigatorId: alice, movingTokens: true },
      ]);
      expect(table.state.cards[alpha]?.zone).toEqual(encounterDiscard);
    });

    it('is discarded at the end of the enemy phase though it attacked nobody', () => {
      const table = PlayTable.start(
        aliceAtTheCamp().withCard(alpha, cardOf('tindalosAlpha'), atLocation(river)),
      );

      table.endTurn(alice);
      table.nextPhase();
      expect(table.state.cards[alpha]?.zone).toEqual(atLocation(river));
      table.nextPhase();

      expect(table.state.cards[alpha]?.zone).toEqual(encounterDiscard);
      expect(deferredCommands(table.events).map(({ type }) => type)).not.toContain(
        'ShuffleAssetIntoDeck',
      );
    });
  });
});

describe('From Another Time', () => {
  const scheme = instanceId('scheme');
  const monk = instanceId('monk');
  const priest = instanceId('priest');
  const nextCultist = instanceId('next_cultist');
  const cultistCard = (name: string) =>
    blankEnemy(name, { traits: [trait('Cultist')], keywords: [{ name: 'aloof' }] });
  const cardOf = cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.fromAnotherTime);
  /** Alice and bob at the camp; under the Scheme a rat and a spare card, the next Cultist in `cultistIn`. */
  const theSchemeOnTop = (cultistIn: Zone = encounterDeck) =>
    newGame()
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: camp })
      .withInvestigator(bob, { locationId: camp })
      .withCard(scheme, cardOf, encounterDeck)
      .withCard(instanceId('rat'), blankEnemy('rat'), encounterDeck)
      .withCard(nextCultist, cultistCard('next_cultist'), cultistIn)
      .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck);
  const bobDrawsIt = (table: PlayTable) => {
    table.drawEncounterCard(bob);
    table.resolveRevelation(scheme);
    expect(table.state.pending).toMatchObject([
      { skillTest: { skill: 'intellect', difficulty: 4 } },
    ]);
  };

  it('puts 2 and 1 doom on the two Cultists in play when bob fails by 3, the lead picking who gets 2', () => {
    const table = PlayTable.start(
      theSchemeOnTop()
        .withCard(monk, cultistCard('monk'), atLocation(camp))
        .withCard(priest, cultistCard('priest'), atLocation(camp)),
    );

    bobDrawsIt(table);
    table.resolveTest({ failedBy: 3 });
    expect(table.state.pending).toMatchObject([{ decider: { kind: 'lead' } }]);
    table.answerOnly('priest');

    expect([monk, priest].map((id) => table.state.cards[id]?.tokens.doom)).toEqual([1, 2]);
    expect(table.state.cards[nextCultist]?.zone).toEqual(encounterDeck);
    expect(table.state.pending).toEqual([]);
  });

  it('has bob draw the Cultist from the encounter deck when he fails with none in play, no doom placed', () => {
    const table = PlayTable.start(theSchemeOnTop());

    bobDrawsIt(table);
    table.resolveTest('fail');

    expect(table.state.cards[nextCultist]?.zone).toEqual(atLocation(camp));
    expect(table.state.cards[nextCultist]?.tokens.doom).toBeUndefined();
    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: encounterDeck }),
    );
  });

  it('only shuffles the encounter deck when bob fails with no Cultist in the deck, the discard pile or play', () => {
    const table = PlayTable.start(theSchemeOnTop(setAside));

    bobDrawsIt(table);
    table.resolveTest('fail');

    expect(table.state.cards[nextCultist]?.zone).toEqual(setAside);
    expect(table.state.pending).toEqual([]);
    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: encounterDeck }),
    );
  });

  it('has bob pick which of the two Cultists to draw, one in the deck and one in the discard pile, then shuffles the deck', () => {
    const table = PlayTable.start(
      theSchemeOnTop().withCard(priest, cultistCard('priest'), encounterDiscard),
    );

    bobDrawsIt(table);
    table.resolveTest('fail');
    const eventsBefore = table.events.length;
    table.answerOnly('priest', { for: bob });

    expect(table.state.cards[priest]?.zone).toEqual(atLocation(camp));
    expect(table.state.cards[nextCultist]?.zone).toEqual(encounterDeck);
    expect(table.state.pending).toEqual([]);
    const drawnAndShuffled = table.events
      .slice(eventsBefore)
      .filter(({ type }) => type === 'EncounterCardDrawn' || type === 'DeckShuffled');
    expect(drawnAndShuffled).toMatchObject([
      { type: 'EncounterCardDrawn', cardId: priest },
      { type: 'DeckShuffled', zone: encounterDeck },
    ]);
  });

  it('has bob draw the Cultist from the encounter discard pile when none is in the deck', () => {
    const table = PlayTable.start(theSchemeOnTop(encounterDiscard));

    bobDrawsIt(table);
    table.resolveTest('fail');

    expect(table.state.cards[nextCultist]?.zone).toEqual(atLocation(camp));
  });

  it.each([{ inPlay: 'a Cultist' }, { inPlay: 'no Cultist' }])(
    'does nothing when bob passes with $inPlay in play',
    ({ inPlay }) => {
      const table = PlayTable.start(
        inPlay === 'a Cultist'
          ? theSchemeOnTop().withCard(monk, cultistCard('monk'), atLocation(camp))
          : theSchemeOnTop(),
      );

      bobDrawsIt(table);
      table.resolveTest('pass');

      expect(table.state.cards[monk]?.tokens.doom).toBeUndefined();
      expect(table.state.cards[nextCultist]?.zone).toEqual(encounterDeck);
    },
  );
});

describe('Merging Timelines', () => {
  const timelines = instanceId('timelines');
  const key = 'scenario.theForgottenAge.mergingTimelines';

  it.each([
    { answer: 'none', actionsLeft: 3 },
    { answer: 'matching1', actionsLeft: 2 },
    { answer: 'matching2', actionsLeft: 1 },
    { answer: 'matching5', actionsLeft: 0 },
  ])('leaves alice $actionsLeft of 3 actions for “$answer”', ({ answer, actionsLeft }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(camp, blankLocation('Camp'), { revealed: true })
        .withInvestigator(alice, { locationId: camp })
        .withCard(
          timelines,
          cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.mergingTimelines),
          encounterDeck,
        )
        .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck)
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(timelines);
    table.answerDecision(
      RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.mergingTimelines,
      `${key}.${answer}`,
    );

    expect(table.board.investigator(alice).actions).toBe(actionsLeft);
    expect(table.state.cards[timelines]?.zone).toEqual(encounterDiscard);
  });
});
