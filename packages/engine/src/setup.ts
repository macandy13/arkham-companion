import { assertNever, drawWithoutReplacement, duplicates, unique } from '@arkham/util';
import {
  countRecord,
  findCurrentScenarioId,
  findInvestigator,
  listRecord,
  logConditionAnswer,
  type LogFacts,
  type CampaignLog,
  type StoryCondition,
} from './campaign/campaign_log';
import {
  cardStats,
  resolveAmount,
  type EngineContext,
  type ScenarioContext,
  type TokenAmount,
} from './cards';
import { DECK_NUMBERS, type StartScenario, type StartingInvestigator } from './commands';
import { type CardCode, type InvestigatorCode, type InvestigatorId, type ScenarioId } from './ids';
import { investigatorCard, type InvestigatorCard } from './investigator_cards';
import { CommandRejected } from './rejection';
import { nextInt, seedRng } from './rng';
import type { ScenarioDefinition } from './scenario';
import type { Difficulty } from './state';
import { type Zone } from './zone';
import { withTokenDelta } from './tokens';
import {
  type AddMapStep,
  type ChooseStep,
  type LoggedCount,
  type MapLocation,
  type PlacingStep,
  type SetupChoiceOption,
  type SetupStep,
  type SpawnAtRandomStep,
  type SpawnStep,
  type VictoryDisplayStep,
} from './setup_steps';
import {
  type DraftCard,
  type SetupDraft,
  type SetupEnv,
  applyStep,
  isCodeList,
  newId,
  targetId,
  usedCopies,
  withRevealClues,
} from './setup_draft';

/** Mixed into the setup seed for the location picks (`withPickedLocations`). */
const VERSION_PICK_STREAM = 0x5e7c9;

/** Mixed into the setup seed for the `ShuffleStep`s. */
const SHUFFLE_STREAM = 0x5a007;

/** Mixed into the setup seed for the `OneAtRandomStep` picks. */
const STEP_PICK_STREAM = 0x0a7e5;

/** Resources every investigator starts a scenario with (rules reference, "Setup"). */
const STARTING_RESOURCES = 5;

/**
 * One seat at the table: which investigator card plays and the ID it has in
 * this game. The caller picks the ID because the engine generates none.
 */
export interface InvestigatorSeat {
  readonly id: InvestigatorId;
  readonly code: InvestigatorCode;
}

/** The choices every setup takes, standalone or in a campaign. */
interface SeatedSetupOptions {
  seed: number;
  /**
   * In seat order; the first one is the lead investigator. `compileSetup`
   * takes their printed stats from the `EngineContext`'s `CardDb`.
   */
  investigators: readonly InvestigatorSeat[];
  /**
   * The option key the players picked for each setup question (`ChooseStep.key`), every one the
   * setup asks (`setupChoicesOf`).
   */
  choices?: Readonly<Record<string, string>>;
  /**
   * Players play the game at the app's table (`GameMeta.atTable`), as every game the app starts
   * does: each reverse side is read before the next card becomes current, the upkeep draw is
   * confirmed before the resources, and a drawn enemy waits on its page before it spawns. Left out,
   * nothing waits for them, as the play tester's bot expects.
   */
  atTable?: true;
}

/** A standalone scenario: the players pick the difficulty, and the bag is the scenario's for it. */
export interface StandaloneSetupOptions extends SeatedSetupOptions {
  difficulty: Difficulty;
  campaign?: undefined;
}

/**
 * A scenario of a campaign: the difficulty, the chaos bag and each
 * investigator's trauma come from the log, and the seats must be its team.
 */
export interface CampaignSetupOptions extends SeatedSetupOptions {
  campaign: CampaignLog;
  // Absent so a caller cannot pick a difficulty the log disagrees with.
  difficulty?: undefined;
}

/** What the players choose when starting a scenario; input to `compileSetup`. */
export type SetupOptions = StandaloneSetupOptions | CampaignSetupOptions;

/**
 * Compiles the scenario definition in `ctx.scenario` into the `StartScenario`
 * command that sets it up. Pure: card data comes from `ctx`, and shuffling the encounter deck is
 * left to `handle` (seeded by `options.seed`), so the same inputs always
 * produce the same command. Throws `CommandRejected` for scenario data errors.
 * Locations that start revealed get their clues, as revealing would place them.
 */
export function compileSetup(ctx: ScenarioContext, options: SetupOptions): StartScenario {
  const def = ctx.scenario;
  const log = options.campaign;
  if (log) checkNextScenario(log, def.id);
  if (def.standIns) checkStandIns(def.standIns, options.investigators, log);
  else if (log) checkCampaignSeats(log, options.investigators);
  const playerCount = options.investigators.length;
  const difficulty = log ? log.difficulty : options.difficulty;
  const steps = withPickedLocations(
    placingSteps(
      def.setup,
      {
        facts: setupFacts(def, { campaign: log, difficulty, playerCount }),
        choices: options.choices ?? {},
        pick: seededPicker(options.seed ^ STEP_PICK_STREAM),
      },
      (code) => cardStats(ctx.cards, code).name,
    ),
    options.seed,
  );
  const env: SetupEnv = {
    ctx,
    playerCount,
    investigators: options.investigators.map(({ id }) => id),
    difficulty,
    usedCopies: usedCopies(def, steps),
    pick: seededPicker(options.seed ^ SHUFFLE_STREAM),
  };
  const initial: SetupDraft = {
    maps: {},
    cards: [
      ...deckCards(def.agendaDeck, { kind: 'agendaDeck' }),
      ...deckCards(def.actDeck, { kind: 'actDeck' }),
      ...furtherDeckCards(def.furtherAgendaDecks, 'agendaDeck'),
      ...furtherDeckCards(def.furtherActDecks, 'actDeck'),
    ],
    investigatorLocations: {},
    chaosTokens: [],
    campaignChaosTokens: [],
    campaignChaosTokensRemoved: [],
    records: [],
    investigatorClues: 0,
    keys: [],
    faceDownKeys: [],
    keysOn: [],
    keysTakenByChoice: [],
    revealedInPlay: [],
    barriers: [],
    counters: [],
    byHand: [],
  };
  const draft = steps.reduce((state, step) => applyStep(state, step, env), initial);
  return {
    type: 'StartScenario',
    scenarioId: def.id,
    difficulty,
    seed: options.seed,
    investigators: options.investigators.map((seat, index) => {
      const location = draft.investigatorLocations[seat.id];
      const vehicle = draft.investigatorVehicles?.[seat.id];
      return {
        ...withTokenDelta(
          withTrauma(
            startingInvestigator(ctx, seat, index, def.investigatorBody),
            def.standIns ? undefined : log,
          ),
          'clue',
          draft.investigatorClues,
        ),
        ...(location === undefined ? {} : { locationId: location }),
        ...(vehicle && { vehicle }),
      };
    }),
    maps: draft.maps,
    cards: draft.cards.map((card) => withRevealClues(card, env)),
    chaosBag: [...(log ? log.chaosBag : def.chaosBag[difficulty]), ...draft.chaosTokens],
    ...(log ? { campaign: log } : {}),
    ...(options.atTable && { atTable: true }),
    ...(!log && def.standaloneWithoutSupplies && { withoutSupplies: true }),
    ...(draft.campaignChaosTokens.length > 0 && { campaignChaosTokens: draft.campaignChaosTokens }),
    ...(draft.campaignChaosTokensRemoved.length > 0 && {
      campaignChaosTokensRemoved: draft.campaignChaosTokensRemoved,
    }),
    ...(draft.records.length > 0 && { records: draft.records }),
    ...(draft.keys.length > 0 && { keys: draft.keys }),
    ...(draft.revealedInPlay.length > 0 && { revealInPlay: draft.revealedInPlay }),
    ...(draft.faceDownKeys.length > 0 && { faceDownKeys: draft.faceDownKeys }),
    ...(draft.keysTakenByChoice.length > 0 && { keysTakenByChoice: draft.keysTakenByChoice }),
    ...(draft.keysOn.length > 0 && {
      keysOn: draft.keysOn.map(({ key, on }) => ({
        key,
        on: targetId(
          draft.cards.filter((card) => card.zone.kind === 'location'),
          on,
        ),
      })),
    }),
    ...(draft.barriers.length > 0 && {
      barriers: draft.barriers.map(({ between: [a, b], count }) => {
        const locations = draft.cards.filter((card) => card.zone.kind === 'location');
        return { between: [targetId(locations, a), targetId(locations, b)] as const, count };
      }),
    }),
    ...(draft.counters.length > 0 && { counters: draft.counters }),
    ...(draft.byHand.length > 0 && { byHand: draft.byHand }),
  };
}

/** Rejects a campaign setup for another scenario than the log's next one. */
function checkNextScenario(log: CampaignLog, scenarioId: ScenarioId): void {
  const next = findCurrentScenarioId(log);
  if (scenarioId !== next)
    throw new CommandRejected({ code: 'notNextCampaignScenario', scenarioId, next });
}

/**
 * Rejects a campaign setup whose seats are not exactly the log's team, or that seats a killed or
 * insane investigator, who must be replaced first (`ReplaceInvestigator`).
 * Every team member plays: a player who sits out leaves the campaign
 * between scenarios (Rules Reference, "Joining or Leaving a Campaign").
 */
function checkCampaignSeats(log: CampaignLog, seats: readonly InvestigatorSeat[]): void {
  for (const { code } of seats) {
    const member = findInvestigator(log, code);
    if (!member) throw new CommandRejected({ code: 'notOnCampaignTeam', investigatorCode: code });
    if (member.fate !== 'alive')
      throw new CommandRejected({
        code: 'investigatorNeedsReplacement',
        investigatorCode: code,
        fate: member.fate,
      });
  }
  const unseated = log.investigators.find(({ code }) => !seats.some((seat) => seat.code === code));
  if (unseated)
    throw new CommandRejected({ code: 'campaignMemberNotSeated', investigatorCode: unseated.code });
}

/**
 * Rejects a setup of a scenario played by stand-ins that seats another investigator or one of
 * them twice, and in a campaign one with another number of stand-ins than the team has players
 * (each player picks one). Stand-ins start without the team's trauma.
 */
function checkStandIns(
  standIns: readonly InvestigatorCode[],
  seats: readonly InvestigatorSeat[],
  log: CampaignLog | undefined,
): void {
  const codes = seats.map(({ code }) => code);
  const wrong = codes.find((code) => !standIns.includes(code)) ?? duplicates(codes)[0];
  if (wrong !== undefined)
    throw new CommandRejected({ code: 'notAStandIn', investigatorCode: wrong });
  if (!log) return;
  if (seats.length !== log.investigators.length)
    throw new CommandRejected({
      code: 'standInsForTeam',
      seats: seats.length,
      team: log.investigators.length,
    });
}

/** The investigator starting with damage for their physical trauma and horror for their mental trauma. */
function withTrauma(
  investigator: StartingInvestigator,
  log: CampaignLog | undefined,
): StartingInvestigator {
  const member = log && findInvestigator(log, investigator.code);
  if (!member) return investigator;
  return {
    ...investigator,
    tokens: withTokenDelta(
      withTokenDelta(investigator, 'damage', member.physicalTrauma),
      'horror',
      member.mentalTrauma,
    ).tokens,
  };
}

/**
 * The investigator in `seat` as printed on their card, before any damage, horror or clues; in the
 * `body` card's health, sanity and skills when the scenario names one
 * (`ScenarioDefinition.investigatorBody`).
 */
function startingInvestigator(
  ctx: EngineContext,
  { id, code }: InvestigatorSeat,
  seat: number,
  body?: InvestigatorCode,
): StartingInvestigator {
  const card = investigatorCard(ctx.cards, code);
  if (!card) throw new CommandRejected({ code: 'unknownInvestigatorCard', investigatorCode: code });
  const stats = body === undefined ? card : bodyCard(ctx, body);
  return {
    id,
    code,
    ...(body === undefined ? {} : { body }),
    name: card.name,
    seat,
    health: stats.health,
    sanity: stats.sanity,
    tokens: { resource: STARTING_RESOURCES },
    skills: stats.skills,
    ...(card.imageSrc === undefined ? {} : { imageSrc: card.imageSrc }),
    status: 'active',
  };
}

/** The investigator card `body` a scenario seats everyone in (`ScenarioDefinition.investigatorBody`). */
function bodyCard(ctx: EngineContext, body: InvestigatorCode): InvestigatorCard {
  const card = investigatorCard(ctx.cards, body);
  if (!card) throw new CommandRejected({ code: 'unknownInvestigatorCard', investigatorCode: body });
  return card;
}

/** Starting cards for an agenda or act deck, in deck order. */
function deckCards(codes: readonly CardCode[], zone: Zone): DraftCard[] {
  // Agendas and acts are double-sided; face up means side "a" is showing.
  return codes.map((code, i) => ({ id: newId(code, codes.slice(0, i)), code, zone, faceUp: true }));
}

/** The cards of the further decks of `kind` (`ScenarioDefinition.furtherAgendaDecks`), deck 2 first. */
function furtherDeckCards(
  decks: readonly (readonly CardCode[])[] | undefined,
  kind: 'agendaDeck' | 'actDeck',
): DraftCard[] {
  return (decks ?? []).flatMap((codes, index) => {
    const number = DECK_NUMBERS[index];
    if (number === undefined) throw new RangeError(`at most ${DECK_NUMBERS.length} further decks`);
    return deckCards(codes, { kind, number });
  });
}

/**
 * A campaign log entry a setup reads (a `WhenStep` on a `story` condition) and the steps it takes for the log, which
 * the setup preview shows the players ("The Ghoul Priest is still out there → he is shuffled
 * into the encounter deck"). Produced by `storyReadsOfSetup`.
 */
export interface StoryRead {
  readonly condition: StoryCondition;
  /** Whether the log answers the condition with yes; an entry it lacks answers as `storyHolds`. */
  readonly holds: boolean;
  /** The step's `then` steps when it holds, else its `otherwise` steps (none if it has none). */
  readonly steps: readonly SetupStep[];
}

/**
 * Each campaign log entry `setup` reads, in setup order, as `log` answers it: the reads nested in
 * a step taken are listed after it, and those of steps the setup skips for the team's size or the
 * difficulty are left out. A `OneAtRandomStep` is picked by the seed, so its reads are left out too.
 * Throws `CommandRejected` like `compileSetup` when an entry has another kind than the read.
 */
export function storyReadsOfSetup(
  setup: readonly SetupStep[],
  log: CampaignLog,
): readonly StoryRead[] {
  return setup.flatMap((step): readonly StoryRead[] => {
    switch (step.kind) {
      case 'when': {
        const { condition } = step;
        const holds = logConditionAnswer(
          {
            story: log.story,
            playerCount: log.investigators.length,
            difficulty: log.difficulty,
            chaosBag: log.chaosBag,
            investigators: log.investigators,
            playedScenarios: log.playedScenarios,
          },
          condition,
        );
        const steps = holds ? step.then : (step.otherwise ?? []);
        // Only story conditions read a log entry to show; the team's size, the difficulty, the bag
        // and the supplies are shown elsewhere.
        const read =
          condition.kind === 'story' ? [{ condition: condition.story, holds, steps }] : [];
        return [...read, ...storyReadsOfSetup(steps, log)];
      }
      // Which option a oneAtRandom step takes depends on the seed, not the log, and a choose
      // step's on the players' pick, so the preview can't name it before setup.
      case 'oneAtRandom':
      case 'choose':
      case 'addMap':
      case 'setAside':
      case 'victoryDisplay':
      case 'buildEncounterDeck':
      case 'shuffleIntoEncounterDeck':
      case 'scenarioDeck':
      case 'shuffle':
      case 'replaceDeckCard':
      case 'attach':
      case 'dealBeneath':
      case 'placeTokens':
      case 'flood':
      case 'placeBarriers':
      case 'spawn':
      case 'nextToDeck':
      case 'moveInvestigators':
      case 'dealInFront':
      case 'spawnAtRandom':
      case 'investigatorsStartWith':
      case 'addChaosTokens':
      case 'removeChaosTokens':
      case 'record':
      case 'setAsideKeys':
      case 'startCounter':
      case 'removeFromGame':
      case 'byHand':
        return [];
      default:
        return assertNever(step);
    }
  });
}

/** What decides which conditional, chosen and random steps apply. */
interface StepPicks {
  readonly facts: LogFacts;
  /** The players' pick per setup question (`SetupOptions.choices`). */
  readonly choices: Readonly<Record<string, string>>;
  /** A random whole number below `bound`, from the setup's seed. */
  readonly pick: (bound: number) => number;
}

/**
 * The codes a `VictoryDisplayStep` puts into the victory display when `story` is the log: its
 * codes as they are, or with `listedIn` each code once per entry of that list naming its card
 * (`cardName`), none if no entry does. Setup and the next-scenario preview both read it here.
 */
export function victoryDisplayCodes(
  step: VictoryDisplayStep,
  story: CampaignLog['story'],
  cardName: (code: CardCode) => string,
): readonly CardCode[] {
  if (step.listedIn === undefined) return step.codes;
  const entries = listRecord(story[step.listedIn]);
  return unique(step.codes).flatMap((code) =>
    entries.filter((entry) => entry === cardName(code)).map(() => code),
  );
}

/**
 * Draws whole numbers below a bound from one seeded RNG stream, one after another. Each setup
 * pick takes a stream of its own, so the picks don't repeat the first draws of the game's RNG,
 * which `StartScenario` seeds with the same seed to shuffle the encounter deck.
 */
function seededPicker(seed: number): (bound: number) => number {
  let rng = seedRng(seed);
  return (bound) => {
    const [value, next] = nextInt(rng, bound);
    rng = next;
    return value;
  };
}

/**
 * The steps that apply, in order, with each `WhenStep`, `ChooseStep` and
 * `OneAtRandomStep` replaced by the steps it picks. A `record` step's record is read by the
 * `when` steps after it, as the guide's introduction records before the setup reads the log.
 */
function placingSteps(
  steps: readonly SetupStep[],
  picks: StepPicks,
  cardName: (code: CardCode) => string,
): readonly PlacingStep[] {
  const placed: PlacingStep[] = [];
  let facts = picks.facts;
  const walk = (list: readonly SetupStep[]): void => {
    for (const step of list) {
      switch (step.kind) {
        case 'when':
          walk(logConditionAnswer(facts, step.condition) ? step.then : (step.otherwise ?? []));
          break;
        case 'choose':
          walk(chosenOption(step, picks.choices).steps);
          break;
        case 'oneAtRandom':
          walk(step.options[picks.pick(step.options.length)] ?? []);
          break;
        case 'spawnAtRandom':
          placed.push(...randomSpawns(step, picks));
          break;
        case 'record':
          facts = { ...facts, story: { ...facts.story, [step.key]: step.value } };
          placed.push(step);
          break;
        case 'victoryDisplay':
          placed.push({
            kind: 'victoryDisplay',
            codes: victoryDisplayCodes(step, facts.story, cardName),
          });
          break;
        case 'placeTokens':
          placed.push({ ...step, amount: tokensPlaced(step.amount, facts.story) });
          break;
        default:
          placed.push(step);
      }
    }
  };
  walk(steps);
  return placed;
}

/**
 * The tokens a `PlaceTokensStep` places when `story` is the log: its amount, or the number the
 * count record a `LoggedCount` names holds. Setup and the next-scenario preview both read it here.
 */
export function tokensPlaced(
  amount: TokenAmount | LoggedCount,
  story: CampaignLog['story'],
): TokenAmount {
  return typeof amount === 'object' && 'loggedCount' in amount
    ? countRecord(story[amount.loggedCount])
    : amount;
}

/** The option of `step` the players picked; rejects a setup without a pick or with an unknown one. */
function chosenOption(
  step: ChooseStep,
  choices: Readonly<Record<string, string>>,
): SetupChoiceOption {
  const picked = choices[step.key];
  const option = step.options.find(({ key }) => key === picked);
  if (!option)
    throw new CommandRejected({
      code: 'setupChoiceMissing',
      question: step.key,
      options: step.options.map(({ key }) => key),
    });
  return option;
}

/**
 * What the players have told the setup so far, for `setupChoicesOf` to leave out the questions it
 * won't ask: the log's facts (the campaign's, or a standalone game's empty story) and the answers
 * picked, a question without one counting as answered with its first option, as the start screen
 * shows it.
 */
export interface SetupAsked {
  readonly facts: LogFacts;
  readonly choices: Readonly<Record<string, string>>;
}

/**
 * The setup questions `setup` asks the players before the game starts (`ChooseStep`), in setup
 * order. Without `asked`, every one, nested ones included: those under a `when` step and those in
 * the options of another question. With it, only those the setup reaches: a `when` takes the
 * branch the facts answer (with the records of the `record` steps before it) and a question's
 * nested ones are those of the option picked ("If the investigators gave custody of the relic to
 * Harlan Earnstone … decide"). Every option of a `oneAtRandom` step counts, as the seed picks.
 */
export function setupChoicesOf(
  setup: readonly SetupStep[],
  asked?: SetupAsked,
): readonly ChooseStep[] {
  const questions: ChooseStep[] = [];
  let facts = asked?.facts;
  const walk = (list: readonly SetupStep[]): void => {
    for (const step of list) {
      switch (step.kind) {
        case 'choose': {
          questions.push(step);
          const picked =
            step.options.find(({ key }) => key === asked?.choices[step.key]) ?? step.options[0];
          if (!asked) step.options.forEach((option) => walk(option.steps));
          else if (picked) walk(picked.steps);
          break;
        }
        case 'when':
          if (!facts) {
            walk(step.then);
            walk(step.otherwise ?? []);
          } else
            walk(logConditionAnswer(facts, step.condition) ? step.then : (step.otherwise ?? []));
          break;
        case 'oneAtRandom':
          step.options.forEach(walk);
          break;
        case 'record':
          if (facts) facts = { ...facts, story: { ...facts.story, [step.key]: step.value } };
          break;
        case 'addMap':
        case 'setAside':
        case 'victoryDisplay':
        case 'buildEncounterDeck':
        case 'shuffleIntoEncounterDeck':
        case 'scenarioDeck':
        case 'shuffle':
        case 'replaceDeckCard':
        case 'attach':
        case 'dealBeneath':
        case 'dealInFront':
        case 'placeTokens':
        case 'flood':
        case 'placeBarriers':
        case 'spawn':
        case 'nextToDeck':
        case 'moveInvestigators':
        case 'spawnAtRandom':
        case 'investigatorsStartWith':
        case 'addChaosTokens':
        case 'removeChaosTokens':
        case 'setAsideKeys':
        case 'startCounter':
        case 'removeFromGame':
        case 'byHand':
          break;
        default:
          assertNever(step);
      }
    }
  };
  walk(setup);
  return questions;
}

/**
 * The facts a setup's `when` steps read: the campaign log's, or for a standalone game an empty
 * story, no team and the scenario's bag on `difficulty`. `compileSetup` reads the same, so the
 * start screen asks the questions the setup will.
 */
export function setupFacts(
  def: ScenarioDefinition,
  start: {
    readonly campaign?: CampaignLog;
    readonly difficulty: Difficulty;
    readonly playerCount: number;
  },
): LogFacts {
  const log = start.campaign;
  const difficulty = log ? log.difficulty : start.difficulty;
  return {
    story: log?.story ?? {},
    playerCount: start.playerCount,
    difficulty,
    chaosBag: log ? log.chaosBag : def.chaosBag[difficulty],
    investigators: log?.investigators ?? [],
    playedScenarios: log?.playedScenarios ?? [],
  };
}

/** One `SpawnStep` for each enemy a `SpawnAtRandomStep` picks, at the location picked for it. */
function randomSpawns(step: SpawnAtRandomStep, picks: StepPicks): readonly SpawnStep[] {
  const count = resolveAmount(step.count, picks.facts.playerCount);
  if (count > step.codes.length || count > step.at.length)
    throw new CommandRejected({
      code: 'setupSpawnMismatch',
      count,
      cards: step.codes.length,
      locations: step.at.length,
    });
  const codes = drawWithoutReplacement(step.codes, count, picks.pick).drawn;
  const locations = drawWithoutReplacement(step.at, count, picks.pick).drawn;
  return codes.flatMap((code, index) => {
    const at = locations[index];
    const tokens = step.tokens?.[code];
    // `at` is never undefined after the count check; the type only can't tell.
    return at === undefined ? [] : [{ kind: 'spawn', code, at, ...(tokens ? { tokens } : {}) }];
  });
}

/**
 * The steps with their random locations picked with `seed`: one version of each location that
 * has `versions`, every step that names the location by its `code` naming the picked version
 * instead, and each map's `atRandom` locations put among its locations, followed by a `setAside`
 * step for the ones not picked when its `rest` says so.
 */
function withPickedLocations(steps: readonly PlacingStep[], seed: number): readonly PlacingStep[] {
  const pick = seededPicker(seed ^ VERSION_PICK_STREAM);
  const picks = new Map<CardCode, CardCode>();
  for (const location of steps.flatMap((step) => (step.kind === 'addMap' ? step.locations : []))) {
    if (!location.versions) continue;
    const choices = [location.code, ...location.versions];
    picks.set(location.code, choices[pick(choices.length)] ?? location.code);
  }
  const picked = (code: CardCode) => picks.get(code) ?? code;
  return steps.flatMap((step): readonly PlacingStep[] => {
    if (step.kind !== 'addMap') return [renamed(step, picked)];
    const { map, left } = withRandomLocations(step, pick);
    const setAside: readonly PlacingStep[] =
      step.atRandom?.rest === 'setAside' && left.length > 0
        ? [{ kind: 'setAside', codes: left }]
        : [];
    return [renamed(map, picked), ...setAside];
  });
}

/**
 * The map step with its `atRandom` locations picked and placed in their cells, and without the
 * connections to the ones not picked, which `left` names. One kept set aside (`rest`) connects
 * only by its printed symbols once a card puts it into play: the left-out locations are only set
 * aside after the map step, so a declared connection to one would name a card no step has placed.
 */
function withRandomLocations(
  step: AddMapStep,
  pick: (bound: number) => number,
): { map: AddMapStep; left: readonly CardCode[] } {
  const { atRandom, ...map } = step;
  if (!atRandom) return { map: step, left: [] };
  const { drawn, left } = drawWithoutReplacement(atRandom.codes, atRandom.cells.length, pick);
  const placed: MapLocation[] = drawn.map((code, index) => ({ code, at: atRandom.cells[index]! }));
  const leftOut = new Set(left);
  return {
    map: {
      ...map,
      locations: [...step.locations, ...placed],
      ...(step.connections && {
        connections: step.connections.filter(
          (connection) => !leftOut.has(connection.from) && !leftOut.has(connection.to),
        ),
      }),
    },
    left,
  };
}

/** The step with every location it names by code renamed by `picked`. */
function renamed(step: PlacingStep, picked: (code: CardCode) => CardCode): PlacingStep {
  switch (step.kind) {
    case 'addMap':
      return {
        ...step,
        locations: step.locations.map((location) => ({ ...location, code: picked(location.code) })),
        ...(step.connections && {
          connections: step.connections.map((connection) => ({
            ...connection,
            from: picked(connection.from),
            to: picked(connection.to),
          })),
        }),
      };
    case 'placeTokens':
      return { ...step, target: picked(step.target) };
    case 'flood':
      return { ...step, codes: step.codes.map(picked) };
    case 'placeBarriers':
      return {
        ...step,
        barriers: step.barriers.map(({ between: [a, b], count }) => ({
          between: [picked(a), picked(b)] as const,
          count,
        })),
      };
    case 'spawn':
      return typeof step.at === 'string' ? { ...step, at: picked(step.at) } : step;
    case 'moveInvestigators':
      return typeof step.to === 'string' ? { ...step, to: picked(step.to) } : step;
    case 'dealBeneath':
      return {
        ...step,
        beneath: isCodeList(step.beneath)
          ? step.beneath.map(picked)
          : { eachLocationExcept: step.beneath.eachLocationExcept.map(picked) },
      };
    case 'setAside':
    case 'victoryDisplay':
    case 'buildEncounterDeck':
    case 'shuffleIntoEncounterDeck':
    case 'scenarioDeck':
    case 'shuffle':
    case 'replaceDeckCard':
    case 'dealInFront':
    case 'investigatorsStartWith':
    case 'addChaosTokens':
    case 'removeChaosTokens':
    case 'record':
    case 'setAsideKeys':
    case 'startCounter':
    case 'removeFromGame':
    case 'byHand':
    case 'nextToDeck':
      return step;
    case 'attach':
      return { ...step, to: picked(step.to) };
  }
}
