import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAgenda,
  fixed,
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

  it('is discarded when the agenda advances', () => {
    const table = aliceDrawsSordid();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.cards[sordid]?.zone).toEqual({ kind: 'encounterDiscard' });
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
