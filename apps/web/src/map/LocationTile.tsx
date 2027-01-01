import {
  useContext,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { range } from '@arkham/util';
import type {
  CardFaceView,
  CardTokens,
  InstanceId,
  InvestigatorView,
  LocationSymbol,
  LocationView,
  MapEnemyView,
  VehicleView,
  PrintedActionView,
  WordedReminder,
} from '@arkham/engine';
import { LOCATION_ART } from '../catalog/cardArt';
import {
  CountCircle,
  RisingDelta,
  SCAN_TO_TILE,
  TILE_PER_SCAN,
  ArtWindow,
} from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { plainCardText } from '../catalog/cardText';
import { cardActionCaption } from '../screens/ActionRow';
import { useCountChange } from '../screens/countChange';
import { useDoubleTap } from '../screens/useDoubleTap';
import { heldTokens, type GameTokenKind } from '../tokens/GameToken';
import { keyName } from '../tokens/keyName';
import { SvgKey } from '../tokens/SvgKey';
import { FloodWater } from './FloodWater';
import { LOCATION_FACE, PhotoCaption, Pin } from './cardOrnament';
import { HostChanges, TriggerChip } from './HostChanges';
import { connectionGlyph } from './connectionSymbol';
import {
  ART_WINDOW,
  CONTENT,
  isTap,
  piecesOnTile,
  footTokenCentre,
  MAP_STRIPS,
  stripsBox,
  PILLS_BOX,
  NEAR_TILE,
  TILE,
  type Point,
} from './mapLayout';
import type { DragHandlers } from './usePieceDrag';
import { shrinkAround, useShrinkToFit } from './useShrinkToFit';
import { StoryAssetToken } from './StoryAssetToken';
import { EnemyToken } from './EnemyToken';
import { LocationCardText } from './LocationCardText';
import { type TurnOrder, Pawn } from './Pawn';
import { VehicleToken } from './VehicleToken';
import { TileLevelContext } from './tile_level';
import { reminderWords } from '../screens/reminder_words';

/**
 * What the players may drag off a tile: a piece standing on it (an investigator's pawn or an
 * enemy), one of the clues on `location` (M3.11c), which a drop on a pawn there discovers, any
 * other token on `location` (its doom and the kinds in `otherTokens`) or on an enemy there
 * (`onEnemy`: its doom and other kinds, MH.1d), which a drop moves to another card or gives back
 * to the token pool, or an enemy's damage (`enemyDamage`), which a drop on the pool heals.
 */
export type TilePiece =
  | { investigator: InvestigatorView }
  | { enemy: MapEnemyView }
  | { clue: LocationView }
  | { token: GameTokenKind; onLocation: LocationView }
  | { token: GameTokenKind; onEnemy: MapEnemyView }
  | { enemyDamage: MapEnemyView };

/**
 * One location as an instant photograph at (`x`, `y`) (ML.1), pinned to the table a little askew
 * (`turn`, in degrees): its white paper, the art area with the pattern of the side the location
 * shows (revealed or not), and over it the face in face units (`data-face`, `LOCATION_FACE`): the
 * strip of paper at the foot (`PhotoCaption`) with the name written on it by hand, and the pin
 * (`Pin`). When the side has a picture
 * (`LocationView.image`), its art shows once it has loaded (`data-picture`), cut out of the card
 * into the art window (`ART_WINDOW`, the nested `svg`) in every card theme, since the tile has no
 * room for the whole portrait card. On the face lies what the game tracks: once revealed the
 * shroud (with what attachments add, and a badge with the change from the printed one) in the
 * lower left corner and a clue token with the clues left in the lower right one (`CountCircle`),
 * before that a question mark in the shroud's place (`Unrevealed`),
 * and its doom and any other token a
 * card placed on it (horror from Curtain Call: `otherTokens`, MH.1a) along the art's foot,
 * then its keys as the chaos tokens they are (`LocationView.keys`, MC8.12b); over the face its actions, forced effects and reminders as pills at the art's
 * top (`LocationPills`, ML.3); a strip per attached card tucked under its foot (`AttachedStrips`,
 * ML.4); then each vehicle there as a plate down the left edge carrying the pawns of those in it
 * (`VehicleToken`, MC7.10b), and a pawn per other investigator there, each with the enemies
 * engaged with them beside it, and a round token per other enemy at it down the right edge, clear
 * of the shroud and clue discs (`piecesOnTile`).
 * The tile `here`, where the investigator whose turn it is stands, is framed in gold and glows.
 * `enemies` and `investigators` are the open game's pieces at this location, and `turnOrder`
 * says whose pawns carry the lead and turn markers; `dragOf` gives the drag handlers of each
 * piece that can be dragged now. A tap on the tile, or its details button in
 * the top right corner, calls `onOpen`; a press that moves further (`isTap`: a pan, a piece
 * dragged) is no tap. Without `onOpen` (the card in the location details and the location mode) it
 * has no details button. With `onDoubleTap` a double tap on the tile calls it with the tile instead
 * (`useDoubleTap`, the bubble of its tokens), so a single tap opens the details only once no second
 * one came. `onRead`, in place of `onOpen` where the tile is the location's card (the phone's
 * location mode), is what a single tap does there: it opens the card full screen to read. It has
 * no button, since the sheet under the card already prints the card's text for the keyboard.
 */
export function LocationTile({
  location,
  enemies,
  investigators,
  vehicles = [],
  onOpenVehicle,
  lying,
  tokensOn,
  onTapLying,
  turnOrder,
  attached,
  remindersOn,
  stripActions,
  page,
  dragOf,
  onOpen,
  onRead,
  onDoubleTap,
  pickable = false,
  here = false,
  turn = 0,
  x,
  y,
}: {
  location: LocationView;
  /** The cards attached to the location (`BoardView.cardsIn`), each named on a strip. */
  attached: readonly CardFaceView[];
  /**
   * The reminders on a card (`BoardView.remindersOn`): the location's each a slip above the cards'
   * (MH.4d), an enemy's a bookmark on its token (MH.4d3).
   */
  remindersOn: (holder: { card: InstanceId }) => readonly WordedReminder[];
  /** What a tap on a strip does where the tile is the location's card (`AttachedStrips`). */
  stripActions?: StripActions;
  /**
   * The location's card on the map, whose text the page in the tile's lower part prints at the
   * near level, where the tile lays itself out like the card (`NEAR_TILE`). The tile draws the
   * page at every level and the stylesheet shows it only at the near one, so it can fade in and
   * out as the map zooms rather than appear at once.
   */
  page?: CardFaceView;
  enemies: readonly MapEnemyView[];
  investigators: readonly InvestigatorView[];
  /** The vehicles at the location (`BoardView.vehiclesAt`), each a plate carrying its passengers' pawns. */
  vehicles?: readonly VehicleView[];
  /** Opens a vehicle's details, where the investigators get in and out; without it the plate is no button. */
  onOpenVehicle?: (vehicle: VehicleView) => void;
  /** The story assets lying at the location (`BoardView.cardsLyingAt`), each a token (`StoryAssetToken`). */
  lying?: readonly CardFaceView[];
  /** The tokens on a lying card, its token's badges (`BoardView.tokensOn`). */
  tokensOn?: (card: InstanceId) => CardTokens;
  /** A tap on a lying card's token, with the token and its time; without it the token is no button. */
  onTapLying?: (card: CardFaceView, token: Element, timeStamp: number) => void;
  turnOrder: TurnOrder;
  dragOf: (piece: TilePiece) => DragHandlers | undefined;
  onOpen?: () => void;
  onRead?: () => void;
  onDoubleTap?: (tile: SVGGElement) => void;
  /** Lit as a location the players may pick now (`MapBoard`'s `pickable`). */
  pickable?: boolean;
  /** Whether the investigator whose turn it is stands here. */
  here?: boolean;
  /** How far the photograph is turned, in degrees (`tileTurn`). */
  turn?: number;
  x: number;
  y: number;
}) {
  const { t } = useTranslation();
  const picture = useCardPicture(location.image);
  const footTokens: { kind: GameTokenKind; count: number }[] = [
    ...(location.doom ? [{ kind: 'doom' as const, count: location.doom }] : []),
    ...heldTokens(location.otherTokens).map(([kind, count]) => ({ kind, count })),
  ];
  // At the far level the discs grow around their centres, in the drawing rather than the
  // stylesheet, so a count's pulse (`data-changed`) still scales them from their grown size.
  const level = useContext(TileLevelContext);
  const far = level === 'far';
  // On the map the near level's page can't hang below the tile, where the next row lies, so the
  // tile lays itself out like the card within its own size: the caption rises onto the page.
  const near = level === 'near';
  const pieces = piecesOnTile(investigators, enemies, vehicles, {
    near,
    ...(lying && { cards: lying }),
  });
  const raised = near ? `translate(0 ${-NEAR_TILE.captionLift})` : undefined;
  const grown = (centre: Point) =>
    far ? shrinkAround(centre, LOCATION_FACE.farDiscScale) : undefined;
  const pressedAt = useRef<Point>(undefined);
  const onTap = onOpen ?? onRead;
  const tap = useDoubleTap<SVGGElement>((tile) => onDoubleTap?.(tile), onTap);
  const onPointerDown = (event: PointerEvent<SVGGElement>) => {
    pressedAt.current = { x: event.clientX, y: event.clientY };
  };
  const onClick = (event: MouseEvent<SVGGElement>) => {
    const from = pressedAt.current;
    pressedAt.current = undefined;
    if (from && !isTap(from, { x: event.clientX, y: event.clientY })) return;
    if (onDoubleTap) tap(event);
    else onTap?.();
  };

  return (
    <g
      role="group"
      aria-label={location.name}
      data-card="location"
      data-location={location.id}
      data-side={location.revealed ? 'revealed' : 'unrevealed'}
      data-picture={picture?.shown ? 'shown' : undefined}
      data-pickable={pickable || undefined}
      data-here={here || undefined}
      transform={`translate(${x} ${y})${turn === 0 ? '' : ` rotate(${turn} ${TILE.width / 2} ${TILE.height / 2})`}`}
      onPointerDown={onTap || onDoubleTap ? onPointerDown : undefined}
      onClick={onTap || onDoubleTap ? onClick : undefined}
    >
      <AttachedStrips cards={attached} {...(stripActions ? { actions: stripActions } : {})} />
      <rect width={TILE.width} height={TILE.height} />
      <rect {...ART_WINDOW} />
      {picture && <ArtWindow picture={picture} area={LOCATION_ART} box={ART_WINDOW} />}
      {location.flood && <FloodWater level={location.flood} />}
      {page && <NearPage card={page} location={location} />}
      <g data-face="" transform={SCAN_TO_TILE}>
        <PhotoCaption captionLift={near ? NEAR_TILE.captionLift : 0} />
        <g transform={raised}>
          <NameBand location={location} />
        </g>
        <Pin />
      </g>
      {/* Under the discs, which lie on a plate that passes them at the near level (`piecesOnTile`). */}
      {pieces.map(
        (piece) =>
          'vehicle' in piece && (
            <VehicleToken
              key={piece.vehicle.card.id}
              vehicle={piece.vehicle}
              investigators={investigators}
              centre={piece.centre}
              hullEnd={piece.hullEnd}
              onOpen={onOpenVehicle && (() => onOpenVehicle(piece.vehicle))}
            />
          ),
      )}
      <g data-face="" transform={SCAN_TO_TILE}>
        {!location.revealed && (
          <g transform={raised}>
            <g transform={grown(LOCATION_FACE.shroud)}>
              <Unrevealed />
            </g>
          </g>
        )}
        {location.revealed && (
          <g transform={raised}>
            <g transform={grown(LOCATION_FACE.shroud)}>
              <Shroud
                value={location.shroud}
                printed={location.printedShroud}
                centre={LOCATION_FACE.shroud}
                radius={LOCATION_FACE.disc.radius}
              />
            </g>
            <g transform={grown(LOCATION_FACE.clues)}>
              <Clues
                location={location}
                drag={location.clues > 0 ? dragOf({ clue: location }) : undefined}
              />
            </g>
          </g>
        )}
        <g transform={raised}>
          {footTokens.map(({ kind, count }, i) => {
            const centre = footTokenCentre(i);
            return (
              <g key={kind} transform={grown(centre)}>
                <Grip
                  drag={dragOf({ token: kind, onLocation: location })}
                  kind={kind}
                  centre={centre}
                >
                  <CountCircle
                    kind={kind}
                    value={count}
                    label={
                      kind === 'doom'
                        ? t('map.doom', { count })
                        : t(`tokens.${kind}.count`, { count })
                    }
                    centre={centre}
                    radius={LOCATION_FACE.tokens.radius}
                  />
                </Grip>
              </g>
            );
          })}
          {(location.keys ?? []).map((key, i) => {
            const centre = footTokenCentre(footTokens.length + i);
            const faceDown = location.faceDownKeys?.includes(key) ?? false;
            return (
              <g
                key={key}
                role="img"
                aria-label={keyName(key, t, faceDown)}
                transform={grown(centre)}
              >
                <SvgKey
                  token={key}
                  faceDown={faceDown}
                  centre={centre}
                  radius={LOCATION_FACE.tokens.radius}
                />
              </g>
            );
          })}
        </g>
      </g>
      {location.symbol && <ConnectionSymbol symbol={location.symbol} />}
      {onOpen && <DetailsButton location={location} onOpen={onOpen} />}
      <LocationPills location={location} reminders={remindersOn({ card: location.id })} />
      {pieces.map((piece) =>
        'vehicle' in piece ? null : 'card' in piece ? (
          <StoryAssetToken
            key={piece.card.id}
            card={piece.card}
            tokens={tokensOn?.(piece.card.id) ?? {}}
            centre={piece.centre}
            {...(onTapLying && {
              onTap: (token: Element, timeStamp: number) =>
                onTapLying(piece.card, token, timeStamp),
            })}
          />
        ) : 'investigator' in piece ? (
          <Pawn
            key={piece.investigator.id}
            investigator={piece.investigator}
            centre={piece.centre}
            lead={turnOrder.lead === piece.investigator.id}
            onTurn={turnOrder.turn === piece.investigator.id}
            drag={dragOf({ investigator: piece.investigator })}
          />
        ) : (
          <EnemyToken
            key={piece.enemy.id}
            enemy={piece.enemy}
            investigators={investigators}
            centre={piece.centre}
            reminders={remindersOn({ card: piece.enemy.id }).length}
            engaged={piece.engaged}
            drag={dragOf({ enemy: piece.enemy })}
            tokenDrag={(kind) => dragOf({ token: kind, onEnemy: piece.enemy })}
            damageDrag={piece.enemy.damage ? dragOf({ enemyDamage: piece.enemy }) : undefined}
          />
        ),
      )}
    </g>
  );
}

/**
 * The location's name, in face units, written by hand on the strip at the photograph's foot and
 * shrunk to fit it when it is long, so it never reaches the shroud and clue discs.
 */
function NameBand({ location }: { location: LocationView }) {
  const name = useRef<SVGTextElement>(null);
  const { x, y, width } = LOCATION_FACE.name;
  const far = useContext(TileLevelContext) === 'far';
  const { farName } = LOCATION_FACE;
  const grow = far ? farName.scale : 1;
  const scale = grow * useShrinkToFit(name, far ? farName.width / grow : width, location.name);
  return (
    <text ref={name} data-part="name" x={x} y={y} transform={shrinkAround({ x, y }, scale)}>
      {location.name}
    </text>
  );
}

/**
 * The mark of a location nobody has entered yet, in the shroud's place, which that side of the card
 * doesn't print: a question mark on a faint disc.
 */
function Unrevealed() {
  const { t } = useTranslation();
  const { x, y } = LOCATION_FACE.shroud;
  return (
    <g role="img" aria-label={t('map.unrevealed')} data-token="unrevealed">
      <circle cx={x} cy={y} r={LOCATION_FACE.disc.radius} />
      <text x={x} y={y}>
        ?
      </text>
    </g>
  );
}

/**
 * The clues left on `location`: a clue token in the lower right corner, where the card prints its
 * clue value, with the count in its disc (`CountCircle`), so one token says what is left to find.
 * With `drag` a clue can be dragged off it (`Grip`).
 */
function Clues({ location, drag }: { location: LocationView; drag: DragHandlers | undefined }) {
  const { t } = useTranslation();
  const count = (
    <CountCircle
      kind="clue"
      value={location.clues}
      label={t('map.clues', { count: location.clues })}
      centre={LOCATION_FACE.clues}
      radius={LOCATION_FACE.disc.radius}
    />
  );
  return (
    <Grip drag={drag} kind="clue" centre={LOCATION_FACE.clues}>
      {count}
    </Grip>
  );
}

/**
 * A token (`children`) a player can drag off the tile with `drag` (`data-drag` with its `kind`): a
 * pawn-sized circle around it at `centre`, in face units, takes the press, so a finger can pick a
 * small token up. Without `drag` only the token shows.
 */
function Grip({
  drag,
  kind,
  centre: { x, y },
  children,
}: {
  drag: DragHandlers | undefined;
  kind: GameTokenKind;
  centre: Point;
  children: ReactNode;
}) {
  if (!drag) return children;
  return (
    <g data-drag={kind} {...drag}>
      <circle data-part="grip" cx={x} cy={y} r={CONTENT.pawnRadius / TILE_PER_SCAN} />
      {children}
    </g>
  );
}

/**
 * The location's shroud, a disc with its number on the face, centred on `centre`, in face units
 * on the tile and in scan units on the portrait card (`LocationCard`), `radius` large.
 * When the cards in play change it from the `printed` one (Obscuring Fog: +2), the disc shows the
 * printed number struck and the shroud now beside it, red when it is harder to investigate and
 * green when easier (the drawing's `ChangedNumber`); assistive technology reads both. A change of the value plays its
 * effect (`RisingDelta`).
 */
export function Shroud({
  value,
  printed,
  centre: { x, y },
  radius,
}: {
  value: number;
  printed: number;
  centre: Point;
  radius: number;
}) {
  const { t } = useTranslation();
  const change = useCountChange(value);
  const modified = value - printed;
  const struck = { x: x - radius * SHROUD_PRINTED_OFFSET, half: radius * SHROUD_STRIKE_HALF };
  return (
    <g
      key={change?.key}
      role="img"
      aria-label={
        modified === 0
          ? t('map.shroud', { shroud: value })
          : t('map.shroudChanged', { shroud: value, printed })
      }
      data-token="shroud"
      data-changed={change && ''}
      data-modified={modified === 0 ? undefined : ''}
    >
      <circle cx={x} cy={y} r={radius} />
      {modified === 0 ? (
        <text x={x} y={y}>
          {value}
        </text>
      ) : (
        <>
          <g data-part="printed">
            <text x={struck.x} y={y}>
              {printed}
            </text>
            <line x1={struck.x - struck.half} x2={struck.x + struck.half} y1={y} y2={y} />
          </g>
          <text
            x={x + radius * SHROUD_NOW_OFFSET}
            y={y}
            data-change={modified < 0 ? 'helps' : 'hurts'}
          >
            {value}
          </text>
        </>
      )}
      <RisingDelta change={change} x={x} y={y - radius} />
    </g>
  );
}

/** Where a changed shroud's two numbers stand in its disc, in shares of its radius from the centre. */
const SHROUD_PRINTED_OFFSET = 0.5;
const SHROUD_NOW_OFFSET = 0.28;
/** Half the width of the line through the printed shroud, a little wider than its digit. */
const SHROUD_STRIKE_HALF = 0.3;

/**
 * The location's abilities as pills at the top of the art on the right, one line each, so the players see on the map what a location offers or does to them before they move
 * there: each action it prints (`LocationView.printedActions`) as the action symbol for each action
 * it costs, or the free symbol, and its name ("Resign."); each forced or reaction ability a pill can
 * say whole (`LocationView.triggers`) as its glyph chain (`TriggerChip`, the Cellar's forced
 * exclamation mark, entering, then the damage it deals); its Victory n, the one location keyword
 * the app tracks, turned brass with a check once no clues are left (`cleared`), as the points are
 * then earned; then a brass label per reminder the players put on it (MH.4d: "Smoke-filled"),
 * which its details list and remove (`CardReminders`). A pill is no button: a tap on it is the
 * tile's, which opens the details, where the actions are taken. HTML in a `foreignObject`, like the
 * enemy card's text, so a long name wraps.
 */
function LocationPills({
  location,
  reminders,
}: {
  location: LocationView;
  reminders: readonly WordedReminder[];
}) {
  const { t } = useTranslation();
  const { actions, triggers, victory, cleared } = location.revealed
    ? {
        actions: location.printedActions ?? [],
        triggers: location.triggers ?? [],
        victory: location.victory,
        cleared: location.cleared ?? false,
      }
    : { actions: [], triggers: [], victory: undefined, cleared: false };
  if (actions.length + triggers.length + reminders.length === 0 && victory === undefined) {
    return null;
  }
  return (
    <foreignObject {...PILLS_BOX}>
      <ul data-part="pills" aria-label={t('map.abilities')}>
        {actions.map((action, index) => (
          <li key={`action-${index}`} data-type="action">
            <PrintedAction action={action} />
          </li>
        ))}
        {triggers.map((trigger, index) => (
          <li key={`trigger-${index}`} data-type="trigger">
            <TriggerChip trigger={trigger} />
          </li>
        ))}
        {victory !== undefined && (
          <li data-type="keyword" data-cleared={cleared || undefined}>
            <span
              role="img"
              aria-label={t(cleared ? 'map.victoryCleared' : 'map.victory', { points: victory })}
            >
              <span data-symbol="victory" />
              {victory}
              {cleared && <span data-symbol="success" />}
            </span>
          </li>
        )}
        {reminders.map(({ id, ...worded }) => {
          const words = plainCardText(reminderWords(t, worded));
          return (
            <li key={id} data-type="reminder" aria-label={t('reminders.slip', { text: words })}>
              {words}
            </li>
          );
        })}
      </ul>
    </foreignObject>
  );
}

/** A printed action's pill: an action symbol per action it costs, or the free symbol, and its name. */
function PrintedAction({ action }: { action: PrintedActionView }) {
  const { t } = useTranslation();
  const symbol = action.free ? 'free' : 'action';
  const count = action.free ? 1 : (action.actions ?? 1);
  return (
    <>
      {range(count).map((each) => (
        <span key={each} role="img" aria-label={t(`symbol.${symbol}`)} data-symbol={symbol} />
      ))}{' '}
      {t('map.printedAction', { action: cardActionCaption(t, action) })}
    </>
  );
}

/**
 * What the strips under a location's card do in the phone's location mode
 * (`InteractiveLocationCard`): `onOpen` opens an attached card to read and adjust, `onAttach`
 * attaches one the players attached at the table (absent when no player card attaches to a
 * location), both off while `disabled`.
 */
export interface StripActions {
  onOpen: (card: CardFaceView) => void;
  onAttach?: () => void;
  disabled: boolean;
}

/**
 * How many strips the cards attached to a location take (`AttachedStrips`): one per card in the
 * phone's location mode (with `actions`), where the card has room below it, and one more for the +,
 * since a finger finds a + as tall as the strips it already taps; on the map at most `MAP_STRIPS`, so they fit the gap above the next row,
 * the cards past the first folding into the second.
 */
export function attachedStripCount(cards: number, actions?: StripActions): number {
  if (actions) return cards + (actions.onAttach ? 1 : 0);
  return Math.min(cards, MAP_STRIPS);
}

/**
 * The cards attached to the location (ML.4), one strip each tucked under the tile's foot and
 * standing out below it, the first on top, as players tuck attached cards under a location: a
 * bar in the card type's colour, the card's name and a chip for each thing it changes on the
 * location (`HostChanges`), so the players see what lies on the location and what it does without
 * opening it. On the map more than `MAP_STRIPS` cards fold into a last strip that counts the rest
 * ("+2"); a tap on it, like on any strip there, is the tile's and opens its details, which list
 * them all.
 *
 * In the phone's location mode, with `actions`, every card has its strip, a button that opens its
 * card, and a + after the last one attaches a card, so that view needs no fan below the card.
 */
function AttachedStrips({
  cards,
  actions,
}: {
  cards: readonly CardFaceView[];
  actions?: StripActions;
}) {
  const { t } = useTranslation();
  const attach = actions?.onAttach;
  const count = attachedStripCount(cards.length, actions);
  if (count === 0) return null;
  const folded = count < cards.length ? cards.length - (count - 1) : 0;
  const shown = folded > 0 ? cards.slice(0, count - 1) : cards;
  // A strip's tap is its own, never half of the tile's double tap that opens the token bubble.
  return (
    <foreignObject {...stripsBox(count)}>
      <ul data-part="attached" aria-label={t('attached.title')}>
        {shown.map((card) => {
          const strip = (
            <>
              <span data-part="name">{card.name}</span>
              <HostChanges changes={card.hostChanges} />
            </>
          );
          return (
            <li key={card.id} data-type={card.type}>
              {actions ? (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={t('cardZoom.open', { name: card.name })}
                  disabled={actions.disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    actions.onOpen(card);
                  }}
                >
                  {strip}
                </button>
              ) : (
                strip
              )}
            </li>
          );
        })}
        {folded > 0 && (
          <li data-part="more" aria-label={t('attached.more', { count: folded })}>
            <span data-part="name">+{folded}</span>
          </li>
        )}
        {attach && (
          <li data-part="attach">
            <button
              type="button"
              data-icon="add"
              aria-haspopup="dialog"
              aria-label={t('attached.attach')}
              disabled={actions.disabled}
              onClick={(event) => {
                event.stopPropagation();
                attach();
              }}
            />
          </li>
        )}
      </ul>
    </foreignObject>
  );
}

/**
 * The page in the tile's lower part on the map at the near level (`NEAR_TILE`, ML.6b), under the
 * risen caption, as the printed card's lower half: what the card prints (`LocationCardText`).
 */
function NearPage({ card, location }: { card: CardFaceView; location: LocationView }) {
  return (
    <g data-part="page">
      <rect {...NEAR_TILE.page} />
      <foreignObject {...NEAR_TILE.text}>
        <LocationCardText card={card} location={location} />
      </foreignObject>
    </g>
  );
}

/**
 * The location's connection symbol (`LocationView.symbol`) in the tile's top left corner, as on the
 * printed card: a small disc in the symbol's colour with a light glyph, where the card prints it
 * (`CORNER_DISC`) unless a drawing of its own gives it a `centre` (the location mode's
 * neighbours). Named for screen readers, since its shape alone says nothing.
 */
export function ConnectionSymbol({
  symbol,
  centre = CORNER_DISC,
}: {
  symbol: LocationSymbol;
  centre?: Point;
}) {
  const { t } = useTranslation();
  return (
    <g
      role="img"
      aria-label={t('map.connectionSymbol', { symbol: t(`map.symbols.${symbol}`) })}
      data-connection={symbol}
      transform={`translate(${centre.x} ${centre.y})`}
    >
      <circle r={CONNECTION_RADIUS} />
      <path d={connectionGlyph(symbol, CONNECTION_GLYPH_SIZE)} />
    </g>
  );
}

/**
 * Where a tile's top left corner disc sits, the connection symbol, and its details button mirrored
 * in the top right one: on the corner of the art, half over the photograph's border.
 */
const CORNER_DISC: Point = { x: 16, y: 16 };

/** The symbol's disc, larger than the printed one, as it has no name plate round it. */
export const CONNECTION_RADIUS = 9;

/** The glyph's reach from the disc's centre: a third of the disc, like the printed one. */
const CONNECTION_GLYPH_SIZE = CONNECTION_RADIUS / 3;

/**
 * The tile's details button, a round button with an "i" in its top right corner, across the name
 * from the connection symbol, named after the location. It is the keyboard's way to the
 * details, which a tap on the tile also opens, so it shows only under the pointer or the keyboard's
 * focus and leaves the photograph clear. It is an SVG group rather than an HTML button,
 * since it sits inside the drawing, so it takes the keyboard (Enter, Space) itself; its click is
 * the tile's, which opens the details.
 */
function DetailsButton({ location, onOpen }: { location: LocationView; onOpen: () => void }) {
  const { t } = useTranslation();
  const radius = CONNECTION_RADIUS;
  const x = TILE.width - CORNER_DISC.x;
  const y = CORNER_DISC.y;
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onOpen();
  };
  // At once, without the tile's wait for a second tap: the button opens nothing else.
  const onClick = (event: MouseEvent<SVGGElement>) => {
    event.stopPropagation();
    onOpen();
  };
  return (
    <g
      role="button"
      tabIndex={0}
      data-part="details"
      aria-label={t('map.details', { location: location.name })}
      onKeyDown={onKeyDown}
      onClick={onClick}
    >
      <circle cx={x} cy={y} r={radius} />
      <text x={x} y={y}>
        i
      </text>
    </g>
  );
}
