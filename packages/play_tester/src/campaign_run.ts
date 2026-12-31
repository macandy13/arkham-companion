import { assertNever } from '@arkham/util';
import { isDeepStrictEqual } from 'node:util';
import {
  campaign,
  campaignId,
  cardName,
  PlayTable,
  type CampaignDefinition,
  type CampaignDefinitionId,
  type CampaignEvent,
  type CampaignLog,
  type CardName,
  type Difficulty,
  type GameState,
  type InvestigatorCard,
  type ProposedChange,
  type ResolutionStep,
  type ScenarioContext,
  type ScenarioResolutions,
} from '@arkham/engine';
import { CAMPAIGNS as PLAYABLE_CAMPAIGNS, SCENARIOS } from '@arkham/scenarios';
import { checkRun, type RunResult } from './play_run';
import {
  blankInvestigator,
  INVESTIGATORS,
  pickDifficulty,
  pickStyle,
  PLAY_STYLE_NAMES,
  scenarioContext,
  seatedInvestigator,
  SeededRandom,
  withFighter,
  type PlayStyle,
  type Run,
} from './run';

/**
 * The campaigns the tester plays from start to end (`playCampaign`): every playable one
 * (`CAMPAIGNS` of the scenarios package) and its Return to version, as their scenarios are all
 * among the tester's. A campaign with a scenario played by stand-ins (The Circle Undone) waits for
 * runs that seat them (#2017), and one still being entered waits until a resolution of its last
 * scenario ends it (`canEnd`), as Children of Blood did until Blood Money.
 */
const CAMPAIGNS: readonly CampaignDefinition[] = PLAYABLE_CAMPAIGNS.filter(
  ({ definition }) =>
    definition.scenarios.every((id) =>
      SCENARIOS.some((playable) => playable.definition.id === id && !playable.definition.standIns),
    ) && canEnd(definition),
).flatMap(({ definition, returnTo }) =>
  returnTo === undefined ? [definition] : [definition, returnTo.definition],
);

/**
 * One campaign the tester plays from its first scenario to its end: the campaign, its difficulty,
 * the real investigators of its team by printed name in seat order, the play style of every game
 * and the seed each game's two seeds are drawn from. The same run always plays the same campaign.
 */
export interface CampaignRun {
  readonly campaign: CampaignDefinitionId;
  readonly difficulty: Difficulty;
  readonly seats: readonly CardName[];
  readonly style: PlayStyle;
  readonly seed: number;
}

/**
 * `campaigns` campaign runs drawn from `seed`, as `runsFrom` draws games: each a campaign, a
 * difficulty and one of `styles` by their shares, and one to three of the real investigators in a
 * random seat order, one of them a fighter (`withFighter`). Blank investigators join only as
 * replacements (`replaceTheFallen`): the campaign log needs each starting investigator's card.
 */
export function campaignRunsFrom(
  seed: number,
  campaigns: number,
  styles: readonly PlayStyle[] = PLAY_STYLE_NAMES,
): CampaignRun[] {
  const random = new SeededRandom(seed);
  return Array.from({ length: campaigns }, (): CampaignRun => {
    const team = random
      .shuffle(INVESTIGATORS)
      .slice(0, 1 + random.below(INVESTIGATORS.length))
      .map(({ name }) => cardName(name));
    return {
      campaign: random.pick(CAMPAIGNS).id,
      difficulty: pickDifficulty(random),
      seats: withFighter(team, []),
      style: pickStyle(styles, random),
      seed: random.u32(),
    };
  });
}

/**
 * One played campaign: its games in the order they were played, each checked like any run
 * (`checkRun`), the campaign log the last resolution left with the events that wrote it, and how
 * the campaign ended. `result` is absent when a game stopped it (a finding, the step cap) or the
 * log failed a check; `logFinding` then says what the log got wrong.
 */
export interface CampaignRunResult {
  readonly run: CampaignRun;
  readonly games: readonly RunResult[];
  readonly log: CampaignLog;
  readonly events: readonly CampaignEvent[];
  readonly result?: CampaignLog['result'];
  readonly logFinding?: string;
  /**
   * The scenario the team kept replaying until the tester stopped the campaign (`MAX_REPLAYS`), no
   * finding: a scenario the guide replays until it is won (Heart of the Elders, Part 1) is one a
   * weak team can lose forever.
   */
  readonly stoppedReplaying?: Run['scenario'];
}

/**
 * How often in a row the tester plays one scenario before it stops the campaign: the guide
 * replays Heart of the Elders, Part 1 without a resolution until the team gets through, which a
 * bot team may never do, so the run would never end.
 */
export const MAX_REPLAYS = 3;

/**
 * Whether a resolution of the campaign's last scenario ends it (`endCampaign`, maybe inside a
 * `when` or `decide`). A campaign whose later scenarios aren't entered yet can't end, so playing
 * it to its end would only report that it ran out of scenarios.
 */
function canEnd(definition: CampaignDefinition): boolean {
  const last = SCENARIOS.find(({ definition: { id } }) => id === definition.scenarios.at(-1));
  const resolutions = last?.definition.resolutions;
  if (resolutions === undefined) return false;
  return [resolutions.none, ...Object.values(resolutions.byId)].some(
    (steps) => steps !== undefined && endsCampaign(steps),
  );
}

/** Whether one of `steps`, nested ones included, ends the campaign. */
function endsCampaign(steps: readonly ResolutionStep[]): boolean {
  return steps.some((step) => {
    switch (step.kind) {
      case 'endCampaign':
        return true;
      case 'when':
        return endsCampaign(step.then) || endsCampaign(step.otherwise ?? []);
      case 'decide':
        return step.options.some((option) => endsCampaign(option.steps));
      case 'useSupplies':
        return endsCampaign(step.short ?? []);
      case 'record':
      case 'recordChoice':
      case 'recordNames':
      case 'addChaosToken':
      case 'removeChaosToken':
      case 'awardXp':
      case 'addTrauma':
      case 'earnCard':
      case 'gainSupply':
      case 'markKilled':
      case 'markInsane':
      case 'markDevoured':
      case 'replay':
      case 'playNext':
      case 'byHand':
      case 'supplyShop':
      case 'addVengeance':
      case 'recordTokensOn':
      case 'recordCopies':
      case 'pickBySupply':
      case 'addToCount':
      case 'addToList':
        return false;
      default:
        return assertNever(step);
    }
  });
}

/**
 * Plays `run` as players play a campaign: starts it from its definition, then plays the log's
 * next scenario as a campaign game (`Run.campaign`, so setup reads the log) and writes the
 * resolution it ends with into the log as the players confirm it unchanged
 * (`campaign.proposeResolution`, `campaign.applyResolution`), replacing the killed and insane
 * (`replaceTheFallen`), until the campaign ends. Each game is checked like any run; the log is
 * checked after each resolution: its invariants hold and its events replay to it. A scenario
 * played `MAX_REPLAYS` times in a row and due again stops the campaign (`stoppedReplaying`).
 */
export function playCampaign(
  run: CampaignRun,
  options: { stepCap?: number; roundCap?: number } = {},
): CampaignRunResult {
  const definition = CAMPAIGNS.find(({ id }) => id === run.campaign);
  if (!definition) throw new Error(`the play tester knows no campaign ${run.campaign}`);
  const random = new SeededRandom(run.seed);
  const games: RunResult[] = [];
  let blanks: readonly InvestigatorCard[] = [];
  const events: CampaignEvent[] = [];
  const firstGame = gameOf(run, definition.scenarios[0]!, random);
  let log = execute(campaign.createEmptyLog(), events, (from) =>
    campaign.executeCommand(
      { cards: scenarioContext(firstGame).cards },
      from,
      campaign.compileStart(definition, {
        campaignId: campaignId(`playtest_${run.seed}`),
        difficulty: run.difficulty,
        investigators: run.seats.map((name) => seatedInvestigator(name, []).code),
      }),
    ),
  );
  const stopped = (logFinding?: string): CampaignRunResult => ({
    run,
    games,
    log,
    events,
    ...(logFinding !== undefined && { logFinding }),
  });
  let next: Run | undefined = { ...firstGame, campaign: log };
  while (next) {
    const game = next;
    const played = checkRun(game, options);
    games.push(played);
    if (played.end === 'finding' || played.end === 'stepCap' || played.end === 'roundCap')
      return stopped();
    const ctx = scenarioContext(game);
    const state = PlayTable.resume(ctx, played.log).state;
    const proposed = ctx.scenario.resolutions
      ? answeredResolution(ctx, state, ctx.scenario.resolutions, random)
      : undefined;
    if (!proposed) return stopped(`${game.scenario} ended with no resolution to write`);
    log = execute(log, events, (from) =>
      campaign.applyResolution(
        { cards: ctx.cards },
        from,
        state,
        campaign.proposedCommands(proposed),
      ),
    );
    if (log.result === undefined) {
      const replaced = replaceTheFallen({ ...game, blanks }, log, random);
      events.push(...replaced.events);
      ({ log, blanks } = replaced);
    }
    const broken = logError(log, events);
    if (broken) return stopped(broken);
    const scenario = campaign.findCurrentScenarioId(log);
    const lastGames = games.slice(-MAX_REPLAYS);
    const keptReplaying =
      lastGames.length === MAX_REPLAYS &&
      lastGames.every(({ run: { scenario: id } }) => id === scenario);
    if (log.result === undefined && scenario && keptReplaying)
      return { ...stopped(), stoppedReplaying: scenario };
    next =
      log.result === undefined && scenario
        ? {
            ...gameOf(run, scenario, random),
            seats: teamSeats(log),
            blanks,
            campaign: log,
          }
        : undefined;
  }
  return log.result === undefined
    ? stopped('the campaign ran out of scenarios without ending')
    : { ...stopped(), result: log.result };
}

/**
 * The changes of the resolution `state` ended with, its questions (a `decide` step, Union and
 * Disillusion's "Is Carl Sanford good?") answered at random so that campaign runs reach every
 * branch over many seeds. Undefined when it proposes nothing (`campaign.askResolution`).
 */
function answeredResolution(
  ctx: ScenarioContext,
  state: GameState,
  resolutions: ScenarioResolutions,
  random: SeededRandom,
): readonly ProposedChange[] | undefined {
  const outcome = campaign.gameOutcome(state);
  const answers: number[] = [];
  for (;;) {
    const proposal = campaign.askResolution(ctx, state, resolutions, outcome, answers);
    if (proposal?.kind !== 'question') return proposal?.changes;
    answers.push(random.below(proposal.question.options.length));
  }
}

/** The next game of `run`: `scenario` with the run's seats and style and two seeds drawn now. */
function gameOf(run: CampaignRun, scenario: Run['scenario'], random: SeededRandom): Run {
  return {
    scenario,
    difficulty: run.difficulty,
    seats: run.seats,
    blanks: [],
    gameSeed: random.u32(),
    style: run.style,
    botSeed: random.u32(),
  };
}

/**
 * `log` with each killed or insane team member replaced, as the players do before the next
 * scenario (`ReplaceInvestigator`): by the next real investigator the campaign hasn't used yet,
 * then by a new blank one (`blankInvestigator`), so the campaign goes on to its last scenario
 * however many fall. `game.blanks` are the blank investigators the campaign has so far; the
 * result holds them with the new ones. The tester strengthens a newcomer like any seated
 * investigator (`scenarioContext`).
 */
export function replaceTheFallen(
  game: Run,
  log: CampaignLog,
  random: SeededRandom,
): {
  log: CampaignLog;
  events: readonly CampaignEvent[];
  blanks: readonly InvestigatorCard[];
} {
  const used = new Set([...log.investigators, ...log.formerInvestigators].map(({ code }) => code));
  const unused = INVESTIGATORS.filter(({ code }) => !used.has(code));
  const fallen = log.investigators.filter(({ fate }) => fate !== 'alive');
  const blanks = [...game.blanks];
  const newcomers = fallen.map((_, index) => {
    const real = unused[index];
    if (real) return real;
    const blank = blankInvestigator(blanks.length + 1, random);
    blanks.push(blank);
    return blank;
  });
  const seats = newcomers.map(({ name }) => cardName(name));
  const { cards } = scenarioContext({ ...game, seats, blanks });
  const replaced = campaign.executeCommands(
    { cards },
    log,
    fallen.map(({ code }, index) => ({
      type: 'ReplaceInvestigator',
      code,
      by: newcomers[index]!.code,
    })),
  );
  return { log: replaced.log, events: replaced.events, blanks };
}

/** The log's team by printed name in seat order: who plays the next scenario. */
function teamSeats(log: CampaignLog): CardName[] {
  return log.investigators.map(({ name }) => cardName(name));
}

/** The log `change` leaves `log` with; its events are added to `events`. */
function execute(
  log: CampaignLog,
  events: CampaignEvent[],
  change: (log: CampaignLog) => { log: CampaignLog; events: readonly CampaignEvent[] },
): CampaignLog {
  const changed = change(log);
  events.push(...changed.events);
  return changed.log;
}

/** What is wrong with `log`: a broken invariant, or `events` replaying to another log. */
function logError(log: CampaignLog, events: readonly CampaignEvent[]): string | undefined {
  const [broken] = campaign.checkInvariants(log);
  if (broken !== undefined) return `the campaign log breaks an invariant: ${broken}`;
  if (!isDeepStrictEqual(campaign.replayEvents(events), log))
    return 'the campaign events no longer replay to the campaign log';
  return undefined;
}
