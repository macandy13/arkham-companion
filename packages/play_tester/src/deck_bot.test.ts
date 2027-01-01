import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankTreachery,
  blankLocation,
  cardName,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  skillTest,
  whenRevealed,
} from '@arkham/engine';
import { DeckBot, mulligan } from './deck_bot';
import { playerCard } from './player_cards';
import { SeededRandom } from './run';
import { playStep } from './steps';

describe('the deck bot', () => {
  const alice = investigatorId('alice');
  const study = instanceId('study');
  const ghoul = instanceId('ghoul');
  /** Alice's turn in the study, 2 clues there, with 5 resources and 3 actions. */
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true, clues: 2 })
    .withInvestigator(alice, { locationId: study, tokens: { resource: 5 } })
    .withTurnOf(alice);
  const random = new SeededRandom(1);
  /** A bot whose only deck is Alice's, its first cards her opening hand. */
  const botWithHand = (...cards: string[]) =>
    new DeckBot(new Map([[cardName('alice'), cards.map((card) => playerCard(cardName(card)))]]));

  it('plays an asset with the play action, then pays for it and takes its effect', () => {
    const table = PlayTable.start(game);
    const bot = botWithHand('Holy Rosary');

    expect([bot.step(table, random), bot.step(table, random)]).toEqual([
      { verb: 'playCard', investigator: 'alice' },
      {
        verb: 'playerCard',
        investigator: 'alice',
        card: 'Holy Rosary',
        effects: [
          { kind: 'pay', resources: 2 },
          { kind: 'skillBoost', skill: 'willpower', delta: 1 },
        ],
      },
    ]);
  });

  it('plays a fast clue event without an action while its location has clues', () => {
    const table = PlayTable.start(game);
    const bot = botWithHand('Working a Hunch');

    expect(bot.step(table, random)).toEqual({
      verb: 'playerCard',
      investigator: 'alice',
      card: 'Working a Hunch',
      effects: [
        { kind: 'pay', resources: 2 },
        { kind: 'discoverClues', amount: 1 },
      ],
    });
  });

  it('leaves a step without a card to the picker it is given, here an end of turn', () => {
    const table = PlayTable.start(game);
    const bot = botWithHand();
    const endTurn = { verb: 'endTurn', investigator: cardName('alice') } as const;

    expect(bot.step(table, random, () => endTurn)).toEqual(endTurn);
  });

  it('plays a card in a copy without taking it from its own hand', () => {
    const table = PlayTable.start(game);
    const bot = botWithHand('Working a Hunch');

    bot.clone().step(table, random);

    expect(bot.step(table, random)).toMatchObject({ verb: 'playerCard', card: 'Working a Hunch' });
  });

  it('plays 3 cards a turn at most, then leaves the turn to the goal bot', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true, clues: 5 })
        .withInvestigator(alice, { locationId: study, tokens: { resource: 10 } })
        .withTurnOf(alice),
    );
    const bot = botWithHand(
      'Working a Hunch',
      'Working a Hunch',
      'Working a Hunch',
      'Working a Hunch',
    );

    const played = Array.from({ length: 6 }, () => {
      const step = bot.step(table, random);
      playStep(table, step);
      return step.verb === 'playerCard' ? step.card : step.verb;
    });

    expect(played.filter((card) => card === 'Working a Hunch')).toHaveLength(3);
  });

  it('puts one copy of an asset into play', () => {
    const table = PlayTable.start(game);
    const bot = botWithHand('Magnifying Glass', 'Magnifying Glass');

    const played = Array.from({ length: 3 }, () => {
      const step = bot.step(table, random);
      playStep(table, step);
      return step.verb === 'playerCard' ? step.card : step.verb;
    });

    expect(played.filter((card) => card === 'Magnifying Glass')).toHaveLength(1);
  });

  it('discovers the clues of Drawn to the Flame in a step after its encounter draw', () => {
    const table = PlayTable.start(
      game.withCard(instanceId('top_card'), blankTreachery('top_card'), { kind: 'encounterDeck' }),
    );
    const bot = botWithHand('Drawn to the Flame');

    const steps = [bot.step(table, random), bot.step(table, random), bot.step(table, random)];

    expect(steps).toEqual([
      { verb: 'playCard', investigator: 'alice' },
      {
        verb: 'playerCard',
        investigator: 'alice',
        card: 'Drawn to the Flame',
        effects: [{ kind: 'drawEncounterCard' }],
      },
      {
        verb: 'playerCard',
        investigator: 'alice',
        card: 'Drawn to the Flame',
        effects: [{ kind: 'discoverClues', amount: 2 }],
      },
    ]);
  });

  /** A fight against a ghoul of fight 4 that alice, with combat 3 and Lucky! in hand, has opened. */
  const fightWithLucky = (token: '0' | 'autoFail') => {
    const table = PlayTable.start(
      game
        .withChaosBag([token])
        .withCard(ghoul, blankEnemy('ghoul', { fight: 4, health: fixed(3) }), engagedWith(alice)),
    );
    table.fight(alice, ghoul, { result: 'open' });
    return { table, bot: botWithHand('Lucky!') };
  };

  it('pays for Lucky! to pass a fight it fails by 1, then passes the test', () => {
    const { table, bot } = fightWithLucky('0');

    const paid = bot.step(table, random);
    playStep(table, paid);

    expect([paid, bot.step(table, random)]).toMatchObject([
      { verb: 'playerCard', card: 'Lucky!', effects: [{ kind: 'pay', resources: 1 }] },
      { verb: 'resolveTest', result: 'pass' },
    ]);
  });

  it('plays no Lucky! on an auto-fail', () => {
    const { table, bot } = fightWithLucky('autoFail');

    expect(bot.step(table, random)).toMatchObject({ verb: 'resolveTest', result: { failedBy: 4 } });
  });

  it('as a superman passes a fight it would fail, without committing its cards, dealing the 3 damage that defeat the ghoul', () => {
    const table = PlayTable.start(
      game
        .withChaosBag(['autoFail'])
        .withCard(ghoul, blankEnemy('ghoul', { fight: 4, health: fixed(3) }), engagedWith(alice)),
    );
    table.fight(alice, ghoul, { result: 'open' });
    const superman = new DeckBot(
      new Map([[cardName('alice'), [playerCard(cardName('Overpower'))]]]),
      { superman: true },
    );

    expect(superman.step(table, random)).toEqual({
      verb: 'resolveTest',
      investigator: 'alice',
      tokens: ['autoFail'],
      result: 'pass',
      amount: 3,
    });
  });

  it('still pays for Stray Cat but evades nothing once the ghoul it was to evade has left play after its attack of opportunity', () => {
    const table = PlayTable.start(
      game.withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alice)),
    );
    const bot = botWithHand('Stray Cat');
    playStep(table, bot.step(table, random));
    playStep(table, { verb: 'answer', about: ghoul, option: 'attack' });
    table.play({ type: 'DefeatEnemy', enemyId: ghoul });

    expect(bot.step(table, random)).toEqual({
      verb: 'playerCard',
      investigator: 'alice',
      card: 'Stray Cat',
      effects: [{ kind: 'pay', resources: 1 }],
    });
  });

  it('plays the card that discovers clues before one that only gains resources', () => {
    const table = PlayTable.start(game);
    const bot = botWithHand('Emergency Cache', 'Working a Hunch');

    expect(bot.step(table, random)).toMatchObject({ card: 'Working a Hunch' });
  });

  it('commits a skill card with the tested icon to its own test and names it', () => {
    const table = PlayTable.start(
      game
        .withChaosBag(['0'])
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alice)),
    );
    table.fight(alice, ghoul, { result: 'open' });
    const bot = botWithHand('Overpower');

    expect(bot.step(table, random)).toMatchObject({
      verb: 'resolveTest',
      investigator: 'alice',
      cards: ['Overpower'],
    });
  });

  it.each([
    { clues: 2, amount: 2 },
    { clues: 0, amount: undefined },
  ])(
    'confirms the extra clue of a committed Deduction while the study has it ($clues clues)',
    ({ clues, amount }) => {
      const table = PlayTable.start(
        newGame()
          .withChaosBag(['0'])
          .withLocation(study, blankLocation('study'), { revealed: true, clues })
          .withInvestigator(alice, { locationId: study })
          .withTurnOf(alice),
      );
      table.investigate(alice, { result: 'open' });
      const bot = botWithHand('Deduction');

      const answer = bot.step(table, random);

      expect(answer).toMatchObject({ verb: 'resolveTest', result: 'pass', cards: ['Deduction'] });
      expect(answer.verb === 'resolveTest' && answer.amount).toBe(amount);
    },
  );

  it('pays for Dodge, then cancels the attack of opportunity with it', () => {
    const table = PlayTable.start(
      game.withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice)),
    );
    playStep(table, { verb: 'takeResource', investigator: cardName('alice') });
    const bot = botWithHand('Dodge');

    const paid = bot.step(table, random);
    playStep(table, paid);
    const cancel = bot.step(table, random);
    playStep(table, cancel);

    expect([paid, cancel]).toEqual([
      {
        verb: 'playerCard',
        investigator: 'alice',
        card: 'Dodge',
        effects: [{ kind: 'pay', resources: 1 }],
      },
      { verb: 'answer', about: ghoul, option: 'does not provoke' },
    ]);
    expect(table.board.investigator(alice).damage).toBe(0);
  });

  it('cancels only the attacks of opportunity it can pay a Dodge for', () => {
    const rat = instanceId('rat');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study, tokens: { resource: 1 } })
        .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
        .withCard(rat, blankEnemy('rat', { damage: 1 }), engagedWith(alice))
        .withTurnOf(alice),
    );
    playStep(table, { verb: 'takeResource', investigator: cardName('alice') });
    const bot = botWithHand('Dodge', 'Dodge');

    const steps = Array.from({ length: 4 }, () => {
      const step = bot.step(table, random);
      playStep(table, step);
      return step;
    });

    expect(
      steps.filter((step) => step.verb === 'playerCard' && step.card === 'Dodge'),
    ).toHaveLength(1);
  });

  describe('alice draws a treachery whose revelation tests her willpower', () => {
    const crypt_chill = instanceId('crypt_chill');
    const drawnWith = ({ resources }: { resources: number }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alice, { locationId: study, tokens: { resource: resources } })
          .withCard(
            crypt_chill,
            blankTreachery('crypt_chill', {
              abilities: [whenRevealed(skillTest('willpower', 4))],
            }),
            { kind: 'encounterDeck' },
          )
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      return table;
    };

    it('pays for Ward of Protection, cancels the revelation, then takes its 1 horror', () => {
      const table = drawnWith({ resources: 1 });
      const bot = botWithHand('Ward of Protection');

      const steps = Array.from({ length: 3 }, () => {
        const step = bot.step(table, random);
        playStep(table, step);
        return step;
      });

      expect(steps).toEqual([
        {
          verb: 'playerCard',
          investigator: 'alice',
          card: 'Ward of Protection',
          effects: [{ kind: 'pay', resources: 1 }],
        },
        { verb: 'answer', about: crypt_chill, option: 'cancel revelation' },
        {
          verb: 'playerCard',
          investigator: 'alice',
          card: 'Ward of Protection',
          effects: [{ kind: 'hurt', damage: 0, horror: 1 }],
        },
      ]);
      expect(table.board.investigator(alice)).toMatchObject({ resources: 0, horror: 1 });
      expect(table.board.decisions).toEqual([]);
    });

    it('resolves the revelation when alice cannot pay for Ward of Protection', () => {
      const table = drawnWith({ resources: 0 });
      const bot = botWithHand('Ward of Protection');

      expect(bot.step(table, random)).toEqual({
        verb: 'answer',
        about: crypt_chill,
        option: 'resolve revelation',
      });
    });
  });

  it('heals the damage armour in play soaks, until its health is used up', () => {
    const table = PlayTable.start(game);
    const bot = botWithHand('Leather Coat');
    playStep(table, bot.step(table, random));
    playStep(table, bot.step(table, random));
    table.takeDamage(alice, 3);

    expect(bot.step(table, random)).toEqual({
      verb: 'playerCard',
      investigator: 'alice',
      card: 'Leather Coat',
      effects: [{ kind: 'heal', stat: 'damage', amount: 2 }],
    });
  });
});

describe('the mulligan before the game', () => {
  const card = (name: string) => playerCard(cardName(name));
  /**
   * An opening hand of Machete and Deduction (staples), Roland's .38 Special (his signature card)
   * and Guts and Perception (neither), above Knife, Flashlight and Overpower.
   */
  const deck = [
    'Machete',
    'Guts',
    "Roland's .38 Special",
    'Deduction',
    'Perception',
    'Knife',
    'Flashlight',
    'Overpower',
  ].map(card);

  it('keeps the staples and the signature card and replaces the rest from the deck', () => {
    const mulliganed = mulligan(deck, new SeededRandom(1));

    expect(mulliganed.slice(0, 5).map(({ name }) => name)).toEqual([
      'Machete',
      "Roland's .38 Special",
      'Deduction',
      'Knife',
      'Flashlight',
    ]);
  });

  it('shuffles the replaced cards back, so the deck keeps its cards', () => {
    const mulliganed = mulligan(deck, new SeededRandom(1));

    expect(
      mulliganed
        .slice(5)
        .map(({ name }) => name)
        .sort(),
    ).toEqual(['Guts', 'Overpower', 'Perception']);
  });
});
