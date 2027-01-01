import { pursuitAreaOf } from '@arkham/engine';
import { Fragment, useCallback, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  encounterDeck,
  encounterDiscard,
  explorationDeck,
  namedEncounterDeck,
  namedEncounterDiscard,
  scenarioDeck,
  type BoardView,
  type CardActionView,
  type CardType,
  type EncounterCardView,
  type EncounterDeckName,
  type InstanceId,
  type InvestigatorId,
  type ScenarioDeck,
  type Zone,
  drawPickedCard,
  drawTopCard,
  explore,
  move,
  moveToPlace,
  shuffleEncounterDeck,
  shuffleEncounterDiscard,
  shuffleScenarioDeck,
} from '@arkham/engine';
import type { TFunction } from 'i18next';
import { matchingFirst, takeWhile } from '@arkham/util';
import { useCardPicture } from '../catalog/cardImages';
import { CardDialog } from '../screens/CardDialog';
import { CardStrip } from '../screens/CardStrip';
import { PileCardActions, type RandomPick } from './PileCardActions';
import { ActionButton, ActionGroup, cardActionCaption } from '../screens/ActionRow';
import { SplitAction } from '../screens/SplitAction';
import { usePlay } from '../screens/PlayContext';
import { useRandomPick } from '../screens/useRandomPick';
import { CardZoom } from '../screens/CardZoom';
import { ViewTabs } from '../screens/ViewTabs';
import { Token } from '../screens/Token';
import { EncounterBack } from './EncounterBack';
import { DeckSearchFilters } from './DeckSearchFilters';
import { deckSearchMatches, isAsking, type DeckQuery } from './deck_search';
import { useTableProfile } from '../catalog/table_profile';
import { useDeckLook } from './DeckLooks';
import { cardsLookedAt, lookAt } from './looked_at';
import type { PlayerEffect } from '../state/gameActions';

/**
 * The Explore actions of `deck` that the cards in play offer `investigator` in their turn (the
 * agenda's "[action]: Explore.", a location's own, `OfferedCardAction.explores`), each a button
 * that costs the action it is; none for anyone else, who explores only by a card effect.
 */
function exploreActionsOf(
  board: BoardView,
  investigator: InvestigatorId,
  deck: ScenarioDeck,
): readonly CardActionView[] {
  if (investigator !== board.turn) return [];
  return board.cardActions(investigator).filter((offered) => offered.explores === deck);
}

/**
 * Where the encounter dialog opens (`EncounterDialog.start`): on the encounter deck, on one of its
 * piles, on a deck of the scenario's own (`ScenarioDeckView`), which plays like the encounter
 * deck, or on the scenario's second encounter deck or its discard pile
 * (`EncounterPilesView.secondDeck`), which play like the standard ones.
 */
export type EncounterPile =
  | 'deck'
  | HeaderPileKind
  | { scenarioDeck: ScenarioDeck }
  | { secondDeck: EncounterDeckName }
  | { secondDiscard: EncounterDeckName };

/** The piles the header fans beside its cards (`HeaderPile`), each opening the dialog on itself. */
export type HeaderPileKind =
  | 'discard'
  | 'setAside'
  | 'victoryDisplay'
  | 'beneathAct'
  | 'nextToAct'
  | 'nextToAgenda'
  | 'pursuit';

/**
 * The deck or pile tapped in the header (`start`) in full, a wide page of the card shell without a
 * card (`CardDialog`), since the cards are its content; on a phone held upright the page is a
 * sheet. A deck (`openDeck`) opens its tabbed page (`DeckDialog`), a pile its row of cards
 * (`PileDialog`). The encounter discard pile and the second encounter deck's discard pile open
 * their deck's page on its Discard pile tab, since that pile belongs to the deck.
 */
export function EncounterDialog({
  board,
  start,
  onPutIntoPlay,
  onClose,
}: {
  board: BoardView;
  start: EncounterPile;
  onPutIntoPlay: (card: EncounterCardView) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const deck = openDeck(board, start, t);
  if (deck)
    return (
      <DeckDialog
        board={board}
        deck={deck}
        start={
          start === 'discard' || (typeof start === 'object' && 'secondDiscard' in start)
            ? 'discard'
            : 'draw'
        }
        onPutIntoPlay={onPutIntoPlay}
        onClose={onClose}
      />
    );
  if (typeof start !== 'string' || start === 'deck' || start === 'discard') return null;
  return <PileDialog board={board} pile={start} onPutIntoPlay={onPutIntoPlay} onClose={onClose} />;
}

/** The deck page's tabs (`DeckDialog`), in this order; a deck without a discard pile has no third. */
const DECK_TABS = ['draw', 'search', 'discard'] as const;
type DeckTab = (typeof DECK_TABS)[number];

/** The active investigators, the one whose turn it is first: who a pile's Draw offers. */
function drawersOf(board: BoardView): BoardView['investigators'] {
  return matchingFirst(
    board.investigators.filter((investigator) => investigator.status === 'active'),
    (investigator) => investigator.id === board.turn,
  );
}

/**
 * A deck's page (MF.21a): its name as the title, and three tabs like the chaos bag's (`ViewTabs`),
 * so drawing, searching and the discard pile are one place instead of three dialogs.
 * - Draw shows how many cards are left with a "Draw for …" button per active investigator (the
 *   one whose turn it is first), as player cards and effects make an investigator draw outside
 *   the mythos phase. On the exploration deck it is "Explore for …": for the investigator whose
 *   turn it is, the Explore action each card in play offers them (`exploreActionsOf`), counted off
 *   like any action and marked with the action arrow like an action row's button (`data-cost`),
 *   and beside it "Explore by a card effect for …"; anyone else, or the turn investigator where no
 *   card offers one, explores as a card effect makes them, which costs no action. Both are off
 *   for an investigator at a location where a card forbids exploring (`LocationView.forbidden`,
 *   Overgrowth). A draw closes
 *   the dialog, so the card resolves in front of the players (its decisions in the decision
 *   dialog); nothing is drawn while a step is queued (`usePlay().busy`) or when deck and discard
 *   pile are both empty. Then Shuffle the deck, and for a deck with a discard pile, shuffle that
 *   pile into it (`ShuffleEncounterDiscard`), for card effects the engine leaves to the players.
 * - Search finds the deck's cards the players ask for (`SearchTab`, MF.21d), laid out like a
 *   pile's (MH.7c), each with a Draw for each
 *   investigator (a performed `DrawCard` with that `pick`) besides its actions, and a Shuffle pill
 *   that ends the search on the Draw tab. Every other way out of the search (another tab, a draw,
 *   a Spawn or Put into play, closing the dialog) shuffles the deck too, since a searched deck is
 *   shuffled when the search ends (RR "Search"); a move to a pile keeps the search open.
 * - Discard pile, for a deck that has one, shows the pile's cards with the same draws, for "search
 *   the encounter deck and discard pile for …", and Into deck, which shuffles the whole pile into
 *   the deck and goes back to the Draw tab, as the pile is empty then.
 */
function DeckDialog({
  board,
  deck,
  start,
  onPutIntoPlay,
  onClose,
}: {
  board: BoardView;
  deck: OpenDeck;
  start: DeckTab;
  onPutIntoPlay: (card: EncounterCardView) => void;
  onClose: () => void;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [tab, setTab] = useState<DeckTab>(start);
  const drawers = drawersOf(board);
  const searching = tab === 'search';
  const shuffleIfSearched = (): PlayerEffect[] =>
    searching && deck.cards.length > 0 ? [deck.shuffle] : [];
  // Only a search ends in a shuffle; any other tab change or close queues no step.
  const endSearch = () => {
    const shuffle = shuffleIfSearched();
    if (shuffle.length > 0) void actions.perform(...shuffle);
  };
  const choose = (next: DeckTab) => {
    if (next !== 'search') endSearch();
    setTab(next);
  };
  const close = () => {
    onClose();
    endSearch();
  };
  const views = deck.discard ? DECK_TABS : DECK_TABS.filter((each) => each !== 'discard');
  const labels: Record<DeckTab, string> = {
    draw: t('encounter.tab.draw'),
    search: t('encounter.tab.search', { count: deck.cards.length }),
    discard: t('encounter.tab.discard', { count: deck.discard?.cards.length ?? 0 }),
  };
  /**
   * The chosen card's actions (`PileCardActions`) with a Draw for each active investigator from
   * `drawFrom`. A draw, Spawn or Put into play from the searched deck ends the search, so it
   * shuffles the deck first; the card is named by id, so the shuffle doesn't change which.
   */
  const moves = (
    card: EncounterCardView,
    random: RandomPick | undefined,
    drawFrom: Zone,
    children: ReactNode,
    cardActions?: ReactNode,
  ) => (
    <PileCardActions
      board={board}
      card={card}
      draw={{
        drawers,
        onDraw: (investigatorId) => {
          onClose();
          void actions.perform(
            ...shuffleIfSearched(),
            drawPickedCard(investigatorId, card.id, drawFrom),
          );
        },
      }}
      onPickAtRandom={random}
      onPutIntoPlay={(picked) => {
        onClose();
        endSearch();
        onPutIntoPlay(picked);
      }}
      cardActions={cardActions}
    >
      {children}
    </PileCardActions>
  );
  const { discard } = deck;
  return (
    <CardDialog name="encounter" title={deck.title} onCancel={close} onClose={close}>
      <ViewTabs
        label={t('encounter.views')}
        views={views}
        labels={labels}
        view={tab}
        onChoose={choose}
      >
        {tab === 'draw' && (
          <DrawTab
            board={board}
            deck={deck}
            drawers={drawers}
            onClose={onClose}
            moves={(card, children, cardActions) =>
              moves(card, undefined, deck.zone, children, cardActions)
            }
          />
        )}
        {tab === 'search' && (
          <SearchTab
            board={board}
            deck={deck}
            moves={(card, random, drawFrom) =>
              moves(
                card,
                random,
                drawFrom,
                <ActionGroup title={t('encounter.actions.search')}>
                  <ActionButton
                    icon="shuffle"
                    caption={t('encounter.actions.shuffle')}
                    name={t('encounter.shuffleDeck')}
                    disabled={busy}
                    onClick={() => choose('draw')}
                  />
                </ActionGroup>,
              )
            }
          />
        )}
        {tab === 'discard' && discard && (
          <PileStrip
            key="discard"
            board={board}
            title={discard.title}
            cards={discard.cards}
            moves={(card, random) =>
              moves(
                card,
                random,
                discard.zone,
                <ActionGroup title={t('encounter.actions.pile')}>
                  <ActionButton
                    icon="shuffle"
                    caption={t('encounter.actions.shuffle')}
                    name={discard.shuffleInName}
                    disabled={busy}
                    onClick={() => {
                      setTab('draw');
                      void actions.perform(discard.shuffleIn);
                    }}
                  />
                </ActionGroup>,
              )
            }
          />
        )}
      </ViewTabs>
    </CardDialog>
  );
}

/**
 * The deck page's Draw tab (`DeckDialog`, MF.21b): the deck as a face-down pile at the end of a
 * row, for "look at the top N cards". A tap on the pile turns over its next card, left of it, so
 * the cards looked at lie top card first; they stay in the deck and are only looked at. The cards
 * looked at are the ones still on top in a row (`takeWhile`), so one the players discard, draw
 * or put at the bottom leaves the row. Choosing one shows its actions (`moves`: a Draw for each
 * investigator, Spawn, Move, and Left and Right) in a group titled with its name, then a Looked at
 * group for all of them: On top ends the look and leaves them where they are, Shuffle shuffles
 * them back in with the deck. Leaving the tab or closing the dialog leaves them on top in their
 * order too, as nothing moved them, and the look outlives the dialog (`useDeckLook`, MF.21e): the
 * header shows the top card face up, and the tab opens on the same cards turned over. Until a card is turned over, the tab
 * shows the deck's own buttons (`DeckButtons`). The exploration deck has no pile to turn over,
 * since its cards are only ever explored.
 */
function DrawTab({
  board,
  deck,
  drawers,
  onClose,
  moves,
}: {
  board: BoardView;
  deck: OpenDeck;
  drawers: BoardView['investigators'];
  onClose: () => void;
  moves: (card: EncounterCardView, children: ReactNode, cardActions?: ReactNode) => ReactNode;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [look, setLook] = useDeckLook(deck.zone);
  const deckIds = deck.cards.map((card) => card.id);
  const lookedAt = cardsLookedAt(look, deckIds);
  const setLookedAt = (ids: readonly InstanceId[]) => setLook(lookAt(ids, deckIds));
  // On a phone the row shows two cards; scrolled to its end, the card just turned over and the
  // pile stay in sight for the next tap.
  const showPile = useCallback((pile: HTMLLIElement | null) => {
    pile?.scrollIntoView?.({ block: 'nearest', inline: 'end' });
  }, []);
  const buttons = <DeckButtons board={board} deck={deck} drawers={drawers} onClose={onClose} />;
  if (deck.explores) return buttons;
  const turned = takeWhile(deck.cards, (card) => lookedAt.includes(card.id));
  const next = deck.cards[turned.length];
  const left = deck.cards.length - turned.length;
  const discardZone = deck.discard?.zone;
  const pile = (
    <li data-part="pile" ref={showPile}>
      <button
        type="button"
        data-card="encounter"
        aria-label={t('encounter.turnOver', { count: left })}
        disabled={next === undefined}
        onClick={() => next && setLookedAt([...turned.map((card) => card.id), next.id])}
      >
        <EncounterBack deck={deck.name} />
        <Token kind="cards" count={left} label={t('encounter.cardsLeft', { count: left })} />
      </button>
    </li>
  );
  if (turned.length === 0)
    return (
      <>
        <CardStrip
          label={deck.title}
          shown={STRIP_CARDS_SHOWN}
          earlierLabel={t('encounter.earlierCards')}
          laterLabel={t('encounter.laterCards')}
        >
          {pile}
        </CardStrip>
        {buttons}
      </>
    );
  return (
    <PileStrip
      // A new card turned over is the one the players want to see, so the row starts on it.
      key={turned.length}
      board={board}
      title={deck.title}
      cards={turned}
      firstChosen={turned.at(-1)?.id}
      after={pile}
      moves={(card) =>
        moves(
          card,
          <ActionGroup title={t('encounter.actions.lookedAt')}>
            <SplitAction
              icon="turnOver"
              caption={t('encounter.actions.onTop')}
              waysName={t('encounter.lookedAtWays', { count: turned.length })}
              primary={{
                key: 'top',
                name: t('encounter.lookedAtOnTop', { count: turned.length }),
                onPick: () => setLookedAt([]),
              }}
              ways={[
                {
                  key: 'bottom',
                  name: t('encounter.lookedAtToBottom', { count: turned.length }),
                  onPick: () => {
                    setLookedAt([]);
                    // Top card first, so they keep their order at the bottom.
                    void actions.perform(
                      ...turned.map((each) => move(each.id, deck.zone, 'bottom')),
                    );
                  },
                },
                ...(discardZone
                  ? [
                      {
                        key: 'discard',
                        name: t('encounter.lookedAtDiscard', { count: turned.length }),
                        onPick: () => {
                          setLookedAt([]);
                          void actions.perform(
                            ...turned.map((each) => move(each.id, discardZone, 'top')),
                          );
                        },
                      },
                    ]
                  : []),
              ]}
              disabled={busy}
            />
            <ActionButton
              icon="shuffle"
              caption={t('encounter.actions.shuffle')}
              name={t('encounter.shuffleDeck')}
              disabled={busy}
              onClick={() => {
                setLookedAt([]);
                void actions.perform(deck.shuffle);
              }}
            />
          </ActionGroup>,
          turned.length > 1 && <ReorderButtons card={card} turned={turned} zone={deck.zone} />,
        )
      }
    />
  );
}

/**
 * Left and Right for a card looked at (`DrawTab`), for "return them in any order": the row lies
 * top card first, so each moves `card` one place nearer the top or the bottom among the cards
 * looked at, as a performed `MoveCard` to that place in its own deck (`zone`), so one undo takes
 * a move back. The row follows, as it shows the deck's top cards in their order; the first card
 * has no Left and the last no Right. They sit in the chosen card's group, as they move only it.
 */
function ReorderButtons({
  card,
  turned,
  zone,
}: {
  card: EncounterCardView;
  turned: readonly EncounterCardView[];
  zone: Zone;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const at = turned.findIndex((each) => each.id === card.id);
  const moveTo = (index: number) => void actions.perform(moveToPlace(card.id, zone, index));
  return (
    <>
      <ActionButton
        icon="left"
        caption={t('encounter.actions.left')}
        name={t('encounter.moveLeft', { card: card.name })}
        disabled={busy || at <= 0}
        onClick={() => moveTo(at - 1)}
      />
      <ActionButton
        icon="right"
        caption={t('encounter.actions.right')}
        name={t('encounter.moveRight', { card: card.name })}
        disabled={busy || at >= turned.length - 1}
        onClick={() => moveTo(at + 1)}
      />
    </>
  );
}

/**
 * What the button of an Explore action says, among the `offered` ones for the investigator called
 * `name`: whose it is, with the name the action has of its own (`OfferedCardAction.label`), else
 * the card that prints it when several offer one.
 */
function exploreActionName(
  t: TFunction,
  name: string,
  offer: CardActionView,
  offered: number,
): string {
  if (offer.label !== undefined)
    return t('encounter.exploreNamed', { name, action: cardActionCaption(t, offer) });
  return offered === 1
    ? t('encounter.exploreFor', { name })
    : t('encounter.exploreWith', { name, card: offer.card });
}

/**
 * The deck's own buttons on the Draw tab (`DrawTab`) while no card is turned over: the count, a
 * draw (or explore) per active investigator, Shuffle the deck, and for a deck with a discard pile
 * a shuffle of that pile into it.
 */
function DeckButtons({
  board,
  deck,
  drawers,
  onClose,
}: {
  board: BoardView;
  deck: OpenDeck;
  drawers: BoardView['investigators'];
  onClose: () => void;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const { discard } = deck;
  return (
    <>
      <p>{deck.countLabel}</p>
      <footer>
        {drawers.map((investigator) => {
          const offers = deck.explores
            ? exploreActionsOf(board, investigator.id, deck.explores)
            : [];
          const name = investigator.name;
          const at = board.locationOf(investigator.id);
          // The engine offers no Explore action here; "cannot" also forbids the explore a card
          // effect makes, which costs no action and so has no offer to drop.
          const cannotExplore =
            deck.explores !== undefined &&
            at !== undefined &&
            board.location(at).forbidden?.includes('explore') === true;
          const disabled = busy || !deck.drawable || cannotExplore;
          // Beside an Explore action, the explore that costs none is told apart as a card's.
          const exploresByCard = offers.length > 0 ? 'exploreByCardFor' : 'exploreFor';
          const costFreeLabel = `encounter.${deck.explores ? exploresByCard : 'drawFor'}` as const;
          return (
            <Fragment key={investigator.id}>
              {offers.map((offer) => (
                <button
                  key={`${offer.cardId}:${offer.action}`}
                  type="button"
                  data-cost={offer.free ? 'free' : 'action'}
                  data-actions={(offer.actions ?? 1) > 1 ? offer.actions : undefined}
                  disabled={disabled}
                  onClick={() => {
                    onClose();
                    void actions.useCardAction(offer.cardId, offer.action);
                  }}
                >
                  {exploreActionName(t, name, offer, offers.length)}
                </button>
              ))}
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onClose();
                  void actions.perform(
                    deck.explores
                      ? explore(investigator.id, deck.explores)
                      : drawTopCard(investigator.id, deck.zone),
                  );
                }}
              >
                {t(costFreeLabel, { name })}
              </button>
            </Fragment>
          );
        })}
        <button
          type="button"
          disabled={busy || deck.cards.length === 0}
          onClick={() => void actions.perform(deck.shuffle)}
        >
          {t('encounter.shuffleDeck')}
        </button>
        {discard && (
          <button
            type="button"
            disabled={busy || discard.cards.length === 0}
            onClick={() => void actions.perform(discard.shuffleIn)}
          >
            {discard.shuffleInName}
          </button>
        )}
      </footer>
    </>
  );
}

/**
 * A pile's page: its cards in a row (`PileStrip`) with the chosen one's actions
 * (`PileCardActions`), for a revelation the engine left to the players; Spawn or Put into play
 * closes the dialog and hands the card to `onPutIntoPlay`, so the players pick on the map the
 * location where the enemy spawns or the free place where the location goes. The victory display
 * titles itself with the points it is worth, and its vengeance while it has any, and lists the
 * cleared locations that join it.
 */
function PileDialog({
  board,
  pile,
  onPutIntoPlay,
  onClose,
}: {
  board: BoardView;
  pile: Exclude<HeaderPileKind, 'discard'>;
  onPutIntoPlay: (card: EncounterCardView) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const titles: Record<typeof pile, string> = {
    setAside: t('encounter.setAside'),
    victoryDisplay: t('encounter.victoryDisplay'),
    beneathAct: t('encounter.beneathAct'),
    nextToAct: t('encounter.nextToAct'),
    nextToAgenda: t('encounter.nextToAgenda'),
    pursuit: t(`encounter.${pursuitAreaOf(board.encounter)}`),
  };
  const title = titles[pile];
  const cards = board.encounter[pile] ?? [];
  return (
    <CardDialog
      name="encounter"
      kicker={t('header.encounterDeck')}
      title={
        pile === 'victoryDisplay'
          ? victoryTitle(board, title, t)
          : t('encounter.pile', { pile: title, count: cards.length })
      }
      onCancel={onClose}
      onClose={onClose}
    >
      <PileStrip
        board={board}
        title={title}
        cards={cards}
        moves={(card, random) => (
          <PileCardActions
            board={board}
            card={card}
            onPickAtRandom={random}
            onPutIntoPlay={(picked) => {
              onClose();
              onPutIntoPlay(picked);
            }}
          />
        )}
      />
      {pile === 'victoryDisplay' && (
        <ClearedLocations locations={board.encounter.clearedLocations} />
      )}
    </CardDialog>
  );
}

/**
 * The victory display dialog's title: the victory points it is worth (`BoardView.victoryPoints`)
 * and, while it has any, its vengeance points so far (`BoardView.vengeancePoints`).
 */
function victoryTitle(board: BoardView, pile: string, t: TFunction): string {
  const victory = t('encounter.victoryTotal', { pile, count: board.victoryPoints });
  const vengeance = board.vengeancePoints;
  return vengeance > 0 ? t('encounter.vengeanceTotal', { victory, count: vengeance }) : victory;
}

/**
 * The victory display's cleared locations that print victory or vengeance
 * (`EncounterPilesView.clearedLocations`): they stay on the map until the scenario ends and then
 * go to the display, so the victory total in the dialog's title counts them already. Each is named
 * with its points, so the players see where the totals come from. Their vengeance is in the title's
 * total too, but the skull token and Curse of Yig count it only once they are in the display, so a
 * second note says so when one of them prints it; nothing shows while no such location is cleared.
 */
function ClearedLocations({ locations }: { locations: readonly EncounterCardView[] }) {
  const { t } = useTranslation();
  const headingId = useId();
  const scoring = locations.filter(
    (location) => location.victory !== undefined || location.vengeance !== undefined,
  );
  if (scoring.length === 0) return null;
  return (
    <section data-part="cleared" aria-labelledby={headingId}>
      <h3 id={headingId}>{t('encounter.clearedLocations')}</h3>
      <p>{t('encounter.clearedLocationsNote')}</p>
      {scoring.some((location) => location.vengeance !== undefined) && (
        <p>{t('encounter.clearedVengeanceNote')}</p>
      )}
      <ul>
        {scoring.map((location) => (
          <li key={location.id}>
            {location.name}
            {location.victory !== undefined && (
              <data value={location.victory}>
                {t('encounter.victory', { count: location.victory })}
              </data>
            )}
            {location.vengeance !== undefined && (
              <data value={location.vengeance}>
                {t('encounter.vengeance', { count: location.vengeance })}
              </data>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * A deck the dialog opens on: its zone, its name, its cards top first, whether there is a card to
 * draw (the encounter deck also refills from its discard pile), how it is shuffled, and its
 * discard pile if it has one. Undefined for a pile.
 */
interface OpenDeck {
  zone: Zone;
  /** Which deck beside the encounter deck it is, for its card back (`EncounterBack`). */
  name?: ScenarioDeck | EncounterDeckName;
  title: string;
  /** "5 cards left in the Cultist deck". */
  countLabel: string;
  cards: readonly EncounterCardView[];
  drawable: boolean;
  shuffle: PlayerEffect;
  discard?: OpenDiscard;
  /** The exploration deck, which investigators explore (`Explore`) instead of drawing from. */
  explores?: ScenarioDeck;
}

/**
 * A deck's discard pile, its page's third tab: its zone and name, its cards top first, and the
 * shuffle that puts the whole pile back into its deck (`ShuffleEncounterDiscard`) with that
 * action's full name.
 */
interface OpenDiscard {
  zone: Zone;
  title: string;
  cards: readonly EncounterCardView[];
  shuffleIn: PlayerEffect;
  shuffleInName: string;
}

/**
 * The deck `start` names (`OpenDeck`): the encounter deck (also for its discard pile), the second
 * encounter deck (also for its discard pile) or a scenario deck; none for any other pile.
 */
function openDeck(board: BoardView, start: EncounterPile, t: TFunction): OpenDeck | undefined {
  const { deck, discard, scenarioDecks } = board.encounter;
  if (start === 'deck' || start === 'discard')
    return {
      zone: encounterDeck,
      title: t('header.encounterDeck'),
      countLabel: t('header.encounterDeckCount', { count: deck.length }),
      cards: deck,
      drawable: deck.length > 0 || discard.length > 0,
      shuffle: shuffleEncounterDeck(),
      discard: {
        zone: encounterDiscard,
        title: t('encounter.discard'),
        cards: discard,
        shuffleIn: shuffleEncounterDiscard(),
        shuffleInName: t('encounter.shuffleDiscardIntoDeck'),
      },
    };
  if (typeof start === 'string') return undefined;
  if ('secondDeck' in start || 'secondDiscard' in start) {
    const name = 'secondDeck' in start ? start.secondDeck : start.secondDiscard;
    const second = board.encounter.secondDeck;
    const cards = second?.deck ?? [];
    const discarded = second?.discard ?? [];
    const title = t(`encounterDecks.${name}.deck`);
    return {
      zone: namedEncounterDeck(name),
      name,
      title,
      countLabel: t('header.scenarioDeckCount', { count: cards.length, deck: title }),
      cards,
      drawable: cards.length > 0 || discarded.length > 0,
      shuffle: shuffleEncounterDeck(name),
      discard: {
        zone: namedEncounterDiscard(name),
        title: t(`encounterDecks.${name}.discard`),
        cards: discarded,
        shuffleIn: shuffleEncounterDiscard(name),
        shuffleInName: t(`encounterDecks.${name}.shuffleDiscardIn`),
      },
    };
  }
  const name = start.scenarioDeck;
  const cards = scenarioDecks.find((view) => view.deck === name)?.cards ?? [];
  const title = t(`scenarioDecks.${name}`);
  return {
    zone: scenarioDeck(name),
    name,
    title,
    countLabel: t('header.scenarioDeckCount', { count: cards.length, deck: title }),
    cards,
    drawable: cards.length > 0,
    shuffle: shuffleScenarioDeck(name),
    ...(name === explorationDeck && { explores: name }),
  };
}

/**
 * The deck page's Search tab (`DeckDialog`, MF.21d): the search's controls (`DeckSearchFilters`)
 * over the cards found (`deckSearchMatches`). Nothing shows until the players type part of a name
 * or trait or pick a quick filter, and found cards are sorted by name, so a search for one card
 * doesn't give away the deck's order; "Show all cards in deck order" shows them in order, all of
 * them while nothing is asked. With "Also search the discard pile" ticked, the pile's cards join the
 * found ones, marked as such, and a draw takes such a card from the pile (`moves`' `drawFrom`).
 * The quick filters put this scenario's own searches first (`useTableProfile().searches`).
 */
function SearchTab({
  board,
  deck,
  moves,
}: {
  board: BoardView;
  deck: OpenDeck;
  moves: (card: EncounterCardView, random: RandomPick | undefined, drawFrom: Zone) => ReactNode;
}) {
  const { t } = useTranslation();
  const { searches } = useTableProfile();
  const [query, setQuery] = useState<DeckQuery>({ text: '', filter: undefined });
  const [withDiscard, setWithDiscard] = useState(false);
  const [inDeckOrder, setInDeckOrder] = useState(false);
  const { discard } = deck;
  const searchedDiscard = withDiscard && discard ? discard.cards : [];
  const fromDiscard = (card: EncounterCardView) => searchedDiscard.includes(card);
  const found =
    isAsking(query) || inDeckOrder
      ? deckSearchMatches(deck.cards, searchedDiscard, query, inDeckOrder)
      : [];
  return (
    <>
      <DeckSearchFilters
        query={query}
        onQuery={setQuery}
        scenario={searches}
        withDiscard={discard && { checked: withDiscard, onChange: setWithDiscard }}
        inDeckOrder={inDeckOrder}
        onInDeckOrder={setInDeckOrder}
      />
      <PileStrip
        // A new search starts on its first card found, not the card chosen among the last ones.
        key={JSON.stringify([query, withDiscard, inDeckOrder])}
        board={board}
        title={deck.title}
        cards={found}
        emptyNote={
          inDeckOrder
            ? undefined
            : t(isAsking(query) ? 'encounter.search.noMatch' : 'encounter.search.hint')
        }
        noteOf={(card) => (fromDiscard(card) ? t('encounter.search.inDiscard') : undefined)}
        moves={(card, random) =>
          moves(card, random, fromDiscard(card) && discard ? discard.zone : deck.zone)
        }
      />
    </>
  );
}

/**
 * How many cards of a pile the dialog shows side by side; more scroll, a whole card at a time.
 * `--encounter-strip-cards-shown` in tokens.css sizes the row to match.
 */
const STRIP_CARDS_SHOWN = 5;

/**
 * One pile as a row of its cards, top card first, like the threat area's: past
 * `STRIP_CARDS_SHOWN` cards the row scrolls by whole cards, with a swipe or its arrows
 * (`CardStrip`). The card tapped (the top card at first) shows its victory and vengeance points and the
 * actions on it (`moves`, headed by its name) under the row; a card the players tapped opens full screen to read on their next tap on it (`CardZoom`),
 * since the row's cards are too small for their text, above all on a phone. Empty, it says so instead.
 * When the pile holds more than one card of the chosen card's type, `moves` gets a pick of one of
 * those at random ("a set-aside location at random", MH.7b, `useRandomPick`); the row then
 * chooses the picked card and says so, so the players put it where the card says.
 */
function PileStrip({
  board,
  title,
  cards,
  moves,
  firstChosen,
  after,
  emptyNote,
  noteOf,
}: {
  board: BoardView;
  title: string;
  cards: readonly EncounterCardView[];
  moves: (card: EncounterCardView, random: RandomPick | undefined) => ReactNode;
  /** The card chosen at first, the top card when absent. */
  firstChosen?: InstanceId | undefined;
  /** An item after the cards in the row: the Draw tab's face-down pile. */
  after?: ReactNode;
  /** What an empty row says instead of "empty": the deck search's hint before anything is asked. */
  emptyNote?: string;
  /** A note on a chosen card besides its victory points: a found card's "In the discard pile". */
  noteOf?: (card: EncounterCardView) => string | undefined;
}) {
  const { t } = useTranslation();
  const random = useRandomPick(board);
  const [chosenId, setChosenId] = useState(firstChosen ?? cards[0]?.id);
  const [zoomed, setZoomed] = useState(false);
  // Only a card the players tapped opens on the next tap: the top card is chosen without one, and a
  // first tap on it should only choose it, as on any other card.
  const [tappedId, setTappedId] = useState<InstanceId>();
  const picked = random.picked && 'card' in random.picked ? random.picked.card : undefined;
  const chosen =
    cards.find((card) => card.id === picked) ??
    cards.find((card) => card.id === chosenId) ??
    cards[0];
  if (chosen === undefined) return <p>{emptyNote ?? t('encounter.empty')}</p>;
  const note = noteOf?.(chosen);
  const sameType = cards.filter((card) => card.type === chosen.type);
  return (
    <>
      <CardStrip
        label={title}
        shown={STRIP_CARDS_SHOWN}
        earlierLabel={t('encounter.earlierCards')}
        laterLabel={t('encounter.laterCards')}
      >
        {cards.map((card) => (
          <StripCard
            key={card.id}
            card={card}
            chosen={card.id === chosen.id}
            onChoose={() => {
              if (card.id === chosen.id && card.id === tappedId) {
                setZoomed(true);
                return;
              }
              setTappedId(card.id);
              setChosenId(card.id);
              random.reset();
            }}
          />
        ))}
        {after}
      </CardStrip>
      {(chosen.victory !== undefined ||
        chosen.vengeance !== undefined ||
        chosen.id === picked ||
        note !== undefined) && (
        <section>
          {note !== undefined && <p>{note}</p>}
          {chosen.victory !== undefined && (
            <p>
              <data value={chosen.victory}>
                {t('encounter.victory', { count: chosen.victory })}
              </data>
            </p>
          )}
          {chosen.vengeance !== undefined && (
            <p>
              <data value={chosen.vengeance}>
                {t('encounter.vengeance', { count: chosen.vengeance })}
              </data>
            </p>
          )}
          {chosen.id === picked && <p>{t('encounter.pickedAtRandom')}</p>}
        </section>
      )}
      {moves(
        chosen,
        sameType.length > 1
          ? {
              name: t(`encounter.pickAtRandom.${randomPickKind(chosen.type)}`, {
                count: sameType.length,
              }),
              onPick: () => random.pick({ cards: sameType.map((card) => card.id) }),
            }
          : undefined,
      )}
      {zoomed && <CardZoom card={board.cardFace(chosen.id)} onClose={() => setZoomed(false)} />}
    </>
  );
}

/** The words a pile's random pick names its cards by (`encounter.pickAtRandom`). */
function randomPickKind(type: CardType): 'enemy' | 'location' | 'treachery' | 'card' {
  return type === 'enemy' || type === 'location' || type === 'treachery' ? type : 'card';
}

/**
 * One card of the row: its picture (the card art pattern until it loads, or when the card data
 * has none), a button named for the card that chooses it.
 */
function StripCard({
  card,
  chosen,
  onChoose,
}: {
  card: EncounterCardView;
  chosen: boolean;
  onChoose: () => void;
}) {
  const picture = useCardPicture(card.image);
  return (
    <li data-picture={picture?.shown ? 'shown' : undefined}>
      <button type="button" aria-label={card.name} aria-pressed={chosen} onClick={onChoose}>
        {picture && (
          <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
        )}
      </button>
    </li>
  );
}
