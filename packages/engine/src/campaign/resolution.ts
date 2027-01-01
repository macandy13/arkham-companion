import { assertNever, withoutFirst } from '@arkham/util';
import { conditionHolds, countOnTable } from '../abilities';
import { cardStats, type EngineContext } from '../cards';
import { isInPlay } from '../doom';
import type { InvestigatorCode, ResolutionId } from '../ids';
import { matchesCard, type CardFilter } from '../lookup';
import type {
  CardInstance,
  ChaosBagChange,
  ChaosToken,
  GameState,
  Investigator,
  TokenKind,
} from '../state';
import { vengeancePoints, victoryPointCards } from '../victory';
import type { CampaignCommand } from './campaign_commands';
import {
  changeTrauma,
  findCurrentScenarioId,
  countRecord,
  listRecord,
  findInvestigator,
  suppliesOf,
  findTraumaFate,
  type CampaignLog,
  type ScenarioOutcome,
  type TraumaKind,
} from './campaign_log';
import {
  command,
  proposeSteps,
  type CampaignStep,
  type ProposedChange,
  type StepProposal,
  type StepReader,
  type StepTarget,
} from './campaign_step';
import { CampaignCommandRejected } from './campaign_rejection';
import {
  executeCommands,
  type CampaignContext,
  type CampaignExecuteResult,
} from './handle_campaign';

/** One step of a resolution: a `CampaignStep` read from the game that just ended. */
export type ResolutionStep = CampaignStep<'game'>;

/** A scenario's resolutions, on `ScenarioDefinition.resolutions`. */
export interface ScenarioResolutions {
  /** The steps of each resolution, by the id `ScenarioEnded` records (`GameMeta.resolution`), e.g. `R1`. */
  readonly byId: Readonly<Partial<Record<ResolutionId, readonly ResolutionStep[]>>>;
  /** "If no resolution was reached": every investigator resigned or was defeated. */
  readonly none: readonly ResolutionStep[];
}

/** The ids of the resolutions `resolutions` defines (`byId`), in the guide's order. */
export function resolutionIds(resolutions: ScenarioResolutions): ResolutionId[] {
  return Object.keys(resolutions.byId) as ResolutionId[];
}

/**
 * The campaign log changes for an ended game: the story records the players wrote during it
 * (`storyRecordedInGame`), the supplies recorded or crossed off (`supplyChangesInGame`) and the trauma suffered in it without a defeat (`traumaSufferedInGame`), the steps of the resolution it ended with (or of "no resolution"), then, in a campaign game, the chaos bag changes a card
 * made for the rest of the campaign (`GameState.chaosBagChanges`), then 1 physical trauma for each
 * investigator defeated by damage, 1 mental trauma for each defeated by
 * horror, and the trauma a card effect named for its defeat (Rules
 * Reference, "Trauma"), or the death of one a card effect killed ("… is killed"). The defeat trauma comes last so that a
 * defeat which kills an investigator doesn't block the experience the
 * resolution awards them first. Someone the resolution kills, drives insane or
 * gives trauma up to their limit gets no further change. A defeat that reached
 * both health and sanity at once proposes a choice between 1 physical and 1
 * mental trauma, which the player makes (Rules Reference, "Trauma"). `outcome`
 * is the resolution the players read: the one the game ended with
 * (`gameOutcome`) unless the table played it differently and picked another;
 * the defeats are the game's either way. Undefined while the game is still
 * running, or for a resolution id the scenario doesn't define. Throws for a resolution that asks
 * the players something (a `decide` step): read that one with `askResolution`.
 */
export function proposeResolution(
  ctx: EngineContext,
  game: GameState,
  resolutions: ScenarioResolutions,
  outcome: ScenarioOutcome = gameOutcome(game),
): ProposedChange[] | undefined {
  const proposal = askResolution(ctx, game, resolutions, outcome, []);
  if (proposal?.kind === 'question')
    throw new Error(
      `Resolution ${outcomeLabel(outcome)} asks ${proposal.question.questionKey}: use askResolution`,
    );
  return proposal && [...proposal.changes];
}

/**
 * `proposeResolution` for a resolution that may ask the players something: `answers` are their
 * picks for its `decide` steps so far, in the guide's order, and the proposal stops at the first
 * one without an answer and asks it, as an interlude does (`proposeInterlude`), since a later
 * question or the changes can hang on an earlier answer. Union and Disillusion's Resolution 1 asks
 * whether Carl Sanford is good, and the answer decides the end of the campaign. Undefined in the
 * same cases as `proposeResolution`.
 */
export function askResolution(
  ctx: EngineContext,
  game: GameState,
  resolutions: ScenarioResolutions,
  outcome: ScenarioOutcome,
  answers: readonly number[],
): StepProposal | undefined {
  if (game.meta.ended !== true) return undefined;
  const steps = outcome.kind === 'noResolution' ? resolutions.none : resolutions.byId[outcome.id];
  if (steps === undefined) return undefined;
  const proposal = proposeSteps(gameReader(ctx, game, outcome), steps, answers);
  if (proposal.kind === 'question') return proposal;
  const { changes } = proposal;
  // "Do not record anything else in your Campaign Log except for any trauma suffered": a replay
  // keeps nothing else the game wrote, only its trauma and the resolution's own steps.
  const replays = changes.some(
    (change) => change.kind === 'command' && change.command.type === 'ReplayScenario',
  );
  const all: ProposedChange[] = [
    ...(replays ? [] : [...storyRecordedInGame(game), ...suppliesChangedInGame(game)]),
    ...traumaSufferedInGame(game),
    // The game's lasting bag changes come before the resolution's steps: they happened first,
    // and a step may take out a token the game put in (Children of Blood's blood tokens).
    ...(game.campaign && !replays ? chaosBagCommands(game.chaosBagChanges) : []),
    ...changes,
    ...game.investigators.flatMap(defeatConsequences),
  ];
  return {
    kind: 'changes',
    changes: withoutChangesForEliminated(
      game.campaign,
      withoutChangesForStandIns(
        ctx.scenario?.standIns,
        game.campaign ? withoutRemovalsOfMissingTokens(game.campaign.chaosBag, all) : all,
      ),
    ),
  };
}

/** `R1`, or `none` for no resolution, naming `outcome` in an error. */
function outcomeLabel(outcome: ScenarioOutcome): string {
  return outcome.kind === 'noResolution' ? 'none' : outcome.id;
}

/**
 * `changes` without each `RemoveChaosToken` of a token the campaign's bag won't hold by then,
 * walking `logBag` through the changes in order. Removing a token that isn't there takes nothing
 * (River of Blood's Resolution 2 removes a blood token that an Easy or Standard bag may lack), and
 * the campaign would reject the command. A choice is left alone: the players pick it.
 */
function withoutRemovalsOfMissingTokens(
  logBag: readonly ChaosToken[],
  changes: readonly ProposedChange[],
): ProposedChange[] {
  let bag = logBag;
  return changes.filter((change) => {
    if (change.kind !== 'command') return true;
    const { command: proposed } = change;
    if (proposed.type === 'AddChaosToken') bag = [...bag, proposed.token];
    if (proposed.type !== 'RemoveChaosToken') return true;
    if (!bag.includes(proposed.token)) return false;
    bag = withoutFirst(bag, proposed.token);
    return true;
  });
}

/**
 * The story records the players wrote during `game` (`RecordCampaignStory`), as `RecordStory`
 * commands with the values the game's copy of the log holds at its end. They come first: the
 * resolution's own steps read that copy already, so a later step builds on them.
 */
function storyRecordedInGame(game: GameState): ProposedChange[] {
  const story = game.campaign?.story ?? {};
  return (game.storyRecordedInGame ?? []).flatMap((key) => {
    const value = story[key];
    return value === undefined ? [] : [command({ type: 'RecordStory', key, value })];
  });
}

/**
 * The supplies recorded and crossed off during `game` (`RecordSupply`, `CrossOffSupply`), in order,
 * first for the reason the story records are.
 */
function suppliesChangedInGame(game: GameState): ProposedChange[] {
  return (game.supplyChangesInGame ?? []).map(({ code, supply, crossedOff }) =>
    command({ type: crossedOff ? 'UseSupplies' : 'GainSupplies', code, supply, count: 1 }),
  );
}

/** The trauma investigators suffered during `game` without a defeat (`SufferTrauma`), in order. */
function traumaSufferedInGame(game: GameState): ProposedChange[] {
  return (game.traumaSufferedInGame ?? []).map(({ code, trauma }) =>
    command({ type: 'AddTrauma', code, kind: trauma, amount: 1 }),
  );
}

/**
 * `changes` without those that name an investigator, when the scenario was played by stand-ins
 * (`ScenarioDefinition.standIns`): they play one scenario for the players and leave the campaign
 * with no XP, trauma, fate or story card, also a stand-in who is on the team as well. Only the
 * log's records, the chaos bag and by-hand steps stay.
 */
function withoutChangesForStandIns(
  standIns: readonly InvestigatorCode[] | undefined,
  changes: readonly ProposedChange[],
): ProposedChange[] {
  if (!standIns) return [...changes];
  return changes.filter((change) => {
    switch (change.kind) {
      case 'command':
        return !('code' in change.command);
      case 'choice':
        return change.options.every((option) => !('code' in option));
      case 'byHand':
        return true;
      case 'supplyShop':
        return false;
      default:
        return assertNever(change);
    }
  });
}

/** The investigators a campaign command names: its `code`, or each of a group's `uses`. */
function codesOf(command: CampaignCommand): InvestigatorCode[] {
  if (command.type === 'UseGroupSupplies') return command.uses.map(({ code }) => code);
  return 'code' in command ? [command.code] : [];
}

/**
 * `changes` without those for an investigator after the change that eliminates them: being
 * killed or driven insane by the resolution, or trauma that reaches their health or sanity on
 * the campaign log (Rules Reference, "Trauma"). The campaign rejects any later command for
 * them, so the proposal confirmed unchanged would fail as a whole; and being eliminated
 * outweighs the defeat trauma that follows. A choice keeps the options that name nobody eliminated
 * ("any one investigator" is one of the others then) and goes once none is left. A standalone game
 * has no log, so only its resolution's `MarkKilled`/`MarkInsane` eliminate. `proposeInterlude`
 * filters its changes the same way.
 */
export function withoutChangesForEliminated(
  log: CampaignLog | undefined,
  changes: readonly ProposedChange[],
): ProposedChange[] {
  const team = new Map(log?.investigators.map((investigator) => [investigator.code, investigator]));
  const eliminated = new Set<InvestigatorCode>();
  const spares = (option: CampaignCommand) => !codesOf(option).some((code) => eliminated.has(code));
  return changes.flatMap((change): ProposedChange[] => {
    if (change.kind === 'choice') {
      const options = change.options.filter(spares);
      return options.length > 0 ? [{ ...change, options }] : [];
    }
    if (change.kind === 'supplyShop') return eliminated.has(change.code) ? [] : [change];
    if (change.kind !== 'command' || !('code' in change.command)) return [change];
    const { command } = change;
    if (eliminated.has(command.code)) return [];
    if (
      command.type === 'MarkKilled' ||
      command.type === 'MarkInsane' ||
      command.type === 'MarkDevoured'
    )
      eliminated.add(command.code);
    const investigator = team.get(command.code);
    if (command.type === 'AddTrauma' && investigator !== undefined) {
      const traumatised = changeTrauma(investigator, command.kind, command.amount);
      team.set(command.code, traumatised);
      if (findTraumaFate(traumatised, command.kind) !== undefined) eliminated.add(command.code);
    }
    return [change];
  });
}

/**
 * Writes a confirmed resolution to the campaign log in one step: the
 * commands the players confirmed (`proposeResolution`, edited as they
 * like), then `AdvanceScenario` with `outcome`, the resolution they read (the
 * game's own unless they picked another; it must be one the scenario defines,
 * since the log records it as given), or nothing more when they confirmed a `ReplayScenario`,
 * which keeps the scenario the one to play next. Either every command
 * applies or the first rejection is thrown and the log stays as it was. Also
 * rejects a game that is still running (`scenarioNotEnded`) or that belongs
 * to another scenario than the campaign's current one (`notCurrentScenario`).
 * Every entry is the resolution's doing (`CampaignChangeCause`), the defeats' trauma included:
 * the players confirmed it, but the campaign guide wrote it.
 */
export function applyResolution(
  ctx: CampaignContext,
  log: CampaignLog,
  game: GameState,
  confirmed: readonly CampaignCommand[],
  outcome: ScenarioOutcome = gameOutcome(game),
): CampaignExecuteResult {
  if (game.meta.ended !== true) throw new CampaignCommandRejected({ code: 'scenarioNotEnded' });
  const current = findCurrentScenarioId(log);
  if (game.meta.scenarioId !== current)
    throw new CampaignCommandRejected({
      code: 'notCurrentScenario',
      scenarioId: game.meta.scenarioId,
      current,
    });
  // A confirmed replay takes the place of moving on: the scenario stays the one to play next.
  const replays = confirmed.some((each) => each.type === 'ReplayScenario');
  const advance: CampaignCommand[] = replays ? [] : [{ type: 'AdvanceScenario', outcome }];
  const cause = { kind: 'resolution', scenarioId: current, outcome } as const;
  return executeCommands(ctx, log, [...confirmed, ...advance], cause);
}

/**
 * The campaign commands of a proposal, without its by-hand steps: what
 * `applyResolution` takes when the players confirm it unchanged. A choice
 * they leave unchanged takes its first option (physical trauma for a defeat
 * by both), so no proposed trauma is lost.
 */
export function proposedCommands(changes: readonly ProposedChange[]): CampaignCommand[] {
  return changes.flatMap((change) => {
    switch (change.kind) {
      case 'command':
        return [change.command];
      case 'choice':
        return change.options.slice(0, 1);
      // A shop left as it is buys nothing: the points are lost.
      case 'byHand':
      case 'supplyShop':
        return [];
      default:
        return assertNever(change);
    }
  });
}

/** The resolution an ended `game` reached (`ScenarioEnded`), or "no resolution". */
export function gameOutcome(game: GameState): ScenarioOutcome {
  return game.meta.resolution === undefined
    ? { kind: 'noResolution' }
    : { kind: 'resolution', id: game.meta.resolution };
}

/** The ended `game` as resolution steps read it; conditions outside any timing window. */
function gameReader(
  ctx: EngineContext,
  game: GameState,
  outcome: ScenarioOutcome,
): StepReader<'game'> {
  return {
    outcome: () => outcome,
    holds: (condition) => conditionHolds(ctx, game, condition, undefined),
    targets: (to) => targetInvestigators(game, to).map((investigator) => investigator.code),
    tableXp: (step) => ({
      victory: step.victoryDisplay ? victoryPointCards(ctx, game) : [],
      perCard: step.perCardIn === undefined ? 0 : countOnTable(ctx, game, step.perCardIn),
    }),
    cardName: (code) => cardStats(ctx.cards, code).name,
    teamSize: () => game.investigators.length,
    vengeance: () => vengeancePoints(ctx, game),
    tokensOn: (card, token) => tokensOnCardAtLarge(ctx, game, card, token),
    copiesAtLarge: (card) => cardsAtLarge(ctx, game, card).length,
    storyCount: (key) => countRecord(game.campaign?.story[key]),
    storyNames: (key) => listRecord(game.campaign?.story[key]),
    // The game's copy of the log, which the players' records during the game have changed.
    carried: (code, supply) => {
      const member = game.campaign && findInvestigator(game.campaign, code);
      return member ? suppliesOf(member, supply) : 0;
    },
  };
}

/**
 * The `token`s on the card `filter` names in play, set aside or in the pursuit area in the ended
 * `game` (the Harbinger of Valusia, still alive while it is there); `undefined` when it is
 * elsewhere.
 */
function tokensOnCardAtLarge(
  ctx: EngineContext,
  game: GameState,
  filter: CardFilter,
  token: TokenKind,
): number | undefined {
  const card = Object.values(game.cards).find(
    (each) =>
      (each.zone.kind === 'setAside' || each.zone.kind === 'pursuit' || isInPlay(game, each)) &&
      matchesCard(ctx, game, each, filter),
  );
  return card === undefined ? undefined : (card.tokens[token] ?? 0);
}

/**
 * The cards `filter` names in play or set aside in the ended `game`: "the total number of Brood
 * of Yog-Sothoth still in play or set aside" escaped into the wild, while those in the victory
 * display or removed from the game at setup did not.
 */
function cardsAtLarge(ctx: EngineContext, game: GameState, filter: CardFilter): CardInstance[] {
  return Object.values(game.cards).filter(
    (each) =>
      (each.zone.kind === 'setAside' || isInPlay(game, each)) &&
      matchesCard(ctx, game, each, filter),
  );
}

function targetInvestigators(game: GameState, target: StepTarget): Investigator[] {
  switch (target) {
    case 'each':
      return game.investigators;
    case 'lead':
      return game.investigators.filter((inv) => inv.id === game.meta.leadInvestigator);
    case 'notResigned':
      return game.investigators.filter((inv) => inv.status !== 'resigned');
    case 'resigned':
      return game.investigators.filter((inv) => inv.status === 'resigned');
    case 'defeated':
      return game.investigators.filter((inv) => inv.status === 'defeated');
    default:
      return assertNever(target);
  }
}

/**
 * The chaos bag changes made in the game for the rest of the campaign, as campaign commands on
 * the log's bag. A removal of a token the bag doesn't hold (one the scenario's setup or a change
 * for the scenario only put in) is dropped afterwards (`withoutRemovalsOfMissingTokens`).
 */
function chaosBagCommands(changes: readonly ChaosBagChange[]): ProposedChange[] {
  return changes.map(({ token, change }) =>
    command({ type: change === 'add' ? 'AddChaosToken' : 'RemoveChaosToken', token }),
  );
}

function defeatConsequences(investigator: Investigator): ProposedChange[] {
  const { defeat } = investigator;
  if (investigator.status === 'defeated' && defeat?.cause === 'cardEffect' && defeat.killed)
    return [command({ type: 'MarkKilled', code: investigator.code })];
  const kinds = defeatTraumaKinds(investigator);
  const options = kinds.map((kind): CampaignCommand => ({
    type: 'AddTrauma',
    code: investigator.code,
    kind,
    amount: 1,
  }));
  if (options.length > 1) return [{ kind: 'choice', options }];
  return options.map(command);
}

/** The trauma kinds a defeat may cost; the player picks one when there are several. */
function defeatTraumaKinds(investigator: Investigator): TraumaKind[] {
  const { defeat } = investigator;
  if (investigator.status !== 'defeated' || defeat === undefined) return [];
  switch (defeat.cause) {
    case 'damage':
      return ['physical'];
    case 'horror':
      return ['mental'];
    case 'damageAndHorror':
      return ['physical', 'mental'];
    case 'cardEffect':
      return defeat.trauma === undefined ? [] : [defeat.trauma];
    default:
      return assertNever(defeat);
  }
}
