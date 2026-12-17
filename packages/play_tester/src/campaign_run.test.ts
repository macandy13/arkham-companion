import { describe, expect, it } from 'vitest';
import {
  campaign,
  campaignDefinitionId,
  campaignId,
  cardName,
  type CampaignCommand,
  type CampaignLog,
  type CardName,
} from '@arkham/engine';
import {
  daisyWalker,
  nightOfTheZealot,
  rolandBanks,
  theDevourerBelow,
  theGathering,
  theMidnightMasks,
  wendyAdams,
} from '@arkham/scenarios';
import { campaignRunsFrom, playCampaign, replaceTheFallen, type CampaignRun } from './campaign_run';
import { scenarioContext, SeededRandom, type Run } from './run';

const roland = cardName('Roland Banks');
const daisy = cardName('Daisy Walker');
const wendy = cardName('Wendy Adams');

describe('playing a whole campaign', () => {
  /** Night of the Zealot on Easy for Roland Banks and Daisy Walker, every game shortcut play. */
  const run: CampaignRun = {
    campaign: nightOfTheZealot.id,
    difficulty: 'easy',
    seats: [roland, daisy],
    style: 'shortcut',
    seed: 1,
  };
  const played = playCampaign(run);

  it('plays the three scenarios in campaign order, each game checked with no finding', () => {
    expect(played.games.map(({ run: game }) => game.scenario)).toEqual([
      theGathering.id,
      theMidnightMasks.id,
      theDevourerBelow.id,
    ]);
    expect(played.games.map(({ finding }) => finding)).toEqual([undefined, undefined, undefined]);
  });

  it('starts each game from the log the game before wrote', () => {
    const [gathering, masks, devourer] = played.games.map(({ run: game }) => game.campaign);

    expect(gathering?.playedScenarios).toEqual([]);
    expect(masks?.playedScenarios.map(({ scenarioId }) => scenarioId)).toEqual([theGathering.id]);
    expect(devourer?.playedScenarios.map(({ scenarioId }) => scenarioId)).toEqual([
      theGathering.id,
      theMidnightMasks.id,
    ]);
  });

  it('ends the campaign with a log whose events replay to it', () => {
    expect(played.result).toBeDefined();
    expect(played.logFinding).toBeUndefined();
    expect(campaign.replayEvents(played.events)).toEqual(played.log);
  });

  it('plays the same campaign from the same run', () => {
    expect(playCampaign(run).events).toEqual(played.events);
  });

  it('fails for a campaign the tester does not know', () => {
    expect(() => playCampaign({ ...run, campaign: campaignDefinitionId('made-up') })).toThrow(
      'the play tester knows no campaign made-up',
    );
  });
});

describe('replacing the killed and insane before the next scenario', () => {
  /** The Midnight Masks, the game after The Gathering; only its card data matters here. */
  const nextGame: Run = {
    scenario: theMidnightMasks.id,
    difficulty: 'standard',
    seats: [],
    blanks: [],
    gameSeed: 1,
    style: 'realistic',
    botSeed: 1,
  };

  /** Night of the Zealot started for `team`, then `changes` written. */
  function logOf(team: readonly CardName[], changes: readonly CampaignCommand[]): CampaignLog {
    const { cards } = scenarioContext({ ...nextGame, seats: team });
    const codes = {
      [roland]: rolandBanks.code,
      [daisy]: daisyWalker.code,
      [wendy]: wendyAdams.code,
    };
    const start = campaign.compileStart(nightOfTheZealot, {
      campaignId: campaignId('replacements'),
      difficulty: 'standard',
      investigators: team.map((name) => codes[name]!),
    });
    return campaign.executeCommands({ cards }, campaign.createEmptyLog(), [start, ...changes]).log;
  }

  it.each([
    {
      team: [roland, daisy],
      changes: [{ type: 'MarkKilled', code: rolandBanks.code }],
      after: ['Wendy Adams', 'Daisy Walker'],
    },
    {
      team: [roland, daisy, wendy],
      changes: [
        { type: 'MarkKilled', code: rolandBanks.code },
        { type: 'MarkInsane', code: wendyAdams.code },
      ],
      after: ['Blank 1', 'Daisy Walker', 'Blank 2'],
    },
    { team: [roland, daisy], changes: [], after: ['Roland Banks', 'Daisy Walker'] },
  ] satisfies { team: CardName[]; changes: CampaignCommand[]; after: string[] }[])(
    'team $team with $changes.length fallen plays on as $after',
    ({ team, changes, after }) => {
      const blanks: Run['blanks'][number][] = [];
      const { log } = replaceTheFallen(nextGame, logOf(team, changes), blanks, new SeededRandom(1));

      expect(log.investigators.map(({ name }) => name)).toEqual(after);
      expect(log.investigators.every(({ fate }) => fate === 'alive')).toBe(true);
      expect(blanks.map(({ name }) => name)).toEqual(
        after.filter((name) => name.startsWith('Blank')),
      );
    },
  );
});

describe('the campaign runs of a seed', () => {
  const runs = campaignRunsFrom(3, 50);

  it('draws the same campaign runs from the same seed', () => {
    expect(campaignRunsFrom(3, 50)).toEqual(runs);
  });

  it('seats one to three different real investigators, always with Roland Banks as the fighter', () => {
    for (const { seats } of runs) {
      expect(new Set(seats).size).toBe(seats.length);
      expect(seats.length).toBeGreaterThanOrEqual(1);
      expect(seats.length).toBeLessThanOrEqual(3);
      expect(seats).toContain(roland);
    }
  });

  it('plays only the play styles asked for', () => {
    expect(new Set(campaignRunsFrom(3, 20, ['wild']).map(({ style }) => style))).toEqual(
      new Set(['wild']),
    );
  });
});
