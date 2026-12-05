import {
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
  InvestigatorView,
  LocationSymbol,
  LocationView,
  MapEnemyView,
  PrintedActionView,
  ScaledValue,
  WordedReminder,
} from '@arkham/engine';
import { LOCATION_ART, PORTRAIT_SCAN, artViewBox } from '../catalog/cardArt';
import {
  CountCircle,
  RisingDelta,
  SCAN_TO_TILE,
  SetMedallion,
  TILE_PER_SCAN,
} from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { plainCardText } from '../catalog/cardText';
import { cardActionCaption } from '../screens/ActionRow';
import { useCountChange } from '../screens/countChange';
import { useDoubleTap } from '../screens/useDoubleTap';
import { heldTokens, type GameTokenKind } from '../tokens/GameToken';
import { LOCATION_FACE, LocationOrnament } from './cardOrnament';
import { HostChanges } from './HostChanges';
import { connectionGlyph } from './connectionSymbol';
import {
  ART_WINDOW,
  CONTENT,
  isTap,
  piecesOnTile,
  footTokenCentre,
  slipsBox,
  TEXT_BOX,
  TILE,
  type Point,
} from './mapLayout';
import type { DragHandlers } from './usePieceDrag';
import { shrinkAround, useShrinkToFit } from './useShrinkToFit';
import { EnemyToken } from './EnemyToken';
import { type TurnOrder, Pawn } from './Pawn';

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
 * One location as a tile at (`x`, `y`), drawn as a card face in layers, laid out like the printed
 * location card: a face for the side the location shows (revealed or not), the art area across its
 * width with that side's pattern, and over it the card face in scan units (`data-face`,
 * `LOCATION_FACE`): the frame of the printed cards (`LocationOrnament`), the name on the name
 * plate and the type under the set medallion. When the side has a picture
 * (`LocationView.image`), it shows once it has loaded (`data-picture`), in the theme the players
 * chose (`Settings.cardTheme`): the card's art cut out into the art window (`ART_WINDOW`, the
 * nested `svg`), or the whole card over the face (the `image`), with the frame, the texts and the
 * shroud the picture prints hidden. Both load the same address, so the browser fetches it once;
 * the stylesheet shows the one for the look. On the face lies what the game tracks: once revealed
 * the shroud (with what attachments add) on the left end of the page's edge and the printed clue
 * value on the right with the clues left on it (`CountCircle`), doom under the clues when it has
 * any, and any other token a card placed on it (horror from Curtain Call: `otherTokens`, MH.1a)
 * in a row leftward from the doom; over the face the actions it prints in the text box (`PrintedActions`) and a slip per
 * attached card and per reminder stacked up from its foot (`AttachedSlips`); then a pawn per investigator there down
 * the left edge, each with the enemies engaged with them beside it, and a round token per other
 * enemy at it down the right edge, clear of the shroud and clue discs (`piecesOnTile`).
 * `enemies` and `investigators` are the open game's pieces at this location, and `turnOrder`
 * says whose pawns carry the lead and turn markers; `dragOf` gives the drag handlers of each
 * piece that can be dragged now. A tap on the tile, or its details button in
 * the top right corner, calls `onOpen`; a press that moves further (`isTap`: a pan, a piece
 * dragged) is no tap. Without `onOpen` (the card in the location details and the location mode) it
 * has no details button. With `onDoubleTap` a double tap on the tile calls it with the tile instead
 * (`useDoubleTap`, the bubble of its tokens), so a single tap opens the details only once no second
 * one came.
 */
export function LocationTile({
  location,
  enemies,
  investigators,
  turnOrder,
  attached,
  reminders,
  slipActions,
  dragOf,
  onOpen,
  onDoubleTap,
  pickable = false,
  x,
  y,
}: {
  location: LocationView;
  /** The cards attached to the location (`BoardView.cardsIn`), each named on a slip. */
  attached: readonly CardFaceView[];
  /** The reminders on the location (`BoardView.remindersOn`), each a slip above the cards' (MH.4d). */
  reminders: readonly WordedReminder[];
  /** What a tap on a slip does where the tile is the location's card (`AttachedSlips`). */
  slipActions?: SlipActions;
  enemies: readonly MapEnemyView[];
  investigators: readonly InvestigatorView[];
  turnOrder: TurnOrder;
  dragOf: (piece: TilePiece) => DragHandlers | undefined;
  onOpen?: () => void;
  onDoubleTap?: (tile: SVGGElement) => void;
  /** Lit as a location the players may pick now (`MapBoard`'s `pickable`). */
  pickable?: boolean;
  x: number;
  y: number;
}) {
  const { t } = useTranslation();
  const picture = useCardPicture(location.image);
  const pieces = piecesOnTile(investigators, enemies);
  const footTokens: { kind: GameTokenKind; count: number }[] = [
    ...(location.doom ? [{ kind: 'doom' as const, count: location.doom }] : []),
    ...heldTokens(location.otherTokens).map(([kind, count]) => ({ kind, count })),
  ];
  const pressedAt = useRef<Point>(undefined);
  const tap = useDoubleTap<SVGGElement>((tile) => onDoubleTap?.(tile), onOpen);
  const onPointerDown = (event: PointerEvent<SVGGElement>) => {
    pressedAt.current = { x: event.clientX, y: event.clientY };
  };
  const onClick = (event: MouseEvent<SVGGElement>) => {
    const from = pressedAt.current;
    pressedAt.current = undefined;
    if (from && !isTap(from, { x: event.clientX, y: event.clientY })) return;
    if (onDoubleTap) tap(event);
    else onOpen?.();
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
      transform={`translate(${x} ${y})`}
      onPointerDown={onOpen || onDoubleTap ? onPointerDown : undefined}
      onClick={onOpen || onDoubleTap ? onClick : undefined}
    >
      <rect width={TILE.width} height={TILE.height} />
      <rect {...ART_WINDOW} />
      {picture && (
        <>
          <svg
            {...ART_WINDOW}
            viewBox={artViewBox(LOCATION_ART)}
            preserveAspectRatio="xMidYMid slice"
          >
            <image
              href={picture.url}
              {...PORTRAIT_SCAN}
              preserveAspectRatio="none"
              onLoad={picture.onLoad}
              onError={picture.onError}
            />
          </svg>
          <image
            href={picture.url}
            width={TILE.width}
            height={TILE.height}
            preserveAspectRatio="xMidYMid slice"
            onLoad={picture.onLoad}
            onError={picture.onError}
          />
        </>
      )}
      <g data-face="" transform={SCAN_TO_TILE} clipPath="url(#card-face-corners)">
        <LocationOrnament />
        <NameBand location={location} />
        {location.revealed && (
          <>
            <Shroud
              value={location.shroud}
              label={t('map.shroud', { shroud: location.shroud })}
              centre={LOCATION_FACE.shroud}
            />
            <ClueValue printed={location.printedClues} />
            <Clues
              location={location}
              drag={location.clues > 0 ? dragOf({ clue: location }) : undefined}
            />
          </>
        )}
        {footTokens.map(({ kind, count }, i) => {
          const centre = footTokenCentre(i, footTokens.length);
          return (
            <Grip
              key={kind}
              drag={dragOf({ token: kind, onLocation: location })}
              kind={kind}
              centre={centre}
            >
              <CountCircle
                kind={kind}
                value={count}
                label={
                  kind === 'doom' ? t('map.doom', { count }) : t(`tokens.${kind}.count`, { count })
                }
                centre={centre}
                radius={LOCATION_FACE.disc.radius}
              />
            </Grip>
          );
        })}
      </g>
      {location.symbol && <ConnectionSymbol symbol={location.symbol} />}
      {onOpen && <DetailsButton location={location} onOpen={onOpen} />}
      <AttachedSlips
        cards={attached}
        reminders={reminders}
        overTokens={footTokens.length > 0}
        {...(slipActions ? { actions: slipActions } : {})}
      />
      {location.revealed && (location.printedActions || location.victory !== undefined) && (
        <TextBox actions={location.printedActions ?? []} victory={location.victory} />
      )}
      {pieces.map((piece) =>
        'investigator' in piece ? (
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
 * The face's name and type, in scan units: the location's name on the name plate, centred like
 * the printed name and shrunk to fit its width when it is long, so it never reaches the
 * connection symbol or the details button, and on the plate under the set medallion "Location",
 * or on an unrevealed tile "Unrevealed", since that side shows no shroud or clues.
 */
function NameBand({ location }: { location: LocationView }) {
  const { t } = useTranslation();
  const name = useRef<SVGTextElement>(null);
  const { x, y, width } = LOCATION_FACE.name;
  const scale = useShrinkToFit(name, width, location.name);
  const { medallion } = LOCATION_FACE;
  return (
    <>
      <text ref={name} x={x} y={y} transform={shrinkAround({ x, y }, scale)}>
        {location.name}
      </text>
      <SetMedallion
        centre={medallion}
        radius={medallion.radius}
        plateWidth={medallion.plateWidth}
        type={t(location.revealed ? 'map.location' : 'map.unrevealed')}
        set={location.encounterSet}
      />
    </>
  );
}

/**
 * The clues left on `location`, the count circle on its printed clue value. With `drag` a clue can
 * be dragged off it (`Grip`).
 */
function Clues({ location, drag }: { location: LocationView; drag: DragHandlers | undefined }) {
  const { t } = useTranslation();
  const count = (
    <CountCircle
      kind="clue"
      value={location.clues}
      label={t('map.clues', { count: location.clues })}
      centre={LOCATION_FACE.count}
    />
  );
  return (
    <Grip drag={drag} kind="clue" centre={LOCATION_FACE.count}>
      {count}
    </Grip>
  );
}

/**
 * A token (`children`) a player can drag off the tile with `drag` (`data-drag` with its `kind`): a
 * pawn-sized circle around it at `centre`, in scan units, takes the press, so a finger can pick a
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
 * The shroud the location prints, a disc with its number on the face, in scan units, centred on
 * `centre` and named `label` for assistive technology. A change of the value plays its effect
 * (`RisingDelta`).
 */
function Shroud({
  value,
  label,
  centre: { x, y },
}: {
  value: number;
  label: string;
  centre: Point;
}) {
  const change = useCountChange(value);
  const { radius } = LOCATION_FACE.disc;
  return (
    <g
      key={change?.key}
      role="img"
      aria-label={label}
      data-token="shroud"
      data-changed={change && ''}
    >
      <circle cx={x} cy={y} r={radius} />
      <text x={x} y={y}>
        {value}
      </text>
      <RisingDelta change={change} x={x} y={y - radius} />
    </g>
  );
}

/**
 * The clue value the location prints (`LocationView.printedClues`) on its clue disc, in scan
 * units: the number, followed by the per investigator symbol when it scales with the players
 * ("2 per investigator"), and a value that does both as "1+2". The clues left are the count
 * circle on it, so this is only what the card prints.
 */
function ClueValue({ printed: { fixed, perInvestigator } }: { printed: ScaledValue }) {
  const { t } = useTranslation();
  const { x, y } = LOCATION_FACE.clues;
  const value =
    perInvestigator === 0
      ? `${fixed}`
      : fixed === 0
        ? `${perInvestigator}`
        : `${fixed}+${perInvestigator}`;
  const label = t(perInvestigator === 0 ? 'map.clueValue' : 'map.clueValuePerInvestigator', {
    value,
  });
  // The symbol takes the disc's right half, so the number moves left to make room for it.
  const shift = perInvestigator === 0 ? 0 : PER_INVESTIGATOR_SIZE / 2;
  return (
    <g role="img" aria-label={label} data-token="clue-value">
      <circle cx={x} cy={y} r={LOCATION_FACE.disc.radius} />
      <text x={x - shift} y={y}>
        {value}
      </text>
      {perInvestigator !== 0 && (
        <foreignObject
          x={x + shift}
          y={y - PER_INVESTIGATOR_SIZE / 2}
          width={PER_INVESTIGATOR_SIZE}
          height={PER_INVESTIGATOR_SIZE}
        >
          <span data-symbol="per_investigator" />
        </foreignObject>
      )}
    </g>
  );
}

/** The per investigator symbol on a clue disc, in scan units, as printed beside the number. */
const PER_INVESTIGATOR_SIZE = 12;

/**
 * The location's text box: the action abilities it prints (`LocationView.printedActions`), a line
 * each as on the printed card, the action symbol for each action it costs, or the free symbol,
 * then its name ("Resign."), and below them its keywords as chips (Victory n, the one location
 * keyword the app tracks). The actions show whoever may take them; taking one is the location
 * details' or the turn row's. HTML in a `foreignObject`, like the enemy card's text, so a long
 * line wraps.
 */
function TextBox({
  actions,
  victory,
}: {
  actions: readonly PrintedActionView[];
  victory: number | undefined;
}) {
  const { t } = useTranslation();
  return (
    <foreignObject {...TEXT_BOX}>
      <div data-part="text">
        {actions.map((action, index) => {
          const symbol = action.free ? 'free' : 'action';
          const count = action.free ? 1 : (action.actions ?? 1);
          return (
            <p key={index}>
              {range(count).map((each) => (
                <span
                  key={each}
                  role="img"
                  aria-label={t(`symbol.${symbol}`)}
                  data-symbol={symbol}
                />
              ))}{' '}
              {t('map.printedAction', { action: cardActionCaption(t, action) })}
            </p>
          );
        })}
        {victory !== undefined && (
          <p data-part="chips">
            <span role="img" aria-label={t('map.victory', { points: victory })}>
              <span data-symbol="victory" />
              {victory}
            </span>
          </p>
        )}
      </div>
    </foreignObject>
  );
}

/**
 * What the slips on a location's card do in the phone's location mode
 * (`InteractiveLocationCard`): `onOpen` opens an attached card to read and adjust, `onAttach`
 * attaches one the players attached at the table (absent when no player card attaches to a
 * location), both off while `disabled`.
 */
export interface SlipActions {
  onOpen: (card: CardFaceView) => void;
  onAttach?: () => void;
  disabled: boolean;
}

/**
 * The cards attached to the location, one slip each stacked up from the tile's foot, the first at
 * the bottom: a bar in the card type's colour, the card's name and a chip for each thing it changes
 * on the location (`HostChanges`), so the players see what lies on the location and what it does
 * without opening it.
 *
 * Above them lies a slip per reminder on the location, its words in plain text after a brass bar
 * (MH.4d: "Smoke-filled"), which the location's page lists and removes (`CardReminders`).
 *
 * On the map a tap on the tile opens its details; in the phone's location mode, with `actions`,
 * each card's slip is a button that opens its card, and a + after the last one attaches a card, so
 * that view needs no fan below the card.
 */
function AttachedSlips({
  cards,
  reminders,
  overTokens,
  actions,
}: {
  cards: readonly CardFaceView[];
  reminders: readonly WordedReminder[];
  /** Whether tokens lie in a row on the foot, which the slips then stack above. */
  overTokens: boolean;
  actions?: SlipActions;
}) {
  const { t } = useTranslation();
  const attach = actions?.onAttach;
  // The + takes two slips' height, so a finger finds it on the small card.
  const count = cards.length + reminders.length + (attach ? 2 : 0);
  if (count === 0) return null;
  // A slip's tap is its own, never half of the tile's double tap that opens the token bubble.
  return (
    <foreignObject {...slipsBox(count, overTokens)}>
      <ul data-part="attached" aria-label={t('attached.title')}>
        {cards.map((card) => {
          const slip = (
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
                  {slip}
                </button>
              ) : (
                slip
              )}
            </li>
          );
        })}
        {reminders.map(({ id, text }) => (
          <li
            key={id}
            data-type="reminder"
            aria-label={t('reminders.slip', { text: plainCardText(text) })}
          >
            <span data-part="name">{plainCardText(text)}</span>
          </li>
        ))}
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
 * in the top right one: at (25, 18) of a scan with a radius of 13.5, as the card prints the symbol.
 */
const CORNER_DISC: Point = { x: 25 * TILE_PER_SCAN, y: 18 * TILE_PER_SCAN };

/** The symbol's disc, as large as the printed one beside the name. */
export const CONNECTION_RADIUS = 13.5 * TILE_PER_SCAN;

/** The glyph's reach from the disc's centre: a third of the disc, like the printed one. */
const CONNECTION_GLYPH_SIZE = CONNECTION_RADIUS / 3;

/**
 * The tile's details button, a round button with an "i" in its top right corner, across the name
 * from the connection symbol, named after the location. It is the keyboard's way to the
 * details, which a tap on the tile also opens. It is an SVG group rather than an HTML button,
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
