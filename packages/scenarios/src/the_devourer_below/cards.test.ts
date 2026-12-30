import { describe, expect, it } from 'vitest';
import {
  optionId,
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  byName,
  encounterDiscard,
  trait,
  type CardStats,
  type Command,
  decisionId,
  encounterDeck,
  encounterSetCode,
  engagedWith,
  execute,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  requireInvestigator,
  resolveValue,
  skillValues,
  threatAreaOf,
  withModifiedLimits,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  rejectionFrom,
  resolveRevelation,
  randomHandDiscards,
  runFrom,
  stateAfter,
  takeWounds,
  tokensOf,
} from '@arkham/engine/test/utils';
import {
  DEVOURER_BELOW_RESOLUTIONS,
  DISRUPTING_THE_RITUAL_DECISION,
  OFFER_OF_POWER_DECISION,
  QUIET_GLADE_DECISION,
  UMORDHOTHS_WRATH_DECISION,
  LITA_SACRIFICE_DECISION,
  theDevourerBelowCardDefs,
  theDevourerBelowCards,
} from './cards';

/** The card with `code` in the scenario's card data. */
const cardOf = (code: string): CardStats => cardIn(theDevourerBelowCards, code);

describe('The Devourer Below card data', () => {
  it.each([
    { code: '01149', name: 'Main Path', symbol: 'tilde', unrevealed: undefined },
    {
      code: '01150',
      name: 'Arkham Woods (Unhallowed Ground)',
      symbol: 'triangle',
      unrevealed: 'square',
    },
    { code: '01151', name: 'Arkham Woods (Twisting Paths)', symbol: 't', unrevealed: 'square' },
    { code: '01152', name: 'Arkham Woods (Old House)', symbol: 'diamond', unrevealed: 'square' },
    { code: '01153', name: 'Arkham Woods (Cliffside)', symbol: 'hourglass', unrevealed: 'square' },
    {
      code: '01154',
      name: 'Arkham Woods (Tangled Thicket)',
      symbol: 'double_slash',
      unrevealed: 'square',
    },
    { code: '01155', name: 'Arkham Woods (Quiet Glade)', symbol: 'moon', unrevealed: 'square' },
    { code: '01156', name: 'Ritual Site', symbol: 'plus', unrevealed: undefined },
  ])(
    'gives $name its printed connection symbols, the $symbol revealed',
    ({ code, symbol, unrevealed }) => {
      expect(cardOf(code).symbol).toBe(symbol);
      expect(cardOf(code).unrevealedSymbol).toBe(unrevealed);
    },
  );

  it.each([
    { set: 'tentacles', copies: 3, cards: "Umôrdhoth, 2 Umôrdhoth's Wrath" },
    { set: 'agents_of_yog', copies: 4, cards: '2 Yithian Observer, 2 Offer of Power' },
    { set: 'agents_of_shub', copies: 4, cards: 'Relentless Dark Young, 3 Goat Spawn' },
    { set: 'agents_of_cthulhu', copies: 4, cards: "2 Young Deep One, 2 Dreams of R'lyeh" },
    { set: 'agents_of_hastur', copies: 4, cards: '2 Screeching Byakhee, 2 The Yellow Sign' },
  ])('has $copies enemy and treachery copies in set $set: $cards', ({ set, copies }) => {
    const encounterCards = theDevourerBelowCardDefs.filter(
      (card) =>
        card.encounterCode === encounterSetCode(set) &&
        (card.typeCode === 'enemy' || card.typeCode === 'treachery'),
    );

    expect(encounterCards.reduce((sum, card) => sum + (card.quantity ?? 1), 0)).toBe(copies);
  });

  it('has the Main Path, six Arkham Woods and the Ritual Site', () => {
    const locations = theDevourerBelowCardDefs.filter((card) => card.typeCode === 'location');

    expect(locations.map((card) => card.name)).toEqual([
      'Main Path',
      ...Array<string>(6).fill('Arkham Woods'),
      'Ritual Site',
    ]);
  });

  it.each([
    { players: 1, health: 10 },
    { players: 4, health: 22 },
  ])('gives Umôrdhoth $health health with $players investigator(s)', ({ players, health }) => {
    const printed = cardOf('01157').health;

    expect(printed && resolveValue(printed, players)).toBe(health);
  });
});

describe('The Devourer Below card abilities', () => {
  const alice = investigatorId('alice');
  const monster = trait('Monster');
  const humanoid = trait('Humanoid');
  const mainPath = instanceId('main_path');
  const nextPhase: Command = { type: 'NextPhase' };
  const aliceDraws = (card: string): Command => ({
    type: 'DrawCard',
    investigatorId: alice,
    from: encounterDeck,
    pick: { match: { name: card } },
  });

  describe('The Ritual Begins', () => {
    const ritualBegins = instanceId('the_ritual_begins');
    const ghoul = instanceId('ghoul');

    it.each([
      { name: 'unengaged at the Main Path', zone: atLocation(mainPath) },
      { name: 'engaged with alice', zone: engagedWith(alice) },
    ])('gives each enemy +1 fight and +1 evade, one $name: fight 3 and evade 2', ({ zone }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(mainPath, cardOf('01149'), { revealed: true })
          .withInvestigator(alice, { locationId: mainPath })
          .withAgenda(ritualBegins, cardOf('01144'))
          .withCard(ghoul, blankEnemy('ghoul', { fight: 2, evade: 1 }), zone),
      );

      expect(table.board.enemyStats(ghoul)).toMatchObject({ fight: 3, evade: 2 });
    });

    it('tests alice, then bob, on willpower (6) as it advances; only bob, who fails, takes a random Madness weakness', () => {
      const bob = investigatorId('bob');
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withInvestigator(bob, { locationId: mainPath })
        .withAgenda(ritualBegins, cardOf('01144'))
        .withAgenda(instanceId('vengeance_awaits'), cardOf('01145'))
        .start();

      const advanced = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });
      const aliceTested = execute(context, advanced, answer('test:the_ritual_begins', 'pass'));
      const bobTested = execute(
        context,
        aliceTested.state,
        answer('test:the_ritual_begins', 'fail'),
      );

      expect(advanced.pending).toMatchObject([
        { decider: { investigatorId: alice }, skillTest: { skill: 'willpower', difficulty: 6 } },
      ]);
      expect(aliceTested.state.pending).toMatchObject([{ decider: { investigatorId: bob } }]);
      expect(aliceTested.events.filter((event) => event.type === 'CommandDeferred')).toEqual([]);
      expect(bobTested.events.filter((event) => event.type === 'CommandDeferred')).toMatchObject([
        { command: { type: 'TakeRandomBasicWeakness', investigatorId: bob, trait: 'Madness' } },
      ]);
    });
  });

  describe('Arkham Woods (Unhallowed Ground)', () => {
    const unhallowedGround = instanceId('unhallowed_ground');

    it.each([
      { result: 'pass', damage: 0, horror: 0, taken: [] },
      { result: 'fail', damage: 1, horror: 1, taken: [takeWounds('unhallowed_ground', 'alice')] },
    ])(
      'tests willpower (4) as alice enters; a $result costs $damage damage and $horror horror',
      ({ result, damage, horror, taken }) => {
        const { context, state: started } = newGame()
          .withLocation(mainPath, cardOf('01149'), { revealed: true })
          .withLocation(unhallowedGround, cardOf('01150'), { revealed: true })
          .withConnection(mainPath, unhallowedGround)
          .withInvestigator(alice, { locationId: mainPath })
          .start();
        const entered = stateAfter(context, started, {
          type: 'MoveInvestigator',
          investigatorId: alice,
          to: unhallowedGround,
        });

        const state = stateAfter(
          context,
          entered,
          answer('test:unhallowed_ground', result),
          ...taken,
        );

        expect(entered.pending).toMatchObject([
          { skillTest: { skill: 'willpower', difficulty: 4 } },
        ]);
        expect(tokensOf(state, alice)).toMatchObject({ damage, horror });
      },
    );
  });

  describe('Arkham Woods investigated with another skill', () => {
    const woods = instanceId('woods');

    it.each([
      { woodsName: 'Old House', code: '01152', skill: 'willpower' },
      { woodsName: 'Cliffside', code: '01153', skill: 'agility' },
      { woodsName: 'Tangled Thicket', code: '01154', skill: 'combat' },
      { woodsName: 'Twisting Paths', code: '01151', skill: 'intellect' },
    ])('tests alice’s $skill as she investigates the $woodsName', ({ code, skill }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(woods, cardOf(code), { revealed: true })
          .withInvestigator(alice, { locationId: woods })
          .withTurnOf(alice),
      );

      table.investigate(alice, { result: 'open' });

      expect(table.board.decisions[0]?.test).toMatchObject({ skill, action: 'investigate' });
    });
  });

  describe('Arkham Woods (Quiet Glade)', () => {
    const quietGlade = instanceId('quiet_glade');
    /** Alice in the Quiet Glade on her turn, with `damage` and `horror`. */
    const aliceInTheGlade = (damage: number, horror: number) =>
      newGame()
        .withLocation(quietGlade, cardOf('01155'), { revealed: true })
        .withInvestigator(alice, {
          locationId: quietGlade,
          health: 9,
          sanity: 9,
          tokens: { damage, horror },
        })
        .withTurnOf(alice);
    const useIt: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: quietGlade,
      action: 0,
    };

    it.each([
      { optionId: 'damage', left: { damage: 1, horror: 2 } },
      { optionId: 'horror', left: { damage: 2, horror: 1 } },
    ])('heals the 1 $optionId alice picks, once per turn', ({ optionId, left }) => {
      const { context, state: started } = aliceInTheGlade(2, 2).start();

      const state = stateAfter(context, started, useIt, answer(QUIET_GLADE_DECISION, optionId));

      expect(tokensOf(state, alice)).toMatchObject(left);
      expect(rejectionFrom(context, state, useIt)).toMatchObject({
        code: 'cardActionLimitReached',
      });
    });

    it.each([
      { wounds: 'neither damage nor horror', damage: 0, horror: 0, offered: false },
      { wounds: '1 horror', damage: 0, horror: 1, offered: true },
    ])('offers its action to alice with $wounds: $offered', ({ damage, horror, offered }) => {
      const table = PlayTable.start(aliceInTheGlade(damage, horror));

      expect(table.board.cardActions(alice).length > 0).toBe(offered);
    });

    it('lets alice pick only the horror when she has no damage', () => {
      const table = PlayTable.start(aliceInTheGlade(0, 1));

      table.play(useIt);

      expect(table.state.pending).toMatchObject([{ options: [{ id: 'horror' }] }]);
    });
  });

  describe('Offer of Power', () => {
    const offer = instanceId('offer_of_power');
    const agenda = instanceId('the_arkham_woods');

    it.each([
      { optionId: 'doom', doom: 2, horror: 0, taken: [] },
      { optionId: 'horror', doom: 0, horror: 2, taken: [takeWounds('offer_of_power', 'alice')] },
    ])('makes alice answer $optionId', ({ optionId, doom, horror, taken }) => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withAgenda(agenda, cardOf('01143'))
        .withCard(offer, cardOf('01178'), { kind: 'encounterDeck' })
        .start();
      const drawn = stateAfter(
        context,
        started,
        aliceDraws('Offer of Power'),
        resolveRevelation('offer_of_power'),
      );

      const state = stateAfter(context, drawn, answer(OFFER_OF_POWER_DECISION, optionId), ...taken);

      expect(state.cards[agenda]?.tokens.doom ?? 0).toBe(doom);
      expect(tokensOf(state, alice).horror).toBe(horror);
    });
  });

  describe("Umôrdhoth's Wrath", () => {
    const wrath = instanceId('umordhoths_wrath');
    const failedByTwo: Command = {
      type: 'ResolveDecision',
      decisionId: decisionId('test:umordhoths_wrath'),
      optionId: optionId('fail'),
      margin: 2,
    };

    it.each([
      {
        name: 'damage and horror twice',
        answers: [
          answer(UMORDHOTHS_WRATH_DECISION, 'wounds'),
          takeWounds('umordhoths_wrath', 'alice'),
          answer(UMORDHOTHS_WRATH_DECISION, 'wounds'),
          takeWounds('umordhoths_wrath', 'alice'),
        ],
        damage: 2,
        horror: 2,
      },
      {
        name: 'a discard, then damage and horror',
        answers: [
          answer(UMORDHOTHS_WRATH_DECISION, 'discard'),
          answer(UMORDHOTHS_WRATH_DECISION, 'wounds'),
          takeWounds('umordhoths_wrath', 'alice'),
        ],
        damage: 1,
        horror: 1,
      },
    ])('asks alice once for each point she fails by: $name', ({ answers, damage, horror }) => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withCard(wrath, cardOf('01158'), { kind: 'encounterDeck' })
        .start();
      const failed = stateAfter(
        context,
        started,
        aliceDraws("Umôrdhoth's Wrath"),
        resolveRevelation('umordhoths_wrath'),
        failedByTwo,
      );

      const state = stateAfter(context, failed, ...answers);

      expect(tokensOf(state, alice)).toMatchObject({ damage, horror });
      expect(state.pending).toEqual([]);
    });

    it('leaves the discard for a point to alice, by hand', () => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withCard(wrath, cardOf('01158'), { kind: 'encounterDeck' })
        .start();
      const failed = stateAfter(
        context,
        started,
        aliceDraws("Umôrdhoth's Wrath"),
        resolveRevelation('umordhoths_wrath'),
        { ...failedByTwo, margin: 1 },
      );

      const { events } = execute(context, failed, answer(UMORDHOTHS_WRATH_DECISION, 'discard'));

      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'CommandDeferred',
          command: expect.objectContaining({
            type: 'DiscardFromHand',
            investigatorId: alice,
            amount: 1,
          }),
        }),
      );
    });
  });

  describe('Screeching Byakhee', () => {
    it.each([
      { horror: 1, left: 5, fight: 3, evade: 3 },
      { horror: 2, left: 4, fight: 4, evade: 4 },
    ])(
      'has fight $fight and evade $evade engaged with alice (sanity 6) at $left sanity left',
      ({ horror, fight, evade }) => {
        const byakhee = instanceId('byakhee');
        const table = PlayTable.start(
          newGame()
            .withLocation(mainPath, cardOf('01149'), { revealed: true })
            .withInvestigator(alice, { locationId: mainPath, sanity: 6, tokens: { horror } })
            .withCard(byakhee, cardOf('01175'), engagedWith(alice)),
        );

        expect(table.board.enemyStats(byakhee)).toMatchObject({ fight, evade });
      },
    );
  });

  describe('Yithian Observer', () => {
    const observer = instanceId('observer');
    const { context, state } = newGame()
      .withLocation(mainPath, cardOf('01149'), { revealed: true })
      .withInvestigator(alice, { locationId: mainPath })
      .withCard(observer, cardOf('01177'), engagedWith(alice))
      .start();
    const attacked = stateAfter(context, state, {
      type: 'EnemyAttacks',
      enemyId: observer,
      investigatorId: alice,
    });

    it.each([
      { answered: 'attack', damage: 1, horror: 1, discards: 1 },
      { answered: 'attackHandEmpty', damage: 2, horror: 2, discards: 0 },
    ])(
      'deals alice $damage damage and $horror horror and $discards random discards when she answers $answered',
      ({ answered, damage, horror, discards }) => {
        const { state: after, events } = runFrom(context, attacked, [
          answer(`cardAttack:${observer}:${alice}`, answered),
        ]);

        expect(tokensOf(after, alice)).toMatchObject({ damage, horror });
        expect(randomHandDiscards(events, alice)).toBe(discards);
      },
    );
  });

  describe('The Yellow Sign', () => {
    it.each([
      { result: 'pass', horror: 0, taken: [] },
      { result: 'fail', horror: 2, taken: [takeWounds('yellow_sign', 'alice')] },
    ])('tests willpower (4); a $result costs alice $horror horror', ({ result, horror, taken }) => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withCard(instanceId('yellow_sign'), cardOf('01176'), { kind: 'encounterDeck' })
        .start();
      const drawn = stateAfter(
        context,
        started,
        aliceDraws('The Yellow Sign'),
        resolveRevelation('yellow_sign'),
      );

      const state = stateAfter(context, drawn, answer('test:yellow_sign', result), ...taken);

      expect(drawn.pending).toMatchObject([{ skillTest: { skill: 'willpower', difficulty: 4 } }]);
      expect(tokensOf(state, alice).horror).toBe(horror);
    });
  });

  describe("Dreams of R'lyeh", () => {
    const dreams = instanceId('dreams_of_rlyeh');

    it("puts Dreams of R'lyeh into alice's threat area", () => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withCard(dreams, cardOf('01182'), { kind: 'encounterDeck' })
        .start();

      const { state } = runFrom(context, started, [
        aliceDraws("Dreams of R'lyeh"),
        resolveRevelation('dreams_of_rlyeh'),
      ]);

      expect(state.cards[dreams]?.zone).toEqual(threatAreaOf(alice));
    });

    it('gives alice -1 willpower and -1 sanity while in her threat area', () => {
      const { context, state } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, {
          locationId: mainPath,
          skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
          sanity: 5,
        })
        .withCard(dreams, cardOf('01182'), threatAreaOf(alice))
        .start();

      const investigator = requireInvestigator(state, alice);

      expect(skillValues(context, state, investigator).willpower).toBe(2);
      expect(withModifiedLimits(context, state, investigator).sanity).toBe(4);
    });

    it.each([
      { result: 'pass', zone: { kind: 'encounterDiscard' } },
      { result: 'fail', zone: threatAreaOf(alice) },
    ])(
      'tests willpower (3) as an action; a $result leaves it in $zone.kind',
      ({ result, zone }) => {
        const { context, state: started } = newGame()
          .withLocation(mainPath, cardOf('01149'), { revealed: true })
          .withInvestigator(alice, { locationId: mainPath })
          .withCard(dreams, cardOf('01182'), threatAreaOf(alice))
          .withTurnOf(alice)
          .start();
        const tested = stateAfter(context, started, {
          type: 'UseCardAction',
          investigatorId: alice,
          cardId: dreams,
          action: 0,
        });

        const state = stateAfter(context, tested, answer('test:dreams_of_rlyeh', result));

        expect(tested.pending).toMatchObject([
          { skillTest: { skill: 'willpower', difficulty: 3 } },
        ]);
        expect(state.cards[dreams]?.zone).toEqual(zone);
      },
    );
  });

  describe('The Arkham Woods, advancing', () => {
    const arkhamWoods = instanceId('the_arkham_woods');
    const elsewhere = instanceId('elsewhere');
    /** Top down: a treachery, a Humanoid enemy, a Monster enemy and a last treachery; an empty discard. */
    const table = () =>
      PlayTable.start(
        newGame()
          .withLocation(mainPath, cardOf('01149'), { revealed: true })
          .withLocation(elsewhere, blankLocation('elsewhere'), { revealed: true })
          .withInvestigator(alice, { locationId: elsewhere })
          .withAgenda(arkhamWoods, cardOf('01143'))
          .withCard(instanceId('ritual_begins'), cardOf('01144'), { kind: 'agendaDeck' })
          .withCard(instanceId('treachery'), blankTreachery('treachery'), encounterDeck)
          .withCard(
            instanceId('cultist'),
            blankEnemy('cultist', { traits: [humanoid] }),
            encounterDeck,
          )
          .withCard(
            instanceId('monster'),
            blankEnemy('monster', { traits: [monster] }),
            encounterDeck,
          )
          .withCard(instanceId('last'), blankTreachery('last_treachery'), encounterDeck),
      );

    it('discards down to the first Monster and spawns it at the Main Path with 1 doom', () => {
      const played = table();

      played.play({ type: 'Advance', deck: 'agenda' });

      expect(played.board.enemy(byName('monster'))).toMatchObject({ at: 'Main Path', doom: 1 });
      expect(played.board.namesIn(encounterDiscard)).toEqual(['cultist', 'treachery']);
      expect(played.board.namesIn(encounterDeck)).toEqual(['last_treachery']);
      expect(played.board.agenda).toMatchObject({ name: 'The Ritual Begins' });
    });
  });

  describe('Into the Darkness, advancing', () => {
    const intoTheDarkness = instanceId('into_the_darkness');
    const ritualSite = instanceId('ritual_site');
    const seats = [investigatorId('alice'), investigatorId('bob'), investigatorId('carol')];
    /**
     * `players` investigators at the Main Path, the last `defeated` of them out of the game; the
     * deck holds 3 enemies under a treachery.
     */
    const table = (players: number, defeated: number) => {
      let game = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withLocation(ritualSite, cardOf('01156'), { revealed: true })
        .withAct(intoTheDarkness, cardOf('01147'))
        .withCard(instanceId('disrupting'), cardOf('01148'), { kind: 'actDeck' })
        .withCard(instanceId('treachery'), blankTreachery('treachery'), encounterDeck)
        .withCard(instanceId('first'), blankEnemy('first_enemy'), encounterDeck)
        .withCard(instanceId('second'), blankEnemy('second_enemy'), encounterDeck)
        .withCard(instanceId('third'), blankEnemy('third_enemy'), encounterDeck);
      seats.slice(0, players).forEach((seat, index) => {
        const status = index >= players - defeated ? 'defeated' : 'active';
        game = game.withInvestigator(seat, { locationId: mainPath, status });
      });
      return PlayTable.start(game);
    };

    it.each([
      { players: 2, defeated: 0, spawned: ['first_enemy'] },
      { players: 3, defeated: 0, spawned: ['first_enemy', 'second_enemy'] },
      { players: 3, defeated: 1, spawned: ['first_enemy'] },
    ])(
      'spawns $spawned at the Ritual Site with $players players, $defeated of them defeated',
      ({ players, defeated, spawned }) => {
        const played = table(players, defeated);

        played.play({ type: 'Advance', deck: 'act' });

        expect(
          played.board
            .enemiesAt(ritualSite)
            .map((enemy) => enemy.name)
            .sort(),
        ).toEqual(spawned);
        expect(played.board.namesIn(encounterDiscard)).toEqual(['treachery']);
      },
    );

    it('spawns the only enemy left with 3 players, then shuffles the emptied deck back', () => {
      let game = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withLocation(ritualSite, cardOf('01156'), { revealed: true })
        .withAct(intoTheDarkness, cardOf('01147'))
        .withCard(instanceId('disrupting'), cardOf('01148'), { kind: 'actDeck' })
        .withCard(instanceId('treachery'), blankTreachery('treachery'), encounterDeck)
        .withCard(instanceId('only'), blankEnemy('only_enemy'), encounterDeck)
        .withCard(instanceId('last'), blankTreachery('last_treachery'), encounterDeck);
      for (const seat of seats) game = game.withInvestigator(seat, { locationId: mainPath });
      const played = PlayTable.start(game);

      played.play({ type: 'Advance', deck: 'act' });

      expect(played.board.enemiesAt(ritualSite).map((enemy) => enemy.name)).toEqual(['only_enemy']);
      expect(played.board.namesIn(encounterDiscard)).toEqual([]);
      expect([...played.board.namesIn(encounterDeck)].sort()).toEqual([
        'last_treachery',
        'treachery',
      ]);
    });
  });

  describe('Disrupting the Ritual', () => {
    const act = instanceId('disrupting_the_ritual');
    /** Alice with 1 clue on her turn, while Disrupting the Ritual is the act. */
    const aliceWithAClue = newGame()
      .withLocation(mainPath, cardOf('01149'), { revealed: true })
      .withInvestigator(alice, { locationId: mainPath, tokens: { clue: 1 } })
      .withAct(act, cardOf('01148'))
      .withTurnOf(alice);
    const disrupt: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: act,
      action: 0,
    };

    it.each([
      { skill: 'willpower', result: 'pass', actClues: 1 },
      { skill: 'agility', result: 'pass', actClues: 1 },
      { skill: 'agility', result: 'fail', actClues: 0 },
    ])(
      'spends alice’s clue on a $skill (3) test; a $result places $actClues clue on the act',
      ({ skill, result, actClues }) => {
        const { context, state: started } = aliceWithAClue.start();
        const chosen = stateAfter(
          context,
          started,
          disrupt,
          answer(DISRUPTING_THE_RITUAL_DECISION, skill),
        );

        const state = stateAfter(context, chosen, answer('test:disrupting_the_ritual', result));

        expect(chosen.pending).toMatchObject([{ skillTest: { skill, difficulty: 3 } }]);
        expect(tokensOf(state, alice).clue).toBe(0);
        expect(state.cards[act]?.tokens.clue ?? 0).toBe(actClues);
      },
    );

    it('advances by itself to R1 once a pass places the second clue a lone investigator needs', () => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath, tokens: { clue: 1 } })
        .withCard(act, cardOf('01148'), { kind: 'actDeck' }, { faceUp: true, tokens: { clue: 1 } })
        .withTurnOf(alice)
        .start();

      const state = stateAfter(
        context,
        started,
        disrupt,
        answer(DISRUPTING_THE_RITUAL_DECISION, 'willpower'),
        answer('test:disrupting_the_ritual', 'pass'),
      );

      expect(state.meta.resolution).toBe(DEVOURER_BELOW_RESOLUTIONS.ritualBroken);
    });

    it('ends the scenario with R1 (the ritual is broken) when it advances', () => {
      const { context, state: started } = aliceWithAClue.start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.meta.resolution).toBe(DEVOURER_BELOW_RESOLUTIONS.ritualBroken);
    });
  });

  describe('Umôrdhoth', () => {
    const umordhoth = instanceId('umordhoth');
    const takeUmordhothsAction: Command = {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: umordhoth,
      action: 0,
    };
    /** Alice faces Umôrdhoth on the Main Path, on her turn. */
    const aliceFacingUmordhoth = newGame()
      .withLocation(mainPath, cardOf('01149'), { revealed: true })
      .withInvestigator(alice, {
        locationId: mainPath,
        health: 8,
        sanity: 8,
      })
      .withCard(umordhoth, cardOf('01157'), atLocation(mainPath))
      .withTurnOf(alice);

    it('asks alice, who takes its action, after its attack of opportunity whether she controls Lita', () => {
      const { context, state: started } = aliceFacingUmordhoth.start();
      const taken = stateAfter(context, started, takeUmordhothsAction);

      // Massive, it is engaged with alice, so the plain action provokes its attack first.
      const attacked = stateAfter(
        context,
        taken,
        answer('attackOfOpportunity:umordhoth', 'attack'),
      );

      expect(taken.pending).toMatchObject([{ id: 'attackOfOpportunity:umordhoth' }]);
      expect(tokensOf(attacked, alice)).toMatchObject({ damage: 3, horror: 3 });
      expect(attacked.pending).toMatchObject([
        { id: LITA_SACRIFICE_DECISION, decider: { kind: 'investigator', investigatorId: alice } },
      ]);
    });

    it.each([
      { answered: 'sacrifice', resolution: DEVOURER_BELOW_RESOLUTIONS.litaSacrificed },
      { answered: 'noLita', resolution: undefined },
    ])(
      'ends the scenario with $resolution when alice answers $answered',
      ({ answered, resolution }) => {
        const { context, state: started } = aliceFacingUmordhoth.start();
        const attacked = stateAfter(
          context,
          stateAfter(context, started, takeUmordhothsAction),
          answer('attackOfOpportunity:umordhoth', 'attack'),
        );

        const state = stateAfter(context, attacked, answer(LITA_SACRIFICE_DECISION, answered));

        expect(state.meta.resolution).toBe(resolution);
        expect(state.pending).toEqual([]);
      },
    );
  });

  describe('Goat Spawn', () => {
    const goatSpawn = instanceId('goat_spawn');
    const bob = investigatorId('bob');

    it('gives each investigator at its location 1 horror when it is defeated', () => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withInvestigator(bob, { locationId: mainPath })
        .withCard(goatSpawn, cardOf('01180'), engagedWith(alice))
        .start();

      const state = stateAfter(
        context,
        started,
        { type: 'DefeatEnemy', enemyId: goatSpawn },
        takeWounds('goat_spawn', 'alice'),
        takeWounds('goat_spawn', 'bob'),
      );

      expect([alice, bob].map((id) => tokensOf(state, id).horror)).toEqual([1, 1]);
    });
  });

  describe('Young Deep One', () => {
    const deepOne = instanceId('young_deep_one');

    it('gives alice 1 horror after it engages her', () => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withCard(deepOne, cardOf('01181'), { kind: 'encounterDeck' })
        .start();

      const state = stateAfter(
        context,
        started,
        aliceDraws('Young Deep One'),
        takeWounds('young_deep_one', 'alice'),
      );

      expect(state.cards[deepOne]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
      expect(tokensOf(state, alice).horror).toBe(1);
    });
  });

  describe('Relentless Dark Young', () => {
    const darkYoung = instanceId('relentless_dark_young');

    const quietGlade = instanceId('quiet_glade');

    it('heals 2 of its 3 damage at the end of the round', () => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withLocation(quietGlade, cardOf('01155'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withCard(darkYoung, cardOf('01179'), atLocation(quietGlade), { tokens: { damage: 3 } })
        .withTurnOf(alice)
        .start();
      let state = stateAfter(context, started, { type: 'EndTurn', investigatorId: alice });
      const roundBefore = state.meta.round;
      while (state.meta.round === roundBefore) state = stateAfter(context, state, nextPhase);

      expect(state.cards[darkYoung]?.tokens.damage).toBe(1);
    });
  });

  describe('Umôrdhoth', () => {
    const umordhoth = instanceId('umordhoth');

    it('readies at the end of alice’s turn', () => {
      const { context, state: started } = newGame()
        .withLocation(mainPath, cardOf('01149'), { revealed: true })
        .withInvestigator(alice, { locationId: mainPath })
        .withCard(umordhoth, cardOf('01157'), atLocation(mainPath))
        .withTurnOf(alice)
        .start();
      const exhausted = stateAfter(context, started, { type: 'ExhaustCard', cardId: umordhoth });

      const state = stateAfter(context, exhausted, { type: 'EndTurn', investigatorId: alice });

      expect(exhausted.cards[umordhoth]?.exhausted).toBe(true);
      expect(state.cards[umordhoth]?.exhausted).toBe(false);
    });
  });
});
