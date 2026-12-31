import { findInvestigator } from './investigators';
import { DECK_NUMBERS, type DeckNumber, type StageDeck } from './commands';
import { assertNever, unique } from '@arkham/util';
import {
  cardStats,
  comparableName,
  type CardStats,
  type CardType,
  type EngineContext,
  type Trait,
} from './cards';
import {
  cardName,
  instanceId,
  type CardCode,
  type CardMark,
  type CardName,
  type InstanceId,
} from './ids';
import { CommandRejected } from './rejection';
import type { CardInstance, GameState, Investigator } from './state';
import { attachedTo, zoneKey, type ScenarioDeck, type Zone } from './zone';

/**
 * The card with id `cardId`; throws `CommandRejected` (`unknownCard`) if there
 * is none. Shared by the handlers so every command refers to a missing card
 * with the same rejection instead of each repeating the lookup and check.
 */
export function requireCard(
  cards: Readonly<Record<InstanceId, CardInstance>>,
  cardId: InstanceId,
): CardInstance {
  const card = cards[cardId];
  if (!card) throw new CommandRejected({ code: 'unknownCard', cardId });
  return card;
}

/**
 * The name `card` has now: an unrevealed location in play has only its unrevealed side, so it has
 * that side's name (`CardStats.unrevealedName`, Return to the Gathering's "Hole in the Wall");
 * every other card its printed name.
 */
export function shownName(stats: CardStats, card: CardInstance): string {
  const unrevealed = card.zone.kind === 'location' && !card.faceUp;
  return (unrevealed && stats.unrevealedName) || stats.name;
}

/**
 * The names an effect can find `card` by: the one it shows in play (`shownName`), but either side's
 * off the map, as card text names a set-aside location by either ("Put the set-aside Far Above
 * Your House location into play", "Choose one of the two Attic locations").
 */
function namesOf(stats: CardStats, card: CardInstance): readonly string[] {
  if (card.zone.kind === 'location' || stats.unrevealedName === undefined)
    return [shownName(stats, card)];
  return [stats.name, stats.unrevealedName];
}

/** The name of `card` as the table sees it (`shownName`), from its card data. */
export function cardNameOf(ctx: EngineContext, card: CardInstance): CardName {
  return cardName(shownName(cardStats(ctx.cards, card.code), card));
}

/**
 * The printed name of the card `cardId` for text that must still read on a broken state, such as
 * the board printer's and a decision's labels, where `cardNameOf` would throw: its code when the
 * card data has no definition for it, its id when the state has no such card.
 */
export function printableCardName(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): string {
  const card = state.cards[cardId];
  if (card === undefined) return cardId;
  const stats = ctx.cards.get(card.code);
  return stats === undefined ? card.code : shownName(stats, card);
}

/** The zone the card `cardId` is in; undefined for a card not in the state. */
export function zoneOf(state: GameState, cardId: InstanceId): Zone | undefined {
  return state.cards[cardId]?.zone;
}

/** Ids of the cards in `zone`, in zone order (top first for piles). */
export function cardsInZone(state: GameState, zone: Zone): readonly InstanceId[] {
  return state.order[zoneKey(zone)] ?? [];
}

/**
 * The scenario's own decks (`ScenarioDefinition.scenarioDecks`) in its order, empty ones too,
 * followed by every other `scenarioDeck` zone that holds a card, in the order of `state.cards`.
 */
export function scenarioDecksOf(ctx: EngineContext, state: GameState): ScenarioDeck[] {
  const holding = Object.values(state.cards).flatMap(({ zone }) =>
    zone.kind === 'scenarioDeck' ? [zone.deck] : [],
  );
  return unique([...(ctx.scenario?.scenarioDecks ?? []), ...holding]);
}

/**
 * The cards in `zone`, in zone order (top first for piles). Skips an id with no card, so the board
 * printer still shows a broken state; `cardNamesIn` throws on one instead.
 */
export function cardsIn(state: GameState, zone: Zone): CardInstance[] {
  return cardsInZone(state, zone).flatMap((id) => state.cards[id] ?? []);
}

/** The printed names of the cards in `zone`, in zone order. */
export function cardNamesIn(ctx: EngineContext, state: GameState, zone: Zone): CardName[] {
  return cardsInZone(state, zone).map((id) => cardNameOf(ctx, requireCard(state.cards, id)));
}

/** The `n`-th set-aside copy of `code`, counted from 0 in zone order; none when fewer are left. */
export function setAsideCopyOf(
  state: GameState,
  code: CardCode,
  n: number,
): InstanceId | undefined {
  return cardsInZone(state, { kind: 'setAside' }).filter((id) => state.cards[id]?.code === code)[n];
}

/** Every card of the state whose printed type is `typeCode`, wherever it is, in card order. */
export function cardsOfType(
  ctx: EngineContext,
  state: GameState,
  typeCode: CardType,
): CardInstance[] {
  return Object.values(state.cards).filter(
    (card) => ctx.cards.get(card.code)?.typeCode === typeCode,
  );
}

/**
 * The cards placed unengaged at `locationId` (zone `atLocation`: enemies,
 * and other cards put there), in card order. Enemies engaged with an
 * investigator standing there are in that investigator's threat area, not
 * here; `enemiesAt` (`handle_enemy.ts`) counts both.
 */
export function cardsAtLocation(state: GameState, locationId: InstanceId): CardInstance[] {
  return Object.values(state.cards).filter(
    (card) => card.zone.kind === 'atLocation' && card.zone.locationId === locationId,
  );
}

/**
 * Every card with `name` (`namesOf`, compared with `comparableName`), optionally
 * only of one `typeCode`. Several cards can share a name, so the result is a
 * list and the caller decides what none or many mean (spawn asks the players,
 * for instance). Queries for one kind of card live next to it, e.g.
 * `locationsNamed` in `board.ts`.
 */
export function cardsNamed(
  ctx: EngineContext,
  state: GameState,
  name: string,
  { typeCode }: { typeCode?: CardType } = {},
): CardInstance[] {
  const wanted = comparableName(name);
  return Object.values(state.cards).filter((card) => {
    const stats = ctx.cards.get(card.code);
    return (
      stats !== undefined &&
      namesOf(stats, card).some((name) => comparableName(name) === wanted) &&
      (typeCode === undefined || stats.typeCode === typeCode)
    );
  });
}

/** The current card of the agenda or act deck; none before setup or once the deck is used up. */
export function currentCard(
  state: GameState,
  deck: StageDeck,
  number?: DeckNumber,
): CardInstance | undefined {
  const id = currentCardId(state, deck, number);
  return id === undefined ? undefined : state.cards[id];
}

/** The id of the current card of the first deck of `deck`, or of the further deck `number`. */
export function currentCardId(
  state: GameState,
  deck: StageDeck,
  number?: DeckNumber,
): InstanceId | undefined {
  return number === undefined ? state[deck].current : state[deck].more?.[number];
}

/**
 * The current card of every deck of `deck`, the first deck's first, then the further decks' in
 * number order (`DeckNumber`): all of them are in play.
 */
export function currentCardIds(state: GameState, deck: StageDeck): InstanceId[] {
  return [state[deck].current, ...DECK_NUMBERS.map((number) => state[deck].more?.[number])].filter(
    (id) => id !== undefined,
  );
}

/**
 * The current card of every deck of `deck`, with the number of each further deck (`DeckNumber`,
 * absent for the first): the order of `currentCardIds`, the first deck's first.
 */
export function currentCards(
  state: GameState,
  deck: StageDeck,
): { card: CardInstance; number: DeckNumber | undefined }[] {
  return [undefined, ...DECK_NUMBERS].flatMap((number) => {
    const card = currentCard(state, deck, number);
    return card === undefined ? [] : [{ card, number }];
  });
}

/**
 * The current card of the agenda or act deck; rejects (`noCurrentCard`) when the deck has none, before
 * setup or once it is used up.
 */
export function requireCurrentCard(
  state: GameState,
  deck: StageDeck,
  number?: DeckNumber,
): CardInstance {
  const id = currentCardId(state, deck, number);
  if (id === undefined) throw new CommandRejected({ code: 'noCurrentCard', deck });
  return requireCard(state.cards, id);
}

/**
 * The id of the only copy of `code` in the game, any zone; none when there is no copy or several,
 * so a card effect naming it ("the Hallway", `onlyCopy`) can't pick the wrong one.
 */
export function theOnlyCopy(state: GameState, code: CardCode): InstanceId | undefined {
  const copies = Object.values(state.cards).filter((card) => card.code === code);
  return copies.length === 1 ? copies[0]?.id : undefined;
}

/**
 * Which cards a card's text means by what is printed on them: the copies of `code`, those named
 * `name`, or any of a list of names ("Hallway or Parlor"; compared ignoring case and a trailing full
 * stop, as card text writes names), those not named `withoutName` ("each location other than
 * Nexus of N'kai"), those with `trait`, or any of a list of traits ("[[Shattered]] or
 * [[Extradimensional]] location"), and without `withoutTrait`
 * ("each non-Elite enemy"), those of type `typeCode`, with `unique` only unique ones and with
 * `vengeance` only those worth vengeance points. A field left out matches every card. The one description of a card's print: references filter with it
 * (`eachInZone`, `eachInPlay`, and with what the table adds `eachEnemy` and `locationWith`), and so
 * does a matched encounter draw (`DrawPick`). Two exceptions to the print: `marked`, what the players
 * remember about the card (`MarkCard`), as it stays with the card in every zone, in play or not,
 * so every reference over zones can ask for it, which the table-only extensions could not; and
 * `hosting`, the cards attached to it, which a constant ability reads to find the card it changes
 * ("the enemy the Relic of Ages is attached to"), as a modifier's scope can take a filter but no
 * reference.
 */
export interface CardFilter {
  code?: CardCode;
  /** Only cards the players are to remember as `marked` (`MarkCard`): "each of 'Ichtaca's prey'". */
  marked?: CardMark;
  /**
   * Only cards with a copy of this code attached to them: "while Relic of Ages is attached to an
   * enemy, that enemy gets +2 health per investigator" (Recover the Relic). A defeated enemy keeps
   * its attachments with it (`EnemyDefeated`), so its `defeated` window still finds them.
   */
  hosting?: CardCode;
  name?: string | readonly string[];
  withoutName?: string;
  trait?: Trait | readonly Trait[];
  withoutTrait?: Trait;
  /** One type, or any of a list: "the current agenda or the current act" (Light of Aforgomon). */
  typeCode?: CardType | readonly CardType[];
  unique?: true;
  /**
   * Only cards worth at least 1 vengeance point: "a card worth vengeance points" (Time-Wracked
   * Woods). A printed Vengeance 0 is worth none, so it doesn't match.
   */
  vengeance?: true;
  /** Only agendas or acts of this number, whichever version of the stage they are (`CardStage`). */
  stage?: number;
}

/**
 * The cards in `zones` that `filter` matches, zone by zone in zone order ("each [[Elite]] enemy
 * in the victory display and beneath the act"); with `top`, among the top `top` cards of each. A card beneath another one counts only face up:
 * facedown it shows no traits.
 */
export function cardsInZones(
  ctx: EngineContext,
  state: GameState,
  zones: readonly Zone[],
  filter: CardFilter,
  top?: number,
): CardInstance[] {
  return zones
    .flatMap((zone) =>
      cardsInZone(state, zone)
        .slice(0, top)
        .map((id) => requireCard(state.cards, id))
        .filter((card) => zone.kind !== 'beneath' || card.faceUp),
    )
    .filter((card) => matchesCard(ctx, state, card, filter));
}

/**
 * Whether a `Reminder.blank` treats the card's text box as blank for now (Roald Ellsworth): it has
 * none of its printed traits, abilities, modifiers, restrictions, keywords or actions (RR "Blank");
 * what other cards give it stays. `isBlank` adds the blanking cards in play (`blanksLocation`),
 * which leave the traits.
 */
export function isBlankedByReminder(state: GameState, card: CardInstance): boolean {
  return (
    state.meta.reminders?.some(
      ({ blank, on }) =>
        blank === true && typeof on !== 'string' && 'card' in on && on.card === card.id,
    ) ?? false
  );
}

/**
 * The traits `card` has now: its printed ones, or none while a reminder blanks its text box
 * (`isBlankedByReminder`); a card that blanks its location "except for Traits" leaves them.
 */
export function traitsOf(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
): readonly Trait[] {
  return isBlankedByReminder(state, card) ? [] : cardStats(ctx.cards, card.code).traits;
}

/** Whether a copy of `code` is attached to `card` (`CardFilter.hosting`). */
function hosts(state: GameState, card: CardInstance, code: CardCode): boolean {
  return cardsInZone(state, attachedTo(card.id)).some((id) => state.cards[id]?.code === code);
}

/**
 * Whether `card` has what `filter` asks to be printed on it, by the names effects find it by
 * (`namesOf`) and without the traits of a text box a reminder blanks (`isBlankedByReminder`). A card the `CardDb` lacks shows no print, so it matches only a filter that asks
 * for nothing but its code.
 */
export function matchesCard(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  filter: CardFilter,
): boolean {
  const { marked, hosting, ...rest } = filter;
  if (marked !== undefined && card.flags[marked] !== true) return false;
  if (hosting !== undefined && !hosts(state, card, hosting)) return false;
  return matchesPrint(ctx, state, card, rest);
}

/** Whether `investigator` is at a location `filter` matches. */
export function isAtLocationWith(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  filter: CardFilter,
): boolean {
  const location =
    investigator.locationId === undefined ? undefined : state.cards[investigator.locationId];
  return location !== undefined && matchesCard(ctx, state, location, filter);
}

/** Whether `card` is printed as `filter` says, read with what blanks it. */
function matchesPrint(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  filter: CardFilter,
): boolean {
  const stats = ctx.cards.get(card.code);
  if (stats !== undefined) {
    const { name, withoutName, ...printed } = filter;
    const names = namesOf(stats, card).map(comparableName);
    return (
      matchesStats(isBlankedByReminder(state, card) ? { ...stats, traits: [] } : stats, printed) &&
      (name === undefined || [name].flat().some((each) => names.includes(comparableName(each)))) &&
      (withoutName === undefined || !names.includes(comparableName(withoutName)))
    );
  }
  const { code, ...printed } = filter;
  return (code === undefined || code === card.code) && Object.keys(printed).length === 0;
}

/** Whether the card printed as `stats` has what `filter` asks for. */
export function matchesStats(stats: CardStats, filter: CardFilter): boolean {
  return (
    (filter.code === undefined || stats.code === filter.code) &&
    (filter.name === undefined ||
      [filter.name].flat().some((name) => comparableName(name) === comparableName(stats.name))) &&
    (filter.withoutName === undefined ||
      comparableName(filter.withoutName) !== comparableName(stats.name)) &&
    (filter.trait === undefined ||
      [filter.trait].flat().some((each) => stats.traits.includes(each))) &&
    (filter.withoutTrait === undefined || !stats.traits.includes(filter.withoutTrait)) &&
    (filter.typeCode === undefined || [filter.typeCode].flat().includes(stats.typeCode)) &&
    (filter.unique === undefined || stats.unique === true) &&
    (filter.vengeance === undefined || (stats.vengeance ?? 0) > 0) &&
    (filter.stage === undefined || stats.stage?.number === filter.stage)
  );
}

/**
 * Whether the location `card` is at (`locationOfCard`) matches `filter`: a constant ability that
 * holds only "while [it] is at a non-[[Spectral]] location" (Heretic: `{ withoutTrait:
 * trait('Spectral') }`). A card at no location matches nothing.
 */
export function isAtLocationMatching(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  filter: CardFilter,
): boolean {
  const location = locationOfCard(state, card);
  const locationCard = location === undefined ? undefined : state.cards[location];
  return locationCard !== undefined && matchesCard(ctx, state, locationCard, filter);
}

/**
 * The location `card` is at: a location is at itself, a card placed at a location is there, and a
 * card engaged with an investigator or in their threat or play area is where that investigator
 * is; an attachment is where its host is. None for a card off the table or an investigator
 * without a location.
 */
export function locationOfCard(state: GameState, card: CardInstance): InstanceId | undefined {
  const zone = card.zone;
  switch (zone.kind) {
    case 'location':
      return card.id;
    case 'atLocation':
      return zone.locationId;
    case 'engaged':
    case 'threatArea':
    case 'playArea':
      return findInvestigator(state, zone.investigatorId)?.locationId;
    case 'attachedTo': {
      const host = state.cards[zone.hostId];
      // Hosting cycles are rejected when cards are placed, so the recursion ends.
      return host === undefined ? undefined : locationOfCard(state, host);
    }
    case 'encounterDeck':
    case 'encounterDiscard':
    case 'setAside':
    case 'pursuit':
    case 'scenarioDeck':
    case 'victoryDisplay':
    case 'outOfGame':
    case 'resolving':
    case 'drawn':
    case 'agendaDeck':
    case 'actDeck':
    case 'beneath':
    case 'nextToDeck':
      return undefined;
    default:
      return assertNever(zone);
  }
}

/**
 * The cards whose location (`locationOfCard`) is `locationId`: unlike `cardsAtLocation`, also the
 * location itself, the enemies engaged with and the cards in play of investigators there, and the
 * attachments, for "at [its] location" abilities.
 */
export function cardsWhoseLocationIs(state: GameState, locationId: InstanceId): CardInstance[] {
  return Object.values(state.cards).filter((card) => locationOfCard(state, card) === locationId);
}

/**
 * An ID for a card that comes into the game (an attached player card, a drawn weakness) that
 * `state` doesn't hold yet: `prefix:1`, `prefix:2`, … The count, not a random ID, keeps it the
 * same on replay.
 */
export function newCardId(state: GameState, prefix: string): InstanceId {
  let index = 1;
  while (state.cards[instanceId(`${prefix}:${index}`)] !== undefined) index++;
  return instanceId(`${prefix}:${index}`);
}
