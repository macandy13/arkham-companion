import {
  faceDownKeysOnCard,
  isKeyFaceDown,
  keyPlace,
  keysControlledBy,
  keysOf,
  keysOnCard,
  type Key,
  type KeyPlace,
} from './keys';
import { driverOf } from './vehicles';
import type { FloodLevel } from './flood';
import { acrossBarriers, barriersBetween, barriersOfLocation } from './barriers';
import { handWrittenRecords, type HandWrittenRecord } from './campaign/campaign_log';
import { resolutionIds } from './campaign/resolution';
import { poolTokensLeft, type PoolToken } from './chaos_bag';
import { assertNever, listIfAny, recordIfAny, sum, unique } from '@arkham/util';
import { isLocationInPlay, locationsNamed, neighbours, openConnections } from './board';
import {
  cluesHeldForObjective,
  conditionHolds,
  objectiveLocations,
  resolveEffect,
  passMarginMatters,
  triggerSummary,
  type TriggerSummary,
} from './abilities';
import {
  advanceActionOf,
  cardActionsOfferedTo,
  groupCostPlace,
  printedActions,
  type OfferedCardAction,
  type PrintedActionView,
} from './card_actions';

export type { PrintedActionView };
import { actionCost, type ActionCostQuery, type BasicAction } from './action_costs';
import { canPayEnterCost, enterCost, enterCostPayersAt } from './enter_costs';
import {
  effectiveValue,
  modifiedValue,
  handSize,
  cardCostChange,
  isLocationCost,
  modifiersOn,
  PRINTED_HAND_SIZE,
  skillValues,
  withModifiedLimits,
  type CardValue,
  type LocationAction,
} from './modifiers';
import {
  cardStats,
  printedSymbols,
  resolveValue,
  type CardStage,
  type CardStats,
  type CardType,
  type EngineContext,
  type LocationSymbol,
  type ScaledValue,
  trait,
  type Trait,
  type RevelationDoom,
  type RevelationTest,
  type RevelationWounds,
  type UsualPlaces,
} from './cards';
import { dependsOnMargin, readsMargin, sameDecider } from './decisions';
import { optionName } from './describe_decision';
import { type Command, type DeckNumber, type DeckRef, type StageDeck } from './commands';
import {
  agendaThreshold,
  doomInPlay,
  doomTowards,
  hasActiveAbilities,
  isBlank,
  isInPlay,
} from './doom';
import { changesGameState, handle } from './handle';
import { advanceTargets, resetTargets } from './handle_scenario';
import { isInvestigatorScope } from './scopes';
import { enemyAttackValues, enemyHealth, isEngagedWith } from './enemies';
import type { Keyword } from './keywords';
import { attackPrompt } from './forced_attacks';
import { formatBoard } from './format_board';
import {
  remindersOn,
  wordedReminders,
  type ReminderHolder,
  type WordedReminder,
} from './reminders';
import type { ReminderTrigger } from './reminders_due';
import {
  cardMatcher,
  describeMatcher,
  enemyMatcher,
  investigatorMatcher,
  matchingCards,
  matchingInvestigators,
  type CardRef,
  type EnemyRef,
  type InvestigatorRef,
} from './card_matchers';
import {
  cardName,
  type CardCode,
  type CardImagePath,
  type CardName,
  type EncounterSetCode,
  type InstanceId,
  type InvestigatorCode,
  type InvestigatorId,
  type MapId,
  type ResolutionId,
} from './ids';
import {
  cardNameOf,
  cardNamesIn,
  cardsInZone,
  cardsOfType,
  currentCard,
  currentCards,
  locationOfCard,
  requireCard,
  scenarioDecksOf,
  traitsOf,
} from './lookup';
import { locationsInMapOrder, mapLocations, type Edge, type GameMap, type GridCell } from './map';
import { attacksStillDue } from './phases';
import {
  SYMBOL_TOKENS,
  pickReferenceSide,
  pursuitAreaOf,
  type PursuitArea,
  type ReferenceSide,
  type SymbolToken,
  type SymbolTokenEffect,
} from './scenario';
import { NAMED_AMOUNTS, TOKEN_KINDS, type ScenarioTokenKind } from './state';
import { clueSpendersAt, defaultCluePayments, requireInvestigator } from './investigators';
import { drawerChoices, queuedPlacementOf } from './handle_encounter';
import { CommandRejected } from './rejection';
import {
  forbiddenFor,
  hostRestrictions,
  isClosedToEnemy,
  isKeptInPlace,
  isRestricted,
  lastingRestrictionsOf,
  LOCATION_RESTRICTIONS,
  type Forbidden,
  type HostRestriction,
  type InvestigatorRestriction,
  type LocationRestriction,
} from './restrictions';
import {
  skillTestSuggestion,
  tokenModifier,
  type RevealRules,
  type SkillTestContext,
  type SkillTestInput,
} from './skill_modifiers';
import { skillTestOdds, type SkillTestOdds } from './skill_test_odds';
import { boardAsRevealed } from './revealed_board';
import { revealRules } from './token_effects';
import { cardPoints, clearedLocations, isCleared, vengeancePoints, victoryPoints } from './victory';
import { cardKeywords } from './card_keywords';
import { assetLimits, type AssetLimits } from './assets';
import type {
  AmountRange,
  CardInstance,
  ChaosToken,
  SealedToken,
  Decision,
  DecisionOption,
  DecisionPlace,
  Difficulty,
  GameState,
  HeldAction,
  Investigator,
  InvestigatorStatus,
  NamedAmount,
  Phase,
  PhaseStepId,
  QueuedStep,
  LastRandomPick,
  ScenarioCounter,
  SkillTest,
  TestedAction,
  SkillTestOutcome,
  SkillTestSuggestion,
  SkillValues,
  TokenKind,
} from './state';
import { opensPlayerWindow, SKILL_TEST_OUTCOMES, waitsForStepsByHand } from './state';
import {
  encounterDeck,
  encounterDiscard,
  namedEncounterDeck,
  namedEncounterDiscard,
  nextToDeck,
  pursuit,
  resolvingZone,
  scenarioDeck,
  setAside,
  victoryDisplay,
  type EncounterDeckName,
  type ScenarioDeck,
  type Zone,
} from './zone';
import { heldTokens } from './tokens';

/**
 * A usage error of a test table: an unknown or ambiguous name, a decision or
 * option that is not there. Its message ends with the board (`formatBoard`),
 * so a script that asks the wrong question fails where it happens, with the
 * state in front of the reader. Not a `CommandRejected`: no command was refused.
 */
export class TableError extends Error {
  constructor(message: string, board: string) {
    super(`${message}\n${board}`);
    this.name = 'TableError';
  }
}

/**
 * One investigator as a player reads them off the table. `at` is the printed
 * name of their location and `threatArea` the printed names of the cards in
 * their threat area, in play order; both are left out when empty, and so are
 * `doom` while there is none and `turnTaken` before their turn this round, so
 * an expectation lists only what is there. Names, not instance ids, keep an
 * expectation readable; the location's id is `BoardView.location(byName(at)).id`.
 */
export interface InvestigatorView {
  id: InvestigatorId;
  /** The investigator card's code (`Investigator.code`), by which the screen finds its printed texts. */
  code: InvestigatorCode;
  /**
   * The card they play this scenario in instead (`Investigator.body`), whose printed abilities and
   * elder sign apply instead of theirs; absent while they play their own card.
   */
  body?: InvestigatorCode;
  /** The printed name of the investigator card. */
  name: CardName;
  status: InvestigatorStatus;
  at?: CardName;
  /** The printed name of the vehicle they are in (`Investigator.vehicle`), left out while in none. */
  vehicle?: CardName;
  /** Whether they are captured (`Investigator.captured`, A Light in the Fog), left out while free. */
  captured?: true;
  clues: number;
  resources: number;
  /** The health `damage` counts down from: the printed one, changed by the cards in play (`withModifiedLimits`). */
  health: number;
  damage: number;
  /** The sanity `horror` counts down from: the printed one, changed by the cards in play (Dreams of R'lyeh). */
  sanity: number;
  horror: number;
  /** Doom on their player cards (their `doom` tokens), left out while there is none. */
  doom?: number;
  /** The keys they control (Rules Reference, "Keys"), in `BoardView.keys` order; left out while none. */
  keys?: Key[];
  /**
   * The hand size they discard down to in the upkeep phase (`handSize`), left out while the
   * cards in play leave it at the printed 8.
   */
  handSize?: number;
  /**
   * What the cards in play add to the cost of each card they play (`cardCostChange`), left out
   * while they change nothing. No card lowers it yet, so the play sheet words an increase only.
   */
  cardCostChange?: number;
  /** The printed willpower, intellect, combat and agility, the base of their skill tests. */
  skills: SkillValues;
  /** The lasting boosts of their skills (`Investigator.skillBoosts`), left out while there are none. */
  boosts?: Partial<SkillValues>;
  /** Their skill values now, with their boosts, the cards in play and the effects lasting a while (`skillValues`); the printed ones while nothing changes them. */
  skillValues: SkillValues;
  /** The picture of their investigator card (`Investigator.imageSrc`), when the card data has one. */
  image?: CardImagePath;
  /** Actions left this round (`Investigator.actionsRemaining`). */
  actions: number;
  /** They have taken their turn this round (`GameMeta.turnsTaken`). */
  turnTaken?: true;
  threatArea?: readonly CardName[];
  /** Printed names of the cards they control (`playArea` zone, e.g. Lita Chantler), left out while there are none. */
  controls?: readonly CardName[];
  /**
   * What the cards in play forbid them, verbs by noun (`forbiddenFor`): `{ clues: ['discover',
   * 'spend'] }` under The Masked Hunter, `{ cards: ['play'] }` under Dissonant Voices. The screen
   * offers none of it; absent when nothing is forbidden.
   */
  forbidden?: Forbidden;
  /**
   * What effects forbid them until the round ends (`GameMeta.lastingRestrictions`), oldest first:
   * Languor's one card type, which the players keep to themselves since the engine sees no
   * played or committed cards. Absent when there is none.
   */
  thisRound?: readonly InvestigatorRestriction[];
}

/**
 * One enemy in play: its printed name, the location it is at (its printed name), the
 * investigator it is engaged with, its damage and whether it is exhausted.
 * The last three are left out when there is none, so a list of enemies reads
 * like the table and asserts only what is there. It has no instance id: a
 * view compares whole (`toEqual`), and `BoardView.enemy` still accepts
 * `byId` to pick one of several copies.
 */
export interface EnemyView {
  name: CardName;
  /** The printed name of the location it is at. */
  at?: CardName;
  engagedWith?: InvestigatorId;
  /**
   * Its health for this game's player count, modifiers included (`enemyHealth`); left out when it
   * prints none.
   */
  health?: number;
  damage?: number;
  /** The doom on it (Cult of Umôrdhoth cultists gain doom), left out while there is none. */
  doom?: number;
  exhausted?: true;
  /**
   * It does not ready in this round's upkeep phase: `GameMeta.exhaustedThroughUpkeep` (The Winged
   * Serpent) or `GameMeta.cannotReadyThisRound` (The Terror of Devil Reef), as the upkeep is part of
   * the round.
   */
  exhaustedThroughUpkeep?: true;
  /** The printed names of the cards attached to it (Handcuffs), in play order; left out when none. */
  attachments?: CardName[];
  /**
   * The tokens on it of the kinds besides damage and doom (clues a card places on a Fanatic), left
   * out while there are none (`otherTokens`).
   */
  otherTokens?: CardTokens;
  /**
   * The keys on it; left out while none. The investigator who causes it to leave play takes them,
   * otherwise they go to its location (Rules Reference, "Keys").
   */
  keys?: Key[];
  /** Those of `keys` that lie face down (`KeyView.faceDown`); left out while none. */
  faceDownKeys?: Key[];
}

/**
 * A vehicle at a location (Devil Reef, Horror in High Gear: `CardStats.vehicle`) and the active
 * investigators in it (`Investigator.vehicle`), in seat order, as `BoardView.vehiclesAt` lists it:
 * the map draws it as a plate carrying their pawns, and its details offer each investigator at the
 * location the [fast] ability to get in or out.
 */
export interface VehicleView {
  card: CardFaceView;
  passengers: readonly InvestigatorId[];
  /** The one of `passengers` who drives a car (`driverOf`); absent while it is empty and for a boat. */
  driver?: InvestigatorId;
}

/**
 * One location on a map. `cards` are the printed names of the cards placed
 * unengaged at it (enemies and story assets; enemies engaged with an
 * investigator are in `enemies` of the `BoardView` only), `attachments` those
 * attached to it, both in play order.
 * Empty lists are left out, and so is doom while there is none. Only the
 * revealed side prints a shroud, so `revealed` decides whether it has one.
 */
export type LocationView = LocationViewBase &
  (
    | {
        revealed: true;
        /** Its shroud now, constant abilities included (`effectiveValue`). */
        shroud: number;
        /**
         * The shroud its revealed side prints (`CardStats.shroud`), which the map tile sets against
         * `shroud` to show what the cards in play change.
         */
        printedShroud: number;
        /**
         * The clue value its revealed side prints (`CardStats.clues`), "2 per investigator", from
         * which `clueValue` comes; kept as printed for views that tell the scaling.
         */
        printedClues: ScaledValue;
        /** What `printedClues` comes to for this game's player count, which the clues left read against. */
        clueValue: number;
        /**
         * The action abilities its revealed side prints ("[action] Resign."), whoever may take
         * them, in printed order, for drawing on the card; what the turn investigator may take
         * now is `BoardView.cardActions`. Absent when it prints none.
         */
        printedActions?: readonly PrintedActionView[];
        /**
         * Its own forced and reaction abilities as far as a pill can say them (`triggerSummary`,
         * Cellar's "after you enter: take 1 damage"), in printed order, while they are active
         * (`hasActiveAbilities`); one a pill can't tell whole is left to its text. Absent when
         * there is none.
         */
        triggers?: readonly TriggerSummary[];
        /**
         * The victory points its revealed side is worth (`cardPoints`), which the card draws as a
         * keyword chip in its text box. Absent when it has none.
         */
        victory?: number;
        /**
         * Set once it has no clues left and is worth victory or vengeance points (`isCleared`): it
         * goes to the victory display as the scenario ends, and `BoardView.victoryPoints` counts it
         * already, so the map marks its Victory as earned. Absent otherwise.
         */
        cleared?: true;
      }
    | { revealed: false }
  );

/** The barriers on the path from a location to the connecting location `to` (`LocationView.barriers`). */
interface BarriersView {
  to: InstanceId;
  count: number;
}

/** The card an agenda's or act's reverse side is printed as (`CardFaceView.reverseCard`). */
interface ReverseCardView {
  code: CardCode;
  /** That card's name and type, absent where the game's card data doesn't hold that card. */
  name?: CardName;
  type?: CardType;
}

/** What a `LocationView` shows on either side of the card. */
interface LocationViewBase {
  id: InstanceId;
  name: CardName;
  map: MapId;
  /** The picture of the side it shows (`CardStats.imageSrc` once revealed, else `backImageSrc`), when the card data has one. */
  image?: CardImagePath;
  /**
   * The connection symbol of the side it shows (`CardStats.symbol`, or `unrevealedSymbol` while
   * unrevealed where that differs), when the card data has one.
   */
  symbol?: LocationSymbol;
  /** The encounter set it belongs to (`CardStats.encounterCode`), whose icon its set medallion prints. */
  encounterSet?: EncounterSetCode;
  clues: number;
  doom?: number;
  /**
   * The tokens on it of the kinds besides clues and doom (horror Curtain Call places on a
   * location), left out while there are none (`otherTokens`).
   */
  otherTokens?: CardTokens;
  /**
   * The keys on it, which an investigator at it may take as a [free] ability once it has no clues;
   * left out while none.
   */
  keys?: Key[];
  /** Those of `keys` that lie face down, placed "without looking at it" (`KeyView.faceDown`); left out while none. */
  faceDownKeys?: Key[];
  /**
   * Its keys are taken only by its own abilities, never by the [free] one every cleared location
   * gives (`CardStats.keysOnlyByItsAbilities`); left out otherwise.
   */
  keysOnlyByItsAbilities?: true;
  /**
   * Its flood token (Rules Reference, "Flood Tokens"): partially or fully flooded; left out while
   * it is unflooded (`CardInstance.flood`).
   */
  flood?: Exclude<FloodLevel, 'unflooded'>;
  /**
   * The barriers between it and its connecting locations (In Too Deep, `Board.barriers`): how many
   * stand on the path to each location `to`; left out while there are none.
   */
  barriers?: BarriersView[];
  investigators?: InvestigatorId[];
  cards?: CardName[];
  attachments?: CardName[];
  /** How many facedown cards lie beneath it (Smoke and Mirrors' suspects); absent when none. */
  facedownBeneath?: number;
  /**
   * The investigator it lies in front of (`CardInstance.inFrontOf`), whose lane the screen draws
   * it in; absent for a location on the map of the table.
   */
  inFrontOf?: InvestigatorId;
  /**
   * What the cards in play forbid at it (`isRestricted`): moving into it (the Parlor's barrier),
   * investigating it (Locked Door), for the investigator whose turn it is where that matters (a
   * location in front of another investigator). The screen offers neither; absent when nothing
   * is forbidden.
   */
  forbidden?: LocationRestriction[];
}

/**
 * One map as the screen draws it: its locations in map order, the book layout cell of each one
 * that has a cell (`GameMap.layout`, without cells of locations that have left the map) and its
 * connections between them. An edge to a location on another map is left out, since one map's
 * drawing cannot show it. They are the `openConnections`: printed, declared and made for a while.
 */
export interface MapView {
  id: MapId;
  name: string;
  visible: boolean;
  locations: readonly LocationView[];
  cells: Readonly<Record<InstanceId, GridCell>>;
  connections: readonly Edge[];
  /**
   * The enemies at each of its locations that has any, engaged ones included (an engaged enemy is
   * at its investigator's location), in card order. Keyed by id rather than read from
   * `EnemyView.at`, since two copies of a location share a name.
   */
  enemies: Readonly<Record<InstanceId, readonly MapEnemyView[]>>;
  /**
   * The cells holding empty space (`GameMap.emptySpace`, Before the Black Throne's Cosmos), in the
   * order they were placed: no location stands there, but the grid counts them for distance.
   */
  emptySpace: readonly GridCell[];
}

/**
 * What an enemy's card prints, for drawing it in full (`BoardView.enemyStats`): its fight and evade
 * now (constant abilities included), its attack, traits, keywords and victory points, and the
 * picture of its card. Its health and damage are on its `EnemyView`.
 */
export interface EnemyStatsView {
  /** The picture of its card (`CardStats.imageSrc`), when the card data has one. */
  image?: CardImagePath;
  /** The encounter set it belongs to (`CardStats.encounterCode`), whose icon its set medallion prints. */
  encounterSet?: EncounterSetCode;
  fight: number;
  evade: number;
  attack: { damage: number; horror: number };
  traits: readonly Trait[];
  keywords: readonly Keyword[];
  victory?: number;
}

/**
 * A card as the players pick it up to read it (`BoardView.cardsIn`): its printed name, type and
 * traits, and the pictures of its front and back when the card data has them. The card zoom shows
 * a picture and falls back to the rest without one.
 */
export interface CardFaceView {
  /** The card in play, to act on it (`BoardView.cardActions` by `cardId`). */
  id: InstanceId;
  /** Its card code (`CardStats.code`), by which the screen looks up the text it prints in the card catalog. */
  code: CardCode;
  name: CardName;
  type: CardType;
  traits: readonly Trait[];
  /** The picture of its front (`CardStats.imageSrc`). */
  image?: CardImagePath;
  /** The picture of its back (`CardStats.backImageSrc`), for a card with two sides. */
  backImage?: CardImagePath;
  /**
   * The card its reverse side is printed as (`CardStats.reverseCard`): an agenda or act whose
   * back is an enemy, a location or a Bystander, which the screen shows upright with that card's
   * name and text.
   */
  reverseCard?: ReverseCardView;
  /** The encounter set it belongs to (`CardStats.encounterCode`), whose icon its set medallion prints. */
  encounterSet?: EncounterSetCode;
  /** Its text box counts as blank until the turn ends (`isBlank`, Roald Ellsworth); absent otherwise. */
  blank?: true;
  /** It is exhausted, turned sideways (`ExhaustCard`); absent while it is ready. */
  exhausted?: true;
  /** The investigator whose deck the card came from (`CardInstance.owner`), a drawn weakness; absent for an encounter card. */
  owner?: InvestigatorId;
  /**
   * What the card changes on the card it is attached to now (`HostChange`), in the order its card
   * lists them: Obscuring Fog's shroud +2. Absent for a card attached to nothing or changing
   * nothing the app tracks; the map's slips draw them as chips.
   */
  hostChanges?: readonly HostChange[];
  /**
   * The card turns over by hand (`FlipCard`): it has a back of its own (`CardStats.back`). Absent
   * otherwise; an unrevealed location turns over by its reveal.
   */
  turnsOver?: true;
  /** Where the card usually goes when drawn and done by hand (`CardStats.usualPlaces`); absent when nobody said. */
  usualPlaces?: UsualPlaces;
  /** The tests its revelation asks for when it is done by hand (`CardStats.revelationTests`); absent when nobody said. */
  revelationTests?: readonly RevelationTest[];
  /**
   * The damage and horror that defeat an asset with health or sanity (`assetLimits`), which the
   * investigator panel shows as a row with what is left; absent for every other card.
   */
  limits?: AssetLimits;
  /** The damage and horror its revelation deals when it is done by hand (`CardStats.revelationWounds`); absent when nobody said. */
  revelationWounds?: readonly RevelationWounds[];
  /** The doom its revelation places when it is done by hand (`CardStats.revelationDoom`); absent when nobody said. */
  revelationDoom?: readonly RevelationDoom[];
}

/**
 * One thing an attached card changes on its host (`CardFaceView.hostChanges`), read from the same
 * active modifiers that the host's values and costs add up (`modifiersOn`), so a chip never says
 * more or less than the shroud disc and the action costs count:
 * - `value`: a printed value raised or lowered (Obscuring Fog: shroud +2).
 * - `actionCost`: actions aimed at the host that cost more (Arcane Lock: enter and leave +1).
 * - `cannot`: a "cannot" that holds for the host (`hostRestrictions`, the same restrictions the
 *   handlers check): Locked Door's `investigate`, Barricade's `enemiesMoveInto` with the traits it
 *   spares, Handcuffs' `ready`.
 * - `trigger`: a forced or reaction ability of the card that a chip can say (`triggerSummary`):
 *   Obscuring Fog's "after attached location is successfully investigated: discard it".
 */
export type HostChange =
  | { kind: 'value'; value: CardValue; by: number }
  | { kind: 'actionCost'; actions: readonly LocationAction[]; by: number }
  | { kind: 'cannot'; cannot: Exclude<HostRestriction['cannot'], 'enemiesMoveInto'> }
  | { kind: 'cannot'; cannot: 'enemiesMoveInto'; exceptTraits?: readonly Trait[] }
  | ({ kind: 'trigger' } & TriggerSummary);

/** The tokens on a card by kind (`BoardView.tokensOn`), each kind left out while there is none. */
export type CardTokens = Readonly<Partial<Record<TokenKind, number>>>;

/** A basic action against an enemy (`BoardView.enemyActions`). */
export type EnemyAction = 'fight' | 'evade' | 'engage';

const ENEMY_ACTIONS: readonly EnemyAction[] = ['fight', 'evade', 'engage'];

/**
 * One card action the investigator may take in their turn (`BoardView.cardActions`): the card by
 * id and printed name, the index `UseCardAction.action` takes, and its designator, which names the
 * action when it has one (Resign, Parley).
 */
export interface CardActionView extends OfferedCardAction {
  readonly card: CardName;
}

/**
 * One investigator who may pay towards a group clue cost (`BoardView.cluePayers`): the clues they
 * hold and the ones the engine's split has them pay (`defaultCluePayments`), where the players'
 * own split starts.
 */
export interface CluePayerView {
  readonly id: InvestigatorId;
  readonly name: CardName;
  /** The picture of their investigator card (`InvestigatorView.image`), when the card data has one. */
  readonly image?: CardImagePath;
  readonly clues: number;
  readonly pays: number;
}

/**
 * The investigators a player card's effect on one enemy can apply to (`BoardView.enemyCardEffects`):
 * who can evade it and whom it can engage, without a test or an action, and who can swap places with
 * it (`SwapPlaces`).
 */
export interface EnemyCardEffectsView {
  readonly evade: readonly InvestigatorId[];
  readonly engage: readonly InvestigatorId[];
  /**
   * The active investigators at another location, as Ethereal Slip swaps "a non-Elite enemy"
   * with you; none for an Elite enemy. How far away it may be (up to 2 connections, or any
   * revealed location) is the players' to judge.
   */
  readonly swap: readonly InvestigatorId[];
}

/**
 * An enemy on a map (`MapView.enemies`) or in a threat area (`BoardView.enemiesEngagedWith`): its
 * `EnemyView` with its instance id, since those are where the players act on an enemy (drag it to
 * move or engage it, fight or evade it), and copies share a name.
 */
export type MapEnemyView = EnemyView & {
  id: InstanceId;
  /**
   * The picture of its front (`CardStats.imageSrc`), whose art its token shows, when the card data
   * has one. Not on `EnemyView`, which tests compare whole.
   */
  image?: CardImagePath;
};

/**
 * The current agenda (`id`, to act on it), its name, the doom on the card itself and, when it has
 * one, the doom threshold for the player count. The threshold is compared with `doomCounted`, all
 * doom in play but that on other agendas, not with `doom`.
 */
export interface AgendaView {
  id: InstanceId;
  name: CardName;
  /** The picture of its front, the side in play (`CardStats.imageSrc`), when the card data has one. */
  image?: CardImagePath;
  /** The encounter set it belongs to (`CardStats.encounterCode`), whose icon its title prints. */
  encounterSet?: EncounterSetCode;
  doom: number;
  /**
   * The doom its threshold is compared with (`doomTowards`): all doom in play, but that on the
   * other current agendas while several agenda decks are in play.
   */
  doomCounted: number;
  threshold?: number;
  /**
   * Set when something else takes its doom (a `breachesInstead` `TokenReplacement`): The Chariot · VII
   * (In the Clutches of Chaos), where the mythos phase places breaches on random locations instead.
   */
  doomInstead?: true;
  /** Which further agenda deck it tops (`DeckNumber`); absent for the first. */
  number?: DeckNumber;
}

/**
 * The current act like `AgendaView`: its name, the clue tokens on it and, when clues advance it,
 * how (`ActAdvance`).
 */
export interface ActView {
  id: InstanceId;
  name: CardName;
  /** The picture of its front, the side in play (`CardStats.imageSrc`), when the card data has one. */
  image?: CardImagePath;
  /** The encounter set it belongs to (`CardStats.encounterCode`), whose icon its title prints. */
  encounterSet?: EncounterSetCode;
  clues: number;
  advance?: ActAdvance;
  /** Which further act deck it tops (`DeckNumber`); absent for the first. */
  number?: DeckNumber;
}

/**
 * A card an agenda or act deck can advance to instead of its next one (`Advance.to`,
 * `BoardView.advanceTargets`) or be reset to (`ResetDeck`, `BoardView.resetTargets`): its name
 * and stage ("Agenda 1a"), and where it lies now: in the deck (the current card among them), set
 * aside, or out of the game (advanced before).
 */
export interface AdvanceTarget {
  readonly id: InstanceId;
  readonly name: CardName;
  readonly stage?: CardStage;
  readonly from: 'deck' | 'setAside' | 'outOfGame';
}

/**
 * How clues advance the current act, with the clues it needs for the starting player count:
 * the investigators (at one location, if it names one) spend the clues they hold (`spendClues`,
 * its `advanceBySpendingClues` action, which the turn's investigator takes), or it advances itself once enough clues lie on it
 * (`cluesOnAct`, an objective like Disrupting the Ritual's, `whenTokensOnSelf`), or the
 * investigators (at one location, if it names one) may spend them when the round ends
 * (`spendCluesAtRoundEnd`, The Barrier's `advanceBySpendingCluesAtRoundEnd`, which asks then):
 * `held` counts only theirs. A spend whose objective asks more of the table than the clues
 * (`ActAdvanceRule`'s `onlyIf`, The Cave of Darkness: no clues left on the Black Cave) is
 * `unmet` while that doesn't hold, so the app doesn't offer an advance the engine would refuse.
 */
export type ActAdvance =
  | {
      readonly kind: 'spendClues';
      readonly held: number;
      readonly threshold: number;
      readonly unmet?: true;
    }
  | { readonly kind: 'spendCluesAtRoundEnd'; readonly held: number; readonly threshold: number }
  | { readonly kind: 'cluesOnAct'; readonly threshold: number };

/**
 * One open decision as the players see it: the question (`prompt`, the
 * engine's i18n key), the card it is `about`, the investigator it is `for`
 * (the one tested or attacked, who answers it), the dialog `kind`, the test of
 * a skill test, the options by readable name (`optionName`), the `labels` the
 * UI translates for the names that are not their own label (`does not provoke`
 * is `decision.doesNotProvoke`, while an investigator's name or a scenario's
 * key is), and, for options whose counts the players confirm or adjust, the
 * range of each count by option name (`counts`).
 */
export interface DecisionView extends ChoiceView {
  kind: Decision['kind'];
  /**
   * Whether steps on the board are taken while the decision is open: it waits for steps by hand
   * (`waitsForStepsByHand`) or stands at a player window of the rules (`opensPlayerWindow`: a
   * skill test, an enemy phase attack). Otherwise only an investigator's payments are
   * (`CommandSpec.paysWhilePending`), and a clue moved to or from a location waits. Left out
   * otherwise.
   */
  takesStepsByHand?: true;
  /**
   * The printed name of the card the decision is about (`Decision.subject`), else of the encounter
   * card whose revelation asks it, the same card as `card`: a question a revelation asks ("which
   * skill do you test?") names the card that asks it.
   */
  about?: CardName;
  /** For a reminder that came back (MF.20): the moment it came back at (`Decision.moment`). */
  moment?: ReminderTrigger;
  /**
   * Only for a basic action's skill test: the card it is about (`Decision.subject`), the location
   * investigated or the enemy fought or evaded, which can be elsewhere than the tester (In the Know), so the draw
   * reads that location's extra token (`BoardView.revealRules`).
   */
  testSubject?: InstanceId;
  /**
   * The card the dialog shows beside its question: the card the decision is about, else the
   * encounter card whose revelation asks it (`BoardView.resolving`), so a test an encounter card
   * starts shows that card too.
   */
  card?: CardFaceView;
  /**
   * The cards of the decisions that ask the same of the same players after this one, in the order
   * they wait, at most two (several enemies' attacks of opportunity on one investigator), so the
   * dialog fans them behind `card`.
   */
  waiting?: readonly CardFaceView[];
  for?: InvestigatorId;
  /**
   * The investigators who may take over the drawn card this question or by-hand page is about,
   * "considered to have drawn that encounter card, instead" (`drawerChoices`, `ChangeDrawer`).
   */
  drawerChoices?: readonly InvestigatorId[];
  test?: SkillTest;
  /** The basic action a skill test belongs to (`SkillTest.action`), which says what its pass `amount` counts. */
  action?: TestedAction;
  /**
   * The outcomes whose margin changes what they do (`dependsOnMargin`: a `ForEachPoint` or a
   * `ByMargin`), so the dialog asks how much the test passed or failed by when
   * no draw in the app worked it out.
   */
  asksMargin?: readonly SkillTestOutcome[];
  /**
   * By option name, the clues an option spends as a group whose split the players choose
   * (`DecisionOption.splitsClues`; In the Clutches of Chaos's acts 1, spent as soon as held, and
   * The Untamed Wilds' act 1, spent as the round ends): the screen asks who pays (`BoardView.cluePayers`) and answers with that `spend`.
   */
  splitsClues?: Readonly<Record<string, number>>;
  /**
   * The options, by name, whose damage and horror the investigator may assign to their assets
   * (`DecisionOption.assignsWounds`: an attack, a card's wounds): an answer to one of them may say
   * what each such asset takes (`ResolveDecision.assets`).
   */
  assignsWounds?: readonly string[];
  /**
   * By option name, the choice that option asks right after it is picked (`followUpChoice`: a
   * failed test's "you must either …"), so the dialog offers it under the option.
   */
  followUps?: Record<string, ChoiceView>;
  /**
   * By option name, the location in play an option picks (`DecisionOption.target`: where an enemy
   * spawns or moves), so the players can answer by tapping it on the map.
   */
  locations?: Record<string, InstanceId>;
  /**
   * By option name, the map cell an option puts a card in (`DecisionOption.place`: where a location
   * drawn from the Cosmos connects), so the players can answer by tapping it on the map. Such an
   * option is not in `locations`, although its target is the location it connects to.
   */
  places?: Record<string, DecisionPlace>;
  /**
   * By option name, the card drawn from the Cosmos an option puts into play and whether its
   * instruction can be followed now (`DecisionOption.cosmos`), so the screen lays the drawn cards
   * out in a tray, each marked whether it connects or goes back.
   */
  cosmos?: Record<string, CosmosCardView>;
  /** For an attack of opportunity, the action that provoked it and waits until the attacks are answered. */
  provokedBy?: ProvokingActionView;
}

/**
 * A question and its answers as the players see them (a `DecisionView`, or the choice one of its
 * options asks next): the question (`prompt`, the engine's i18n key), the options by readable name
 * (`optionName`), the `labels` the UI translates for names that are not their own label, and the
 * counts of the options that have them.
 */
export interface ChoiceView {
  prompt: string;
  options: string[];
  labels?: Record<string, string>;
  /**
   * The counts the players confirm or adjust by option name, each with its default and limits:
   * `amount` (the clues a passed investigation discovers, the damage a passed fight deals) and
   * the named ones (`{ attack: { damage: { default: 1, min: 0 }, horror: … } }`). The answer
   * carries them as `ResolveDecision.amounts`.
   */
  counts?: Record<string, DecisionCounts>;
  /**
   * The most an option's named counts may add up to, by option name (`DecisionOption.amountsAtMost`:
   * damage and horror divided from one total), so the screen stops raising one where the others
   * leave nothing more.
   */
  countsAtMost?: Record<string, number>;
}

/**
 * The action an attack of opportunity waits on (`DecisionView.provokedBy`, the queued `HeldAction`):
 * its command and, for one aimed at a card, that card's printed name (where a move goes, the
 * location investigated, the enemy engaged, the card whose action is used).
 */
export interface ProvokingActionView {
  action: HeldAction['type'];
  card?: CardName;
}

/** The counts of one option of a `DecisionView`: its `amount` and its named amounts. */
export type DecisionCounts = Partial<Record<NamedAmount, AmountRange>>;

/**
 * One card in an encounter pile (`EncounterPilesView`): its id and code to act on it, its printed
 * name, type and traits, the picture of its front and its victory points where it prints them.
 */
export interface EncounterCardView {
  id: InstanceId;
  code: CardCode;
  name: CardName;
  type: CardType;
  /**
   * Its printed traits, for the deck search's filters ("a [[Ghoul]] enemy", MF.21d): every pile this
   * view lists is out of play, where no effect changes a card (RR "In Play and Out of Play").
   */
  traits: readonly Trait[];
  /** The picture of its front (`CardStats.imageSrc`), when the card data has one. */
  image?: CardImagePath;
  victory?: number;
  /** Its "Vengeance X" (The Forgotten Age), a printed 0 included (`cardPoints`). */
  vengeance?: number;
}

/**
 * A location an Explore found that waits set aside (`EncounterPilesView.explored`): the card and
 * the investigator whose Explore found it, who moves to it once the players place it,
 * unless a card keeps them where they are (`explorerStays`, No Turning Back); the location's own
 * text comes before that move (`CardStats.explorerMovesLater`, Snake Pit) with `explorerMovesLater`.
 * One of two the same Explore found (Forked Path) has `explorerChooses`: once both are placed, the
 * explorer chooses where to move.
 */
export interface ExploredLocationView {
  card: EncounterCardView;
  explorer: InvestigatorId;
  explorerStays?: true;
  explorerMovesLater?: true;
  explorerChooses?: true;
}

/**
 * The encounter piles as the screen shows them (`BoardView.encounter`): how many cards are left in
 * the deck (face down, so only the count), the discard pile top first, the set-aside cards and the
 * victory display in card order.
 */
export interface EncounterPilesView {
  deckCount: number;
  /**
   * The encounter deck's cards, top first, for a search of the deck ("search the encounter deck
   * for …", MH.7c); the screen shows them only while the players search.
   */
  deck: readonly EncounterCardView[];
  discard: readonly EncounterCardView[];
  setAside: readonly EncounterCardView[];
  /**
   * The set-aside locations an Explore found (`CardInstance.exploredBy`), each with its explorer,
   * in card order: they wait for the players to put them into play, so the screen keeps asking
   * for them until they are placed.
   */
  explored: readonly ExploredLocationView[];
  victoryDisplay: readonly EncounterCardView[];
  /**
   * The revealed locations in play with no clues left that print victory or vengeance
   * (`clearedLocations`): they go to the victory display as the scenario ends, so
   * `BoardView.victoryPoints` counts them already, and the screen lists them with the display.
   */
  clearedLocations: readonly EncounterCardView[];
  /** The cards beneath the current act (Smoke and Mirrors' interrogated suspects), top first. */
  beneathAct: readonly EncounterCardView[];
  /** The cards in play next to the act deck, in the order they were put there. */
  nextToAct: readonly EncounterCardView[];
  /** The cards in play next to the agenda deck (Tough Crowd), in the order they were put there. */
  nextToAgenda: readonly EncounterCardView[];
  /**
   * The scenario's own decks (`ScenarioDefinition.scenarioDecks`), in its order, each also while
   * empty, then any other deck that holds cards (one a test or a card effect filled).
   */
  scenarioDecks: readonly ScenarioDeckView[];
  /**
   * The enemies in the pursuit area (`Zone` `pursuit`), in the order they went there: present for a
   * scenario that has one (`ScenarioDefinition.pursuitArea`), even while empty, and for any other
   * while a card lies there.
   */
  pursuit?: readonly EncounterCardView[];
  /**
   * Which area `pursuit` is, for the screen to name it: The Depths of Yoth's pursuit area or The
   * Innsmouth Conspiracy's depths (`ScenarioDefinition.pursuitArea`); the pursuit area for a
   * scenario that declares none.
   */
  pursuitArea?: PursuitArea;
  /**
   * The scenario's second encounter deck (`ScenarioDefinition.secondEncounterDeck`, The Wages of
   * Sin's spectral deck) with its own discard pile, which the screen shows beside the standard
   * ones; none in a scenario with one encounter deck.
   */
  secondDeck?: SecondEncounterPilesView;
}

/**
 * The second encounter deck as the screen shows it (`EncounterPilesView.secondDeck`): its name,
 * which the screen translates, its cards top first (seen only while the players search it) and its
 * discard pile top first.
 */
export interface SecondEncounterPilesView {
  name: EncounterDeckName;
  deck: readonly EncounterCardView[];
  discard: readonly EncounterCardView[];
}

/**
 * One deck of the scenario's own as the screen shows it beside the encounter deck: its name,
 * which the screen translates, and its cards top first. The players see only the count and the
 * cards while they search it, like the encounter deck's.
 */
export interface ScenarioDeckView {
  deck: ScenarioDeck;
  cards: readonly EncounterCardView[];
}

/**
 * The side of the scenario reference card a game plays with (`BoardView.reference`): the card's
 * `code` (`ScenarioDefinition.referenceCode`, by which the screen finds its printed texts), the
 * side its `difficulty` picks (`pickReferenceSide`) and one row per symbol token that side
 * defines, in the order the card prints them (`SYMBOL_TOKENS`). The screen draws it as the
 * scenario card.
 */
export interface ReferenceView {
  code: CardCode;
  /**
   * The scenario's own encounter set, whose icon the card prints on its medallion: the current
   * agenda's (`AgendaView.encounterSet`), since a scenario's agendas, acts and reference card all
   * belong to that set.
   */
  encounterSet?: EncounterSetCode;
  difficulty: Difficulty;
  side: ReferenceSide;
  rows: readonly ReferenceRowView[];
}

/** One symbol token's row on the reference card: its printed modifier, if any, and its effect text's key. */
export interface ReferenceRowView extends SymbolTokenEffect {
  token: SymbolToken;
  /**
   * The outcomes whose margin the token's effect reads: a fail's ("For each point you fail by",
   * the tablet of In the Clutches of Chaos), a pass's ("If you do not succeed by at least 1", the
   * cultist of Shattered Aeons). That answer after a draw of it in the app needs the margin, even
   * where the draw suggested the other outcome (`DecisionView.asksMargin` only knows the options'
   * own effects). Absent when it reads none.
   */
  marginMatters?: readonly SkillTestOutcome[];
}

/**
 * The encounter card being resolved (`BoardView.resolving`): a drawn card waits in the `resolving`
 * zone while its revelation asks the players something. `drawnBy` is the investigator it was drawn
 * for (from its queued placement), and `keywords` the keywords it has now (`cardKeywords`), plus
 * surge when it gained surge while resolving.
 */
export interface ResolvingCardView extends EncounterCardView {
  drawnBy?: InvestigatorId;
  keywords: readonly Keyword[];
}

/**
 * Where a card is, in the players' words (`BoardView.placeOf`): a pile, an investigator's threat
 * area, engaged with an investigator, at a location by its printed name, or attached to a card. Any
 * other zone (a deck of the act or agenda, out of the game) is `elsewhere`.
 */
export type CardPlaceView =
  /** In an encounter deck or discard pile: the second deck's by its name (`deck`). */
  | { kind: 'encounterDeck' | 'encounterDiscard'; deck?: EncounterDeckName }
  | {
      kind: 'setAside' | 'pursuit' | 'victoryDisplay' | 'resolving' | 'elsewhere';
    }
  | { kind: 'threatArea' | 'engaged' | 'playArea'; investigator: InvestigatorId }
  | { kind: 'atLocation'; location: CardName }
  | { kind: 'attachedTo'; card: CardName }
  /** Beneath a card, such as a location or the act. */
  | { kind: 'beneath'; card: CardName }
  /** In play next to the act or agenda deck (Tough Crowd). */
  | { kind: 'nextToDeck'; deck: StageDeck }
  /** In a deck of the scenario's own (The Midnight Masks' Cultist deck). */
  | { kind: 'scenarioDeck'; deck: ScenarioDeck };

/** One enemy attack enemy step 3.3 lists: the enemy by printed name and the investigator it attacks. */
export interface DueAttackView {
  enemy: CardName;
  investigator: InvestigatorId;
}

/**
 * One key and where it is (`BoardView.keys`). `faceDown` marks one lying face down, whose colour
 * the players don't know yet: the screen shows the universal key side and no name.
 */
export interface KeyView {
  key: Key;
  place: KeyPlace;
  faceDown?: true;
}

/**
 * The board read back in game language: structured views of the investigators,
 * enemies, locations, agenda, act and open decisions, plus finders that fail
 * with a `TableError` instead of returning nothing. Tests assert on these
 * (`expect(board.investigator(alice)).toMatchObject({ clues: 1 })`) rather than
 * on raw state or on `formatBoard` text. It wraps one state and derives each
 * view when read, so a reader pays only for the parts it asks for and every
 * view reads from the same sources as the engine (no copy to fall out of
 * date). Build a new one with `boardView` after each command.
 */
export class BoardView {
  constructor(
    private readonly ctx: EngineContext,
    private readonly state: GameState,
  ) {}

  get round(): number {
    return this.state.meta.round;
  }

  get phase(): Phase {
    return this.state.meta.phase;
  }

  /** The step the phase assistant is at: the next one still to run. */
  get step(): PhaseStepId | undefined {
    return this.state.meta.steps[0]?.id;
  }

  /** The investigator whose turn is in progress; absent between turns. */
  get turn(): InvestigatorId | undefined {
    return this.state.meta.turn?.investigatorId;
  }

  get lead(): InvestigatorId | undefined {
    return this.state.meta.leadInvestigator;
  }

  get ended(): boolean {
    return this.state.meta.ended === true;
  }

  get resolution(): ResolutionId | undefined {
    return this.state.meta.resolution;
  }

  /**
   * The resolutions the scenario defines (`ScenarioResolutions.byId`), in the guide's order: those
   * the players can end the game with by hand (`EndScenario`) when the engine leaves the act's
   * objective to them. Empty for a scenario without any.
   */
  get resolutions(): readonly ResolutionId[] {
    const resolutions = this.ctx.scenario?.resolutions;
    return resolutions ? resolutionIds(resolutions) : [];
  }

  get investigators(): readonly InvestigatorView[] {
    return this.state.investigators.map((inv) => investigatorView(this.ctx, this.state, inv));
  }

  /**
   * Every picture the game can show: both sides of each card in it, in or out of play (the
   * encounter deck and set-aside cards included), and each investigator's card, without repeats.
   * The screen downloads them before a game at a table without network (M6.4).
   */
  get pictures(): readonly CardImagePath[] {
    const cards = Object.values(this.state.cards).flatMap(({ code }) => {
      const { imageSrc, backImageSrc } = cardStats(this.ctx.cards, code);
      return [imageSrc, backImageSrc];
    });
    const investigators = this.state.investigators.map(({ imageSrc }) => imageSrc);
    return unique(
      [...cards, ...investigators].filter((path): path is CardImagePath => path !== undefined),
    );
  }

  /**
   * The code of every card in the game, in or out of play (the encounter deck and set-aside cards
   * included), without repeats: the cards whose printed texts make up the scenario's table profile
   * (`tableProfileOf`), which the screen reads from the card catalog, as the engine holds no text.
   */
  get cardCodes(): readonly CardCode[] {
    return unique(Object.values(this.state.cards).map(({ code }) => code));
  }

  /** Enemies in play, in card order. */
  get enemies(): readonly EnemyView[] {
    return enemiesInPlay(this.ctx, this.state).map((card) => enemyView(this.ctx, this.state, card));
  }

  /**
   * The enemies engaged with `investigator`, in card order: those in their threat area, with their
   * ids, since the threat area fights and evades them.
   */
  enemiesEngagedWith(investigator: InvestigatorId): readonly MapEnemyView[] {
    return enemiesInPlay(this.ctx, this.state)
      .map((enemy) => mapEnemyView(this.ctx, this.state, enemy))
      .filter(({ engagedWith }) => engagedWith === investigator);
  }

  /**
   * The actions `investigator`'s next basic `action` costs (`actionCost`): one, or more while a
   * card raises it (Frozen in Fear's first move, fight or evade each round); with `free`, only what
   * cards add to an action a card lets them take without spending one; with `to`, what entering
   * that location and leaving theirs adds to a move (Arcane Lock). What the screen counts off for
   * it and shows on its button.
   */
  actionCost(investigator: InvestigatorId, action: BasicAction, cost?: ActionCostQuery): number {
    return actionCost(this.ctx, this.state, investigator, action, cost);
  }

  /**
   * The basic actions `investigator` may take against `enemy` now, in this order: fight, evade,
   * engage. Each is a dry run of its command (`handle`, the events dropped), so the screen offers
   * only what the rules allow and they stay in the engine: evade only an enemy engaged with them
   * (or a massive one at their location), fight no unengaged aloof enemy, engage none engaged
   * with them already or massive, and all of them only at their location. Whether they have an
   * action left is not asked, since a card can let them take one for free.
   */
  enemyActions(investigator: InvestigatorId, enemy: InstanceId): readonly EnemyAction[] {
    const commands: Record<EnemyAction, Command> = {
      fight: { type: 'Fight', investigatorId: investigator, enemyId: enemy },
      evade: { type: 'Evade', investigatorId: investigator, enemyId: enemy },
      engage: { type: 'EngageEnemy', investigatorId: investigator, enemyId: enemy },
    };
    return ENEMY_ACTIONS.filter((action) => this.allows(commands[action]));
  }

  /**
   * Whom a player card's effect on `enemy` can apply to, for the enemy's card-effect buttons
   * ("automatically evade a non-Elite enemy at your location", "engage that enemy"), since the
   * players choose who plays the card: the active investigators at its location, in seat order.
   * `evade` keeps the one it is engaged with, or everyone there when it is unengaged and ready
   * (someone else's evade would leave it engaged, so it is not offered), `engage` those the players' `EngageEnemy` takes (not one engaged with it already, and
   * nobody for a massive enemy, which never enters a threat area).
   */
  enemyCardEffects(enemy: InstanceId): EnemyCardEffectsView {
    const card = requireCard(this.state.cards, enemy);
    const location = locationOfCard(this.state, card);
    const here = this.state.investigators.filter(
      (inv) => inv.status === 'active' && location !== undefined && inv.locationId === location,
    );
    const elsewhere = this.state.investigators.filter(
      (inv) =>
        inv.status === 'active' &&
        location !== undefined &&
        inv.locationId !== undefined &&
        inv.locationId !== location,
    );
    return {
      evade: here
        .filter(
          (inv) => isEngagedWith(card, inv) || (card.zone.kind !== 'engaged' && !card.exhausted),
        )
        .map(({ id }) => id),
      engage: here
        .filter((inv) =>
          this.allows({ type: 'EngageEnemy', enemyId: enemy, investigatorId: inv.id }),
        )
        .map(({ id }) => id),
      swap: traitsOf(this.ctx, this.state, card).includes(trait('Elite'))
        ? []
        : elsewhere.map(({ id }) => id),
    };
  }

  /** Whether `handle` takes `command` now: a dry run whose events are dropped. */
  private allows(command: Command): boolean {
    try {
      handle(this.ctx, this.state, command);
      return true;
    } catch (error) {
      // A refusal is the answer: the rules do not allow this command now.
      if (!(error instanceof CommandRejected)) throw error;
      return false;
    }
  }

  /**
   * The clues the investigators spend as a group to enter `location` (`enterCost`, Underground
   * Cistern's) while it is unrevealed; none once revealed or without such a cost. The screen asks who pays it
   * (`cluePayers`) and sends the split as `MoveInvestigator.spend`.
   */
  enterCost(location: InstanceId): number | undefined {
    return enterCost(this.ctx, this.state, requireCard(this.state.cards, location));
  }

  /**
   * Whether the group can pay `location`'s cost to enter (`enterCost`): those who may pay it (at
   * the location it names, Walter Gilman's Room's Moldy Halls, or anywhere) hold that many clues
   * no card forbids them to spend. A move button into it is off otherwise.
   */
  canEnter(location: InstanceId): boolean {
    return canPayEnterCost(this.ctx, this.state, requireCard(this.state.cards, location));
  }

  /**
   * Whether a card keeps the enemy with id `enemy` from moving into `location` (`isClosedToEnemy`:
   * its own "cannot enter", The Terror of Devil Reef and Cave locations; Barricade; an enemy that
   * cannot move). A hunter takes another equally short step or stays, so the play tester's hunter
   * check reads it to tell a blocked hunter from one that failed to move.
   */
  isClosedToEnemy(enemy: InstanceId, location: InstanceId): boolean {
    return isClosedToEnemy(
      this.ctx,
      this.state,
      requireCard(this.state.cards, enemy),
      requireCard(this.state.cards, location),
    );
  }

  /**
   * Who may pay a group clue cost of `required` that `first` takes the action for (the act's
   * advance, a `CardActionView.groupClues` cost): the active investigators no card forbids to spend
   * clues, in seat order, each with the clues they hold and what the engine's split has them pay
   * when the players name no payers (`first` all they can, then the others). With `payingFor`, the
   * card whose cost it is, only those where its group cost or round-end objective asks them to be
   * (`groupCostPlace`: Mysterious Gateway's Guest Hall, Exploring the Rainforest's non-[[Campsite]]
   * locations; a location's cost to enter, Walter Gilman's Room's Moldy Halls). The players change the split and send it as
   * `UseCardAction.spend`.
   */
  cluePayers(
    first: InvestigatorId,
    required: number,
    payingFor?: InstanceId,
  ): readonly CluePayerView[] {
    const card = payingFor === undefined ? undefined : requireCard(this.state.cards, payingFor);
    const at =
      card === undefined
        ? undefined
        : enterCost(this.ctx, this.state, card) !== undefined
          ? enterCostPayersAt(this.ctx, this.state, card)
          : groupCostPlace(this.ctx, this.state, card.id);
    const among = clueSpendersAt(this.ctx, this.state, at);
    const split = defaultCluePayments(this.ctx, this.state, first, required, among);
    return among.map((inv) => {
      const { name, image } = investigatorView(this.ctx, this.state, inv);
      const pays = split.find(({ investigatorId }) => investigatorId === inv.id)?.amount ?? 0;
      const clues = heldTokens(inv, 'clue');
      return image ? { id: inv.id, name, image, clues, pays } : { id: inv.id, name, clues, pays };
    });
  }

  /**
   * The card actions the cards in play offer `investigator` (`cardActionsOfferedTo`): a revealed
   * location's where they are, an enemy's at their location, a threat area's at its owner's
   * location, a controlled card's `whileControlled` ones for its controller, and the current
   * agenda's and act's, leaving out an action that would change
   * nothing now (`changesGameState`: no damage for "Heal 3 damage"). They take one in their turn. The act's
   * spend-clues advance is left out: `act.advance` shows it, with the clues it counts, and
   * `PlayTable.spendCluesToAdvanceAct` takes it.
   */
  cardActions(investigator: InvestigatorId): readonly CardActionView[] {
    return keptFor(cardActionViews, this.ctx, this.state, investigator, () =>
      this.freshCardActions(investigator),
    );
  }

  private freshCardActions(investigator: InvestigatorId): readonly CardActionView[] {
    const inv = requireInvestigator(this.state, investigator);
    const act = currentCard(this.state, 'act');
    const advance = act === undefined ? -1 : advanceActionOf(this.ctx, act);
    return cardActionsOfferedTo(this.ctx, this.state, inv)
      .filter(({ cardId, action }) => !(cardId === act?.id && action === advance))
      .filter(({ cardId, action }) =>
        changesGameState(this.ctx, this.state, {
          type: 'UseCardAction',
          investigatorId: investigator,
          cardId,
          action,
        }),
      )
      .map((offered) => ({
        ...offered,
        card: cardNameOf(this.ctx, requireCard(this.state.cards, offered.cardId)),
      }));
  }

  /**
   * The card action `cardActions` offers `investigator` on the card `card` at index `action`
   * (`UseCardAction.action`); `undefined` when it offers none there now.
   */
  cardAction(
    investigator: InvestigatorId,
    card: InstanceId,
    action: number,
  ): CardActionView | undefined {
    return this.cardActions(investigator).find(
      (offered) => offered.cardId === card && offered.action === action,
    );
  }

  /** Locations on a map, in map order. */
  get locations(): readonly LocationView[] {
    return locationsInMapOrder(this.state).map((id) =>
      locationView(this.ctx, this.state, requireCard(this.state.cards, id)),
    );
  }

  /** The maps of the board, in the order the scenario declared them. */
  get maps(): readonly MapView[] {
    return Object.entries(this.state.board.maps).map(([id, map]) =>
      mapView(this.ctx, this.state, id as MapId, map),
    );
  }

  /** The first agenda deck's current agenda; `agendas` lists every deck's. */
  get agenda(): AgendaView | undefined {
    return this.agendas[0];
  }

  /**
   * The current agenda of every agenda deck, the first deck's first (`currentCardIds`): Black
   * Stars Rise runs two side by side. Each further one carries its `number`.
   */
  get agendas(): readonly AgendaView[] {
    return currentCards(this.state, 'agenda').map(({ card, number }) =>
      agendaView(this.ctx, this.state, card, number),
    );
  }

  /** All doom the agenda's threshold counts: on every card in play and the players' (`doomInPlay`). */
  get doomInPlay(): number {
    return doomInPlay(this.state);
  }

  /** The first act deck's current act; `acts` lists every deck's. */
  get act(): ActView | undefined {
    return this.acts[0];
  }

  /** The current act of every act deck, like `agendas` (Threads of Fate runs three). */
  get acts(): readonly ActView[] {
    return currentCards(this.state, 'act').map(({ card, number }) =>
      actView(this.ctx, this.state, card, number),
    );
  }

  /**
   * The cards `deck` can advance to instead of its next one (`advanceTargets`), for the players'
   * Advance to…: the deck's later cards first, then set-aside ones.
   */
  advanceTargets(deck: StageDeck, number?: DeckNumber): readonly AdvanceTarget[] {
    return advanceTargets(this.ctx, this.state, deckRef(deck, number)).map((id) =>
      this.stageTarget(id),
    );
  }

  /**
   * The cards `deck` can be reset to (`resetTargets`), for the players' Reset to…: the current
   * card first, then those out of the game.
   */
  resetTargets(deck: StageDeck, number?: DeckNumber): readonly AdvanceTarget[] {
    return resetTargets(this.ctx, this.state, deckRef(deck, number)).map((id) =>
      this.stageTarget(id),
    );
  }

  private stageTarget(id: InstanceId): AdvanceTarget {
    const card = requireCard(this.state.cards, id);
    const { stage } = cardStats(this.ctx.cards, card.code);
    const from =
      card.zone.kind === 'setAside' || card.zone.kind === 'outOfGame' ? card.zone.kind : 'deck';
    return { id, name: cardNameOf(this.ctx, card), ...(stage ? { stage } : {}), from };
  }

  /**
   * The encounter deck's count, the discard pile, the set-aside cards, the victory display and the
   * cards beneath the act or next to the act or agenda deck.
   */
  get encounter(): EncounterPilesView {
    const second = this.ctx.scenario?.secondEncounterDeck;
    const cardsIn = (zone: Zone) =>
      cardsInZone(this.state, zone).map((id) =>
        encounterCardView(this.ctx, this.state, requireCard(this.state.cards, id)),
      );
    return {
      deckCount: cardsInZone(this.state, encounterDeck).length,
      deck: cardsIn(encounterDeck),
      discard: cardsIn(encounterDiscard),
      setAside: cardsIn(setAside),
      explored: cardsInZone(this.state, setAside).flatMap((id) => {
        const card = requireCard(this.state.cards, id);
        const { exploredBy } = card;
        if (exploredBy === undefined) return [];
        const stays = isKeptInPlace(
          this.ctx,
          this.state,
          requireInvestigator(this.state, exploredBy),
        );
        return [
          {
            card: encounterCardView(this.ctx, this.state, card),
            explorer: exploredBy,
            ...(stays && { explorerStays: true as const }),
            ...(cardStats(this.ctx.cards, card.code).explorerMovesLater && {
              explorerMovesLater: true as const,
            }),
            ...(card.exploredAlongside !== undefined && { explorerChooses: true as const }),
          },
        ];
      }),
      victoryDisplay: cardsIn(victoryDisplay),
      clearedLocations: clearedLocations(this.ctx, this.state).map((card) =>
        encounterCardView(this.ctx, this.state, card),
      ),
      beneathAct:
        this.state.act.current === undefined
          ? []
          : cardsIn({ kind: 'beneath', hostId: this.state.act.current }),
      nextToAct: cardsIn(nextToDeck('act')),
      nextToAgenda: cardsIn(nextToDeck('agenda')),
      scenarioDecks: scenarioDecksOf(this.ctx, this.state).map((deck) => ({
        deck,
        cards: cardsIn(scenarioDeck(deck)),
      })),
      ...((this.ctx.scenario?.pursuitArea || cardsInZone(this.state, pursuit).length > 0) && {
        pursuit: cardsIn(pursuit),
        pursuitArea: pursuitAreaOf(this.ctx.scenario),
      }),
      ...(second && {
        secondDeck: {
          name: second.name,
          deck: cardsIn(namedEncounterDeck(second.name)),
          discard: cardsIn(namedEncounterDiscard(second.name)),
        },
      }),
    };
  }

  /**
   * The latest card or investigator picked at random (`GameMeta.lastRandomPick`), so the view that
   * asked for the pick can show it; undefined before the first pick.
   */
  get lastRandomPick(): LastRandomPick | undefined {
    return this.state.meta.lastRandomPick;
  }

  /**
   * The named counters on the scenario card (`GameState.counters`), in the order the players added
   * them; none in a game that keeps none.
   */
  get scenarioCounters(): readonly ScenarioCounter[] {
    return this.state.counters ?? [];
  }

  /**
   * The token kinds of the scenario's own that the players place on locations and acts
   * (`ScenarioDefinition.scenarioTokens`, In the Clutches of Chaos's breaches); none in most.
   */
  get scenarioTokens(): readonly ScenarioTokenKind[] {
    return this.ctx.scenario?.scenarioTokens ?? [];
  }

  /**
   * Whether the players change flood levels on this scenario's locations
   * (`ScenarioDefinition.floods`, The Innsmouth Conspiracy); false in most.
   */
  get floods(): boolean {
    return this.ctx.scenario?.floods === true;
  }

  /**
   * Whether the players place and remove barriers between this scenario's locations
   * (`ScenarioDefinition.hasBarriers`, In Too Deep), or any stand on the board; false in most.
   */
  get hasBarriers(): boolean {
    return this.ctx.scenario?.hasBarriers === true || (this.state.board.barriers?.length ?? 0) > 0;
  }

  /**
   * The scenario's keys and where each is (`GameState.keys`), in the order they were first
   * placed; none in a scenario without keys.
   */
  get keys(): readonly KeyView[] {
    return keysOf(this.state).map((key) => ({
      key,
      place: keyPlace(this.state, key)!,
      ...(isKeyFaceDown(this.state, key) && { faceDown: true }),
    }));
  }

  /**
   * The lines and tallies the players wrote in the campaign log themselves (MH.7e,
   * `handWrittenRecords`), as the game's copy of the log holds them now; undefined in a standalone
   * game, which keeps no log.
   */
  get handWrittenRecords(): readonly HandWrittenRecord[] | undefined {
    return this.state.campaign && handWrittenRecords(this.state.campaign);
  }

  /**
   * The victory points the players have earned so far: the cards in the victory display and the
   * cleared locations that print victory (`victoryPoints`), as the scenario's resolution counts them.
   */
  get victoryPoints(): number {
    return victoryPoints(this.ctx, this.state);
  }

  /**
   * The vengeance points the players have gathered so far (`vengeancePoints`): the cards in the
   * victory display and the cleared locations that print vengeance, which join it as the scenario
   * ends, as `victoryPoints` counts victory. It is what the resolution adds to Yig's Fury; the
   * skull token and Curse of Yig count only the display itself during play (`vengeanceInDisplay`).
   */
  get vengeancePoints(): number {
    return vengeancePoints(this.ctx, this.state);
  }

  /** The encounter card being resolved, if a revelation waits for the players (`ResolvingCardView`). */
  get resolving(): ResolvingCardView | undefined {
    const [id] = cardsInZone(this.state, resolvingZone);
    return id === undefined ? undefined : this.resolvingCard(id);
  }

  /**
   * The encounter card `id` in the `resolving` zone (`ResolvingCardView`), which need not be the
   * first there: a drawn enemy's page (`drawnEnemyDecision`) shows the enemy, not the treachery
   * whose revelation drew it.
   */
  resolvingCard(id: InstanceId): ResolvingCardView {
    const card = requireCard(this.state.cards, id);
    const keywords = cardKeywords(this.ctx, this.state, card);
    const surged = card.gainedSurge && !keywords.some(({ name }) => name === 'surge');
    const placement = queuedPlacementOf(this.state, id);
    return {
      ...encounterCardView(this.ctx, this.state, card),
      ...(placement ? { drawnBy: placement.drawn.investigatorId } : {}),
      keywords: surged ? [...keywords, { name: 'surge' }] : keywords,
    };
  }

  /** The card `id` as the encounter piles show it, wherever it is now. */
  encounterCard(id: InstanceId): EncounterCardView {
    return encounterCardView(this.ctx, this.state, requireCard(this.state.cards, id));
  }

  /** Where the card `id` is now (`CardPlaceView`), e.g. where a drawn encounter card went. */
  placeOf(id: InstanceId): CardPlaceView {
    const { zone } = requireCard(this.state.cards, id);
    switch (zone.kind) {
      case 'encounterDeck':
      case 'encounterDiscard':
        return zone.deck === undefined ? { kind: zone.kind } : { kind: zone.kind, deck: zone.deck };
      case 'setAside':
      case 'pursuit':
      case 'victoryDisplay':
      case 'resolving':
        return { kind: zone.kind };
      case 'threatArea':
      case 'engaged':
      case 'playArea':
        return { kind: zone.kind, investigator: zone.investigatorId };
      case 'atLocation':
        return {
          kind: 'atLocation',
          location: cardNameOf(this.ctx, requireCard(this.state.cards, zone.locationId)),
        };
      case 'attachedTo':
      case 'beneath':
        return {
          kind: zone.kind,
          card: cardNameOf(this.ctx, requireCard(this.state.cards, zone.hostId)),
        };
      case 'nextToDeck':
        return { kind: zone.kind, deck: zone.deck };
      case 'scenarioDeck':
        return { kind: zone.kind, deck: zone.deck };
      case 'outOfGame':
      case 'drawn':
      case 'agendaDeck':
      case 'actDeck':
      case 'location':
        return { kind: 'elsewhere' };
      default:
        return assertNever(zone);
    }
  }

  /**
   * The scenario reference card side this game's difficulty plays with; absent on a board without
   * a scenario (`EngineContext.scenario`), which has no reference card.
   */
  get reference(): ReferenceView | undefined {
    const { scenario } = this.ctx;
    if (!scenario) return undefined;
    const { difficulty } = this.state.meta;
    const side = pickReferenceSide(difficulty);
    const effects = scenario.reference[side];
    const encounterSet = this.agenda?.encounterSet;
    return {
      code: scenario.referenceCode,
      ...(encounterSet === undefined ? {} : { encounterSet }),
      difficulty,
      side,
      rows: SYMBOL_TOKENS.flatMap((token) => {
        const effect = effects[token];
        if (!effect) return [];
        return [{ token, ...effect, ...withMarginMatters(effect) }];
      }),
    };
  }

  /** The chaos tokens in the bag for this scenario and difficulty, the players' to draw from. */
  get chaosBag(): readonly ChaosToken[] {
    return this.state.chaosBag;
  }

  /**
   * The modifier `token` gives any skill test of this game (`tokenModifier`), for the chaos bag to
   * list beside it; `undefined` where the test or the players decide it.
   */
  tokenModifier(token: ChaosToken): number | undefined {
    return tokenModifier(this.ctx, this.state, token);
  }

  /**
   * Whether the game is a scenario of a campaign (`GameState.campaign`), so a change to the chaos
   * bag can last for the rest of the campaign; a standalone game has no campaign to keep it.
   */
  get inCampaign(): boolean {
    return this.state.campaign !== undefined;
  }

  /** The tokens out of the bag because a card sealed them, each with the investigator or card holding it. */
  get sealedTokens(): readonly SealedToken[] {
    return this.state.sealedTokens;
  }

  /**
   * How many bless or curse tokens are left in their pool (`poolTokensLeft`), for the chaos bag to
   * show beside its add button; a card adds none while the pool is empty.
   */
  poolTokensLeft(token: PoolToken): number {
    return poolTokensLeft(token, this.state.chaosBag, this.state.sealedTokens);
  }

  /**
   * A skill test the players take at the table outside any decision, such as one a player card
   * asks for: the investigator's skill against the `test`'s difficulty, with the players'
   * `input` (their modifier and the tokens they drew), as `skillTestSuggestion` computes it at
   * their location on the board as the drawn tokens' effects leave it (`boardAsRevealed`), about `subject` for a basic action's test (`DecisionView.testSubject`: the
   * Hunting Nightgaunt evaded). Nothing is played: the game does not change.
   */
  skillTest(
    investigator: InvestigatorId,
    test: SkillTest,
    input: SkillTestInput = {},
    subject?: InstanceId,
  ): SkillTestSuggestion {
    const context = this.testContext(investigator, test, subject);
    const board = boardAsRevealed(this.ctx, this.state, context, input.tokens ?? []);
    return skillTestSuggestion(this.ctx, board, context, input);
  }

  /**
   * How likely that skill test is to pass when the players draw from the chaos bag
   * (`skillTestOdds`), with their modifier and any second skill but no token drawn yet. The skill
   * test dialog asks again with each extra committed icon.
   */
  skillTestOdds(
    investigator: InvestigatorId,
    test: SkillTest,
    input: Omit<SkillTestInput, 'tokens'> = {},
    subject?: InstanceId,
  ): SkillTestOdds {
    return skillTestOdds(
      this.ctx,
      this.state,
      this.testContext(investigator, test, subject),
      this.state.chaosBag,
      input,
    );
  }

  /**
   * What makes `investigator`'s `test` about `subject` (`DecisionView.testSubject`) reveal more
   * than one token now (`revealRules`: the symbol tokens that make them reveal another, a
   * location's extra token), for the draw of the skill test dialog and the play tester
   * (`drawTokens`, `continueDraw`).
   */
  revealRules(investigator: InvestigatorId, test: SkillTest, subject?: InstanceId): RevealRules {
    return revealRules(this.ctx, this.state, this.testContext(investigator, test, subject));
  }

  /** `investigator`'s `test` about `subject` at their location, as token values see it. */
  private testContext(
    investigator: InvestigatorId,
    test: SkillTest,
    subject?: InstanceId,
  ): SkillTestContext {
    const { locationId } = requireInvestigator(this.state, investigator);
    return {
      investigatorId: investigator,
      ...test,
      ...(locationId === undefined ? {} : { locationId }),
      ...(subject === undefined ? {} : { subject }),
    };
  }

  /**
   * What the card of the enemy with id `enemy` prints, for its details: fight, evade and the
   * damage and horror of its attack as they are now (modifiers included, `effectiveValue`),
   * its traits, keywords (gained ones included, `cardKeywords`) and victory points, and its picture. Kept apart from `EnemyView`, which every board read lists, since only the details
   * window needs them.
   */
  enemyStats(enemy: InstanceId): EnemyStatsView {
    const card = requireCard(this.state.cards, enemy);
    const stats = cardStats(this.ctx.cards, card.code);
    const { imageSrc, encounterCode, victory } = stats;
    return {
      ...(imageSrc === undefined ? {} : { image: imageSrc }),
      ...(encounterCode === undefined ? {} : { encounterSet: encounterCode }),
      fight: effectiveValue(this.ctx, this.state, card, 'fight'),
      evade: effectiveValue(this.ctx, this.state, card, 'evade'),
      attack: enemyAttackValues(this.ctx, this.state, card),
      traits: traitsOf(this.ctx, this.state, card),
      keywords: cardKeywords(this.ctx, this.state, card),
      ...(victory === undefined ? {} : { victory }),
    };
  }

  /** Open decisions, oldest first. */
  get decisions(): readonly DecisionView[] {
    return this.state.pending.map((decision) => decisionView(this.ctx, this.state, decision));
  }

  /** The attacks step 3.3 lists, in its order; empty outside that step. */
  get attacksDue(): readonly DueAttackView[] {
    return dueAttacks(this.ctx, this.state);
  }

  /**
   * The one investigator `matcher` picks (a bare `InvestigatorId` is
   * `byId(id)`); fails with the board attached if there is none or several.
   */
  investigator(ref: InvestigatorRef): InvestigatorView {
    const wanted = investigatorMatcher(ref);
    const matches = matchingInvestigators(this.state.investigators, wanted);
    const [only, ...others] = matches;
    if (!only) throw this.error(`no investigator ${describeMatcher(wanted)}`);
    if (others.length > 0)
      throw this.error(
        `${matches.length} investigators match ${describeMatcher(wanted)}; ` +
          `use one of ${matches.map((inv) => inv.id).join(', ')}`,
      );
    return investigatorView(this.ctx, this.state, only);
  }

  /**
   * One field of every investigator by id, in seat order
   * (`board.perInvestigator('clues')` is `{ roland: 1, daisy: 3 }`), so a test
   * asserts the whole table in one `toEqual`.
   */
  perInvestigator<K extends keyof InvestigatorView>(
    field: K,
  ): Record<InvestigatorId, InvestigatorView[K]> {
    return Object.fromEntries(this.investigators.map((inv) => [inv.id, inv[field]])) as Record<
      InvestigatorId,
      InvestigatorView[K]
    >;
  }

  /**
   * The locations a move from `location` can go to: its open connections on every map, a one-way
   * one only from its start (`neighbours`, which the move itself checks), so the screen can
   * offer a move there.
   */
  connectedTo(location: InstanceId): readonly InstanceId[] {
    return neighbours(this.ctx, this.state, location);
  }

  /**
   * The investigators still in the game on the map, in seat order: active and at a location. A
   * card can have any of them act outside their turn or away from their location (In the Know,
   * Marksmanship), so the details windows offer those ways for each of them.
   */
  get investigatorsInPlay(): readonly InvestigatorView[] {
    return this.state.investigators
      .filter((inv) => inv.status === 'active' && inv.locationId !== undefined)
      .map((inv) => investigatorView(this.ctx, this.state, inv));
  }

  /** The vehicles at `location`, in card order, each with who is in it. */
  vehiclesAt(location: InstanceId): readonly VehicleView[] {
    return cardsInZone(this.state, { kind: 'atLocation', locationId: location }).flatMap((id) => {
      const card = requireCard(this.state.cards, id);
      const vehicle = cardStats(this.ctx.cards, card.code).vehicle;
      if (!vehicle) return [];
      const passengers = this.state.investigators
        .filter((inv) => inv.status === 'active' && inv.vehicle === id)
        .map((inv) => inv.id);
      const driver = driverOf(this.ctx, this.state, id);
      return [
        {
          card: cardFaceOf(this.ctx, this.state, card),
          passengers,
          ...(driver === undefined ? {} : { driver }),
        },
      ];
    });
  }

  /** The investigators at `location`, in seat order, as its `LocationView.investigators` lists them. */
  investigatorsAt(location: InstanceId): readonly InvestigatorView[] {
    return this.state.investigators
      .filter((inv) => inv.locationId === location)
      .map((inv) => investigatorView(this.ctx, this.state, inv));
  }

  /**
   * The enemies at `location`, engaged ones included, in card order, as its map lists them
   * (`MapView.enemies`), so a screen showing one location needs no map.
   */
  enemiesAt(location: InstanceId): readonly MapEnemyView[] {
    return enemiesByLocation(this.ctx, this.state, [location])[location] ?? [];
  }

  /**
   * How many barriers stand between locations `a` and `b` (In Too Deep, `Board.barriers`), which
   * no investigator moves past, card effects included, unless one says to ignore them.
   */
  barriersBetween(a: InstanceId, b: InstanceId): number {
    return barriersBetween(this.state, a, b);
  }

  /** The location `investigator` stands at; none until setup places them. */
  locationOf(investigator: InvestigatorId): InstanceId | undefined {
    return requireInvestigator(this.state, investigator).locationId;
  }

  /**
   * The map the card `id` lies on: a location's own, else that of the location it is at
   * (`locationOfCard`: standing there, attached to a card there, in the threat area of an
   * investigator there); none for a card on no map. The screen draws only one map at a time, so a
   * change to a card on another map is pinned to that map's tab (MT.2).
   */
  mapOfCard(id: InstanceId): MapId | undefined {
    const card = this.state.cards[id];
    const at = card && locationOfCard(this.state, card);
    const location = at === undefined ? undefined : this.state.cards[at];
    return location?.zone.kind === 'location' ? location.zone.mapId : undefined;
  }

  /** The printed names of the in-play locations on `map`, in map order. */
  locationsOn(map: MapId): CardName[] {
    return this.locations.filter((location) => location.map === map).map((l) => l.name);
  }

  /** The one location in play `ref` picks (a bare `InstanceId` is `byId(id)`); fails with the board attached if none or several match. */
  location(ref: CardRef): LocationView {
    const matcher = cardMatcher(ref);
    const inPlay = locationsInMapOrder(this.state).map((id) => requireCard(this.state.cards, id));
    const matches = matchingCards(this.ctx, inPlay, matcher);
    const [only, ...others] = matches;
    if (!only) throw this.error(`no location ${describeMatcher(matcher)} in play`);
    if (others.length > 0)
      throw this.error(
        `${matches.length} locations match ${describeMatcher(matcher)}; use one of ${ids(matches)}`,
      );
    return locationView(this.ctx, this.state, only);
  }

  /** The one enemy in play `ref` picks (see `EnemyMatcher`; a bare `InstanceId` is `byId(id)`). */
  enemy(ref: EnemyRef): EnemyView {
    return enemyView(this.ctx, this.state, this.enemyCard(ref));
  }

  /**
   * The instance id of the enemy `ref` picks, for the commands that name
   * it (`PlayTable` resolves its enemy refs here); the view itself has no id.
   */
  enemyId(ref: EnemyRef): InstanceId {
    return this.enemyCard(ref).id;
  }

  private enemyCard(ref: EnemyRef): CardInstance {
    const selector = enemyMatcher(ref);
    const { card, engagedWith, at } =
      selector.by === 'enemy'
        ? selector
        : { card: selector, engagedWith: undefined, at: undefined };
    const atId = at === undefined ? undefined : this.location(at).id;
    const engagedId = engagedWith === undefined ? undefined : this.investigator(engagedWith).id;
    const matches = matchingCards(
      this.ctx,
      enemiesInPlay(this.ctx, this.state),
      cardMatcher(card),
    ).filter(
      (enemy) =>
        (engagedId === undefined ||
          (enemy.zone.kind === 'engaged' && enemy.zone.investigatorId === engagedId)) &&
        (atId === undefined || locationOfCard(this.state, enemy) === atId),
    );
    const [only, ...others] = matches;
    if (!only) throw this.error(`no enemy in play ${describeMatcher(selector)}`);
    if (others.length > 0)
      throw this.error(
        `${matches.length} enemies match ${describeMatcher(selector)} (${ids(matches)}); ` +
          narrowingHint(engagedWith === undefined, at === undefined),
      );
    return only;
  }

  /** The printed names of the cards in `zone`, top first. */
  namesIn(zone: Zone): CardName[] {
    return cardNamesIn(this.ctx, this.state, zone);
  }

  /**
   * The cards in `zone` to read, in the order of `namesIn`. Kept apart from the views' name
   * lists (`InvestigatorView.threatArea`, `LocationView.attachments`), which expectations compare
   * by name, since only the card zoom needs the rest.
   */
  cardsIn(zone: Zone): readonly CardFaceView[] {
    return cardsInZone(this.state, zone).map((id) =>
      cardFaceOf(this.ctx, this.state, requireCard(this.state.cards, id)),
    );
  }

  /**
   * The cards lying at a location that are neither enemies (`enemiesAt`) nor vehicles
   * (`vehiclesAt`), in card order: a story asset an act or card puts into play there (Maria
   * DeSilva at the Curiositie Shoppe, Lita Chantler in the Parlor), which the map draws as a token
   * like an enemy's, since the players treat such a person as a figure at the location.
   */
  cardsLyingAt(location: InstanceId): readonly CardFaceView[] {
    return this.cardsIn({ kind: 'atLocation', locationId: location }).filter(
      (card) =>
        card.type !== 'enemy' &&
        cardStats(this.ctx.cards, requireCard(this.state.cards, card.id).code).vehicle ===
          undefined,
    );
  }

  /**
   * The tokens on the card `id`, by kind, left out while there are none (`CardInstance.tokens`):
   * every kind on every card, so a by-hand control can show and change what card text put there,
   * such as horror on a location (Curtain Call) or clues on an enemy (Fanatic).
   */
  tokensOn(id: InstanceId): CardTokens {
    return tokensOf(requireCard(this.state.cards, id));
  }

  /**
   * The reminders with words on `holder` (`remindersOn`), oldest first: what the players asked the
   * app to keep in view on a card, an investigator or the table, each removable (`RemoveReminder`).
   */
  remindersOn(holder: ReminderHolder): readonly WordedReminder[] {
    return remindersOn(this.state.meta, holder);
  }

  /**
   * Every reminder with words (`wordedReminders`), oldest first, on whatever it sits: what the
   * header's reminders list shows, the table's and the investigators' among them.
   */
  get reminders(): readonly WordedReminder[] {
    return wordedReminders(this.state.meta);
  }

  /**
   * The versions the location `id` can be swapped for (`SwapCard`): the set-aside locations with
   * its name, such as its Spectral version. Empty for a card that is no location on a map, since
   * only locations swap.
   */
  versionsOf(id: InstanceId): readonly CardFaceView[] {
    const card = requireCard(this.state.cards, id);
    if (card.zone.kind !== 'location') return [];
    return locationsNamed(this.ctx, this.state, cardStats(this.ctx.cards, card.code).name)
      .filter((other) => other.zone.kind === 'setAside')
      .map((other) => cardFaceOf(this.ctx, this.state, other));
  }

  /** The card `id` to read as its face (`CardFaceView`), such as an enemy its details show beside their page. */
  cardFace(id: InstanceId): CardFaceView {
    return cardFaceOf(this.ctx, this.state, requireCard(this.state.cards, id));
  }

  private error(message: string): TableError {
    return new TableError(message, formatBoard(this.ctx, this.state));
  }
}

/**
 * Whether a card in play forbids the investigator to gain resources (`InvestigatorView.forbidden`,
 * Xochimilco), so neither the screen nor the play tester expects their upkeep resource.
 */
export function cannotGainResources({ forbidden }: InvestigatorView): boolean {
  return forbidden?.resources?.includes('gain') === true;
}

/**
 * Whether a card in play forbids the investigator to draw cards now (`InvestigatorView.forbidden`,
 * the VIP Area in the upkeep phase), so the upkeep page tells them to draw none.
 */
export function cannotDrawCards({ forbidden }: InvestigatorView): boolean {
  return forbidden?.cards?.includes('draw') === true;
}

/** The `BoardView` of `state`. */
export function boardView(ctx: EngineContext, state: GameState): BoardView {
  return new BoardView(ctx, state);
}

/**
 * How to pick one of several matching enemies: by the narrowings the selector
 * doesn't use yet, or by id once it uses both.
 */
function narrowingHint(withoutEngaged: boolean, withoutAt: boolean): string {
  const unused = [...(withoutEngaged ? ['engagedWith'] : []), ...(withoutAt ? ['at'] : [])];
  if (unused.length === 0) return 'use byId';
  return `narrow it with enemyMatching(card, { ${unused.join(', ')} }), or use byId`;
}

function ids(cards: readonly CardInstance[]): string {
  return cards.map((card) => card.id).join(', ');
}

function reverseCardOf(ctx: EngineContext, code: CardCode): ReverseCardView {
  const stats = ctx.cards.get(code);
  return { code, ...(stats && { name: cardName(stats.name), type: stats.typeCode }) };
}

function cardFaceOf(ctx: EngineContext, state: GameState, card: CardInstance): CardFaceView {
  const stats = cardStats(ctx.cards, card.code);
  const { typeCode, imageSrc, backImageSrc, encounterCode, back, reverseCard } = stats;
  const { usualPlaces, revelationTests, revelationWounds, revelationDoom } = stats;
  const limits = assetLimits(ctx, state, card);
  return {
    id: card.id,
    code: card.code,
    name: cardNameOf(ctx, card),
    type: typeCode,
    traits: traitsOf(ctx, state, card),
    ...(imageSrc === undefined ? {} : { image: imageSrc }),
    ...(backImageSrc === undefined ? {} : { backImage: backImageSrc }),
    ...(reverseCard === undefined ? {} : { reverseCard: reverseCardOf(ctx, reverseCard) }),
    ...(encounterCode === undefined ? {} : { encounterSet: encounterCode }),
    ...(isBlank(ctx, state, card) ? { blank: true as const } : {}),
    ...(card.exhausted ? { exhausted: true as const } : {}),
    ...(card.owner === undefined ? {} : { owner: card.owner }),
    ...listIfAny('hostChanges', hostChangesOf(ctx, state, card)),
    ...(back === undefined ? {} : { turnsOver: true as const }),
    ...(usualPlaces === undefined ? {} : { usualPlaces }),
    ...(revelationTests === undefined ? {} : { revelationTests }),
    ...(limits === undefined ? {} : { limits }),
    ...(revelationWounds === undefined ? {} : { revelationWounds }),
    ...(revelationDoom === undefined ? {} : { revelationDoom }),
  };
}

function hostChangesOf(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
): readonly HostChange[] {
  if (card.zone.kind !== 'attachedTo') return [];
  const host = requireCard(state.cards, card.zone.hostId);
  const restrictions = hostRestrictions(ctx, state, card).map((restriction): HostChange =>
    restriction.cannot === 'enemiesMoveInto'
      ? {
          kind: 'cannot',
          cannot: restriction.cannot,
          ...listIfAny('exceptTraits', restriction.exceptTraits ?? []),
        }
      : { kind: 'cannot', cannot: restriction.cannot },
  );
  const changes = modifiersOn(ctx, state, { kind: 'card', card: host }).flatMap(
    ({ source, modifier, by }): HostChange[] => {
      if (source.id !== card.id) return [];
      switch (modifier.value) {
        case 'shroud':
        case 'fight':
        case 'evade':
        case 'damage':
        case 'horror':
        case 'doomThreshold':
          return [{ kind: 'value', value: modifier.value, by }];
        case 'health':
          return isInvestigatorScope(modifier.of)
            ? []
            : [{ kind: 'value', value: modifier.value, by }];
        case 'actionCost':
          return isLocationCost(modifier)
            ? [{ kind: 'actionCost', actions: modifier.actions, by: modifier.by }]
            : [];
        // A skill or limit modifier names investigators, never the card it is attached to.
        case 'willpower':
        case 'intellect':
        case 'combat':
        case 'agility':
        case 'sanity':
        case 'handSize':
        case 'cardCost':
        case 'attackDamage':
        case 'testedSkill':
          return [];
        default:
          return assertNever(modifier);
      }
    },
  );
  const triggers = hasActiveAbilities(ctx, state, card)
    ? (cardStats(ctx.cards, card.code).abilities ?? []).flatMap((ability): HostChange[] => {
        const summary = triggerSummary(ability, 'attachment');
        return summary ? [{ kind: 'trigger', ...summary }] : [];
      })
    : [];
  return [...changes, ...restrictions, ...triggers];
}

function nameOfId(
  ctx: EngineContext,
  state: GameState,
  id: InstanceId | undefined,
): CardName | undefined {
  return id === undefined ? undefined : cardNameOf(ctx, requireCard(state.cards, id));
}

/**
 * `investigator`'s view on `state`, kept per state (`keptFor`): every board read and the play
 * tester's look aheads ask for the same investigators many times over one state, and their skills
 * and restrictions take the modifiers of every card in play to work out.
 */
function investigatorView(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): InvestigatorView {
  return keptFor(investigatorViews, ctx, state, investigator, () =>
    freshInvestigatorView(ctx, state, investigator),
  );
}

const investigatorViews: KeptPerState<Investigator, InvestigatorView> = new WeakMap();

/** `BoardView.cardActions` by investigator, kept per state: each step the bots weigh asks for them. */
const cardActionViews: KeptPerState<InvestigatorId, readonly CardActionView[]> = new WeakMap();

/** Values worked out from one state and context, by key (`keptFor`). */
type KeptPerState<K, V> = WeakMap<GameState, { ctx: EngineContext; values: Map<K, V> }>;

/**
 * The value for `key` on `state`, made once by `make` and kept in `cache` while the state lives:
 * the reducer never changes a state in place, so what a view derives from one stays true.
 */
function keptFor<K, V>(
  cache: KeptPerState<K, V>,
  ctx: EngineContext,
  state: GameState,
  key: K,
  make: () => V,
): V {
  let kept = cache.get(state);
  if (kept?.ctx !== ctx) {
    kept = { ctx, values: new Map() };
    cache.set(state, kept);
  }
  if (!kept.values.has(key)) kept.values.set(key, make());
  return kept.values.get(key)!;
}

function freshInvestigatorView(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): InvestigatorView {
  const at = nameOfId(ctx, state, investigator.locationId);
  const vehicle = nameOfId(ctx, state, investigator.vehicle);
  const limits = withModifiedLimits(ctx, state, investigator);
  const hand = handSize(ctx, state, investigator);
  const costChange = cardCostChange(ctx, state, investigator);
  return {
    id: investigator.id,
    code: investigator.code,
    ...(investigator.body === undefined ? {} : { body: investigator.body }),
    name: cardName(investigator.name),
    status: investigator.status,
    ...(at === undefined ? {} : { at }),
    ...(vehicle === undefined ? {} : { vehicle }),
    ...(investigator.captured ? { captured: true as const } : {}),
    clues: heldTokens(investigator, 'clue'),
    resources: heldTokens(investigator, 'resource'),
    health: limits.health,
    damage: heldTokens(investigator, 'damage'),
    sanity: limits.sanity,
    horror: heldTokens(investigator, 'horror'),
    ...(investigator.tokens.doom === undefined ? {} : { doom: investigator.tokens.doom }),
    ...listIfAny('keys', keysControlledBy(state, investigator.id)),
    ...(hand === PRINTED_HAND_SIZE ? {} : { handSize: hand }),
    ...(costChange === 0 ? {} : { cardCostChange: costChange }),
    skills: investigator.skills,
    ...(investigator.skillBoosts === undefined ? {} : { boosts: investigator.skillBoosts }),
    skillValues: skillValues(ctx, state, investigator),
    ...(investigator.imageSrc === undefined ? {} : { image: investigator.imageSrc }),
    actions: investigator.actionsRemaining,
    ...(state.meta.turnsTaken.includes(investigator.id) ? { turnTaken: true as const } : {}),
    ...listIfAny(
      'threatArea',
      cardNamesIn(ctx, state, { kind: 'threatArea', investigatorId: investigator.id }),
    ),
    ...listIfAny(
      'controls',
      cardNamesIn(ctx, state, { kind: 'playArea', investigatorId: investigator.id }),
    ),
    ...recordIfAny('forbidden', forbiddenFor(ctx, state, investigator.id)),
    ...listIfAny('thisRound', lastingRestrictionsOf(state, investigator.id)),
  };
}

function enemiesInPlay(ctx: EngineContext, state: GameState): CardInstance[] {
  return cardsOfType(ctx, state, 'enemy').filter((card) => isInPlay(state, card));
}

function mapEnemyView(ctx: EngineContext, state: GameState, enemy: CardInstance): MapEnemyView {
  const { imageSrc } = cardStats(ctx.cards, enemy.code);
  return {
    id: enemy.id,
    ...enemyView(ctx, state, enemy),
    ...(imageSrc === undefined ? {} : { image: imageSrc }),
  };
}

function enemyView(ctx: EngineContext, state: GameState, enemy: CardInstance): EnemyView {
  const at = nameOfId(ctx, state, locationOfCard(state, enemy));
  const health = enemyHealth(ctx, state, enemy);
  return {
    name: cardNameOf(ctx, enemy),
    ...(at === undefined ? {} : { at }),
    ...(enemy.zone.kind === 'engaged' ? { engagedWith: enemy.zone.investigatorId } : {}),
    ...(health === undefined ? {} : { health }),
    ...(enemy.tokens.damage ? { damage: enemy.tokens.damage } : {}),
    ...(enemy.tokens.doom ? { doom: enemy.tokens.doom } : {}),
    ...(enemy.exhausted ? { exhausted: true as const } : {}),
    ...(state.meta.exhaustedThroughUpkeep?.includes(enemy.id) ||
    state.meta.cannotReadyThisRound?.includes(enemy.id)
      ? { exhaustedThroughUpkeep: true as const }
      : {}),
    ...listIfAny('attachments', cardNamesIn(ctx, state, { kind: 'attachedTo', hostId: enemy.id })),
    ...otherTokens(enemy, ['damage', 'doom']),
    ...listIfAny('keys', keysOnCard(state, enemy.id)),
    ...listIfAny('faceDownKeys', faceDownKeysOnCard(state, enemy.id)),
  };
}

/** The tokens on `card` by kind, leaving out the kinds in `except` and every kind it has none of. */
function tokensOf(card: CardInstance, except: readonly TokenKind[] = []): CardTokens {
  return Object.fromEntries(
    TOKEN_KINDS.flatMap((kind) =>
      !except.includes(kind) && (card.tokens[kind] ?? 0) > 0 ? [[kind, card.tokens[kind]]] : [],
    ),
  );
}

/**
 * The tokens on `card` of the kinds its view has no field for (`shown` has one), as the view's
 * `otherTokens`, left out while there are none, so the view of a card without them stays as it was.
 */
function otherTokens(
  card: CardInstance,
  shown: readonly TokenKind[],
): { otherTokens?: CardTokens } {
  const other = tokensOf(card, shown);
  return Object.keys(other).length > 0 ? { otherTokens: other } : {};
}

/** The pills for a location's own triggered abilities (`LocationView.triggers`). */
function locationTriggers(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
  stats: CardStats,
): TriggerSummary[] {
  return hasActiveAbilities(ctx, state, location)
    ? (stats.abilities ?? []).flatMap((ability) => triggerSummary(ability, 'location') ?? [])
    : [];
}

/** The clue value of a location whose card data prints none, so every revealed side has one. */
const NO_CLUES: ScaledValue = { fixed: 0, perInvestigator: 0 };

function locationView(ctx: EngineContext, state: GameState, location: CardInstance): LocationView {
  const present = state.investigators.filter((inv) => inv.locationId === location.id);
  const stats = cardStats(ctx.cards, location.code);
  const { imageSrc, backImageSrc, actions, clues, encounterCode } = stats;
  const victory = cardPoints(ctx, state, location, 'victory');
  const image = location.faceUp ? imageSrc : backImageSrc;
  const shownSymbol = printedSymbols(stats, location.faceUp ? 'revealed' : 'unrevealed').symbol;
  const facedown = cardsInZone(state, { kind: 'beneath', hostId: location.id }).filter(
    (id) => !requireCard(state.cards, id).faceUp,
  ).length;
  return {
    id: location.id,
    name: cardNameOf(ctx, location),
    map: mapOf(location),
    ...(image === undefined ? {} : { image }),
    ...(shownSymbol === undefined ? {} : { symbol: shownSymbol }),
    ...(encounterCode === undefined ? {} : { encounterSet: encounterCode }),
    ...(location.faceUp
      ? {
          revealed: true as const,
          shroud: effectiveValue(ctx, state, location, 'shroud'),
          printedShroud: modifiedValue(ctx, state, location, 'shroud').printed,
          printedClues: clues ?? NO_CLUES,
          clueValue: resolveValue(clues ?? NO_CLUES, state.meta.playerCount),
          ...listIfAny('printedActions', printedActions(actions ?? [])),
          ...listIfAny('triggers', locationTriggers(ctx, state, location, stats)),
          ...(victory === undefined ? {} : { victory }),
          ...(isCleared(ctx, state, location) && { cleared: true as const }),
        }
      : { revealed: false as const }),
    clues: location.tokens.clue ?? 0,
    ...(location.tokens.doom ? { doom: location.tokens.doom } : {}),
    ...otherTokens(location, ['clue', 'doom']),
    ...listIfAny('keys', keysOnCard(state, location.id)),
    ...listIfAny('faceDownKeys', faceDownKeysOnCard(state, location.id)),
    ...(stats.keysOnlyByItsAbilities && { keysOnlyByItsAbilities: true as const }),
    ...(location.flood === undefined ? {} : { flood: location.flood }),
    ...listIfAny(
      'barriers',
      barriersOfLocation(state.board, location.id).map((barriers) => ({
        to: acrossBarriers(barriers, location.id),
        count: barriers.count,
      })),
    ),
    ...listIfAny(
      'investigators',
      present.map((inv) => inv.id),
    ),
    ...listIfAny('cards', cardNamesIn(ctx, state, { kind: 'atLocation', locationId: location.id })),
    ...listIfAny(
      'attachments',
      cardNamesIn(ctx, state, { kind: 'attachedTo', hostId: location.id }),
    ),
    ...(facedown > 0 ? { facedownBeneath: facedown } : {}),
    ...(location.inFrontOf === undefined ? {} : { inFrontOf: location.inFrontOf }),
    ...listIfAny(
      'forbidden',
      LOCATION_RESTRICTIONS.filter((cannot) =>
        isRestricted(ctx, state, location, cannot, state.meta.turn?.investigatorId),
      ),
    ),
  };
}

function mapView(ctx: EngineContext, state: GameState, id: MapId, map: GameMap): MapView {
  const { name, visible, layout } = map;
  const onMap = mapLocations(state, id);
  const isOnMap = (location: InstanceId) => onMap.includes(location);
  return {
    id,
    name,
    visible,
    locations: onMap.map((location) =>
      locationView(ctx, state, requireCard(state.cards, location)),
    ),
    cells: Object.fromEntries(
      onMap.flatMap((location) => {
        const cell = layout[location];
        return cell ? [[location, cell]] : [];
      }),
    ),
    connections: openConnections(ctx, state).filter(
      (edge) => isOnMap(edge.from) && isOnMap(edge.to),
    ),
    enemies: enemiesByLocation(ctx, state, onMap),
    emptySpace: map.emptySpace ?? [],
  };
}

function enemiesByLocation(
  ctx: EngineContext,
  state: GameState,
  locations: readonly InstanceId[],
): Record<InstanceId, MapEnemyView[]> {
  const byLocation: Record<InstanceId, MapEnemyView[]> = {};
  for (const enemy of enemiesInPlay(ctx, state)) {
    const at = locationOfCard(state, enemy);
    if (at === undefined || !locations.includes(at)) continue;
    (byLocation[at] ??= []).push(mapEnemyView(ctx, state, enemy));
  }
  return byLocation;
}

function mapOf({ zone, id }: CardInstance): MapId {
  if (zone.kind !== 'location') throw new RangeError(`${id} is not a location on a map`);
  return zone.mapId;
}

/** The deck `deck`, or its further deck `number`, as a `DeckRef`. */
function deckRef(deck: StageDeck, number: DeckNumber | undefined): DeckRef {
  return number === undefined ? { deck } : { deck, number };
}

function agendaView(
  ctx: EngineContext,
  state: GameState,
  agenda: CardInstance,
  number: DeckNumber | undefined,
): AgendaView {
  const { imageSrc, encounterCode, tokenReplacements } = cardStats(ctx.cards, agenda.code);
  const doomInstead = tokenReplacements?.some(
    (rule) =>
      rule.token === 'doom' && rule.onto === 'self' && rule.change.kind === 'breachesInstead',
  );
  const threshold = agendaThreshold(ctx, state, agenda);
  return {
    id: agenda.id,
    name: cardNameOf(ctx, agenda),
    ...(imageSrc === undefined ? {} : { image: imageSrc }),
    ...(encounterCode === undefined ? {} : { encounterSet: encounterCode }),
    doom: agenda.tokens.doom ?? 0,
    doomCounted: doomTowards(state, agenda.id),
    ...(threshold === undefined ? {} : { threshold }),
    ...(doomInstead === true ? { doomInstead: true } : {}),
    ...(number === undefined ? {} : { number }),
  };
}

function actView(
  ctx: EngineContext,
  state: GameState,
  act: CardInstance,
  number: DeckNumber | undefined,
): ActView {
  const stats = cardStats(ctx.cards, act.code);
  const advance = actAdvance(ctx, state, stats, act.id);
  return {
    id: act.id,
    name: cardNameOf(ctx, act),
    ...(stats.imageSrc === undefined ? {} : { image: stats.imageSrc }),
    ...(stats.encounterCode === undefined ? {} : { encounterSet: stats.encounterCode }),
    clues: act.tokens.clue ?? 0,
    ...(advance === undefined ? {} : { advance }),
    ...(number === undefined ? {} : { number }),
  };
}

function actAdvance(
  ctx: EngineContext,
  state: GameState,
  stats: CardStats,
  actId: InstanceId,
): ActAdvance | undefined {
  const { advance } = stats;
  if (advance === undefined) return undefined;
  const threshold = resolveValue(advance.clues, state.meta.playerCount);
  switch (advance.kind) {
    case 'cluesOnSelf':
      return { kind: 'cluesOnAct', threshold };
    case 'spendCluesAtRoundEnd':
      return {
        kind: 'spendCluesAtRoundEnd',
        held: sum(
          objectiveLocations(advance.location).map((at) =>
            cluesHeldForObjective(ctx, state, at, advance.locationWith),
          ),
        ),
        threshold,
      };
    case 'spendClues': {
      const { onlyIf } = advance;
      const unmet = onlyIf !== undefined && !conditionHolds(ctx, state, onlyIf, { cardId: actId });
      return {
        kind: 'spendClues',
        held: cluesHeldForObjective(ctx, state, advance.location),
        threshold,
        ...(unmet && { unmet }),
      };
    }
    default:
      return assertNever(advance);
  }
}

function decisionView(ctx: EngineContext, state: GameState, decision: Decision): DecisionView {
  const [resolving] = cardsInZone(state, resolvingZone);
  const cardId = decision.subject ?? resolving;
  const about = nameOfId(ctx, state, cardId);
  const card =
    cardId === undefined ? undefined : cardFaceOf(ctx, state, requireCard(state.cards, cardId));
  const waiting = waitingCards(ctx, state, decision);
  const followUps = Object.fromEntries(
    decision.options.flatMap((option) => {
      const choice = followUpChoice(ctx, state, decision, option);
      return choice ? [[optionName(option), choiceView(choice)]] : [];
    }),
  );
  const locations = Object.fromEntries(
    decision.options.flatMap((option) => {
      const { target } = option;
      return option.place === undefined && target !== undefined && isLocationTarget(state, target)
        ? [[optionName(option), target]]
        : [];
    }),
  );
  const places = Object.fromEntries(
    decision.options.flatMap((option) =>
      option.place ? [[optionName(option), option.place]] : [],
    ),
  );
  const cosmos = Object.fromEntries(
    decision.options.flatMap((option) => {
      const { target } = option;
      return option.cosmos && target !== undefined && isCardTarget(state, target)
        ? [
            [
              optionName(option),
              {
                card: cardFaceOf(ctx, state, requireCard(state.cards, target)),
                connects: option.cosmos.connects,
              },
            ],
          ]
        : [];
    }),
  );
  const provokedBy =
    decision.prompt === attackPrompt('attackOfOpportunity')
      ? provokingAction(ctx, state)
      : undefined;
  return {
    kind: decision.kind,
    ...(waitsForStepsByHand(decision.kind) || opensPlayerWindow(decision)
      ? { takesStepsByHand: true as const }
      : {}),
    ...(about === undefined ? {} : { about }),
    ...(card === undefined ? {} : { card }),
    ...listIfAny('waiting', waiting),
    ...(decision.decider.kind === 'investigator' ? { for: decision.decider.investigatorId } : {}),
    ...listIfAny('drawerChoices', drawerChoices(ctx, state, decision)),
    ...(decision.skillTest ? { test: decision.skillTest } : {}),
    ...(decision.moment ? { moment: decision.moment } : {}),
    ...(decision.skillTest?.action && decision.subject ? { testSubject: decision.subject } : {}),
    ...(decision.skillTest?.action === undefined ? {} : { action: decision.skillTest.action }),
    ...withAsksMargin(ctx, state, decision),
    ...withClueSplits(state, decision),
    ...listIfAny(
      'assignsWounds',
      decision.options.filter((option) => option.assignsWounds).map(optionName),
    ),
    ...choiceView(decision),
    ...(Object.keys(followUps).length > 0 ? { followUps } : {}),
    ...recordIfAny('locations', locations),
    ...recordIfAny('places', places),
    ...recordIfAny('cosmos', cosmos),
    ...(provokedBy ? { provokedBy } : {}),
  };
}

/** Whether an option's target names a card rather than an investigator. */
function isCardTarget(state: GameState, target: InstanceId | InvestigatorId): target is InstanceId {
  return target in state.cards;
}

/** A card drawn from the Cosmos that a decision offers (`DecisionView.cosmos`). */
export interface CosmosCardView {
  card: CardFaceView;
  /** Whether its "Cosmos –" instruction can be followed now; one that can't goes back if chosen. */
  connects: boolean;
}

/** Whether an option's target is a location in play rather than another card or an investigator. */
function isLocationTarget(
  state: GameState,
  target: InstanceId | InvestigatorId,
): target is InstanceId {
  // An investigator's id names no card, so the lookup finds nothing for it.
  return isLocationInPlay(state, target as InstanceId);
}

/**
 * The choice `option` asks right after it is picked: its first command, resolved like the queue
 * resolves it when it is a test's deferred outcome (`ResolveEffect`), when that asks the same
 * players to choose (a failed test's "you must either …", such as the Graveyard's).
 */
function followUpChoice(
  ctx: EngineContext,
  state: GameState,
  decision: Decision,
  option: DecisionOption,
): Decision | undefined {
  const [first] = option.commands;
  const [command] =
    first?.type === 'ResolveEffect'
      ? resolveEffect(ctx, state, first.effect, first.opened)
      : [first];
  return command?.type === 'RequestDecision' &&
    command.decision.kind === 'chooseOption' &&
    sameDecider(command.decision.decider, decision.decider)
    ? command.decision
    : undefined;
}

/** A decision's options by name, with the labels and counts they need (`ChoiceView`). */
function choiceView(decision: Decision): ChoiceView {
  const counts = Object.fromEntries(
    decision.options.flatMap((option) => {
      const ranges: DecisionCounts = {
        ...Object.fromEntries(
          NAMED_AMOUNTS.flatMap((name) => {
            const range = option.amounts?.[name];
            return range ? [[name, range]] : [];
          }),
        ),
      };
      return Object.keys(ranges).length > 0 ? [[optionName(option), ranges]] : [];
    }),
  );
  const countsAtMost = Object.fromEntries(
    decision.options.flatMap((option) =>
      option.amountsAtMost === undefined ? [] : [[optionName(option), option.amountsAtMost]],
    ),
  );
  const labels = Object.fromEntries(
    decision.options.flatMap((option) => {
      const name = optionName(option);
      return name === option.label ? [] : [[name, option.label]];
    }),
  );
  return {
    prompt: decision.prompt,
    options: decision.options.map(optionName),
    ...(Object.keys(labels).length > 0 ? { labels } : {}),
    ...(Object.keys(counts).length > 0 ? { counts } : {}),
    ...(Object.keys(countsAtMost).length > 0 ? { countsAtMost } : {}),
  };
}

/** How many waiting cards a decision view names (`DecisionView.waiting`): two behind its own card. */
const MAX_WAITING_CARDS = 2;

/**
 * The subjects of the pending decisions after `decision` that ask the same question (same prompt)
 * of the same decider, in the order they wait, at most `MAX_WAITING_CARDS`. Matching on the
 * question rather than on attacks of opportunity alone lets any repeated decision fan the same way.
 */
function waitingCards(ctx: EngineContext, state: GameState, decision: Decision): CardFaceView[] {
  const after = state.pending.slice(state.pending.findIndex((each) => each.id === decision.id) + 1);
  return after
    .flatMap((each) =>
      each.prompt === decision.prompt &&
      sameDecider(each.decider, decision.decider) &&
      each.subject !== undefined
        ? [each.subject]
        : [],
    )
    .slice(0, MAX_WAITING_CARDS)
    .map((subject) => cardFaceOf(ctx, state, requireCard(state.cards, subject)));
}

/** The action held in the queue until the attacks of opportunity it provoked are answered. */
function provokingAction(ctx: EngineContext, state: GameState): ProvokingActionView | undefined {
  const held = state.meta.queue?.find(
    (step): step is Extract<QueuedStep, { kind: 'action' }> => step.kind === 'action',
  )?.command;
  if (!held) return undefined;
  const card = nameOfId(ctx, state, targetOf(state, held));
  return { action: held.type, ...(card === undefined ? {} : { card }) };
}

function targetOf(state: GameState, action: HeldAction): InstanceId | undefined {
  switch (action.type) {
    case 'MoveInvestigator':
      return action.to;
    case 'Investigate':
      return requireInvestigator(state, action.investigatorId).locationId;
    case 'EngageEnemy':
      return action.enemyId;
    case 'UseCardAction':
      return action.cardId;
    case 'GainResources':
    case 'DrawCards':
    case 'PlayCard':
    case 'GiveKeys':
      return undefined;
    default:
      return assertNever(action);
  }
}

function encounterCardView(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
): EncounterCardView {
  const { name, typeCode, traits, imageSrc } = cardStats(ctx.cards, card.code);
  const victory = cardPoints(ctx, state, card, 'victory');
  const vengeance = cardPoints(ctx, state, card, 'vengeance');
  return {
    id: card.id,
    code: card.code,
    name: cardName(name),
    type: typeCode,
    traits,
    ...(imageSrc === undefined ? {} : { image: imageSrc }),
    ...(victory === undefined ? {} : { victory }),
    ...(vengeance === undefined ? {} : { vengeance }),
  };
}

function dueAttacks(ctx: EngineContext, state: GameState): DueAttackView[] {
  return attacksStillDue(ctx, state).map((attack) => ({
    enemy: cardNameOf(ctx, requireCard(state.cards, attack.enemyId)),
    investigator: attack.investigatorId,
  }));
}

/** `ReferenceRowView.marginMatters` of a symbol token's effect, left out when it reads no margin. */
function withMarginMatters({ effects = [] }: SymbolTokenEffect): {
  marginMatters?: readonly SkillTestOutcome[];
} {
  const reads: Record<SkillTestOutcome, boolean> = {
    pass: effects.some(({ unlessPassedBy }) => unlessPassedBy !== undefined),
    fail: effects.some((effect) => readsMargin(effect.effects)),
  };
  const marginMatters = SKILL_TEST_OUTCOMES.filter((outcome) => reads[outcome]);
  return marginMatters.length > 0 ? { marginMatters } : {};
}

/**
 * `DecisionView.splitsClues` of `decision`: each option that splits a group clue spend, with the
 * clues it spends; left out when none does.
 */
function withClueSplits(
  state: GameState,
  decision: Decision,
): { splitsClues?: Readonly<Record<string, number>> } {
  const splits = decision.options.flatMap((option) => {
    const spend = option.commands.find((command) => command.type === 'SpendCluesAsGroup');
    return option.splitsClues && spend?.type === 'SpendCluesAsGroup'
      ? [[optionName(option), resolveValue(spend.amount, state.meta.playerCount)] as const]
      : [];
  });
  return splits.length > 0 ? { splitsClues: Object.fromEntries(splits) } : {};
}

/**
 * `DecisionView.asksMargin` of `decision`, left out when no outcome depends on the margin: an
 * outcome's own effect (`dependsOnMargin`), or for a pass, an ability at the test's location
 * (`passMarginMatters`).
 */
function withAsksMargin(
  ctx: EngineContext,
  state: GameState,
  decision: Decision,
): { asksMargin?: readonly SkillTestOutcome[] } {
  if (decision.kind !== 'skillTestResult') return {};
  const passMatters = passMarginMatters(ctx, state, decision);
  const asked = SKILL_TEST_OUTCOMES.filter((outcome) =>
    decision.options.some(
      (option) =>
        option.id === outcome && (dependsOnMargin(option) || (outcome === 'pass' && passMatters)),
    ),
  );
  return asked.length > 0 ? { asksMargin: asked } : {};
}
