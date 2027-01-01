import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankPlayerAsset,
  blankTreachery,
  byName,
  cardDbFrom,
  dealDamageTo,
  encounterDeck,
  encounterDiscard,
  engagedWith,
  explore,
  explorationDeck,
  fixed,
  instanceId,
  investigatorId,
  effectiveValue,
  newGame,
  nextToDeck,
  playAreaOf,
  PlayTable,
  takeOneClue,
  targetOption,
  threatAreaOf,
  trait,
  victoryDisplay,
  type InstanceId,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  deferredCommands,
  logCarrying,
  pendingIds,
  rejectionOf,
  tokensOf,
} from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_DECISIONS,
  forgottenAgeEncounterCardDefs,
} from './encounter_sets';
import { FORGOTTEN_AGE_SUPPLIES } from './supplies';

const forgottenAgeCards = cardDbFrom(forgottenAgeEncounterCardDefs);
const cardOf = (code: string) => cardIn(forgottenAgeCards, code);

describe('The Forgotten Age shared treacheries', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const camp = instanceId('camp');
  /** Alice and bob at the revealed Path of Thorns, each with 3 resources. */
  const aliceAndBobAtCamp = () =>
    newGame()
      .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
      .withInvestigator(alice, { locationId: camp, tokens: { resource: 3 } })
      .withInvestigator(bob, { locationId: camp, tokens: { resource: 3 } });

  describe('Low on Supplies', () => {
    /** Alice drew Low on Supplies and resolves it, so she must decide. */
    const drawn = () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp().withCard(
          instanceId('low_on_supplies'),
          cardOf(FORGOTTEN_AGE_CODES.lowOnSupplies),
          encounterDeck,
        ),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Low on Supplies'));
      return table;
    };

    it('asks alice, its drawer, to decide', () => {
      const table = drawn();

      expect(pendingIds(table.state)).toEqual([FORGOTTEN_AGE_DECISIONS.lowOnSupplies]);
    });

    it('takes 2 resources from alice and bob when alice picks resources', () => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.lowOnSupplies,
        'scenario.theForgottenAge.lowOnSupplies.resources',
      );

      expect([tokensOf(table.state, alice).resource, tokensOf(table.state, bob).resource]).toEqual([
        1, 1,
      ]);
    });

    it('deals 1 damage to alice and bob when alice picks damage', () => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.lowOnSupplies,
        'scenario.theForgottenAge.lowOnSupplies.damage',
      );
      table.takeWounds(alice);
      table.takeWounds(bob);

      expect([tokensOf(table.state, alice).damage, tokensOf(table.state, bob).damage]).toEqual([
        1, 1,
      ]);
    });

    it('leaves the assets alice and bob discard to the players when alice picks assets', () => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.lowOnSupplies,
        'scenario.theForgottenAge.lowOnSupplies.asset',
      );
      const deferred = deferredCommands(table.events).map(({ type }) => type);

      expect(deferred).toEqual(['DiscardAsset', 'DiscardAsset']);
    });
  });

  describe('Ancestral Fear', () => {
    const ancestralFear = instanceId('ancestral_fear');
    const surgeCard = instanceId('surge_card');
    /**
     * Alice drew Ancestral Fear and resolved it: she must choose. Two Pit Vipers lie below it, one
     * for its surge and one so the deck isn't empty, which would shuffle the discard pile back in.
     */
    const drawn = () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(ancestralFear, cardOf(FORGOTTEN_AGE_CODES.ancestralFear), encounterDeck)
          .withCard(surgeCard, cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck)
          .withCard(instanceId('deck_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Ancestral Fear'));
      return table;
    };

    it('places 1 doom on the camp and discards itself, then surges, when alice picks doom', () => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.ancestralFear,
        'scenario.theForgottenAge.ancestralFear.doom',
      );

      expect(table.state.cards[camp]?.tokens.doom).toBe(1);
      expect(table.state.cards[ancestralFear]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(table.state.cards[surgeCard]?.zone).not.toEqual(encounterDeck);
    });

    it('goes to the victory display without doom when alice picks the victory display', () => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.ancestralFear,
        'scenario.theForgottenAge.ancestralFear.victory',
      );

      expect(table.state.cards[camp]?.tokens.doom ?? 0).toBe(0);
      expect(table.state.cards[ancestralFear]?.zone).toEqual(victoryDisplay);
    });
  });

  describe("Serpent's Call", () => {
    const poisoned = instanceId('poisoned');
    const secondCard = instanceId('second_card');
    const thirdCard = instanceId('third_card');
    /** Alice and bob at camp with Serpent's Call on top of the encounter deck and two cards below. */
    const serpentsCallOnTop = () =>
      aliceAndBobAtCamp()
        .withCard(
          instanceId('serpents_call'),
          cardOf(FORGOTTEN_AGE_CODES.serpentsCall),
          encounterDeck,
        )
        .withCard(secondCard, cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck)
        .withCard(thirdCard, cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck);
    /** Alice drew Serpent's Call with a Poisoned set aside and resolved it. */
    const drawn = () => {
      const table = PlayTable.start(
        serpentsCallOnTop().withCard(poisoned, cardOf(FORGOTTEN_AGE_CODES.poisoned), {
          kind: 'setAside',
        }),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName("Serpent's Call"));
      return table;
    };

    it('draws the top 2 cards without asking when no Poisoned is left set aside', () => {
      const table = PlayTable.start(serpentsCallOnTop());

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName("Serpent's Call"));

      expect(pendingIds(table.state)).not.toContain(FORGOTTEN_AGE_DECISIONS.serpentsCall);
      expect(table.state.cards[secondCard]?.zone).not.toEqual(encounterDeck);
    });

    it('offers alice only drawing when she is already Poisoned', () => {
      const table = PlayTable.start(
        serpentsCallOnTop()
          .withCard(
            instanceId('alices_poisoned'),
            cardOf(FORGOTTEN_AGE_CODES.poisoned),
            threatAreaOf(alice),
          )
          .withCard(poisoned, cardOf(FORGOTTEN_AGE_CODES.poisoned), { kind: 'setAside' }),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName("Serpent's Call"));
      const asked = table.state.pending.find(
        ({ id }) => id === FORGOTTEN_AGE_DECISIONS.serpentsCall,
      );

      expect(asked?.options.map(({ id }) => id)).toEqual(['draw']);
    });

    it("puts the set-aside Poisoned into alice's threat area when she picks it", () => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.serpentsCall,
        'scenario.theForgottenAge.serpentsCall.poisoned',
      );

      expect(table.state.cards[poisoned]?.zone).toEqual(threatAreaOf(alice));
    });

    it('draws the top 2 cards of the encounter deck when alice picks drawing', () => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.serpentsCall,
        'scenario.theForgottenAge.serpentsCall.draw',
      );

      expect(table.state.cards[poisoned]?.zone).toEqual({ kind: 'setAside' });
      expect([
        table.state.cards[secondCard]?.zone,
        table.state.cards[thirdCard]?.zone,
      ]).not.toContainEqual(encounterDeck);
    });
  });

  describe('Creeping Poison', () => {
    it.each([
      { poisoned: bob, expected: { alice: 0, bob: 1 } },
      { poisoned: alice, expected: { alice: 1, bob: 0 } },
    ])('damages only $poisoned, who is Poisoned, when alice draws it', ({ poisoned, expected }) => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(
            instanceId('creeping_poison'),
            cardOf(FORGOTTEN_AGE_CODES.creepingPoison),
            encounterDeck,
          )
          .withCard(
            instanceId('poisoned_weakness'),
            cardOf(FORGOTTEN_AGE_CODES.poisoned),
            threatAreaOf(poisoned),
          ),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Creeping Poison'));
      table.takeWounds(poisoned);

      expect(table.board.perInvestigator('damage')).toEqual(expected);
    });
  });

  describe('Pit Viper, engaged with alice', () => {
    const viper = instanceId('viper');
    const setAsidePoisoned = instanceId('set_aside_poisoned');
    const viperOnAlice = () =>
      aliceAndBobAtCamp()
        .withCard(viper, cardOf(FORGOTTEN_AGE_CODES.pitViper), engagedWith(alice))
        .withCard(setAsidePoisoned, cardOf(FORGOTTEN_AGE_CODES.poisoned), { kind: 'setAside' });
    const attackOnAlice = { type: 'EnemyAttacks', enemyId: viper, investigatorId: alice } as const;

    it('poisons alice with a set-aside Poisoned after its attack deals her its 1 damage', () => {
      const table = PlayTable.start(viperOnAlice());

      table.play(attackOnAlice);
      table.answerOnly('attack');

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 1, bob: 0 });
      expect(table.state.cards[setAsidePoisoned]?.zone).toEqual(threatAreaOf(alice));
    });

    it('leaves the set-aside Poisoned where it is when alice is already Poisoned', () => {
      const table = PlayTable.start(
        viperOnAlice().withCard(
          instanceId('alices_poisoned'),
          cardOf(FORGOTTEN_AGE_CODES.poisoned),
          threatAreaOf(alice),
        ),
      );

      table.play(attackOnAlice);
      table.answerOnly('attack');

      expect(table.state.cards[setAsidePoisoned]?.zone).toEqual({ kind: 'setAside' });
    });

    it('poisons alice though her Guard Dog, which took the damage, defeats the viper: the players move the Poisoned back by hand', () => {
      const guardDog = instanceId('guard_dog');
      const table = PlayTable.start(
        viperOnAlice().withCard(
          guardDog,
          blankPlayerAsset('guard_dog', { health: fixed(3) }),
          playAreaOf(alice),
        ),
      );
      table.play(attackOnAlice);
      table.play({
        ...answer(`cardAttack:${viper}:${alice}`, 'attack'),
        amounts: { damage: 0, horror: 0 },
        assets: [{ cardId: guardDog, damage: 1, horror: 0 }],
      });
      table.play(dealDamageTo(viper, 1));
      expect(table.state.cards[viper]?.zone).toEqual(victoryDisplay);
      expect(table.state.cards[setAsidePoisoned]?.zone).toEqual(threatAreaOf(alice));

      table.play({ type: 'MoveCard', cardId: setAsidePoisoned, to: { kind: 'setAside' } });

      expect(table.state.cards[setAsidePoisoned]?.zone).toEqual({ kind: 'setAside' });
    });
  });

  describe('Snake Bite', () => {
    const snakeBite = instanceId('snake_bite');
    const poisoned = instanceId('set_aside_poisoned');
    /** Alice drew Snake Bite, a Poisoned weakness set aside, and she starts its agility test. */
    const tested = () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(snakeBite, cardOf(FORGOTTEN_AGE_CODES.snakeBite), encounterDeck)
          .withCard(poisoned, cardOf(FORGOTTEN_AGE_CODES.poisoned), { kind: 'setAside' }),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Snake Bite'));
      return table;
    };

    it('leaves alice unhurt and unpoisoned when she passes', () => {
      const table = tested();

      table.resolveTest('pass');

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 0, bob: 0 });
      expect(table.state.cards[poisoned]?.zone).toEqual({ kind: 'setAside' });
    });

    it('deals alice 1 direct damage and poisons her when she fails and picks direct damage', () => {
      const table = tested();

      table.resolveTest({ failedBy: 1 });
      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.snakeBite,
        'scenario.theForgottenAge.snakeBite.direct',
      );

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 1, bob: 0 });
      expect(table.state.cards[poisoned]?.zone).toEqual(threatAreaOf(alice));
    });

    it('hands the 5 damage to her ally to the players and leaves alice unpoisoned when she picks her ally', () => {
      const table = tested();

      table.resolveTest({ failedBy: 1 });
      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.snakeBite,
        'scenario.theForgottenAge.snakeBite.ally',
      );
      const deferred = deferredCommands(table.events).map(({ type }) => type);

      expect(deferred).toEqual(['DamageAsset']);
      expect(table.board.perInvestigator('damage')).toEqual({ alice: 0, bob: 0 });
      expect(table.state.cards[poisoned]?.zone).toEqual({ kind: 'setAside' });
    });

    it('leaves the set-aside Poisoned where it is when alice is already Poisoned', () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(snakeBite, cardOf(FORGOTTEN_AGE_CODES.snakeBite), encounterDeck)
          .withCard(poisoned, cardOf(FORGOTTEN_AGE_CODES.poisoned), { kind: 'setAside' })
          .withCard(
            instanceId('alices_poisoned'),
            cardOf(FORGOTTEN_AGE_CODES.poisoned),
            threatAreaOf(alice),
          ),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Snake Bite'));

      table.resolveTest({ failedBy: 1 });
      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.snakeBite,
        'scenario.theForgottenAge.snakeBite.direct',
      );

      expect(table.state.cards[poisoned]?.zone).toEqual({ kind: 'setAside' });
    });
  });

  describe('Lost in Time', () => {
    /** Alice drew Lost in Time and resolves it, so she says whether she controls an asset. */
    const drawn = () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp().withCard(
          instanceId('lost_in_time'),
          cardOf(FORGOTTEN_AGE_CODES.lostInTime),
          encounterDeck,
        ),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Lost in Time'));
      return table;
    };

    it.each([
      {
        pick: 'asset',
        handedOver: [{ type: 'ShuffleAssetIntoDeck', investigatorId: alice, movingTokens: true }],
      },
      { pick: 'hand', handedOver: [{ type: 'DiscardFromHand', investigatorId: alice, amount: 3 }] },
    ])('hands $handedOver.0.type to the players when alice picks $pick', ({ pick, handedOver }) => {
      const table = drawn();

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.lostInTime,
        `scenario.theForgottenAge.lostInTime.${pick}`,
      );
      const deferred = deferredCommands(table.events);

      expect(deferred).toMatchObject(handedOver);
    });
  });

  describe('Shadowed', () => {
    const shadowed = instanceId('shadowed');
    const nearCultist = instanceId('near_cultist');
    const farCultist = instanceId('far_cultist');
    const surgeCard = instanceId('surge_card');
    const ridge = instanceId('ridge');
    /** A Cultist enemy with fight 3. */
    const cultistCard = blankEnemy('cultist', { traits: [trait('Cultist')], fight: 3 });
    /**
     * Alice at the camp, next to the ridge, draws Shadowed; `cultists` are where the Cultist
     * enemies stand. A Pit Viper for a surge and another card lie below it.
     */
    const aliceDraws = (cultists: { near?: true; far?: true }) => {
      let game = newGame()
        .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
        .withLocation(ridge, blankLocation('ridge'), { revealed: true })
        .withConnection(camp, ridge)
        .withInvestigator(alice, { locationId: camp })
        .withCard(shadowed, cardOf(FORGOTTEN_AGE_CODES.shadowed), encounterDeck)
        .withCard(surgeCard, cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck)
        .withCard(instanceId('deck_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck);
      if (cultists.near) game = game.withCard(nearCultist, cultistCard, atLocation(camp));
      if (cultists.far) game = game.withCard(farCultist, cultistCard, atLocation(ridge));
      const table = PlayTable.start(game);
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Shadowed'));
      return table;
    };

    it('gives alice 1 horror and surges when no Cultist enemy is in play', () => {
      const table = aliceDraws({});
      table.takeWounds(alice);

      expect(table.board.investigator(alice).horror).toBe(1);
      expect(table.state.cards[surgeCard]?.zone).not.toEqual(encounterDeck);
    });

    it('places 1 doom on the nearer Cultist and tests alice’s willpower against its fight', () => {
      const table = aliceDraws({ near: true, far: true });

      expect([
        table.state.cards[nearCultist]?.tokens.doom,
        table.state.cards[farCultist]?.tokens.doom,
      ]).toEqual([1, undefined]);
      expect(table.state.pending).toMatchObject([
        { skillTest: { skill: 'willpower', difficulty: 3 } },
      ]);
    });

    it('gives alice 2 horror when she fails the test', () => {
      const table = aliceDraws({ far: true });

      table.resolveTest({ failedBy: 1 });
      table.takeWounds(alice);

      expect(table.board.investigator(alice).horror).toBe(2);
    });

    it('tests alice against a Brotherhood Cultist’s fight 2 plus the doom it just gained, 3', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withInvestigator(alice, { locationId: camp })
          .withCard(shadowed, cardOf(FORGOTTEN_AGE_CODES.shadowed), encounterDeck)
          .withCard(
            instanceId('brotherhood_cultist'),
            cardOf(FORGOTTEN_AGE_CODES.brotherhoodCultist),
            atLocation(camp),
          ),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Shadowed'));

      expect(table.state.pending).toMatchObject([
        { skillTest: { skill: 'willpower', difficulty: 3 } },
      ]);
    });
  });

  describe('Brotherhood Cultist', () => {
    it('has fight and evade 4 with 2 doom on it, 1 more each per doom', () => {
      const brotherhoodCultist = instanceId('brotherhood_cultist');
      const { context, state } = newGame()
        .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
        .withInvestigator(alice, { locationId: camp })
        .withCard(
          brotherhoodCultist,
          cardOf(FORGOTTEN_AGE_CODES.brotherhoodCultist),
          atLocation(camp),
          { tokens: { doom: 2 } },
        )
        .start();
      const cultist = state.cards[brotherhoodCultist]!;

      expect([
        effectiveValue(context, state, cultist, 'fight'),
        effectiveValue(context, state, cultist, 'evade'),
      ]).toEqual([4, 4]);
    });
  });

  describe('Words of Power', () => {
    const words = instanceId('words_of_power');
    const cultist = instanceId('brotherhood_cultist');

    it('goes to alice’s threat area and forbids her clues and damage while a Brotherhood Cultist with doom is engaged with her', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withInvestigator(alice, { locationId: camp })
          .withCard(words, cardOf(FORGOTTEN_AGE_CODES.wordsOfPower), encounterDeck)
          .withCard(cultist, cardOf(FORGOTTEN_AGE_CODES.brotherhoodCultist), engagedWith(alice), {
            tokens: { doom: 1 },
          }),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Words of Power'));

      expect(table.state.cards[words]?.zone).toEqual(threatAreaOf(alice));
      expect(table.board.investigator(alice).forbidden).toEqual({
        clues: ['discover'],
        enemies: ['damage'],
      });
    });

    it('is discarded for 2 of alice’s actions', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withInvestigator(alice, { locationId: camp })
          .withCard(words, cardOf(FORGOTTEN_AGE_CODES.wordsOfPower), threatAreaOf(alice))
          .withTurnOf(alice),
      );

      table.useCardAction(alice, byName('Words of Power'));

      expect(table.state.cards[words]?.zone).toEqual(encounterDiscard);
      expect(table.board.investigator(alice).actions).toBe(1);
    });
  });

  describe('Final Mistake', () => {
    it.each([
      { doomOnCamp: 0, difficulty: 2 },
      { doomOnCamp: 2, difficulty: 4 },
    ])(
      'tests alice’s agility against $difficulty with $doomOnCamp doom on the camp',
      ({ doomOnCamp, difficulty }) => {
        const table = PlayTable.start(
          newGame()
            .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), {
              revealed: true,
              doom: doomOnCamp,
            })
            .withInvestigator(alice, { locationId: camp })
            .withCard(
              instanceId('final_mistake'),
              cardOf(FORGOTTEN_AGE_CODES.finalMistake),
              encounterDeck,
            ),
        );

        table.drawEncounterCard(alice);
        table.resolveRevelation(byName('Final Mistake'));

        expect(table.state.pending).toMatchObject([
          { skillTest: { skill: 'agility', difficulty } },
        ]);
      },
    );

    it('deals alice 2 damage when she fails', () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp().withCard(
          instanceId('final_mistake'),
          cardOf(FORGOTTEN_AGE_CODES.finalMistake),
          encounterDeck,
        ),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Final Mistake'));

      table.resolveTest('fail');
      table.takeWounds(alice);

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 2, bob: 0 });
    });
  });

  describe('Lost in the Wilds', () => {
    const lostInTheWilds = instanceId('lost_in_the_wilds');
    const clearing = instanceId('clearing');

    /**
     * Alice, on her turn at the camp with bob, drew Lost in the Wilds and failed its willpower
     * test by 2. A clearing (circle) connects to the camp.
     */
    const failedByTwo = () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withLocation(clearing, blankLocation('clearing', { symbol: 'circle' }), {
            revealed: true,
          })
          .withScenarioDecks([explorationDeck])
          .withCard(lostInTheWilds, cardOf(FORGOTTEN_AGE_CODES.lostInTheWilds), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Lost in the Wilds'));
      table.resolveTest({ failedBy: 2 });
      table.takeWounds(alice);
      return table;
    };

    it('gives alice 1 horror for each of her 2 points and stays in her threat area', () => {
      const table = failedByTwo();

      expect(table.board.perInvestigator('horror')).toEqual({ alice: 2, bob: 0 });
      expect(table.state.cards[lostInTheWilds]?.zone).toEqual(threatAreaOf(alice));
    });

    it.each([
      { verb: 'move', act: (table: PlayTable) => table.moveTo(alice, clearing) },
      { verb: 'explore', act: (table: PlayTable) => table.play(explore(alice, explorationDeck)) },
    ])('keeps alice from trying to $verb', ({ verb, act }) => {
      const table = failedByTwo();

      expect(() => act(table)).toThrow(
        expect.objectContaining({
          rejection: expect.objectContaining({ code: 'restrictedFor', cannot: verb, what: 'self' }),
        }),
      );
    });

    it('is discarded as alice ends her turn', () => {
      const table = failedByTwo();

      table.endTurn(alice);

      expect(table.state.cards[lostInTheWilds]?.zone).toEqual(encounterDiscard);
    });

    it('is discarded without horror when alice passes', () => {
      // A second card keeps the encounter deck from running out, which would shuffle the discard back.
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(lostInTheWilds, cardOf(FORGOTTEN_AGE_CODES.lostInTheWilds), encounterDeck)
          .withCard(instanceId('deck_card'), blankTreachery('deck_card'), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Lost in the Wilds'));
      table.resolveTest('pass');

      expect(table.state.cards[lostInTheWilds]?.zone).toEqual(encounterDiscard);
      expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 0 });
    });
  });

  describe('A Tear in Time', () => {
    /**
     * Alice, on her turn with `actionsLeft` of her 3 actions left, drew A Tear in Time and failed
     * its willpower test by 2.
     */
    const failedByTwo = ({ actionsLeft }: { actionsLeft: number }) => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(
            instanceId('a_tear_in_time'),
            cardOf(FORGOTTEN_AGE_CODES.aTearInTime),
            encounterDeck,
          )
          .withTurnOf(alice),
      );
      if (actionsLeft < 3) table.spendAction(alice, 3 - actionsLeft);
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('A Tear in Time'));
      table.resolveTest({ failedBy: 2 });
      return table;
    };

    it('costs alice 1 action and 1 horror when she picks one of each for her 2 points', () => {
      const table = failedByTwo({ actionsLeft: 3 });

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.aTearInTime,
        'scenario.theForgottenAge.aTearInTime.action',
      );
      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.aTearInTime,
        'scenario.theForgottenAge.aTearInTime.horror',
      );
      table.takeWounds(alice);

      expect(table.board.investigator(alice).actions).toBe(2);
      expect(table.board.perInvestigator('horror')).toEqual({ alice: 1, bob: 0 });
    });

    it('offers alice only horror for her second point after she lost her last action on the first', () => {
      const table = failedByTwo({ actionsLeft: 1 });

      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.aTearInTime,
        'scenario.theForgottenAge.aTearInTime.action',
      );

      expect(table.board.investigator(alice).actions).toBe(0);
      expect(table.state.pending).toMatchObject([
        { id: FORGOTTEN_AGE_DECISIONS.aTearInTime, options: [{ id: 'horror' }] },
      ]);
    });
  });

  describe('Entombed', () => {
    const entombed = instanceId('entombed');
    /** Alice, on her turn at the camp, drew Entombed and resolved it. */
    const drawn = () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(entombed, cardOf(FORGOTTEN_AGE_CODES.entombed), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Entombed'));
      return table;
    };
    /** Alice uses Entombed's action, testing `skill`. */
    const tryToEscape = (table: PlayTable, skill: 'agility' | 'combat') => {
      table.useCardAction(alice, byName('Entombed'));
      table.answerDecision(FORGOTTEN_AGE_DECISIONS.entombed, `skill.${skill}`);
    };

    it('goes to alice’s threat area and forbids her to disengage or move', () => {
      const table = drawn();

      expect(table.state.cards[entombed]?.zone).toEqual(threatAreaOf(alice));
      expect(table.board.perInvestigator('forbidden')).toEqual({
        alice: { self: ['move', 'disengage'] },
        bob: undefined,
      });
    });

    it('tests alice against 2 after she failed twice this round, once with each skill', () => {
      const table = drawn();
      tryToEscape(table, 'agility');
      table.resolveTest('fail');
      tryToEscape(table, 'combat');
      table.resolveTest('fail');

      tryToEscape(table, 'agility');

      expect(table.state.pending).toMatchObject([
        { skillTest: { skill: 'agility', difficulty: 2 } },
      ]);
    });

    it('is discarded when alice escapes', () => {
      const table = drawn();

      tryToEscape(table, 'agility');
      table.resolveTest('pass');

      expect(table.state.cards[entombed]?.zone).toEqual(encounterDiscard);
    });

    it('drops the resource of alice’s failed try when the round ends', () => {
      const table = drawn();
      tryToEscape(table, 'agility');
      table.resolveTest('fail');

      table.endTurn(alice);
      table.startTurn(bob);
      table.endTurn(bob);
      table.nextPhase();
      table.nextPhase();

      expect(table.events).toContainEqual(expect.objectContaining({ type: 'RoundEnded' }));
      expect(table.state.cards[entombed]?.zone).toEqual(threatAreaOf(alice));
      expect(table.state.cards[entombed]?.tokens).toEqual({});
    });
  });

  describe('Ill Omen', () => {
    const canyon = instanceId('canyon');

    it('places 1 doom on the canyon and 1 horror on bob alone when alice, its drawer, chooses the canyon', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withLocation(canyon, cardOf(FORGOTTEN_AGE_CODES.riverCanyon), { revealed: true })
          .withInvestigator(alice, { locationId: camp })
          .withInvestigator(bob, { locationId: canyon })
          .withCard(instanceId('ill_omen'), cardOf(FORGOTTEN_AGE_CODES.illOmen), encounterDeck),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Ill Omen'));
      table.answer(byName('Ill Omen'), 'River Canyon', { for: alice });
      table.takeWounds(bob);

      expect(table.state.cards[canyon]?.tokens.doom).toBe(1);
      expect([tokensOf(table.state, alice).horror, tokensOf(table.state, bob).horror]).toEqual([
        0, 1,
      ]);
    });
  });

  describe('Curse of Yig', () => {
    const curse = instanceId('curse_of_yig');

    it('goes to alice’s threat area and gives her -1 combat and -1 health', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withInvestigator(alice, {
            locationId: camp,
            skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
            health: 8,
          })
          .withCard(curse, cardOf(FORGOTTEN_AGE_CODES.curseOfYig), encounterDeck),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Curse of Yig'));

      expect(table.state.cards[curse]?.zone).toEqual(threatAreaOf(alice));
      expect(table.board.investigator(alice)).toMatchObject({
        skillValues: { combat: 2 },
        health: 7,
      });
    });

    it('tests alice’s willpower against 3 with a Pit Viper’s 1 vengeance point in the victory display', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withInvestigator(alice, { locationId: camp })
          .withCard(curse, cardOf(FORGOTTEN_AGE_CODES.curseOfYig), threatAreaOf(alice))
          .withCard(instanceId('pit_viper'), cardOf(FORGOTTEN_AGE_CODES.pitViper), victoryDisplay)
          .withTurnOf(alice),
      );

      table.useCardAction(alice, byName('Curse of Yig'));

      expect(table.state.pending).toMatchObject([
        { skillTest: { skill: 'willpower', difficulty: 3 } },
      ]);
    });

    it('is discarded when alice passes its test', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withInvestigator(alice, { locationId: camp })
          .withCard(curse, cardOf(FORGOTTEN_AGE_CODES.curseOfYig), threatAreaOf(alice))
          .withTurnOf(alice),
      );

      table.useCardAction(alice, byName('Curse of Yig'));
      table.resolveTest('pass');

      expect(table.state.cards[curse]?.zone).toEqual(encounterDiscard);
    });
  });

  describe('Arrows from the Trees', () => {
    const arrows = instanceId('arrows_from_the_trees');
    const ruins = instanceId('ruins');
    const prefix = 'scenario.theForgottenAge.arrowsFromTheTrees';
    /** Alice at the camp draws Arrows from the Trees; bob stands in the Ancient ruins or at the camp. */
    const aliceDrawsWithBobIn = (bobAt: 'ruins' | 'camp') => {
      const table = PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withLocation(ruins, blankLocation('ruins', { traits: [trait('Ancient')] }), {
            revealed: true,
          })
          .withInvestigator(alice, { locationId: camp })
          .withInvestigator(bob, { locationId: bobAt === 'ruins' ? ruins : camp })
          .withCard(arrows, cardOf(FORGOTTEN_AGE_CODES.arrowsFromTheTrees), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Arrows from the Trees'));
      return table;
    };

    it('deals alice 3 damage for her 2 allies and bob in the Ancient ruins 1 for none', () => {
      const table = aliceDrawsWithBobIn('ruins');

      table.answerDecision(FORGOTTEN_AGE_DECISIONS.arrowsFromTheTrees, `${prefix}.allies2`);
      table.takeWounds(alice);
      table.answerDecision(FORGOTTEN_AGE_DECISIONS.arrowsFromTheTrees, `${prefix}.allies0`);
      table.takeWounds(bob);

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 3, bob: 1 });
    });

    it('spares bob at the camp, not an Ancient location', () => {
      const table = aliceDrawsWithBobIn('camp');

      table.answerDecision(FORGOTTEN_AGE_DECISIONS.arrowsFromTheTrees, `${prefix}.allies0`);
      table.takeWounds(alice);

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 1, bob: 0 });
      expect(pendingIds(table.state)).toEqual([]);
    });
  });

  describe('Eztli Guardian', () => {
    const guardian = instanceId('eztli_guardian');
    const ruins = instanceId('ruins');
    const river = instanceId('river');
    const guardianCard = cardOf(FORGOTTEN_AGE_CODES.eztliGuardian);
    /** The camp, the ruins and the river in a line; alice stands at the camp. */
    const campToRuinsToRiver = () =>
      newGame()
        .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
        .withLocation(ruins, blankLocation('ruins'), { revealed: true })
        .withLocation(river, blankLocation('river'), { revealed: true })
        .withConnection(camp, ruins)
        .withConnection(ruins, river)
        .withInvestigator(alice, { locationId: camp });

    it('attacks alice at the camp and bob at the river, both connecting to its ruins, and stays ready', () => {
      const table = PlayTable.start(
        campToRuinsToRiver()
          .withInvestigator(bob, { locationId: river })
          .withCard(guardian, guardianCard, atLocation(ruins))
          .withTurnOf(alice),
      );
      table.endTurn(alice);
      table.startTurn(bob);
      table.endTurn(bob);
      table.nextPhase();
      table.nextPhase();

      table.answer(guardian, 'attack');
      table.answer(guardian, 'attack');

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 1, bob: 1 });
      expect(table.state.cards[guardian]?.exhausted).toBe(false);
    });

    it('attacks nobody once exhausted after the hunters moved', () => {
      const table = PlayTable.start(
        campToRuinsToRiver().withCard(guardian, guardianCard, atLocation(ruins)).withTurnOf(alice),
      );

      table.endTurn(alice);
      table.nextPhase();
      table.play({ type: 'ExhaustCard', cardId: guardian });
      table.nextPhase();

      expect(pendingIds(table.state)).toEqual([]);
    });

    it('makes only its engaged attack on bob while engaged with him, none on alice', () => {
      const table = PlayTable.start(
        campToRuinsToRiver()
          .withInvestigator(bob, { locationId: ruins })
          .withCard(guardian, guardianCard, engagedWith(bob))
          .withTurnOf(alice),
      );

      table.endTurn(alice);
      table.startTurn(bob);
      table.endTurn(bob);
      table.nextPhase();

      expect(pendingIds(table.state)).toEqual([`enemyAttack:${guardian}:bob`]);
    });
  });

  describe('Snakescourge', () => {
    const snakescourge = instanceId('snakescourge');
    const nextCard = instanceId('next_card');
    /**
     * Alice, poisoned or not, draws Snakescourge; below it lie a Pit Viper for a surge and another
     * card so the deck isn't empty.
     */
    const aliceDraws = (poisoned: boolean) => {
      let game = aliceAndBobAtCamp()
        .withCard(snakescourge, cardOf(FORGOTTEN_AGE_CODES.snakescourge), encounterDeck)
        .withCard(nextCard, cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck)
        .withCard(instanceId('deck_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), encounterDeck)
        .withTurnOf(alice);
      if (poisoned)
        game = game.withCard(
          instanceId('alices_poison'),
          cardOf(FORGOTTEN_AGE_CODES.poisoned),
          threatAreaOf(alice),
        );
      const table = PlayTable.start(game);
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Snakescourge'));
      return table;
    };

    it.each([
      { who: 'a poisoned alice', poisoned: true, surges: true },
      { who: 'alice, not poisoned', poisoned: false, surges: false },
    ])('goes to the threat area of $who, surging: $surges', ({ poisoned, surges }) => {
      const table = aliceDraws(poisoned);

      expect(table.state.cards[snakescourge]?.zone).toEqual(threatAreaOf(alice));
      expect(table.state.cards[nextCard]?.zone.kind !== 'encounterDeck').toBe(surges);
    });

    it('is discarded as the round ends', () => {
      const table = aliceDraws(false);
      table.endTurn(alice);
      table.startTurn(bob);
      table.endTurn(bob);

      table.nextPhase();
      table.nextPhase();

      expect(table.state.cards[snakescourge]?.zone).toEqual(encounterDiscard);
    });
  });

  describe('Deep Dark', () => {
    const ruins = instanceId('ruins');
    const firstDark = instanceId('first_deep_dark');
    const secondDark = instanceId('second_deep_dark');
    /** Alice and bob in the ruins (3 clues), `copies` of Deep Dark next to the agenda deck; alice's turn. */
    const aliceInTheDark = (copies: readonly InstanceId[]) => {
      let game = newGame()
        .withLocation(ruins, blankLocation('ruins'), { revealed: true, clues: 3 })
        .withInvestigator(alice, { locationId: ruins })
        .withInvestigator(bob, { locationId: ruins })
        .withTurnOf(alice);
      for (const copy of copies)
        game = game.withCard(copy, cardOf(FORGOTTEN_AGE_CODES.deepDark), nextToDeck('agenda'));
      return game;
    };

    it('goes next to the agenda deck when alice draws it', () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp().withCard(
          firstDark,
          cardOf(FORGOTTEN_AGE_CODES.deepDark),
          encounterDeck,
        ),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Deep Dark'));

      expect(table.state.cards[firstDark]?.zone).toEqual(nextToDeck('agenda'));
    });

    it('lets alice discover only 1 clue in the ruins this round', () => {
      const table = PlayTable.start(aliceInTheDark([firstDark]));
      table.play(takeOneClue(ruins, alice));

      expect(rejectionOf(() => table.play(takeOneClue(ruins, alice)))).toEqual({
        code: 'restricted',
        cannot: 'discoverClues',
        locationId: ruins,
      });
    });

    it('counts the clue alice took in the ruins before she drew it that round', () => {
      const table = PlayTable.start(
        aliceInTheDark([]).withCard(firstDark, cardOf(FORGOTTEN_AGE_CODES.deepDark), encounterDeck),
      );
      table.play(takeOneClue(ruins, alice));
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Deep Dark'));

      expect(rejectionOf(() => table.play(takeOneClue(ruins, alice)))).toEqual({
        code: 'restricted',
        cannot: 'discoverClues',
        locationId: ruins,
      });
    });

    it('discards only one of its two copies as the round ends', () => {
      const table = PlayTable.start(aliceInTheDark([firstDark, secondDark]));
      table.endTurn(alice);
      table.startTurn(bob);
      table.endTurn(bob);

      table.nextPhase();
      table.nextPhase();

      expect([table.state.cards[firstDark]?.zone, table.state.cards[secondDark]?.zone]).toEqual([
        encounterDiscard,
        nextToDeck('agenda'),
      ]);
    });
  });

  describe('Voice of the Jungle', () => {
    const voice = instanceId('voice_of_the_jungle');
    /** Alice on her turn at the camp, Voice of the Jungle in her threat area with `explorationMarks` resources on it. */
    const aliceHeardVoiceWith = (explorationMarks: number) =>
      PlayTable.start(
        newGame()
          .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
          .withInvestigator(alice, { locationId: camp })
          .withCard(voice, cardOf(FORGOTTEN_AGE_CODES.voiceOfTheJungle), threatAreaOf(alice), {
            tokens: explorationMarks === 0 ? {} : { resource: explorationMarks },
          })
          .withTurnOf(alice),
      );

    it('goes to alice’s threat area when she draws it', () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp().withCard(
          voice,
          cardOf(FORGOTTEN_AGE_CODES.voiceOfTheJungle),
          encounterDeck,
        ),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Voice of the Jungle'));

      expect(table.state.cards[voice]?.zone).toEqual(threatAreaOf(alice));
    });

    it('gives alice 1 horror as she ends a turn in which she did not explore', () => {
      const table = aliceHeardVoiceWith(0);

      table.endTurn(alice);
      table.takeWounds(alice);

      expect(tokensOf(table.state, alice).horror).toBe(1);
    });

    it('spares alice the horror after a successful exploration marked it, and clears the mark', () => {
      const table = aliceHeardVoiceWith(1);

      table.endTurn(alice);

      expect(tokensOf(table.state, alice).horror).toBe(0);
      expect(table.state.cards[voice]?.tokens).toEqual({});
    });

    it('is discarded when alice passes its willpower test', () => {
      const table = aliceHeardVoiceWith(0);

      table.useCardAction(alice, byName('Voice of the Jungle'));
      table.resolveTest('pass');

      expect(table.state.cards[voice]?.zone).toEqual(encounterDiscard);
    });
  });

  describe('Overgrowth', () => {
    const overgrowth = instanceId('overgrowth');
    /** Alice, on her turn at the camp, drew Overgrowth and resolved it. */
    const drawn = () => {
      const table = PlayTable.start(
        aliceAndBobAtCamp()
          .withCard(overgrowth, cardOf(FORGOTTEN_AGE_CODES.overgrowth), encounterDeck)
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Overgrowth'));
      return table;
    };

    it('attaches to the camp and forbids exploring there', () => {
      const table = drawn();

      expect(table.state.cards[overgrowth]?.zone).toEqual({ kind: 'attachedTo', hostId: camp });
      expect(table.board.location(camp).forbidden).toEqual(['explore']);
    });

    it.each([
      { skill: 'combat', passes: true, zone: encounterDiscard },
      { skill: 'intellect', passes: true, zone: encounterDiscard },
      { skill: 'combat', passes: false, zone: { kind: 'attachedTo', hostId: camp } },
    ])(
      'ends in $zone.kind when alice tests $skill on its action, passing: $passes',
      ({ skill, passes, zone }) => {
        const table = drawn();

        table.useCardAction(alice, byName('Overgrowth'));
        table.answerDecision(FORGOTTEN_AGE_DECISIONS.overgrowth, `skill.${skill}`);
        table.resolveTest(passes ? 'pass' : 'fail');

        expect(table.state.cards[overgrowth]?.zone).toEqual(zone);
      },
    );
  });
});

describe('River Canyon', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const canyon = instanceId('canyon');
  const camp = instanceId('camp');
  const { canteen } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice (`damage.alice`) on her turn and bob (`damage.bob`) at River Canyon, carol with 4 damage at the camp. */
  const atTheCanyon = (damage: { alice: number; bob: number }) =>
    newGame()
      .withLocation(canyon, cardOf(FORGOTTEN_AGE_CODES.riverCanyon), { revealed: true })
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: canyon, tokens: { damage: damage.alice } })
      .withInvestigator(bob, { locationId: canyon, tokens: { damage: damage.bob } })
      .withInvestigator(carol, { locationId: camp, tokens: { damage: 4 } })
      .withTurnOf(alice);

  it('heals 3 damage from bob, whom alice, who has a canteen, picks over herself, for an action', () => {
    const table = PlayTable.start(
      atTheCanyon({ alice: 2, bob: 4 }).withCampaign(
        logCarrying({ alice: [canteen], bob: [], carol: [] }),
      ),
    );

    table.useCardAction(alice, canyon);
    expect(table.state.pending).toMatchObject([
      { decider: { investigatorId: alice }, options: [{ id: alice }, { id: bob }] },
    ]);
    table.answerOnly(targetOption(bob));

    expect(table.board.perInvestigator('damage')).toEqual({ alice: 2, bob: 1, carol: 4 });
    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it('heals 1 damage from bob when only he, not alice who takes the action, has a canteen', () => {
    const table = PlayTable.start(
      atTheCanyon({ alice: 0, bob: 4 }).withCampaign(
        logCarrying({ alice: [], bob: [canteen], carol: [] }),
      ),
    );

    table.useCardAction(alice, canyon);

    expect(table.board.perInvestigator('damage')).toEqual({ alice: 0, bob: 3, carol: 4 });
    expect(table.state.pending).toEqual([]);
  });

  it.each([
    { answered: 'canteen', left: 1 },
    { answered: 'none', left: 3 },
  ])(
    'asks alice about a canteen in a standalone game that doesn’t know: “$answered” leaves bob $left of 4 damage',
    ({ answered, left }) => {
      const table = PlayTable.start(atTheCanyon({ alice: 0, bob: 4 }));

      table.useCardAction(alice, canyon);
      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.riverCanyon,
        `scenario.theForgottenAge.riverCanyon.${answered}`,
      );

      expect(table.board.perInvestigator('damage')).toEqual({ alice: 0, bob: left, carol: 4 });
    },
  );

  it('refuses alice its action while nobody there has damage, only carol elsewhere', () => {
    const table = PlayTable.start(atTheCanyon({ alice: 0, bob: 0 }));

    expect(rejectionOf(() => table.useCardAction(alice, canyon))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('works once per game for alice, not again in round 2, and once for bob', () => {
    const table = PlayTable.start(
      atTheCanyon({ alice: 0, bob: 4 }).withCampaign(
        logCarrying({ alice: [], bob: [], carol: [] }),
      ),
    );
    table.useCardAction(alice, canyon);
    table.endTurn(alice);
    table.startTurn(bob);
    table.useCardAction(bob, canyon);
    expect(table.board.perInvestigator('damage')).toEqual({ alice: 0, bob: 2, carol: 4 });

    table.endTurn(bob);
    table.startTurn(carol);
    table.endTurn(carol);
    while (table.state.meta.round === 1 || table.state.meta.phase !== 'investigation')
      table.nextPhase();
    table.startTurn(alice);

    expect(rejectionOf(() => table.useCardAction(alice, canyon))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});

describe('Circuitous Trail', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const trail = instanceId('trail');
  const camp = instanceId('camp');
  const { compass } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn and bob at Circuitous Trail, carol at the camp; alice and carol have 5 resources each. */
  const atTheTrail = () =>
    newGame()
      .withLocation(trail, cardOf(FORGOTTEN_AGE_CODES.circuitousTrail), { revealed: true })
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: trail, tokens: { resource: 5 } })
      .withInvestigator(bob, { locationId: trail })
      .withInvestigator(carol, { locationId: camp, tokens: { resource: 5 } })
      .withTurnOf(alice);

  it.each([
    { carrier: 'bob beside her', supplies: { alice: [], bob: [compass], carol: [] }, left: 5 },
    {
      carrier: 'only carol, at the camp,',
      supplies: { alice: [], bob: [], carol: [compass] },
      left: 2,
    },
  ])(
    'leaves alice $left of 5 resources as she investigates when $carrier has a compass',
    ({ supplies, left }) => {
      const table = PlayTable.start(atTheTrail().withCampaign(logCarrying(supplies)));

      table.investigate(alice, { result: 'open' });

      expect(table.board.investigator(alice).resources).toBe(left);
      expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 1 } }]);
    },
  );

  it('takes nothing from carol, who has a compass herself, as she investigates it from the camp', () => {
    const table = PlayTable.start(
      atTheTrail()
        .withCampaign(logCarrying({ alice: [], bob: [], carol: [compass] }))
        .withTurnOf(carol),
    );

    table.play({ type: 'Investigate', investigatorId: carol, locationId: trail });

    expect(table.board.investigator(carol).resources).toBe(5);
    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 1 } }]);
  });

  it('asks alice about a compass in a standalone game that doesn’t know who has one', () => {
    const table = PlayTable.start(atTheTrail());

    table.investigate(alice, { result: 'open' });

    expect(table.state.pending).toMatchObject([
      {
        id: FORGOTTEN_AGE_DECISIONS.circuitousTrail,
        decider: { investigatorId: alice },
        options: [
          { label: 'scenario.theForgottenAge.circuitousTrail.compass' },
          { label: 'scenario.theForgottenAge.circuitousTrail.none' },
        ],
      },
    ]);
  });
});
