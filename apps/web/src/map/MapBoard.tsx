import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { TransformComponent, TransformWrapper, useControls } from 'react-zoom-pan-pinch';
import {
  type BoardView,
  removeTokens,
  type Edge,
  type GridCell,
  healEnemy,
  type InstanceId,
  type InvestigatorId,
  type MapEnemyView,
  type MapId,
  type MapView,
  moveEnemyTo,
  takeOneClue,
} from '@arkham/engine';
import { cycledIndex } from '@arkham/util';
import { EnemyDetails } from '../enemies/EnemyDetails';
import { AttachedCardZoom } from '../screens/AttachedCards';
import { TokenBubble } from '../tokens/TokenBubble';
import { EnemyBubble } from '../enemies/EnemyBubble';
import { useDoubleTapOn } from '../screens/useDoubleTap';
import { LocationBubble } from './LocationBubble';
import { CountCircle } from '../catalog/cardFace';
import { LocationDetails } from './LocationDetails';
import { CardPatterns } from './CardPatterns';
import { EnemyToken } from './EnemyToken';
import { LocationTile, type TilePiece } from './LocationTile';
import { Pawn } from './Pawn';
import { EmptySpaceTile } from './EmptySpaceTile';
import { FreePlaceTile } from './FreePlaceTile';
import { LaneShade, MapLane } from './MapLane';
import {
  BARRIER_RADIUS,
  barrierCentre,
  connectionEnds,
  drawingBox,
  dropCell,
  freePlaces,
  LANE_PADDING,
  laneLayout,
  onPawn,
  tileAt,
  TILE,
  stringPath,
  tileOrigin,
  tileTurn,
  viewBoxOf,
  type Box,
  type Lane,
  type Point,
} from './mapLayout';
import { usePhone } from '../screens/usePhone';
import type { ClueSpend } from '../state/gameActions';
import { TILE_LEVEL_WIDTH, TileLevelContext, useTileLevel } from './tile_level';
import { usePieceDrag } from './usePieceDrag';
import { piecePlaces, useGlides, type PiecePlace } from './glides';
import { VehicleDetails } from './VehicleDetails';
import { investigatorAt } from '../investigators/dropTarget';
import { overTokenPool } from '../screens/headerDropTarget';
import { dropFromCard, tokenTargetAt } from '../tokens/tokenDrop';
import { TokenGhost } from '../screens/TokenGhost';
import type { GameTokenKind } from '../tokens/GameToken';
import './map.css';
import { usePlay } from '../screens/PlayContext';
import { useCluePayment } from '../screens/CluePaymentDialog';
import { MoveAnywayDialog, moveAnywayReason, type MoveAnywayReason } from './MoveAnywayDialog';

/**
 * The tokens a story asset lying at a location usually holds, which its token bubble counts even at
 * none: clues, as a Bystander's Parley places them on her and the act counts them.
 */
const LYING_CARD_TOKENS = ['clue'] as const;

/**
 * The visible maps of the open game, each drawn as an SVG of its location tiles at their book
 * layout cells (`MapView.cells`) and the connections between them. Hidden maps are areas the
 * players cannot see yet, and a map whose locations have all left play (The Gathering's Study
 * once the house opens) has nothing to draw, so both are left out. Several maps get a tab each
 * and show one at a time, since each map is drawn to fill the map area. It takes the whole
 * `board`, since the pieces on the tiles come from all over it (investigators now, more pieces
 * later). The players pan, zoom and pinch each map, and move pieces by dragging them
 * (`MapDrawing`), which plays the open game's actions (`usePlay`); no piece moves while a step is still queued (`usePlay().busy`,
 * `OpenGame.busy`), since the turn it was dragged in may have ended by the time the move plays.
 */
export function MapBoard({
  board,
  onPick,
  pickable,
  onPickPlace,
  moving,
  answerPlaces,
  onOpenLocation,
  onDragMove,
  follow,
}: {
  board: BoardView;
  /**
   * While the players choose a location (an enemy's spawn, a decision's answer), a tap on a tile
   * picks it, the tiles they may pick lit (`pickable`).
   */
  onPick?: (location: InstanceId) => void;
  /** The tiles `onPick` lights, all of them when left out; a tap on another one still reaches it. */
  pickable?: readonly InstanceId[];
  /**
   * While the players put a location into play, the free places beside the tiles show as dashed
   * outlines (`freePlaces`), and so does the end of each investigator's lane on a map with lanes
   * (`MapLane`); a tap on one picks it, with the map it is on.
   */
  onPickPlace?: (mapId: MapId, place: PlacePick) => void;
  /**
   * The location the players move to another place (`onPickPlace`) rather than put into play:
   * only its own map shows free places, since it stays on that map, and no lane takes it, as a lane
   * is where a location enters play in front of an investigator.
   */
  moving?: InstanceId | undefined;
  /**
   * While the players answer a decision whose options put a card in a map cell (`DecisionView.places`:
   * where a location drawn from the Cosmos connects), those cells show lit, each with what it
   * costs; a tap on one answers its option (`AnswerPlaces.onPick`).
   */
  answerPlaces?: AnswerPlaces | undefined;
  /** Where a tap on a tile shows its location instead of its details dialog (the phone). */
  onOpenLocation?: (location: InstanceId) => void;
  /** Hears each move action the drag of a pawn played, once it played (`DraggedMove`). */
  onDragMove?: (move: DraggedMove) => void;
  /**
   * The investigator whose panel is in view (`InvestigatorBar.onFocus`): on a phone, the map
   * brings their lane into view whenever this changes (`FollowLane`).
   */
  follow?: InvestigatorId | undefined;
}) {
  const { t } = useTranslation();
  const idPrefix = useId();
  const [chosen, setChosen] = useState<MapId>();
  const shown = board.maps.filter((map) => map.visible && map.locations.length > 0);
  // A chosen map whose locations have all left play is no longer shown, so the first one is.
  const current = shown.find((map) => map.id === chosen) ?? shown[0];
  if (!current) return null;
  if (shown.length === 1)
    return (
      <MapDrawing
        map={current}
        board={board}
        onPick={onPick}
        pickable={pickable}
        onPickPlace={onPickPlace}
        moving={moving}
        answerPlaces={answerPlaces}
        onOpenLocation={onOpenLocation}
        onDragMove={onDragMove}
        follow={follow}
      />
    );

  const tabId = (map: MapView) => `${idPrefix}-tab-${map.id}`;
  const panelId = `${idPrefix}-panel`;
  // The tabs pattern (WAI-ARIA): the row is one stop for Tab, the arrow keys choose the map and
  // move the focus with it, Home and End go to the first and last.
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = shown.indexOf(current);
    const next: Record<string, number> = {
      ArrowRight: cycledIndex(at, 1, shown.length),
      ArrowLeft: cycledIndex(at, -1, shown.length),
      Home: 0,
      End: shown.length - 1,
    };
    const index = next[event.key];
    const map = index === undefined ? undefined : shown[index];
    if (!map) return;
    event.preventDefault();
    setChosen(map.id);
    document.getElementById(tabId(map))?.focus();
  };
  return (
    <>
      <div role="tablist" aria-label={t('map.tabs')} onKeyDown={onTabKey}>
        {shown.map((map) => (
          <button
            key={map.id}
            id={tabId(map)}
            type="button"
            role="tab"
            data-map-tab={map.id}
            aria-selected={map === current}
            aria-controls={panelId}
            tabIndex={map === current ? 0 : -1}
            onClick={() => setChosen(map.id)}
          >
            {map.name}
          </button>
        ))}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={tabId(current)}>
        {/* Keyed by map, so a newly chosen map starts fitted instead of at the last one's zoom. */}
        <MapDrawing
          key={current.id}
          map={current}
          board={board}
          onPick={onPick}
          pickable={pickable}
          onPickPlace={onPickPlace}
          moving={moving}
          answerPlaces={answerPlaces}
          onOpenLocation={onOpenLocation}
          follow={follow}
        />
      </div>
    </>
  );
}

/**
 * Where the players put a location into play (`MapBoard.onPickPlace`): a free place on the map
 * (`cell`, at `at`), or the end of the lane of the investigator it goes in front of (`lane`).
 */
export type PlacePick =
  { kind: 'cell'; at: GridCell } | { kind: 'lane'; inFrontOf: InvestigatorId };

/**
 * The cells the open decision's options put a card in (`MapBoard.answerPlaces`, from
 * `DecisionView.places`), each with its option's name, its label in the players' words and
 * whether it takes the card's priced alternative, and what a tap on one does.
 */
export interface AnswerPlaces {
  readonly places: readonly {
    readonly option: string;
    readonly label: string;
    readonly mapId: MapId;
    readonly at: GridCell;
    readonly priced: boolean;
  }[];
  readonly onPick: (option: string) => void;
}

/**
 * A move action the drag of a pawn played (`MapBoard.onDragMove`): who moved, where to, the
 * actions it cost as the drop priced it, and who paid the clues to enter (`spend`, as the players
 * chose them in the clue payment), so the move made free again pays them the same way. The engine
 * may still have refused it (too few actions left), so the listener checks where the investigator
 * stands.
 */
export interface DraggedMove {
  readonly investigator: InvestigatorId;
  readonly to: InstanceId;
  readonly actions: number;
  readonly spend: readonly ClueSpend[] | undefined;
}

/** Furthest the players can zoom into a map, as a multiple of the drawing fitted to the area. */
const MAX_ZOOM = 4;

/**
 * Largest the fitted drawing grows, in CSS pixels per SVG user unit: a map fills the area it
 * fits, so a small one on a large screen uses the room instead of keeping its tiles at their
 * drawn size, but its tiles stop at the first width of the near level, the first that shows the
 * card's text (1.5, a tile 360 px wide); the players zoom in further themselves.
 */
const MAX_FIT = TILE_LEVEL_WIDTH.nearFrom / TILE.width;

/** A piece being dragged on a map, with the location it is dragged from. */
type DraggedPiece = TilePiece & { from: InstanceId };

/**
 * One map as a figure: its name, zoom buttons and the SVG drawing, which the players pan with a
 * drag, zoom with the wheel or a pinch, and fit back with "Fit map". The drawing starts fitted to
 * the map area, as large as it fits up to `MAX_FIT`, and zooming out never goes below that, so the
 * whole map is always one tap away.
 * Pieces are dragged to play what the players do on the table:
 * - The pawn of the investigator whose turn it is, dropped on a connected location, takes the move
 *   action there (`GameActions.move`), which the engine counts off and refuses when too few
 *   actions are left, after the players say who pays a group cost to enter (`useCluePayment`);
 *   a move a card grants is the location details' free move. Dropped on a location the move
 *   action can't reach (not connected, too few actions left), it asks first whether a card moves
 *   them anyway (`MoveAnywayDialog`). The other pawns
 *   stay put, as only that investigator acts.
 * - An enemy dropped on that pawn is an engage action (`GameActions.engage`).
 * - An enemy dropped on another location moves there as a card instruction says
 *   (`MoveEnemy` with `forced`, performed); the players drag it only when a card tells them to, so the map
 *   does not ask which card.
 * - A clue dragged off a location onto the pawn of an investigator there, or onto their panel
 *   beside the map (`investigatorAt`), is theirs, discovered as a card grants it
 *   (`takeOneClue`, performed), whoever's turn it is. It follows the pointer over the whole page as
 *   a clue token (`TokenGhost`).
 * - Doom or any other token a card placed, dragged off a location or an enemy onto any other card
 *   that holds tokens (`tokenTargetAt`: a location, an enemy, the agenda, the act, a treachery or
 *   a controlled card) moves there as a card effect moves it (`dropFromCard`, MH.1c, MH.1d); it
 *   follows the pointer as that token. A tap on an enemy's token opens the enemy, like a tap on
 *   the enemy.
 * - A clue or any such token dropped on the header's token pool (`overTokenPool`, `TokenPool`) goes back to
 *   it (`removeTokens`), and so does damage dragged off an enemy's damage badge, which heals it; a
 *   drop anywhere else leaves the damage where it is.
 *
 * A tap on a tile opens its details (`LocationDetails`): what the investigator whose turn it is
 * can do there, when no piece is dragged; on a phone it calls
 * `onOpenLocation` instead, which shows the location in place of the map. A double tap on a tile
 * opens the bubble of its tokens instead (`LocationBubble`), unless a step is queued
 * or the players pick a location; the map's own zoom on a double click is off
 * over the tiles for it. A tap on an enemy
 * token opens the enemy's details (`EnemyDetails`), the same as from the threat area, with what
 * the investigator whose turn it is may do to it (`BoardView.enemyActions`): an enemy at their
 * location that is not engaged with them stands only on the map, so this is where they engage
 * it, or fight it when it is engaged with someone else.
 */
function MapDrawing({
  map,
  board,
  onPick,
  pickable,
  onPickPlace,
  moving,
  answerPlaces,
  onOpenLocation,
  onDragMove,
  follow,
}: {
  map: MapView;
  board: BoardView;
  onPick?: (location: InstanceId) => void;
  pickable?: readonly InstanceId[] | undefined;
  onPickPlace?: ((mapId: MapId, place: PlacePick) => void) | undefined;
  moving?: InstanceId | undefined;
  answerPlaces?: AnswerPlaces | undefined;
  onOpenLocation?: (location: InstanceId) => void;
  onDragMove?: ((move: DraggedMove) => void) | undefined;
  follow?: InvestigatorId | undefined;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const investigators = board.investigators;
  const captionId = useId();
  const arrowId = useId();
  const lanePrefix = useId();
  const laneId = (investigator: InvestigatorId) => `${lanePrefix}-${investigator}`;
  const svg = useRef<SVGSVGElement>(null);
  const phone = usePhone();
  const hasLanes = map.locations.some(({ inFrontOf }) => inFrontOf !== undefined);
  const laneSlots = onPickPlace !== undefined && moving === undefined;
  const placesHere =
    onPickPlace !== undefined &&
    (moving === undefined || map.locations.some(({ id }) => id === moving));
  // Each investigator something lies in front of has a lane, whether still in the game or not,
  // and while a location is put into play so does every investigator still in the game, who may
  // take it in front of them (only they get a slot).
  const owners = investigators.filter(
    ({ id, status }) =>
      hasLanes &&
      (map.locations.some(({ inFrontOf }) => inFrontOf === id) ||
        (laneSlots && status === 'active')),
  );
  const { cells, lanes } = laneLayout(map, {
    direction: phone ? 'columns' : 'rows',
    owners: owners.map(({ id }) => id),
  });
  const mover = investigators.find(({ id }) => id === board.turn);
  const [detailsFor, setDetailsFor] = useState<InstanceId>();
  const [vehicleOpen, setVehicleOpen] = useState<{ location: InstanceId; vehicle: InstanceId }>();
  const [anyway, setAnyway] = useState<{
    investigator: InvestigatorId;
    to: InstanceId;
    reason: MoveAnywayReason;
  }>();
  const [enemyFor, setEnemyFor] = useState<InstanceId>();
  const [lyingOpen, setLyingOpen] = useState<InstanceId>();
  const [lyingBubble, setLyingBubble] = useState<{ card: InstanceId; anchor: Element }>();
  const tapLying = useDoubleTapOn<InstanceId>(
    (card, anchor) => setLyingBubble({ card, anchor }),
    setLyingOpen,
  );
  const [bubble, setBubble] = useState<{ location: InstanceId; anchor: Element }>();
  const [enemyBubble, setEnemyBubble] = useState<{ enemy: InstanceId; anchor: Element }>();
  const tapEnemy = useDoubleTapOn<InstanceId>(
    (enemy, anchor) => setEnemyBubble({ enemy, anchor }),
    setEnemyFor,
  );
  // A step of play, so not while one is queued or while picking a location or a place.
  const stepping = !busy && !onPick && !onPickPlace && !answerPlaces;
  const lit = answerPlaces?.places.filter(({ mapId }) => mapId === map.id) ?? [];
  // A location put into play covers empty space, but one moved on the map can't enter it.
  const free = placesHere
    ? freePlaces(map, cells, [
        ...lanes.flatMap(({ head, slot }) => [head, slot]),
        ...(moving === undefined ? [] : map.emptySpace),
      ])
    : [];
  // A lane is out of reach for the investigator whose turn it is while a card forbids moving
  // into every location in it, which the engine checks for them (`LocationView.forbidden`); one
  // barred location (a Parlor-like barrier) leaves the rest of the lane open.
  const blockedFor = (lane: Lane) =>
    mover && lane.investigator !== mover.id && lane.locations.length > 0
      ? lane.locations.every((id) =>
          map.locations.find((location) => location.id === id)?.forbidden?.includes('moveInto'),
        )
      : false;
  const drawing = withLanes(
    drawingBox([
      ...Object.values(cells),
      ...map.emptySpace,
      ...free.map(({ cell }) => cell),
      ...lit.map(({ at }) => at),
      ...lanes.flatMap(({ head, slot }) => (laneSlots ? [head, slot] : [head])),
    ]),
    lanes,
  );
  const { level, measure } = useTileLevel(svg, drawing.width);
  const places = piecePlaces(map, cells, board, level);
  const moverCentre = mover && pawnCentre(places, mover.id);
  const glideFromDrop = useGlides(svg, board, places);
  // A drop on a location whose cost to enter the investigators pay as a group asks who pays, as
  // the location details' move does.
  const { dialog: enterPayment, pay: payToEnter } = useCluePayment(board);
  const onPawnOf = (investigator: InvestigatorId, point: Point) => {
    const centre = pawnCentre(places, investigator);
    return centre !== undefined && onPawn(centre, point);
  };
  // The tile being repositioned drags anywhere: it lands in the nearest free cell (`dropCell`),
  // kept clear of the other tiles, the lanes and empty space, which a moved location can't enter.
  const landing = (id: InstanceId, point: Point, from: Point): GridCell | undefined => {
    const cell = cells[id];
    if (!cell) return undefined;
    const origin = tileOrigin(cell);
    const others = Object.entries(cells).flatMap(([other, at]) => (other === id ? [] : [at]));
    const at = dropCell(
      { x: origin.x + point.x - from.x, y: origin.y + point.y - from.y },
      others,
      [...lanes.flatMap(({ head, slot }) => [head, slot]), ...map.emptySpace],
    );
    return at && (at.column !== cell.column || at.row !== cell.row) ? at : undefined;
  };
  const tileDrag = usePieceDrag<InstanceId>(
    svg,
    (id, point, _client, from) => {
      const at = landing(id, point, from);
      if (at) onPickPlace?.(map.id, { kind: 'cell', at });
    },
    // A tap on the tile being moved is no drop: the players pick a place by dragging or tapping one.
    () => true,
  );
  const landingCell =
    tileDrag.dragged && landing(tileDrag.dragged.piece, tileDrag.dragged.at, tileDrag.dragged.from);
  const drag = usePieceDrag<DraggedPiece>(
    svg,
    (piece, point, client) => {
      if ('clue' in piece && overTokenPool(client)) {
        void actions.perform(removeTokens(piece.from, 'clue', 1));
        return;
      }
      if ('clue' in piece) {
        // The panel first: a pawn panned out of sight still maps to the screen beside the map.
        const taker =
          investigatorAt(client) ??
          board.investigatorsAt(piece.from).find(({ id }) => onPawnOf(id, point))?.id;
        if (taker) void actions.perform(takeOneClue(piece.from, taker));
        return;
      }
      if ('enemyDamage' in piece) {
        if (overTokenPool(client)) void actions.perform(healEnemy(piece.enemyDamage.id, 1));
        return;
      }
      if ('token' in piece) {
        const from = 'onEnemy' in piece ? piece.onEnemy.id : piece.from;
        // A tile panned out from under the pointer still maps to the drawing's point.
        const tile = tileAt(cells, point);
        const target = overTokenPool(client)
          ? 'pool'
          : (tokenTargetAt(client) ?? (tile && { card: tile }));
        const effect = target && dropFromCard(piece.token, from, target);
        if (effect) void actions.perform(effect);
        return;
      }
      if ('enemy' in piece && moverCentre && onPawn(moverCentre, point)) {
        void actions.engage(piece.enemy.id);
        return;
      }
      const to = tileAt(cells, point);
      if (to === undefined || to === piece.from) return;
      const refused =
        'investigator' in piece ? moveAnywayReason(board, piece.investigator.id, to) : undefined;
      if (refused && 'investigator' in piece) {
        setAnyway({ investigator: piece.investigator.id, to, reason: refused });
        return;
      }
      glideFromDrop({
        piece:
          'enemy' in piece ? { enemy: piece.enemy.id } : { investigator: piece.investigator.id },
        at: point,
        to,
      });
      if ('enemy' in piece) void actions.perform(moveEnemyTo(piece.enemy.id, to));
      else {
        const investigator = piece.investigator.id;
        const cost = board.actionCost(investigator, 'move', { to });
        payToEnter(
          board.enterCost(to),
          to,
          (spend) =>
            void actions
              .move(to, 'action', spend)
              .then(() => onDragMove?.({ investigator, to, actions: cost, spend })),
        );
      }
    },
    (piece, event) => {
      const enemy = enemyOf(piece);
      if (!enemy) return false;
      if (stepping) tapEnemy(enemy.id, event.currentTarget, event.timeStamp);
      else setEnemyFor(enemy.id);
      return true;
    },
  );
  const enemiesHere = Object.values(map.enemies).flat();
  const tappedEnemy = enemiesHere.find(({ id }) => id === enemyFor);
  // Gone once defeated, or moved off this map, which closes its bubble.
  const bubbleEnemy = onPick ? undefined : enemiesHere.find(({ id }) => id === enemyBubble?.enemy);
  const detailsLocation = map.locations.find(({ id }) => id === detailsFor);
  // Kept open while its own step is queued, its buttons off, so it doesn't flicker on each tap.
  const bubbleLocation = onPick
    ? undefined
    : map.locations.find(({ id }) => id === bubble?.location);
  const draggable = (piece: TilePiece) =>
    !busy && ('investigator' in piece ? piece.investigator.id === mover?.id : true);
  const hereOnTurn = map.locations.find(({ id }) =>
    board.investigatorsAt(id).some((investigator) => investigator.id === board.turn),
  )?.id;
  return (
    <figure aria-labelledby={captionId}>
      <figcaption id={captionId}>{map.name}</figcaption>
      {/*
        The library joins each exclusion to its wrapper class as both `X` and `.X`, so an entry
        must stay a valid selector after a leading dot: a bare attribute selector would not be,
        and would stop every pan. Draggable pieces and the details buttons start no pan.
      */}
      <TransformWrapper
        maxScale={MAX_ZOOM}
        panning={{ excluded: ['g[data-drag]', 'g[role="button"]'] }}
        doubleClick={{ excluded: ['g[data-location]'] }}
        onTransform={measure}
      >
        <ZoomControls />
        {phone && hasLanes && <FollowLane lane={follow && laneId(follow)} />}
        <TransformComponent>
          {/* The stylesheet shrinks it to the area, so these are only the largest the fit grows. */}
          <svg
            ref={svg}
            viewBox={viewBoxOf(drawing)}
            width={drawing.width * MAX_FIT}
            height={drawing.height * MAX_FIT}
            data-level={level}
          >
            <TileLevelContext value={level}>
              <defs>
                <marker
                  id={arrowId}
                  viewBox="0 0 10 10"
                  refX="10"
                  refY="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" />
                </marker>
                <CardPatterns />
              </defs>
              {map.emptySpace.map((cell) => (
                <EmptySpaceTile
                  key={`${cell.column}:${cell.row}`}
                  cell={cell}
                  label={t('map.emptySpace')}
                />
              ))}
              {lanes.flatMap((lane) => {
                const owner = owners.find(({ id }) => id === lane.investigator);
                return owner
                  ? [
                      <MapLane
                        key={lane.investigator}
                        id={laneId(lane.investigator)}
                        lane={lane}
                        owner={owner}
                        blockedFor={blockedFor(lane) ? mover : undefined}
                        onPick={
                          laneSlots && owner.status === 'active'
                            ? () => onPickPlace?.(map.id, { kind: 'lane', inFrontOf: owner.id })
                            : undefined
                        }
                      />,
                    ]
                  : [];
              })}
              {map.connections.map((edge) => (
                <Connection
                  key={`${edge.from}-${edge.to}`}
                  edge={edge}
                  barred={board.barriersBetween(edge.from, edge.to) > 0}
                  map={map}
                  cells={cells}
                  arrowId={arrowId}
                />
              ))}
              {map.locations.flatMap((location) => {
                const cell = cells[location.id];
                const dragging =
                  tileDrag.dragged?.piece === location.id ? tileDrag.dragged : undefined;
                const origin = cell && tileOrigin(cell);
                const tile = cell && origin && (
                  <LocationTile
                    key={location.id}
                    location={location}
                    attached={board.cardsIn({ kind: 'attachedTo', hostId: location.id })}
                    remindersOn={(holder) => board.remindersOn(holder)}
                    page={board.cardFace(location.id)}
                    enemies={map.enemies[location.id] ?? []}
                    investigators={board.investigatorsAt(location.id)}
                    vehicles={board.vehiclesAt(location.id)}
                    onOpenVehicle={(vehicle) =>
                      setVehicleOpen({ location: location.id, vehicle: vehicle.card.id })
                    }
                    lying={board.cardsLyingAt(location.id)}
                    tokensOn={(card) => board.tokensOn(card)}
                    {...(stepping && {
                      onTapLying: (card, token, timeStamp) => tapLying(card.id, token, timeStamp),
                    })}
                    turnOrder={board}
                    pickable={onPick !== undefined && (pickable?.includes(location.id) ?? true)}
                    here={hereOnTurn === location.id}
                    turn={tileTurn(location.id)}
                    onOpen={() => {
                      // A tile is no place to put a location, so a tap on it waits for one.
                      if (!onPickPlace) (onPick ?? onOpenLocation ?? setDetailsFor)(location.id);
                    }}
                    onDoubleTap={
                      stepping
                        ? (anchor) => setBubble({ location: location.id, anchor })
                        : undefined
                    }
                    // The tile being moved drags as a whole, so its pieces stay put until it lands.
                    dragOf={(piece) =>
                      moving !== location.id && draggable(piece)
                        ? drag.handlers({ ...piece, from: location.id })
                        : undefined
                    }
                    x={origin.x + (dragging ? dragging.at.x - dragging.from.x : 0)}
                    y={origin.y + (dragging ? dragging.at.y - dragging.from.y : 0)}
                  />
                );
                if (!tile) return [];
                return moving === location.id && placesHere
                  ? [
                      <g key={location.id} data-drag="tile" {...tileDrag.handlers(location.id)}>
                        {tile}
                      </g>,
                    ]
                  : [tile];
              })}
              {map.connections.map((edge) => {
                const count = board.barriersBetween(edge.from, edge.to);
                return count > 0 ? (
                  <Barriers
                    key={`${edge.from}-${edge.to}`}
                    edge={edge}
                    count={count}
                    map={map}
                    cells={cells}
                  />
                ) : null;
              })}
              {landingCell && (
                <g
                  data-landing
                  aria-hidden="true"
                  transform={`translate(${tileOrigin(landingCell).x} ${tileOrigin(landingCell).y})`}
                >
                  <rect width={TILE.width} height={TILE.height} />
                </g>
              )}
              {free.map((place) => (
                <FreePlaceTile
                  key={`${place.cell.column}:${place.cell.row}`}
                  cell={place.cell}
                  label={t(`map.freePlace.${place.side}`, { location: place.beside })}
                  onPick={() => onPickPlace?.(map.id, { kind: 'cell', at: place.cell })}
                />
              ))}
              {lit.map((place) => (
                <FreePlaceTile
                  key={place.option}
                  cell={place.at}
                  label={place.label}
                  chip={place.label}
                  priced={place.priced}
                  onPick={() => answerPlaces?.onPick(place.option)}
                />
              ))}
              {lanes.filter(blockedFor).map((lane) => (
                <LaneShade key={lane.investigator} lane={lane} />
              ))}
              {/* Drawn last, so the dragged piece passes over the tiles rather than under them. */}
              {drag.dragged && !isToken(drag.dragged.piece) && (
                <Ghost piece={drag.dragged.piece} at={drag.dragged.at} board={board} />
              )}
            </TileLevelContext>
          </svg>
        </TransformComponent>
      </TransformWrapper>
      {drag.dragged && isToken(drag.dragged.piece) && (
        <TokenGhost kind={tokenKind(drag.dragged.piece)} at={drag.dragged.client} />
      )}
      {detailsLocation && (
        <LocationDetails
          board={board}
          location={detailsLocation}
          onClose={() => setDetailsFor(undefined)}
        />
      )}
      {vehicleOpen && (
        <VehicleDetails board={board} {...vehicleOpen} onClose={() => setVehicleOpen(undefined)} />
      )}
      {bubbleLocation && bubble && (
        <LocationBubble
          location={bubbleLocation}
          tokens={board.tokensOn(bubbleLocation.id)}
          scenarioTokens={board.scenarioTokens}
          anchor={bubble.anchor}
          onClose={() => setBubble(undefined)}
        />
      )}
      {bubbleEnemy && enemyBubble && (
        <EnemyBubble
          enemy={bubbleEnemy}
          code={board.cardFace(bubbleEnemy.id).code}
          tokens={board.tokensOn(bubbleEnemy.id)}
          anchor={enemyBubble.anchor}
          onClose={() => setEnemyBubble(undefined)}
        />
      )}
      {tappedEnemy && (
        <EnemyDetails board={board} enemy={tappedEnemy} onClose={() => setEnemyFor(undefined)} />
      )}
      {lyingBubble && stepping && board.placeOf(lyingBubble.card).kind === 'atLocation' && (
        <TokenBubble
          card={lyingBubble.card}
          title={board.cardFace(lyingBubble.card).name}
          tokens={board.tokensOn(lyingBubble.card)}
          usual={LYING_CARD_TOKENS}
          anchor={lyingBubble.anchor}
          onClose={() => setLyingBubble(undefined)}
        />
      )}
      {lyingOpen && (
        <AttachedCardZoom
          board={board}
          card={board.cardFace(lyingOpen)}
          onClose={() => setLyingOpen(undefined)}
        />
      )}
      {enterPayment}
      {anyway && (
        <MoveAnywayDialog
          board={board}
          investigator={anyway.investigator}
          to={anyway.to}
          reason={anyway.reason}
          onClose={() => setAnyway(undefined)}
        />
      )}
    </figure>
  );
}

/** `box` grown to hold the lanes' frames, which reach `LANE_PADDING` past their tiles. */
function withLanes(box: Box, lanes: readonly Lane[]): Box {
  if (lanes.length === 0) return box;
  return { ...box, height: box.height + LANE_PADDING };
}

/** The enemy a piece is or sits on (one of its token badges), whose details a tap on it opens. */
function enemyOf(piece: TilePiece): MapEnemyView | undefined {
  if ('enemy' in piece) return piece.enemy;
  if ('onEnemy' in piece) return piece.onEnemy;
  if ('enemyDamage' in piece) return piece.enemyDamage;
  return undefined;
}

/** Which token a dragged token piece shows over the page (`TokenGhost`). */
function tokenKind(
  piece: Exclude<TilePiece, { investigator: unknown } | { enemy: unknown }>,
): GameTokenKind {
  if ('clue' in piece) return 'clue';
  if ('enemyDamage' in piece) return 'damage';
  return piece.token;
}

/** A token piece, which follows the pointer over the whole page (`TokenGhost`) rather than the map. */
function isToken(
  piece: TilePiece,
): piece is Exclude<TilePiece, { investigator: unknown } | { enemy: unknown }> {
  return !('investigator' in piece || 'enemy' in piece);
}

/** The copy of a dragged piece that follows the pointer, centred on `at`. */
function Ghost({
  piece,
  at,
  board,
}: {
  piece: Extract<TilePiece, { investigator: unknown } | { enemy: unknown }>;
  at: Point;
  board: BoardView;
}) {
  return 'enemy' in piece ? (
    <EnemyToken
      enemy={piece.enemy}
      investigators={board.investigators}
      centre={at}
      reminders={board.remindersOn({ card: piece.enemy.id }).length}
      ghost
    />
  ) : (
    <Pawn
      investigator={piece.investigator}
      centre={at}
      lead={board.lead === piece.investigator.id}
      onTurn={board.turn === piece.investigator.id}
      ghost
    />
  );
}

/** Where the pawn of `investigator` stands among the map's `places`, in the drawing's coordinates. */
function pawnCentre(
  places: readonly PiecePlace[],
  investigator: InvestigatorId,
): Point | undefined {
  return places.find(({ piece }) => 'investigator' in piece && piece.investigator === investigator)
    ?.centre;
}

/**
 * Brings the lane of `investigator` into view (MC8.21c), zoomed to fit, whenever the players swipe
 * to another investigator's panel or the turn passes to them, so the locations in front of the
 * investigator shown below the map are on screen with their sheet. The first investigator shown
 * leaves the map fitted whole, as it starts, and an investigator without a lane moves nothing.
 * `lane` is the element id of the lane's group (`MapLane.id`), which the library looks up.
 */
function FollowLane({ lane }: { lane: string | undefined }) {
  const { zoomToElement } = useControls();
  const followed = useRef(lane);
  useEffect(() => {
    const before = followed.current;
    followed.current = lane;
    // The bar reports its first investigator only after the map's first render.
    if (lane && before && lane !== before) void zoomToElement(lane);
  }, [lane, zoomToElement]);
  return null;
}

/**
 * The zoom buttons of the map whose `TransformWrapper` they sit in: icons named for screen
 * readers, small so they float over the map instead of taking a row of it.
 */
function ZoomControls() {
  const { t } = useTranslation();
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div role="toolbar" aria-label={t('map.zoom')}>
      <button
        type="button"
        data-icon="zoom_in"
        aria-label={t('map.zoomIn')}
        onClick={() => zoomIn()}
      />
      <button
        type="button"
        data-icon="zoom_out"
        aria-label={t('map.zoomOut')}
        onClick={() => zoomOut()}
      />
      <button
        type="button"
        data-icon="fit"
        aria-label={t('map.fit')}
        onClick={() => resetTransform()}
      />
    </div>
  );
}

/**
 * One connection as a red string from photograph to photograph, sagging a little (`stringPath`), with
 * an arrowhead at the target of a one-way connection. It is named after its locations, so the map's
 * graph reads out as well as it shows. A string with barriers on it (In Too Deep) is dashed (`data-barred`), as no
 * investigator crosses it; their token is `Barriers`.
 */
function Connection({
  edge: { from, to, oneWay },
  barred,
  map,
  cells,
  arrowId,
}: {
  edge: Edge;
  barred: boolean;
  map: MapView;
  cells: Record<InstanceId, GridCell>;
  arrowId: string;
}) {
  const { t } = useTranslation();
  const fromCell = cells[from];
  const toCell = cells[to];
  if (!fromCell || !toCell) return null;
  const names = { from: nameOf(map, from), to: nameOf(map, to) };
  const path = stringPath(fromCell, toCell, { toEdge: oneWay });
  return (
    <g
      role="img"
      aria-label={oneWay ? t('map.oneWay', names) : t('map.connection', names)}
      data-string=""
      data-barred={barred || undefined}
    >
      <path data-part="string" d={path} markerEnd={oneWay ? `url(#${arrowId})` : undefined} />
      <path data-part="twist" d={path} />
    </g>
  );
}

/**
 * The barriers on a connection (In Too Deep, `BoardView.barriersBetween`) as one resource token
 * with their count on its line (`barrierCentre`), as the guide has a resource token stand for each
 * barrier between two locations. Drawn over the tiles, which the token reaches into.
 */
function Barriers({
  edge: { from, to },
  count,
  map,
  cells,
}: {
  edge: Edge;
  count: number;
  map: MapView;
  cells: Record<InstanceId, GridCell>;
}) {
  const { t } = useTranslation();
  const fromCell = cells[from];
  const toCell = cells[to];
  if (!fromCell || !toCell) return null;
  return (
    <CountCircle
      kind="resource"
      value={count}
      label={t('map.barriers', { from: nameOf(map, from), to: nameOf(map, to), count })}
      centre={barrierCentre(connectionEnds(fromCell, toCell))}
      radius={BARRIER_RADIUS}
    />
  );
}

function nameOf(map: MapView, id: InstanceId): string {
  return map.locations.find((location) => location.id === id)?.name ?? id;
}
