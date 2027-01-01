import { sum } from '@arkham/util';
import {
  cardDbWith,
  cardName,
  investigatorCardStats,
  investigatorCode,
  investigatorId,
  SKILL_NAMES,
  nextInt,
  nextU32,
  PlayTable,
  scenario,
  seedRng,
  shuffle,
  type CardName,
  type Difficulty,
  type InvestigatorCard,
  type RngState,
  type ScenarioContext,
  type CampaignLog,
  type ScenarioId,
  type SetupOptions,
  type SkillName,
  type SkillValues,
} from '@arkham/engine';
import {
  daisyWalker,
  rolandBanks,
  SCENARIOS,
  wendyAdams,
  zealotInvestigatorCards,
} from '@arkham/scenarios';

/**
 * How a run plays (`playerStep`): one player, the deck bot planning with the lookahead bot, who
 * takes a random step instead with the style's `randomness`, the rare ones (undo, corrections,
 * extra encounter draws, resigning) at `rareShare` of those. `realistic` plays like a group and
 * reaches the late acts, agendas and resolutions, taking an odd branch now and then; `wild` plays
 * every other step at random, rare steps a quarter of those, for the edge cases people seldom
 * reach. `shortcut` plays like `realistic` but advances an act whose objective the bots can't
 * meet by hand (`objectiveByHand`, as players do with the app's "Advance by hand"), so the late
 * acts' reverse sides and the resolutions behind them get tested: the bots never defeat The
 * Midnight Masks' cultists or reach the Brethren of Ash's objectives. `superman` plays like
 * `realistic` without random steps, and its investigators pass every test they draw for, a fight
 * defeating the enemy in one hit and an investigation taking every clue of the location
 * (`supermanAnswer`): a group that never fails shows whether each resolution can be reached by
 * play at all, where the other styles mostly lose before the last act. `share` is how often a
 * night's mix picks the style (`runsFrom`), in percent. Players adjust the board seldom: when
 * rare steps came up as often as actions, extra encounter draws and damage defeated the group
 * within a few rounds, and undo took back half the game.
 */
export const PLAY_STYLES = {
  realistic: {
    randomness: 0.02,
    rareShare: 1 / 100,
    share: 50,
    objectivesByHand: false,
    superman: false,
  },
  shortcut: {
    randomness: 0.02,
    rareShare: 1 / 100,
    share: 20,
    objectivesByHand: true,
    superman: false,
  },
  wild: { randomness: 0.5, rareShare: 1 / 4, share: 20, objectivesByHand: false, superman: false },
  superman: { randomness: 0, rareShare: 0, share: 10, objectivesByHand: false, superman: true },
} as const;

/** One of `PLAY_STYLES`. */
export type PlayStyle = keyof typeof PLAY_STYLES;

/** Every `PlayStyle`, in the order summaries list them. */
export const PLAY_STYLE_NAMES: readonly PlayStyle[] = ['realistic', 'shortcut', 'wild', 'superman'];

/**
 * One game the tester plays: the scenario, its difficulty, the investigators by printed name in
 * seat order (the first is the lead), the blank investigators among them with their stats, the
 * game seed (the engine's shuffles), the play style and the player's seed (its choices). The same run always
 * plays the same game, so a passing game needs no record.
 */
export interface Run {
  readonly scenario: ScenarioId;
  readonly difficulty: Difficulty;
  readonly seats: readonly CardName[];
  readonly blanks: readonly InvestigatorCard[];
  readonly gameSeed: number;
  readonly style: PlayStyle;
  readonly botSeed: number;
  /**
   * The campaign log a campaign game starts from (`playCampaign`), whose difficulty, chaos bag,
   * trauma and story records its setup reads; absent for a standalone game. Kept on the run, so
   * a record of a failing campaign game replays on its own.
   */
  readonly campaign?: CampaignLog;
}

/**
 * The scenarios the tester plays, each with the context its table runs in: every playable one
 * (`SCENARIOS`), and only those (product.md "Continuous play tester"), so a finding always happens
 * in a game someone could play. A scenario played by stand-ins (The Circle Undone's prologue) is
 * left out until the runs can seat its own investigators instead of `INVESTIGATORS` (#2017).
 */
const SCENARIO_CONTEXTS: readonly ScenarioContext[] = SCENARIOS.filter(
  ({ definition }) => definition.standIns === undefined,
).map(({ definition, cards }) => ({
  cards: cardDbWith(cards, zealotInvestigatorCards),
  scenario: definition,
}));

/** The real investigators a run seats, all of them in every scenario's card data. */
export const INVESTIGATORS: readonly InvestigatorCard[] = [rolandBanks, daisyWalker, wendyAdams];

/**
 * The combat an investigator needs to count as the group's fighter (Roland Banks' 4). Every
 * scenario's last act defeats an enemy or holds them off (the Ghoul Priest's fight 4), so a run
 * always seats one (`runsFrom`): Wendy Adams or Daisy Walker alone almost never land a hit.
 */
const FIGHTER_COMBAT = 4;

/** The most investigators a scenario seats (product.md "What it plays": 1–4). */
const MAX_SEATS = 4;

/**
 * What a blank investigator's stats add up to, as a real investigator card's do: health and
 * sanity 14 or 15 together, the four skills 12 (Roland Banks: 9 + 5 and 3 + 3 + 4 + 2). How they
 * split is random, down to sanity 1 or a skill of 0, so defeat and elimination happen often; a
 * skill stays at most `maxSkill`.
 */
const BLANK_STATS = { healthAndSanity: [14, 15], skills: 12, maxSkill: 6 } as const;

/**
 * How often a night's mix plays each difficulty (`runsFrom`), in percent. Most groups play Easy
 * and Standard, and a run should mostly test the games people play; Hard and Expert, which few
 * groups win, are one run in five together.
 */
const DIFFICULTY_SHARES: Readonly<Record<Difficulty, number>> = {
  easy: 40,
  standard: 40,
  hard: 15,
  expert: 5,
};

const DIFFICULTIES = Object.keys(DIFFICULTY_SHARES) as Difficulty[];

/**
 * How much stronger the tester's investigators are than their cards: each skill and health and
 * sanity each. The bots play far worse than people, so on their printed stats they won almost no
 * game (0 of 195 Easy and Standard runs, seed 5) and never reached the resolutions behind the last
 * act; a test that never gets there can't test it. Larger boosts (+6, +20) win hardly more: what
 * then ends a game is the agenda, not harm.
 */
const BOOST = { skill: 4, healthAndSanity: 10 } as const;

/** `card` with `BOOST` added to its skills, health and sanity. */
function boosted(card: InvestigatorCard): InvestigatorCard {
  return {
    ...card,
    health: card.health + BOOST.healthAndSanity,
    sanity: card.sanity + BOOST.healthAndSanity,
    skills: Object.fromEntries(
      SKILL_NAMES.map((skill) => [skill, card.skills[skill] + BOOST.skill]),
    ) as SkillValues,
  };
}

/**
 * The context `run`'s scenario is played in: the card data with its seated investigators, the
 * blank ones added and every one `boosted`; fails for a scenario the tester does not know.
 */
export function scenarioContext(run: Run): ScenarioContext {
  const ctx = SCENARIO_CONTEXTS.find(({ scenario }) => scenario.id === run.scenario);
  if (!ctx) throw new Error(`the play tester knows no scenario ${run.scenario}`);
  const seated = run.seats.map((name) => boosted(seatedInvestigator(name, run.blanks)));
  return { ...ctx, cards: cardDbWith(ctx.cards, seated.map(investigatorCardStats)) };
}

/** A table with `run`'s scenario set up for its seats, difficulty and game seed. */
export function setUpTable(run: Run): PlayTable {
  return PlayTable.setUp(scenarioContext(run), setupOptions(run));
}

/**
 * How `run`'s scenario is set up: its seats and game seed, its difficulty or, in a campaign
 * game, the log it starts from, and an answer to each setup question (`setupChoicesFor`). The web
 * replay starts a saved game with them (`startGame`), so it plays the same game as `setUpTable`.
 */
export function setupOptions(run: Run): SetupOptions {
  const investigators = run.seats.map((name) => {
    const card = seatedInvestigator(name, run.blanks);
    return { id: investigatorId(card.code), code: card.code };
  });
  const choices = setupChoicesFor(run);
  return run.campaign
    ? { seed: run.gameSeed, campaign: run.campaign, investigators, choices }
    : { seed: run.gameSeed, difficulty: run.difficulty, investigators, choices };
}

/**
 * The answer `run` gives each setup question its scenario asks (`scenario.setupChoicesOf`): picked
 * by the game seed, so a recorded run replays with the same answers and many runs try every option.
 */
function setupChoicesFor(run: Run): Record<string, string> {
  const questions = scenario.setupChoicesOf(scenarioContext(run).scenario.setup);
  return Object.fromEntries(
    questions.map((question, index) => {
      const option = question.options[(run.gameSeed + index) % question.options.length];
      return [question.key, option?.key ?? ''];
    }),
  );
}

/**
 * The card of the investigator a run seats as `name`: a real one, or one of its `blanks`; fails
 * for an investigator the tester does not know.
 */
export function seatedInvestigator(
  name: CardName,
  blanks: readonly InvestigatorCard[],
): InvestigatorCard {
  const card = [...INVESTIGATORS, ...blanks].find((investigator) => investigator.name === name);
  if (!card) throw new Error(`the play tester knows no investigator ${name}`);
  return card;
}

/**
 * `games` runs drawn from `seed`: each picks a scenario (one of `scenarios`, when named), a difficulty by its share (`DIFFICULTY_SHARES`), one to `MAX_SEATS` seats,
 * each a real investigator not yet seated or, as often, a blank one with random stats
 * (`blankInvestigator`), at least one of them a fighter (`withFighter`), one of `styles` by its share (`PLAY_STYLES`) and its two seeds. The same seed gives the same runs, so a
 * night's runs are named by their seed.
 */
export function runsFrom(
  seed: number,
  games: number,
  styles: readonly PlayStyle[] = PLAY_STYLE_NAMES,
  scenarios?: readonly ScenarioId[],
): Run[] {
  const random = new SeededRandom(seed);
  const contexts = scenarios
    ? SCENARIO_CONTEXTS.filter(({ scenario }) => scenarios.includes(scenario.id))
    : SCENARIO_CONTEXTS;
  if (contexts.length === 0) throw new Error(`the play tester knows no scenario ${scenarios}`);
  return Array.from({ length: games }, (): Run => {
    const pool = INVESTIGATORS.map(({ name }) => cardName(name));
    const blanks: InvestigatorCard[] = [];
    const seat = (): CardName => {
      if (pool.length > 0 && random.below(2) === 0)
        return pool.splice(random.below(pool.length), 1)[0]!;
      const blank = blankInvestigator(blanks.length + 1, random);
      blanks.push(blank);
      return cardName(blank.name);
    };
    const scenario = random.pick(contexts).scenario.id;
    const difficulty = pickDifficulty(random);
    const seats = withFighter(Array.from({ length: 1 + random.below(MAX_SEATS) }, seat), blanks);
    return {
      scenario,
      difficulty,
      seats,
      blanks,
      gameSeed: random.u32(),
      style: pickStyle(styles, random),
      botSeed: random.u32(),
    };
  });
}

/** A difficulty drawn by its share of a night's mix (`DIFFICULTY_SHARES`). */
export function pickDifficulty(random: SeededRandom): Difficulty {
  return DIFFICULTIES[
    random.pickWeighted(DIFFICULTIES.map((difficulty) => DIFFICULTY_SHARES[difficulty]))
  ]!;
}

/** One of `styles`, drawn by its share of a night's mix (`PLAY_STYLES`). */
export function pickStyle(styles: readonly PlayStyle[], random: SeededRandom): PlayStyle {
  return styles[random.pickWeighted(styles.map((style) => PLAY_STYLES[style].share))]!;
}

/**
 * `seats` with a fighter (`FIGHTER_COMBAT`) among them: as drawn when one is, else with the last
 * seat given to Roland Banks, who is then still unseated. A blank investigator who loses the seat
 * leaves `blanks` too; as the last one drawn, the others keep their numbers.
 */
export function withFighter(seats: CardName[], blanks: InvestigatorCard[]): CardName[] {
  if (seats.some((name) => seatedInvestigator(name, blanks).skills.combat >= FIGHTER_COMBAT))
    return seats;
  const last = seats.at(-1)!;
  if (blanks.at(-1)?.name === last) blanks.pop();
  return [...seats.slice(0, -1), cardName(rolandBanks.name)];
}

/**
 * Blank investigator number `number` of a run (`Blank 1`), with stats that add up as
 * `BLANK_STATS` says, split at random.
 */
export function blankInvestigator(number: number, random: SeededRandom): InvestigatorCard {
  const [fewest, most] = BLANK_STATS.healthAndSanity;
  const healthAndSanity = random.between(fewest, most);
  const health = random.between(1, healthAndSanity - 1);
  return {
    code: investigatorCode(`blank_${number}`),
    name: `Blank ${number}`,
    health,
    sanity: healthAndSanity - health,
    skills: randomSkills(random),
  };
}

/**
 * Skills that add up to `BLANK_STATS.skills`, each from 0 to `maxSkill`. They are drawn in a
 * random order, each from what the ones still to draw leave possible, so no skill is always the
 * leftover.
 */
function randomSkills(random: SeededRandom): SkillValues {
  const { maxSkill } = BLANK_STATS;
  const order = [...SKILL_NAMES];
  const skills: Partial<Record<SkillName, number>> = {};
  let left: number = BLANK_STATS.skills;
  while (order.length > 0) {
    const skill = order.splice(random.below(order.length), 1)[0]!;
    const after = order.length * maxSkill;
    const value =
      order.length === 0
        ? left
        : random.between(Math.max(0, left - after), Math.min(maxSkill, left));
    skills[skill] = value;
    left -= value;
  }
  return Object.fromEntries(SKILL_NAMES.map((skill) => [skill, skills[skill]])) as SkillValues;
}

/**
 * Random numbers from a seed, on the engine's seeded generator, so the tester's own choices (the
 * runs of a night, a bot's steps) repeat exactly like the engine's shuffles.
 */
export class SeededRandom {
  private state: RngState;

  constructor(seed: number) {
    this.state = seedRng(seed);
  }

  /** A whole number from 0 to below `bound`. */
  below(bound: number): number {
    const [value, next] = nextInt(this.state, bound);
    this.state = next;
    return value;
  }

  /** `items` in a random order, by the engine's own seeded shuffle. */
  shuffle<T>(items: readonly T[]): T[] {
    const [shuffled, next] = shuffle(items, this.state);
    this.state = next;
    return shuffled;
  }

  /** A whole number from `low` to `high`, both included. */
  between(low: number, high: number): number {
    return low + this.below(high - low + 1);
  }

  /** An unsigned 32-bit number, e.g. a seed. */
  u32(): number {
    const [value, next] = nextU32(this.state);
    this.state = next;
    return value;
  }

  /** A number from 0 to below 1, like `Math.random`, for engine helpers that take one (`drawTokens`). */
  fraction(): number {
    return this.u32() / 2 ** 32;
  }

  /** One of `items`, picked uniformly; fails for an empty list. */
  pick<T>(items: readonly T[]): T {
    return items[this.below(items.length)]!;
  }

  /**
   * The index of one of `weights`, each picked by its share of their sum; fails when they add up
   * to nothing.
   */
  pickWeighted(weights: readonly number[]): number {
    const total = sum(weights);
    if (!(total > 0)) throw new Error('nothing to pick: every weight is 0');
    let left = this.fraction() * total;
    let picked = 0;
    // Rounding can leave a sliver past the last weight; the last one that counts takes it.
    weights.forEach((weight, index) => {
      if (weight > 0 && left >= 0) picked = index;
      left -= weight;
    });
    return picked;
  }
}

/**
 * Whether the run at an index belongs to `--shard <i>/<n>`: every n-th run from the i-th, so n
 * processes started with shards 1 to n together play exactly the runs one process would, each on
 * its own core.
 */
export function inShard(option: string): (_: unknown, index: number) => boolean {
  const match = /^(\d+)\/(\d+)$/.exec(option);
  const [part, parts] = [Number(match?.[1]), Number(match?.[2])];
  if (!match || part < 1 || part > parts)
    throw new Error(`--shard takes <i>/<n> with 1 ≤ i ≤ n, not ${option}`);
  return (_, index) => index % parts === part - 1;
}
