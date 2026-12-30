import type { AbilityEffect } from './abilities/types';
import type { StoryValue } from './campaign/campaign_log';
import type { FloodLevel } from './flood';
import type {
  ChangeBarriers,
  ChangeFloodLevel,
  AddConnection,
  AssetWounds,
  AddReminder,
  AdjustInvestigator,
  Adjustment,
  Advance,
  AttachPlayerCard,
  PutAssetIntoPlay,
  BlankCard,
  ChangeScenarioCounter,
  DeckNumber,
  DiscoverClues,
  DrawCard,
  DrawWeakness,
  CoverLocation,
  Explore,
  ExploreTarget,
  EvadeEnemy,
  GiveKeys,
  MoveCard,
  MoveEnemy,
  MoveKey,
  PickAtRandom,
  MoveLocationOnMap,
  ChangeDrawer,
  PutLocationIntoPlay,
  PlaceEmptySpace,
  RemoveEmptySpace,
  RandomPickSet,
  RecordCampaignStory,
  WriteNote,
  ReleaseChaosToken,
  RemoveConnection,
  RemoveLocation,
  RemoveReminder,
  RemoveScenarioCounter,
  ResetDeck,
  SealChaosToken,
  ShuffleEncounterDeck,
  ShuffleScenarioDeck,
  UncoverLocation,
  StageDeck,
  SwapPlaces,
  TakeDamageAndHorror,
  TakeKeys,
} from './commands';
import type { CardCode, CounterName, InstanceId, InvestigatorId, MapId, ReminderId } from './ids';
import type { RevelationWounds } from './cards';
import type { Key, KeyPlace } from './keys';
import type { GridCell } from './map';
import type { ReminderEnd, ReminderHolder } from './reminders';
import type { ReminderTrigger } from './reminders_due';
import {
  sealHolderOf,
  type ChaosToken,
  type SealedToken,
  type SkillName,
  type TokenKind,
} from './state';
import { encounterDeck, type ScenarioDeck, type Zone } from './zone';

/*
 * What the players carry out by hand on the play screen that card data never writes, as plain
 * commands (`GameActions.perform`), and the corrections they make (`GameActions.correct`). What
 * both cards and players do is built with the card factories (`dealDamageTo(enemy, 1)`), whose
 * overloads take instance IDs too.
 */

/**
 * `delta` more (or, negative, fewer) of the investigator's `token`s (`AdjustInvestigator`), as a
 * counter's stepper or a token dragged onto their card changes it: damage and horror can defeat
 * them, as the rules say.
 */
export function adjustStat(
  token: TokenKind,
  delta: number,
  investigator: InvestigatorId,
): AdjustInvestigator {
  return { type: 'AdjustInvestigator', investigatorId: investigator, token, delta };
}

/**
 * The investigator takes a drawn card's damage and horror (`RevelationWounds`), as its by-hand page
 * places them with one tap (`TakeDamageAndHorror`): asked by no card, so the engine asks nothing.
 * With `assets`, the players already split the wounds with their allies (`PlaceWoundsDialog`):
 * `damage` and `horror` are then what stays on the investigator, placed as direct wounds so that
 * nothing is asked again, even when the allies took all of it.
 */
export function woundsByHand(
  investigator: InvestigatorId,
  { damage, horror, direct }: RevelationWounds,
  assets?: readonly AssetWounds[],
): TakeDamageAndHorror {
  return {
    type: 'TakeDamageAndHorror',
    investigatorId: investigator,
    damage,
    horror,
    ...(direct || assets !== undefined ? { direct: true } : {}),
    ...(assets === undefined ? {} : { assets }),
  };
}

/** "[Investigator] evaded it": the enemy is evaded by them as a card effect evades it (`EvadeEnemy`). */
export function evadeEnemy(enemy: InstanceId, by: InvestigatorId): EvadeEnemy {
  return { type: 'EvadeEnemy', enemyId: enemy, investigatorId: by };
}

/** The enemy moves straight to `to`, engaged or not, as the players drag it there (`MoveEnemy`). */
export function moveEnemyTo(enemy: InstanceId, to: InstanceId): MoveEnemy {
  return { type: 'MoveEnemy', enemyId: enemy, to, forced: true };
}

/** "Swap places with that enemy" (Ethereal Slip): each goes to the other's location (`SwapPlaces`). */
export function swapPlaces(investigator: InvestigatorId, enemy: InstanceId): SwapPlaces {
  return { type: 'SwapPlaces', investigatorId: investigator, enemyId: enemy };
}

/**
 * "Treat its text box as if it were blank until the end of this turn" (Roald Ellsworth): the card
 * loses its abilities, modifiers and restrictions until the turn ends (`BlankCard`).
 */
export function blankUntilTurnEnds(card: InstanceId): BlankCard {
  return { type: 'BlankCard', cardId: card, until: 'turn' };
}

/**
 * A reminder the players put on a card, an investigator or the table: `text` (a line of `cause`,
 * or typed words) until it `ends`, coming back at its `trigger` if given (`AddReminder`).
 */
export function addReminder({
  on,
  text,
  ends,
  cause,
  trigger,
}: {
  on: ReminderHolder;
  text: string;
  ends: ReminderEnd;
  cause?: InstanceId;
  trigger?: ReminderTrigger;
}): AddReminder {
  return {
    type: 'AddReminder',
    on,
    text,
    ends,
    ...(cause !== undefined && { cause }),
    ...(trigger !== undefined && { trigger }),
  };
}

/** Takes the reminder `id` away (`RemoveReminder`). */
export function removeReminder(id: ReminderId): RemoveReminder {
  return { type: 'RemoveReminder', reminderId: id };
}

/**
 * "Shuffle it into the encounter deck": the card goes into the deck, which is then shuffled, as
 * one step the players take for a treachery a card or a correction sends back.
 */
export function shuffleIntoEncounterDeck(card: InstanceId): [MoveCard, ShuffleEncounterDeck] {
  return [{ type: 'MoveCard', cardId: card, to: encounterDeck }, { type: 'ShuffleEncounterDeck' }];
}

/** The investigator takes one clue from `location`, their own, without a test (`DiscoverClues`). */
export function takeOneClue(location: InstanceId, investigator: InvestigatorId): DiscoverClues {
  return { type: 'DiscoverClues', investigatorId: investigator, locationId: location, amount: 1 };
}

/**
 * The investigator takes control of every key on their location, which has no clues left, as the
 * [free] ability the Rules Reference ("Keys") gives every location (`TakeKeys`).
 */
export function takeKeys(investigator: InvestigatorId): TakeKeys {
  return { type: 'TakeKeys', investigatorId: investigator };
}

/**
 * `from` gives `keys` to `to`, at the same location, as the [action] ability the Rules Reference
 * ("Keys") gives every investigator (`GiveKeys`): it costs an action and provokes attacks of
 * opportunity.
 */
export function giveKeys(from: InvestigatorId, to: InvestigatorId, keys: readonly Key[]): GiveKeys {
  return { type: 'GiveKeys', from, to, keys, asAction: true };
}

/** The players put `key` at `to` by hand, as a card or a correction says (`MoveKey`). */
export function moveKey(key: Key, to: KeyPlace): MoveKey {
  return { type: 'MoveKey', key, to };
}

/**
 * "[Location] is connected to [location]", as a card such as River Docks connects them
 * (`AddConnection`): both ways, stored on `map`, the map of the location the players opened.
 */
export function connectLocations(from: InstanceId, to: InstanceId, map: MapId): AddConnection {
  return { type: 'AddConnection', mapId: map, from, to };
}

/**
 * "[Location] is no longer connected to [location]" (`RemoveConnection`): the edge goes, or the
 * cards' printed connection between them is cut. `oneWay` when only `from` leads to `to`, since
 * removing both ways of a move the cards don't allow back is rejected.
 */
export function disconnectLocations(
  from: InstanceId,
  to: InstanceId,
  oneWay = false,
): RemoveConnection {
  return oneWay
    ? { type: 'RemoveConnection', from, to, oneWay }
    : { type: 'RemoveConnection', from, to };
}

/** A player card seals `token` on the investigator (`SealChaosToken`). */
export function sealChaosToken(token: ChaosToken, on: InvestigatorId): SealChaosToken {
  return { type: 'SealChaosToken', token, investigatorId: on };
}

/** The `sealed` token goes back into the chaos bag from its holder (`ReleaseChaosToken`). */
export function releaseChaosToken(sealed: SealedToken): ReleaseChaosToken {
  return { type: 'ReleaseChaosToken', token: sealed.token, ...sealHolderOf(sealed) };
}

/** A player card attached to the card `host` in play, such as a Barricade (`AttachPlayerCard`). */
export function attachPlayerCard(host: InstanceId, code: CardCode): AttachPlayerCard {
  return { type: 'AttachPlayerCard', hostId: host, code };
}

/** The player asset `code` goes into the investigator's play area (`PutAssetIntoPlay`). */
export function putAssetIntoPlay(investigator: InvestigatorId, code: CardCode): PutAssetIntoPlay {
  return { type: 'PutAssetIntoPlay', investigatorId: investigator, code };
}

/** The investigator draws the weakness `code` into their threat area (`DrawWeakness`). */
export function drawWeakness(investigator: InvestigatorId, code: CardCode): DrawWeakness {
  return { type: 'DrawWeakness', investigatorId: investigator, code };
}

/** Corrects the count of `token` on `card` by `delta`, without placing or removing it by rule. */
export function correctTokens(card: InstanceId, token: TokenKind, delta: number): Adjustment {
  return { kind: 'tokens', cardId: card, token, delta };
}

/** Corrects the investigator's hand size by `delta`, for a card the app doesn't know (`Investigator.handSizeChange`). */
export function correctHandSize(investigator: InvestigatorId, delta: number): Adjustment {
  return { kind: 'handSize', investigatorId: investigator, delta };
}

/**
 * Corrects the investigator's remaining actions by `delta` (`Investigator.actionsRemaining`), as a
 * card grants or takes one: never the payment of an action, which the engine counts off itself.
 */
export function correctActions(investigator: InvestigatorId, delta: number): Adjustment {
  return { kind: 'actions', investigatorId: investigator, delta };
}

/** Corrects the investigator's lasting boost of `skill` by `delta` (`Investigator.skillBoosts`). */
export function correctSkillBoost(
  investigator: InvestigatorId,
  skill: SkillName,
  delta: number,
): Adjustment {
  return { kind: 'skillBoost', investigatorId: investigator, skill, delta };
}

/**
 * A card that removes a location from the game and moves what stands there to another location
 * (`RemoveLocation`): the investigators and enemies at `location` move to `moveTo`, named so the
 * two locations can't be swapped at the call site, and the
 * location goes out of the game.
 */
export function removeLocation({
  location,
  moveTo,
}: {
  location: InstanceId;
  moveTo: InstanceId;
}): RemoveLocation {
  return { type: 'RemoveLocation', locationId: location, moveTo };
}

/**
 * Puts `card` at place `index` (0 = top) of the deck or pile `to`, for cards the players return to
 * a deck "in any order": a card already in `to` moves to that place among the others (`MoveCard`
 * with `index`).
 */
export function moveToPlace(card: InstanceId, to: Zone, index: number): MoveCard {
  return { type: 'MoveCard', cardId: card, to, index };
}

/**
 * The investigator draws the card `card` the players picked in `from` (a searched deck, a
 * discard pile) and resolves it as an encounter card (`DrawCard` with `pick`).
 */
export function drawPickedCard(
  investigator: InvestigatorId,
  card: InstanceId,
  from: Zone,
): DrawCard {
  return { type: 'DrawCard', investigatorId: investigator, from, pick: { card } };
}

/**
 * The investigator draws the top card of the deck `from` (the encounter deck or a scenario deck,
 * whose Draw the header offers) and resolves it as an encounter card (`DrawCard`): the generic
 * form of `encounterDraw`, which the engine's own encounter steps use.
 */
export function drawTopCard(investigator: InvestigatorId, from: Zone): DrawCard {
  return { type: 'DrawCard', investigatorId: investigator, from };
}

/**
 * The investigator explores (`Explore`): draws from the scenario deck `deck` until a location
 * connecting to theirs, or the one `seeking` names, or a non-location card turns up.
 */
export function explore(
  investigator: InvestigatorId,
  deck: ScenarioDeck,
  seeking?: ExploreTarget,
): Explore {
  return { type: 'Explore', investigatorId: investigator, deck, ...(seeking && { seeking }) };
}

/**
 * A location from the scenario deck `deck` with the symbol of `location` goes on top of it, taking
 * its place (`CoverLocation`).
 */
export function coverLocation(location: InstanceId, deck: ScenarioDeck): CoverLocation {
  return { type: 'CoverLocation', locationId: location, deck };
}

/**
 * `location` leaves play to `to` and the location beneath it takes its place again
 * (`UncoverLocation`), as Window to Another Time shuffles an [[Ancient]] location back.
 */
export function uncoverLocation(location: InstanceId, to: UncoverLocation['to']): UncoverLocation {
  return { type: 'UncoverLocation', locationId: location, to };
}

/** The players shuffle a deck of the scenario's own, as after a search (`ShuffleScenarioDeck`). */
export function shuffleScenarioDeck(deck: ScenarioDeck): ShuffleScenarioDeck {
  return { type: 'ShuffleScenarioDeck', deck };
}

/**
 * Which stage deck the players advance or reset by hand: the agenda or act deck, and with
 * `number` the second, third or fourth of that kind.
 */
export interface StageDeckRef {
  readonly deck: StageDeck;
  readonly number?: DeckNumber | undefined;
}

/**
 * The players advance `stage` by hand (`Advance`): to the next card, or with `to` to another card
 * of the deck, as a card tells them ("advance to act 3b").
 */
export function advanceByHand(stage: StageDeckRef, to?: InstanceId): Advance {
  return { type: 'Advance', ...stageFields(stage), ...(to && { to }) };
}

/** The players turn `stage` back to its card `to` (`ResetDeck`), as a card tells them. */
export function resetDeck(stage: StageDeckRef, to: InstanceId): ResetDeck {
  return { type: 'ResetDeck', ...stageFields(stage), to };
}

function stageFields({ deck, number }: StageDeckRef): Pick<Advance, 'deck' | 'number'> {
  return number === undefined ? { deck } : { deck, number };
}

/**
 * The named counter on the scenario card goes up or down `by` (`ChangeScenarioCounter`); `by: 0`
 * adds a counter the game doesn't keep yet.
 */
export function changeScenarioCounter(name: CounterName, by: number): ChangeScenarioCounter {
  return { type: 'ChangeScenarioCounter', name, by };
}

/** The players take the named counter off the scenario card (`RemoveScenarioCounter`). */
export function removeScenarioCounter(name: CounterName): RemoveScenarioCounter {
  return { type: 'RemoveScenarioCounter', name };
}

/**
 * `value` written under `key` into the game's campaign log (`RecordCampaignStory`): by the players
 * by hand, or by a card ("In the Campaign Log, under 'Memories Recovered,' record a battle with a
 * horrifying devil", a flashback), which records nothing in a standalone game.
 */
export function recordStory(key: string, value: StoryValue): RecordCampaignStory & AbilityEffect {
  return { type: 'RecordCampaignStory', key, value };
}

/**
 * "In the Campaign Log, under 'Memories Recovered,' record a battle with a horrifying devil": the
 * `names` join the list `key` holds, each once (`RecordCampaignStory` `adds`), a card's record into
 * the game's copy of the log.
 */
export function addToStoryList(
  key: string,
  names: readonly string[],
): RecordCampaignStory & AbilityEffect {
  return { type: 'RecordCampaignStory', key, value: { kind: 'list', entries: names }, adds: true };
}

/** The players write `text` into the game log as a note of their own (`WriteNote`). */
export function writeNote(text: string): WriteNote {
  return { type: 'WriteNote', text };
}

/**
 * The players put the location `location` onto the map `map` in the cell they chose
 * (`PutLocationIntoPlay`), as a card brings a set-aside location into play.
 */
export function placeLocation(location: InstanceId, map: MapId, at: GridCell): PutLocationIntoPlay {
  return { type: 'PutLocationIntoPlay', locationId: location, mapId: map, at };
}

/**
 * `investigator` takes over the drawn card `card` before it resolves, "considered to have drawn
 * that encounter card, instead" ("Let me handle this!", "You handle this one!"): `ChangeDrawer`.
 */
export function changeDrawer(card: InstanceId, investigator: InvestigatorId): ChangeDrawer {
  return { type: 'ChangeDrawer', cardId: card, investigatorId: investigator };
}

/**
 * The players move the location `location` to the free cell `at` of its map (`MoveLocationOnMap`),
 * as a card has them move the placement of locations (The Doom of Eztli's act 2).
 */
export function moveLocationOnMap(location: InstanceId, at: GridCell): MoveLocationOnMap {
  return { type: 'MoveLocationOnMap', locationId: location, at };
}

/**
 * The players lay empty space, a facedown player card, in cell `at` of map `map`
 * (`PlaceEmptySpace`), as Before the Black Throne's setup and cards place it.
 */
export function placeEmptySpace(map: MapId, at: GridCell): PlaceEmptySpace {
  return { type: 'PlaceEmptySpace', mapId: map, at };
}

/** The players take the empty space in cell `at` of map `map` back into its owner's deck (`RemoveEmptySpace`). */
export function removeEmptySpace(map: MapId, at: GridCell): RemoveEmptySpace {
  return { type: 'RemoveEmptySpace', mapId: map, at };
}

/**
 * The players put the location `location` into play in front of `investigator` on the map `map`
 * (`PutLocationIntoPlay` with `inFrontOf`), as The Witching Hour's cards have an investigator put
 * a Woods into play in front of them; the map draws it in that investigator's lane.
 */
export function placeLocationInFrontOf(
  location: InstanceId,
  map: MapId,
  investigator: InvestigatorId,
): PutLocationIntoPlay {
  return { type: 'PutLocationIntoPlay', locationId: location, mapId: map, inFrontOf: investigator };
}

/** The game picks one of `among` at random with its seeded RNG (`PickAtRandom`). */
export function pickAtRandom(among: RandomPickSet): PickAtRandom {
  return { type: 'PickAtRandom', among };
}

/**
 * The players placing (`delta` above 0) or removing barriers between two connected locations by
 * hand (`ChangeBarriers`), as a card that places or removes them would, written
 * `changeBarriersBetween(station, bookshop, -1)`.
 */
export function changeBarriersBetween(a: InstanceId, b: InstanceId, delta: number): ChangeBarriers {
  return { type: 'ChangeBarriers', between: [a, b], delta };
}

/**
 * The players setting a location's flood level by hand (`ChangeFloodLevel`), as a card that
 * floods it would, written `setFloodLevel(harbour, 'full')`.
 */
export function setFloodLevel(location: InstanceId, level: FloodLevel): ChangeFloodLevel {
  return { type: 'ChangeFloodLevel', locationId: location, change: level };
}
