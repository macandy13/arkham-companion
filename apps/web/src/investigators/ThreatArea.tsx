import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  BoardView,
  CardFaceView,
  CardImagePath,
  InvestigatorView,
  MapEnemyView,
} from '@arkham/engine';
import { useCardPicture } from '../catalog/cardImages';
import { useDoubleTap } from '../screens/useDoubleTap';
import { EnemyBubble } from '../enemies/EnemyBubble';
import { HeldTokens } from '../tokens/HeldTokens';
import { TokenBubble } from '../tokens/TokenBubble';
import { EnemyDetails } from '../enemies/EnemyDetails';
import { healthLeft } from '../enemies/enemyHealth';
import { enemyConditions } from '../map/EnemyToken';
import { CardStrip } from '../screens/CardStrip';
import { deltaText, useCountChange } from '../screens/countChange';
import { CardDetails, type HeldIn } from './CardDetails';

/**
 * How many threat area cards show in the tightest layout (beside the turn dock); more scroll, a
 * whole card at a time. The stylesheet hides the arrows where a roomier layout shows them all.
 */
const THREAT_CARDS_SHOWN = 2;

/**
 * An investigator's threat area, laid as a row of small cards along the top edge of their card:
 * the treacheries in it (`BoardView.cardsIn` its zone), then the enemies engaged with them, each
 * with the health it has left, like the damage tokens on the card. A tap on a treachery opens it
 * to read and act on (`CardDetails`). Past what fits the row
 * scrolls by whole cards, with a swipe or its arrows (`CardStrip`). A tap on an enemy card opens its
 * details with what the players can do to it (`EnemyDetails`). Nothing while the area is empty,
 * so the card keeps its place.
 */
export function ThreatArea({
  board,
  investigator,
  treacheries,
  enemies,
}: {
  /** The board the enemy details read their numbers from (`BoardView.enemyStats`). */
  board: BoardView;
  /** Whose threat area it is. */
  investigator: InvestigatorView;
  treacheries: readonly CardFaceView[];
  enemies: readonly MapEnemyView[];
}) {
  const { t } = useTranslation();
  const count = treacheries.length + enemies.length;
  if (count === 0) return null;
  return (
    <CardStrip
      label={t('investigators.threatArea')}
      shown={THREAT_CARDS_SHOWN}
      earlierLabel={t('investigators.earlierThreats')}
      laterLabel={t('investigators.laterThreats')}
    >
      {treacheries.map((card) => (
        <SmallCard
          key={card.id}
          heldIn="threatArea"
          owner={investigator}
          board={board}
          card={card}
        />
      ))}
      {enemies.map((enemy) => (
        <EnemyCard key={enemy.id} board={board} enemy={enemy} />
      ))}
    </CardStrip>
  );
}

/**
 * A treachery in the threat area or an asset in the play area (`heldIn`, which picks its frame) as
 * a small card face (`SmallCardArt` over its name plate), with the tokens a card put on it
 * (`HeldTokens`: resources on a story asset); a tap on it, a button over the whole card like the
 * enemies', opens it on the card shell (`CardDetails`), with the actions it offers, such as one
 * that discards a treachery. A double tap opens the bubble of its tokens instead (`TokenBubble`,
 * MH.1b), so a single tap opens it only once no second one came (`useDoubleTap`). Each token can
 * be dragged off it onto another card or back to the token pool (MH.1d).
 */
export function SmallCard({
  heldIn,
  owner,
  board,
  card,
}: {
  heldIn: HeldIn;
  owner: InvestigatorView;
  board: BoardView;
  card: CardFaceView;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [bubbleAnchor, setBubbleAnchor] = useState<Element>();
  const tap = useDoubleTap<HTMLElement>(setBubbleAnchor, () => setOpen(true));
  const tokens = board.tokensOn(card.id);
  return (
    <li
      data-card={heldIn === 'threatArea' ? 'treachery' : 'asset'}
      data-token-card={card.id}
      data-exhausted={card.exhausted}
    >
      <SmallCardArt image={card.image} />
      <p>
        {card.name}
        <RemindersMark count={board.remindersOn({ card: card.id }).length} />
      </p>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t('cardZoom.open', { name: card.name })}
        onClick={tap}
      />
      {/* After the button, so it lies over it and a drag can take its tokens; a tap on one still taps the card. */}
      <HeldTokens tokens={tokens} holder={card.id} onTap={tap} />
      {bubbleAnchor && (
        <TokenBubble
          card={card.id}
          title={card.name}
          tokens={tokens}
          usual={[]}
          anchor={bubbleAnchor}
          onClose={() => setBubbleAnchor(undefined)}
        />
      )}
      {open && (
        <CardDetails
          board={board}
          card={card}
          owner={owner}
          heldIn={heldIn}
          onClose={() => setOpen(false)}
        />
      )}
    </li>
  );
}

/**
 * An engaged enemy as a small card face, like the treacheries' (`SmallCardArt`): its name and the health it has left of its health
 * (`EnemyView.health` less `damage`), named for screen readers with that, its damage and whether
 * it is exhausted, as on the map; damage dealt plays its effect on the health left
 * (`useCountChange`). A tap on the card opens its details (`EnemyDetails`), with what
 * the players can do to it; the button lies over the whole card, which is too small for more. A
 * double tap opens the bubble of its tokens instead (`EnemyBubble`, M6.10), so a
 * single tap opens the details only once no second one came (`useDoubleTap`).
 */
function EnemyCard({ board, enemy }: { board: BoardView; enemy: MapEnemyView }) {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [bubbleAnchor, setBubbleAnchor] = useState<Element>();
  const tap = useDoubleTap<HTMLElement>(setBubbleAnchor, () => setDetailsOpen(true));
  const left = healthLeft(enemy);
  const change = useCountChange(left ?? 0);
  return (
    <li
      data-card="enemy"
      data-enemy={enemy.id}
      data-exhausted={enemy.exhausted}
      aria-label={[
        enemy.name,
        ...(left === undefined ? [] : [t('investigators.healthLeft', { left, max: enemy.health })]),
        ...enemyConditions(enemy, t),
      ].join(', ')}
    >
      <SmallCardArt image={enemy.image} />
      <p>
        {enemy.name}
        <RemindersMark count={board.remindersOn({ card: enemy.id }).length} />
      </p>
      {left !== undefined && (
        <data key={change?.key} value={left} data-delta={deltaText(change)}>
          {t('investigators.left', { left, max: enemy.health })}
        </data>
      )}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t('enemy.open', { name: enemy.name })}
        onClick={tap}
      />
      {bubbleAnchor && (
        <EnemyBubble
          enemy={enemy}
          code={board.cardFace(enemy.id).code}
          tokens={board.tokensOn(enemy.id)}
          anchor={bubbleAnchor}
          onClose={() => setBubbleAnchor(undefined)}
        />
      )}
      {detailsOpen && (
        <EnemyDetails board={board} enemy={enemy} onClose={() => setDetailsOpen(false)} />
      )}
    </li>
  );
}

/**
 * The art strip of a small card: its card's picture, which the stylesheet slides so the card
 * type's art shows in the strip (`--small-card-art-y`), and in the card pictures theme lays over
 * the whole card. The picture shows once it has loaded (`data-shown`); until then,
 * and for good when it fails or the scan is turned on its side, the strip shows the art pattern.
 * Decoration only: the card is named.
 */
function SmallCardArt({ image }: { image: CardImagePath | undefined }) {
  const picture = useCardPicture(image, 'portrait');
  if (!picture) return null;
  return (
    <img
      src={picture.url}
      alt=""
      data-shown={picture.shown || undefined}
      onLoad={picture.onLoad}
      onError={picture.onError}
    />
  );
}

/**
 * A bookmark on a small card's name plate while reminders lie on the card (MH.4d), named with how
 * many for screen readers; the card's details list them (`CardReminders`). Nothing without one.
 */
function RemindersMark({ count }: { count: number }) {
  const { t } = useTranslation();
  if (count === 0) return null;
  return <span role="img" data-part="reminders" aria-label={t('reminders.count', { count })} />;
}
