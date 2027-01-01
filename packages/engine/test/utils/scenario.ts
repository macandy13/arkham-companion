import {
  cardCode,
  cardStats,
  scenarioId,
  CommandRejected,
  PlayTable,
  apply,
  scenario,
  emptyState,
  execute,
  zoneKey,
  type CardCode,
  type CardDb,
  type Command,
  type InstanceId,
  type Decision,
  type Difficulty,
  type EngineContext,
  type Event,
  type GameState,
  type Rejection,
  type ScenarioContext,
  type ScenarioDefinition,
  type StandaloneSetupOptions,
  type Zone,
} from '../../src/index';
import { requireCard, theOnlyCopy } from '../../src/lookup';
import { investigatorSeats } from './investigators';

/**
 * A scenario definition with no agendas, acts, chaos tokens, reference
 * effects or setup steps; tests pass only the parts they exercise.
 */
export function makeDefinition(overrides: Partial<ScenarioDefinition> = {}): ScenarioDefinition {
  return {
    id: scenarioId('test'),
    chaosBag: { easy: [], standard: [], hard: [], expert: [] },
    reference: { easyStandard: {}, hardExpert: {} },
    referenceCode: cardCode('reference_card'),
    agendaDeck: [],
    actDeck: [],
    setup: [],
    ...overrides,
  };
}

/** Setup options seating the first standard investigator, on standard difficulty with seed 1. */
export function makeSetupOptions(
  overrides: Partial<StandaloneSetupOptions> = {},
): StandaloneSetupOptions {
  return { difficulty: 'standard', seed: 1, investigators: investigatorSeats(1), ...overrides };
}

/** What `startScenario` varies; everything else uses `makeSetupOptions` defaults. */
export interface StartOptions {
  playerCount?: number;
  seed?: number;
  difficulty?: Difficulty;
  /** Answers to setup questions the scenario asks (`SetupOptions.choices`), over the first options. */
  choices?: Readonly<Record<string, string>>;
}

/**
 * The state after compiling and starting `ctx.scenario` with the first `playerCount` standard
 * investigators, each setup question answered as `choices` says or else with its first option, as
 * the app's setup screen starts.
 */
export function startScenario(
  ctx: ScenarioContext,
  { playerCount = 1, seed = 1, difficulty = 'standard', choices }: StartOptions = {},
): GameState {
  const firstAnswers = Object.fromEntries(
    scenario
      .setupChoicesOf(ctx.scenario.setup)
      .map((question) => [question.key, question.options[0]?.key ?? '']),
  );
  const options = makeSetupOptions({
    difficulty,
    seed,
    investigators: investigatorSeats(playerCount),
    choices: { ...firstAnswers, ...choices },
  });
  return execute(ctx, emptyState(), scenario.compileSetup(ctx, options)).state;
}

/** Executes commands from `state`, returning the final state and all events. */
export function runFrom(
  ctx: EngineContext,
  state: GameState,
  commands: readonly Command[],
): { state: GameState; events: Event[] } {
  let current = state;
  const events: Event[] = [];
  for (const command of commands) {
    const result = execute(ctx, current, command);
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

/** The state after executing commands from `state`; for tests that need only the outcome, not the events. */
export function stateAfter(
  ctx: EngineContext,
  state: GameState,
  ...commands: Command[]
): GameState {
  return runFrom(ctx, state, commands).state;
}

/** The game once `setup` (a compiled setup) has run and the players have done each step it leaves them by hand. */
export function afterSetup(ctx: EngineContext, setup: Command): GameState {
  const table = PlayTable.from(ctx, setup);
  table.doSetupByHand();
  return table.state;
}

/**
 * `state` with each pending decision answered with its first option, until none is left: for a
 * test whose result doesn't hang on those answers (who gets an asset when everyone stands alike).
 */
export function withDecisionsAnswered(ctx: EngineContext, state: GameState): GameState {
  const asked = state.pending[0];
  const option = asked?.options[0];
  if (asked === undefined || option === undefined) return state;
  return withDecisionsAnswered(
    ctx,
    stateAfter(ctx, state, { type: 'ResolveDecision', decisionId: asked.id, optionId: option.id }),
  );
}

/** The structured rejection `command` causes in `state` (fails the test if it is accepted). */
export function rejectionFrom(ctx: EngineContext, state: GameState, command: Command): Rejection {
  return rejectionOf(() => execute(ctx, state, command));
}

/** Executes commands from an empty state, returning the final state and all events. */
export function run(
  ctx: EngineContext,
  commands: readonly Command[],
): { state: GameState; events: Event[] } {
  return runFrom(ctx, emptyState(), commands);
}

/**
 * The id of the only copy of `code` in the game (`theOnlyCopy`), for a scenario test naming a card
 * its setup placed; fails the test when there is none or several.
 */
export function onlyCopyOf(state: GameState, code: CardCode): InstanceId {
  const id = theOnlyCopy(state, code);
  if (id === undefined) throw new Error(`no single copy of ${code} in the game`);
  return id;
}

/** Card codes in a zone, top first. */
export function codesIn(state: GameState, zone: Zone): CardCode[] {
  return (state.order[zoneKey(zone)] ?? []).map((id) => requireCard(state.cards, id).code);
}

/** The printed names of the cards in a zone, top first, as the scenario's card data `cards` has them. */
export function namesIn(cards: CardDb, state: GameState, zone: Zone): string[] {
  return codesIn(state, zone).map((code) => cardStats(cards, code).name);
}

/** How many of `names` (as `namesIn` lists a zone) are `name`: the copies of one card in a zone. */
export function copiesOf(names: readonly string[], name: string): number {
  return names.filter((each) => each === name).length;
}

/** The structured rejection `fn` throws (fails the test if it does not throw one). */
export function rejectionOf(fn: () => unknown): Rejection {
  try {
    fn();
  } catch (e) {
    if (e instanceof CommandRejected) return e.rejection;
    throw e;
  }
  throw new Error('expected CommandRejected');
}

/**
 * `state` with `decisions` pending at once, as two attacks of opportunity
 * are. Built from events, because no command asks two unrelated questions
 * at once.
 */
export function withPendingDecisions(state: GameState, ...decisions: Decision[]): GameState {
  return decisions.reduce(
    (built, decision) => apply(built, { type: 'DecisionRequested', decision }),
    state,
  );
}
