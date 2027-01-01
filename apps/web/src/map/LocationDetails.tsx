import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { assertNever, matchingFirst, nonEmptySubsets } from '@arkham/util';
import {
  type BoardView,
  type CardFaceView,
  type InvestigatorId,
  type Key,
  connectLocations,
  disconnectLocations,
  setFloodLevel,
  changeBarriersBetween,
  FLOOD_LEVELS,
  type LocationView,
  removeLocation,
  revealLocation,
  giveKeys,
  takeKeys,
  takeOneClue,
} from '@arkham/engine';
import { DetailsDialog, useDecisionHost } from '../screens/DetailsDialog';
import { AttachedCards, AttachedCardZoom, useAttachCard } from '../screens/AttachedCards';
import { CardZoom } from '../screens/CardZoom';
import {
  ActionButton,
  ActionGroup,
  CardActions,
  cardActionsOn,
  type ActionIcon,
} from '../screens/ActionRow';
import { useCluePayment } from '../screens/CluePaymentDialog';
import { isWayBarred } from './moveByCard';
import { MoveAnywayDialog, moveAnywayReason, type MoveAnywayReason } from './MoveAnywayDialog';
import { SplitAction, type ActionWay } from '../screens/SplitAction';
import { keyName } from '../tokens/keyName';
import { CardAdjustments } from '../screens/CardAdjustments';
import { CardReminders } from '../screens/CardReminders';
import { useDismiss } from '../screens/useDismiss';
import type { ClueSpend, GameActions } from '../state/gameActions';
import { CardPatterns } from './CardPatterns';
import { LocationCard, sideInPlay } from './LocationCard';
import { LocationBubble } from './LocationBubble';
import { attachedStripCount, LocationTile, type StripActions } from './LocationTile';
import { drawingBox, viewBoxOf } from './mapLayout';
import { LocationCardText } from './LocationCardText';
import { usePlay } from '../screens/PlayContext';
import { CardStats } from '../screens/CardStats';
/**
 * One location in full, opened by a tap on its tile or its details button on a tablet or wider,
 * on the card shell (`DetailsDialog`): the location drawn as its portrait card beside the page
 * (`LocationDetailsCard`), its name as the title, its shroud
 * and the clues left of its clue value for the player count (`LocationValues`), and the page's
 * parts (`LocationPage`). Escape and its × close it. A move closes it, since the players look
 * elsewhere then; an investigation keeps it open and shows its test's decision in place of the
 * page (`useDecisionHost`), with the location still beside it.
 */
export function LocationDetails({
  board,
  location,
  onClose,
}: {
  board: BoardView;
  location: LocationView;
  onClose: () => void;
}) {
  const hosted = useDecisionHost();
  return (
    <DetailsDialog
      board={board}
      hosted={hosted}
      name="location"
      card={board.cardFace(location.id)}
      side={sideInPlay(location)}
      drawn={<LocationDetailsCard board={board} location={location} />}
      whole
      title={location.name}
      onClose={onClose}
    >
      <LocationValues location={location} />
      <AttachedCards board={board} host={location.id} />
      <LocationPage board={board} location={location} onLeave={onClose} onTest={hosted.host} />
    </DetailsDialog>
  );
}

/**
 * A location's values on the details' page: its shroud and the clues left of its clue value for
 * the player count (`LocationView.clueValue`) once revealed; only that it is unrevealed before.
 */
export function LocationValues({ location }: { location: LocationView }) {
  const { t } = useTranslation();
  if (!location.revealed) return <p>{t('location.unrevealed')}</p>;
  return (
    <CardStats
      stats={[
        { symbol: 'shroud', label: t('location.shroud'), value: location.shroud },
        {
          symbol: 'clues',
          label: t('location.cluesLeft'),
          value: t('location.cluesOf', { left: location.clues, value: location.clueValue }),
        },
      ]}
    />
  );
}

/**
 * What the players see of one location in the phone's location mode (`LocationFocus`): the
 * location's card, drawn like its tile with the pieces on it, on the table, where the location mode
 * sets its neighbours around it (`around`), and under it a paper sheet like a card dialog's page:
 * the kicker, its name as a heading (`titleId`) with its shroud and clues under it, what its card
 * prints as plain text (`LocationCardText`, since the drawn card is too small to read), and the parts
 * the details' page shows too (`LocationPage`), its connections behind a pencil (`compact`), since
 * the screen is small and they change rarely. The card keeps the table's look, so its tokens still
 * drag to and from the pool; the sheet holds what the players read and tap.
 */
export function LocationContent({
  board,
  location,
  titleId,
  around,
  onLeave,
}: {
  board: BoardView;
  location: LocationView;
  titleId: string;
  around?: (card: ReactNode) => ReactNode;
  onLeave?: () => void;
}) {
  const { t } = useTranslation();
  const card = <InteractiveLocationCard board={board} location={location} />;
  return (
    <>
      <div data-part="table">{around ? around(card) : card}</div>
      <article data-part="sheet">
        <hgroup>
          <p>{t('terms.location')}</p>
          <h2 id={titleId}>{location.name}</h2>
          <p>
            {location.revealed
              ? t('location.facts', { shroud: location.shroud, clues: location.clues })
              : t('location.unrevealed')}
          </p>
        </hgroup>
        <LocationCardText card={board.cardFace(location.id)} location={location} />
        <LocationPage board={board} location={location} compact {...(onLeave ? { onLeave } : {})} />
      </article>
    </>
  );
}

/**
 * The parts of a location both the details and the location mode show: where a move from it goes
 * (`Connections`), and under it one row of what the
 * investigator whose turn it is can do there (`locationActions`) and the actions the location's
 * card offers them (`CardActions`, such as the Parlor's Resign), then the Adjust group every
 * card's details share (`CardAdjustments`, MU.8, without Move to): Reveal for an unrevealed one,
 * Reposition for one not in front of an investigator, which asks for a free place of its map
 * (the `moveLocation` map pick, `MoveLocationOnMap`), as a card can have the players move the
 * placement of locations (The Doom of Eztli's act 2, Magic and Science), Flood, whose menu sets the location's flood level (`ChangeFloodLevel`; in a scenario that floods, `BoardView.floods`, or on a flooded location), Barriers, whose menu places one toward each connected location or removes one that stands there (`ChangeBarriers`; in a scenario with barriers, `BoardView.hasBarriers`), and Remove, whose menu names the other locations, connected ones first, where what stands there goes
 * as the location leaves play (`removeLocation`, MH.3c), then Turn over for one with a back of its own and Swap for
 * one with set-aside versions, and Remind (MH.4c, listed above the row by `CardReminders`), all as a
 * card can tell the players to
 * (its clues and doom change in its tile's − / + bubble,
 * `LocationBubble`). It reads the location fresh
 * from the board, so its counts follow each step. A move, a removal, an investigation or a card action calls
 * `onLeave` first, for a view that should step aside then, and so does Reposition, as the map is
 * where its place is picked, except that an investigation calls
 * `onTest` instead when given, for a view that shows the test itself; Reveal, Turn over, Swap and a clue taken
 * do neither, since those often come several at a time. Nothing is tapped while a step is queued (`usePlay().busy`).
 */
function LocationPage({
  board,
  location,
  compact = false,
  onLeave,
  onTest,
}: {
  board: BoardView;
  location: LocationView;
  /** Whether the connections hide behind a pencil instead of standing as a line (`Connections`). */
  compact?: boolean;
  onLeave?: () => void;
  onTest?: () => void;
}) {
  const { actions, busy, pickOnMap } = usePlay();
  const { t, i18n } = useTranslation();
  const offered = locationActions(board, location, actions);
  const printed = cardActionsOn(board, location.id);
  const revealable = !location.revealed;
  const face = board.cardFace(location.id);
  const { dialog, pay } = useCluePayment(board);
  const [anyway, setAnyway] = useState<MoveAnywayReason>();
  const leaveFor = (then: LocationAction['then']) => {
    switch (then) {
      case 'test':
        (onTest ?? onLeave)?.();
        break;
      case 'leave':
        onLeave?.();
        break;
      case 'stay':
        break;
      default:
        assertNever(then);
    }
  };
  const take = ({ groupClues, play, then }: LocationAction) =>
    pay(groupClues, location.id, (spend) => {
      leaveFor(then);
      void play?.(spend);
    });
  const wayOf = (action: LocationAction) => ({
    key: action.key,
    actions: action.cost,
    name: t(`location.${action.key}`, { count: action.cost }),
    onPick: () => take(action),
  });
  const button = (action: LocationAction) => (
    <ActionButton
      key={action.key}
      icon={action.icon}
      actions={action.cost}
      caption={t(`location.caption.${action.icon}`)}
      name={t(`location.${action.key}`, { count: action.cost })}
      disabled={busy || action.play === undefined}
      onClick={() => take(action)}
    />
  );
  const investigateHere = offered.find(({ key }) => key === 'investigateAction');
  const byCard = location.revealed && !location.forbidden?.includes('investigate');
  const investigateWays = byCard
    ? board.investigatorsInPlay.map(({ id, name }) => ({
        key: id,
        name: t('byCard.testBy', { test: t('byCard.investigate'), name }),
        onPick: () => {
          leaveFor('test');
          void actions.investigate(location.id, { byCard: id });
        },
      }))
    : [];
  const investigate =
    investigateHere?.play === undefined && investigateHere !== undefined ? (
      button(investigateHere)
    ) : (
      <SplitAction
        key="investigate"
        icon="investigate"
        caption={t('location.caption.investigate')}
        waysName={t('ways.investigate')}
        {...(investigateHere?.play === undefined ? {} : { primary: wayOf(investigateHere) })}
        ways={investigateWays}
        disabled={busy}
      />
    );
  // The card names where what stands there goes; connected locations come first only as the likelier picks.
  const connected = board.connectedTo(location.id);
  const removal = matchingFirst(
    board.locations.filter(({ id }) => id !== location.id),
    ({ id }) => connected.includes(id),
  ).map(({ id, name }) => ({
    key: id,
    name: t('location.remove.to', { location: name }),
    onPick: () => {
      onLeave?.();
      void actions.perform(removeLocation({ location: location.id, moveTo: id }));
    },
  }));
  const floodLevel = location.flood ?? 'unflooded';
  const floodWays =
    board.floods || location.flood !== undefined
      ? FLOOD_LEVELS.filter((level) => level !== floodLevel).map((level) => ({
          key: level,
          name: t(`location.flood.${level}`),
          onPick: () => void actions.perform(setFloodLevel(location.id, level)),
        }))
      : [];
  // Barriers lie only between connected locations, so the menu names each neighbour, with a removal
  // where some already stand.
  const barrierWays = board.hasBarriers
    ? board.connectedTo(location.id).flatMap((id) => {
        const toward = board.location(id).name;
        const count = board.barriersBetween(location.id, id);
        return [
          {
            key: `place:${id}`,
            name: t('location.barriers.place', { location: toward }),
            onPick: () => void actions.perform(changeBarriersBetween(location.id, id, 1)),
          },
          ...(count > 0
            ? [
                {
                  key: `remove:${id}`,
                  name: t('location.barriers.remove', { location: toward, count }),
                  onPick: () => void actions.perform(changeBarriersBetween(location.id, id, -1)),
                },
              ]
            : []),
        ];
      })
    : [];
  const give = giveWays(
    board,
    location,
    t,
    i18n.language,
    (from, to, keys) => void actions.perform(giveKeys(from, to, keys)),
  );
  const moveAction = offered.find(({ key }) => key === 'moveAction');
  const moveFree = offered.find(({ key }) => key === 'moveFree');
  const turn = board.turn;
  const refused =
    turn !== undefined && board.locationOf(turn) !== undefined
      ? moveAnywayReason(board, turn, location.id)
      : undefined;
  const moveWays = [
    ...(moveFree?.play === undefined ? [] : [wayOf(moveFree)]),
    ...(refused === undefined
      ? []
      : [{ key: 'moveAnyway', name: t('location.moveAnyway'), onPick: () => setAnyway(refused) }]),
  ];
  // A move the rules refuse (not connected, no actions left) loses its pill but keeps the ways a
  // card may grant; one the players can't pay for yet (a clue cost to enter) stays, turned off.
  const movePrimary = refused === undefined ? moveAction : undefined;
  const pills = [
    ...(investigateHere !== undefined || investigateWays.length > 0 ? [investigate] : []),
    ...offered.filter(({ key }) => key === 'takeClue' || key === 'takeKeys').map(button),
    ...(give.length === 0
      ? []
      : [
          <SplitAction
            key="giveKeys"
            icon="key"
            caption={t('location.caption.giveKeys')}
            waysName={t('ways.giveKeys')}
            {...(give.length === 1 && give[0] ? { primary: give[0] } : {})}
            ways={give.length === 1 ? [] : give}
            disabled={busy}
          />,
        ]),
    ...(movePrimary === undefined && moveWays.length === 0
      ? []
      : [
          <SplitAction
            key="move"
            icon="move"
            caption={t('location.caption.move')}
            waysName={t('ways.move')}
            {...(movePrimary === undefined ? {} : { primary: wayOf(movePrimary) })}
            ways={moveWays}
            disabled={busy || (movePrimary !== undefined && movePrimary.play === undefined)}
          />,
        ]),
  ];

  return (
    <>
      <Connections board={board} location={location} compact={compact} />
      <CardReminders board={board} cardId={location.id} />
      <footer>
        {pills.length > 0 && <ActionGroup title={t('location.actions')}>{pills}</ActionGroup>}
        {dialog}
        {anyway && board.turn !== undefined && (
          <MoveAnywayDialog
            board={board}
            investigator={board.turn}
            to={location.id}
            reason={anyway}
            onClose={() => setAnyway(undefined)}
          />
        )}
        {printed.length > 0 && <CardActions board={board} offered={printed} onUse={onLeave} />}
        <ActionGroup title={t('cardActions.adjust')}>
          <CardAdjustments board={board} card={face} movable={false}>
            {revealable && (
              <ActionButton
                icon="turnOver"
                caption={t('location.reveal')}
                name={t('location.reveal')}
                disabled={busy}
                onClick={() => void actions.perform(revealLocation(location.id))}
              />
            )}
            {location.inFrontOf === undefined && (
              <ActionButton
                icon="move"
                caption={t('location.moveOnMap.caption')}
                name={t('location.moveOnMap.name', { location: location.name })}
                disabled={busy}
                onClick={() => {
                  onLeave?.();
                  pickOnMap({
                    kind: 'moveLocation',
                    location: { id: location.id, name: location.name },
                  });
                }}
              />
            )}
            {floodWays.length > 0 && (
              <SplitAction
                icon="flood"
                caption={t('location.flood.caption')}
                waysName={t('location.flood.ways', { location: location.name })}
                ways={floodWays}
                disabled={busy}
              />
            )}
            {barrierWays.length > 0 && (
              <SplitAction
                icon="barrier"
                caption={t('location.barriers.caption')}
                waysName={t('location.barriers.ways', { location: location.name })}
                ways={barrierWays}
                disabled={busy}
              />
            )}
            {removal.length > 0 && (
              <SplitAction
                icon="discard"
                caption={t('location.remove.caption')}
                waysName={t('location.remove.ways', { location: location.name })}
                ways={removal}
                disabled={busy}
              />
            )}
          </CardAdjustments>
        </ActionGroup>
      </footer>
    </>
  );
}

/**
 * Where a move from the location goes (`BoardView.connectedTo`), read as one line under the
 * card, or only a pencil (`compact`) where the neighbours around the card show it, and changed
 * where it is shown, as a card says (River Docks "is connected to" another location, another card
 * says one "is no longer connected to" another): a tap on the line (the pencil) opens a
 * menu with a tick per other location in play, and a tap on one connects the two on this
 * location's map (`connectLocations`) or cuts their connection (`disconnectLocations`), only one
 * way when only this location leads there, since the cards allow no move back to cut. Performed
 * as the card effect it is. The menu stays open for the next change and closes on Escape (which
 * then does not close the window around it) or a press elsewhere.
 */
function Connections({
  board,
  location,
  compact,
}: {
  board: BoardView;
  location: LocationView;
  compact: boolean;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const titleId = useId();
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const { ref, onKeyDown } = useDismiss<HTMLElement>(open, () => setOpen(false));
  const others = board.locations.filter(({ id }) => id !== location.id);
  if (others.length === 0) return null;
  const connected = board.connectedTo(location.id);
  const names = others.filter(({ id }) => connected.includes(id)).map(({ name }) => name);
  return (
    <section
      ref={ref}
      {...(compact ? {} : { 'aria-labelledby': titleId })}
      data-part="connections"
      data-compact={compact || undefined}
      onKeyDown={onKeyDown}
    >
      {!compact && <h3 id={titleId}>{t('location.connections.title')}</h3>}
      {compact ? (
        <button
          type="button"
          data-icon="rename"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={t('location.connections.change')}
          title={t('location.connections.change')}
          onClick={() => setOpen(!open)}
        />
      ) : (
        <button
          type="button"
          data-icon="rename"
          aria-expanded={open}
          aria-controls={menuId}
          aria-describedby={titleId}
          onClick={() => setOpen(!open)}
        >
          {names.length === 0 ? t('location.connections.none') : names.join(' · ')}
        </button>
      )}
      {open && (
        <ul id={menuId} aria-label={t('location.connections.change')}>
          {others.map((other) => {
            const linked = connected.includes(other.id);
            return (
              <li key={other.id}>
                <button
                  type="button"
                  aria-pressed={linked}
                  disabled={busy}
                  onClick={() =>
                    void actions.perform(
                      linked
                        ? disconnectLocations(
                            location.id,
                            other.id,
                            !board.connectedTo(other.id).includes(location.id),
                          )
                        : connectLocations(location.id, other.id, location.map),
                    )
                  }
                >
                  {other.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * One button of the location details' action row: its name and caption keys (`location.<key>`,
 * `location.caption.<icon>`), the actions it counts off (`cost`, 0 for none, which a name with
 * plural forms says, as a raised cost can make it more), and the step it plays; without
 * `play` it shows but is off, as a clue at a location that has none. `then` says what the view
 * does first: step aside (`leave`), as after a move the location is no longer where the players
 * look, show the test the step starts (`test`), or nothing (`stay`). A step with a group clue cost
 * (`groupClues`, a location's cost to enter) asks who pays first (`useCluePayment`) and gets the
 * split.
 */
interface LocationAction {
  key: 'investigateAction' | 'takeClue' | 'takeKeys' | 'moveAction' | 'moveFree';
  icon: Extract<ActionIcon, 'investigate' | 'clue' | 'key' | 'move'>;
  cost: number;
  /** The clues the investigators spend as a group for it (a move into Underground Cistern). */
  groupClues?: number;
  play?: (spend?: readonly ClueSpend[]) => Promise<void>;
  then: 'leave' | 'test' | 'stay';
}

/**
 * What the investigator whose turn it is can do at `location`: at their own location investigate
 * as an action, or take a clue without a test, as cards grant it; at a location connected to
 * theirs (`BoardView.connectedTo`) move there as an action, which provokes attacks of
 * opportunity, or free, as a card allows. What a card forbids there (`LocationView.forbidden`) is
 * off (investigate) or left out (move), and so is taking a clue while a card forbids the
 * investigator to discover clues (`InvestigatorView.forbidden`, The Masked Hunter) or no clue may
 * be discovered there (`discoverClues`, In Pursuit of the Living). A list rather than fixed buttons, since the cards
 * attached to a location will add their own abilities to it; the ones that count off an action come first, as the enemy details list them. Nothing between turns.
 */
function locationActions(
  board: BoardView,
  location: LocationView,
  actions: GameActions,
): LocationAction[] {
  const turn = board.turn;
  if (turn === undefined) return [];
  const forbidden = board.investigator(turn).forbidden;
  const cannotDiscover = forbidden?.clues?.includes('discover') === true;
  const cannotInvestigate =
    location.forbidden?.includes('investigate') === true ||
    forbidden?.self?.includes('investigate') === true;
  if (location.investigators?.includes(turn))
    return [
      {
        key: 'investigateAction',
        icon: 'investigate',
        cost: board.actionCost(turn, 'investigate'),
        play: cannotInvestigate ? undefined : () => actions.investigate(),
        then: 'test',
      },
      {
        key: 'takeClue',
        icon: 'clue',
        cost: 0,
        play:
          location.clues > 0 && !cannotDiscover && !location.forbidden?.includes('discoverClues')
            ? () => actions.perform(takeOneClue(location.id, turn))
            : undefined,
        then: 'stay',
      },
      // Rules Reference, "Keys": a [free] ability once the location has no clues, so the pill
      // shows while keys lie there and is off until the clues are gone. A location whose keys
      // only its own ability claims (Devil Reef's Unfathomable Depths) offers none.
      ...(location.keys === undefined || location.keysOnlyByItsAbilities
        ? []
        : [
            {
              key: 'takeKeys' as const,
              icon: 'key' as const,
              cost: 0,
              play: location.clues === 0 ? () => actions.perform(takeKeys(turn)) : undefined,
              then: 'stay' as const,
            },
          ]),
    ];
  const from = board.locationOf(turn);
  if (from === undefined || !board.connectedTo(from).includes(location.id)) return [];
  if (isWayBarred(board, from, location.id)) return [];
  const groupClues = board.enterCost(location.id);
  const enterable = board.canEnter(location.id);
  const costs = groupClues === undefined ? {} : { groupClues };
  return [
    {
      key: 'moveAction',
      icon: 'move',
      cost: board.actionCost(turn, 'move', { to: location.id }),
      ...costs,
      play: enterable ? (spend) => actions.move(location.id, 'action', spend) : undefined,
      then: 'leave',
    },
    {
      key: 'moveFree',
      icon: 'move',
      cost: board.actionCost(turn, 'move', { free: true, to: location.id }),
      ...costs,
      play: enterable ? (spend) => actions.move(location.id, 'free', spend) : undefined,
      then: 'leave',
    },
  ];
}

/**
 * The ways the investigator whose turn it is can give their keys at `location`, their own, each one
 * action (Rules Reference, "Keys": "any number of their keys to another investigator at the same
 * location"): to each other active investigator there, all their keys first, then every smaller
 * selection of them (`nonEmptySubsets`, at most 15 for For the Greater Good's four keys). None
 * between turns, at another location or without keys: an [action] ability is taken on one's own
 * turn. `language` joins the keys' names into one ("Skull key and Tablet key").
 */
function giveWays(
  board: BoardView,
  location: LocationView,
  t: TFunction,
  language: string,
  give: (from: InvestigatorId, to: InvestigatorId, keys: readonly Key[]) => void,
): ActionWay[] {
  const turn = board.turn;
  if (turn === undefined || !location.investigators?.includes(turn)) return [];
  const keys = board.investigator(turn).keys ?? [];
  if (keys.length === 0) return [];
  const names = new Intl.ListFormat(language, { type: 'conjunction' });
  return location.investigators
    .filter((id) => id !== turn && board.investigator(id).status === 'active')
    .flatMap((id) => {
      const investigator = board.investigator(id).name;
      return nonEmptySubsets(keys).map((given) => ({
        key: `${id}:${given.join(',')}`,
        actions: 1,
        name:
          given.length === keys.length
            ? t('location.giveKeys', { investigator, count: 1 })
            : t('location.giveKey', {
                key: names.format(given.map((key) => keyName(key, t))),
                investigator,
                count: 1,
              }),
        onPick: () => give(turn, id, given),
      }));
    });
}

/**
 * The location drawn as its portrait card (`LocationCard`), at the size of a zoomed card, beside
 * the details' page; the map alone draws it as a landscape tile. The dialog fans the attached
 * cards beside it (`AttachedCards`), and who is there reads on the map's tile. A double tap on it
 * opens the bubble of its tokens (`useTokenBubble`).
 */
function LocationDetailsCard({ board, location }: { board: BoardView; location: LocationView }) {
  const bubble = useTokenBubble(board, location);
  return (
    <>
      <LocationCard
        location={location}
        card={board.cardFace(location.id)}
        onDoubleTap={bubble.onDoubleTap}
      />
      {bubble.view}
    </>
  );
}

/**
 * The bubble of a location's tokens (`LocationBubble`) that a double tap on its card opens, as on
 * its tile, so the location mode, which shows no map, still has it; like the tile's, it stays
 * shut while a step is queued (`onDoubleTap` is then undefined).
 */
function useTokenBubble(board: BoardView, location: LocationView) {
  const { busy } = usePlay();
  const [anchor, setAnchor] = useState<Element>();
  return {
    onDoubleTap: busy ? undefined : setAnchor,
    view: anchor && (
      <LocationBubble
        location={location}
        tokens={board.tokensOn(location.id)}
        scenarioTokens={board.scenarioTokens}
        anchor={anchor}
        onClose={() => setAnchor(undefined)}
      />
    ),
  };
}

/**
 * The location's card in the phone's location mode, where the page has little room: its strips
 * name the attached cards and open them, and a + after the last attaches one (`StripActions`), in
 * place of the fan the details dialog shows, so the card keeps the room. A tap on the card opens
 * it full screen to read (`CardZoom`), since on a phone its printed text is too small; a double
 * tap still opens the bubble of its tokens. A group, since its strips are buttons.
 */
function InteractiveLocationCard({
  board,
  location,
}: {
  board: BoardView;
  location: LocationView;
}) {
  const { t } = useTranslation();
  const { busy } = usePlay();
  const [zoomed, setZoomed] = useState<CardFaceView>();
  const [read, setRead] = useState(false);
  const attach = useAttachCard(board, location.id);
  const bubble = useTokenBubble(board, location);
  const stripActions: StripActions = {
    onOpen: setZoomed,
    ...(attach.open ? { onAttach: attach.open } : {}),
    disabled: busy,
  };
  const strips = attachedStripCount(
    board.cardsIn({ kind: 'attachedTo', hostId: location.id }).length,
    stripActions,
  );
  // The dialogs follow the drawing: HTML inside an SVG needs a foreignObject.
  return (
    <>
      <svg
        role="group"
        aria-label={t('location.card', { name: location.name })}
        viewBox={viewBoxOf(drawingBox([{ column: 0, row: 0 }], strips))}
      >
        <LocationDrawing
          board={board}
          location={location}
          stripActions={stripActions}
          onRead={() => setRead(true)}
          onDoubleTap={bubble.onDoubleTap}
        />
      </svg>
      {read && (
        <CardZoom
          card={board.cardFace(location.id)}
          side={sideInPlay(location)}
          onClose={() => setRead(false)}
        />
      )}
      {bubble.view}
      {zoomed && (
        <AttachedCardZoom board={board} card={zoomed} onClose={() => setZoomed(undefined)} />
      )}
      {attach.dialog}
    </>
  );
}

/**
 * The inside of a location's card: its tile at the origin with the pieces and attached cards on it.
 * Its text is in the sheet under it (`LocationContent`), where it reads as plain text.
 */
function LocationDrawing({
  board,
  location,
  stripActions,
  onRead,
  onDoubleTap,
}: {
  board: BoardView;
  location: LocationView;
  stripActions?: StripActions;
  /** Opens the card full screen to read, on a single tap (`LocationTile`'s `onRead`). */
  onRead: () => void;
  onDoubleTap: ((tile: Element) => void) | undefined;
}) {
  return (
    <>
      <defs>
        <CardPatterns />
      </defs>
      <LocationTile
        location={location}
        attached={board.cardsIn({ kind: 'attachedTo', hostId: location.id })}
        remindersOn={(holder) => board.remindersOn(holder)}
        {...(stripActions ? { stripActions } : {})}
        {...(stripActions &&
          !stripActions.disabled && { onTapLying: (card) => stripActions.onOpen(card) })}
        lying={board.cardsLyingAt(location.id)}
        tokensOn={(card) => board.tokensOn(card)}
        enemies={board.enemiesAt(location.id)}
        investigators={board.investigatorsAt(location.id)}
        turnOrder={board}
        dragOf={() => undefined}
        onRead={onRead}
        {...(onDoubleTap ? { onDoubleTap } : {})}
        x={0}
        y={0}
      />
    </>
  );
}
