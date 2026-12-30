import { describe, expect, it } from 'vitest';
import {
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type CardCode,
  type InstanceId,
} from '@arkham/engine';
import { cardIn, rejectionOf } from '@arkham/engine/test/utils';
import {
  CHTHONIAN_DEPTHS_DECISION,
  RETURN_TO_HEART_OF_THE_ELDERS_PART_TWO_CODES as codes,
  returnToHeartOfTheEldersPartTwoCards,
  RUINS_OF_KN_YAN_DECISION,
  SWAMP_CANTEEN_DECISION,
  SWAMP_POCKETKNIFE_DECISION,
  TREACHEROUS_DESCENT_DECISION,
} from './cards';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const key = 'scenario.returnToHeartOfTheEldersPartTwo';

/** Alice's turn at the location printed as `code`, which holds `clues`, with bob there too. */
const aliceAt = (location: InstanceId, code: CardCode, { clues }: { clues: number }) =>
  PlayTable.start(
    newGame()
      .withLocation(location, cardIn(returnToHeartOfTheEldersPartTwoCards, code), {
        revealed: true,
        clues,
      })
      .withInvestigator(alice, { locationId: location })
      .withInvestigator(bob, { locationId: location })
      .withTurnOf(alice),
  );

describe('Return to Heart of the Elders, Part 2 card data', () => {
  it.each([
    {
      code: '53049',
      name: "Ruins of K'n-yan",
      symbol: 'triangle',
      connectsTo: ['double_slash', 'circle', 'square'],
    },
    {
      code: '53050',
      name: 'Subterranean Swamp',
      symbol: 'diamond',
      connectsTo: ['double_slash', 'circle', 'moon'],
    },
    {
      code: '53051',
      name: 'Chthonian Depths',
      symbol: 'square',
      connectsTo: ['heart', 'triangle', 'circle'],
    },
    {
      code: '53052',
      name: 'Treacherous Descent',
      symbol: 'moon',
      connectsTo: ['heart', 'diamond', 'circle'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToHeartOfTheEldersPartTwoCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});

describe("Ruins of K'n-yan", () => {
  const ruins = instanceId('ruins');

  it.each([
    { answered: 'compass', cluesLeft: 1 },
    { answered: 'none', cluesLeft: 3 },
  ])(
    'has $cluesLeft of its 3 clues left after alice took its action and answered $answered',
    ({ answered, cluesLeft }) => {
      const table = aliceAt(ruins, codes.ruinsOfKnYan, { clues: 3 });

      table.useCardAction(alice, ruins);
      table.answerDecision(RUINS_OF_KN_YAN_DECISION, `${key}.ruinsOfKnYan.${answered}`);

      expect(table.state.cards[ruins]?.tokens.clue).toBe(cluesLeft);
      expect(table.board.investigator(alice).actions).toBe(1);
    },
  );

  it('refuses alice its action while it holds no clue to discover', () => {
    const table = aliceAt(ruins, codes.ruinsOfKnYan, { clues: 0 });

    expect(rejectionOf(() => table.useCardAction(alice, ruins))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses bob its action once alice has taken it', () => {
    const table = aliceAt(ruins, codes.ruinsOfKnYan, { clues: 3 });
    table.useCardAction(alice, ruins);
    table.answerDecision(RUINS_OF_KN_YAN_DECISION, `${key}.ruinsOfKnYan.none`);
    table.endTurn(alice);
    table.startTurn(bob);

    expect(rejectionOf(() => table.useCardAction(bob, ruins))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});

describe('Subterranean Swamp', () => {
  const swamp = instanceId('swamp');

  it.each([
    { answered: 'canteen', doom: 1 },
    { answered: 'none', doom: 0 },
  ])(
    'has $doom doom after alice used its free action and answered $answered',
    ({ answered, doom }) => {
      const table = aliceAt(swamp, codes.subterraneanSwamp, { clues: 0 });

      table.useCardAction(alice, swamp);
      table.answerDecision(SWAMP_CANTEEN_DECISION, `${key}.swampCanteen.${answered}`);

      expect(table.state.cards[swamp]?.tokens.doom ?? 0).toBe(doom);
      expect(table.board.investigator(alice).actions).toBe(3);
    },
  );

  it('refuses its free action while it holds a clue', () => {
    const table = aliceAt(swamp, codes.subterraneanSwamp, { clues: 1 });

    expect(rejectionOf(() => table.useCardAction(alice, swamp))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses bob its free action once alice has used it', () => {
    const table = aliceAt(swamp, codes.subterraneanSwamp, { clues: 0 });
    table.useCardAction(alice, swamp);
    table.answerDecision(SWAMP_CANTEEN_DECISION, `${key}.swampCanteen.none`);

    expect(rejectionOf(() => table.useCardAction(bob, swamp))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it.each([
    { answered: 'pocketknife', actions: 2, stillHerTurn: true },
    { answered: 'none', actions: 0, stillHerTurn: false },
  ])(
    'leaves alice $actions actions after she failed to investigate it and answered $answered, still her turn: $stillHerTurn',
    ({ answered, actions, stillHerTurn }) => {
      const table = aliceAt(swamp, codes.subterraneanSwamp, { clues: 1 });

      table.investigate(alice, { result: 'fail' });
      table.answerDecision(SWAMP_POCKETKNIFE_DECISION, `${key}.swampPocketknife.${answered}`);

      expect(table.board.investigator(alice).actions).toBe(actions);
      expect(table.board.turn === alice).toBe(stillHerTurn);
    },
  );
});

describe('Chthonian Depths', () => {
  const depths = instanceId('depths');

  it.each([
    { answered: 'torches', doom: 0 },
    { answered: 'none', doom: 1 },
  ])(
    'has $doom doom after alice discovered its last clue and answered $answered',
    ({ answered, doom }) => {
      const table = aliceAt(depths, codes.chthonianDepths, { clues: 1 });

      table.investigate(alice, { result: 'pass' });
      table.answerDecision(CHTHONIAN_DEPTHS_DECISION, `${key}.chthonianDepths.${answered}`);

      expect(table.state.cards[depths]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  it('asks nothing while a clue is left on it', () => {
    const table = aliceAt(depths, codes.chthonianDepths, { clues: 2 });

    table.investigate(alice, { result: 'pass' });

    expect(table.state.pending).toEqual([]);
  });
});

describe('Treacherous Descent', () => {
  const descent = instanceId('descent');

  it('has shroud 2 instead of 6 for the rest of the game after alice used it twice with a pickaxe and once without', () => {
    const table = aliceAt(descent, codes.treacherousDescent, { clues: 1 });
    for (const answered of ['pickaxe', 'none', 'pickaxe']) {
      table.useCardAction(alice, descent);
      table.answerDecision(TREACHEROUS_DESCENT_DECISION, `${key}.treacherousDescent.${answered}`);
    }
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();

    expect(table.board.location(descent)).toMatchObject({ shroud: 2, printedShroud: 6 });
  });

  it('refuses bob a fourth use after alice’s three', () => {
    const table = aliceAt(descent, codes.treacherousDescent, { clues: 1 });
    for (const use of [1, 2, 3]) {
      table.useCardAction(alice, descent);
      table.answerDecision(TREACHEROUS_DESCENT_DECISION, `${key}.treacherousDescent.none`);
      expect(table.board.investigator(alice).actions).toBe(3 - use);
    }
    table.endTurn(alice);
    table.startTurn(bob);

    expect(rejectionOf(() => table.useCardAction(bob, descent))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});
