import {
  useContext,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { range, sentences } from '@arkham/util';
import type {
  CardFaceView,
  InstanceId,
  InvestigatorView,
  LocationSymbol,
  LocationView,
  MapEnemyView,
  PrintedActionView,
  WordedReminder,
} from '@arkham/engine';
import { LOCATION_ART } from '../catalog/cardArt';
import {
  CountCircle,
  RisingDelta,
  SCAN_TO_TILE,
  SetMedallion,
  TILE_PER_SCAN,
  ArtWindow,
} from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { plainCardText, printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { sideTextOf } from '@arkham/carddata';
import { cardActionCaption } from '../screens/ActionRow';
import { useCountChange } from '../screens/countChange';
import { signed } from '../tokens/tokenValue';
import { useDoubleTap } from '../screens/useDoubleTap';
import { heldTokens, type GameTokenKind } from '../tokens/GameToken';
import { keyName } from '../tokens/keyName';
import { SvgChaosToken } from '../tokens/SvgChaosToken';
import { LOCATION_FACE, LocationOrnament } from './cardOrnament';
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
  SHEET,
  NEAR_TILE,
  TILE,
  type Box,
  type Point,
} from './mapLayout';
import type { DragHandlers } from './usePieceDrag';
import { shrinkAround, useShrinkToFit } from './useShrinkToFit';
import { EnemyToken } from './EnemyToken';
import { type TurnOrder, Pawn } from './Pawn';
import { TileLevelContext } from './tile_level';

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
 * One location as a landscape tile at (`x`, `y`) (ML.1), drawn in layers after the printed
 * location card: a face for the side the location shows (revealed or not), the art area filling
 * the tile with that side's pattern, and over it the face in face units (`data-face`,
 * `LOCATION_FACE`): the frame (`LocationOrnament`), the name on the name plate along the top and
 * the type under the set medallion at the foot. When the side has a picture
 * (`LocationView.image`), its art shows once it has loaded (`data-picture`), cut out of the card
 * into the art window (`ART_WINDOW`, the nested `svg`) in every card theme, since the tile has no
 * room for the whole portrait card. On the face lies what the game tracks: once revealed the
 * shroud (with what attachments add, and a badge with the change from the printed one) in the
 * lower left corner and a clue token with the clues left in the lower right one (`CountCircle`),
 * and its doom and any other token a
 * card placed on it (horror from Curtain Call: `otherTokens`, MH.1a) on either side of the
 * medallion, then its keys as the chaos tokens they are (`LocationView.keys`, MC8.12b); over the face its actions, forced effects and reminders as pills under the name
 * plate (`LocationPills`, ML.3); a strip per attached card tucked under its foot (`AttachedStrips`,
 * ML.4), or, where the tile shows the location whole (`sheet`, ML.6a), under its card's text sheet
 * (`TextSheet`); then a pawn per investigator there down the left edge, each with the enemies
 * engaged with them beside it, and a round token per other enemy at it down the right edge, clear
 * of the shroud and clue discs (`piecesOnTile`).
 * `enemies` and `investigators` are the open game's pieces at this location, and `turnOrder`
 * says whose pawns carry the lead and turn markers; `dragOf` gives the drag handlers of each
 * piece that can be dragged now. A tap on the tile, or its details button in
 * the top right corner, calls `onOpen`; a press that moves further (`isTap`: a pan, a piece
 * dragged) is no tap. Without `onOpen` (the card in the location details and the location mode) it
 * has no details button. With `onDoubleTap` a double tap on the tile calls it with the tile instead
 * (`useDoubleTap`, the bubble of its tokens), so a single tap opens the details only once no second
 * one came. `onRead`, in place of `onOpen` where the tile is the location's card (the phone's
 * location mode), is what a single tap does there: it opens the card full screen to read. It has
 * no button, since the text sheet under the art already prints the card's text for the keyboard.
 */
export function LocationTile({
  location,
  enemies,
  investigators,
  turnOrder,
  attached,
  remindersOn,
  stripActions,
  sheet,
  page,
  dragOf,
  onOpen,
  onRead,
  onDoubleTap,
  pickable = false,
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
   * The location's card (`BoardView.cardFace`), whose lower half slides out under the art as a
   * text sheet where the tile shows the location whole (the phone's location mode); none on the
   * map, and the details draw the upright card instead (`LocationCard`).
   */
  sheet?: CardFaceView;
  /**
   * The location's card on the map, whose text the page in the tile's lower part prints at the
   * near level, where the tile lays itself out like the card (`NEAR_TILE`). The tile draws the
   * page at every level and the stylesheet shows it only at the near one, so it can fade in and
   * out as the map zooms rather than appear at once.
   */
  page?: CardFaceView;
  enemies: readonly MapEnemyView[];
  investigators: readonly InvestigatorView[];
  turnOrder: TurnOrder;
  dragOf: (piece: TilePiece) => DragHandlers | undefined;
  onOpen?: () => void;
  onRead?: () => void;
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
  // At the far level the discs grow around their centres, in the drawing rather than the
  // stylesheet, so a count's pulse (`data-changed`) still scales them from their grown size.
  const level = useContext(TileLevelContext);
  const far = level === 'far';
  // On the map the near level's page can't hang below the tile, where the next row lies, so the
  // tile lays itself out like the card within its own size: the foot rises onto the page.
  const near = level === 'near';
  const raised = near ? `translate(0 ${-NEAR_TILE.footLift})` : undefined;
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
      transform={`translate(${x} ${y})`}
      onPointerDown={onTap || onDoubleTap ? onPointerDown : undefined}
      onClick={onTap || onDoubleTap ? onClick : undefined}
    >
      <AttachedStrips
        cards={attached}
        top={TILE.height + (sheet ? SHEET.height : 0)}
        {...(stripActions ? { actions: stripActions } : {})}
      />
      {sheet && <TextSheet card={sheet} location={location} />}
      <rect width={TILE.width} height={TILE.height} />
      <rect {...ART_WINDOW} />
      {picture && <ArtWindow picture={picture} area={LOCATION_ART} box={ART_WINDOW} />}
      {page && <TextSheet card={page} location={location} near />}
      <g data-face="" transform={SCAN_TO_TILE} clipPath="url(#location-face-corners)">
        <LocationOrnament footLift={near ? NEAR_TILE.footLift : 0} />
        <NameBand location={location} raised={raised} />
        {location.revealed && (
          <g transform={raised}>
            <g transform={grown(LOCATION_FACE.shroud)}>
              <Shroud
                value={location.shroud}
                printed={location.printedShroud}
                centre={LOCATION_FACE.shroud}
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
                    radius={LOCATION_FACE.disc.radius}
                  />
                </Grip>
              </g>
            );
          })}
          {(location.keys ?? []).map((key, i) => {
            const centre = footTokenCentre(footTokens.length + i);
            return (
              <g key={key} role="img" aria-label={keyName(key, t)} transform={grown(centre)}>
                <SvgChaosToken token={key} centre={centre} radius={LOCATION_FACE.disc.radius} />
              </g>
            );
          })}
        </g>
      </g>
      {location.symbol && <ConnectionSymbol symbol={location.symbol} />}
      {onOpen && <DetailsButton location={location} onOpen={onOpen} />}
      <LocationPills location={location} reminders={remindersOn({ card: location.id })} />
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
 * The face's name and type, in face units: the location's name on the name plate, centred like
 * the printed name and shrunk to fit its width when it is long, so it never reaches the
 * connection symbol or the details button, and on the plate under the set medallion "Location",
 * or on an unrevealed tile "Unrevealed", since that side shows no shroud or clues.
 */
function NameBand({
  location,
  raised,
}: {
  location: LocationView;
  /** The near level's lift of the foot plate, which carries the medallion (`NEAR_TILE`). */
  raised: string | undefined;
}) {
  const { t } = useTranslation();
  const name = useRef<SVGTextElement>(null);
  const { x, y, width } = LOCATION_FACE.name;
  const far = useContext(TileLevelContext) === 'far';
  const { farName } = LOCATION_FACE;
  const grow = far ? farName.scale : 1;
  const scale = grow * useShrinkToFit(name, far ? farName.width / grow : width, location.name);
  const { medallion } = LOCATION_FACE;
  return (
    <>
      <text ref={name} x={x} y={y} transform={shrinkAround({ x, y }, scale)}>
        {location.name}
      </text>
      <g transform={raised}>
        <SetMedallion
          centre={medallion}
          radius={medallion.radius}
          plateWidth={medallion.plateWidth}
          type={t(location.revealed ? 'map.location' : 'map.unrevealed')}
          set={location.encounterSet}
        />
      </g>
    </>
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
 * on the tile and in scan units on the portrait card (`LocationCard`), whose discs are as large.
 * When the cards in play change it from the `printed` one (Obscuring Fog: +2), the number shows
 * the shroud now and a red badge on the disc's upper right the change, so the players see at a
 * glance that a card raised it; assistive technology reads both. A change of the value plays its
 * effect (`RisingDelta`).
 */
export function Shroud({
  value,
  printed,
  centre: { x, y },
}: {
  value: number;
  printed: number;
  centre: Point;
}) {
  const { t } = useTranslation();
  const change = useCountChange(value);
  const { radius } = LOCATION_FACE.disc;
  const modified = value - printed;
  const badge = shroudBadgeCentre({ x, y });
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
      <text x={x} y={y}>
        {value}
      </text>
      {modified !== 0 && (
        <g data-part="change">
          <circle cx={badge.x} cy={badge.y} r={SHROUD_BADGE_RADIUS} />
          <text x={badge.x} y={badge.y}>
            {signed(modified)}
          </text>
        </g>
      )}
      <RisingDelta change={change} x={x} y={y - radius} />
    </g>
  );
}

/** The red badge with a shroud's change: a little under half the disc, so "+2" stays readable. */
const SHROUD_BADGE_RADIUS = 11;

/**
 * Where the badge of a changed shroud sits on the disc centred on `disc`: on its rim at the upper
 * right, towards the art, so it never leaves the tile at its lower left corner.
 */
function shroudBadgeCentre(disc: Point): Point {
  const reach = LOCATION_FACE.disc.radius * Math.SQRT1_2;
  return { x: disc.x + reach, y: disc.y - reach };
}

/**
 * The location's abilities as pills hanging under the name plate on the right, over the art, one
 * line each, so the players see on the map what a location offers or does to them before they move
 * there: each action it prints (`LocationView.printedActions`) as the action symbol for each action
 * it costs, or the free symbol, and its name ("Resign."); each forced or reaction ability a pill can
 * say whole (`LocationView.triggers`) as its glyph chain (`TriggerChip`, the Cellar's forced
 * exclamation mark, entering, then the damage it deals); its Victory n, the one location keyword
 * the app tracks; then a brass label per reminder the players put on it (MH.4d: "Smoke-filled"),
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
  const { actions, triggers, victory } = location.revealed
    ? {
        actions: location.printedActions ?? [],
        triggers: location.triggers ?? [],
        victory: location.victory,
      }
    : { actions: [], triggers: [], victory: undefined };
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
          <li data-type="keyword">
            <span role="img" aria-label={t('map.victory', { points: victory })}>
              <span data-symbol="victory" />
              {victory}
            </span>
          </li>
        )}
        {reminders.map(({ id, text }) => (
          <li
            key={id}
            data-type="reminder"
            aria-label={t('reminders.slip', { text: plainCardText(text) })}
          >
            {plainCardText(text)}
          </li>
        ))}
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
 * as tall as a card's strip, which a finger taps as well (two made it loom over the card); on the map at most `MAP_STRIPS`, so they fit the gap above the next row,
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
  top,
  actions,
}: {
  cards: readonly CardFaceView[];
  /** Where the strips tuck under: the tile's bottom edge, or its text sheet's (`stripsBox`). */
  top: number;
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
    <foreignObject {...stripsBox(count, top)}>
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
 * The location card's lower half (ML.6a): under the tile's art where the location is shown whole
 * (`SHEET`, a paper sheet as wide as the tile), or on the page in the tile's lower part on the map
 * at the near level (`near`, `NEAR_TILE`, ML.6b), under the risen foot plate. On it the card's
 * traits, then the game text that side prints from the card catalog (`useCardTexts`: the front's
 * once revealed, the back's before) with its abilities as paragraphs and its flavour under them, and a revealed location's
 * Victory, as the printed card ends its text. Named for assistive technology, since its text is
 * the card's.
 */
function TextSheet({
  card,
  location,
  near = false,
}: {
  card: CardFaceView;
  location: LocationView;
  /**
   * On the page in the tile's lower part on the map (`NEAR_TILE`, `data-part` page) rather than
   * under the tile (`data-part` sheet).
   */
  near?: boolean;
}) {
  const page = near ? NEAR_TILE.page : SHEET_BELOW;
  const box = near ? NEAR_TILE.text : SHEET_BELOW;
  const { t } = useTranslation();
  const texts = useCardTexts(card.code);
  const text = sideTextOf(texts, location.revealed ? 'front' : 'back');
  const victory = location.revealed ? location.victory : undefined;
  return (
    <g data-part={near ? 'page' : 'sheet'}>
      <rect {...page} />
      <foreignObject {...box}>
        <section aria-label={t('map.cardText')}>
          {card.traits.length > 0 && <p data-part="traits">{sentences(card.traits)}</p>}
          {printedLength(text) > 0 && (
            <div
              data-part="text"
              data-length={printedLength(text) > LONG_SHEET_TEXT ? 'long' : undefined}
            >
              {printedText(text)}
            </div>
          )}
          {victory !== undefined && (
            <p data-part="victory">{t('map.victoryText', { points: victory })}</p>
          )}
        </section>
      </foreignObject>
    </g>
  );
}

/** The text sheet under the tile's art, as wide as the tile (`SHEET`). */
const SHEET_BELOW: Box = { x: 0, y: TILE.height, width: TILE.width, height: SHEET.height };

/** How long a text may get before the sheet sets it smaller, so it stays on the sheet. */
const LONG_SHEET_TEXT = 220;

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
 * in the top right one: on the name plate's left end, half its height down, with a radius of 13.5
 * face units, as the card prints the symbol beside its name.
 */
const CORNER_DISC: Point = { x: 26 * TILE_PER_SCAN, y: CONTENT.band / 2 };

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
