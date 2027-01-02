import { describe, expect, it } from 'vitest';
import { cardName, resolutionId } from '@arkham/engine';
import { theGathering } from '@arkham/scenarios';
import { formatBaseline, playBaseline, type BaselineEnd, type BaselineGame } from './baseline';
import type { Run } from './run';

/** The Gathering on Easy, Roland Banks and Daisy Walker seated, its seeds named by the test. */
const gatheringRun = (seed: number, difficulty: Run['difficulty'] = 'easy'): Run => ({
  scenario: theGathering.id,
  difficulty,
  seats: [cardName('Roland Banks'), cardName('Daisy Walker')],
  blanks: [],
  gameSeed: seed,
  style: 'realistic',
  botSeed: seed,
});

// Each test plays a whole game: about 2 s on a laptop with coverage, but past Vitest's 5 s
// default on a busy CI runner, where it failed a PR's check.
describe('a baseline game', { timeout: 20_000 }, () => {
  it.each([
    {
      outcome: 'won through the act deck (R2)',
      seed: 37,
      difficulty: 'easy',
      end: 'R2',
      won: true,
      acts: 3,
    },
    {
      outcome: 'lost to the agenda deck (R3)',
      seed: 23,
      difficulty: 'hard',
      end: 'R3',
      won: false,
      acts: 1,
    },
    {
      outcome: 'lost with everyone out',
      seed: 7,
      difficulty: 'easy',
      end: 'eliminated',
      won: false,
      acts: 2,
    },
  ] as const)('played by the bot is $outcome', async ({ seed, difficulty, end, won, acts }) => {
    expect(await playBaseline(gatheringRun(seed, difficulty), 'bot')).toMatchObject({
      end,
      won,
      acts,
    });
  });

  it('played by the Claude player asks its chooser and plays to the end', async () => {
    let asked = 0;
    const game = await playBaseline(gatheringRun(2), 'claude', async () => {
      asked++;
      return 0;
    });

    expect(asked).toBeGreaterThan(0);
    expect(game.end).toBe('eliminated');
  });
});

describe('the printed baseline', () => {
  const game = (seed: number, difficulty: Run['difficulty'], end: BaselineEnd, acts: number) =>
    ({
      run: gatheringRun(seed, difficulty),
      end,
      won: end === resolutionId('R1'),
      rounds: 10,
      acts,
    }) satisfies BaselineGame;

  it('counts the wins by difficulty, the ends and the acts per game', () => {
    expect(
      formatBaseline([
        game(1, 'easy', resolutionId('R1'), 3),
        game(2, 'standard', 'eliminated', 1),
        game(3, 'hard', resolutionId('R3'), 2),
      ]),
    ).toBe(
      [
        'Won: 1 of 3',
        'Easy and Standard: 1 of 2 won; Hard and Expert: 0 of 1 won',
        'Ends: R1 1, eliminated 1, R3 1',
        'Acts advanced per game: 2.00',
      ].join('\n'),
    );
  });
});
