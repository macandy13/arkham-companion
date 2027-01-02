import type { InterludeId, ResolutionId, ScenarioId } from '../ids';
import type { CampaignCommand } from './campaign_commands';
import type { CampaignDefinition } from './campaign_definition';
import {
  countRecord,
  listRecord,
  findInvestigator,
  logConditionHolds,
  mismatchedStory,
  suppliesOf,
  type CampaignInvestigator,
  type CampaignLog,
  type LogCondition,
} from './campaign_log';
import { CampaignCommandRejected } from './campaign_rejection';
import {
  executeCommands,
  type CampaignContext,
  type CampaignExecuteResult,
} from './handle_campaign';
import {
  proposeSteps,
  walkSteps,
  type CampaignStep,
  type StepProposal,
  type StepWalk,
  type StepReader,
  type SupplyTarget,
} from './campaign_step';
import { withoutChangesForEliminated } from './resolution';

/**
 * An interlude (MC1.6e): story the players read between two scenarios, which writes to the
 * campaign log. Its `steps` are data like a resolution's, but they read the log instead of an
 * ended game, and may ask the players to decide.
 */
export interface InterludeDefinition {
  /** Stored in `CampaignLog.playedInterludes` once played. */
  readonly id: InterludeId;
  /**
   * `ScenarioDefinition.id` of the scenario the interlude follows; absent for a prologue, read
   * before the first scenario (The Forgotten Age's supplies). Several when it follows whichever of
   * them was played last, for scenarios the players put in their own order (The Dunwich Legacy's
   * Armitage's Fate follows the second of its two openers; its `when` asks that both were played).
   */
  readonly afterScenario?: ScenarioId | readonly ScenarioId[];
  /**
   * Plays the interlude only when the log answers it with yes ("If the investigators escaped the
   * spectral realm…"); otherwise the campaign goes on to the next scenario without it, as when a
   * resolution says "Skip Interlude II". Always played when absent.
   */
  readonly when?: LogCondition;
  /**
   * The interlude takes the place of the scenario that would come next, as the guide's "If 6 paths
   * are known to you, skip this scenario and proceed immediately to Resolution 1" (Heart of the
   * Elders, Part 1): `applyInterlude` writes that scenario as played with this resolution, so the
   * campaign moves on past it. `when` says when to skip, `steps` hold what the resolution writes
   * without a game to read. A skip is an interlude because it reads the log alone, between two
   * scenarios, as one does.
   */
  readonly skipsTo?: ResolutionId;
  /** What the interlude writes, in the order the campaign guide reads. */
  readonly steps: readonly InterludeStep[];
}

/**
 * One step of an interlude: a `CampaignStep` read from the campaign log alone, so it names only
 * the living team (`each`, those who carry a supply or carry none, or one of them with `choose`), asks the log and the team's size
 * (`LogCondition`) and may ask the players to decide.
 */
export type InterludeStep = CampaignStep<'log'>;

/**
 * The interlude due before the campaign's next scenario: the one `definition` places after the
 * last played scenario, or a prologue (no `afterScenario`) before the first one, unless the log already lists it as played, its `when` does not hold, the campaign is over or the last game must be replayed (`PlayedScenario.replayed`).
 */
export function findDueInterlude(
  definition: CampaignDefinition,
  log: CampaignLog,
): InterludeDefinition | undefined {
  if (log.result !== undefined) return undefined;
  const lastPlayed = log.playedScenarios.at(-1);
  // A replayed scenario is played again before anything that follows it.
  if (lastPlayed?.replayed) return undefined;
  const last = lastPlayed?.scenarioId;
  return definition.interludes?.find(
    (interlude) =>
      follows(interlude, last) &&
      !log.playedInterludes.includes(interlude.id) &&
      conditionHolds(interlude, log),
  );
}

/**
 * Whether `definition` opens with a prologue, an interlude that follows no scenario. The app then
 * sets no game up when the campaign starts and asks no setup questions for it, since the prologue
 * comes first and may change which scenario that is (The Dunwich Legacy's choice of opener) and
 * what the players carry into it (The Forgotten Age's supplies). A prologue whose `when` doesn't
 * hold still counts: the campaign log then offers the first scenario's setup right away.
 */
export function opensWithPrologue(definition: CampaignDefinition): boolean {
  return definition.interludes?.some((interlude) => follows(interlude, undefined)) ?? false;
}

/**
 * The campaign log changes of `interlude` read against `log`. `answers` are the players' picks
 * for its `decide` steps, in the order the guide asks them: a later question may depend on an
 * earlier answer, so the proposal stops at the first `decide` step without a valid answer and
 * asks it. Then, as for a resolution, the players confirm or edit the changes, picking an option
 * for each choice, and `applyInterlude` writes them. A change for an investigator after the one
 * that eliminates them is left out (`withoutChangesForEliminated`). Throws
 * `storyConditionMismatch` when a `when` step asks a record of another kind than the log
 * holds, a mistake in the campaign's data.
 */
export function proposeInterlude(
  log: CampaignLog,
  interlude: InterludeDefinition,
  answers: readonly number[],
): StepProposal {
  const proposal = proposeSteps(logReader(log), interlude.steps, answers);
  if (proposal.kind === 'question') return proposal;
  return { kind: 'changes', changes: withoutChangesForEliminated(log, proposal.changes) };
}

/**
 * `proposeInterlude` step by step, for the app to walk the players through an interlude in the
 * guide's order, each question and change right after the story section that leads to it
 * (`GuideSection.step`): the changes of the steps walked so far, where each top-level step ends
 * in them, and the question that stops the walk, if one does. Its changes are
 * `proposeInterlude`'s once every question is answered, and the changes before a question are
 * the ones it will keep, as no step reads a later answer. Throws as `proposeInterlude`.
 */
export function walkInterlude(
  log: CampaignLog,
  interlude: InterludeDefinition,
  answers: readonly number[],
): StepWalk {
  const walk = walkSteps(logReader(log), interlude.steps, answers);
  const changes = withoutChangesForEliminated(log, walk.changes);
  // Leaving out changes only looks back, so the changes up to a step lose what they lose alone.
  const stepEnds = walk.stepEnds.map(
    (end) => withoutChangesForEliminated(log, walk.changes.slice(0, end)).length,
  );
  return { ...walk, changes, stepEnds };
}

/**
 * Writes a confirmed interlude to the campaign log in one step: the commands the players
 * confirmed (`proposeInterlude`, edited as they like), then `CompleteInterlude`, then for a skip
 * (`skipsTo`) `AdvanceScenario` past the scenario it skips. Either every
 * command applies or the first rejection is thrown. Rejects an interlude that does not follow the
 * last played scenario, one whose `when` does not hold, or one of a campaign that is over (`interludeNotDue`, as `findDueInterlude`); every entry's cause is the interlude.
 */
export function applyInterlude(
  ctx: CampaignContext,
  log: CampaignLog,
  interlude: InterludeDefinition,
  confirmed: readonly CampaignCommand[],
): CampaignExecuteResult {
  if (
    log.result !== undefined ||
    log.playedScenarios.at(-1)?.replayed === true ||
    !follows(interlude, log.playedScenarios.at(-1)?.scenarioId) ||
    !conditionHolds(interlude, log)
  )
    throw new CampaignCommandRejected({ code: 'interludeNotDue', interludeId: interlude.id });
  const complete: CampaignCommand = { type: 'CompleteInterlude', interludeId: interlude.id };
  const skip: CampaignCommand[] =
    interlude.skipsTo === undefined
      ? []
      : [{ type: 'AdvanceScenario', outcome: { kind: 'resolution', id: interlude.skipsTo } }];
  const cause = { kind: 'interlude', interludeId: interlude.id } as const;
  return executeCommands(ctx, log, [...confirmed, complete, ...skip], cause);
}

/** Whether `interlude` comes right after `last`, the last played scenario (none: a prologue). */
function follows(interlude: InterludeDefinition, last: ScenarioId | undefined): boolean {
  const { afterScenario } = interlude;
  if (afterScenario === undefined || last === undefined) return afterScenario === last;
  return typeof afterScenario === 'string' ? afterScenario === last : afterScenario.includes(last);
}

/**
 * Whether `condition` holds for the campaign `log` as an interlude's steps read it: the app asks
 * it to pick the guide's story sections an interlude reads ("If Ichtaca is in the dark, read
 * Silent Journey"), before anything of the interlude is written. Throws
 * `storyConditionMismatch` for a story condition on a record of another kind.
 */
export function interludeConditionHolds(log: CampaignLog, condition: LogCondition): boolean {
  return logReader(log).holds(condition);
}

/** Whether the log meets `interlude`'s `when`, as both the due check and the write ask. */
function conditionHolds(interlude: InterludeDefinition, log: CampaignLog): boolean {
  return interlude.when === undefined || logReader(log).holds(interlude.when);
}

/** Whether `investigator` is one `target` names: they carry the supply, or carry none of it. */
function carriesAsTargeted(investigator: CampaignInvestigator, target: SupplyTarget): boolean {
  return 'carrying' in target
    ? suppliesOf(investigator, target.carrying) > 0
    : suppliesOf(investigator, target.lacking) === 0;
}

/**
 * The campaign `log` as interlude steps read it. A story condition on a record of another kind
 * than the log holds is a mistake in the campaign's data (`storyConditionMismatch`).
 */
function logReader(log: CampaignLog): StepReader<'log'> {
  return {
    holds: (condition) => {
      // A killed or insane investigator's player keeps the seat until they pick a newcomer or
      // leave the campaign (Rules Reference, "Campaign Play"), so every seat counts; a replaced
      // one has left `investigators`.
      const facts = {
        story: log.story,
        playerCount: log.investigators.length,
        difficulty: log.difficulty,
        chaosBag: log.chaosBag,
        investigators: log.investigators,
        playedScenarios: log.playedScenarios,
      };
      const holds = logConditionHolds(facts, condition);
      const mismatch = holds === undefined ? mismatchedStory(facts, condition) : undefined;
      if (mismatch !== undefined)
        throw new CampaignCommandRejected({
          code: 'storyConditionMismatch',
          key: mismatch.key,
          condition: mismatch.kind,
        });
      return holds === true;
    },
    targets: (to) =>
      log.investigators
        .filter((investigator) => investigator.fate === 'alive')
        .filter((investigator) => to === 'each' || carriesAsTargeted(investigator, to))
        .map((investigator) => investigator.code),
    tableXp: () => ({ victory: [], perCard: 0 }),
    // An interlude has no `replay` step: it has no scenario to play again.
    outcome: () => undefined,
    // An interlude has no `recordNames` step, so it never names a card.
    cardName: (code) => code,
    teamSize: () => log.investigators.length,
    // An interlude has no `addVengeance` step, as it has no victory display.
    vengeance: () => 0,
    // An interlude has no `recordTokensOn` or `recordCopies` step either: it has no table.
    tokensOn: () => undefined,
    copiesAtLarge: () => 0,
    storyCount: (key) => countRecord(log.story[key]),
    storyNames: (key) => listRecord(log.story[key]),
    carried: (code, supply) => {
      const member = findInvestigator(log, code);
      return member ? suppliesOf(member, supply) : 0;
    },
  };
}
