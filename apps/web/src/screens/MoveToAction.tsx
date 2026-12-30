import { pursuitAreaOf } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import type { BoardView, CardName, InstanceId } from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { usePlay } from './PlayContext';
import { SplitAction, type ActionWay } from './SplitAction';
import { useTableProfile } from '../catalog/table_profile';
import {
  cardDestinations,
  destinationEffects,
  splitByProfile,
  type CardDestination,
  type MovedCard,
} from './cardDestinations';

/**
 * The Move to… pill of a card's Adjust group (MH.2): one split pill whose tap discards the card,
 * the usual move, and whose menu lists every place it can go (`cardDestinations`), each a card
 * effect the players carry out (`useMoveTo`). One pill for
 * every card instead of a button per move keeps the group short and the same on every card.
 * `onDone` runs as a place is picked, for a view that closes then. `onAttach` takes Attach to a
 * location instead of the map pick, for an encounter pile that hands the card on (`onPutIntoPlay`).
 * Nothing is picked while a step is queued (`usePlay().busy`). Beneath and next to the act or
 * agenda wait behind the menu's More places line unless the scenario's cards use them
 * (`splitByProfile`, MF.22b).
 */
export function MoveToAction({
  board,
  card,
  onDone,
  onAttach,
}: {
  board: BoardView;
  card: MovedCard & { name: CardName };
  onDone?: (() => void) | undefined;
  onAttach?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const { busy } = usePlay();
  const nameOf = useDestinationName(board, card);
  const moveTo = useMoveTo(card);
  const { moves } = useTableProfile();
  const { listed, more } = splitByProfile(cardDestinations(board, card), moves);
  const discards = listed[0]?.to === 'discard';
  const wayTo = (destination: CardDestination): ActionWay => ({
    key: JSON.stringify(destination),
    name: nameOf(destination),
    onPick: () => {
      onDone?.();
      if (destination.to === 'location' && onAttach) onAttach();
      else moveTo(destination);
    },
  });
  const ways = listed.map(wayTo);
  const [first, ...rest] = ways;
  return (
    <SplitAction
      icon={discards ? 'discard' : 'move'}
      caption={t(discards ? 'moveTo.discardCaption' : 'moveTo.caption')}
      waysName={t('moveTo.ways', { card: card.name })}
      {...(discards && first ? { primary: first } : {})}
      ways={discards ? rest : ways}
      more={{ name: t('moveTo.more'), ways: more.map(wayTo) }}
      disabled={busy}
    />
  );
}

/**
 * What putting `card` at a destination does: the card effects that put it there
 * (`destinationEffects`, performed, one undo group), or, for Attach to a location, the `attach`
 * map pick, which the play screen turns into `MoveCard` to the location the players tap.
 */
export function useMoveTo(card: {
  id: InstanceId;
  name: CardName;
}): (destination: CardDestination) => void {
  const { actions, pickOnMap } = usePlay();
  return (destination) => {
    if (destination.to === 'location') pickOnMap({ kind: 'attach', card });
    else void actions.perform(...destinationEffects(card.id, destination));
  };
}

/**
 * The name of each place `card` can go, as the Move to… menu and the encounter piles list them
 * ("Into the victory display", "Into Roland Banks's threat area").
 */
export function useDestinationName(
  board: BoardView,
  card: MovedCard & { name: CardName },
): (destination: CardDestination) => string {
  const { t } = useTranslation();
  return (destination: CardDestination): string => {
    switch (destination.to) {
      case 'discard':
        return t('moveTo.discard', { card: card.name });
      case 'encounterDeck':
        return t(`moveTo.deck.${destination.end}`);
      case 'scenarioDeck':
        return t(`moveTo.scenarioDeck.${destination.end}`, {
          deck: t(`scenarioDecks.${destination.deck}`),
        });
      case 'secondDeck':
        return t(`moveTo.scenarioDeck.${destination.end}`, {
          deck: t(`encounterDecks.${destination.deck}.deck`),
        });
      case 'pursuit':
        return t(`moveTo.${pursuitAreaOf(board.encounter)}`);
      case 'setAside':
      case 'outOfGame':
      case 'victoryDisplay':
        return t(`moveTo.${destination.to}`);
      case 'beneath':
        return t(`moveTo.beneath.${destination.host}`);
      case 'nextToDeck':
        return t(`moveTo.nextToDeck.${destination.deck}`);
      case 'threatArea':
      case 'playArea':
        return t(`moveTo.${destination.to}`, {
          name: board.investigator(destination.investigator).name,
        });
      case 'location':
        return t('moveTo.location');
      case 'playerDeck':
        return t('moveTo.playerDeck', {
          name: card.owner === undefined ? '' : board.investigator(card.owner).name,
        });
      default:
        return assertNever(destination);
    }
  };
}
