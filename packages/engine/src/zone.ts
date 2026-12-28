import type { RelativeCard, RelativeInvestigator } from './abilities';
import type { DeckNumber, StageDeck } from './commands';
import type { Brand, InstanceId, InvestigatorId, MapId } from './ids';

/** Where a card instance currently is (architecture "Game state"). */
export type Zone =
  /** An encounter deck; `deck` names a second one beside the standard deck (`SecondEncounterDeck`). */
  | { kind: 'encounterDeck'; deck?: EncounterDeckName }
  /** An encounter deck's discard pile; `deck` as for `encounterDeck`. */
  | { kind: 'encounterDiscard'; deck?: EncounterDeckName }
  | { kind: 'setAside' }
  /**
   * The pursuit area (The Depths of Yoth): out of play beside the act and agenda decks, where
   * enemies wait until an agenda brings one back ("Find the enemy in pursuit with the highest
   * evade value, and spawn it …"). An enemy moved there from play leaves play and loses its
   * tokens (RR "Leaves Play"); one that was already out of play, as the set-aside Harbinger of
   * Valusia is, keeps them.
   */
  | { kind: 'pursuit' }
  /** A deck of the scenario's own, apart from the encounter deck (The Midnight Masks' Cultist deck). */
  | { kind: 'scenarioDeck'; deck: ScenarioDeck }
  | { kind: 'victoryDisplay' }
  | { kind: 'outOfGame' }
  /**
   * A drawn encounter card whose revelation is still being resolved (its
   * revelation test is pending). Rules Reference, "Revelation": the card is
   * discarded only once the revelation has resolved, so it waits here.
   */
  | { kind: 'resolving' }
  /**
   * Encounter cards drawn together by one ability (`DrawEncounterCards`), facedown out of play
   * while they wait their turn to resolve: drawn already, so a surge or an effect on the top of
   * the encounter deck can't reach them (Rules Reference, "Drawing Cards").
   */
  | { kind: 'drawn' }
  /** An agenda deck; `number` names a further one beside the first (`DeckNumber`). */
  | { kind: 'agendaDeck'; number?: DeckNumber }
  | { kind: 'actDeck'; number?: DeckNumber }
  /** Location card on a map. */
  | { kind: 'location'; mapId: MapId }
  /** Unengaged enemy (or other card) at a location. */
  | { kind: 'atLocation'; locationId: InstanceId }
  /**
   * Enemy engaged with an investigator. By the rules this is part of their
   * threat area; it is a separate zone so the engine knows about engagement
   * without looking up card types (state only stores card codes).
   */
  | { kind: 'engaged'; investigatorId: InvestigatorId }
  /** Non-enemy cards in an investigator's threat area (treacheries, …). */
  | { kind: 'threatArea'; investigatorId: InvestigatorId }
  /**
   * A card an investigator controls in their play area: a story asset they took control of
   * (Lita Chantler). Player cards are not modelled, so only encounter cards come here.
   */
  | { kind: 'playArea'; investigatorId: InvestigatorId }
  /** Attachment to a location, enemy, agenda, … */
  | { kind: 'attachedTo'; hostId: InstanceId }
  /**
   * Beneath another card, out of play: our reading of RR "In Play and Out of Play" (only cards in a
   * threat area or at a location are in play), as the Smoke and Mirrors guide separates "in play"
   * from "beneath a location". It holds the facedown suspects
   * Smoke and Mirrors deals beneath its locations, the interviewed ones placed beneath the act.
   * `CardInstance.faceUp` says whether the players may look at it; the act's action draws a
   * facedown one (`DrawCard` from `beneath(location)`).
   */
  | { kind: 'beneath'; hostId: InstanceId }
  /**
   * In play next to the act or agenda deck, apart from any location (Tough Crowd: "put into play
   * next to the agenda deck"; Ooze and Filth: next to the act deck). It stays there as the deck
   * advances, unlike a card attached to the current act or agenda.
   */
  | { kind: 'nextToDeck'; deck: StageDeck };

/**
 * The name of a deck of a scenario's own beside the encounter deck (The Midnight Masks' Cultist
 * deck, The Forgotten Age's exploration deck), which its definition declares
 * (`ScenarioDefinition.scenarioDecks`) and its setup builds (`ScenarioDeckStep`). Open-ended, as
 * each scenario names its own; the screen translates it. Cards are drawn from the top with
 * `DrawCard`.
 */
export type ScenarioDeck = Brand<string, 'ScenarioDeck'>;

/** Brands `name` ('cultist', 'exploration') as a `ScenarioDeck`. */
export function scenarioDeckName(name: string): ScenarioDeck {
  return name as ScenarioDeck;
}

/**
 * The Forgotten Age's exploration deck, the deck an `Explore` draws from: a scenario that builds
 * one names it so, and the screen offers Explore on its page instead of Draw.
 */
export const explorationDeck: ScenarioDeck = scenarioDeckName('exploration');

/**
 * Before the Black Throne's Cosmos, the deck of locations its acts draw from (`DrawFromCosmos`),
 * kept Cosmos side up.
 */
export const cosmosDeck: ScenarioDeck = scenarioDeckName('cosmos');

/**
 * The name of a second encounter deck beside the standard one (The Wages of Sin's spectral deck),
 * which a scenario declares (`ScenarioDefinition.secondEncounterDeck`). Open-ended like
 * `ScenarioDeck`; the screen translates it.
 */
export type EncounterDeckName = Brand<string, 'EncounterDeckName'>;

/** Brands `name` ('spectral') as an `EncounterDeckName`. */
export function encounterDeckName(name: string): EncounterDeckName {
  return name as EncounterDeckName;
}

/** Discriminator of `Zone`. */
export type ZoneKind = Zone['kind'];

/** The zone of one kind, so a helper's result fits both a `Zone` and card data's `Templated<Zone>`. */
export type ZoneOf<K extends ZoneKind> = Extract<Zone, { kind: K }>;

/** Stable string key of a zone, used to index `GameState.order`. */
export type ZoneKey = string & { readonly __brand: 'ZoneKey' };

/** Maps a zone to its key; zones with the same kind and reference share a key. */
export function zoneKey(zone: Zone): ZoneKey {
  switch (zone.kind) {
    case 'location':
      return `location:${zone.mapId}` as ZoneKey;
    case 'atLocation':
      return `atLocation:${zone.locationId}` as ZoneKey;
    case 'engaged':
    case 'threatArea':
    case 'playArea':
      return `${zone.kind}:${zone.investigatorId}` as ZoneKey;
    case 'attachedTo':
    case 'beneath':
      return `${zone.kind}:${zone.hostId}` as ZoneKey;
    case 'scenarioDeck':
    case 'nextToDeck':
      return `${zone.kind}:${zone.deck}` as ZoneKey;
    case 'encounterDeck':
    case 'encounterDiscard':
      return (zone.deck === undefined ? zone.kind : `${zone.kind}:${zone.deck}`) as ZoneKey;
    case 'agendaDeck':
    case 'actDeck':
      return (zone.number === undefined ? zone.kind : `${zone.kind}:${zone.number}`) as ZoneKey;
    default:
      return zone.kind as ZoneKey;
  }
}

/** True if both zones are the same place (same `zoneKey`). */
export function sameZone(a: Zone, b: Zone): boolean {
  return zoneKey(a) === zoneKey(b);
}

/**
 * The standard encounter deck, shared by all investigators; its order is top first. An
 * investigator a scenario's second deck applies to draws from that one instead
 * (`encounterPilesOf`).
 */
export const encounterDeck: ZoneOf<'encounterDeck'> = { kind: 'encounterDeck' };

/** The standard encounter discard pile; its order is top first. */
export const encounterDiscard: ZoneOf<'encounterDiscard'> = { kind: 'encounterDiscard' };

/** The second encounter deck named `deck` (`SecondEncounterDeck`). */
export function namedEncounterDeck(deck: EncounterDeckName): ZoneOf<'encounterDeck'> {
  return { kind: 'encounterDeck', deck };
}

/** The discard pile of the second encounter deck named `deck`. */
export function namedEncounterDiscard(deck: EncounterDeckName): ZoneOf<'encounterDiscard'> {
  return { kind: 'encounterDiscard', deck };
}

/** Cards the scenario set aside, out of play until a card or setup brings them in. */
export const setAside: ZoneOf<'setAside'> = { kind: 'setAside' };

/** The pursuit area (`Zone` `pursuit`). */
export const pursuit: ZoneOf<'pursuit'> = { kind: 'pursuit' };

/** Cards out of the scenario: removed from the game, or back with the player who owns them. */
export const outOfGame: ZoneOf<'outOfGame'> = { kind: 'outOfGame' };

/** A drawn encounter card while its revelation resolves. */
export const resolvingZone: ZoneOf<'resolving'> = { kind: 'resolving' };

/** The encounter cards drawn together, waiting to resolve (`DrawEncounterCards`). */
export const drawnZone: ZoneOf<'drawn'> = { kind: 'drawn' };

/** Cards worth victory points the players have earned this scenario, counted at its end. */
export const victoryDisplay: ZoneOf<'victoryDisplay'> = { kind: 'victoryDisplay' };

/** The cards in play next to the act or agenda deck, in the order they were put there. */
export function nextToDeck(deck: StageDeck): ZoneOf<'nextToDeck'> {
  return { kind: 'nextToDeck', deck };
}

/** A scenario deck of the scenario's own; its order is top first. */
export function scenarioDeck(deck: ScenarioDeck): ZoneOf<'scenarioDeck'> {
  return { kind: 'scenarioDeck', deck };
}

/**
 * The zone of an unengaged card at a location, e.g. an enemy that spawned there. Like the other
 * zone helpers it takes a reference in card data: `atLocation(onlyCopy(codes.parlor))`.
 */
export function atLocation<L extends InstanceId | RelativeCard>(
  locationId: L,
): { kind: 'atLocation'; locationId: L } {
  return { kind: 'atLocation', locationId };
}

/** The zone of an enemy engaged with an investigator. */
export function engagedWith<I extends InvestigatorId | RelativeInvestigator>(
  investigatorId: I,
): { kind: 'engaged'; investigatorId: I } {
  return { kind: 'engaged', investigatorId };
}

/** The zone of a non-enemy card in an investigator's threat area; `threatAreaOf(you())` in card data. */
export function threatAreaOf<I extends InvestigatorId | RelativeInvestigator>(
  investigatorId: I,
): { kind: 'threatArea'; investigatorId: I } {
  return { kind: 'threatArea', investigatorId };
}

/** The zone of a card `investigatorId` controls (`takeControl`). */
export function playAreaOf<I extends InvestigatorId | RelativeInvestigator>(
  investigatorId: I,
): { kind: 'playArea'; investigatorId: I } {
  return { kind: 'playArea', investigatorId };
}

/** The zone of a card beneath another card, out of play (`beneath(yourLocation())` in card data). */
export function beneath<H extends InstanceId | RelativeCard>(
  hostId: H,
): { kind: 'beneath'; hostId: H } {
  return { kind: 'beneath', hostId };
}

/** The zone of a card attached to another card (a location, an enemy, an agenda, …). */
export function attachedTo<H extends InstanceId | RelativeCard>(
  hostId: H,
): { kind: 'attachedTo'; hostId: H } {
  return { kind: 'attachedTo', hostId };
}
