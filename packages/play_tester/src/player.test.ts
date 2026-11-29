import { describe, expect, it } from 'vitest';
import { range } from '@arkham/util';
import {
  blankLocation,
  cardName,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  resignAction,
} from '@arkham/engine';
import { DeckBot } from './deck_bot';
import { playerCard } from './player_cards';
import { playerStep, randomStep } from './player';
import { PLAY_STYLE_NAMES, SeededRandom } from './run';

const alice = investigatorId('alice');
const study = instanceId('study');
const parlor = instanceId('parlor');

describe('the step the player plays', () => {
  /** Alice's turn in a study with 2 clues, with 5 resources; `noCards` holds no cards for her. */
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true, clues: 2 })
    .withInvestigator(alice, { locationId: study, resources: 5 })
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
