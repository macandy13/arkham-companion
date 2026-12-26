import { Fragment, useId, useState, type ReactNode } from 'react';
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
  shuffleEncounterDeck,
  shuffleEncounterDiscard,
  shuffleScenarioDeck,
} from '@arkham/engine';
import type { TFunction } from 'i18next';
import { matchingFirst } from '@arkham/util';
import { useCardPicture } from '../catalog/cardImages';
import { CardDialog } from '../screens/CardDialog';
import { CardStrip } from '../screens/CardStrip';
import { PileCardActions, type RandomPick } from './PileCardActions';
import { ActionButton, ActionGroup } from '../screens/ActionRow';
import { usePlay } from '../screens/PlayContext';
import { useRandomPick } from '../screens/useRandomPick';
import { CardZoom } from '../screens/CardZoom';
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
  'discard' | 'setAside' | 'victoryDisplay' | 'beneathAct' | 'nextToAct' | 'nextToAgenda';

/**
 * The deck or pile tapped in the header (`start`) in full. Opened on a deck (the encounter deck or
 * a scenario deck such as the Cultist deck, `OpenDeck`), it shows how many
 * cards are left with a "Draw for …" button per active investigator (the one whose turn it is
 * first), as player cards and effects make an investigator draw outside the mythos phase. On the
 * exploration deck it is "Explore for …": for the investigator whose turn it is, the Explore
 * action each card in play offers them (`exploreActionsOf`), counted off like any action and
 * marked with the action arrow like an action row's button (`data-cost`), and
 * beside it "Explore by a card effect for …"; anyone else, or the turn investigator where no card
 * offers one, explores as a card effect makes them, which costs no action. A draw
 * closes the dialog, so the card resolves in front of the players (its decisions in the decision
 * dialog); nothing is drawn while a step is queued (`usePlay().busy`) or when deck and discard pile are
 * both empty, and Search the deck (MH.7c) lays its cards out like a pile's, top first, each with a
 * Draw for each investigator (a performed `DrawCard` with that `pick`) besides its actions, and
 * a Shuffle pill ("Shuffle the deck") that ends the search without a draw. Every other way out of the
 * search (a draw, a Spawn or Put into play, closing the dialog) shuffles the deck too, since a
 * searched deck is shuffled when the search ends (RR "Search"). The discard pile
 * offers the same draws, for "search the encounter deck and discard pile for …", and a Shuffle
 * that puts the whole pile back into its deck (`shuffleIntoDeck`).
 * Opened on a pile, it shows the pile's cards in a row (`PileStrip`) with the chosen one's
 * actions (`PileCardActions`), for a revelation the engine left to them; its
 * Spawn or Put into play closes the dialog and hands the card to `onPutIntoPlay`, so the players
 * pick on the map the location where the enemy spawns or the free place where the location goes. It is a wide page of the card shell without a card (`CardDialog`), since the piles'
 * cards are its content; on a phone held upright the page is a sheet.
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
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const { discard, setAside, victoryDisplay, beneathAct, nextToAct, nextToAgenda } =
    board.encounter;
  const drawers = matchingFirst(
    board.investigators.filter((investigator) => investigator.status === 'active'),
    (investigator) => investigator.id === board.turn,
  );
  const [searching, setSearching] = useState(false);
  const deck = openDeck(board, start, t);
  const deckCount = deck?.cards.length ?? 0;
  const shuffle = deck?.shuffle ?? shuffleEncounterDeck();
  /**
   * Leaves Search the deck: a searched deck is shuffled when the search ends (RR "Search"), however
   * the players end it, so closing the dialog shuffles too.
   */
  const endSearch = () => {
    onClose();
    if (deckCount > 0) void actions.perform(shuffle);
  };
  /**
   * The chosen card's actions (`PileCardActions`), and with `drawFrom` a Draw for each active
   * investigator. A draw, Spawn or Put into play from the searched deck ends the search, so it
   * shuffles the deck first; the card is named by id, so the shuffle doesn't change which. A move
   * to a pile keeps the search open, as the players may look on.
   */
  const moves = (
    card: EncounterCardView,
    random: RandomPick | undefined,
    { drawFrom, children }: { drawFrom?: Zone; children?: ReactNode } = {},
  ) => {
    const searched = searching && drawFrom === deck?.zone;
    return (
      <PileCardActions
        board={board}
        card={card}
        draw={
          drawFrom && {
            drawers,
            onDraw: (investigatorId) => {
              onClose();
              void actions.perform(
                ...(searched ? [shuffle] : []),
                drawPickedCard(investigatorId, card.id, drawFrom),
              );
            },
          }
        }
        onPickAtRandom={random}
        onPutIntoPlay={(picked) => {
          onClose();
          if (searched) void actions.perform(shuffle);
          onPutIntoPlay(picked);
        }}
      >
        {children}
      </PileCardActions>
    );
  };

  /**
   * The discard pile's own group: Shuffle puts the whole pile back into its encounter deck and
   * shuffles that ("Shuffle the encounter discard pile into the encounter deck", a performed
   * `ShuffleEncounterDiscard`), for a card effect the engine leaves to the players. It closes the
   * dialog, as the pile is empty then.
   */
  const shuffleIntoDeck = (deckName?: EncounterDeckName) => (
    <ActionGroup title={t('encounter.actions.pile')}>
      <ActionButton
        icon="shuffle"
        caption={t('encounter.actions.shuffle')}
        name={
          deckName === undefined
            ? t('encounter.shuffleDiscardIntoDeck')
            : t(`encounterDecks.${deckName}.shuffleDiscardIn`)
        }
        disabled={busy}
        onClick={() => {
          onClose();
          void actions.perform(shuffleEncounterDiscard(deckName));
        }}
      />
    </ActionGroup>
  );

  const piles = {
    discard: { title: t('encounter.discard'), cards: discard },
    setAside: { title: t('encounter.setAside'), cards: setAside },
    victoryDisplay: { title: t('encounter.victoryDisplay'), cards: victoryDisplay },
    beneathAct: { title: t('encounter.beneathAct'), cards: beneathAct },
    nextToAct: { title: t('encounter.nextToAct'), cards: nextToAct },
    nextToAgenda: { title: t('encounter.nextToAgenda'), cards: nextToAgenda },
  };

  if (deck && searching)
    return (
      <CardDialog
        name="encounter"
        kicker={deck.title}
        title={deck.searchingLabel}
        onCancel={endSearch}
        onClose={endSearch}
      >
        <PileStrip
          board={board}
          title={deck.title}
          cards={deck.cards}
          moves={(card, random) =>
            moves(card, random, {
              drawFrom: deck.zone,
              children: (
                <ActionGroup title={t('encounter.actions.search')}>
                  <ActionButton
                    icon="shuffle"
                    caption={t('encounter.actions.shuffle')}
                    name={t('encounter.shuffleAfterSearch')}
                    disabled={busy}
                    onClick={() => {
                      setSearching(false);
                      void actions.perform(shuffle);
                    }}
                  />
                </ActionGroup>
              ),
            })
          }
        />
      </CardDialog>
    );
  if (deck)
    return (
      <CardDialog name="encounter" title={deck.title} onCancel={onClose} onClose={onClose}>
        <p>{deck.countLabel}</p>
        <footer>
          {drawers.map((investigator) => {
            const offers = deck.explores
              ? exploreActionsOf(board, investigator.id, deck.explores)
              : [];
            const name = investigator.name;
            const disabled = busy || !deck.drawable;
            // Beside an Explore action, the explore that costs none is told apart as a card's.
            const exploresByCard = offers.length > 0 ? 'exploreByCardFor' : 'exploreFor';
            const costFreeLabel =
              `encounter.${deck.explores ? exploresByCard : 'drawFor'}` as const;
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
                    {offers.length === 1
                      ? t('encounter.exploreFor', { name })
                      : t('encounter.exploreWith', { name, card: offer.card })}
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
          <button type="button" disabled={deckCount === 0} onClick={() => setSearching(true)}>
            {t('encounter.search')}
          </button>
        </footer>
      </CardDialog>
    );
  if (typeof start === 'object' && 'secondDiscard' in start) {
    const title = t(`encounterDecks.${start.secondDiscard}.discard`);
    const cards = board.encounter.secondDeck?.discard ?? [];
    return (
      <CardDialog
        name="encounter"
        kicker={t(`encounterDecks.${start.secondDiscard}.deck`)}
        title={t('encounter.pile', { pile: title, count: cards.length })}
        onCancel={onClose}
        onClose={onClose}
      >
        <PileStrip
          board={board}
          title={title}
          cards={cards}
          moves={(card, random) =>
            moves(card, random, {
              drawFrom: namedEncounterDiscard(start.secondDiscard),
              children: shuffleIntoDeck(start.secondDiscard),
            })
          }
        />
      </CardDialog>
    );
  }
  if (typeof start !== 'string' || start === 'deck') return null;
  const pile = piles[start];
  return (
    <CardDialog
      name="encounter"
      kicker={t('header.encounterDeck')}
      title={
        start === 'victoryDisplay'
          ? t('encounter.victoryTotal', { pile: pile.title, count: board.victoryPoints })
          : t('encounter.pile', { pile: pile.title, count: pile.cards.length })
      }
      onCancel={onClose}
      onClose={onClose}
    >
      <PileStrip
        board={board}
        title={pile.title}
        cards={pile.cards}
        moves={(card, random) =>
          moves(
            card,
            random,
            start === 'discard'
              ? {
                  drawFrom: encounterDiscard,
                  children: shuffleIntoDeck(),
                }
              : {},
          )
        }
      />
      {start === 'victoryDisplay' && (
        <ClearedLocations locations={board.encounter.clearedLocations} />
      )}
    </CardDialog>
  );
}

/**
 * The victory display's cleared locations that print victory (`EncounterPilesView.clearedLocations`):
 * they stay on the map until the scenario ends and then go to the display, so the total in the
 * dialog's title counts them already. Each is named with its victory points, so the players see
 * where the total comes from. A location with only vengeance adds nothing to the total, so it is
 * left out; nothing shows while no location with victory is cleared.
 */
function ClearedLocations({ locations }: { locations: readonly EncounterCardView[] }) {
  const { t } = useTranslation();
  const headingId = useId();
  const scoring = locations.filter((location) => location.victory !== undefined);
  if (scoring.length === 0) return null;
  return (
    <section data-part="cleared" aria-labelledby={headingId}>
      <h3 id={headingId}>{t('encounter.clearedLocations')}</h3>
      <p>{t('encounter.clearedLocationsNote')}</p>
      <ul>
        {scoring.map((location) => (
          <li key={location.id}>
            {location.name}
            <data value={location.victory}>
              {t('encounter.victory', { count: location.victory })}
            </data>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * A deck the dialog opens on: its zone, its name, its cards top first, whether there is a card to
 * draw (the encounter deck also refills from its discard pile) and how it is shuffled. Undefined
 * for a pile.
 */
interface OpenDeck {
  zone: Zone;
  title: string;
  /** "5 cards left in the Cultist deck". */
  countLabel: string;
  /** "Searching the Cultist deck (5)". */
  searchingLabel: string;
  cards: readonly EncounterCardView[];
  drawable: boolean;
  shuffle: PlayerEffect;
  /** The exploration deck, which investigators explore (`Explore`) instead of drawing from. */
  explores?: ScenarioDeck;
}

/** The deck `start` names (`OpenDeck`): the encounter deck or a scenario deck; none for a pile. */
function openDeck(board: BoardView, start: EncounterPile, t: TFunction): OpenDeck | undefined {
  const { deck, discard, scenarioDecks } = board.encounter;
  if (start === 'deck')
    return {
      zone: encounterDeck,
      title: t('header.encounterDeck'),
      countLabel: t('header.encounterDeckCount', { count: deck.length }),
      searchingLabel: t('encounter.searching', { count: deck.length }),
      cards: deck,
      drawable: deck.length > 0 || discard.length > 0,
      shuffle: shuffleEncounterDeck(),
    };
  if (typeof start === 'string') return undefined;
  if ('secondDeck' in start) {
    const second = board.encounter.secondDeck;
    const cards = second?.deck ?? [];
    const title = t(`encounterDecks.${start.secondDeck}.deck`);
    return {
      zone: namedEncounterDeck(start.secondDeck),
      title,
      countLabel: t('header.scenarioDeckCount', { count: cards.length, deck: title }),
      searchingLabel: t('encounter.searchingScenarioDeck', { count: cards.length, deck: title }),
      cards,
      drawable: cards.length > 0 || (second?.discard.length ?? 0) > 0,
      shuffle: shuffleEncounterDeck(start.secondDeck),
    };
  }
  if ('secondDiscard' in start) return undefined;
  const name = start.scenarioDeck;
  const cards = scenarioDecks.find((view) => view.deck === name)?.cards ?? [];
  const title = t(`scenarioDecks.${name}`);
  return {
    zone: scenarioDeck(name),
    title,
    countLabel: t('header.scenarioDeckCount', { count: cards.length, deck: title }),
    searchingLabel: t('encounter.searchingScenarioDeck', { count: cards.length, deck: title }),
    cards,
    drawable: cards.length > 0,
    shuffle: shuffleScenarioDeck(name),
    ...(name === explorationDeck && { explores: name }),
  };
}

/**
 * How many cards of a pile the dialog shows side by side; more scroll, a whole card at a time.
 * `--encounter-strip-cards-shown` in tokens.css sizes the row to match.
 */
const STRIP_CARDS_SHOWN = 5;

/**
 * One pile as a row of its cards, top card first, like the threat area's: past
 * `STRIP_CARDS_SHOWN` cards the row scrolls by whole cards, with a swipe or its arrows
 * (`CardStrip`). The card tapped (the top card at first) shows its name, victory points and the
 * actions on it (`moves`) under the row; a card the players tapped opens full screen to read on their next tap on it (`CardZoom`),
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
}: {
  board: BoardView;
  title: string;
  cards: readonly EncounterCardView[];
  moves: (card: EncounterCardView, random: RandomPick | undefined) => ReactNode;
}) {
  const { t } = useTranslation();
  const random = useRandomPick(board);
  const [chosenId, setChosenId] = useState(cards[0]?.id);
  const [zoomed, setZoomed] = useState(false);
  // Only a card the players tapped opens on the next tap: the top card is chosen without one, and a
  // first tap on it should only choose it, as on any other card.
  const [tappedId, setTappedId] = useState<InstanceId>();
  const picked = random.picked && 'card' in random.picked ? random.picked.card : undefined;
  const chosen =
    cards.find((card) => card.id === picked) ??
    cards.find((card) => card.id === chosenId) ??
    cards[0];
  if (chosen === undefined) return <p>{t('encounter.empty')}</p>;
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
      </CardStrip>
      <section aria-label={chosen.name}>
        <h3>
          {chosen.name}
          {chosen.victory !== undefined && (
            <data value={chosen.victory}>{t('encounter.victory', { count: chosen.victory })}</data>
          )}
        </h3>
        {chosen.id === picked && <p>{t('encounter.pickedAtRandom')}</p>}
      </section>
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
