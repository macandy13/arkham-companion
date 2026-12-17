import { describe, expect, it } from 'vitest';
import { range } from '@arkham/util';
import {
  blankAct,
  blankLocation,
  cardName,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  fixed,
  resignAction,
  type CardStats,
} from '@arkham/engine';
import { DeckBot } from './deck_bot';
import { playerCard } from './player_cards';
import { objectiveByHand, playerStep, randomStep } from './player';
import { playStep } from './steps';
import { PLAY_STYLE_NAMES, SeededRandom } from './run';

const alice = investigatorId('alice');
const study = instanceId('study');
const parlor = instanceId('parlor');

describe('the step the player plays', () => {
  /** Alice's turn in a study with 2 clues, with 5 resources; `noCards` holds no cards for her. */
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true, clues: 2 })
    .withInvestigator(alice, { locationId: study, tokens: { resource: 5 } })
    .withTurnOf(alice);
  const noCards = () => new DeckBot(new Map());

  it.each(PLAY_STYLE_NAMES)(
    'in a %s run answers an open test by a token drawn from the bag',
    (style) => {
      const table = PlayTable.start(game.withChaosBag(['+1']));
      table.investigate(alice, { result: 'open' });

      expect(playerStep(style, table, new SeededRandom(7), noCards())).toMatchObject({
        verb: 'resolveTest',
        investigator: 'alice',
        tokens: ['+1'],
      });
    },
  );

  it.each(PLAY_STYLE_NAMES)('in a %s run picks the same steps from the same seed', (style) => {
    const table = PlayTable.start(game);
    const fivePicks = (random: SeededRandom) => {
      const deck = noCards();
      return range(5).map(() => playerStep(style, table, random, deck));
    };

    const picked = fivePicks(new SeededRandom(7));

    expect(fivePicks(new SeededRandom(7))).toEqual(picked);
  });

  it('in a wild run takes no random step between a card played and its cost and effect', () => {
    const table = PlayTable.start(game);
    const effectAfterPlaying = (seed: number) => {
      const deck = new DeckBot(
        new Map([[cardName('alice'), [playerCard(cardName('Holy Rosary'))]]]),
      );
      deck.step(table, new SeededRandom(seed));
      return playerStep('wild', table, new SeededRandom(seed), deck);
    };

    expect(range(20).map(effectAfterPlaying)).toEqual(
      range(20).map(() => ({
        verb: 'playerCard',
        investigator: 'alice',
        card: 'Holy Rosary',
        effects: [
          { kind: 'pay', resources: 2 },
          { kind: 'skillBoost', skill: 'willpower', delta: 1 },
        ],
      })),
    );
  });
});

describe('a random step', () => {
  /** Alice's turn in a parlor with "[action] Resign." */
  const table = PlayTable.start(
    newGame()
      .withLocation(parlor, blankLocation('parlor', { actions: [resignAction()] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: parlor })
      .withTurnOf(alice),
  );
  const resignsIn200 = (rareShare: number) => {
    const random = new SeededRandom(7);
    return range(200).filter(() => randomStep(table, random, rareShare).verb === 'useCardAction')
      .length;
  };

  it("resigns more often with a wild run's rare share (1 in 4) than with a realistic run's (1 in 100)", () => {
    expect(resignsIn200(1 / 4)).toBeGreaterThan(resignsIn200(1 / 100));
  });
});

describe('the shortcut style', () => {
  /** Alice in a study, the act `act` current and Next Act after it, in round 1. */
  const tableWithAct = (act: CardStats) =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(instanceId('current_act'), act)
        .withAct(instanceId('next_act'), blankAct('next_act', { name: 'Next Act' }))
        .withInvestigator(alice, { locationId: study })
        .withTurnOf(alice),
    );
  /** Ends rounds until `round` and starts Alice's turn in it. */
  const playOnTo = (table: PlayTable, round: number) => {
    for (let next = table.board.round + 1; next <= round; next++) {
      table.endTurn(alice);
      while (table.board.phase !== 'investigation' || table.board.round < next) table.nextPhase();
      table.startTurn(alice);
    }
  };
  const objective = blankAct('hunt', { name: 'Hunt the Ghoul' });

  it('advances an act no clues advance by hand once it has been current for 2 rounds', () => {
    const table = tableWithAct(objective);
    playOnTo(table, 2);
    expect(objectiveByHand(table)).toBe(false);
    playOnTo(table, 3);

    const step = playerStep('shortcut', table, new SeededRandom(7), new DeckBot(new Map()));
    playStep(table, step);

    expect(step).toEqual({ verb: 'advanceActByHand' });
    expect(table.board.act?.name).toBe('Next Act');
  });

  it.each([
    {
      act: 'one the investigators advance by spending clues',
      advance: { kind: 'spendClues', clues: fixed(2) },
      byHand: false,
    },
    {
      act: 'one that wants clues on itself',
      advance: { kind: 'cluesOnSelf', clues: fixed(2) },
      byHand: true,
    },
  ] as const)('in its third round advances $act by hand: $byHand', ({ advance, byHand }) => {
    const table = tableWithAct(blankAct('search', { advance }));
    playOnTo(table, 3);

    expect(objectiveByHand(table)).toBe(byHand);
  });

  it('is never taken by a realistic run', () => {
    const table = tableWithAct(objective);
    playOnTo(table, 3);

    expect(playerStep('realistic', table, new SeededRandom(7), new DeckBot(new Map()))).not.toEqual(
      { verb: 'advanceActByHand' },
    );
  });
});
