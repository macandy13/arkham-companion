import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankEnemy,
  fixed,
  encounterDeck,
  encounterDiscard,
  encounterSetCode,
  engagedWith,
  execute,
  instanceId,
  investigatorId,
  newGame,
  requireInvestigator,
  resignAction,
  resolveValue,
  threatAreaOf,
  type CardStats,
  type Command,
  placeDoomOn,
  placeDoomOnAgenda,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  rejectionFrom,
  resolveRevelation,
  runFrom,
  stateAfter,
  takeWounds,
} from '@arkham/engine/test/utils';
import {
  COSMIC_EVILS_DECISION,
  FORBIDDEN_SECRETS_DECISION,
  MUTATED_DECISION,
  NOXIOUS_SMOKE_DECISION,
  EXTRAPLANAR_VISIONS_DECISION,
  SPREADING_FLAMES_CODES,
  WILD_COMPULSION_DECISION,
  spreadingFlamesCardDefs,
  spreadingFlamesCards,
} from './cards';

/** The card with `code` in the scenario's card data. */
const cardOf = (code: string): CardStats => cardIn(spreadingFlamesCards, code);

describe('Spreading Flames card data', () => {
  it.each([
    { code: '12113', name: "Your Friend's Room", symbol: 'spade', connectsTo: ['triangle'] },
    {
      code: '12116',
      name: 'Miskatonic Quad',
      symbol: 'plus',
      connectsTo: ['triangle', 'hourglass', 'circle', 'heart', 'square', 'diamond'],
    },
    { code: '12117', name: 'Dormitories', symbol: 'triangle', connectsTo: ['spade', 'plus'] },
    { code: '12118', name: 'Science Hall', symbol: 'hourglass', connectsTo: ['plus'] },
    { code: '12119', name: 'Warren Observatory', symbol: 'square', connectsTo: ['plus'] },
    { code: '12120', name: 'Orne Library', symbol: 'diamond', connectsTo: ['plus'] },
  ])(
    'gives $name its printed $symbol, connecting to $connectsTo on both sides',
    ({ code, symbol, connectsTo }) => {
      const card = cardOf(code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
      expect(card.unrevealedSymbol).toBeUndefined();
      expect(card.unrevealedConnectsTo).toBeUndefined();
    },
  );

  it.each([
    { set: 'spreading_flames', copies: 1, cards: 'Servant of Flame' },
    { set: 'ashen_pilgrims', copies: 4, cards: '2 Cantor of Flame, 2 Hellhound' },
    { set: 'bystanders', copies: 3, cards: '3 Bystander' },
    { set: 'cosmic_evils', copies: 3, cards: '3 Cosmic Evils' },
    { set: 'eldritch_lore', copies: 4, cards: '2 Unspeakable Truths, 2 Forbidden Secrets' },
    { set: 'hallucinations', copies: 4, cards: '2 Extraplanar Visions, 2 Wild Compulsion' },
    { set: 'fire_ch2', copies: 7, cards: '5 Fire!, 2 Noxious Smoke' },
    { set: 'mad_science', copies: 4, cards: '2 Mutated!, 2 Mutated Experiment' },
  ])('has $copies enemy and treachery copies in set $set: $cards', ({ set, copies }) => {
    const encounterCards = spreadingFlamesCardDefs.filter(
      (card) =>
        card.encounterCode === encounterSetCode(set) &&
        (card.typeCode === 'enemy' || card.typeCode === 'treachery'),
    );

    expect(encounterCards.reduce((sum, card) => sum + (card.quantity ?? 1), 0)).toBe(copies);
  });

  it("has Your Friend's Room and the five Miskatonic University locations", () => {
    const locations = spreadingFlamesCardDefs.filter((card) => card.typeCode === 'location');

    expect(locations.map((card) => card.name)).toEqual([
      "Your Friend's Room",
      'Miskatonic Quad',
      'Dormitories',
      'Science Hall',
      'Warren Observatory',
      'Orne Library',
    ]);
  });

  it('lets the investigators resign at Blaze of Glory, act 4', () => {
    expect(cardOf('12112').actions).toContainEqual(resignAction());
  });

  it.each([
    { players: 1, health: 5 },
    { players: 4, health: 20 },
  ])(
    'gives the Servant of Flame $health health with $players investigator(s)',
    ({ players, health }) => {
      const printed = cardOf('12114').health;

      expect(printed && resolveValue(printed, players)).toBe(health);
    },
  );
});

describe('Spreading Flames card abilities', () => {
  const alice = investigatorId('alice');
  const quad = instanceId('miskatonic_quad');
  /** Alice draws the encounter card named `card`. */
  const aliceDraws = (card: string): Command => ({
    type: 'DrawCard',
    investigatorId: alice,
    from: encounterDeck,
    pick: { match: { name: card } },
  });

  describe('Blaze of Glory', () => {
    const bob = investigatorId('bob');
    const blaze = instanceId('blaze_of_glory');
    const servant = instanceId('servant');
    const hound = instanceId('hound');
    /** "Health 9" */
    const sturdyEnemy = (code: string) => blankEnemy(code, { health: fixed(9) });
    /** Alice and bob, 1 clue each, at Miskatonic Quad with the enemies `enemies` names engaged with alice. */
    const atTheQuadWith = (enemies: readonly ('servant' | 'hound')[]) => {
      let builder = newGame()
        .withAct(blaze, cardOf(SPREADING_FLAMES_CODES.blazeOfGlory))
        .withLocation(quad, cardOf(SPREADING_FLAMES_CODES.miskatonicQuad), { revealed: true })
        .withInvestigator(alice, { locationId: quad, clues: 1 })
        .withInvestigator(bob, { locationId: quad, clues: 1 })
        .withTurnOf(alice);
      if (enemies.includes('servant'))
        builder = builder.withCard(servant, sturdyEnemy('servant'), engagedWith(alice));
      if (enemies.includes('hound'))
        builder = builder.withCard(hound, sturdyEnemy('hound'), engagedWith(alice));
      return builder.start();
    };
    const aliceUsesBlaze: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: blaze,
      action: 0,
    };

    it('deals 1 damage per investigator to the only enemy there, as a fast ability for 1 clue per investigator', () => {
      const { context, state: started } = atTheQuadWith(['servant']);

      const { state } = execute(context, started, aliceUsesBlaze);

      expect(state.cards[servant]?.tokens.damage).toBe(2);
      expect(requireInvestigator(state, alice)).toMatchObject({ clues: 0, actionsRemaining: 3 });
      expect(requireInvestigator(state, bob).clues).toBe(0);
    });

    it("lets alice damage the enemy engaged with bob there, outside anyone's turn", () => {
      const { context, state: started } = newGame()
        .withAct(blaze, cardOf(SPREADING_FLAMES_CODES.blazeOfGlory))
        .withLocation(quad, cardOf(SPREADING_FLAMES_CODES.miskatonicQuad), { revealed: true })
        .withInvestigator(alice, { locationId: quad, clues: 1 })
        .withInvestigator(bob, { locationId: quad, clues: 1 })
        .withCard(servant, sturdyEnemy('servant'), engagedWith(bob))
        .start();

      const { state } = execute(context, started, aliceUsesBlaze);

      expect(state.cards[servant]?.tokens.damage).toBe(2);
    });

    it('lets alice pick the enemy when two are there', () => {
      const { context, state: started } = atTheQuadWith(['servant', 'hound']);

      const state = stateAfter(
        context,
        started,
        aliceUsesBlaze,
        answer('pick:blaze_of_glory', 'hound'),
      );

      expect(state.cards[hound]?.tokens.damage).toBe(2);
      expect(state.cards[servant]?.tokens.damage ?? 0).toBe(0);
    });
  });

  describe('Miskatonic Quad', () => {
    const bob = investigatorId('bob');
    const carol = investigatorId('carol');
    const dormitories = instanceId('dormitories');
    const scienceHall = instanceId('science_hall');
    const aliceMovesFree: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: quad,
      action: 0,
    };
    /** The Quad with Dormitories and Science Hall connecting to it, alice there on her turn, with `others` in the game too. */
    const aliceAtTheQuad = (others: readonly ('bob' | 'carol')[]) => {
      let builder = newGame()
        .withLocation(quad, cardOf(SPREADING_FLAMES_CODES.miskatonicQuad), { revealed: true })
        .withLocation(dormitories, cardOf(SPREADING_FLAMES_CODES.dormitories), { revealed: true })
        .withLocation(scienceHall, cardOf(SPREADING_FLAMES_CODES.scienceHall), { revealed: true })
        .withInvestigator(alice, { locationId: quad });
      if (others.includes('bob')) builder = builder.withInvestigator(bob, { locationId: quad });
      if (others.includes('carol')) builder = builder.withInvestigator(carol, { locationId: quad });
      return builder.withTurnOf(alice).start();
    };

    it('moves alice as a fast ability to the connecting location she picks', () => {
      const { context, state: started } = aliceAtTheQuad(['bob']);

      const asked = stateAfter(context, started, aliceMovesFree);
      const state = stateAfter(context, asked, answer('pick:miskatonic_quad', 'science_hall'));

      expect(asked.pending[0]?.options.map((option) => option.id).sort()).toEqual([
        'dormitories',
        'science_hall',
      ]);
      expect(requireInvestigator(state, alice)).toMatchObject({
        locationId: scienceHall,
        actionsRemaining: 3,
      });
    });

    it('refuses the move with 3 investigators in the game', () => {
      const { context, state } = aliceAtTheQuad(['bob', 'carol']);

      expect(rejectionFrom(context, state, aliceMovesFree).code).toBe('cardActionConditionUnmet');
    });

    it("refuses bob's move once alice made it this round: a group limit", () => {
      const { context, state: started } = aliceAtTheQuad(['bob']);
      const moved = stateAfter(
        context,
        started,
        aliceMovesFree,
        answer('pick:miskatonic_quad', 'science_hall'),
        { type: 'EndTurn', investigatorId: alice },
      );

      expect(
        rejectionFrom(
          context,
          { ...moved, meta: { ...moved.meta, turn: { investigatorId: bob } } },
          {
            ...aliceMovesFree,
            investigatorId: bob,
          },
        ).code,
      ).toBe('cardActionLimitReached');
    });
  });

  describe('Hellhound', () => {
    const hellhound = instanceId('hellhound');
    const discardAnAsset: Command = { type: 'DiscardAsset', investigatorId: alice };

    it.each<{ name: string; commands: Command[]; discards: boolean }>([
      {
        name: 'in the enemy phase',
        commands: [
          { type: 'EndTurn', investigatorId: alice },
          { type: 'NextPhase' },
          answer('enemyAttack:hellhound:alice', 'attack'),
        ],
        discards: true,
      },
      {
        name: 'outside the enemy phase',
        commands: [
          {
            type: 'DealEnemyAttack',
            kind: 'cardAttack',
            enemyId: hellhound,
            investigatorId: alice,
            damage: 1,
            horror: 1,
          },
        ],
        discards: false,
      },
    ])(
      'leaves the discard of an asset of her choice to alice after it attacks her $name: $discards',
      ({ commands, discards }) => {
        const { context, state } = newGame()
          .withLocation(quad, cardOf('12116'), { revealed: true })
          .withInvestigator(alice, { locationId: quad })
          .withCard(hellhound, cardOf('12122'), engagedWith(alice))
          .withTurnOf(alice)
          .start();

        const { events } = runFrom(context, state, commands);

        const deferred = events.flatMap((event) =>
          event.type === 'CommandDeferred' ? [event.command] : [],
        );
        expect(deferred).toEqual(discards ? [expect.objectContaining(discardAnAsset)] : []);
      },
    );
  });

  describe('Dormitories', () => {
    const dormitories = instanceId('dormitories');
    const useIt: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: dormitories,
      action: 0,
    };

    it('heals 1 damage and 1 horror from alice, once per game', () => {
      const { context, state: started } = newGame()
        .withLocation(dormitories, cardOf('12117'), { revealed: true })
        .withInvestigator(alice, {
          locationId: dormitories,
          health: { max: 9, damage: 2 },
          sanity: { max: 9, horror: 2 },
        })
        .withTurnOf(alice)
        .start();

      const state = stateAfter(context, started, useIt);

      expect(requireInvestigator(state, alice)).toMatchObject({
        health: { damage: 1 },
        sanity: { horror: 1 },
      });
      expect(rejectionFrom(context, state, useIt)).toMatchObject({
        code: 'cardActionLimitReached',
      });
    });
  });

  describe('Warren Observatory', () => {
    it('leaves the card alice draws with its reaction to the players', () => {
      const observatory = instanceId('warren_observatory');
      const { context, state: started } = newGame()
        .withLocation(observatory, cardOf('12119'), { revealed: true, clues: 2 })
        .withInvestigator(alice, { locationId: observatory })
        .withTurnOf(alice)
        .start();
      const asked = stateAfter(context, started, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: observatory,
        amount: 1,
      });

      const { events } = execute(context, asked, answer('reaction:warren_observatory:0', 'use'));

      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'CommandDeferred',
          command: expect.objectContaining({ type: 'DrawCards', investigatorId: alice, amount: 1 }),
        }),
      );
    });
  });

  describe('Orne Library', () => {
    const library = instanceId('orne_library');
    const drawThree: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: library,
      action: 0,
    };
    /** Alice in Orne Library on her turn. */
    const aliceInTheLibrary = () =>
      newGame()
        .withLocation(library, cardOf(SPREADING_FLAMES_CODES.orneLibrary), { revealed: true })
        .withInvestigator(alice, { locationId: library })
        .withTurnOf(alice)
        .start();

    it('leaves the 3 cards its two-action ability draws to alice', () => {
      const { context, state } = aliceInTheLibrary();

      const { events } = execute(context, state, drawThree);

      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'CommandDeferred',
          command: expect.objectContaining({ type: 'DrawCards', investigatorId: alice, amount: 3 }),
        }),
      );
    });

    it('lets alice use it only once in the game', () => {
      const { context, state: started } = aliceInTheLibrary();
      const used = stateAfter(context, started, drawThree);
      // A new round, with alice's three actions back.
      const nextRound = {
        ...used,
        meta: { ...used.meta, round: used.meta.round + 1 },
        investigators: used.investigators.map((each) => ({ ...each, actionsRemaining: 3 })),
      };

      expect(rejectionFrom(context, nextRound, drawThree).code).toBe('cardActionLimitReached');
    });
  });

  describe('Science Hall', () => {
    const scienceHall = instanceId('science_hall');

    it('leaves the discard of 1 card of her choice to alice after she discovers a clue there', () => {
      const { context, state: started } = newGame()
        .withLocation(scienceHall, cardOf('12118'), { revealed: true, clues: 1 })
        .withInvestigator(alice, { locationId: scienceHall })
        .start();

      const { events } = execute(context, started, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: scienceHall,
        amount: 1,
      });

      expect(events).toContainEqual({
        type: 'CommandDeferred',
        command: {
          type: 'DiscardFromHand',
          investigatorId: alice,
          amount: 1,
          source: { cardId: scienceHall, window: 'cluesDiscovered' },
        },
      });
    });
  });

  describe('Cosmic Evils', () => {
    const agenda = instanceId('past_curfew');
    const cosmicEvils = instanceId('cosmic_evils');
    const noxiousSmoke = instanceId('noxious_smoke');
    /** Alice at Miskatonic Quad with Past Curfew (doom 3), Cosmic Evils on top of Noxious Smoke. */
    const aliceDrawsCosmicEvils = newGame()
      .withLocation(quad, cardOf('12116'), { revealed: true })
      .withInvestigator(alice, { locationId: quad })
      .withAgenda(agenda, cardOf('12106'))
      .withCard(cosmicEvils, cardOf('12124'), { kind: 'encounterDeck' })
      .withCard(noxiousSmoke, cardOf('12130'), { kind: 'encounterDeck' });

    it('places 1 doom on the agenda when alice picks the doom', () => {
      const { context, state: started } = aliceDrawsCosmicEvils.start();
      const drawn = stateAfter(
        context,
        started,
        aliceDraws('Cosmic Evils'),
        resolveRevelation('cosmic_evils'),
      );

      const state = stateAfter(context, drawn, answer(COSMIC_EVILS_DECISION, 'doom'));

      expect(state.cards[agenda]?.tokens.doom).toBe(1);
      expect(state.cards[noxiousSmoke]?.zone).toEqual({ kind: 'encounterDeck' });
    });

    it('lets the doom advance the agenda when it reaches the threshold', () => {
      const { context, state: started } = aliceDrawsCosmicEvils.start();
      const atTwoDoom = stateAfter(context, started, placeDoomOnAgenda(2));
      const drawn = stateAfter(
        context,
        atTwoDoom,
        aliceDraws('Cosmic Evils'),
        resolveRevelation('cosmic_evils'),
      );

      const state = stateAfter(context, drawn, answer(COSMIC_EVILS_DECISION, 'doom'));

      expect(state.cards[agenda]?.tokens.doom).toBe(3);
      expect(state.pending.map((decision) => decision.id)).toEqual(['advanceAgenda:past_curfew']);
    });

    it('gives alice 1 damage and 1 horror, then surges into Noxious Smoke, when she picks the wounds', () => {
      const { context, state: started } = aliceDrawsCosmicEvils.start();
      const drawn = stateAfter(
        context,
        started,
        aliceDraws('Cosmic Evils'),
        resolveRevelation('cosmic_evils'),
      );

      const state = stateAfter(context, drawn, answer(COSMIC_EVILS_DECISION, 'wounds'));

      expect(requireInvestigator(state, alice)).toMatchObject({
        health: { damage: 1 },
        sanity: { horror: 1 },
      });
      expect(state.cards[agenda]?.tokens.doom ?? 0).toBe(0);
      expect(state.pending).toMatchObject([{ id: 'revelation:noxious_smoke' }]);
    });
  });

  describe('Noxious Smoke', () => {
    it('makes alice pick willpower or agility (3) and deals 1 damage per point she fails by', () => {
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withCard(instanceId('noxious_smoke'), cardOf('12130'), { kind: 'encounterDeck' })
        .start();
      const drawn = stateAfter(
        context,
        started,
        aliceDraws('Noxious Smoke'),
        resolveRevelation('noxious_smoke'),
      );
      const chosen = stateAfter(context, drawn, answer(NOXIOUS_SMOKE_DECISION, 'agility'));

      const state = stateAfter(
        context,
        chosen,
        { ...answer('test:noxious_smoke', 'fail'), margin: 2 },
        takeWounds('noxious_smoke', 'alice'),
      );

      expect(chosen.pending).toMatchObject([{ skillTest: { skill: 'agility', difficulty: 3 } }]);
      expect(requireInvestigator(state, alice).health.damage).toBe(2);
    });
  });

  describe('Mutated!', () => {
    const bob = investigatorId('bob');
    const mutated = instanceId('mutated');
    /** Alice and bob at Miskatonic Quad, Mutated! on top of the encounter deck. */
    const aliceAndBobAtTheQuad = newGame()
      .withLocation(quad, cardOf('12116'), { revealed: true })
      .withLocation(instanceId('science_hall'), cardOf('12118'), { revealed: true })
      .withInvestigator(alice, { locationId: quad })
      .withInvestigator(bob, { locationId: quad })
      .withCard(mutated, cardOf('12131'), { kind: 'encounterDeck' });

    const experiment = instanceId('mutated_experiment');
    it.each([
      { case: 'no enemy', experimentIn: undefined, difficulty: 2 },
      {
        case: 'a Mutated Experiment engaged with alice',
        experimentIn: engagedWith(alice),
        difficulty: 4,
      },
      {
        case: 'a Mutated Experiment engaged with bob',
        experimentIn: engagedWith(bob),
        difficulty: 4,
      },
      {
        case: 'a Mutated Experiment only at Science Hall',
        experimentIn: atLocation(instanceId('science_hall')),
        difficulty: 2,
      },
    ])('tests willpower ($difficulty) with $case', ({ experimentIn, difficulty }) => {
      const { context, state: started } = (
        experimentIn === undefined
          ? aliceAndBobAtTheQuad
          : aliceAndBobAtTheQuad.withCard(experiment, cardOf('12132'), experimentIn)
      ).start();

      const drawn = stateAfter(
        context,
        started,
        aliceDraws('Mutated!'),
        resolveRevelation('mutated'),
      );

      expect(drawn.pending).toMatchObject([
        { id: 'test:mutated', skillTest: { skill: 'willpower', difficulty } },
      ]);
    });

    it.each([
      {
        pick: 'damage',
        alice: { damage: 2, horror: 0 },
        bobsHorror: 0,
        taken: [takeWounds('mutated', 'alice')],
      },
      {
        pick: 'horror',
        alice: { damage: 0, horror: 1 },
        bobsHorror: 1,
        taken: [takeWounds('mutated', 'alice'), takeWounds('mutated', 'bob')],
      },
    ])(
      'lets alice pick on a fail: $pick',
      ({ pick, alice: { damage, horror }, bobsHorror, taken }) => {
        const { context, state: started } = aliceAndBobAtTheQuad.start();
        const failed = stateAfter(
          context,
          started,
          aliceDraws('Mutated!'),
          resolveRevelation('mutated'),
          answer('test:mutated', 'fail'),
        );

        const state = stateAfter(context, failed, answer(MUTATED_DECISION, pick), ...taken);

        expect(requireInvestigator(state, alice)).toMatchObject({
          health: { damage },
          sanity: { horror },
        });
        expect(requireInvestigator(state, bob).sanity.horror).toBe(bobsHorror);
      },
    );
  });

  describe('Forbidden Secrets', () => {
    const forbiddenSecrets = instanceId('forbidden_secrets');
    const noxiousSmoke = instanceId('noxious_smoke');

    it.each([
      { clues: 0, surges: true },
      { clues: 1, surges: false },
    ])('surges into Noxious Smoke when alice has $clues clues: $surges', ({ clues, surges }) => {
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad, clues })
        .withCard(forbiddenSecrets, cardOf('12126'), { kind: 'encounterDeck' })
        .withCard(noxiousSmoke, cardOf('12130'), { kind: 'encounterDeck' })
        .start();

      const { state } = runFrom(context, started, [
        aliceDraws('Forbidden Secrets'),
        resolveRevelation('forbidden_secrets'),
      ]);

      const noxiousAsks = state.pending.some(
        (decision) => decision.id === 'revelation:noxious_smoke',
      );
      expect(noxiousAsks).toBe(surges);
    });

    it.each([
      { answers: ['clue', 'clue'], clues: 0, horror: 0, quadClues: 2, taken: [] },
      {
        answers: ['clue', 'horror'],
        clues: 1,
        horror: 1,
        quadClues: 1,
        taken: [takeWounds('forbidden_secrets', 'alice')],
      },
    ])(
      'tests intellect (3) when alice holds 2 clues; failing by 2 asks twice: $answers',
      ({ answers, clues, horror, quadClues, taken }) => {
        const { context, state: started } = newGame()
          .withLocation(quad, cardOf('12116'), { revealed: true })
          .withInvestigator(alice, { locationId: quad, clues: 2 })
          .withCard(forbiddenSecrets, cardOf('12126'), { kind: 'encounterDeck' })
          .start();
        const drawn = stateAfter(
          context,
          started,
          aliceDraws('Forbidden Secrets'),
          resolveRevelation('forbidden_secrets'),
        );
        const failedByTwo = { ...answer('test:forbidden_secrets', 'fail'), margin: 2 };

        const state = stateAfter(
          context,
          drawn,
          failedByTwo,
          ...answers.map((option) => answer(FORBIDDEN_SECRETS_DECISION, option)),
          ...taken,
        );

        expect(drawn.pending).toMatchObject([{ skillTest: { skill: 'intellect', difficulty: 3 } }]);
        expect(requireInvestigator(state, alice)).toMatchObject({ clues, sanity: { horror } });
        expect(started.cards[quad]?.tokens.clue ?? 0).toBe(0);
        expect(state.cards[quad]?.tokens.clue ?? 0).toBe(quadClues);
      },
    );
  });

  describe('Extraplanar Visions', () => {
    it.each([
      { result: 'pass', damage: 0, discards: 0, taken: [] },
      {
        result: 'fail',
        damage: 1,
        discards: 1,
        taken: [takeWounds('extraplanar_visions', 'alice')],
      },
    ])(
      'tests intellect against the 3 cards in hand; a $result deals $damage damage and asks for $discards random discards',
      ({ result, damage, discards, taken }) => {
        const { context, state: started } = newGame()
          .withLocation(quad, cardOf('12116'), { revealed: true })
          .withInvestigator(alice, { locationId: quad })
          .withCard(instanceId('extraplanar_visions'), cardOf('12127'), { kind: 'encounterDeck' })
          .start();
        const picked = stateAfter(
          context,
          started,
          aliceDraws('Extraplanar Visions'),
          resolveRevelation('extraplanar_visions'),
          {
            type: 'ResolveDecision',
            decisionId: EXTRAPLANAR_VISIONS_DECISION,
            optionId: 'intellect',
            amounts: { cardsInHand: 3 },
          },
        );

        const { state, events } = runFrom(context, picked, [
          answer('test:extraplanar_visions', result),
          ...taken,
        ]);

        const randomDiscards = events.filter(
          (event) =>
            event.type === 'CommandDeferred' &&
            event.command.type === 'DiscardFromHand' &&
            event.command.atRandom === true,
        );
        expect(picked.pending).toMatchObject([
          { skillTest: { skill: 'intellect', difficulty: 3 } },
        ]);
        expect(requireInvestigator(state, alice).health.damage).toBe(damage);
        expect(randomDiscards).toHaveLength(discards);
      },
    );
  });

  describe('Wild Compulsion', () => {
    it.each([
      { answers: ['resource', 'resource'], resources: 3, discards: 0 },
      { answers: ['discard', 'resource'], resources: 4, discards: 1 },
    ])(
      'tests willpower (3); failing by 2 asks twice: $answers',
      ({ answers, resources, discards }) => {
        const { context, state: started } = newGame()
          .withLocation(quad, cardOf('12116'), { revealed: true })
          .withInvestigator(alice, { locationId: quad, resources: 5 })
          .withCard(instanceId('wild_compulsion'), cardOf('12128'), { kind: 'encounterDeck' })
          .start();
        const drawn = stateAfter(
          context,
          started,
          aliceDraws('Wild Compulsion'),
          resolveRevelation('wild_compulsion'),
        );

        const { state, events } = runFrom(context, drawn, [
          { ...answer('test:wild_compulsion', 'fail'), margin: 2 },
          ...answers.map((option) => answer(WILD_COMPULSION_DECISION, option)),
        ]);

        const randomDiscards = events.filter(
          (event) =>
            event.type === 'CommandDeferred' &&
            event.command.type === 'DiscardFromHand' &&
            event.command.atRandom === true,
        );
        expect(drawn.pending).toMatchObject([{ skillTest: { skill: 'willpower', difficulty: 3 } }]);
        expect(requireInvestigator(state, alice).resources).toBe(resources);
        expect(randomDiscards).toHaveLength(discards);
        expect(state.pending).toEqual([]);
      },
    );
  });

  describe('Unspeakable Truths', () => {
    it("puts Unspeakable Truths into alice's threat area", () => {
      const truths = instanceId('unspeakable_truths');
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withCard(truths, cardOf('12125'), { kind: 'encounterDeck' })
        .start();

      const { state } = runFrom(context, started, [
        aliceDraws('Unspeakable Truths'),
        resolveRevelation('unspeakable_truths'),
      ]);

      expect(state.cards[truths]?.zone).toEqual(threatAreaOf(alice));
    });

    it("lets bob, beside alice, discard it from alice's threat area with its two-action ability", () => {
      const truths = instanceId('unspeakable_truths');
      const bob = investigatorId('bob');
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withInvestigator(bob, { locationId: quad })
        .withCard(truths, cardOf('12125'), threatAreaOf(alice))
        .withTurnOf(bob)
        .start();

      const state = stateAfter(context, started, {
        type: 'UseCardAction',
        investigatorId: bob,
        cardId: truths,
        action: 0,
      });

      expect(state.cards[truths]?.zone).toEqual(encounterDiscard);
    });
  });

  describe('Fire!', () => {
    const fire = instanceId('fire');
    const dormitories = instanceId('dormitories');
    const scienceHall = instanceId('science_hall');
    /** Dormitories, Miskatonic Quad and Science Hall in a row, alice in the Dormitories. */
    const campusInARow = () =>
      newGame()
        .withLocation(dormitories, cardOf('12117'), { revealed: true })
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withLocation(scienceHall, cardOf('12118'), { revealed: true })
        .withConnection(dormitories, quad)
        .withConnection(quad, scienceHall)
        .withInvestigator(alice, { locationId: dormitories });

    it("attaches to alice's own location, the nearest, when it has no Fire!", () => {
      const { context, state: started } = campusInARow()
        .withCard(fire, cardOf('12129'), encounterDeck)
        .start();

      const state = stateAfter(context, started, aliceDraws('Fire!'), resolveRevelation('fire'));

      expect(state.cards[fire]?.zone).toEqual(attachedTo(dormitories));
    });

    it('attaches to the quad, 1 away, when the Dormitories have a Fire!, not to the Science Hall 2 away', () => {
      const { context, state: started } = campusInARow()
        .withCard(instanceId('burning_dorms'), cardOf('12129'), attachedTo(dormitories))
        .withCard(fire, cardOf('12129'), encounterDeck)
        .start();

      const state = stateAfter(context, started, aliceDraws('Fire!'), resolveRevelation('fire'));

      expect(state.cards[fire]?.zone).toEqual(attachedTo(quad));
    });

    it('deals 1 damage to alice and the Bystander at its location as the investigation phase ends, not to the Elite Servant of Flame or to bob elsewhere', () => {
      const bob = investigatorId('bob');
      const bystander = instanceId('bystander');
      const servant = instanceId('servant_of_flame');
      const { context, state: started } = campusInARow()
        .withInvestigator(bob, { locationId: quad })
        .withCard(fire, cardOf('12129'), attachedTo(dormitories))
        .withCard(bystander, cardOf('12123'), atLocation(dormitories))
        .withCard(servant, cardOf('12114'), atLocation(dormitories))
        .withTurnOf(alice)
        .start();

      const state = stateAfter(
        context,
        started,
        { type: 'EndTurn', investigatorId: alice },
        { type: 'StartTurn', investigatorId: bob },
        { type: 'EndTurn', investigatorId: bob },
        { type: 'NextPhase' },
      );

      expect([alice, bob].map((id) => requireInvestigator(state, id).health.damage)).toEqual([
        1, 0,
      ]);
      expect(state.cards[bystander]?.zone).toEqual(encounterDiscard);
      expect(state.cards[servant]?.tokens.damage ?? 0).toBe(0);
    });

    it.each([
      { result: 'pass', zone: { kind: 'encounterDiscard' } },
      { result: 'fail', zone: { kind: 'attachedTo', hostId: quad } },
    ])(
      'tests agility (3) as an action at its location; a $result leaves it in $zone.kind',
      ({ result, zone }) => {
        const { context, state: started } = newGame()
          .withLocation(quad, cardOf('12116'), { revealed: true })
          .withInvestigator(alice, { locationId: quad })
          .withCard(fire, cardOf('12129'), { kind: 'attachedTo', hostId: quad })
          .withTurnOf(alice)
          .start();
        const tested = stateAfter(context, started, {
          type: 'UseCardAction',
          investigatorId: alice,
          cardId: fire,
          action: 0,
        });

        const state = stateAfter(context, tested, answer('test:fire', result));

        expect(tested.pending).toMatchObject([{ skillTest: { skill: 'agility', difficulty: 3 } }]);
        expect(state.cards[fire]?.zone).toEqual(zone);
      },
    );
  });

  describe('Mutated Experiment', () => {
    it('gives each investigator at its location 1 horror when it is defeated', () => {
      const bob = investigatorId('bob');
      const experiment = instanceId('mutated_experiment');
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withInvestigator(bob, { locationId: quad })
        .withCard(experiment, cardOf('12132'), engagedWith(alice))
        .start();

      const state = stateAfter(
        context,
        started,
        { type: 'DefeatEnemy', enemyId: experiment },
        takeWounds('mutated_experiment', 'alice'),
        takeWounds('mutated_experiment', 'bob'),
      );

      expect([alice, bob].map((id) => requireInvestigator(state, id).sanity.horror)).toEqual([
        1, 1,
      ]);
    });
  });

  describe("the agendas' Parley", () => {
    const agenda = instanceId('agenda');
    const bystander = instanceId('bystander');
    const dormitories = instanceId('dormitories');
    const aliceParleys: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: agenda,
      action: 0,
    };
    /** Alice at Miskatonic Quad during her turn, with `agendaCode` current and a Bystander at `bystanderAt`. */
    const aliceWithABystanderAt = (agendaCode: string, bystanderAt: typeof quad) =>
      newGame()
        .withAgenda(agenda, cardOf(agendaCode))
        .withLocation(quad, cardOf(SPREADING_FLAMES_CODES.miskatonicQuad), { revealed: true })
        .withLocation(dormitories, cardOf(SPREADING_FLAMES_CODES.dormitories), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withCard(bystander, cardOf('12123'), atLocation(bystanderAt))
        .withTurnOf(alice)
        .start();

    it.each([
      {
        agenda: 'Past Curfew',
        code: SPREADING_FLAMES_CODES.pastCurfew,
        result: 'pass',
        then: 'discards the Bystander at her location',
        zone: encounterDiscard,
      },
      {
        agenda: 'Lit Up',
        code: SPREADING_FLAMES_CODES.litUp,
        result: 'pass',
        then: 'discards the Bystander at her location',
        zone: encounterDiscard,
      },
      {
        agenda: 'Wild Flames',
        code: SPREADING_FLAMES_CODES.wildFlames,
        result: 'pass',
        then: 'discards the Bystander at her location',
        zone: encounterDiscard,
      },
      {
        agenda: 'Past Curfew',
        code: SPREADING_FLAMES_CODES.pastCurfew,
        result: 'fail',
        then: 'leaves the Bystander engaged with her',
        zone: engagedWith(alice),
      },
    ])("tests alice's intellect (2) on $agenda; a $result $then", ({ code, result, zone }) => {
      const { context, state: started } = aliceWithABystanderAt(code, quad);

      const asked = stateAfter(context, started, aliceParleys);
      const state = stateAfter(context, asked, answer('test:agenda', result));

      expect(asked.pending).toMatchObject([{ skillTest: { skill: 'intellect', difficulty: 2 } }]);
      expect(state.cards[bystander]?.zone).toEqual(zone);
    });

    it('refuses the Parley with the only Bystander at the Dormitories, away from alice', () => {
      const { context, state } = aliceWithABystanderAt(
        SPREADING_FLAMES_CODES.pastCurfew,
        dormitories,
      );

      expect(rejectionFrom(context, state, aliceParleys).code).toBe('cardActionConditionUnmet');
    });
  });

  describe('Past Curfew and Lit Up advancing', () => {
    const bob = investigatorId('bob');
    const agenda = instanceId('agenda');

    it.each([
      {
        agenda: 'Past Curfew',
        code: SPREADING_FLAMES_CODES.pastCurfew,
        skill: 'willpower',
        wound: 'horror',
        bobAfter: { health: { damage: 0 }, sanity: { horror: 1 } },
      },
      {
        agenda: 'Lit Up',
        code: SPREADING_FLAMES_CODES.litUp,
        skill: 'agility',
        wound: 'damage',
        bobAfter: { health: { damage: 1 }, sanity: { horror: 0 } },
      },
    ])(
      'tests alice, then bob, on $skill (3) as $agenda advances; only bob, who fails, takes 1 $wound',
      ({ code, skill, bobAfter }) => {
        const { context, state: started } = newGame()
          .withAgenda(agenda, cardOf(code))
          .withAgenda(instanceId('next_agenda'), cardOf(SPREADING_FLAMES_CODES.wildFlames))
          .withLocation(quad, cardOf(SPREADING_FLAMES_CODES.miskatonicQuad), { revealed: true })
          .withInvestigator(alice, { locationId: quad })
          .withInvestigator(bob, { locationId: quad })
          .start();

        const advanced = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });
        const aliceTested = stateAfter(context, advanced, answer('test:agenda', 'pass'));
        const state = stateAfter(
          context,
          aliceTested,
          answer('test:agenda', 'fail'),
          takeWounds('agenda', 'bob'),
        );

        expect(advanced.pending).toMatchObject([
          { decider: { investigatorId: alice }, skillTest: { skill, difficulty: 3 } },
        ]);
        expect(aliceTested.pending).toMatchObject([{ decider: { investigatorId: bob } }]);
        expect(requireInvestigator(state, alice)).toMatchObject({
          health: { damage: 0 },
          sanity: { horror: 0 },
        });
        expect(requireInvestigator(state, bob)).toMatchObject(bobAfter);
      },
    );
  });

  describe('Wild Flames', () => {
    it('has the lead investigator draw the topmost Fire! of the encounter discard after doom is placed on it, not one from the deck', () => {
      const wildFlames = instanceId('wild_flames');
      const topFire = instanceId('topmost_fire_in_discard');
      const lowerFire = instanceId('lower_fire_in_discard');
      const fireInDeck = instanceId('fire_in_deck');
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withAgenda(wildFlames, cardOf('12108'))
        .withCard(fireInDeck, cardOf('12129'), encounterDeck)
        .withCard(instanceId('treachery_on_top'), cardOf('12127'), encounterDiscard)
        .withCard(topFire, cardOf('12129'), encounterDiscard)
        .withCard(lowerFire, cardOf('12129'), encounterDiscard)
        .withTurnOf(alice)
        .start();

      const state = stateAfter(
        context,
        started,
        placeDoomOnAgenda(1),
        resolveRevelation('topmost_fire_in_discard'),
      );

      expect([topFire, lowerFire, fireInDeck].map((id) => state.cards[id]?.zone)).toEqual([
        attachedTo(quad),
        encounterDiscard,
        encounterDeck,
      ]);
    });

    it('draws no Fire! when the doom is placed on an enemy instead of on it', () => {
      const wildFlames = instanceId('wild_flames');
      const fireInDiscard = instanceId('fire_in_discard');
      const bystander = instanceId('bystander');
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withAgenda(wildFlames, cardOf('12108'))
        .withCard(bystander, cardOf('12123'), atLocation(quad))
        .withCard(fireInDiscard, cardOf('12129'), encounterDiscard)
        .withTurnOf(alice)
        .start();

      const state = stateAfter(context, started, placeDoomOn(bystander, 1));

      expect(state.cards[fireInDiscard]?.zone).toEqual(encounterDiscard);
    });

    it('defeats alice with 1 physical trauma as it advances', () => {
      const wildFlames = instanceId('wild_flames');
      const { context, state: started } = newGame()
        .withLocation(quad, cardOf('12116'), { revealed: true })
        .withInvestigator(alice, { locationId: quad })
        .withAgenda(wildFlames, cardOf('12108'))
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

      expect(requireInvestigator(state, alice)).toMatchObject({
        status: 'defeated',
        defeat: { cause: 'cardEffect', trauma: 'physical' },
      });
    });
  });
});
