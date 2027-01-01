import { includesAny, sum, withoutEmptyLists } from '@arkham/util';
import { constantConditionHolds } from './abilities/conditions';
import type { AbilityCondition } from './abilities/types';
import { cardStats, type EngineContext, type Trait } from './cards';
import { cardsInPlay, isBlank } from './doom';
import { enemiesAt } from './enemies';
import type { InstanceId, InvestigatorId } from './ids';
import { findInvestigator } from './investigators';
import {
  cardsInZones,
  isAtLocationMatching,
  locationOfCard,
  matchesCard,
  requireCard,
  traitsOf,
  type CardFilter,
} from './lookup';
import { CommandRejected } from './rejection';
import { binds, namesCard, type CardScope, type InvestigatorScope } from './scopes';
import type { CardInstance, GameState, Investigator, TokenKind } from './state';

/**
 * What a constant "cannot" ability forbids at a location (`LocationCardRestriction.cannot`):
 * - `moveInto`: no investigator may move into it ("You cannot move into the Parlor").
 * - `leave`: no investigator there may leave it ("Investigators cannot enter or leave attached
 *   location", No Turning Back), by a move of any kind; one eliminated or whose location is removed
 *   still goes.
 * - `investigate`: no investigator may investigate it ("The attached location cannot be
 *   investigated").
 * - `discoverClues`: no clue is discovered there, by an investigation, a card or taking one ("Clues
 *   cannot be discovered at non-[[Spectral]] locations", In Pursuit of the Living).
 * - `explore`: no investigator there may explore ("You cannot explore at attached location",
 *   Overgrowth), by the Explore action or a card.
 * - `placeClues`: no clue is placed on it, neither its printed clues as it is revealed nor clues a
 *   card effect places or an eliminated investigator leaves ("Clues cannot be placed on
 *   non-[[Altered]] locations", Where Doom Awaits' act 2).
 */
export type LocationRestriction = (typeof LOCATION_RESTRICTIONS)[number];

/** Every `LocationRestriction`, in the order a `LocationView.forbidden` lists them. */
export const LOCATION_RESTRICTIONS = [
  'moveInto',
  'leave',
  'investigate',
  'discoverClues',
  'explore',
  'placeClues',
] as const;

/**
 * Every verb a "cannot" can forbid an investigator, by the noun it acts on
 * (`InvestigatorRestriction`), in the order `Forbidden` lists them: The Masked Hunter's "you
 * cannot discover or spend clues" is `clues: discover, spend`, Dissonant Voices' "You cannot play
 * assets or events" `cards: play`, Languor's "you cannot play or commit cards of that type"
 * `cards: play, commit`, the Guest Hall's "cannot take draw actions" `actions: draw` (the basic
 * action only; a card effect still draws), the new Village Commons' "cannot take draw or resource
 * actions" `actions: draw, resource` (the basic resource action only; a card effect still gives
 * resources), Narôgath's "cannot Parley with Cultist enemies"
 * `actions: parley` (a card action with the Parley designator, `parleyAction`, on a card the
 * restriction's `with` matches), Lost in the Wilds' "You cannot move or explore" `self: move,
 * explore`, Entombed's "You cannot disengage from enemies or move" `self: disengage, move` (an
 * evaded enemy still exhausts but stays engaged) and Words of Power's "you cannot damage those
 * enemies" `enemies: damage` (the attack of a passed fight deals none). Yithian Presence's "you
 * cannot investigate that location or trigger [action] abilities on encounter cards" is `self:
 * investigate` (their own location only; a card effect that investigates another one still does)
 * and `actions: trigger` (every card action that costs an action, `UseCardAction`; [free] ones
 * and the basic actions stay). Hand of the Brotherhood's "[action] and [reaction] abilities on
 * [these locations] cannot be triggered" adds `reactions: trigger`, which leaves a reaction
 * unasked (`reactionOffer`). Xochimilco's "you cannot gain resources" is `resources: gain`: the
 * resource action is refused, while the upkeep's resource and a card effect give none. Dragged
 * Under's "You cannot enter vehicles" is `vehicles: enter` (`EnterVehicle`). The VIP Area's "you
 * cannot draw cards … during the upkeep phase" is `cards: draw` while in the upkeep phase: the
 * upkeep's draw skips them; a player card's draw then is the players' to refuse. A captured
 * investigator "cannot move, fight, or be engaged" (A Light in the Fog's Captured!): `self: move,
 * fight, engage`, from their own state rather than a card (`capturedForbids`); `engage` also keeps
 * enemies from engaging them. A new
 * "cannot" (healing horror) adds its verb, or its noun and verbs, here and a check in the handler that does it.
 */
const RESTRICTED_VERBS = {
  clues: ['discover', 'spend'],
  resources: ['gain'],
  cards: ['play', 'commit', 'draw'],
  actions: ['draw', 'resource', 'parley', 'trigger'],
  reactions: ['trigger'],
  self: ['move', 'explore', 'disengage', 'investigate', 'fight', 'engage'],
  enemies: ['damage'],
  vehicles: ['enter'],
} as const;

/** The verbs a restriction can forbid for each noun (`RESTRICTED_VERBS`). */
export type RestrictedVerbs = {
  -readonly [N in keyof typeof RESTRICTED_VERBS]: (typeof RESTRICTED_VERBS)[N][number];
};

/** What an investigator restriction is about (`RestrictedVerbs`). */
export type RestrictedNoun = keyof RestrictedVerbs;

// `RESTRICTED_VERBS` as a mapped type, so indexing it with a generic noun keeps that noun's verbs.
const VERBS_BY_NOUN: { readonly [N in RestrictedNoun]: readonly RestrictedVerbs[N][] } =
  RESTRICTED_VERBS;

/** One forbidden step, as a rejection names it: `{ cannot: 'spend', what: 'clues' }`. */
export type ForbiddenStep = {
  [N in RestrictedNoun]: { cannot: RestrictedVerbs[N]; what: N };
}[RestrictedNoun];

/**
 * The verbs the cards in play forbid one investigator, by noun (`forbiddenFor`): `{ clues:
 * ['discover', 'spend'] }` while The Masked Hunter is engaged with them.
 */
export type Forbidden = { [N in RestrictedNoun]?: RestrictedVerbs[N][] };

/**
 * The location a restriction is about (`CardScope`): the card itself (a location's own text) or
 * the card it is attached to (a treachery on a location).
 */
export type RestrictedLocation = Extract<CardScope, 'self' | 'host'>;

/**
 * A "cannot" about which enemies may enter a location: `{ cannot: 'enemiesMoveInto', of: 'host',
 * exceptTraits: [trait('Elite')] }` is Barricade ("Non-Elite enemies cannot move into attached
 * location"), `{ cannot: 'enemiesSpawn', of: 'self' }` the Lodge Gates ("Enemies cannot spawn at
 * the Lodge Gates"). Enemies with one of `exceptTraits` are not held back. Read by
 * `isClosedToEnemy` and `isClosedToSpawn`.
 */
export interface EnemyLocationRestriction {
  cannot: 'enemiesMoveInto' | 'enemiesSpawn';
  of: RestrictedLocation;
  exceptTraits?: readonly Trait[];
}

/**
 * What a constant "cannot" ability forbids an enemy (`EnemyCardRestriction.cannot`):
 * - `engaged`: nobody engages it, by rule, by an engage action or by a card ("cannot be engaged",
 *   Heretic).
 * - `attack`: it makes no attack of any kind ("enemies do not … attack you", Shattered Aeons'
 *   offers).
 * - `beAttacked`: nobody fights it, with the basic action or a card's ("cannot attack or be
 *   attacked", Search for the Ruins' Eztli Guardians); evading, engaging and damage from an effect
 *   that is no attack stay possible.
 * - `beEvaded`: nobody evades it, by the evade action or a card's evasion ("cannot be evaded",
 *   Yog-Sothoth): an evade action is refused and an evasion by a card does nothing.
 * - `ready`: it stays exhausted ("it cannot ready", Handcuffs).
 * - `placeDoom`: no doom is placed on it ("doom cannot be placed on it", Handcuffs).
 * - `damaged`: no damage is dealt or moved onto it ("cannot be damaged", A Gathering).
 * - `dealtDamage`: no damage is dealt to it, while damage moved off another card still lands
 *   ("When an enemy at Cloud Forest would be dealt any amount of damage: … cancel that damage").
 * - `move`: it stays where it is ("cannot move", Elokoss): it takes no hunter step, a card effect
 *   leaves it in place, and an investigator it is engaged with moves away without it
 *   (`isClosedToEnemy`).
 * - `attackOfOpportunity`: an action of an investigator engaged with it does not provoke its attack
 *   ("cannot make attacks of opportunity", Elokoss).
 * - `moreThan1DamagePerAttack`: an attack against it deals at most 1 damage ("cannot take more than
 *   1 damage from each attack performed against it", Corpse-Ridden Clearing's enemies).
 */
export type EnemyRestriction = (typeof ENEMY_RESTRICTIONS)[number];

/** Every `EnemyRestriction`. */
const ENEMY_RESTRICTIONS = [
  'engaged',
  'attack',
  'beAttacked',
  'beEvaded',
  'ready',
  'placeDoom',
  'damaged',
  'dealtDamage',
  'move',
  'attackOfOpportunity',
  'moreThan1DamagePerAttack',
] as const;

/**
 * A "cannot" about an enemy: `{ cannot: 'ready', of: 'host', exceptTraits: [trait('Elite')] }` is
 * Handcuffs ("If the attached enemy is non-Elite, it cannot ready"). An enemy with one of
 * `exceptTraits` is not held, and with `atLocationWith` only an enemy whose location has a card
 * attached that matches it: `{ cannot: 'damaged', of: 'eachEnemy', atLocationWith: { code: fire }
 * }` is A Gathering ("Each enemy at a location with a copy of Fire! attached cannot be damaged"),
 * and `of: 'enemiesHere'` a location's "each enemy at this location" (Corpse-Ridden Clearing).
 * With `whileAt` it holds only while the enemy is at a location that matches (Heretic: "While
 * Heretic is at a non-[[Spectral]] location, it … cannot be engaged or damaged"), and with
 * `whileAnotherReadyHere` only while another ready enemy that matches is at the enemy's location,
 * engaged ones included: `{ cannot: 'damaged', of: 'self', whileAnotherReadyHere: { trait:
 * trait('Serpent') } }` is Yig ("cannot be damaged while there is another ready [[Serpent]] enemy
 * at its location"). `matching` names only the enemies the filter matches, and `while`
 * makes it hold only while that is true, read as a constant ability of the card that prints it:
 * `{ cannot: 'attack', of: 'eachEnemy', matching: { trait: trait('Serpent') }, while: remembered }`
 * is "[[Serpent]] enemies do not … attack you" once Ichtaca's offer is accepted (Shattered Aeons).
 * Read by `isEnemyRestricted`.
 */
export interface EnemyCardRestriction {
  cannot: EnemyRestriction;
  of: Extract<CardScope, 'self' | 'host' | 'eachEnemy' | 'enemiesHere'>;
  exceptTraits?: readonly Trait[];
  matching?: CardFilter;
  while?: AbilityCondition;
  atLocationWith?: CardFilter;
  whileAt?: CardFilter;
  whileAnotherReadyHere?: CardFilter;
}

/**
 * A "cannot" about a location: `{ cannot: 'investigate', of: 'host' }` is Locked Door. `of:
 * 'inFrontOfOthers'` names the locations in front of an investigator other than the one it binds
 * (`CardInstance.inFrontOf`): `{ cannot: 'moveInto', of: 'inFrontOfOthers' }` is The Witching
 * Hour's "You cannot enter locations in front of other investigators", which only a check that
 * knows the investigator can apply (`isRestricted` with `by`). `of: 'eachLocation'` names every
 * location in play that matches `matching`: `{ cannot: 'discoverClues', of:
 * 'eachLocation', matching: { withoutTrait: trait('Spectral') } }` is In Pursuit of the Living.
 */
export type LocationCardRestriction = {
  cannot: LocationRestriction;
  /** Printed on a location's unrevealed side: it holds only while the location is unrevealed. */
  unrevealed?: true;
  /**
   * A `discoverClues` that holds only for an investigator who already discovered this many clues
   * at the location this round (`GameMeta.cluesDiscovered`): Deep Dark's "No more than 1 clue may
   * be discovered from each location by each investigator each round" is `{ cannot:
   * 'discoverClues', of: 'eachLocation', matching: {}, cluesEachRound: 1 }`. A discovery of more
   * clues than are left to them gets only those (`cluesLeftToDiscover`).
   */
  cluesEachRound?: number;
  /**
   * A `discoverClues` that leaves an investigation's discovery alone: the Schoolhouse's "You cannot
   * discover clues here except by investigating" refuses a card's discovery and taking a clue, not
   * the clue a passed investigation finds. Only `discoverClues` reads it.
   */
  exceptByInvestigating?: true;
  /** Printed on an enemy: it holds only while that enemy is ready ("While Padma Amrita is ready"). */
  whileReady?: true;
  /**
   * It holds only while this is true, read as a constant ability of the card that prints it, with
   * the investigator who would do it as "you": the Restricted Hall's "While Hunting Horror is at
   * this location, this location cannot be investigated", the Administration Office's "You cannot
   * investigate Administration Office while you have 4 or fewer resources", or an "unless …" turned
   * around (The Hidden Chamber: "You cannot enter The Hidden Chamber unless Key to the Chamber is
   * attached to The Hidden Chamber" holds while none is attached).
   */
  while?: AbilityCondition;
} & (
  | { of: RestrictedLocation | 'inFrontOfOthers' }
  | {
      of: 'eachLocation';
      /** The locations in play it names. */
      matching: CardFilter;
    }
);

/** The player card types that are played: skills are committed to tests instead (RR "Play"). */
type PlayedCardType = 'asset' | 'event';

/** The player card types a `cards` restriction can name: the played ones and skills. */
export type PlayerCardType = PlayedCardType | 'skill';

/**
 * The player cards a `cards` restriction names: those of one of `types` and, when `traits` is
 * set, with one of them; every card when absent.
 */
export interface PlayerCardFilter {
  types?: readonly PlayerCardType[];
  traits?: readonly Trait[];
}

/**
 * What an investigator cannot do: verbs and the noun they act on. `{ cannot: ['discover',
 * 'spend'], what: 'clues' }` is The Masked Hunter's, `{ cannot: ['play'], what: 'cards', cards: {
 * types: ['asset', 'event'] } }` Dissonant Voices'; `cards` narrows which cards, and an `actions`
 * or `reactions` restriction's `with` the cards whose abilities it forbids (Narôgath's Cultist
 * enemies, the Hand of the Brotherhood's locations). A card's text
 * holds it as an `InvestigatorCardRestriction`, an effect for a while as a `LastingRestriction`.
 */
export type InvestigatorRestriction =
  | { cannot: readonly RestrictedVerbs['clues'][]; what: 'clues' }
  | { cannot: readonly RestrictedVerbs['resources'][]; what: 'resources' }
  | { cannot: readonly RestrictedVerbs['cards'][]; what: 'cards'; cards?: PlayerCardFilter }
  | { cannot: readonly RestrictedVerbs['actions'][]; what: 'actions'; with?: CardFilter }
  | { cannot: readonly RestrictedVerbs['reactions'][]; what: 'reactions'; with?: CardFilter }
  | { cannot: readonly RestrictedVerbs['self'][]; what: 'self' }
  | { cannot: readonly RestrictedVerbs['enemies'][]; what: 'enemies' }
  | { cannot: readonly RestrictedVerbs['vehicles'][]; what: 'vehicles' };

/**
 * A "cannot" about an investigator on a card, binding those `of` names: The Masked Hunter's is
 * `of: 'threatArea'`, so it binds the investigator it is engaged with. With `whileReady` it holds
 * only while its card is ready ("While Narôgath is ready, …"), not while it is exhausted. With
 * `whileEnemyHereWith` it holds only while an enemy with that token on it is at the investigator's
 * location, and only there: Words of Power's "If there are 1 or more enemies at your location with
 * doom on them, you cannot damage those enemies or discover clues at your location" forbids
 * damaging just those enemies and discovering clues at that location, not elsewhere. With
 * `whileEnemyHere` it holds only while an enemy the filter matches is at the investigator's
 * location, for everything it forbids: Yithian Presence's "If there is a [[Yithian]] enemy at your
 * location, you cannot …". With `while` it holds only while that is true, read as a constant
 * ability of the card that prints it with the bound investigator as "you": the VIP Area's "you
 * cannot draw cards or gain resources during the upkeep phase" holds while the phase is upkeep.
 */
export type InvestigatorCardRestriction = InvestigatorRestriction & {
  of: InvestigatorScope;
  while?: AbilityCondition;
  whileReady?: true;
  whileEnemyHereWith?: TokenKind;
  whileEnemyHere?: CardFilter;
};

/**
 * A "cannot" an effect gives one investigator until the round ends (`RestrictInvestigator`):
 * Languor's "you cannot play or commit cards of that type (asset, event, or skill) this round"
 * is `{ cannot: ['play', 'commit'], what: 'cards', cards: { types: ['skill'] } }` once the
 * discarded card was a skill. Kept in `GameMeta.lastingRestrictions`, cleared by `RoundEnded`.
 */
export interface LastingRestriction {
  investigatorId: InvestigatorId;
  until: 'round';
  restriction: InvestigatorRestriction;
}

/**
 * A constant "cannot" ability (`CardStats.restrictions`), as card data. Like a `Modifier` it
 * holds while its card is in play (and ready, for one with `whileReady`), and a location's restriction only once it is revealed,
 * unless it is printed on the unrevealed side (`unrevealed`, the Parlor's barrier), which holds
 * until then. `isRestricted`, `isRestrictedFor`, `isClosedToEnemy` and `isEnemyRestricted` are
 * the only places that enforce them, and `hostRestrictions` lists an attached card's with the same
 * `exceptTraits`, `matching`, `while` and `atLocationWith` checks, so the handlers and the views agree.
 */
export type CardRestriction =
  | LocationCardRestriction
  | EnemyLocationRestriction
  | EnemyCardRestriction
  | InvestigatorCardRestriction;

/**
 * Whether a card in play forbids `cannot` at `location` (Rules Reference, "Cannot": a "cannot"
 * outranks any effect that would allow it, so card effects that move an investigator are refused
 * as well as the move action). `by` is the investigator who would do it: without one, a
 * restriction that depends on who it is (`inFrontOfOthers`) holds for no one.
 */
export function isRestricted(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
  cannot: LocationRestriction,
  by?: InvestigatorId,
): boolean {
  return restrictingCard(ctx, state, location, cannot, by) !== undefined;
}

/**
 * The card in play whose "cannot" forbids `cannot` at `location` (`isRestricted`), so a refusal
 * can name it (`Rejection` `restricted`): the Parlor for its barrier, an Overgrowth attached
 * there. `undefined` when no card forbids it.
 */
export function restrictingCard(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
  cannot: LocationRestriction,
  by?: InvestigatorId,
): CardInstance | undefined {
  return cardsInPlay(state).find((source) =>
    activeRestrictions(ctx, state, source).some(
      (restriction) =>
        forbidsAt(ctx, state, source, restriction, cannot, location, by) &&
        holdsFor(state, restriction, location, by),
    ),
  );
}

/**
 * Refuses `cannot` at `location` (`Rejection` `restricted`) while a card forbids it
 * (`isRestricted`), naming that card, so the screen can say which one.
 */
export function requireNotRestricted(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
  cannot: LocationRestriction,
  by?: InvestigatorId,
): void {
  const card = restrictingCard(ctx, state, location, cannot, by);
  if (card !== undefined)
    throw new CommandRejected({
      code: 'restricted',
      cannot,
      locationId: location.id,
      cardId: card.id,
    });
}

/**
 * Whether a card keeps `investigator` where they are: one that lets nobody leave their location (No
 * Turning Back) or forbids them to move (Entombed). Nobody is kept without a location. An explorer
 * it keeps doesn't go to the location they found (`PutLocationIntoPlay`,
 * `ExploredLocationView.explorerStays`).
 */
export function isKeptInPlace(
  ctx: EngineContext,
  state: GameState,
  { id, locationId }: Pick<Investigator, 'id' | 'locationId'>,
): boolean {
  if (locationId === undefined) return false;
  return (
    isRestricted(ctx, state, requireCard(state.cards, locationId), 'leave', id) ||
    isRestrictedFor(ctx, state, id, 'move', 'self')
  );
}

/**
 * How many more clues `by` may discover at `location` this round under the cards in play: none
 * while a "cannot discover" holds there, the fewest a `cluesEachRound` limit leaves them (Deep
 * Dark), `Infinity` otherwise. `investigating` for the clue a passed investigation finds, which a
 * restriction `exceptByInvestigating` lets through (the Schoolhouse).
 */
export function cluesLeftToDiscover(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
  by: InvestigatorId,
  investigating = false,
): number {
  return Math.min(
    Infinity,
    ...cardsInPlay(state).flatMap((source) =>
      activeRestrictions(ctx, state, source).flatMap((restriction) =>
        forbidsAt(ctx, state, source, restriction, 'discoverClues', location, by) &&
        !(
          investigating &&
          'exceptByInvestigating' in restriction &&
          restriction.exceptByInvestigating
        )
          ? [cluesLeftUnder(state, restriction, location, by)]
          : [],
      ),
    ),
  );
}

/**
 * How many clues a card effect can have `by` discover at `location` now: those on it, up to what a
 * limit each round leaves them (`cluesLeftToDiscover`), none for one who may not discover clues;
 * `investigating` for an investigation's discovery.
 * Read by a card's discovery and by a card action's condition (`cluesToDiscoverAt`).
 */
export function discoverableClues(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
  by: InvestigatorId,
  investigating = false,
): number {
  if (isRestrictedFor(ctx, state, by, 'discover', 'clues', location)) return 0;
  return Math.min(
    location.tokens.clue ?? 0,
    cluesLeftToDiscover(ctx, state, location, by, investigating),
  );
}

/**
 * Whether a location restriction holds for `by` now: always, unless it limits the clues each
 * investigator discovers there each round (`cluesEachRound`); such a limit holds once `by` has
 * reached it, and for nobody when no investigator is named.
 */
function holdsFor(
  state: GameState,
  restriction: LocationCardRestriction,
  location: CardInstance,
  by: InvestigatorId | undefined,
): boolean {
  if (restriction.cluesEachRound === undefined) return true;
  return by !== undefined && cluesLeftUnder(state, restriction, location, by) === 0;
}

/** The clues `by` may still discover at `location` under one `discoverClues` restriction. */
function cluesLeftUnder(
  state: GameState,
  restriction: LocationCardRestriction,
  location: CardInstance,
  by: InvestigatorId,
): number {
  if (restriction.cluesEachRound === undefined) return 0;
  const discovered = sum(
    (state.meta.cluesDiscovered ?? [])
      .filter(
        ({ investigatorId, locationId }) => investigatorId === by && locationId === location.id,
      )
      .map(({ amount }) => amount),
  );
  return Math.max(0, restriction.cluesEachRound - discovered);
}

/**
 * Whether `restriction`, printed on `source`, is a location's `cannot` that names `location` for
 * investigator `by`: what `isRestricted` and `cluesLeftToDiscover` both ask first.
 */
function forbidsAt(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
  restriction: CardRestriction,
  cannot: LocationRestriction,
  location: CardInstance,
  by: InvestigatorId | undefined,
): restriction is LocationCardRestriction {
  return (
    'of' in restriction &&
    !('what' in restriction) &&
    restriction.cannot === cannot &&
    namesLocation(ctx, state, source, restriction, location, by) &&
    (!('while' in restriction) ||
      restriction.while === undefined ||
      constantConditionHolds(ctx, state, restriction.while, source, by))
  );
}

/** Whether `restriction`, printed on `source`, holds at `location` for investigator `by`. */
function namesLocation(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
  restriction: LocationCardRestriction | EnemyLocationRestriction | EnemyCardRestriction,
  location: CardInstance,
  by: InvestigatorId | undefined,
): boolean {
  switch (restriction.of) {
    case 'inFrontOfOthers':
      return isInFrontOfAnother(location, by);
    case 'eachLocation':
      return matchesCard(ctx, state, location, restriction.matching);
    default:
      return namesCard(ctx, state, source, restriction.of, location);
  }
}

/** Whether `location` lies in front of an investigator other than `investigator`. */
function isInFrontOfAnother(location: CardInstance, investigator: InvestigatorId | undefined) {
  return (
    investigator !== undefined &&
    location.inFrontOf !== undefined &&
    location.inFrontOf !== investigator
  );
}

/**
 * Whether a card in play keeps `enemy` from moving into `location`: the location is closed to it
 * (`EnemyLocationRestriction`, Barricade), or the enemy cannot move at all (`move`, Elokoss). A
 * hunter takes another equally short step or stays, a card effect leaves the enemy where it is,
 * and an investigator it is engaged with moves away without it.
 */
export function isClosedToEnemy(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  location: CardInstance,
): boolean {
  if (isEnemyRestricted(ctx, state, enemy, 'move')) return true;
  const keptOut = cardStats(ctx.cards, enemy.code).cannotEnter;
  if (keptOut && !isBlank(ctx, state, enemy) && matchesCard(ctx, state, location, keptOut))
    return true;
  const traits = traitsOf(ctx, state, enemy);
  return cardsInPlay(state).some((source) =>
    activeRestrictions(ctx, state, source).some(
      (restriction) =>
        restriction.cannot === 'enemiesMoveInto' &&
        !includesAny(traits, restriction.exceptTraits) &&
        namesCard(ctx, state, source, restriction.of, location),
    ),
  );
}

/**
 * Whether a card in play keeps `enemy` from spawning at `location` ("Enemies cannot spawn at the
 * Lodge Gates"): the spawn passes it over for another location its instruction allows, and an
 * enemy left with none is discarded (Rules Reference, "Spawn").
 */
export function isClosedToSpawn(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  location: CardInstance,
): boolean {
  const traits = traitsOf(ctx, state, enemy);
  return cardsInPlay(state).some((source) =>
    activeRestrictions(ctx, state, source).some(
      (restriction) =>
        restriction.cannot === 'enemiesSpawn' &&
        !includesAny(traits, restriction.exceptTraits) &&
        namesCard(ctx, state, source, restriction.of, location),
    ),
  );
}

/**
 * Whether a card in play forbids `enemy` to do `cannot` (`EnemyCardRestriction`): a handcuffed
 * enemy does not ready in the upkeep phase or by a card effect, and no doom is placed on it; an
 * enemy at a burning location takes no damage while A Gathering is the agenda.
 */
export function isEnemyRestricted(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  cannot: EnemyRestriction,
): boolean {
  const traits = traitsOf(ctx, state, enemy);
  return cardsInPlay(state).some((source) =>
    activeRestrictions(ctx, state, source)
      .filter(isEnemyCardRestriction)
      .some(
        (restriction) =>
          restriction.cannot === cannot &&
          !includesAny(traits, restriction.exceptTraits) &&
          namesCard(ctx, state, source, restriction.of, enemy) &&
          (restriction.matching === undefined ||
            matchesCard(ctx, state, enemy, restriction.matching)) &&
          (restriction.while === undefined ||
            constantConditionHolds(ctx, state, restriction.while, source)) &&
          (restriction.atLocationWith === undefined ||
            isAtLocationWith(ctx, state, enemy, restriction.atLocationWith)) &&
          (restriction.whileAt === undefined ||
            isAtLocationMatching(ctx, state, enemy, restriction.whileAt)) &&
          (restriction.whileAnotherReadyHere === undefined ||
            hasAnotherReadyEnemyHere(ctx, state, enemy, restriction.whileAnotherReadyHere)),
      ),
  );
}

/** Whether a ready enemy other than `enemy` that matches `filter` is at `enemy`'s location. */
function hasAnotherReadyEnemyHere(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  filter: CardFilter,
): boolean {
  const here = locationOfCard(state, enemy);
  return (
    here !== undefined &&
    enemiesAt(ctx, state, here).some(
      (other) =>
        other.id !== enemy.id && !other.exhausted && matchesCard(ctx, state, other, filter),
    )
  );
}

/**
 * A "cannot" an attached card puts on the card it is attached to (`hostRestrictions`): a location
 * that cannot be entered or investigated, one closed to enemies, or an enemy that cannot ready.
 */
export type HostRestriction =
  LocationCardRestriction | EnemyLocationRestriction | EnemyCardRestriction;

/**
 * The "cannot" abilities of `attached` that hold for the card it is attached to now, in the order
 * its card lists them: Locked Door's `investigate`, Handcuffs' `ready` on a non-Elite enemy (not
 * on an Elite one, which `exceptTraits` spares). A restriction that only names enemies elsewhere
 * (`eachEnemy`) is left out. The board's chips read it (`CardFaceView.hostChanges`).
 */
export function hostRestrictions(
  ctx: EngineContext,
  state: GameState,
  attached: CardInstance,
): readonly HostRestriction[] {
  if (attached.zone.kind !== 'attachedTo') return [];
  const host = requireCard(state.cards, attached.zone.hostId);
  const hostTraits = traitsOf(ctx, state, host);
  return activeRestrictions(ctx, state, attached).filter(
    (restriction): restriction is HostRestriction =>
      'of' in restriction &&
      !('what' in restriction) &&
      restriction.of === 'host' &&
      !(
        isEnemyCardRestriction(restriction) &&
        (includesAny(hostTraits, restriction.exceptTraits) ||
          (restriction.matching !== undefined &&
            !matchesCard(ctx, state, host, restriction.matching)) ||
          (restriction.while !== undefined &&
            !constantConditionHolds(ctx, state, restriction.while, attached)) ||
          (restriction.atLocationWith !== undefined &&
            !isAtLocationWith(ctx, state, host, restriction.atLocationWith)))
      ),
  );
}

/** Whether a card matching `attached` is attached to the location `enemy` is at. */
function isAtLocationWith(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  attached: CardFilter,
): boolean {
  const location = locationOfCard(state, enemy);
  return (
    location !== undefined &&
    cardsInZones(ctx, state, [{ kind: 'attachedTo', hostId: location }], attached).length > 0
  );
}

/**
 * Whether a card in play, or an effect lasting this round (`GameMeta.lastingRestrictions`),
 * forbids `investigator` to do `cannot` to `what`, as `isRestricted` does for a location. The
 * engine never sees the player card a `PlayCard` plays or a test is committed, so a `cards`
 * restriction holds only where it names every card (Dissonant Voices); a narrower one ("cannot
 * play Firearm assets", Languor's one card type) stays text for the players. An `actions`
 * or `reactions` restriction narrowed by `with` holds only for the ability of a matching card `on`
 * (Narôgath's Parley with a Cultist enemy), so `forbiddenFor`, which names no card, leaves it out.
 */
export function isRestrictedFor<N extends RestrictedNoun>(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  cannot: RestrictedVerbs[N],
  what: N,
  on?: CardInstance,
): boolean {
  return (
    capturedForbids(state, investigator, cannot, what) ||
    restrictingCardFor(ctx, state, investigator, cannot, what, on) !== undefined ||
    lastingRestrictionsOf(state, investigator).some((restriction) =>
      forbidsStep(ctx, state, restriction, cannot, what, on),
    )
  );
}

/** What a captured investigator cannot do ("cannot move, fight, or be engaged", Captured!). */
const CAPTURED_FORBIDS: readonly RestrictedVerbs['self'][] = ['move', 'fight', 'engage'];

/** Whether `investigator` is captured (`Investigator.captured`) and that forbids `cannot` to `what`. */
function capturedForbids<N extends RestrictedNoun>(
  state: GameState,
  investigator: InvestigatorId,
  cannot: RestrictedVerbs[N],
  what: N,
): boolean {
  return (
    what === 'self' &&
    findInvestigator(state, investigator)?.captured === true &&
    (CAPTURED_FORBIDS as readonly string[]).includes(cannot)
  );
}

/**
 * The card in play whose "cannot" forbids `investigator` to do `cannot` to `what`
 * (`isRestrictedFor`), so a refusal can name it (`Rejection` `restrictedFor`): Entombed in their
 * threat area for a move. `undefined` when no card in play forbids it, also when only an effect
 * lasting this round does (`GameMeta.lastingRestrictions`), whose card may have left play.
 */
export function restrictingCardFor<N extends RestrictedNoun>(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  cannot: RestrictedVerbs[N],
  what: N,
  on?: CardInstance,
): CardInstance | undefined {
  return cardsInPlay(state).find((source) =>
    activeRestrictions(ctx, state, source).some(
      (restriction) =>
        'what' in restriction &&
        forbidsStep(ctx, state, restriction, cannot, what, on) &&
        binds(ctx, state, source, restriction.of, investigator) &&
        (restriction.whileEnemyHereWith === undefined ||
          holdsHere(ctx, state, investigator, restriction.whileEnemyHereWith, on)) &&
        (restriction.whileEnemyHere === undefined ||
          isEnemyHere(ctx, state, investigator, restriction.whileEnemyHere)) &&
        (restriction.while === undefined ||
          constantConditionHolds(ctx, state, restriction.while, source, investigator)),
    ),
  );
}

/**
 * Refuses `cannot` to `what` for `investigator` (`Rejection` `restrictedFor`) while a card or an
 * effect lasting this round forbids it (`isRestrictedFor`), naming the card in play that does
 * (`restrictingCardFor`), so the screen can say which one.
 */
export function requireNotRestrictedFor<N extends RestrictedNoun>(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  cannot: RestrictedVerbs[N],
  what: N,
  on?: CardInstance,
): void {
  if (!isRestrictedFor(ctx, state, investigator, cannot, what, on)) return;
  const card: InstanceId | undefined = restrictingCardFor(
    ctx,
    state,
    investigator,
    cannot,
    what,
    on,
  )?.id;
  // A generic `N` does not narrow the `ForbiddenStep` union; `cannot` is one of `what`'s verbs.
  const step = { cannot, what } as ForbiddenStep;
  throw new CommandRejected({
    code: 'restrictedFor',
    ...step,
    investigatorId: investigator,
    ...(card !== undefined && { cardId: card }),
  });
}

/**
 * Whether `restriction` forbids `cannot` to `what` (`isRestrictedFor`), whoever it binds: a
 * `cards` one only where it names every card, an `actions` or `reactions` one narrowed by `with` only for a
 * matching card `on`.
 */
function forbidsStep<N extends RestrictedNoun>(
  ctx: EngineContext,
  state: GameState,
  restriction: InvestigatorRestriction,
  cannot: RestrictedVerbs[N],
  what: N,
  on: CardInstance | undefined,
): boolean {
  return (
    restriction.what === what &&
    restriction.cannot.some((verb) => verb === cannot) &&
    (restriction.what !== 'cards' || namesEveryCard(restriction.cards, cannot)) &&
    ((restriction.what !== 'actions' && restriction.what !== 'reactions') ||
      restriction.with === undefined ||
      (on !== undefined && matchesCard(ctx, state, on, restriction.with)))
  );
}

/**
 * Whether a restriction `whileEnemyHereWith` `token` holds for `investigator` about `on`: an enemy
 * with `token` on it is at their location, `on` (a location or an enemy, when the check names one)
 * is that location or one of those enemies.
 */
function holdsHere(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  token: TokenKind,
  on: CardInstance | undefined,
): boolean {
  const here = findInvestigator(state, investigator)?.locationId;
  if (here === undefined) return false;
  const enemies = enemiesAt(ctx, state, here).filter((enemy) => (enemy.tokens[token] ?? 0) > 0);
  if (on === undefined || on.id === here) return enemies.length > 0;
  return enemies.some((enemy) => enemy.id === on.id);
}

/** Whether an enemy `filter` matches is at `investigator`'s location (`whileEnemyHere`). */
function isEnemyHere(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  filter: CardFilter,
): boolean {
  const here = findInvestigator(state, investigator)?.locationId;
  return (
    here !== undefined &&
    enemiesAt(ctx, state, here).some((enemy) => matchesCard(ctx, state, enemy, filter))
  );
}

/** What effects forbid `investigator` until the round ends (`LastingRestriction`), oldest first. */
export function lastingRestrictionsOf(
  state: GameState,
  investigator: InvestigatorId,
): InvestigatorRestriction[] {
  return (state.meta.lastingRestrictions ?? [])
    .filter((lasting) => lasting.investigatorId === investigator)
    .map(({ restriction }) => restriction);
}

/** Every verb `isRestrictedFor` holds for `investigator`, by noun; nouns with none left out. */
export function forbiddenFor(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
): Forbidden {
  const verbs = <N extends RestrictedNoun>(what: N): RestrictedVerbs[N][] =>
    VERBS_BY_NOUN[what].filter((cannot) => isRestrictedFor(ctx, state, investigator, cannot, what));
  // Every key required, so a noun added to RESTRICTED_VERBS can't be missed here.
  const byNoun: { [N in RestrictedNoun]: RestrictedVerbs[N][] } = {
    clues: verbs('clues'),
    resources: verbs('resources'),
    cards: verbs('cards'),
    actions: verbs('actions'),
    reactions: verbs('reactions'),
    self: verbs('self'),
    enemies: verbs('enemies'),
    vehicles: verbs('vehicles'),
  };
  return withoutEmptyLists(byNoun);
}

function activeRestrictions(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
): readonly CardRestriction[] {
  const stats = cardStats(ctx.cards, source.code);
  if (!stats.restrictions || isBlank(ctx, state, source)) return [];
  if (stats.typeCode !== 'location')
    return source.exhausted
      ? stats.restrictions.filter((restriction) => !('whileReady' in restriction))
      : stats.restrictions;
  const onUnrevealedSide = !source.faceUp;
  return stats.restrictions.filter(
    (restriction) =>
      ('unrevealed' in restriction && restriction.unrevealed === true) === onUnrevealedSide,
  );
}

// Every played card is an asset or an event, and every committed one an asset, event or skill, so
// a filter naming those types names every card the verb is about.
function namesEveryCard(
  cards: PlayerCardFilter | undefined,
  verb: RestrictedVerbs[RestrictedNoun],
): boolean {
  if (cards === undefined) return true;
  const every = verb === 'play' ? PLAYED_CARD_TYPES : PLAYER_CARD_TYPES;
  const types = cards.types ?? every;
  return cards.traits === undefined && every.every((type) => types.includes(type));
}

const PLAYED_CARD_TYPES: readonly PlayedCardType[] = ['asset', 'event'];
const PLAYER_CARD_TYPES: readonly PlayerCardType[] = [...PLAYED_CARD_TYPES, 'skill'];

function isEnemyCardRestriction(restriction: CardRestriction): restriction is EnemyCardRestriction {
  return ENEMY_RESTRICTIONS.some((cannot) => cannot === restriction.cannot);
}
