import type { ReminderTrigger } from './reminders_due';
import type { Barriers } from './barriers';
import type { FloodLevel } from './flood';
import type { Key, KeyPlace } from './keys';
import type { LastingModifier } from './lasting_modifiers';
import type { AbilityUse } from './usage_limits';
import type { TakenAction } from './action_costs';
import type { LastingRestriction } from './restrictions';
import type { Reminder } from './reminders';
import type { AbilityEffect, OpenedWindow } from './abilities';
import type { CampaignLog, TraumaKind } from './campaign/campaign_log';
import type { ChangeCause } from './change_cause';
import type {
  Advance,
  Command,
  CommandType,
  DrawCards,
  GiveKeys,
  DrawCard,
  EngageEnemy,
  GainResources,
  Investigate,
  MoveInvestigator,
  PlayCard,
  UseCardAction,
  DeckNumber,
  ResolveEffect,
} from './commands';
import {
  scenarioId,
  type CardCode,
  type CardImagePath,
  type DecisionId,
  type InstanceId,
  type InvestigatorCode,
  type InvestigatorId,
  type MapId,
  type ScenarioId,
  type ResolutionId,
  type CounterName,
  type OptionId,
  type SupplyId,
} from './ids';
import type { Defeat, EncounterCardDrawn } from './events';
import type { GameMap, GridCell, LastingConnection } from './map';
import type { RngState } from './rng';
import type { ScenarioDeck, Zone, ZoneKey } from './zone';

/**
 * One named counter on the scenario card (`GameState.counters`, `BoardView.scenarioCounters`):
 * the name the players gave it and its count, never below 0, as it counts tokens.
 */
export interface ScenarioCounter {
  readonly name: CounterName;
  readonly value: number;
}

/** The count of the counter `name` (`GameState.counters`), or undefined when the game keeps none. */
export function counterValue(state: GameState, name: CounterName): number | undefined {
  return state.counters?.find((counter) => counter.name === name)?.value;
}

/**
 * One card, investigator or set-aside key picked at random (`PickAtRandom`, `ResolveAtRandom`, a
 * `MoveKey` of a `RandomKey`; `GameMeta.lastRandomPick`).
 */
export type RandomPick = { card: InstanceId } | { investigator: InvestigatorId } | { key: Key };

/**
 * The game's latest random pick (`GameMeta.lastRandomPick`): what was picked and how many picks
 * the game has made so far, so the screen tells a new pick of the same card from the last one.
 */
export interface LastRandomPick {
  pick: RandomPick;
  sequence: number;
}

/**
 * Kinds of tokens a card instance or an investigator holds. An investigator's doom is the doom on
 * their player cards, which the app does not model, so the players keep it on the investigator.
 * A breach is In the Clutches of Chaos's (`SCENARIO_TOKEN_KINDS`): the players use resource tokens
 * for it, but it counts apart from the resources a card holds, so it is a kind of its own.
 */
export type TokenKind = 'doom' | 'clue' | 'damage' | 'horror' | 'resource' | 'breach';
/** The two kinds of wounds an investigator takes and heals ("heal 3 damage", "heal 1 horror"). */
export type WoundKind = 'damage' | 'horror';
/** All token kinds, e.g. for iterating in the UI or in tests. */
export const TOKEN_KINDS: readonly TokenKind[] = [
  'doom',
  'clue',
  'damage',
  'horror',
  'resource',
  'breach',
];
/**
 * The token kinds only some scenarios use, which a scenario names in
 * `ScenarioDefinition.scenarioTokens`: the screen offers to place them only there.
 */
export type ScenarioTokenKind = Extract<TokenKind, 'breach'>;
/** Every `ScenarioTokenKind`. */
const SCENARIO_TOKEN_KINDS: readonly ScenarioTokenKind[] = ['breach'];

/** Whether `kind` is one of the token kinds only some scenarios use (`SCENARIO_TOKEN_KINDS`). */
export function isScenarioTokenKind(kind: TokenKind): kind is ScenarioTokenKind {
  return (SCENARIO_TOKEN_KINDS as readonly TokenKind[]).includes(kind);
}

/**
 * One physical card on the table (architecture "Game state"). Multiple copies of the same
 * card are separate instances sharing a `code`; the card's static data
 * (name, text, stats) is looked up by `code` in the `CardDb` of the `EngineContext`.
 */
export interface CardInstance {
  id: InstanceId;
  /** ArkhamDB card code, e.g. '12106'. */
  code: CardCode;
  zone: Zone;
  /** Unrevealed/revealed or front/back. */
  faceUp: boolean;
  exhausted: boolean;
  tokens: Partial<Record<TokenKind, number>>;
  /** Scenario-specific markers. */
  flags: Record<string, unknown>;
  /**
   * The drawn card gained surge while it resolved ("False Lead gains
   * surge", `SurgeGained`). It stays when the revelation moves the card
   * (into a threat area, say) and is cleared when the card is drawn again,
   * so it always belongs to the card's latest draw.
   */
  gainedSurge?: true;
  /**
   * The uses of the card's action abilities that count towards their limits
   * (`CardAction.limit`), oldest first. Recorded by `CardActionUsed`.
   */
  actionUses?: readonly CardActionUse[];
  /**
   * The uses of the card's triggered abilities (forced and reactions) that count towards their
   * limits (`Ability.limit`), oldest first. Recorded by `AbilityUsed`.
   */
  abilityUses?: readonly TriggeredAbilityUse[];
  /**
   * The investigator whose deck the card came from, for a weakness drawn from a player deck
   * (`DrawWeakness`). It resolves like an encounter card but is none: whenever it leaves play it
   * goes back to its owner, out of the scenario (`isPlayerCard`), never to the encounter discard.
   */
  owner?: InvestigatorId;
  /**
   * The investigator a location in play lies in front of (The Witching Hour's "Lost and
   * Separated": "put it into play in front of you", `PutLocationIntoPlay.inFrontOf`). The
   * location is still on its map, connected by its symbols; what "in front of" changes comes from
   * the cards that name it (`ConnectionRule` `inFront`, a `moveInto` restriction `of:
   * 'inFrontOfOthers'`). Kept on the card, not its map, so it leaves with the card when the
   * location leaves play (`moveCard`) and a location put back into play starts in front of no one.
   */
  inFrontOf?: InvestigatorId;
  /**
   * The investigator whose Explore found this location (`Explore`, The Forgotten Age): it waits set
   * aside until the players put it into play, and then that investigator moves to it
   * (`PutLocationIntoPlay`). Any move of the card clears it.
   */
  exploredBy?: InvestigatorId;
  /**
   * The other location the same Explore found (`CardStats.findsTwoWhile`, Forked Path): the explorer
   * chooses between the two once both are in play. Cleared with `exploredBy`.
   */
  exploredAlongside?: InstanceId;
  /**
   * The scenario deck (the exploration deck) a card being drawn came from, for a card that asks
   * (`drawnFrom`). Set as it starts to resolve and cleared as it goes on (`moveCard`).
   */
  drawnFrom?: ScenarioDeck;
  /**
   * The flood token on a location in play (Rules Reference, "Flood Tokens"): partially or fully
   * flooded; absent while it is unflooded. Changed by `FloodLevelChanged`; a location leaving play
   * loses it, as it loses its other tokens.
   */
  flood?: Exclude<FloodLevel, 'unflooded'>;
  /**
   * The investigator the players chose to drive this vehicle (`DriverChosen`, Horror in High Gear's
   * "One investigator in each vehicle must be designated as the driver"); cleared as they leave it
   * (`VehicleLeft`). `driverOf` reads it, and falls back to the first investigator in it.
   */
  driver?: InvestigatorId;
}

/**
 * One use of triggered ability number `ability` of a card (`CardInstance.abilityUses`). A use of an
 * ability with a "Max" limit (`UsageLimit.max`) stays on the card as it leaves play, since it still
 * counts for the other copies.
 */
export interface TriggeredAbilityUse extends AbilityUse {
  ability: number;
  max?: true;
}

/** One use of action number `action` of a card (`CardInstance.actionUses`), for its limit. */
export interface CardActionUse extends AbilityUse {
  action: number;
}

/**
 * Whether an investigator is still in the scenario. `resigned` and `defeated`
 * are permanent for the rest of the scenario.
 */
export type InvestigatorStatus = 'active' | 'resigned' | 'defeated';

/**
 * A player's investigator. The investigator card itself is not a `CardInstance`;
 * cards in their threat area or engaged with them refer to `id` via their `Zone`.
 */
export interface Investigator {
  id: InvestigatorId;
  /** ArkhamDB card code of the investigator card. */
  code: InvestigatorCode;
  /**
   * The investigator card they play this scenario in instead of their own
   * (`ScenarioDefinition.investigatorBody`, Body of a Yithian), whose printed abilities and elder
   * sign apply instead of theirs; absent while they play their own card.
   */
  body?: InvestigatorCode;
  name: string;
  seat: number;
  locationId?: InstanceId;
  /**
   * The vehicle they are in (`CardStats.vehicle`), at their location; absent while they are not in
   * one. Set by `VehicleEntered`, cleared by `VehicleLeft` and by any move of theirs the vehicle
   * doesn't make (`InvestigatorMoved.inVehicle`).
   */
  vehicle?: InstanceId;
  /**
   * The round in which they last used the [fast] ability to enter or leave a vehicle, which "each
   * investigator may perform only once each round" (`EnterVehicle.ability`). Comparing it with
   * `meta.round` needs no reset at the round's end.
   */
  vehicleAbilityRound?: number;
  /**
   * Whether they are captured (A Light in the Fog's Captured!): held at their location, which a
   * card placed them at (Holding Cells), where they "cannot move, fight, or be engaged"
   * (`capturedForbids`) until a card frees them. Set by `InvestigatorCaptured`, cleared by
   * `InvestigatorFreed`; absent while free, so older saves load unchanged.
   */
  captured?: true;
  /** Their printed health, before the cards in play change it (`withModifiedLimits`). */
  health: number;
  /** Their printed sanity, before the cards in play change it. */
  sanity: number;
  /**
   * Their damage, horror, clues and resources, and the doom on their player cards, held like the
   * tokens on a card (`CardInstance.tokens`) so one command moves them (`MoveTokens`) and one event
   * records it (`TokensChanged`). Doom counts towards the doom total like doom on any card in play
   * (`doomInPlay`). A kind they hold none of is left out.
   */
  tokens: Partial<Record<TokenKind, number>>;
  /**
   * Actions the investigator has left this round. A plain counter the players
   * manage (`AdjustActions`): the engine cannot tell an action from a card
   * effect while player cards are not modelled, so it does not count actions
   * itself. Set to `BASE_ACTIONS_PER_TURN` by the scenario start and by
   * upkeep step 4.2 (`ActionsReset`), and to 0 as the investigator's turn ends
   * (`TurnEnded.forfeitedActions`); never negative. There is deliberately no
   * separate count of extra actions: an investigator whose cards grant one
   * more action gets it by the players adjusting this counter after the reset.
   */
  actionsRemaining: number;
  /**
   * The printed skill values of the investigator card, the base of every
   * skill test they take (`skillTestSuggestion`). Fixed for the scenario:
   * changes by cards are modifiers, not edits of these values.
   */
  skills: SkillValues;
  /**
   * Lasting changes to their skills from player cards the app does not model (an ally's +1
   * combat), as the players set them (`ManualAdjust` of kind `skillBoost`): signed, kept until they
   * change them, and added to the printed value in every skill test (`skillTestSuggestion`). A
   * skill without a boost is left out.
   */
  skillBoosts?: Partial<SkillValues>;
  /**
   * How much player cards the app does not model change their hand size (Dr. Mya Badry's +2), as
   * the players set it (`ManualAdjust` of kind `handSize`): signed, added to the printed 8 and the
   * cards' modifiers (`handSize`). Left out at 0.
   */
  handSizeChange?: number;
  /**
   * The picture of their investigator card (`InvestigatorCard.imageSrc`), copied at setup because
   * the investigator cards are not in the card data a resumed game runs with.
   */
  imageSrc?: CardImagePath;
  status: InvestigatorStatus;
  /**
   * What defeated the investigator (`InvestigatorDefeated`), set together
   * with status `defeated`. Kept after the scenario ends because the
   * resolution gives trauma for it (`campaign.proposeResolution`), and damage
   * or horror alone can't tell which came first or whether a card effect did it.
   */
  defeat?: Defeat;
}

/** One value per skill, e.g. an investigator's printed skills. */
export type SkillValues = Readonly<Record<SkillName, number>>;

/**
 * The maps in play. Each `GameMap` owns its locations, their connections and their book layout
 * (see `map.ts`), so a map is set up, changed and drawn as one unit.
 */
export interface Board {
  maps: Record<MapId, GameMap>;
  /**
   * The barriers between pairs of locations (In Too Deep), one entry per pair that has any,
   * changed by `BarriersChanged`. Kept on the board rather than a map, as a connection may join
   * two maps. Absent while there are none.
   */
  barriers?: Barriers[];
}

/** Scenario difficulty; selects the chaos bag and some setup variants. */
export type Difficulty = 'easy' | 'standard' | 'hard' | 'expert';
/** Current game phase; `setup` before the first mythos phase. */
export type Phase = 'setup' | 'mythos' | 'investigation' | 'enemy' | 'upkeep';
/** The phases of a round, every phase but `setup`. */
export type RoundPhase = Exclude<Phase, 'setup'>;
/**
 * The phases of a round in the order they are played (Rules Reference "Phase sequence"), for a
 * phase track; `NextPhase` moves along the same order.
 */
export const ROUND_PHASES: readonly RoundPhase[] = ['mythos', 'investigation', 'enemy', 'upkeep'];

/**
 * The steps of the round the phase assistant runs itself, named for what they
 * do; each comment gives its number in the Rules Reference, Appendix I
 * ("Framework"): 1.x mythos, 2.x investigation,
 * 3.x enemy, 4.x upkeep. The "phase begins"/"phase ends" steps (1.1, 1.5,
 * 2.1, 2.3, 3.1, 3.4, 4.1) are the `PhaseChanged` of `NextPhase`, and the
 * investigation phase's turns (2.2 "next investigator's turn begins", 2.2.1
 * actions, 2.2.2 "turn ends") are the players' `StartTurn`/`EndTurn`, so they
 * are not steps here. Player cards are not modelled, so the players handle
 * their part themselves: counting their actions during the turn (2.2.1,
 * `AdjustActions`), readying their cards (4.3), drawing 1 card (4.4) and
 * checking hand size (4.5).
 */
export type PhaseStepId =
  /** 1.2 Mythos: place 1 doom on the current agenda. */
  | 'placeDoom'
  /** 1.3 Mythos: check the doom threshold (the only regular moment the agenda advances). */
  | 'checkDoomThreshold'
  /** 1.4 Mythos: each investigator draws 1 encounter card (one step each, in player order). */
  | 'drawEncounterCard'
  /** 3.2 Enemy: hunter enemies move. */
  | 'huntersMove'
  /** 3.3 Enemy: each investigator, in player order, resolves the attacks of engaged enemies. */
  | 'enemiesAttack'
  /** 4.2 Upkeep: reset each investigator's remaining actions (`ActionsReset`). */
  | 'resetActions'
  /**
   * 4.3 Upkeep: ready each exhausted card in play the app tracks (enemies, story assets); the
   * players ready their own cards at the table.
   */
  | 'readyExhausted'
  /**
   * 4.4 Upkeep: each investigator draws 1 card (`DrawCards`, which the players carry out) and
   * gains 1 resource.
   */
  | 'drawAndGain'
  /** 4.6 Upkeep: the upkeep phase and the round end (`whenRoundEnds`, then `RoundEnded`, `roundEnds`). */
  | 'endRound';

/** One enemy attack that step 3.3 still has to resolve (`DealEnemyAttack` of kind `enemyPhase`). */
export interface DueAttack {
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * One outstanding step of the current phase (the phase assistant's cursor,
 * `GameMeta.steps`), identified by a readable name (`PhaseStepId`).
 * Entering a phase lists its steps; `NextPhase` runs them in order and stops
 * when one leaves a decision pending, so the next `NextPhase` resumes with the
 * step after it. Steps are data in the state rather than a position in code so
 * a mythos phase interrupted by a decision survives undo, replay and a reload.
 */
export type PhaseStep =
  | { id: 'placeDoom' }
  | { id: 'checkDoomThreshold' }
  | { id: 'drawEncounterCard'; investigatorId: InvestigatorId }
  | { id: 'huntersMove' }
  /**
   * `attacks` is absent until the step is reached; then it lists the due
   * attacks, so the list reflects hunters that just moved and engaged. The
   * step stays current until the players resolved each of them. `resolved` lists the attacks made
   * or cancelled so far, which are not asked again, and `passed` the investigators whose place in
   * player order the attacks have reached: those attacked and everyone before them (a massive
   * enemy's attacks aside), kept by name as a defeat or a new lead changes the order
   * (`attacksToResolve`). `stage` says how far the step is before its attacks are listed:
   * `playerWindow` pauses with the board open while a "when enemies attack" ability is about to
   * resolve, `begun` opens the `enemiesAttack` window such abilities answer.
   */
  | {
      id: 'enemiesAttack';
      stage?: 'playerWindow' | 'begun';
      attacks?: DueAttack[];
      resolved?: DueAttack[];
      passed?: InvestigatorId[];
    }
  | { id: 'resetActions' }
  | { id: 'readyExhausted' }
  /**
   * Where the players confirm upkeep draws (`GameMeta.atTable`), `drawn` once the
   * investigators drew and `asked` once the step asked them so (`upkeepDrawDecision`); the
   * players give the resources by hand while it asks.
   */
  | { id: 'drawAndGain'; drawn?: true; asked?: true }
  /**
   * `begun` opens the `whenRoundEnds` window: what cards do "when the round ends" is over before
   * the round is (`RoundEnded`), whose "at the end of the round" comes after it.
   */
  | { id: 'endRound'; stage?: 'begun' };

/**
 * The investigator turn in progress (Rules Reference 2.2: "next
 * investigator's turn begins"), between `StartTurn` and `EndTurn`. It tells
 * the UI whose turn it is and gates the end of the investigation phase; the
 * engine counts off that investigator's actions (`Investigator.actionsRemaining`, `actionPayment`).
 */
export interface Turn {
  investigatorId: InvestigatorId;
}

/**
 * How long an in-game change to the chaos bag lasts: until the end of the scenario ("add 1 cultist
 * token to the chaos bag for the remainder of the scenario"), or for the rest of the campaign
 * ("permanently"), which the scenario's resolution then writes into the campaign log. An effect
 * that names no duration lasts for the campaign, as the bag carries over (Rules Reference,
 * Appendix III, step 12), except bless and curse tokens, which never carry over (FAQ).
 */
export type ChaosBagChangeLasts = 'scenario' | 'campaign';

/** Whether an in-game change puts a token into the chaos bag or takes one copy out. */
export type ChaosBagChangeKind = 'add' | 'remove';

/** A change to the chaos bag that lasts for the campaign, as `GameState.chaosBagChanges` keeps it. */
export interface ChaosBagChange {
  readonly token: ChaosToken;
  readonly change: ChaosBagChangeKind;
}

/**
 * What a chaos token is sealed on: an investigator, standing for the player cards they control
 * (player cards are not modelled) or for themselves (Children of Blood's blood tokens), or a
 * card in play the engine tracks, such as a story asset or an enemy, which releases it as it leaves
 * play.
 */
export type SealHolder =
  { readonly investigatorId: InvestigatorId } | { readonly cardId: InstanceId };

/**
 * A chaos token sealed on a holder (Rules Reference, "Seal"): out of the chaos bag, so no test
 * can reveal it, until an effect releases it or its holder leaves play.
 */
export type SealedToken = { readonly token: ChaosToken } & SealHolder;

/** Whether `a` and `b` name the same investigator or the same card. */
export function sameSealHolder(a: SealHolder, b: SealHolder): boolean {
  if ('cardId' in a) return 'cardId' in b && a.cardId === b.cardId;
  return 'investigatorId' in b && a.investigatorId === b.investigatorId;
}

/** `sealed`'s holder alone, without its token, as events and commands name it. */
export function sealHolderOf(sealed: SealHolder): SealHolder {
  return 'cardId' in sealed ? { cardId: sealed.cardId } : { investigatorId: sealed.investigatorId };
}

/** Tokens in the chaos bag. */
export type ChaosToken =
  | '+1'
  | '0'
  | '-1'
  | '-2'
  | '-3'
  | '-4'
  | '-5'
  | '-6'
  | '-7'
  | '-8'
  | 'skull'
  | 'cultist'
  | 'tablet'
  | 'elderThing'
  | 'autoFail'
  | 'elderSign'
  | 'bless'
  | 'curse'
  | 'frost'
  /** Core Set (2026): -1, reveal another token, seal the first box on the investigator card. */
  | 'blood';

/** Every chaos token, in the order the rules list them: numbers from best to worst, then the symbols. */
export const CHAOS_TOKENS = [
  '+1',
  '0',
  '-1',
  '-2',
  '-3',
  '-4',
  '-5',
  '-6',
  '-7',
  '-8',
  'skull',
  'cultist',
  'tablet',
  'elderThing',
  'autoFail',
  'elderSign',
  'bless',
  'curse',
  'frost',
  'blood',
] as const satisfies readonly ChaosToken[];

/**
 * The kinds of decision; the UI has one dialog per kind (M3.7). `readReverseSide` and
 * `reverseSide` are the two pages of an advancing agenda's or act's back: read before the game
 * runs it (`readReverseSideDecision`), then done by hand (`reverseSideDecision`).
 */
export type DecisionKind =
  | 'confirm'
  | 'chooseInvestigator'
  | 'chooseLocation'
  | 'chooseCard'
  | 'chooseOption'
  | 'skillTestResult'
  | 'byHand'
  | 'readReverseSide'
  | 'reverseSide';

/**
 * Whether a decision of `kind` waits for the players' steps by hand on the board (a drawn card the
 * game runs no rules of, an advancing agenda's or act's back), so the engine takes them
 * (`CommandSpec.byHand`) while it is open; the board view tells the UI (`DecisionView.takesStepsByHand`).
 */
export function waitsForStepsByHand(kind: DecisionKind): boolean {
  return kind === 'byHand' || kind === 'reverseSide';
}

/**
 * Whether the players may change the board while `decision` is open, as it stands at a player
 * window or reaction point of the rules: a skill test until its result is entered (the windows
 * after ST.1 and ST.2 of the Skill Test Timing) or a question that says so (`Decision.playerWindow`,
 * the enemy phase's attacks, framework step 3.3). Fast cards, free abilities and reactions are
 * played there, and they can do anything to the board. Every other question is asked in the middle
 * of a resolution, where the rules open no window, so the board waits for its answer.
 */
export function opensPlayerWindow(decision: Pick<Decision, 'kind' | 'playerWindow'>): boolean {
  return decision.kind === 'skillTestResult' || decision.playerWindow === true;
}

/**
 * Who answers a decision: the lead investigator (ties, "of your choice" rules
 * the lead settles), one named investigator (a choice only they make) or the
 * group. A hint for the UI only; the engine accepts an answer from anyone,
 * because it does not know who sits at the table.
 */
export type Decider =
  { kind: 'lead' } | { kind: 'investigator'; investigatorId: InvestigatorId } | { kind: 'group' };

/** The investigator skills a skill test can use. */
export type SkillName = 'willpower' | 'intellect' | 'combat' | 'agility';

/** The skills in the order the cards print them. */
export const SKILL_NAMES: readonly SkillName[] = ['willpower', 'intellect', 'combat', 'agility'];

/** Whether `value` names a skill, not another value a modifier changes. */
export function isSkillName(value: string): value is SkillName {
  return (SKILL_NAMES as readonly string[]).includes(value);
}

/** The test the players resolve at the table for a `skillTestResult` decision. */
export interface SkillTest {
  skill: SkillName;
  /** What the test is against: shroud, enemy value or the number printed on the card, modifiers included. */
  difficulty: number;
  /**
   * How the constant abilities of cards in play made `difficulty` from a printed value when the
   * test began (Obscuring Fog's +2 shroud), so the trace can name each card (`modifiedValue`).
   * Absent when none changes it.
   */
  modifiedFrom?: { printed: number; changes: readonly CardChange[] };
  /**
   * The basic action the test belongs to, investigate, fight or evade, which opens `tested` and
   * `testEnded` for its subject and says what its pass `amount` counts. Absent for a card's test.
   */
  action?: TestedAction;
  /**
   * Tokens whose reveal passes the test by itself ("If a [cultist] symbol is revealed during this
   * test, you automatically succeed", Ichtaca's parley), unless it fails automatically too.
   */
  succeedsOn?: readonly ChaosToken[];
  /**
   * Tokens whose reveal fails the test by itself ("If you reveal a [cultist] token during this
   * test, you automatically fail", Macabre Memento), like the auto-fail token; it takes precedence
   * over `succeedsOn`.
   */
  failsOn?: readonly ChaosToken[];
}

/** What one card in play changes a number by (`SkillTest.modifiedFrom`, `modifiedValue`). */
export interface CardChange {
  cardId: InstanceId;
  by: number;
}

/** The basic actions made with a skill test (`SkillTest.action`): investigate, fight and evade. */
export type TestedAction = 'investigate' | 'fight' | 'evade';

/** The two outcomes of a skill test, in the order the dialogs list them. */
export const SKILL_TEST_OUTCOMES = ['pass', 'fail'] as const;

/** Whether a skill test succeeded or failed (`SkillTestResolved`). */
export type SkillTestOutcome = (typeof SKILL_TEST_OUTCOMES)[number];

/** Which number of a skill test a modifier changes: the investigator's skill value or the difficulty. */
export type ModifierTarget = 'skill' | 'difficulty';

/**
 * Where one step of a skill test's explanation trace comes from
 * (`ModifierStep`), so the UI can name it: the investigator's printed skill,
 * the test's printed difficulty, a second skill a card adds to the test
 * (`SkillTestInput.addedSkill`), a lasting boost of a tested skill
 * (`Investigator.skillBoosts`), a card in play whose constant ability changes the
 * difficulty (`SkillTest.modifiedFrom`), the one modifier the players enter
 * (`SkillTestInput.modifier`), a revealed chaos token (with the reference
 * card's effect text, if it has one), or the rules that cap the result
 * (auto-fail, automatic success, nothing below 0).
 */
export type ModifierSource =
  | { kind: 'baseSkill' }
  | { kind: 'baseDifficulty' }
  | { kind: 'addedSkill'; skill: SkillName }
  | { kind: 'skillBoost'; skill: SkillName }
  | { kind: 'card'; cardId: InstanceId }
  | { kind: 'playerModifier' }
  | { kind: 'chaosToken'; token: ChaosToken; effectKey?: string }
  | { kind: 'autoFail' }
  | { kind: 'autoSuccess' }
  | { kind: 'minimumZero' };

/** One line of the explanation trace: what `source` changed and the running total after it. */
export interface ModifierStep {
  target: ModifierTarget;
  source: ModifierSource;
  change: number;
  /** The target's value after this step. */
  total: number;
}

/**
 * The modified skill value and difficulty the engine computes for a skill
 * test (`skillTestSuggestion`), with the steps that led there. Only a
 * suggestion: the players resolve the test at the table and still answer the
 * decision with pass or fail, so a modifier the engine does not know about
 * (a player card, a misread token) never decides a test.
 */
export interface SkillTestSuggestion {
  skill: number;
  difficulty: number;
  /**
   * `pass` when the skill value reaches the difficulty (0 after an automatic success) and the
   * test did not fail automatically.
   */
  outcome: 'pass' | 'fail';
  /**
   * How much the test succeeds or fails by (Rules Reference, "Skill Test
   * Timing"): the skill above the difficulty for a pass, the difficulty above
   * the skill for a fail (all of it after an auto-fail, whose skill is 0).
   * What the UI pre-fills as the answer's `margin`.
   */
  margin: number;
  /**
   * Revealed tokens whose modifier the engine cannot tell (the elder sign,
   * which is the investigator's ability, or a symbol whose reference card
   * effect has no number): the players add those themselves.
   */
  unknownTokens: ChaosToken[];
  /** Base values first, then every change in the order applied. */
  trace: ModifierStep[];
}

/**
 * An open choice for the players (hunter tie, spawn location, effect target,
 * skill test outcome …). The engine never guesses; the answer comes back as a
 * `ResolveDecision` command, which runs the commands of the chosen option.
 * Created by a `DecisionRequested` event (from a rule module or a
 * `RequestDecision` command, e.g. a card ability's `leadDecides`) and kept in
 * `GameState.pending` until it is resolved or the card it is about advances
 * or leaves play. While one is pending `handle` takes only what the first one
 * leaves open (`opensPlayerWindow`, `waitsForStepsByHand`) and what its
 * `CommandSpec` always allows.
 */
export interface Decision {
  /** Unique among pending decisions; derived from kind and subject so a repeated check does not ask twice. */
  id: DecisionId;
  kind: DecisionKind;
  /** The card the decision is about, if any; the decision is dropped when this card advances. */
  subject?: InstanceId;
  /** i18n key or plain text describing the choice. */
  prompt: string;
  decider: Decider;
  /** Only for `skillTestResult`: what the players are testing. */
  skillTest?: SkillTest;
  /**
   * Set when the question stands at a player window of the rules that is no skill test (an enemy
   * phase attack, asked in the windows before each investigator's attacks): the players may change
   * the board while it is open (`opensPlayerWindow`).
   */
  playerWindow?: true;
  /**
   * Only for `skillTestResult` decided by one investigator: the modified
   * values before the players enter their modifier or reveal a token,
   * computed when the decision is raised. The UI recomputes it with the
   * players' input (`suggestSkillTest`); the answer stays pass/fail either way.
   */
  suggestion?: SkillTestSuggestion;
  /**
   * Only for a reminder that came back (MF.20, `reminderDueDecision`): the moment it came back
   * at, which its page names over the reminder's words.
   */
  moment?: ReminderTrigger;
  /**
   * Whether the players may make their by-hand changes (`CommandSpec.byHand`) while it waits, as
   * they may on a `byHand` or `reverseSide` page: the upkeep draw's question
   * (`upkeepDrawDecision`), whose page gives each investigator the resource the players ticked,
   * since a card can skip one.
   */
  byHandWhileOpen?: true;
  /**
   * The answers. Each carries the commands it triggers, so the mapping from
   * answer to consequence is data and any module (or scenario) can raise a
   * decision.
   */
  options: DecisionOption[];
}

/** One answer the players can pick for a `Decision`. */
export interface DecisionOption {
  /** Unique within its decision. */
  id: OptionId;
  /** i18n key or plain text. */
  label: string;
  /** Optional reference to a card or investigator the option is about. */
  target?: InstanceId | InvestigatorId;
  /**
   * Commands `ResolveDecision` runs through `handle` when this option is
   * picked (validated, in the same undo group). They are checked when the
   * decision is resolved, not when it is raised, so they may refer to the
   * state of that later moment.
   */
  commands: AnswerableCommand[];
  /**
   * The counts the players confirm or adjust when they pick the option: `amount` for its one count
   * (clues discovered, damage dealt by an action's test), `damage` and `horror` for a forced
   * attack's, less what assets soak. A `ResolveDecision.amounts` count must lie in its range, and
   * fills in the option's `AnsweredAmount` of that name, `default` when it is left out.
   */
  amounts?: Readonly<Partial<Record<NamedAmount, AmountRange>>>;
  /**
   * The most the named counts may add up to, each answered or left at its default: damage and
   * horror divided from one total as the players wish (`TakeDividedWounds`).
   */
  amountsAtMost?: number;
  /**
   * The option spends clues as a group (`SpendCluesAsGroup`) and the players choose who pays how
   * many: the answer's `spend` (`ResolveDecision.spend`) is that split, the lead first and then
   * the others in seat order when it is left out ("Any or all investigators may contribute any
   * number of clues", Rules Reference, "Act Deck"). An option left alone with it is still asked
   * (`ChoiceOption.splitsClues`).
   */
  splitsClues?: true;
  /**
   * The option deals the investigator damage and horror they may assign to their assets (an attack,
   * a card's wounds): the answer may carry that split (`ResolveDecision.assets`), which the
   * screen asks for once the investigator controls an asset with health or sanity.
   */
  assignsWounds?: true;
  /**
   * Where on a map the option puts a card, when it does (where a location drawn from the Cosmos
   * connects), so the players can answer by tapping that cell on the map
   * (`DecisionView.places`).
   */
  place?: DecisionPlace;
  /**
   * For a card drawn from the Cosmos that the option puts into play, whether its "Cosmos –"
   * instruction can be followed now (`cosmosPositions`): one that can't may still be chosen, and
   * then goes back while its drawer stays, so the screen marks it (`DecisionView.cosmos`).
   */
  cosmos?: { readonly connects: boolean };
}

/**
 * A cell an option puts a card in (`DecisionOption.place`): cell `at` of map `mapId`, which may lie
 * left of the first column or above the first row, since the map shifts to make room as the card
 * enters; `priced` when the option takes the card's priced alternative ("or lose 2 resources and
 * connect in a direction of your choice"), which the players pay at the table.
 */
export interface DecisionPlace {
  readonly mapId: MapId;
  readonly at: GridCell;
  readonly priced?: true;
}

/**
 * The counts an option may name (`DecisionOption.amounts`, `ResolveDecision.amounts`): `amount`,
 * an option's one count (clues discovered, damage dealt by an action's test), a forced attack's
 * damage and horror, and the cards in the decider's hand, which the app does not track
 * (Extraplanar Visions' difficulty).
 */
export const NAMED_AMOUNTS = ['amount', 'damage', 'horror', 'cardsInHand'] as const;

/** One of `NAMED_AMOUNTS`. */
export type NamedAmount = (typeof NAMED_AMOUNTS)[number];

/**
 * In an option's command, a count the answer confirms
 * (`ResolveDecision.amounts`), filled in when the option is picked; the
 * option's range default when the answer leaves it out.
 */
export interface AnsweredAmount {
  /** The count of the option's `amounts` it takes. */
  answer: NamedAmount;
}

/**
 * A command as a decision option holds it: any count may be an
 * `AnsweredAmount` (a forced attack's damage, less what assets soak).
 * `ResolveDecision` fills them in before the command runs (`optionCommands`).
 */
export type AnswerableCommand = Answerable<Command>;

/**
 * Distributes over the command union, so each command type keeps its own fields. An optional count
 * (`DealEnemyAttack.damage`) can be answered too, and so can a test's difficulty
 * (`TestSkill.test`).
 */
type Answerable<C> = C extends Command ? { [K in keyof C]: AnswerableField<C[K]> } : never;

/**
 * A command's field with its counts answerable, also those of the skill test it asks for. A field
 * that may be a number among other shapes counts too (`MoveTokens.amount`, a `TokenAmount`).
 */
type AnswerableField<V> =
  number extends Exclude<V, undefined>
    ? V | AnsweredAmount
    : V extends SkillTest
      ? { [K in keyof V]: AnswerableField<V[K]> }
      : V;

/** The counts an option with an adjustable amount accepts; no `max` means no upper bound. */
export interface AmountRange {
  default: number;
  min: number;
  max?: number;
}

/**
 * One card drawn from the encounter deck this round (`GameMeta.encounterDraws`): who drew which, and
 * in which phase, as "the first copy … drawn this phase" (Terror from Beyond) counts by phase.
 */
export interface EncounterDraw {
  investigatorId: InvestigatorId;
  cardId: InstanceId;
  phase: Phase;
}

/** One discovery of clues this round (`GameMeta.cluesDiscovered`): who, where and how many. */
export interface ClueDiscovery {
  investigatorId: InvestigatorId;
  locationId: InstanceId;
  amount: number;
}

/** Scenario-wide bookkeeping: identity, randomness and turn structure. */
export interface GameMeta {
  scenarioId: ScenarioId;
  difficulty: Difficulty;
  /**
   * Number of investigators who started the scenario. Never decremented when an
   * investigator is defeated or resigns: "per investigator" values (clues, enemy
   * health, act thresholds) keep using the starting count, per the Rules
   * Reference and FAQ. Set by `ScenarioStarted`.
   */
  playerCount: number;
  /** Resolution id the scenario ended with (`ScenarioEnded`); absent while it is still running. */
  resolution?: ResolutionId;
  /**
   * Players play the game at the app's table (`SetupOptions.atTable`), set by `ScenarioStarted`:
   * the game waits where they act on the physical table. They read each advancing agenda's and
   * act's reverse side and do what it leaves to them before the next card becomes current
   * (`reverseSideDecision`), say they have drawn in the upkeep and give the resources they ticked
   * (`upkeepDrawDecision`, as each investigator draws, then gains, Rules Reference 4.4), and see a
   * drawn enemy on its page in `resolving` before it spawns (`drawnEnemyDecision`), as a drawn
   * treachery waits on its question, so its drawer may hand it over. Without it (the play tester's
   * bot) none of these wait.
   */
  atTable?: true;
  /**
   * Nobody carries a supply in this standalone game (`ScenarioDefinition.standaloneWithoutSupplies`),
   * set by `ScenarioStarted`. A standalone game without it doesn't know what the investigators
   * carry (`suppliesUnknown`); a campaign's game reads its log instead.
   */
  withoutSupplies?: true;
  /**
   * Set by `ScenarioEnded`, with or without a resolution. Kept apart from
   * `resolution` because a scenario in which every investigator was
   * eliminated ends with no resolution, and `handle` must still refuse play
   * from then on (`CommandSpec.allowedAfterEnd`).
   */
  ended?: true;
  seed: number;
  rngState: RngState;
  /** Number of the current round; 0 during setup, 1 from the first investigation phase. */
  round: number;
  phase: Phase;
  /** Outstanding steps of the current phase, next first (see `PhaseStep`). */
  steps: PhaseStep[];
  /**
   * Investigators who have taken their turn this round (`EndTurn`, or defeat
   * during their turn). A per-round flag kept apart from `InvestigatorStatus`,
   * which is permanent for the scenario; cleared when the round ends.
   */
  turnsTaken: InvestigatorId[];
  /**
   * The basic actions the investigators paid for this round, oldest first (`ActionsSpent.for`),
   * so a cost modifier of the first action each round knows it was paid (`actionCost`); cleared
   * when the round ends. None when absent.
   */
  actionsTaken?: TakenAction[];
  /**
   * What effects forbid the investigators until the round ends, oldest first
   * (`InvestigatorRestricted`); cleared when the round ends. None when absent.
   */
  lastingRestrictions?: LastingRestriction[];
  /**
   * The connections effects make until the round or the act ends, oldest first (`ConnectedUntil`); each
   * goes as the round ends or either location leaves play. None when absent.
   */
  lastingConnections?: LastingConnection[];
  /**
   * The clues discovered this round, one entry per discovery (`CluesDiscovered`), so a limit on
   * the clues each investigator may discover at each location each round (`LocationCardRestriction
   * .cluesEachRound`, Deep Dark) knows how many they took there; cleared when the round ends. None
   * when absent.
   */
  cluesDiscovered?: ClueDiscovery[];
  /**
   * The cards that don't ready in this round's upkeep phase ("It does not ready during the upkeep
   * phase this round", The Winged Serpent; `ExhaustCard.throughUpkeep`). A card effect still
   * readies them. Cleared as the round ends, and for a card that leaves play.
   */
  exhaustedThroughUpkeep?: readonly InstanceId[];
  /**
   * The cards nothing readies for the rest of this round, the upkeep phase included
   * (`ExhaustChanged.throughRound`, The Terror of Devil Reef): a `ReadyCard` leaves them
   * exhausted. Cleared as the round ends, and for a card that leaves play.
   */
  cannotReadyThisRound?: readonly InstanceId[];
  /**
   * The cards drawn from an encounter deck (its top, or a card searched out of it) this round, oldest first
   * (`EncounterCardDrawn.fromEncounterDeck`), so "the first treachery you draw from the encounter
   * deck each round" (Strange Occurrences) knows whether one came before (`drawnThisRound`);
   * cleared when the round ends. None when absent.
   */
  encounterDraws?: EncounterDraw[];
  /**
   * What effects change for a while (`ModifierAdded`), oldest first; each is cleared as its
   * duration ends or its card leaves play (`lasting_modifiers.ts`). None when absent.
   */
  lastingModifiers?: LastingModifier[];
  /**
   * The latest card or investigator picked at random (`PickedAtRandom`), so the screen shows the
   * pick it asked for; it stays until the next pick, and an undo takes it back with its step.
   * None when absent.
   */
  lastRandomPick?: LastRandomPick;
  /**
   * Set while the agenda cannot advance by reaching its doom threshold (`AgendaAdvanceHeld`,
   * Mystifying Song): the threshold check asks nothing (`agendaThresholdDecision`). Cleared as the
   * phase changes, so the next check asks again. Absent otherwise.
   */
  agendaAdvanceHeld?: 'phase';
  /**
   * The locations an incursion was resolved at this phase (`IncursionResolved`), in order: breaches
   * from other incursions are not placed on them for the rest of the phase (`breaches.ts`). Cleared
   * as the phase changes. None when absent.
   */
  incursions?: InstanceId[];
  /**
   * The agenda or act whose reverse side, resolving as it advances, said to flip it back over
   * (`StageCardFlippedBack`): the advance then keeps it current (`completeAdvance`), and its
   * `CurrentCardChanged` clears this. An advance that begins clears it too, so a flip ordered
   * outside an advance never holds one back. Absent otherwise.
   */
  flippingBack?: InstanceId;
  /**
   * The lasting effects the app keeps in view for the players, oldest first (`ReminderAdded`).
   * Each leaves as it ends (`ReminderEnd`: with the turn, the phase or the round), as its card
   * leaves play, or when removed (`ReminderRemoved`). None when absent.
   */
  reminders?: Reminder[];
  /** How many reminders were ever added, which numbers the next one's ID. None when absent. */
  remindersAdded?: number;
  /** The turn in progress during the investigation phase; absent between turns. */
  turn?: Turn;
  leadInvestigator?: InvestigatorId;
  /**
   * The rest of a resolution that waits for pending decisions, next first
   * (`StepsQueued`). Once no decision the first one waits for is pending
   * (`QueuedStep.over`), the next command resolves these steps after its own
   * (`StepResumed`), until one asks something again.
   * Absent when nothing waits.
   */
  queue?: readonly QueuedStep[];
}

/**
 * One piece of a resolution that `handle` runs as a step and stores in
 * `GameMeta.queue` while a decision it raised is pending. Plain data, so the
 * state stays serialisable. `origin` is the follow-up command the step
 * belongs to: a rejected step rejects the player command as
 * `triggeredCommandRejected` naming it, and each follow-up counts against
 * the loop guard (`MAX_TRIGGERED_COMMANDS`). Absent for the player
 * command's own steps.
 */
export type QueuedStep = QueuedStepKind & {
  /**
   * The decisions that were already pending when the step was stored (`StepsQueued.over`): it
   * does not wait for those, only for the ones raised since. Absent, it waits until nothing is
   * pending.
   */
  over?: readonly DecisionId[];
  /**
   * Why the step's events happen (`ChangeCause`): set when a step queues it, so a step stored
   * for an answer keeps the cause it was queued with. Absent for the player command's own steps.
   */
  cause?: ChangeCause;
};

/** The kinds of `QueuedStep`, before their cause. */
type QueuedStepKind =
  | {
      kind: 'command';
      command: Command;
      origin?: CommandType;
      /**
       * An ability's choice held until its open copy is answered: its options are checked against
       * the state when it is asked (`withResolvableOptions`), not when the ability resolved, as the
       * first answer may have left only one of them able to change the game state.
       */
      checksOptions?: true;
    }
  /**
   * An action waiting for the attacks of opportunity it provoked. Dropped
   * (`ActionDropped`) rather than rejected if it has become illegal, so the
   * answer that released it stays valid. `paid` when its own costs were paid before those
   * attacks (`CommandSpec.paysBeforeAttacks`): only its effects are left, which
   * are not checked for being legal again.
   */
  | { kind: 'action'; command: HeldAction; paid?: true }
  /**
   * The attacks of opportunity `command` provokes, once the card effects that pay its cost have
   * resolved (`CommandSpec.costSteps`): it is held for them as a paid `action`, or goes on at once
   * when nobody attacks. Nothing follows for an investigator the cost defeated.
   */
  | { kind: 'attacksOfOpportunity'; command: HeldAction; origin?: CommandType }
  /**
   * The rest of `Advance` once the reverse side of
   * `cardId` has resolved (`completeAdvance`). `asked` is set when it had to
   * wait for a decision raised meanwhile: on the last card that decision is
   * what ends the scenario.
   */
  | {
      kind: 'finishAdvance';
      command: Advance;
      cardId: InstanceId;
      asked?: true;
      /**
       * Set once the players were shown the card's reverse side (`reverseSideDecision`): the
       * advance waits for their Done, which is no question about its outcome, so it leaves `asked`.
       */
      shown?: true;
      origin?: CommandType;
    }
  /** The drawn card is placed once its revelation has resolved (`placeDrawnCard`). */
  | { kind: 'placeDrawnCard'; drawn: EncounterCardDrawn; origin?: CommandType }
  /**
   * The "Then" effects of `DrawEncounterCards` once its last card has resolved: resolved as
   * `ability` steps while `investigatorId`, the drawer, is still in the scenario, else dropped.
   */
  | {
      kind: 'thenAfterDraw';
      investigatorId: InvestigatorId;
      then: readonly ResolveEffect[];
      origin?: CommandType;
    }
  /** The surge draw, once the surging card has been placed (`resolveSurge`). */
  | { kind: 'surge'; draw: DrawCard; origin?: CommandType }
  /**
   * The draw of `drawn` is over, its surge, the cards drawn together with it
   * (`letDrawnTogetherResolve`) and a "Then" included: the abilities "after you draw" it
   * open now (`afterDrawSteps`), seeing where the drawer is by then.
   */
  | { kind: 'drawResolved'; drawn: EncounterCardDrawn; origin?: CommandType }
  /**
   * An exploration from `locationId` that found nothing is over, a treachery it drew included: the
   * location's abilities "after you explore while at" it open now (`afterExplorationSteps`). One
   * that found a location opens them with its `ExplorationEnded`.
   */
  | {
      kind: 'explorationOver';
      locationId: InstanceId;
      investigatorId: InvestigatorId;
      origin?: CommandType;
    }
  /**
   * One effect of a card ability, resolved into its command when its turn
   * comes (`resolveEffect`), so it sees what the effects before it did. `afterForced` marks a
   * reaction's or an objective's, which waits for the forced abilities on its timing point.
   */
  | {
      kind: 'ability';
      effect: AbilityEffect;
      opened: OpenedWindow;
      afterForced?: true;
      origin?: CommandType;
    }
  /**
   * A new lead investigator once the lead has left the scenario
   * (`newLeadInvestigatorEvents`): a step after the departure's own events rather than
   * one of them, so an effect that removes several investigators at once
   * finishes before anyone is asked.
   */
  | { kind: 'newLeadInvestigator'; origin?: CommandType }
  /** The card of `PlayCard`, its cost paid, is left to the players to resolve (`CommandDeferred`). */
  | { kind: 'playByHand'; command: PlayCard; origin?: CommandType }
  /** The enemy exhausts after its enemy-phase attack and the abilities it triggered (`exhaustAfterAttack`). */
  | { kind: 'exhaustAfterAttack'; enemyId: InstanceId; origin?: CommandType };

/**
 * The actions the engine sees that provoke attacks of opportunity
 * (`attackOfOpportunityDecisions`), which wait for those attacks.
 */
export type HeldAction =
  | MoveInvestigator
  | Investigate
  | EngageEnemy
  | UseCardAction
  | GainResources
  | DrawCards
  | PlayCard
  | GiveKeys;

/** The investigator who takes `action`: the giver of keys, else the one the command names. */
export function actorOf(action: HeldAction): InvestigatorId {
  return action.type === 'GiveKeys' ? action.from : action.investigatorId;
}

/**
 * The current card of each deck of one kind (`StageDeck`): `current` for the first deck, `more`
 * for further ones (`DeckNumber`, Black Stars Rise's second agenda deck), each absent once its
 * deck has no card left. Set by `CurrentCardChanged`; `currentCardIds` lists them all.
 */
export interface StageDeckState {
  current?: InstanceId;
  more?: Partial<Record<DeckNumber, InstanceId>>;
}

/** One supply a team member gained or crossed off during the game (`GameState.supplyChangesInGame`). */
export interface SupplyChange {
  code: InvestigatorCode;
  supply: SupplyId;
  /** Crossed off (`SupplyCrossedOff`); a supply gained when absent, as in games saved before it. */
  crossedOff?: true;
}

/** One trauma a team member suffered during the game (`GameState.traumaSufferedInGame`). */
export interface SufferedTrauma {
  code: InvestigatorCode;
  trauma: TraumaKind;
}

/**
 * Complete state of one scenario in play. Only ever produced by the reducer
 * (`apply`/`replay`) from events; never mutated directly.
 */
export interface GameState {
  meta: GameMeta;
  /** Absent in standalone play. */
  campaign?: CampaignLog;
  investigators: Investigator[];
  cards: Record<InstanceId, CardInstance>;
  /**
   * Order of the cards in every non-empty zone; index 0 is the top of a deck.
   * Invariant: each card appears exactly once, in the list of its own zone.
   */
  order: Record<ZoneKey, InstanceId[]>;
  board: Board;
  chaosBag: ChaosToken[];
  /**
   * The changes to `chaosBag` made during the scenario that last for the rest of the campaign
   * (`ChangeChaosBag` with `lasts: 'campaign'`), in order; `proposeResolution` writes them into
   * the campaign log.
   */
  chaosBagChanges: ChaosBagChange[];
  /** Tokens out of `chaosBag` because a card sealed them, in the order sealed (`SealChaosToken`). */
  sealedTokens: SealedToken[];
  agenda: StageDeckState;
  act: StageDeckState;
  /** Typed per scenario (zod schema in the scenario package). */
  scenario: unknown;
  /**
   * The named counters the players keep on the scenario card (time, shelter, the strength of the
   * abyss), in the order they were added (`ScenarioCounterChanged`). None when absent.
   */
  counters?: readonly ScenarioCounter[];
  /**
   * Where each of the scenario's keys is (`Key`, `KeyPlace`), in the order they were first placed
   * (`KeyMoved`). None in a scenario without keys.
   */
  keys?: Partial<Record<Key, KeyPlace>>;
  /**
   * The keys that lie face down, set aside so nobody knows which colour each is or placed "without
   * looking at it" (`KeyMoved.faceDown`); an investigator taking control flips one face up. None
   * when no key ever lay face down.
   */
  faceDownKeys?: readonly Key[];
  /**
   * The keys of the story records the players wrote during this game (`CampaignStoryRecorded`),
   * in the order first written; their values are in `campaign.story`. The resolution writes them
   * into the campaign log (`proposeResolution`). None when absent.
   */
  storyRecordedInGame?: readonly string[];
  /**
   * The supplies recorded and crossed off during this game (`SupplyRecorded`, `SupplyCrossedOff`), in order; `campaign` holds them
   * already. The resolution writes them into the campaign log (`proposeResolution`). None when
   * absent.
   */
  supplyChangesInGame?: readonly SupplyChange[];
  /**
   * The trauma investigators suffered during this game without a defeat (`TraumaSuffered`), 1 each,
   * in order. The resolution writes it into the campaign log (`proposeResolution`); `campaign` doesn't
   * hold it, as the proposal starts from that copy and would count it twice. None when absent.
   */
  traumaSufferedInGame?: readonly SufferedTrauma[];
  pending: Decision[];
}

/** State before any `ScenarioStarted` event. */
export function emptyState(): GameState {
  return {
    meta: {
      scenarioId: scenarioId(''),
      difficulty: 'standard',
      playerCount: 0,
      seed: 0,
      rngState: [0, 0, 0, 1],
      round: 0,
      phase: 'setup',
      steps: [],
      turnsTaken: [],
    },
    investigators: [],
    cards: {},
    order: {},
    board: { maps: {} },
    chaosBag: [],
    chaosBagChanges: [],
    sealedTokens: [],
    agenda: {},
    act: {},
    scenario: undefined,
    pending: [],
  };
}
