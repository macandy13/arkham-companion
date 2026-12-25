import { duplicates } from '@arkham/util';
import type { CardDb } from '../cards';
import type {
  AdvanceScenario,
  PlayNextScenario,
  ReplayScenario,
  CampaignCommand,
  RecordStory,
  RemoveChaosToken,
  StartCampaign,
} from './campaign_commands';
import type { CampaignEvent } from './campaign_events';
import { CAMPAIGN_PLAYER_CAUSE, type CampaignChangeCause } from './campaign_notices';
import { MAX_TEAM_SIZE, storyRecordProblem } from './campaign_invariants';
import { findCurrentScenarioId, isStarted, type CampaignLog } from './campaign_log';
import { replayEvents } from './campaign_reducer';
import { CampaignCommandRejected } from './campaign_rejection';
import {
  handleAddTrauma,
  handleAwardXp,
  handleEarnCard,
  handleGainSupplies,
  handleUseSupplies,
  handleUseGroupSupplies,
  handleMarkFate,
  handleJoinCampaign,
  handleLeaveCampaign,
  handleReplaceInvestigator,
  handleSpendXp,
  newCampaignInvestigator,
} from './handle_campaign_investigator';
import { handleAdjustCampaign } from './handle_campaign_adjustment';

/**
 * The static data campaign commands are handled against, the campaign
 * counterpart of the game's `EngineContext`: commands name investigators by
 * code, and the handlers look up their printed stats here.
 */
export interface CampaignContext {
  readonly cards: CardDb;
}

/**
 * Validates a campaign command against the log and returns the resulting
 * events; the campaign counterpart of the game's `handle`. Throws
 * `CampaignCommandRejected` for an invalid command. Pure: the same context, log
 * and command always yield the same events. Campaign commands trigger no
 * follow-ups, so unlike a game command one command is exactly its own events.
 */
export function handleCommand(
  ctx: CampaignContext,
  log: CampaignLog,
  command: CampaignCommand,
): CampaignEvent[] {
  if (command.type === 'StartCampaign') return handleStartCampaign(ctx, log, command);
  if (!isStarted(log)) throw new CampaignCommandRejected({ code: 'campaignNotStarted' });
  switch (command.type) {
    case 'RecordStory':
      return handleRecordStory(log, command);
    case 'AddChaosToken':
      return [{ type: 'ChaosTokenAdded', token: command.token }];
    case 'RemoveChaosToken':
      return handleRemoveChaosToken(log, command);
    case 'AwardXp':
      return handleAwardXp(log, command);
    case 'SpendXp':
      return handleSpendXp(log, command);
    case 'AddTrauma':
      return handleAddTrauma(log, command);
    case 'MarkKilled':
      return handleMarkFate(log, command.code, 'killed');
    case 'MarkInsane':
      return handleMarkFate(log, command.code, 'insane');
    case 'MarkDevoured':
      return handleMarkFate(log, command.code, 'devoured');
    case 'EarnCard':
      return handleEarnCard(log, command);
    case 'GainSupplies':
      return handleGainSupplies(log, command);
    case 'UseSupplies':
      return handleUseSupplies(log, command);
    case 'UseGroupSupplies':
      return handleUseGroupSupplies(log, command);
    case 'ReplaceInvestigator':
      return handleReplaceInvestigator(ctx, log, command);
    case 'LeaveCampaign':
      return handleLeaveCampaign(log, command);
    case 'JoinCampaign':
      return handleJoinCampaign(ctx, log, command);
    case 'AdvanceScenario':
      return handleAdvanceScenario(log, command);
    case 'PlayNextScenario':
      return handlePlayNextScenario(log, command);
    case 'ReplayScenario':
      return handleReplayScenario(log, command);
    case 'CompleteInterlude':
      if (log.playedInterludes.includes(command.interludeId))
        throw new CampaignCommandRejected({
          code: 'interludeAlreadyPlayed',
          interludeId: command.interludeId,
        });
      return [{ type: 'InterludePlayed', interludeId: command.interludeId }];
    case 'EndCampaign':
      return [{ type: 'CampaignEnded', result: command.result }];
    case 'AdjustCampaign':
      return handleAdjustCampaign(log, command);
  }
}

/** Outcome of one campaign command: the events to persist and the log after them. */
export interface CampaignExecuteResult {
  log: CampaignLog;
  events: CampaignEvent[];
  /** Why each of `events` was written, at the same index. */
  causes: CampaignChangeCause[];
}

/**
 * Runs a campaign command end to end (`handleCommand`, then the reducer),
 * like the game's `execute`, its events written for `cause` (the players, unless a resolution
 * writes them). Throws `CampaignCommandRejected`.
 */
export function executeCommand(
  ctx: CampaignContext,
  log: CampaignLog,
  command: CampaignCommand,
  cause: CampaignChangeCause = CAMPAIGN_PLAYER_CAUSE,
): CampaignExecuteResult {
  const events = handleCommand(ctx, log, command);
  return { log: replayEvents(events, log), events, causes: events.map(() => cause) };
}

/**
 * Runs campaign commands one after the other (`executeCommand`), each on the log the ones before
 * left: the events of all of them and the log after the last. Throws `CampaignCommandRejected` at
 * the first refused one, so the caller stores either all of them or none.
 */
export function executeCommands(
  ctx: CampaignContext,
  log: CampaignLog,
  commands: readonly CampaignCommand[],
  cause: CampaignChangeCause = CAMPAIGN_PLAYER_CAUSE,
): CampaignExecuteResult {
  return commands.reduce<CampaignExecuteResult>(
    (result, command) => {
      const next = executeCommand(ctx, result.log, command, cause);
      return {
        log: next.log,
        events: [...result.events, ...next.events],
        causes: [...result.causes, ...next.causes],
      };
    },
    { log, events: [], causes: [] },
  );
}

function handleStartCampaign(
  ctx: CampaignContext,
  log: CampaignLog,
  command: StartCampaign,
): CampaignEvent[] {
  if (isStarted(log)) throw new CampaignCommandRejected({ code: 'campaignAlreadyStarted' });
  const count = command.investigators.length;
  if (count < 1 || count > MAX_TEAM_SIZE)
    throw new CampaignCommandRejected({ code: 'invalidTeamSize', count });
  const [repeated] = duplicates(command.investigators);
  if (repeated !== undefined)
    throw new CampaignCommandRejected({
      code: 'duplicateInvestigator',
      investigatorCode: repeated,
    });
  if (command.scenarioIds.length === 0) throw new CampaignCommandRejected({ code: 'noScenarios' });
  return [
    {
      type: 'CampaignStarted',
      campaignId: command.campaignId,
      definitionId: command.definitionId,
      difficulty: command.difficulty,
      investigators: command.investigators.map((code) => newCampaignInvestigator(ctx.cards, code)),
      chaosBag: command.chaosBag,
      scenarioIds: command.scenarioIds,
    },
  ];
}

function handleRecordStory(log: CampaignLog, command: RecordStory): CampaignEvent[] {
  const { key, value } = command;
  switch (storyRecordProblem(log, key, value)) {
    case 'invalidStoryKey':
      throw new CampaignCommandRejected({ code: 'invalidStoryKey', key });
    case 'invalidStoryValue':
      throw new CampaignCommandRejected({ code: 'invalidStoryValue', key });
    case 'storyKindMismatch':
      throw new CampaignCommandRejected({
        code: 'storyKindMismatch',
        key,
        recorded: log.story[key]!.kind,
        given: value.kind,
      });
    case undefined:
      return [{ type: 'StoryRecorded', key, value }];
  }
}

function handleRemoveChaosToken(log: CampaignLog, command: RemoveChaosToken): CampaignEvent[] {
  if (!log.chaosBag.includes(command.token))
    throw new CampaignCommandRejected({ code: 'chaosTokenNotInBag', token: command.token });
  return [{ type: 'ChaosTokenRemoved', token: command.token }];
}

function handleReplayScenario(log: CampaignLog, command: ReplayScenario): CampaignEvent[] {
  const scenarioId = findCurrentScenarioId(log);
  if (scenarioId === undefined) throw new CampaignCommandRejected({ code: 'campaignComplete' });
  return [{ type: 'ScenarioPlayed', scenarioId, outcome: command.outcome, replayed: true }];
}

function handlePlayNextScenario(log: CampaignLog, command: PlayNextScenario): CampaignEvent[] {
  const { scenarioId } = command;
  const reached = log.scenarioIds.slice(0, log.position);
  const ahead = log.scenarioIds.slice(log.position);
  if (!ahead.includes(scenarioId))
    throw new CampaignCommandRejected({ code: 'scenarioNotAhead', scenarioId });
  if (ahead[0] === scenarioId) return [];
  const scenarioIds = [...reached, scenarioId, ...ahead.filter((id) => id !== scenarioId)];
  return [{ type: 'ScenarioOrderChanged', scenarioIds }];
}

function handleAdvanceScenario(log: CampaignLog, command: AdvanceScenario): CampaignEvent[] {
  const scenarioId = findCurrentScenarioId(log);
  if (scenarioId === undefined) throw new CampaignCommandRejected({ code: 'campaignComplete' });
  return [
    { type: 'ScenarioPlayed', scenarioId, outcome: command.outcome },
    { type: 'ScenarioPositionChanged', position: log.position + 1 },
  ];
}
