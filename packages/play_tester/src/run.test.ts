import { describe, expect, it } from 'vitest';
import {
  campaign,
  campaignId,
  scenarioId,
  cardName,
  investigatorCode,
  type CardName,
} from '@arkham/engine';
import {
  daisyWalker,
  newHorizons,
  nightOfTheZealot,
  rolandBanks,
  SEARCH_TIME_QUESTION,
  theGathering,
} from '@arkham/scenarios';
import { range, sum } from '@arkham/util';
import {
  blankInvestigator,
  runsFrom,
  inShard,
  scenarioContext,
  seatedInvestigator,
  SeededRandom,
  setUpTable,
  setupOptions,
  type PlayStyle,
  type Run,
} from './run';

describe('the runs of a seed', () => {
  it('plays only the play styles asked for', () => {
    expect(new Set(runsFrom(7, 10, ['wild']).map(({ style }) => style))).toEqual(new Set(['wild']));
  });

  it('plays only the scenario asked for', () => {
    expect(
      new Set(
        runsFrom(7, 10, undefined, [scenarioId('the-gathering')]).map(({ scenario }) => scenario),
      ),
    ).toEqual(new Set(['the-gathering']));
  });

  it('plays about half the runs realistic, one in five shortcut, one in five wild and one in ten superman', () => {
    const styles = runsFrom(7, 400).map(({ style }) => style);
    const share = (style: PlayStyle) =>
      styles.filter((played) => played === style).length / styles.length;

    expect(share('realistic')).toBeGreaterThan(0.4);
    expect(share('realistic')).toBeLessThan(0.6);
    expect(share('shortcut')).toBeGreaterThan(0.1);
    expect(share('shortcut')).toBeLessThan(0.3);
    expect(share('wild')).toBeGreaterThan(0.1);
    expect(share('wild')).toBeLessThan(0.3);
    expect(share('superman')).toBeGreaterThan(0.05);
    expect(share('superman')).toBeLessThan(0.15);
  });

  it('plays Hard and Expert in about one run in five', () => {
    const difficulties = runsFrom(7, 400).map(({ difficulty }) => difficulty);
    const hardOrExpert =
      difficulties.filter((difficulty) => difficulty === 'hard' || difficulty === 'expert').length /
      difficulties.length;

    expect(hardOrExpert).toBeGreaterThan(0.1);
    expect(hardOrExpert).toBeLessThan(0.3);
  });

  it('draws the same runs from the same seed', () => {
    expect(runsFrom(7, 3)).toEqual(runsFrom(7, 3));
  });

  it('seats one to four different investigators in each run', () => {
    const runs = runsFrom(7, 20);

    expect(runs.map(({ seats }) => new Set(seats).size)).toEqual(
      runs.map(({ seats }) => seats.length),
    );
    expect(runs.every(({ seats }) => seats.length >= 1 && seats.length <= 4)).toBe(true);
  });

  it('seats real and blank investigators, each blank one with its stats in the run', () => {
    const runs = runsFrom(7, 20);
    const seated = runs.flatMap(({ seats }) => seats);

    expect(seated).toContain('Roland Banks');
    expect(seated).toContain('Blank 1');
    expect(
      runs.every(({ seats, blanks }) => blanks.every(({ name }) => seats.includes(cardName(name)))),
    ).toBe(true);
  });
});

describe('the seats of a run', () => {
  const runs = runsFrom(7, 400);
  /** Roland Banks' combat is 4, Daisy Walker's 2 and Wendy Adams' 1. */
  const combatOf = (run: Run, name: CardName) => seatedInvestigator(name, run.blanks).skills.combat;

  it('always hold a fighter, with combat 4 or more', () => {
    expect(runs.every((run) => run.seats.some((name) => combatOf(run, name) >= 4))).toBe(true);
  });

  it('still seat Daisy Walker and Wendy Adams, beside a fighter', () => {
    const seated = runs.flatMap(({ seats }) => seats);

    expect(seated).toContain('Daisy Walker');
    expect(seated).toContain('Wendy Adams');
  });
});

describe('a blank investigator', () => {
  it.each(range(20))(
    'has health and sanity 14 or 15 together and skills 12, as real ones (seed %i)',
    (seed) => {
      const blank = blankInvestigator(1, new SeededRandom(seed));

      expect(blank).toMatchObject({ code: 'blank_1', name: 'Blank 1' });
      expect([14, 15]).toContain(blank.health + blank.sanity);
      expect(Math.min(blank.health, blank.sanity)).toBeGreaterThanOrEqual(1);
      expect(sum(Object.values(blank.skills))).toBe(12);
      expect(Object.values(blank.skills).every((skill) => skill >= 0 && skill <= 6)).toBe(true);
    },
  );
});

describe('picking by weight', () => {
  /** How often each index is picked in 1000 picks of `weights`. */
  const picks = (weights: number[]) => {
    const random = new SeededRandom(7);
    const counts = weights.map(() => 0);
    for (let i = 0; i < 1000; i++) counts[random.pickWeighted(weights)]!++;
    return counts;
  };

  it('never picks a weight of 0', () => {
    expect(picks([0, 1, 0])).toEqual([0, 1000, 0]);
  });

  it('picks about three times as often what weighs three times as much', () => {
    const [light, heavy] = picks([1, 3]);

    expect(heavy! / light!).toBeGreaterThan(2.5);
    expect(heavy! / light!).toBeLessThan(3.5);
  });

  it('fails when every weight is 0', () => {
    expect(() => new SeededRandom(7).pickWeighted([0, 0])).toThrow('every weight is 0');
  });
});

describe('setting up a run', () => {
  const run: Run = {
    scenario: theGathering.id,
    difficulty: 'standard',
    seats: [cardName('Daisy Walker'), cardName('Roland Banks')],
    blanks: [],
    gameSeed: 24,
    style: 'wild',
    botSeed: 1,
  };

  it('sets up its scenario with its investigators in seat order', () => {
    const table = setUpTable(run);

    expect(table.board.investigators.map(({ name }) => name)).toEqual([
      'Daisy Walker',
      'Roland Banks',
    ]);
    expect(table.board.act?.name).toBe('Trapped');
  });

  it('seats every investigator 4 skill points and 10 health and sanity stronger than its card', () => {
    // Roland Banks' card: health 9, sanity 5, willpower 3, intellect 3, combat 4, agility 2.
    expect(setUpTable(run).board.investigators[1]).toMatchObject({
      name: 'Roland Banks',
      health: 19,
      sanity: 15,
      skills: { willpower: 7, intellect: 7, combat: 8, agility: 6 },
    });
  });

  it('seats a blank investigator with the stats the run gives it, boosted alike', () => {
    const table = setUpTable({
      ...run,
      seats: [cardName('Blank 1')],
      blanks: [
        {
          code: investigatorCode('blank_1'),
          name: 'Blank 1',
          health: 1,
          sanity: 2,
          skills: { willpower: 0, intellect: 1, combat: 2, agility: 0 },
        },
      ],
    });

    expect(table.board.investigators[0]).toMatchObject({
      name: 'Blank 1',
      health: 11,
      sanity: 12,
      skills: { willpower: 4, intellect: 5, combat: 6, agility: 4 },
    });
  });

  it.each([
    { gameSeed: 24, answer: 'scenario.newHorizons.setup.duringTheDay' },
    { gameSeed: 25, answer: 'scenario.newHorizons.setup.afterDark' },
  ])(
    "answers New Horizons' setup question by the game seed $gameSeed: $answer",
    ({ gameSeed, answer }) => {
      const options = setupOptions({ ...run, scenario: newHorizons.id, gameSeed });

      expect(options.choices).toEqual({ [SEARCH_TIME_QUESTION]: answer });
    },
  );

  it('sets up a campaign game from its log, with the difficulty and trauma it records', () => {
    const { cards } = scenarioContext(run);
    const { log } = campaign.executeCommands({ cards }, campaign.createEmptyLog(), [
      campaign.compileStart(nightOfTheZealot, {
        campaignId: campaignId('hard_campaign'),
        difficulty: 'hard',
        investigators: [daisyWalker.code, rolandBanks.code],
      }),
      { type: 'AddTrauma', code: rolandBanks.code, kind: 'physical', amount: 1 },
    ]);
    const table = setUpTable({ ...run, campaign: log });

    expect(table.board.reference?.difficulty).toBe('hard');
    expect(table.board.investigators.map(({ name, damage }) => ({ name, damage }))).toEqual([
      { name: 'Daisy Walker', damage: 0 },
      { name: 'Roland Banks', damage: 1 },
    ]);
  });

  it('fails for a scenario the tester does not know', () => {
    expect(() => scenarioContext({ ...run, scenario: scenarioId('made-up') })).toThrow(
      'the play tester knows no scenario made-up',
    );
  });

  it('fails for an investigator the tester does not know', () => {
    expect(() => setUpTable({ ...run, seats: [cardName('Agnes Baker')] })).toThrow(
      'the play tester knows no investigator Agnes Baker',
    );
  });
});

describe('splitting the runs between shards', () => {
  const runs = ['first', 'second', 'third', 'fourth', 'fifth'];

  it.each([
    ['1/1', ['first', 'second', 'third', 'fourth', 'fifth']],
    ['1/2', ['first', 'third', 'fifth']],
    ['2/2', ['second', 'fourth']],
    ['3/4', ['third']],
  ])('shard %s plays %j', (shard, played) => {
    expect(runs.filter(inShard(shard))).toEqual(played);
  });

  it('plays every run exactly once across all shards', () => {
    const shards = ['1/3', '2/3', '3/3'].map((shard) => runs.filter(inShard(shard)));

    expect(shards.flat().sort()).toEqual([...runs].sort());
  });

  it.each(['0/4', '5/4', 'two/4', '1'])('refuses the shard %s', (shard) => {
    expect(() => inShard(shard)).toThrow('--shard takes <i>/<n>');
  });
});
