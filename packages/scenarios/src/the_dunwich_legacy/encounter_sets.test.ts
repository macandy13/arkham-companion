import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAct,
  blankAgenda,
  fixed,
  blankLocation,
  blankTreachery,
  byName,
  cardDbFrom,
  encounterDeck,
  encounterDiscard,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  skillTestSuggestion,
  threatAreaOf,
  type Command,
  type InstanceId,
  type Zone,
} from '@arkham/engine';
import { cardIn, codesIn, deferredCommands } from '@arkham/engine/test/utils';
import { DUNWICH_CODES, DUNWICH_DECISIONS, dunwichEncounterCardDefs } from './encounter_sets';

const dunwichCards = cardDbFrom(dunwichEncounterCardDefs);
const cardOf = (code: string) => cardIn(dunwichCards, code);

const alice = investigatorId('alice');
const field = instanceId('field');

describe('The Dunwich Legacy shared treacheries', () => {
  const printedSkills = { willpower: 3, intellect: 3, combat: 3, agility: 3 };
  /** Alice, with printed skills 3 and `damage` damage, draws `code` at the field and resolves it. */
  const aliceDraws = (code: string, { damage = 0 }: { damage?: number } = {}) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(field, blankLocation('field'), { revealed: true })
        .withInvestigator(alice, {
          locationId: field,
          skills: printedSkills,
          tokens: { damage },
        })
        .withCard(instanceId('drawn_card'), cardOf(code), encounterDeck),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName(cardOf(code).name));
    return table;
  };

  describe('Visions of Futures Past', () => {
    const twoCards = { type: 'DiscardFromDeck', investigatorId: alice, amount: 2 } as const;

    it.each<{ result: string; answer: 'pass' | { failedBy: number }; discards: Command[] }>([
      { result: 'passes: no discard', answer: 'pass', discards: [] },
      {
        result: 'fails by 2: one discard of 2 cards',
        answer: { failedBy: 2 },
        discards: [twoCards],
      },
    ])(
      'tests alice willpower (5) and hands over what her deck loses when she $result',
      ({ answer, discards }) => {
        const table = aliceDraws(DUNWICH_CODES.visionsOfFuturesPast);
        expect(table.board.decisions).toMatchObject([
          { test: { skill: 'willpower', difficulty: 5 } },
        ]);

        table.resolveTest(answer);

        expect(deferredCommands(table.events)).toMatchObject(discards);
      },
    );
  });

  it('tests alice willpower (5) for Eager for Death with 3 damage on her, and gives her 2 horror when she fails', () => {
    const table = aliceDraws(DUNWICH_CODES.eagerForDeath, { damage: 3 });
    expect(table.board.decisions).toMatchObject([{ test: { skill: 'willpower', difficulty: 5 } }]);

    table.resolveTest('fail');
    table.takeWounds(alice);

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  describe('Sordid and Silent', () => {
    const bob = investigatorId('bob');
    const elsewhere = instanceId('elsewhere');
    const sordid = instanceId('sordid_and_silent');
    /** Alice at the field draws Sordid and Silent; Bob waits elsewhere; two agendas. */
    const aliceDrawsSordid = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(field, blankLocation('field'), { revealed: true })
          .withLocation(elsewhere, blankLocation('elsewhere'), { revealed: true })
          .withInvestigator(alice, { locationId: field, sanity: 8 })
          .withInvestigator(bob, { locationId: elsewhere, sanity: 8 })
          .withAgenda(instanceId('first_agenda'), blankAgenda('first_agenda', fixed(9)))
          .withAgenda(instanceId('second_agenda'), blankAgenda('second_agenda', fixed(9)))
          .withCard(sordid, cardOf(DUNWICH_CODES.sordidAndSilent), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Sordid and Silent'));
      return table;
    };

    it('attaches to alice’s field and gives each investigator there 1 horror at the end of the round', () => {
      const table = aliceDrawsSordid();

      table.endTurn(alice);
      table.startTurn(bob);
      table.endTurn(bob);
      table.nextPhase();
      table.nextPhase();
      table.takeWounds(alice);

      expect(table.state.cards[sordid]?.zone).toEqual(attachedTo(field));
      expect(table.board.perInvestigator('horror')).toEqual({ alice: 1, bob: 0 });
    });
  });

  describe('Cursed Luck', () => {
    /** Alice's willpower test (3) now: her willpower 3 with what the cards in play change. */
    const aliceTestsWillpower = (table: PlayTable) =>
      skillTestSuggestion(table.ctx, table.state, {
        investigatorId: alice,
        skill: 'willpower',
        difficulty: 3,
        locationId: field,
      }).skill;

    it('goes into alice’s threat area, where willpower 3 tests as 2, until she succeeds by 1', () => {
      const table = aliceDraws(DUNWICH_CODES.cursedLuck);
      expect(table.state.cards[instanceId('drawn_card')]?.zone).toEqual(threatAreaOf(alice));
      expect(aliceTestsWillpower(table)).toBe(2);

      table.investigate(alice, { result: 'open' });
      table.resolveTest({ succeededBy: 1 });

      expect(table.state.cards[instanceId('drawn_card')]?.zone).toEqual(encounterDiscard);
      expect(aliceTestsWillpower(table)).toBe(3);
    });
  });

  describe('Unhallowed Country', () => {
    it('goes into alice’s threat area and is discarded when she passes its willpower (3) test at the end of her turn', () => {
      const table = aliceDraws(DUNWICH_CODES.unhallowedCountry);
      const placed = table.state.cards[instanceId('drawn_card')]?.zone;
      table.nextPhase();
      table.startTurn(alice);

      table.endTurn(alice);
      table.resolveTest('pass');

      expect(placed).toEqual(threatAreaOf(alice));
      expect(table.state.cards[instanceId('drawn_card')]?.zone).toEqual(encounterDiscard);
    });
  });

  describe("O'Bannion's Thug", () => {
    it('keeps alice from gaining resources while it is engaged with her', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(field, blankLocation('field'), { revealed: true })
          .withInvestigator(alice, { locationId: field })
          .withCard(instanceId('thug'), cardOf(DUNWICH_CODES.oBannionsThug), engagedWith(alice)),
      );

      expect(table.board.investigator(alice).forbidden).toEqual({ resources: ['gain'] });
    });
  });

  describe('Twist of Fate', () => {
    it('asks alice which kind of chaos token she revealed', () => {
      const table = aliceDraws(DUNWICH_CODES.twistOfFate);

      expect(table.state.pending).toMatchObject([
        { id: DUNWICH_DECISIONS.twistOfFate, decider: { investigatorId: alice } },
      ]);
    });

    it('gives alice nothing for an elder sign, a positive number or a bless, curse or frost token', () => {
      const table = aliceDraws(DUNWICH_CODES.twistOfFate);

      table.answerDecision(
        DUNWICH_DECISIONS.twistOfFate,
        'scenario.theDunwichLegacy.twistOfFate.elderSignOrPositive',
      );

      expect(table.board.investigator(alice)).toMatchObject({ damage: 0, horror: 0 });
      expect(table.state.pending).toEqual([]);
    });

    it.each([
      { answer: 'otherNumber', damage: 1, horror: 0 },
      { answer: 'symbol', damage: 0, horror: 2 },
    ])(
      'gives alice $damage damage and $horror horror for the answer $answer',
      ({ answer, damage, horror }) => {
        const table = aliceDraws(DUNWICH_CODES.twistOfFate);

        table.answerDecision(
          DUNWICH_DECISIONS.twistOfFate,
          `scenario.theDunwichLegacy.twistOfFate.${answer}`,
        );
        table.takeWounds(alice);

        expect(table.board.investigator(alice)).toMatchObject({ damage, horror });
      },
    );
  });

  describe('Pushed into the Beyond', () => {
    it('hands over the asset alice shuffles in, moving none of its tokens onto her, and the 3 cards she discards, then asks whether a copy came up', () => {
      const table = aliceDraws(DUNWICH_CODES.pushedIntoTheBeyond);

      const [shuffle, discard] = deferredCommands(table.events);
      expect(shuffle).toMatchObject({ type: 'ShuffleAssetIntoDeck', investigatorId: alice });
      expect(shuffle).not.toHaveProperty('movingTokens');
      expect(discard).toMatchObject({ type: 'DiscardFromDeck', investigatorId: alice, amount: 3 });
      expect(table.state.pending).toMatchObject([
        { id: DUNWICH_DECISIONS.pushedIntoTheBeyond, decider: { investigatorId: alice } },
      ]);
    });

    it('gives alice 2 horror when a copy of the asset was among the discarded cards', () => {
      const table = aliceDraws(DUNWICH_CODES.pushedIntoTheBeyond);

      table.answerDecision(
        DUNWICH_DECISIONS.pushedIntoTheBeyond,
        'scenario.theDunwichLegacy.pushedIntoTheBeyond.copy',
      );
      table.takeWounds(alice);

      expect(table.board.investigator(alice).horror).toBe(2);
    });

    it('gives alice no horror when no copy was among the discarded cards', () => {
      const table = aliceDraws(DUNWICH_CODES.pushedIntoTheBeyond);

      table.answerDecision(
        DUNWICH_DECISIONS.pushedIntoTheBeyond,
        'scenario.theDunwichLegacy.pushedIntoTheBeyond.noCopy',
      );

      expect(table.board.investigator(alice).horror).toBe(0);
      expect(table.state.pending).toEqual([]);
    });
  });

  describe('Terror from Beyond', () => {
    const bob = investigatorId('bob');
    /**
     * Alice and bob at the field, the encounter deck holding alice's copy of Terror from Beyond
     * above bob's; alice draws hers and resolves it.
     */
    const aliceDrawsTheFirstTerror = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(field, blankLocation('field'), { revealed: true })
          .withInvestigator(alice, { locationId: field })
          .withInvestigator(bob, { locationId: field })
          .withCard(
            instanceId('alices_terror'),
            cardOf(DUNWICH_CODES.terrorFromBeyond),
            encounterDeck,
          )
          .withCard(
            instanceId('bobs_terror'),
            cardOf(DUNWICH_CODES.terrorFromBeyond),
            encounterDeck,
          )
          .withCard(instanceId('filler'), blankTreachery('filler'), encounterDeck),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Terror from Beyond'));
      return table;
    };

    it('has alice pick one card type for the first copy this phase, which alice and bob each discard from their hands', () => {
      const table = aliceDrawsTheFirstTerror();
      expect(table.state.pending[0]?.decider).toEqual({
        kind: 'investigator',
        investigatorId: alice,
      });
      expect(table.state.pending[0]?.options.map((option) => option.id)).toEqual([
        'asset',
        'event',
        'skill',
      ]);

      table.answerDecision(
        DUNWICH_DECISIONS.terrorFromBeyond,
        'scenario.theDunwichLegacy.terrorFromBeyond.event',
      );

      expect(deferredCommands(table.events)).toMatchObject([
        { type: 'DiscardEachCardOfType', investigatorId: alice, types: ['event'] },
        { type: 'DiscardEachCardOfType', investigatorId: bob, types: ['event'] },
      ]);
    });

    it('has bob pick two card types for the second copy drawn in the same phase', () => {
      const table = aliceDrawsTheFirstTerror();
      table.answerDecision(
        DUNWICH_DECISIONS.terrorFromBeyond,
        'scenario.theDunwichLegacy.terrorFromBeyond.event',
      );
      const alicesDiscards = deferredCommands(table.events).length;

      table.drawEncounterCard(bob);
      table.resolveRevelation(byName('Terror from Beyond'));
      expect(table.state.pending[0]?.decider).toEqual({
        kind: 'investigator',
        investigatorId: bob,
      });
      table.answerDecision(
        DUNWICH_DECISIONS.terrorFromBeyondTwoTypes,
        'scenario.theDunwichLegacy.terrorFromBeyondTwoTypes.assetSkill',
      );

      expect(deferredCommands(table.events).slice(alicesDiscards)).toMatchObject([
        { type: 'DiscardEachCardOfType', investigatorId: alice, types: ['asset', 'skill'] },
        { type: 'DiscardEachCardOfType', investigatorId: bob, types: ['asset', 'skill'] },
      ]);
    });
  });

  describe('Arcane Barrier', () => {
    it('attaches to alice’s field and asks her for a willpower (4) test as she moves out to the road', () => {
      const road = instanceId('road');
      const table = PlayTable.start(
        newGame()
          .withLocation(field, blankLocation('field'), { revealed: true })
          .withLocation(road, blankLocation('road'), { revealed: true })
          .withConnection(field, road)
          .withInvestigator(alice, { locationId: field })
          .withCard(instanceId('barrier'), cardOf(DUNWICH_CODES.arcaneBarrier), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Arcane Barrier'));

      table.moveTo(alice, road);

      expect(table.state.cards[instanceId('barrier')]?.zone).toEqual(attachedTo(field));
      expect(table.board.decisions).toEqual([
        expect.objectContaining({
          about: 'Arcane Barrier',
          test: { skill: 'willpower', difficulty: 4 },
        }),
      ]);
    });
  });

  describe('Hunted Down', () => {
    const bob = investigatorId('bob');
    const road = instanceId('road');
    const farm = instanceId('farm');
    const mobster = instanceId('mobster');
    /**
     * The field, the road and the farm in a line; alice at the field draws Hunted Down from above
     * two filler treacheries, the Mobster starting in `mobsterZone`, bob at `bobAt` when given.
     */
    const aliceDrawsHuntedDown = ({
      mobsterZone,
      bobAt,
    }: {
      mobsterZone: Zone;
      bobAt?: InstanceId;
    }) => {
      const withLine = newGame()
        .withLocation(field, blankLocation('field'), { revealed: true })
        .withLocation(road, blankLocation('road'), { revealed: true })
        .withLocation(farm, blankLocation('farm'), { revealed: true })
        .withConnection(field, road)
        .withConnection(road, farm)
        .withInvestigator(alice, { locationId: field, health: 8, sanity: 8 });
      const table = PlayTable.start(
        (bobAt === undefined ? withLine : withLine.withInvestigator(bob, { locationId: bobAt }))
          .withCard(mobster, cardOf(DUNWICH_CODES.mobster), mobsterZone)
          .withCard(instanceId('hunted_down'), cardOf(DUNWICH_CODES.huntedDown), encounterDeck)
          .withCard(instanceId('filler_one'), blankTreachery('filler_one'), encounterDeck)
          .withCard(instanceId('filler_two'), blankTreachery('filler_two'), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Hunted Down'));
      return table;
    };

    it('moves the Mobster on the road to alice at the field, where it engages and attacks her', () => {
      const table = aliceDrawsHuntedDown({ mobsterZone: atLocation(road) });

      expect(table.state.cards[mobster]?.zone).toEqual(engagedWith(alice));
      expect(table.state.pending).toMatchObject([{ id: `cardAttack:${mobster}:${alice}` }]);
      expect(codesIn(table.state, { kind: 'encounterDeck' })).toEqual(['filler_one', 'filler_two']);
    });

    it('moves the Mobster at the farm onto the road, where it engages bob and attacks nobody', () => {
      const table = aliceDrawsHuntedDown({ mobsterZone: atLocation(farm), bobAt: road });

      expect(table.state.cards[mobster]?.zone).toEqual(engagedWith(bob));
      expect(table.state.pending).toEqual([]);
    });

    it('surges when the only Criminal is engaged with alice already, so alice draws the card below it', () => {
      const table = aliceDrawsHuntedDown({ mobsterZone: engagedWith(alice) });

      expect(codesIn(table.state, { kind: 'encounterDeck' })).toEqual(['filler_two']);
    });
  });

  describe('Light of Aforgomon', () => {
    const light = instanceId('light');
    const agenda = instanceId('agenda');
    const act = instanceId('act');
    const lightOfAforgomon = () => cardOf(DUNWICH_CODES.lightOfAforgomon);
    /**
     * Alice at the field draws Light of Aforgomon from above a filler treachery, with the agenda
     * "Rising Tide" and the act "Search the Field" current.
     */
    const aliceDrawsTheLight = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(field, blankLocation('field'), { revealed: true })
          .withInvestigator(alice, { locationId: field })
          .withAgenda(agenda, blankAgenda('rising_tide', fixed(9), { name: 'Rising Tide' }))
          .withAct(act, blankAct('search_the_field', { name: 'Search the Field' }))
          .withCard(light, lightOfAforgomon(), encounterDeck)
          .withCard(instanceId('filler'), blankTreachery('filler'), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Light of Aforgomon'));
      return table;
    };

    it('lets alice attach it to the current act rather than the agenda', () => {
      const table = aliceDrawsTheLight();

      table.answerOnly('Search the Field');

      expect(table.state.cards[light]?.zone).toEqual(attachedTo(act));
    });
  });

  describe('Altered Beast', () => {
    const alteredBeast = instanceId('altered_beast');
    const thrall = instanceId('thrall');
    const lupineThrall = instanceId('lupine_thrall');
    const mobster = instanceId('mobster');
    /**
     * Alice at the field draws Altered Beast from above two filler treacheries, with the enemies
     * `enemies` lists at the field, each with 1 damage and exhausted, so none engages her.
     */
    const aliceDrawsTheBeastWith = (enemies: readonly { id: InstanceId; code: string }[]) => {
      const game = enemies.reduce(
        (built, { id, code }) =>
          built.withCard(id, cardOf(code), atLocation(field), { tokens: { damage: 1 } }),
        newGame()
          .withLocation(field, blankLocation('field'), { revealed: true })
          .withInvestigator(alice, { locationId: field, health: 8 })
          .withCard(alteredBeast, cardOf(DUNWICH_CODES.alteredBeast), encounterDeck)
          .withCard(instanceId('filler_one'), blankTreachery('filler_one'), encounterDeck)
          .withCard(instanceId('filler_two'), blankTreachery('filler_two'), encounterDeck)
          .withTurnOf(alice),
      );
      const table = PlayTable.start(game);
      for (const { id } of enemies) table.play({ type: 'ExhaustCard', cardId: id });
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Altered Beast'));
      return table;
    };

    it('surges with no Abomination enemy in play, a Mobster being none, so alice draws the card below it', () => {
      const table = aliceDrawsTheBeastWith([{ id: mobster, code: DUNWICH_CODES.mobster }]);

      expect(codesIn(table.state, { kind: 'encounterDeck' })).toEqual(['filler_two']);
    });

    it('heals all damage from the only Abomination, the Thrall, and attaches to it without surging', () => {
      const table = aliceDrawsTheBeastWith([{ id: thrall, code: DUNWICH_CODES.thrall }]);

      expect(table.state.cards[alteredBeast]?.zone).toEqual(attachedTo(thrall));
      expect(table.state.cards[thrall]?.tokens.damage ?? 0).toBe(0);
      expect(codesIn(table.state, { kind: 'encounterDeck' })).toEqual(['filler_one', 'filler_two']);
    });

    it('lets alice choose between two Abominations, healing and hosting only the one she picks', () => {
      const table = aliceDrawsTheBeastWith([
        { id: thrall, code: DUNWICH_CODES.thrall },
        { id: lupineThrall, code: DUNWICH_CODES.lupineThrall },
      ]);

      table.answerOnly('Lupine Thrall');

      expect(table.state.cards[alteredBeast]?.zone).toEqual(attachedTo(lupineThrall));
      expect(table.state.cards[lupineThrall]?.tokens.damage ?? 0).toBe(0);
      expect(table.state.cards[thrall]?.tokens.damage).toBe(1);
    });
  });
});

describe('The Dunwich Legacy shared enemies', () => {
  it("gives each investigator at the Whippoorwill's location -1 to each skill, none elsewhere", () => {
    const bob = investigatorId('bob');
    const elsewhere = instanceId('elsewhere');
    const threeInEachSkill = { willpower: 3, intellect: 3, combat: 3, agility: 3 };
    const table = PlayTable.start(
      newGame()
        .withLocation(field, blankLocation('field'), { revealed: true })
        .withLocation(elsewhere, blankLocation('elsewhere'), { revealed: true })
        .withInvestigator(alice, { locationId: field, skills: threeInEachSkill })
        .withInvestigator(bob, { locationId: elsewhere, skills: threeInEachSkill })
        .withCard(
          instanceId('whippoorwill'),
          cardOf(DUNWICH_CODES.whippoorwill),
          atLocation(field),
        ),
    );

    expect(table.board.perInvestigator('skillValues')).toEqual({
      alice: { willpower: 2, intellect: 2, combat: 2, agility: 2 },
      bob: threeInEachSkill,
    });
  });

  it('takes 1 resource from alice after the Mobster engaged with her attacks in the enemy phase', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(field, blankLocation('field'), { revealed: true })
        .withInvestigator(alice, { locationId: field, health: 8, tokens: { resource: 3 } })
        .withCard(instanceId('mobster'), cardOf(DUNWICH_CODES.mobster), engagedWith(alice))
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.nextPhase();

    table.resolveEnemyAttacks();

    expect(table.board.investigator(alice).resources).toBe(2);
  });

  it('hands over 2 cards discarded from alice’s deck as the Servant of the Lurker engaged with her attacks', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(field, blankLocation('field'), { revealed: true })
        .withInvestigator(alice, { locationId: field, health: 8, sanity: 8 })
        .withCard(
          instanceId('servant'),
          cardOf(DUNWICH_CODES.servantOfTheLurker),
          engagedWith(alice),
        )
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.nextPhase();

    table.resolveEnemyAttacks();

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: alice, amount: 2 },
    ]);
  });
});
