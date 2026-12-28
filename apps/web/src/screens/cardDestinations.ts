import {
  beneath,
  encounterDeck,
  encounterDiscard,
  move,
  namedEncounterDeck,
  nextToDeck,
  outOfGame,
  playAreaOf,
  pursuit,
  scenarioDeck,
  setAside,
  shuffleIntoEncounterDeck,
  threatAreaOf,
  victoryDisplay,
  type BoardView,
  type CardPlaceView,
  type CardType,
  type EncounterDeckName,
  type EncounterSetCode,
  type InstanceId,
  type InvestigatorId,
  type ScenarioDeck,
  type StageDeck,
} from '@arkham/engine';
import { assertNever, matchingFirst } from '@arkham/util';
import type { StageMove } from '@arkham/carddata';
import type { PlayerEffect } from '../state/gameActions';

/**
 * A place the players put a card by hand as a card tells them to (MH.2, `cardDestinations`): the
 * encounter discard, the encounter deck or a scenario deck (on top, at the bottom or shuffled in), the
 * second encounter deck (The Wages of Sin's spectral one), set aside, the pursuit area (The Depths
 * of Yoth's, for an enemy), out of
 * the game, the victory display, beneath the current act or agenda, in play next to the act or
 * agenda deck (Tough Crowd), an investigator's threat area
 * or play area, attached to a location the players then tap on the map (MH.3b), or for a player
 * weakness its owner's deck, which the players keep at the table.
 */
export type CardDestination =
  | { to: 'discard' }
  | { to: 'encounterDeck'; end: 'top' | 'bottom' | 'shuffled' }
  | { to: 'scenarioDeck'; deck: ScenarioDeck; end: 'top' | 'bottom' | 'shuffled' }
  | { to: 'secondDeck'; deck: EncounterDeckName; end: 'top' | 'bottom' | 'shuffled' }
  | { to: 'setAside' }
  | { to: 'pursuit' }
  | { to: 'outOfGame' }
  | { to: 'victoryDisplay' }
  | { to: 'beneath'; host: StageDeck; id: InstanceId }
  | { to: 'nextToDeck'; deck: StageDeck }
  | { to: 'threatArea' | 'playArea'; investigator: InvestigatorId }
  | { to: 'location' }
  | { to: 'playerDeck' };

/**
 * A destination the card goes to at once (`destinationEffects`): every one but a location, which
 * the players first tap on the map (`MapPick` `attach`).
 */
export type DirectDestination = Exclude<CardDestination, { to: 'location' }>;

/**
 * The card a destination list is for: its id, its type, the encounter set it belongs to, without
 * which it never goes into the encounter deck, and for a player weakness its owner.
 */
export interface MovedCard {
  id: InstanceId;
  type: CardType;
  encounterSet?: EncounterSetCode | undefined;
  owner?: InvestigatorId | undefined;
}

const ENCOUNTER_DECK_ENDS = ['top', 'bottom', 'shuffled'] as const;
const PLAYER_DECK: CardDestination = { to: 'playerDeck' };
const ONTO_LOCATION: CardDestination = { to: 'location' };

/**
 * Where `card` can go from where it is now on `board`, in the order the menu lists them, the
 * discard first since it is the usual one. A player card goes only to the discard, a weakness
 * also back into its owner's deck or into a threat area, since the app keeps no player deck. An encounter card goes to
 * every pile and display (the discard pile its trait sends it to, with a second encounter deck),
 * the encounter deck, a second
 * encounter deck and each scenario deck only if it belongs to an encounter set, an enemy to the
 * pursuit area where the scenario has one; a treachery also to each active investigator's threat area and
 * onto a location, and an asset to their play area (the turn investigator's first). The place the
 * card already is is left out, except a location: the players may attach it to another one.
 */
export function cardDestinations(board: BoardView, card: MovedCard): CardDestination[] {
  const place = board.placeOf(card.id);
  const active = matchingFirst(
    board.investigators.filter(({ status }) => status === 'active'),
    ({ id }) => id === board.turn,
  );
  const areas = (kind: 'threatArea' | 'playArea'): CardDestination[] =>
    active
      .filter(({ id }) => !(place.kind === kind && place.investigator === id))
      .map(({ id }) => ({ to: kind, investigator: id }));
  const threatAreas = card.type === 'treachery' ? areas('threatArea') : [];
  if (card.owner !== undefined)
    return [{ to: 'discard' }, ...(card.type === 'treachery' ? [PLAYER_DECK] : []), ...threatAreas];
  const unless = (kind: CardPlaceView['kind'], destination: CardDestination): CardDestination[] =>
    place.kind === kind ? [] : [destination];
  const second = board.encounter.secondDeck?.name;
  const beneathOf = (host: StageDeck): CardDestination[] => {
    const deck = board[host];
    const there = place.kind === 'beneath' && place.card === deck?.name;
    return deck && deck.id !== card.id && !there ? [{ to: 'beneath', host, id: deck.id }] : [];
  };
  const nextTo = (deck: StageDeck): CardDestination[] => {
    const there = place.kind === 'nextToDeck' && place.deck === deck;
    return board[deck] && !there ? [{ to: 'nextToDeck', deck }] : [];
  };
  return [
    // A discard lands on the pile of the card's printed trait (`discardPileOf`), so a card in
    // either discard pile already lies where a discard would put it.
    ...unless('encounterDiscard', { to: 'discard' }),
    ...threatAreas,
    ...(card.type === 'treachery' ? [ONTO_LOCATION] : []),
    ...(card.type === 'asset' ? areas('playArea') : []),
    ...(card.encounterSet === undefined
      ? []
      : [
          ...ENCOUNTER_DECK_ENDS.map((end) => ({ to: 'encounterDeck', end }) as const),
          ...(second === undefined
            ? []
            : ENCOUNTER_DECK_ENDS.map((end) => ({ to: 'secondDeck', deck: second, end }) as const)),
          ...board.encounter.scenarioDecks.flatMap(({ deck }) =>
            ENCOUNTER_DECK_ENDS.map((end) => ({ to: 'scenarioDeck', deck, end }) as const),
          ),
        ]),
    ...unless('setAside', { to: 'setAside' }),
    ...(card.type === 'enemy' && board.encounter.pursuit !== undefined
      ? unless('pursuit', { to: 'pursuit' })
      : []),
    ...unless('victoryDisplay', { to: 'victoryDisplay' }),
    // The board reads out of the game as elsewhere, like the act and agenda decks, which
    // a card offered this menu never lies in.
    ...unless('elsewhere', { to: 'outOfGame' }),
    ...beneathOf('act'),
    ...beneathOf('agenda'),
    ...nextTo('act'),
    ...nextTo('agenda'),
  ];
}

/**
 * `destinations` split into the ones the menu lists and the rarer ones it keeps behind its More
 * places line (MF.22b): beneath or next to the act or agenda only where the scenario's cards put a
 * card there (`TableProfile.moves`). Every other place is listed, since any scenario may need it.
 */
export function splitByProfile(
  destinations: readonly CardDestination[],
  moves: ReadonlySet<StageMove>,
): { listed: CardDestination[]; more: CardDestination[] } {
  const rare = (destination: CardDestination) => {
    const move = stageMoveOf(destination);
    return move !== undefined && !moves.has(move);
  };
  return {
    listed: destinations.filter((destination) => !rare(destination)),
    more: destinations.filter(rare),
  };
}

/** The place by the act or agenda that `destination` is, if it is one. */
function stageMoveOf(destination: CardDestination): StageMove | undefined {
  if (destination.to === 'beneath')
    return destination.host === 'act' ? 'beneathAct' : 'beneathAgenda';
  if (destination.to === 'nextToDeck')
    return destination.deck === 'act' ? 'nextToAct' : 'nextToAgenda';
  return undefined;
}

/**
 * The card effects that put `card` at `destination` (`GameActions.perform`, rules fire): a
 * `MoveCard` there, on top of the discard pile or the deck where the destination says so, and a
 * shuffle after a card shuffled into the encounter deck. A weakness put back into its owner's deck
 * leaves the table the way a discarded one does, since a player card sent to the encounter
 * discard goes out of the game (`MoveCard`).
 */
export function destinationEffects(
  card: InstanceId,
  destination: DirectDestination,
): PlayerEffect[] {
  switch (destination.to) {
    case 'discard':
    case 'playerDeck':
      return [move(card, encounterDiscard, 'top')];
    case 'encounterDeck':
      if (destination.end === 'shuffled') return shuffleIntoEncounterDeck(card);
      return [move(card, encounterDeck, destination.end)];
    case 'scenarioDeck':
      return [move(card, scenarioDeck(destination.deck), destination.end)];
    case 'secondDeck':
      return [move(card, namedEncounterDeck(destination.deck), destination.end)];
    case 'setAside':
      return [move(card, setAside)];
    case 'pursuit':
      return [move(card, pursuit)];
    case 'outOfGame':
      return [move(card, outOfGame)];
    case 'victoryDisplay':
      return [move(card, victoryDisplay)];
    case 'beneath':
      return [move(card, beneath(destination.id))];
    case 'nextToDeck':
      return [move(card, nextToDeck(destination.deck))];
    case 'threatArea':
      return [move(card, threatAreaOf(destination.investigator))];
    case 'playArea':
      return [move(card, playAreaOf(destination.investigator))];
    default:
      return assertNever(destination);
  }
}
