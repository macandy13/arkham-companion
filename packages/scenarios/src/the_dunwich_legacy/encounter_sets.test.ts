import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankLocation,
  byName,
  cardDbFrom,
  encounterDeck,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type Command,
} from '@arkham/engine';
import { cardIn, deferredCommands } from '@arkham/engine/test/utils';
import { DUNWICH_CODES, dunwichEncounterCardDefs } from './encounter_sets';

const dunwichCards = cardDbFrom(dunwichEncounterCardDefs);
const cardOf = (code: string) => cardIn(dunwichCards, code);

const alice = investigatorId('alice');
const field = instanceId('field');

describe('The Dunwich Legacy shared treacheries', () => {
  const printedSkills = { willpower: 3, intellect: 3, combat: 3, agility: 3 };
  /** Alice, with printed skills 3 and `damage` damage, draws `code` at the field and resolves it. */
  const aliceDraws = (code: string, name: string, damage = 0) => {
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
    table.resolveRevelation(byName(name));
    return table;
  };

  describe('Visions of Futures Past', () => {
    const twoCards = { type: 'DiscardFromDeck', investigatorId: alice, amount: 2 } as const;

    it.each<{ result: string; answer: 'pass' | { failedBy: number }; discards: Command[] }>([
      { result: 'passes', answer: 'pass', discards: [] },
      { result: 'fails by 2', answer: { failedBy: 2 }, discards: [twoCards] },
    ])(
      'tests alice willpower (5) and hands over $discards.length discards from her deck when she $result',
      ({ answer, discards }) => {
        const table = aliceDraws(DUNWICH_CODES.visionsOfFuturesPast, 'Visions of Futures Past');
        expect(table.board.decisions).toMatchObject([
          { test: { skill: 'willpower', difficulty: 5 } },
        ]);

        table.resolveTest(answer);

        expect(deferredCommands(table.events)).toMatchObject(discards);
      },
    );
  });

  describe('Eager for Death', () => {
    it.each([
      { damage: 0, difficulty: 2 },
      { damage: 3, difficulty: 5 },
    ])(
      'tests alice willpower ($difficulty) with $damage damage on her: 2 plus 1 per damage',
      ({ damage, difficulty }) => {
        const table = aliceDraws(DUNWICH_CODES.eagerForDeath, 'Eager for Death', damage);

        expect(table.board.decisions).toMatchObject([{ test: { skill: 'willpower', difficulty } }]);
      },
    );

    it('gives alice 2 horror when she fails', () => {
      const table = aliceDraws(DUNWICH_CODES.eagerForDeath, 'Eager for Death');

      table.resolveTest('fail');
      table.takeWounds(alice);

      expect(table.board.investigator(alice).horror).toBe(2);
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
});
