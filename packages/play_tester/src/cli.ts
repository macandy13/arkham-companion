/**
 * Command-line entry for the play tester (product.md "Who runs it and where it writes"):
 *
 *   pnpm playtest --games 500 --seed 7   plays 500 runs drawn from seed 7, prints the summary and
 *                                        writes each failing game's record to
 *                                        `packages/play_tester/.runs/` (or `--out <dir>`), with its
 *                                        report (`.md`) and app export (`.arkham-game.json`)
 *                                        and replays every committed record in `--findings <dir>`
 *                                        (`packages/play_tester/findings/` by default): one that
 *                                        still fails is a fixed bug come back, written out alike
 *   pnpm playtest --campaigns 5          also plays 5 whole campaigns drawn from the seed (5 by
 *                                        default), each game from the log the one before wrote;
 *                                        their games count and are recorded like the others, and
 *                                        a campaign log that fails its checks is printed
 *   pnpm playtest --shard 2/4            plays only every 4th run from the 2nd (and so the
 *                                        campaigns and committed records), so 4 processes split
 *                                        one seed's runs between the cores
 *   pnpm playtest --style wild           plays only runs of that play style (`realistic`,
 *                                        `shortcut`, `wild` or `superman`; all by default, by
 *                                        their shares); `--style superman` shows by the
 *                                        resolutions it prints which ones play can reach
 *   pnpm playtest --scenario <id>        plays only games of that scenario (`the-gathering`)
 *   pnpm playtest --nightly              also writes `summary.md` (the job summary, with the
 *                                        statistics) and `findings.json` (one `NightlyFinding` per
 *                                        signature, for the issues) to the output directory,
 *                                        findings or not
 *   pnpm playtest --replay <record>      replays a record's steps on today's engine and stops at
 *                                        its failing step
 *   pnpm playtest --baseline claude      plays realistic runs unchecked with the Claude player
 *                                        (`--model <id>`, required; needs ANTHROPIC_API_KEY)
 *                                        or `bot` and prints how many it won; `--scenario <id>`
 *                                        keeps that scenario's runs. Run by hand, never nightly:
 *                                        each of Claude's picks is an API call
 *
 * Exits with 1 when a game fails a check (or a replayed record still fails), so a script can stop.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';
import { scenarioId, type ScenarioId } from '@arkham/engine';
import { formatBaseline, playBaseline, type BaselineGame, type BaselinePlayer } from './baseline';
import { claudeChooser, type ClaudeUsage } from './claude_player';
import { campaignRunsFrom, playCampaign } from './campaign_run';
import { checkRun } from './play_run';
import { nightlyFindings, nightlySummary, type WrittenRecord } from './nightly';
import {
  loggedBoard,
  parseRecord,
  RECORD_SUFFIX,
  recordFileName,
  recordOf,
  replaySteps,
  serialiseRecord,
  type RunRecord,
  type TesterVersion,
} from './record';
import { PLAY_STYLE_NAMES, runsFrom, inShard, type PlayStyle } from './run';
import { describeStep } from './steps';
import { findingReport, gameExport, gameExportPath, reportPath } from './report';
import { shrink } from './shrink';
import { gameStatistics, resolutionCoverage, statisticsReport } from './statistics';
import { formatSummary, summarise } from './summary';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '100' },
    campaigns: { type: 'string', default: '5' },
    seed: { type: 'string', default: '1' },
    replay: { type: 'string' },
    out: { type: 'string' },
    style: { type: 'string' },
    findings: { type: 'string' },
    nightly: { type: 'boolean', default: false },
    baseline: { type: 'string' },
    model: { type: 'string' },
    scenario: { type: 'string' },
    shard: { type: 'string', default: '1/1' },
  },
});

/** The baseline players `--baseline` takes. */
const BASELINE_PLAYERS: readonly BaselinePlayer[] = ['claude', 'bot'];

/** Runs drawn per baseline game asked for, so a `--scenario` filter still leaves enough. */
const BASELINE_DRAWS = 20;

/** Baseline games played at once: enough to overlap Claude's answers, few enough for rate limits. */
const BASELINE_PARALLEL = 4;

// pnpm runs the script in the package; a path the caller typed is relative to where they were.
const callerDirectory = process.env.INIT_CWD ?? process.cwd();

if (values.baseline !== undefined) await playBaselines(values.baseline);
else process.exitCode = values.replay === undefined ? playGames() : replayRecord(values.replay);

function playGames(): number {
  const games = Number(values.games);
  const seed = Number(values.seed);
  const shard = inShard(values.shard);
  const campaigns = campaignRunsFrom(seed, Number(values.campaigns), styles(values.style))
    .filter(shard)
    .map((run) => playCampaign(run));
  const brokenLogs = campaigns.filter(({ logFinding }) => logFinding !== undefined);
  for (const { run, logFinding } of brokenLogs)
    console.log(`Campaign ${run.campaign}, seed ${run.seed}: ${logFinding}`);
  for (const { run, stoppedReplaying } of campaigns.filter((played) => played.stoppedReplaying))
    console.log(
      `Campaign ${run.campaign}, seed ${run.seed}: stopped replaying ${stoppedReplaying}`,
    );
  const results = [
    ...runsFrom(seed, games, styles(values.style), scenarioNamed(values.scenario))
      .filter(shard)
      .map((run) => checkRun(run)),
    ...campaigns.flatMap(({ games: played }) => played),
  ];
  const summary = summarise(results);
  const statistics = results.map((result) => gameStatistics(result));
  console.log(`Play tester, seed ${seed}\n${formatSummary(summary)}`);
  console.log(`Resolutions by scenario:\n${resolutionCoverage(statistics)}`);
  const tester = testerVersion();
  const failing = results.flatMap((result) =>
    result.finding ? [recordOf(shrink(result), tester)] : [],
  );
  const comeBack = committedRecords()
    .filter(shard)
    .filter(({ record }) => replaySteps(record).finding);
  for (const { file } of comeBack) console.log(`${file} fails again`);
  const out =
    values.out === undefined
      ? fileURLToPath(new URL('../.runs', import.meta.url))
      : resolve(callerDirectory, values.out);
  const written = [...failing, ...comeBack.map(({ record }) => record)].map((record) =>
    writeRecord(out, record),
  );
  if (values.nightly) {
    const findings = nightlyFindings(written);
    const comeBackFiles = comeBack.map(({ file }) => file);
    mkdirSync(out, { recursive: true });
    writeFileSync(
      join(out, 'summary.md'),
      `${nightlySummary(seed, summary, findings, comeBackFiles)}\n\n${statisticsReport(statistics)}`,
    );
    writeFileSync(join(out, 'findings.json'), JSON.stringify(findings, undefined, 2));
  }
  return written.length === 0 && brokenLogs.length === 0 ? 0 : 1;
}

/**
 * Plays `--games` realistic runs (of `--scenario` only, when named) with the baseline player
 * named, a few at a time as the Claude player mostly waits for its answers, and prints the wins.
 */
async function playBaselines(named: string): Promise<void> {
  const player = BASELINE_PLAYERS.find((name) => name === named);
  if (!player)
    throw new Error(`no baseline player ${named}; the players are ${BASELINE_PLAYERS.join(', ')}`);
  const games = Number(values.games);
  const runs = runsFrom(Number(values.seed), games * BASELINE_DRAWS, ['realistic'])
    .filter(({ scenario }) => values.scenario === undefined || scenario === values.scenario)
    .slice(0, games);
  // The model is named on each run rather than defaulted, so the code never pins one that ages.
  const model = values.model;
  if (player === 'claude' && model === undefined)
    throw new Error('the Claude baseline needs --model <id>');
  const usage: ClaudeUsage = { calls: 0, inputTokens: 0, outputTokens: 0, failures: 0 };
  const choose =
    player === 'claude' && model !== undefined
      ? claudeChooser(new Anthropic(), model, usage)
      : undefined;
  const played: BaselineGame[] = [];
  const next = async (): Promise<void> => {
    for (let run = runs.shift(); run; run = runs.shift()) {
      const game = await playBaseline(run, player, choose);
      console.log(`${run.scenario} ${run.difficulty} ${run.seats.join(', ')}: ${game.end}`);
      played.push(game);
    }
  };
  await Promise.all(Array.from({ length: BASELINE_PARALLEL }, next));
  console.log(`Baseline of ${player === 'claude' ? model : 'the bot'}\n${formatBaseline(played)}`);
  if (player === 'claude')
    console.log(
      `Claude calls: ${usage.calls} (${usage.failures} failed), tokens in ${usage.inputTokens}, out ${usage.outputTokens}`,
    );
}

/** Writes `record` to `out` with its app export and report beside it; prints the report's path. */
function writeRecord(out: string, record: RunRecord): WrittenRecord {
  mkdirSync(out, { recursive: true });
  const path = join(out, recordFileName(record));
  writeFileSync(path, serialiseRecord(record));
  writeFileSync(gameExportPath(path), gameExport(record));
  writeFileSync(reportPath(path), findingReport(record, relative(callerDirectory, path)));
  console.log(`${record.finding.check}: ${reportPath(path)}`);
  return { record, report: relative(out, reportPath(path)) };
}

/** The committed records of fixed bugs in `--findings`, by file name; a missing directory holds none. */
function committedRecords(): { file: string; record: RunRecord }[] {
  const directory =
    values.findings === undefined
      ? fileURLToPath(new URL('../findings', import.meta.url))
      : resolve(callerDirectory, values.findings);
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((file) => file.endsWith(RECORD_SUFFIX))
    .map((file) => ({ file, record: parseRecord(readFileSync(join(directory, file), 'utf8')) }));
}

function replayRecord(path: string): number {
  const record = parseRecord(readFileSync(resolve(callerDirectory, path), 'utf8'));
  const { check, step, attempted } = record.finding;
  console.log(
    `Recorded: ${check} at step ${step}${attempted ? `, ${describeStep(attempted)}` : ''}`,
  );
  console.log(`The logged game ended as:\n${loggedBoard(record)}`);
  const now = replaySteps(record);
  if (!now.finding) {
    console.log('Today the steps play through without a finding.');
    return 0;
  }
  console.log(
    `${now.reproduced ? 'Reproduced' : 'Today it fails differently'}: ${now.finding.check} at step ${now.finding.step}\n${now.finding.message}`,
  );
  return 1;
}

/** The scenario `--scenario` names, or every one when none is named. */
function scenarioNamed(named: string | undefined): readonly ScenarioId[] | undefined {
  return named === undefined ? undefined : [scenarioId(named)];
}

/** The play style `--style` names, or all of them; fails for a style the tester does not have. */
function styles(named: string | undefined): readonly PlayStyle[] {
  if (named === undefined) return PLAY_STYLE_NAMES;
  const style = PLAY_STYLE_NAMES.find((name) => name === named);
  if (!style)
    throw new Error(`no play style ${named}; the styles are ${PLAY_STYLE_NAMES.join(', ')}`);
  return [style];
}

/** This package's version and the commit it runs on; `unknown` outside a git checkout. */
function testerVersion(): TesterVersion {
  const { version } = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { version: string };
  try {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    return { version, commit };
  } catch (error) {
    console.warn('Could not read the git commit; the records name it unknown.', error);
    return { version, commit: 'unknown' };
  }
}
