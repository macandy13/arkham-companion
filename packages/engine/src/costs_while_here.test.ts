import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  decisionId,
  encounterDiscard,
  engagedWith,
  explorationDeck,
  explore,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  scenarioDeck,
  tokensOn,
  self,
  takeHorror,
  afterExploringFromHere,
  type Ability,
  type AbilityCondition,
} from './index';
import { rejectionOf } from '../test/utils';

const alice = investigatorId('alice');
const trail = instanceId('trail');
const camp = instanceId('camp');
const fern = instanceId('fern');
const toll = decisionId('toll');

/** "The trail holds no doom", which stands for "nobody here has a compass": the cost is owed. */
const noDoomHere: AbilityCondition = { kind: 'valueOf', value: tokensOn(self(), 'doom'), max: 0 };
const doomHere: AbilityCondition = { kind: 'valueOf', value: tokensOn(self(), 'doom'), min: 1 };
const always: AbilityCondition = { kind: 'valueOf', value: tokensOn(self(), 'doom'), min: 0 };

/** "As an additional cost for you to investigate or explore while at the trail, … spend 3 resources." */
const trailCard = (waived: AbilityCondition, abilities: Ability[] = []) =>
  blankLocation('trail', {
    shroud: 2,
    abilities,
    costWhileHere: {
      resources: 3,
      owed: noDoomHere,
      waived,
      question: { id: toll, prompt: 'pay?', pay: 'pay 3', cannotPay: 'broke', waive: 'compass' },
    },
  });

/** Alice on her turn at `at` with `resources`; the exploration deck is the fern, a treachery that does nothing. */
const aliceAt = ({
  at = trail,
  resources = 5,
  doom = 0,
  waived = doomHere,
  abilities,
}: {
  at?: typeof trail;
  resources?: number;
  doom?: number;
  waived?: AbilityCondition;
  abilities?: Ability[];
}) =>
  newGame()
    .withLocation(trail, trailCard(waived, abilities), { revealed: true, doom })
    .withLocation(camp, blankLocation('camp', { shroud: 2 }), { revealed: true })
    .withInvestigator(alice, { locationId: at, tokens: { resource: resources } })
    .withScenarioDecks([explorationDeck])
    .withCard(fern, blankTreachery('fern'), scenarioDeck(explorationDeck))
    .withCard(instanceId('snake'), blankTreachery('snake'), { kind: 'encounterDeck' })
    .withTurnOf(alice);

describe('a location where investigating and exploring cost 3 resources more', () => {
  it('takes 3 of alice’s 5 resources as she investigates there, then tests her', () => {
    const table = PlayTable.start(aliceAt({}));

    table.investigate(alice, { result: 'open' });

    expect(table.board.investigator(alice)).toMatchObject({ resources: 2, actions: 2 });
    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 2 } }]);
  });

  it('takes 3 of alice’s 5 resources as she explores from there, then has her draw the fern', () => {
    const table = PlayTable.start(aliceAt({}));

    table.play(explore(alice, explorationDeck));

    expect(table.board.investigator(alice).resources).toBe(2);
    expect(table.state.cards[fern]?.zone).toEqual(encounterDiscard);
  });

  it('refuses alice, with 2 resources, to investigate and to explore there', () => {
    const table = PlayTable.start(aliceAt({ resources: 2 }));

    expect(rejectionOf(() => table.investigate(alice, { result: 'open' }))).toMatchObject({
      code: 'tooFewTokens',
    });
    expect(rejectionOf(() => table.play(explore(alice, explorationDeck)))).toMatchObject({
      code: 'tooFewTokens',
    });
  });

  it('takes nothing while the cost isn’t owed', () => {
    const table = PlayTable.start(aliceAt({ doom: 1 }));

    table.investigate(alice, { result: 'pass' });
    table.play(explore(alice, explorationDeck));

    expect(table.board.investigator(alice).resources).toBe(5);
  });

  it.each([
    { at: 'the camp', standing: camp, investigated: 'the trail', locationId: trail, resources: 2 },
    { at: 'the trail', standing: trail, investigated: 'the camp', locationId: camp, resources: 5 },
  ])(
    'leaves alice $resources of 5 resources as she investigates $investigated from $at, as if she were there',
    ({ standing, locationId, resources }) => {
      const table = PlayTable.start(aliceAt({ at: standing }));

      table.play({ type: 'Investigate', investigatorId: alice, locationId });

      expect(table.board.investigator(alice).resources).toBe(resources);
      expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 2 } }]);
    },
  );

  it('takes nothing while the trail’s text box is blank', () => {
    const table = PlayTable.start(aliceAt({}));
    table.play({ type: 'BlankCard', cardId: trail, until: 'turn' });

    table.investigate(alice, { result: 'open' });

    expect(table.board.investigator(alice).resources).toBe(5);
  });

  it('takes the resources after the attack of opportunity of the rat engaged with alice', () => {
    const rat = instanceId('rat');
    const table = PlayTable.start(aliceAt({}).withCard(rat, blankEnemy('rat'), engagedWith(alice)));

    table.investigate(alice, { result: 'open' });
    expect(table.board.investigator(alice).resources).toBe(5);
    table.takeAttackOfOpportunity(rat);

    expect(table.board.investigator(alice)).toMatchObject({ resources: 2, actions: 2 });
  });

  it.each([
    { answered: 'pay 3', resources: 0 },
    { answered: 'compass', resources: 3 },
  ])(
    'asks alice, with 3 resources, before she investigates when the game can’t tell: “$answered” leaves her $resources, for one action',
    ({ answered, resources }) => {
      const table = PlayTable.start(aliceAt({ waived: always, resources: 3 }));

      table.investigate(alice, { result: 'open' });
      table.answerDecision(toll, answered);

      expect(table.board.investigator(alice)).toMatchObject({ resources, actions: 2 });
      expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 2 } }]);
    },
  );

  it.each([
    { answered: 'pay 3', resources: 2 },
    { answered: 'compass', resources: 5 },
  ])(
    'asks alice before she explores when the game can’t tell: “$answered” leaves her $resources resources and draws the fern',
    ({ answered, resources }) => {
      const table = PlayTable.start(aliceAt({ waived: always }));

      table.play(explore(alice, explorationDeck));
      expect(table.state.cards[fern]?.zone).toEqual(scenarioDeck(explorationDeck));
      table.answerDecision(toll, answered);

      expect(table.board.investigator(alice).resources).toBe(resources);
      expect(table.state.cards[fern]?.zone).toEqual(encounterDiscard);
    },
  );

  it('ends the investigation of alice, who owes the 3 resources and has 2, without a test', () => {
    const table = PlayTable.start(aliceAt({ waived: always, resources: 2 }));

    table.investigate(alice, { result: 'open' });
    table.answerDecision(toll, 'broke');

    expect(table.board.investigator(alice)).toMatchObject({ resources: 2, actions: 2 });
    expect(table.state.pending).toEqual([]);
  });

  it('ends the exploration of alice, who owes the 3 resources and has 2, without a card', () => {
    const table = PlayTable.start(aliceAt({ waived: always, resources: 2 }));

    table.play(explore(alice, explorationDeck));
    table.answerDecision(toll, 'broke');

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[fern]?.zone).toEqual(scenarioDeck(explorationDeck));
  });

  it('has the “after you explore” horror wait until alice has answered and drawn the fern', () => {
    const horrorAfterExploring = afterExploringFromHere(takeHorror(1));
    const table = PlayTable.start(aliceAt({ waived: always, abilities: [horrorAfterExploring] }));

    table.play(explore(alice, explorationDeck));
    expect(table.state.pending).toMatchObject([{ id: toll }]);
    table.answerDecision(toll, 'compass');

    table.takeWounds(alice, { horror: 1 });
    expect(table.state.cards[fern]?.zone).toEqual(encounterDiscard);
    expect(table.state.pending).toEqual([]);
  });
});
