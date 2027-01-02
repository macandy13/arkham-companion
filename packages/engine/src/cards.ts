import { stripTrailingDot } from '@arkham/util';
import type { Ability, AbilityCondition } from './abilities';
import type { CardAction, GroupClueCost } from './card_actions';
import type { CostWhileHere } from './costs_while_here';
import type { CosmosInstruction } from './cosmos';
import type { Modifier } from './modifiers';
import type { CardRestriction } from './restrictions';
import type { Brand, CardCode, CardImagePath, DecisionId, EncounterSetCode } from './ids';
import type { Keyword, KeywordGrant } from './keywords';
import type { CardFilter } from './lookup';
import type { ScenarioDefinition, SymbolToken } from './scenario';
import type { SkillName, SkillTest, SkillValues, TestedAction, TokenKind } from './state';
import { CommandRejected } from './rejection';
import { parsePrey, type PreyInstruction } from './prey_instruction';
import { parseSpawn, type SpawnInstruction } from './spawn_instruction';

/**
 * ArkhamDB `type_code` values, covering encounter and player cards.
 * `enemy_location` is the dual-typed card introduced with The Feast of
 * Hemlock Vale; it is listed so a whole cached pack can be typed even before
 * the engine has rules for it.
 */
export const CARD_TYPES = [
  'investigator',
  'asset',
  'event',
  'skill',
  'treachery',
  'enemy',
  'location',
  'enemy_location',
  'act',
  'agenda',
  'story',
  'scenario',
  'key',
] as const;

/** The card types a player card can attach to in the app (`CardStats.attachesTo`). */
export type AttachmentHost = Extract<CardType, 'enemy' | 'location'>;

/** A card's ArkhamDB type (`CardStats.typeCode`); see `CARD_TYPES`. */
export type CardType = (typeof CARD_TYPES)[number];

/**
 * A trait as printed on a card, e.g. `Monster` or `Elite`. Branded instead of
 * a string-literal union because there are hundreds of traits and every new
 * pack adds some, so a closed union would need constant upkeep; the brand
 * still keeps arbitrary strings (card codes, names) from being compared with
 * traits by accident. Create one with `trait`.
 */
export type Trait = Brand<string, 'Trait'>;

/** Tags a plain string as a `Trait`, without validating it against a list. */
export const trait = (name: string) => name as Trait;

/**
 * A printed number that may scale with the player count, e.g. "2 per
 * investigator" or a plain "3". Its total is `fixed + perInvestigator ×
 * playerCount`; compute it with `resolveValue`.
 *
 * Mapping from ArkhamDB (via carddata's `CardDef`): a value with the
 * per-investigator flag (`health_per_investigator`, or `clues` without
 * `clues_fixed`) becomes `{ fixed: 0, perInvestigator: n }`, any other value
 * `{ fixed: n, perInvestigator: 0 }`. ArkhamDB cannot express a mixed value
 * like "3 + 1 per investigator"; scenario data supplies those.
 *
 * There is deliberately no term for game state such as "+1 per act": such
 * values depend on the current state rather than the printed card, so the
 * rule that reads them computes the extra part itself. If a printed value
 * ever needs another term, it gets an optional field here and a matching
 * argument on `resolveValue`.
 */
export interface ScaledValue {
  readonly fixed: number;
  readonly perInvestigator: number;
}

/**
 * A card's forced ability on tokens that would be placed (`CardStats.tokenReplacements`, Rules
 * Reference "Would", "Instead"): "When `token` would be placed on `onto`: …". It changes the
 * placement before it happens, so no window opens for it and the players can't skip it, and a
 * correction by hand (`ManualAdjust`) passes it by. `onto` is the card itself (an agenda's doom) or
 * `you`, the investigator in whose threat area the card lies ("when you would take 1 or more
 * damage"). The `change`:
 * - `additional`: that many more of the token go on too ("Take 2 additional damage", Psychopomp's
 *   Song; "Take 2 additional horror", Death Approaches);
 * - `breachesInstead`: none goes on, and 1 breach goes on each of that many different random
 *   locations instead (`randomBreachEvents`): "When doom would be placed on this agenda: Instead,
 *   place 1 breach on a number of different random locations equal to 1 more than the number of
 *   investigators" (The Chariot · VII).
 * With `thenDiscardSelf` the card is discarded once it has changed a placement ("… and discard
 * Psychopomp's Song"). Read by `handleMoveTokens` for doom on a card and by `woundEvents` for the
 * damage and horror an investigator takes, while the card is in play with its text.
 */
export interface TokenReplacement {
  readonly token: TokenKind;
  readonly onto: 'self' | 'you';
  readonly change:
    | { readonly kind: 'additional'; readonly amount: number }
    | { readonly kind: 'breachesInstead'; readonly onRandomLocations: TokenAmount };
  readonly thenDiscardSelf?: true;
}

/** The total of a `ScaledValue` for `playerCount` investigators. */
export function resolveValue(value: ScaledValue, playerCount: number): number {
  return value.fixed + value.perInvestigator * playerCount;
}

/**
 * An amount as printed on a card or in setup instructions: a plain number or a `ScaledValue`
 * ("2 clues per investigator"), resolved against the player count by `resolveAmount`.
 */
export type TokenAmount = number | ScaledValue;

/** The number `amount` stands for with `playerCount` investigators. */
export function resolveAmount(amount: TokenAmount, playerCount: number): number {
  return typeof amount === 'number' ? amount : resolveValue(amount, playerCount);
}

/**
 * Position of an agenda or act in its deck, e.g. 2 for "Agenda 2a".
 *
 * Some scenarios print several cards for the same stage (2a/b and 2c/d, or
 * alternative 1a/b acts); `variant` is the letter of the front face that tells
 * them apart (`'c'` for "2c"), and is omitted for the usual `a` side. Decks
 * are ordered by `number` only: cards sharing a number are alternatives, and
 * exactly one of them belongs in the deck. Which one is chosen by scenario
 * setup or, for a mid-game branch, by a decision or card ability – this type only
 * makes the choice expressible.
 */
export interface CardStage {
  readonly number: number;
  readonly variant?: string;
}

/**
 * What an enemy's attack makes the attacked investigator discard at random (`atRandom` cards),
 * and the damage and horror it adds to the attack on one who cannot (`CardStats.attackDiscard`).
 */
export interface AttackDiscard {
  atRandom: number;
  damage: number;
  horror: number;
}

/**
 * When a location in play counts as in the victory display for vengeance (`CardStats.vengeanceInDisplayWhile`):
 * - `enemyHere`: "While there is an enemy in Underground Ruins" (The Doom of Eztli), an enemy at it
 *   or engaged with an investigator there;
 * - `investigatorHere`: "While an investigator is in Hall of Heresy" (The Depths of Yoth);
 * - `noClues`: "While City of the Serpents has no clues on it" (The Depths of Yoth), revealed only,
 *   since an unrevealed location has yet to get its clues;
 * - `doomHere`: "While Throne Room has doom on it" (Return to The Doom of Eztli).
 */
export type VengeanceInDisplayWhile = 'enemyHere' | 'investigatorHere' | 'noClues' | 'doomHere';

/**
 * A card's rule for the chaos tokens of a test (`CardStats.tokenRule`). A location's rule applies
 * to tests of an investigator at it, or, for `during: 'investigate'`, to tests investigating it
 * ("while investigating this location", which In the Know puts elsewhere); an enemy's to tests
 * against it while it has its text. `during` is the basic action whose tests it
 * changes, every test when absent. `revealRules` reads the reveals, `skillTestSuggestion` the
 * doubling.
 */
export interface TokenRule {
  readonly during?: TestedAction;
  readonly effect: TokenRuleEffect;
}

/**
 * What a `TokenRule` does to the test's tokens:
 * - `revealAdditional`: once the reveal is done, reveal and resolve one additional token, once
 *   per test ("Forced – After you reveal a chaos token … while investigating this location: Reveal
 *   and resolve an additional chaos token. (Limit once per test.)", Lakeside; Wooden Bridge while
 *   evading);
 * - `firstRevealsAnother`: the first of `tokens` revealed in the test makes the tester reveal
 *   another ("While you are at Mu, the first [skull], [cultist], [tablet], or [elder_thing] symbol
 *   you reveal during each skill test gains: 'Reveal another token.'");
 * - `doubleNegative`: each revealed token's negative modifier counts twice ("While attempting to
 *   evade Hunting Nightgaunt, double the negative modifier of each revealed chaos token").
 */
export type TokenRuleEffect =
  | { readonly kind: 'revealAdditional' }
  | { readonly kind: 'firstRevealsAnother'; readonly tokens: readonly SymbolToken[] }
  | { readonly kind: 'doubleNegative' };

/**
 * A card's rule for how locations connect while it is in play and not blank
 * (`CardStats.connections`, read by `openConnections` in `board.ts`); the connections it makes are
 * derived from the board each time, so a location entering play, moving or the card leaving needs
 * nothing kept in sync. `link` says which locations it connects to one another, both ways and
 * whatever their symbols say:
 * - `inFront`: the locations in front of each investigator (`CardInstance.inFrontOf`): "Locations
 *   in front of you are connected to one another" (The Witching Hour's acts);
 * - `adjacent`: two locations of one map one card step apart in its layout, side by side or one
 *   above the other: "Each location is connected to each location adjacent to it" (Before the
 *   Black Throne's agendas, The Essex County Express's train cars). Empty space between them is no
 *   location, so it connects nothing;
 * - `sameRow`: each location and the nearest one on its left and on its right in the same row of
 *   its map's layout, however far apart the players laid them: "each location is connected to each
 *   location to its left and right" (The Doom of Eztli's act 2 back, once the locations lie in a
 *   straight line); our reading, as the line would change nothing if every location reached every
 *   other one;
 * - `wholeRow`: every two locations in the same row of its map's layout, however far apart: "Locations
 *   on the same row are connected to one another" (A Light in the Fog's agendas).
 * With `replacesPrinted`, neither the printed connections nor those the maps declare hold, only
 * those cards make: "Ignore all location connections. Instead, …" (Magic and Science).
 */
export interface ConnectionRule {
  readonly link?: 'inFront' | 'adjacent' | 'sameRow' | 'wholeRow';
  readonly replacesPrinted?: true;
  /**
   * On a location: "[This location] is connected to each [[Cave]] location, and vice versa" (The
   * Lair of Dagon's Grand Entryway): one two-way connection between it and each other location in
   * play with this trait, also one that enters play later, as the Tidal Tunnels do once act 1
   * advances.
   */
  readonly toEachWithTrait?: Trait;
}

/**
 * What an act or agenda does differently as it advances (`CardStats.onAdvance`, read by
 * `handleAdvance` in `handle_scenario.ts`):
 * - `keepsDoomOn`: the card types whose doom stays as the agenda advances ("Forced – When this
 *   agenda advances: Do not remove doom from each location in play", The Doom of Eztli's agenda 1;
 *   "Do not remove doom from enemies when this agenda advances", Before the Black Throne's agendas,
 *   so the doom on Azathoth grows towards its end of the world). The doom on every other card
 *   still goes (`doomRemoval`).
 * - `passesOn`: the tokens it hands on ("When this act advances, move all of the breaches on it to
 *   the next act", In the Clutches of Chaos's acts 1). They go onto the card that becomes current
 *   in its place once its reverse side has resolved, as the next card is not in play before that;
 *   none when no card follows, and for an agenda the same when an effect skips it to a later stage
 *   (`SkipToStage`). An agenda still loses its doom first, as every advancing agenda does, so it
 *   hands on only the doom its reverse side places ("place 1 doom on agenda 2a as it is revealed",
 *   Threads of Fate's Three Fates), unless it keeps its own (`keepsDoomOn: ['agenda']`): "Move all
 *   doom on it to the next agenda" (A Light in the Fog's agendas 1 and 2).
 */
export interface OnAdvance {
  readonly keepsDoomOn?: readonly CardType[];
  readonly passesOn?: readonly TokenKind[];
}

/**
 * The static card data the rules read (doom threshold, clues, shroud, enemy
 * stats). The engine declares its own type instead of using carddata's
 * `CardDef`, so it never depends on `carddata` (and its zod schemas) at
 * runtime. Values that scale with the player count are `ScaledValue`s, whose
 * doc comment describes how the ArkhamDB fields map onto them.
 */
export interface CardStats {
  /** ArkhamDB card code; `CardInstance.code` refers to it. */
  code: CardCode;
  name: string;
  /**
   * Only on locations whose unrevealed side prints another name (Return to the Gathering's
   * Hallway is "Hole in the Wall" until revealed): the name it has while unrevealed in play, as an
   * unrevealed location has only its unrevealed side (`shownName`).
   */
  unrevealedName?: string;
  typeCode: CardType;
  traits: readonly Trait[];
  /** Only on agendas and acts. */
  stage?: CardStage;
  shroud?: number;
  /**
   * Only on locations: the highest flood level it can reach, `partial` for "Underground River
   * cannot be fully flooded" and `unflooded` for "Lantern Room cannot be flooded" (The Innsmouth
   * Conspiracy): a change that would take it higher leaves it at this level
   * (`handleChangeFloodLevel`).
   */
  floodsAtMost?: 'unflooded' | 'partial';
  /**
   * Only on locations: its keys are taken only by its own abilities, not by the [free] ability the
   * Rules Reference ("Keys") gives every cleared location (`TakeKeys`). Devil Reef's act: "Keys can
   * only be claimed from Y'ha-nthlei locations using the [fast] ability on those locations."
   */
  keysOnlyByItsAbilities?: true;
  /**
   * Only on locations: card effects cannot place barriers between it and its connecting locations
   * (Desolate Coastline, In Too Deep; `refusesBarriers`). The setup's barriers aren't card effects.
   */
  refusesBarriers?: true;
  /**
   * Only on assets: the card is a vehicle (The Innsmouth Conspiracy's Vehicles rule, Devil Reef's
   * Fishing Vessel): investigators at its location enter and leave it (`EnterVehicle`,
   * `LeaveVehicle`), and those in it move with it (`passengerMoves`). `limit` is "Limit N
   * investigators in this vehicle"; without it any number fit. `driven` marks a car with a driver
   * (Horror in High Gear's "Choose drivers", `driverOf`); Devil Reef's boat has none. `running` is
   * the side of a car that prints "This vehicle is running. Investigators cannot enter or leave
   * it." (the stopped side is the card's `back`, which its driver flips to with `turnOver`).
   * `keepsDry` is the Fishing Vessel's "While you are in this vehicle, treat your location as if it
   * were unflooded" (`floodLevelFor`).
   */
  vehicle?: { limit?: number; driven?: true; running?: true; keepsDry?: true };
  /**
   * Only on enemies: the locations it cannot enter ("The Terror of Devil Reef cannot enter [[Cave]]
   * locations"), closed to it as a Barricade's location is (`isClosedToEnemy`): a hunter counts
   * its way through them but steps around, and a card's move leaves it where it is.
   */
  cannotEnter?: CardFilter;
  /**
   * Only on enemies: what happens instead of its defeat, when damage reaches its health or a card
   * defeats it. `'exhaustForTheRound'` is The Terror of Devil Reef's (v. II) "When [it] would be
   * defeated: Instead, remove all damage from it and exhaust it. It cannot ready for the remainder
   * of the round (including the upkeep phase)": its damage is removed and it is exhausted, and
   * nothing readies it until the round ends (`ExhaustChanged.throughRound`), instead
   * (`enemyDefeatOrAverted`).
   */
  defeatAverted?: 'exhaustForTheRound';
  /**
   * Only on hunter enemies: "When [it] moves via its hunter keyword, it ignores all barriers"
   * (Innsmouth Shoggoth, In Too Deep), where other hunters go around them (`stepsAroundBarriers`).
   */
  huntsPastBarriers?: true;
  /**
   * Only on locations: the skill an investigation of it tests instead of the one the attempt
   * names ("This location is investigated using [willpower] instead …", the Arkham Woods' Old
   * House). A constant of its revealed side, so `investigationSkill` reads it only then.
   */
  investigatedWith?: SkillName;
  /**
   * What the investigators pay to enter an unrevealed location, on top of the move, printed on
   * that side: "As an additional cost to enter Underground Cistern, investigators must spend 3
   * [per_investigator] clues, as a group" (`enterCostPayment`). No card prints one on its
   * revealed side yet, so it holds only until the location is revealed.
   */
  enterCost?: GroupClueCost;
  /**
   * Only on locations: what an investigator there pays on top of the action for each investigation
   * and exploration (Circuitous Trail; `costWhileHere`).
   */
  costWhileHere?: CostWhileHere;
  /**
   * Only on locations: while this holds, an investigator who explores from it draws until they have
   * found 2 connecting locations, puts both into play and chooses the one to move to ("If you have a
   * map: Continue drawing cards …", Forked Path; `Explore`).
   */
  findsTwoWhile?: AbilityCondition;
  /**
   * A test an investigator takes as they would move out of this location, whose fail cancels the
   * move: "Forced – When you move out of this location: Test [intellect] (3). If you fail, cancel
   * the effects of the move" (Arkham Woods, Twisting Paths; `handleMoveInvestigator`). Asked of
   * every move out, by the move action or a card effect (FAQ 01151).
   */
  leaveTest?: Pick<SkillTest, 'skill' | 'difficulty'>;
  /**
   * A test an investigator takes as an additional cost to move into or out of the location this
   * card is attached to: "As an additional cost to move into or out of attached location, test
   * [willpower] (4). If successful, discard Arcane Barrier. Otherwise, you must either cancel the
   * effects of the move or discard the top 5 cards of your deck" (`handleMoveInvestigator`). A pass
   * discards this card and the move goes on; a fail asks the mover to cancel the move or to
   * discard `orDiscardTopOfDeck` cards from their deck and move anyway (`moveCostDecision`).
   */
  moveCostTest?: MoveCostTest;
  /** Clues placed on a revealed location (an act's clue cost is its `advanceBySpendingClues`). */
  clues?: ScaledValue;
  fight?: number;
  evade?: number;
  /** Enemy health, or the printed health of an investigator or an asset (always `fixed`). */
  health?: ScaledValue;
  /** The printed sanity of an investigator or an asset (an ally, a charm). */
  sanity?: number;
  /** Only on investigators: the printed willpower, intellect, combat and agility. */
  skills?: SkillValues;
  /** Damage an enemy deals when it attacks. */
  damage?: number;
  /** Horror an enemy deals when it attacks. */
  horror?: number;
  /**
   * Only on enemies: "Forced – When it attacks you: discard N cards at random from your hand. If
   * you cannot, it gets +X damage and +Y horror for this attack" (Yithian Observer). The attack
   * question offers both ways (`attackDecision`), as the app doesn't track hands.
   */
  attackDiscard?: AttackDiscard;
  /**
   * Only on retaliate enemies: "can retaliate while exhausted" (Harbinger of Valusia). Its
   * retaliate attack after a failed fight then comes whether it is ready or not
   * (`handleEnemyAttacks`); alert still needs it ready.
   */
  retaliatesWhileExhausted?: true;
  /**
   * Where the enemy goes when it is defeated, instead of a discard pile or the victory display:
   * `pursuit` for "Forced – When The Amalgam is defeated: Place it in the depths" (The Pit of
   * Despair), the scenario's out-of-play area (`ScenarioDefinition.pursuitArea`), from which card
   * effects bring it back (`enemyDefeatedEvent`).
   */
  defeatedTo?: 'pursuit';
  /**
   * Its printed Victory X, 0 included ("Victory 0.": to the victory display, worth no
   * experience); absent without the keyword.
   */
  victory?: number;
  /**
   * Vengeance X (The Forgotten Age): at the end of the scenario, this card in the victory display
   * adds X to Yig's Fury (`addVengeance`, counted like victory points by `vengeancePoints`).
   */
  vengeance?: number;
  /**
   * Only on locations with `vengeance`: while this holds, the location "is considered to be in the
   * victory display (for the purposes of counting vengeance)" (The Forgotten Age), counting its
   * vengeance in play (`vengeanceInDisplay`) and at the scenario's end (`vengeancePoints`); its
   * victory points still need it cleared.
   */
  vengeanceInDisplayWhile?: VengeanceInDisplayWhile;
  /**
   * Only on locations: exploring puts it into play and reveals it, but its explorer moves only once
   * its own ability says so (`FinishExploration`): Snake Pit's "after you put Snake Pit into play by
   * exploring successfully, but before moving to it". Such a card must have a `whenEntersPlay`
   * ability that ends with `finishExploration`, or the exploration never ends.
   */
  explorerMovesLater?: true;
  /**
   * Only on locations: it has no unrevealed side (The Forgotten Age's exploration decks), so a spawn
   * instruction that puts it into play does so revealed, with its clues (`randomSetAsideLocation`).
   */
  singleSided?: true;
  /** A unique card (✷ before its name): only one copy can be in play; counted by objectives such as "6 unique [[Cultist]] enemies". */
  unique?: true;
  /** Doom threshold of an agenda. */
  doom?: ScaledValue;
  /**
   * What the card leaves in play or hands on as it advances, where it differs from the rule that
   * an advancing agenda removes all doom in play and an act loses its tokens (`OnAdvance`).
   */
  onAdvance?: OnAdvance;
  /**
   * A last agenda after which the scenario goes on: "There is no longer an agenda deck, but the
   * scenario is not over. Until the end of the scenario, doom that would be placed on the current
   * agenda is instead placed on Azathoth" (Before the Black Throne's The Final Countdown). Its
   * advance needs no resolution (`completeAdvance`), and doom for "the current agenda" then goes
   * on the copy of `doomOn` in play (`handleMoveTokens`).
   */
  goesOnWithoutAgenda?: { doomOn: CardCode };
  /**
   * "At the end of the 'check doom threshold' step of the mythos phase: The investigators must draw
   * 1 additional encounter card for each doom in play, in player order" (The Depths of Yoth's
   * VENGEANCE), while the card is in play. A property instead of an ability, as the draws are steps
   * of the phase (`doomDraws` in `phases.ts`), each resolved whole before the next like the regular
   * ones after them.
   */
  additionalDrawPerDoom?: true;
  /**
   * Its forced abilities on tokens that would be placed on it or on the investigator whose threat
   * area it is in (`TokenReplacement`). None when absent.
   */
  tokenReplacements?: readonly TokenReplacement[];
  /** ArkhamDB encounter set the card belongs to; absent for player cards. */
  encounterCode?: EncounterSetCode;
  /** Number of physical copies in the product; treated as 1 when absent. */
  quantity?: number;
  /** Keywords parsed from the card text at load time; none when absent. */
  keywords?: readonly Keyword[];
  /**
   * Where the enemy spawns, read from its spawn keyword's text when the card data loads
   * (`cardDbFrom`, `parseSpawn`); absent without one, so a drawn enemy spawns at the drawer.
   */
  spawnAt?: SpawnInstruction;
  /** Whom the enemy's prey picks, read from its prey keyword's text the same way (`parsePrey`). */
  preyOn?: PreyInstruction;
  /**
   * Only on locations: the enemies that spawn here instead of wherever they would, while the
   * location is revealed in play (Your House's "Forced – When the Ghoul Priest spawns: Spawn it
   * here instead of at its normal location"); `spawnPlan` reads it before anything else.
   */
  spawnsHere?: CardFilter;
  /**
   * How it changes the chaos tokens revealed in a test at it or against it (`TokenRule`). None
   * when absent.
   */
  tokenRule?: TokenRule;
  /**
   * How the act advances, as its card states it (`ActAdvanceRule`). The act builders add the
   * ability or action that does it (`withAdvance`); the board shows it from here.
   */
  advance?: ActAdvanceRule;
  /** Keywords this card gives other cards while it is in play (Hiding Spot); see `cardHasKeyword`. */
  keywordGrants?: readonly KeywordGrant[];
  /**
   * "Forced – If [condition]: Discard [this card]", which holds constantly and not after one event
   * ("If there are no clues on attached location: Discard Nobody's Home"): while the card is in
   * play, face up and not blank, it is discarded as soon as this holds (`selfDiscardEvents`), read
   * as a modifier's `while` is.
   */
  discardedIf?: AbilityCondition;
  /** "Limit 1 per location / investigator" (`CopyLimit`), entered with the card data. */
  limit?: CopyLimit;
  /**
   * A weakness of an encounter set (Poisoned): once an effect puts it into a threat area it
   * belongs to that investigator's deck (Rules Reference, "Weakness"). When discarded it leaves
   * the game instead of going to an encounter discard, like a weakness drawn from a player deck
   * (`CardInstance.owner`).
   */
  weakness?: true;
  /**
   * What a player card attaches to, as its text says ("Attach to an enemy"): the players attach it
   * from that card's details (`AttachPlayerCard`), and `AttachPlayerCard` refuses another host.
   * Absent for a card that attaches to nothing the app tracks.
   */
  attachesTo?: AttachmentHost;
  /**
   * Its constant abilities that change a number while it is in play: a card's value ("Attached
   * location gets +2 shroud") or what an action costs ("The first move … costs 1 additional
   * action"); `modifiersOn` collects them. None when absent.
   */
  modifiers?: readonly Modifier[];
  /**
   * While it is in play, each investigator this holds for, as "you", "ignores any effect that would
   * reduce his or her maximum hand size" (Lost Memories' pendant, printed on Humanity Fading's
   * data); read by `handSize`. The players' own correction still counts.
   */
  handSizeNotReducedIf?: AbilityCondition;
  /**
   * Its constant "cannot" abilities ("The attached location cannot be investigated");
   * `isRestricted` reads them. None when absent.
   */
  restrictions?: readonly CardRestriction[];
  /**
   * How locations connect while the card is in play and not blank, beside or instead of their
   * printed symbols (`ConnectionRule`, read by `openConnections`). None when absent.
   */
  connections?: ConnectionRule;
  /**
   * "Treat the attached location as if its printed text box were blank (except for Traits)"
   * (Primordial Gateway), "Treat Lodge Enforcer's location as …" (Lodge Enforcer): while the card is
   * in play, the location it is at or attached to (`locationOfCard`) has a blank text box
   * (`isBlank`) but keeps its printed traits (`traitsOf`). Its value names that exception, the one
   * blanking cards print so far.
   */
  blanksLocation?: 'exceptTraits';
  /**
   * "Treat all damage as direct damage and all horror as direct horror" (Light of Aforgomon): while
   * the card is in play with its abilities active, no damage or horror dealt to an investigator
   * may be assigned to their assets (`woundsAreDirect`), so a card's wounds go on them without
   * asking and an attack's answer may assign none.
   */
  makesWoundsDirect?: true;
  /**
   * The "Cosmos –" instruction of a location of Before the Black Throne's Cosmos: where it enters
   * play when drawn from there (`DrawFromCosmos`, `cosmosPositions`). Read only then: a Cosmos
   * location put into play any other way goes where the players or the card say.
   */
  cosmos?: CosmosInstruction;
  /** The card's forced abilities as data (architecture "Triggers and card effects"); none when absent. */
  abilities?: readonly Ability[];
  /** The card's action abilities ("[action]: …"), taken with `UseCardAction`; none when absent. */
  actions?: readonly CardAction[];
  /**
   * Only on locations: the connection symbol in its upper left corner, on its revealed side. The
   * views label locations with it, and the connections follow it (`printedConnections`).
   * Entered with the scenario data, since ArkhamDB has no field for it.
   */
  symbol?: LocationSymbol;
  /**
   * The symbol the unrevealed side prints, only where it differs from `symbol` (every Arkham Woods
   * shows a square until it is revealed).
   */
  unrevealedSymbol?: LocationSymbol;
  /**
   * Only on locations: the connection symbols printed at the foot of its revealed side, the
   * symbols of the locations it connects to (none for a location that prints none, as the Study).
   * Entered with `symbol`, since ArkhamDB has no field for them; `printedSymbols` reads them.
   */
  connectsTo?: readonly LocationSymbol[];
  /**
   * The connection symbols its unrevealed side prints, only where they differ from `connectsTo`
   * (every Arkham Woods prints only the Main Path's until it is revealed).
   */
  unrevealedConnectsTo?: readonly LocationSymbol[];
  /**
   * Only on locations: "When a forced effect would move an investigator or enemy to <location>:
   * Move them here instead" (Realms Beyond, for Another Dimension). While this location is in play,
   * a location that leaves play (`RemoveLocation` with `moveTo` that location) sends whoever stood
   * there here instead. The location leaving play is not redirected to itself, which also covers
   * a card that removes it and "ignores its text" (Breaking Through (v. II)).
   */
  takesMovesInto?: CardCode;
  /**
   * The picture of its front on ArkhamDB, only for the views to show; no rule reads it. A
   * location's front is its revealed side.
   */
  imageSrc?: CardImagePath;
  /** The picture of its back on ArkhamDB, for the views only: a location's unrevealed side. */
  backImageSrc?: CardImagePath;
  /**
   * Only on agendas and acts: the card its reverse side is printed as, where that is a card of its
   * own with its own type (Threads of Fate's act 1s, printed with a location or a Bystander on
   * their backs; The Midnight Masks' agenda 1, with The Masked Hunter). For the views only, which
   * show that card's picture, text and upright shape as the reverse side; no rule reads it, as the
   * act's `whenAdvanced` abilities put that card into play. Unlike `back`, the card never turns
   * over into it.
   */
  reverseCard?: CardCode;
  /**
   * The card printed on its back, where the back is a card of its own with its own type and
   * stats: a Bystander's story side, the Organist's other side, a location's day or night side.
   * ArkhamDB links the two (carddata's `CardDef.linkedToCode`, on the front only); `cardDbFrom`
   * links the back to its front too, so turning it over (`FlipCard`) works both ways. Absent for a
   * card whose two sides share one code (a location's unrevealed side, an act's or agenda's b side).
   */
  back?: CardCode;
  /**
   * Set for a card the game runs none of the rules of (an imported card without written abilities,
   * MH.8b): drawn, it waits on a by-hand page (`byHandDecision`) while the players do its text on
   * the board, and the game goes on once they say they are done. Read for any drawn card but an
   * enemy: a treachery, a location (Strange Geometry) or a story asset shuffled into the encounter
   * deck ("Jazz" Mulligan, whose revelation puts him into play at the drawer's location); an enemy
   * spawns as any other and its abilities are played by hand.
   */
  byHand?: true;
  /**
   * Where a drawn treachery the game runs no rules of (`byHand`) usually goes, read from its
   * printed text when it is entered (carddata's `offersThreatArea`, `attachesToLocation`, held to
   * ArkhamDB by the scenarios' check): its by-hand page offers each place as one tap.
   */
  usualPlaces?: UsualPlaces;
  /**
   * The skill tests the revelation of a drawn treachery the game runs no rules of (`byHand`) asks
   * for, read from its printed text when it is entered (carddata's `revelationTests`, held to
   * ArkhamDB by the scenarios' check): its by-hand page opens each one in the skill test
   * calculator with one tap. Empty for a card that tests nothing; absent, as on a card nobody read
   * yet, the page offers none.
   */
  revelationTests?: readonly RevelationTest[];
  /**
   * The damage and horror the revelation of a drawn treachery the game runs no rules of (`byHand`)
   * makes the drawer take, one entry per "take …" of the text (its outcomes and choices too), read
   * from its printed text when it is entered (carddata's `revelationWounds`, held to ArkhamDB by
   * the scenarios' check): its by-hand page offers each as one tap. Empty for a card that deals
   * none; absent, as on a card nobody read yet, the page offers none.
   */
  revelationWounds?: readonly RevelationWounds[];
  /**
   * The doom the revelation of a drawn treachery the game runs no rules of (`byHand`) places on
   * the current agenda or the drawer's location, read from its printed text when it is entered
   * (carddata's `revelationDoom`, held to ArkhamDB by the scenarios' check): its by-hand page
   * offers each as one tap. Empty for a card that places none there; absent, as on a card nobody
   * read yet, the page offers none.
   */
  revelationDoom?: readonly RevelationDoom[];
}

/** Doom a revelation places ("place 1 doom on the current agenda", `CardStats.revelationDoom`). */
export interface RevelationDoom {
  doom: number;
  /** The first agenda deck's current agenda, or the drawer's location ("your location"). */
  on: 'agenda' | 'location';
}

/**
 * Damage and horror a revelation deals the drawer in one go ("take 1 damage and 1 horror",
 * `CardStats.revelationWounds`); `direct` when the drawer can't assign them to assets ("take 1
 * direct horror").
 */
export interface RevelationWounds {
  damage: number;
  horror: number;
  direct?: true;
}

/**
 * A skill test a revelation asks for ("Test [willpower] (3)", `CardStats.revelationTests`): the
 * skill and the printed difficulty, absent for an X the players work out at the table ("(X),
 * where X is your location's printed shroud").
 */
export interface RevelationTest {
  skill: SkillName;
  difficulty?: number;
}

/**
 * The places a drawn card's by-hand page offers as one tap each (`CardStats.usualPlaces`): only
 * the places marked `true`, where its text puts it there; `false` or left out, as on a card nobody
 * read yet, the page offers none, so it never fills with guesses: Move to… still has each place.
 */
export interface UsualPlaces {
  /** Into the drawer's threat area ("Put X into play in your threat area"). */
  threatArea?: boolean;
  /** Attached to a location, which the players then tap on the map ("Attach to your location"). */
  location?: boolean;
  /** Into play next to the agenda deck ("Put X into play next to the agenda deck"). */
  nextToAgenda?: true;
  /** Into the victory display ("Add X to the victory display"). */
  victoryDisplay?: true;
  /** Set aside, out of play ("Set X aside"). */
  setAside?: true;
}

/**
 * A location's connection symbol (`CardStats.symbol`). The game prints fifteen glyphs
 * (`docs/location-symbols.md`); each joins this union with the first location that needs it,
 * together with its glyph in the web app (the Core Set (2026)'s four joined together). `blank` is
 * no glyph but the empty disc some unrevealed sides print instead (The Miskatonic Museum's Exhibit
 * Halls), so the players can't tell those cards apart; no card prints it as a connection.
 */
export type LocationSymbol =
  | 'circle'
  | 'square'
  | 'triangle'
  | 'plus'
  | 'diamond'
  | 'tilde'
  | 'moon'
  | 'hourglass'
  | 't'
  | 'double_slash'
  | 'heart'
  | 'star'
  | 'spade'
  | 'clover'
  | 'comma'
  | 'blank';

/**
 * "Limit 1 per location" (Obscuring Fog, attached to a location), "Limit 1 per agenda/act" (Light
 * of Aforgomon, attached to one of them) or "Limit 1 per investigator" (Unspeakable Truths, in a
 * threat area): the card's attachments, or the investigator's threat area, may hold one copy of
 * its title (`limitReached`). A card that would come to a second copy stays where it is, so a
 * revelation that would put it there leaves it to be discarded.
 */
export type CopyLimit = 'onePerLocation' | 'onePerActOrAgenda' | 'onePerInvestigator';

/**
 * The test a card asks as an additional cost to move into or out of the location it is attached
 * to (`CardStats.moveCostTest`, Arcane Barrier), and the cards from the top of their deck the mover
 * may discard to move anyway after failing it.
 */
export type MoveCostTest = Pick<SkillTest, 'skill' | 'difficulty'> & { orDiscardTopOfDeck: number };

/**
 * Read-only lookup of card definitions by code. The app backs it with the
 * cached ArkhamDB data, tests with small fakes; either way the engine stays
 * pure because it only ever receives the data, never loads it.
 */
export interface CardDb {
  /** The definition for `code`, or `undefined` if the code is not known. */
  get(code: CardCode): CardStats | undefined;
  /**
   * Every definition whose `encounterCode` is `encounterCode`, one entry per
   * code (not per copy). Empty for an unknown set. Used to build the
   * encounter deck from a scenario's encounter sets.
   */
  encounterSet(encounterCode: EncounterSetCode): readonly CardStats[];
}

/**
 * Everything `handle` needs besides the state and the command. Passed in
 * rather than stored in `GameState` so the state stays small and serialisable,
 * and so the reducer cannot depend on card data – events already carry the
 * values a rule computed from it. A scenario's skill modifiers are code,
 * which is another reason they live here and not in the serialisable state.
 */
export interface EngineContext {
  cards: CardDb;
  /**
   * The running scenario. The engine reads its reference card and its skill
   * test modifiers from here, so a caller passes the definition once and
   * cannot leave one of them out. Absent for tests
   * that start from a bare board: then nothing scenario-specific happens and
   * symbol tokens count as unknown in skill test suggestions.
   */
  scenario?: ScenarioDefinition;
}

/**
 * The context of a game of one scenario: `EngineContext` with its `scenario`
 * required. `compileSetup` takes one, so the definition a game is set up from
 * is the one its later commands run with.
 */
export type ScenarioContext = EngineContext & { readonly scenario: ScenarioDefinition };

/**
 * Builds a `CardDb` from a list of definitions; a later duplicate code replaces an earlier one. A
 * card whose front names it as its `back` names that front as its own `back`.
 */
export function cardDbFrom(defs: Iterable<CardStats>): CardDb {
  const byCode = new Map<CardCode, CardStats>();
  for (const def of defs) byCode.set(def.code, withInstructions(def));
  for (const def of byCode.values()) {
    const back = def.back === undefined ? undefined : byCode.get(def.back);
    if (back && back.back === undefined) byCode.set(back.code, { ...back, back: def.code });
  }
  return {
    get: (code) => byCode.get(code),
    encounterSet: (encounterCode) =>
      [...byCode.values()].filter((def) => def.encounterCode === encounterCode),
  };
}

/**
 * `def` with its spawn and prey keywords' text read into `spawnAt` and `preyOn`, unless it has them
 * already.
 */
function withInstructions(def: CardStats): CardStats {
  const detail = (name: 'spawn' | 'prey') =>
    def.keywords?.find((keyword) => keyword.name === name)?.detail;
  const spawn = def.spawnAt === undefined ? detail('spawn') : undefined;
  const prey = def.preyOn === undefined ? detail('prey') : undefined;
  if (spawn === undefined && prey === undefined) return def;
  return {
    ...def,
    ...(spawn === undefined ? {} : { spawnAt: parseSpawn(spawn) }),
    ...(prey === undefined ? {} : { preyOn: parsePrey(prey) }),
  };
}

/**
 * How an act advances (Rules Reference, "Act Deck"):
 *
 * - `spendClues`: its printed clue threshold, which the investigators spend as a group during any
 *   turn (`advanceBySpendingClues`), only those at `location` when its objective names one
 *   (Mysterious Gateway's "Only investigators in the Guest Hall may spend"), at whichever of its
 *   printed cards is in play when it lists several (The Return Trip's Templo Mayor). With `atOnce`, the
 *   investigators "must immediately spend them and advance" as soon as they hold that many between
 *   them (In the Clutches of Chaos's acts 1), and the action stays for a threshold met otherwise.
 *   With `onlyIf`, the action is offered only while the table meets it ("There must be no clues
 *   remaining on the Black Cave in order to advance this act", Threads of Fate's The Cave of
 *   Darkness); it isn't combined with `atOnce`, whose spend doesn't read it.
 * - `spendCluesAtRoundEnd`: an objective that asks, as the round ends, whether those at `location`
 *   (everyone without one) spend `clues` as a group, the lead deciding (`decision`; The Barrier).
 *   A location printed as several cards, of which one is in the game, lists them all (New
 *   Horizons' Storage, a Day and a Night card): those at the one in play are asked.
 *   `locationWith` asks those at any location it matches instead ("investigators at any
 *   non-[[Campsite]] locations", Exploring the Rainforest). `on` is the window it asks in:
 *   "At the end of the round" unless the card says "When the round ends" (`whenRoundEnds`).
 * - `cluesOnSelf`: an objective that advances it once `clues` are on it (Disrupting the Ritual).
 */
export type ActAdvanceRule =
  | {
      kind: 'spendClues';
      clues: ScaledValue;
      location?: CardCode | readonly CardCode[];
      atOnce?: true;
      onlyIf?: AbilityCondition;
    }
  | ({
      kind: 'spendCluesAtRoundEnd';
      clues: ScaledValue;
      decision: DecisionId;
      on?: 'whenRoundEnds';
    } & ObjectivePlace)
  | { kind: 'cluesOnSelf'; clues: ScaledValue };

/** Where a round-end objective's payers must be (`ActAdvanceRule`): named by code or by a filter, never both. */
type ObjectivePlace =
  | { location?: CardCode | readonly CardCode[]; locationWith?: never }
  | { location?: never; locationWith: CardFilter };

/**
 * `base` plus `extra`, e.g. a scenario's cards plus the chosen investigators;
 * a card in `extra` replaces one with the same code in `base`.
 */
export function cardDbWith(base: CardDb, extra: Iterable<CardStats>): CardDb {
  const added = cardDbFrom(extra);
  return {
    get: (code) => added.get(code) ?? base.get(code),
    encounterSet: (encounterCode) => [
      ...base.encounterSet(encounterCode).filter((def) => added.get(def.code) === undefined),
      ...added.encounterSet(encounterCode),
    ],
  };
}

/**
 * The form in which card names and keyword details (a `spawn` location, a
 * `prey` criterion) are compared: case-insensitive, ignoring surrounding
 * whitespace and the full stop that ends a printed instruction ("Spawn -
 * Attic."). One function so that every lookup by printed text agrees.
 */
export function comparableName(text: string): string {
  return stripTrailingDot(text.trim()).toLowerCase();
}

/** The definition for `code`; throws `CommandRejected` (`unknownCardCode`) if the db lacks it. */
export function cardStats(cards: CardDb, code: CardCode): CardStats {
  const stats = cards.get(code);
  if (!stats) throw new CommandRejected({ code: 'unknownCardCode', cardCode: code });
  return stats;
}

/** Whether the card prints an ability that `on` opens ("when it attacks you", "when revealed"). */
export function printsAbilityOn(stats: CardStats, on: Ability['window']['on']): boolean {
  return (stats.abilities ?? []).some(({ window }) => window.on === on);
}

/** Which side of a location card is up: its symbol and connection symbols can differ between them. */
export type LocationSide = 'revealed' | 'unrevealed';

/** What one side of a location prints: its own symbol and the symbols it connects to. */
export interface PrintedSymbols {
  /** Absent where nobody has entered it yet. */
  readonly symbol?: LocationSymbol;
  readonly connectsTo: readonly LocationSymbol[];
}

/**
 * The symbols `side` of a location prints (`CardStats.symbol`, `connectsTo` and their unrevealed
 * variants, which default to the revealed ones). Views label a location with its symbol, and the
 * board connects locations by them (`printedConnections`).
 */
export function printedSymbols(stats: CardStats, side: LocationSide): PrintedSymbols {
  const revealed = side === 'revealed';
  const symbol = revealed ? stats.symbol : (stats.unrevealedSymbol ?? stats.symbol);
  const connectsTo = revealed ? stats.connectsTo : (stats.unrevealedConnectsTo ?? stats.connectsTo);
  return { ...(symbol === undefined ? {} : { symbol }), connectsTo: connectsTo ?? [] };
}

/**
 * Whether `from` prints a connection to `to`: its connection symbols name `to`'s symbol. A move
 * from `from` may go to `to` then; the way back needs `to` to print `from`.
 */
export function printsConnectionTo(from: PrintedSymbols, to: PrintedSymbols): boolean {
  return to.symbol !== undefined && from.connectsTo.includes(to.symbol);
}

/**
 * Whether the card goes to the victory display instead of a discard pile as it is defeated, as its
 * revelation completes or, for a location, as the scenario ends cleared: it prints Victory X
 * or the vengeance keyword (Rules Reference, "Victory Display" and "Vengeance X"). A printed 0 of
 * either counts too: a Suspect with "Victory 0." waits in the display for act 2's objective, and
 * Vengeful Serpent for its copies (our reading of Vengeance 0).
 */
export function goesToVictoryDisplay(stats: CardStats): boolean {
  return stats.victory !== undefined || stats.vengeance !== undefined;
}
