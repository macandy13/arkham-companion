import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SoakAssetDef } from '@arkham/carddata';
import type {
  AssetLimits,
  BoardView,
  CardFaceView,
  InvestigatorId,
  InvestigatorView,
} from '@arkham/engine';
import { useDoubleTap } from '../screens/useDoubleTap';
import { usePlay } from '../screens/PlayContext';
import { GameToken } from '../tokens/GameToken';
import { TokenBubble } from '../tokens/TokenBubble';
import { CardDetails } from './CardDetails';
import { PutAssetDialog } from './PutAssetIntoPlay';

/** A card in an investigator's play area with health or sanity (`CardFaceView.limits`). */
export type Ally = CardFaceView & { limits: AssetLimits };

/**
 * The allies and other assets with health or sanity `investigator` controls, in their play area's
 * order: the cards their rows show (`AllyRows`) and wounds can be placed on (`PlaceWoundsDialog`).
 */
export function alliesOf(board: BoardView, investigator: InvestigatorId): readonly Ally[] {
  return board
    .cardsIn({ kind: 'playArea', investigatorId: investigator })
    .filter((card): card is Ally => card.limits !== undefined);
}

/**
 * The allies and other assets with health or sanity an investigator controls (`CardFaceView.limits`),
 * each a slim row under their card, two side by side: its name, then the health and sanity it has
 * left with the damage and horror tokens' faces (`AllyRow`). The players usually have one or two,
 * so a row takes far less room than a small card. A small + at the end of the last row puts
 * another one into play (`PutAssetDialog`), once the catalog has the assets and while the
 * investigator is still in the game; without any ally the
 * whole card's action row offers that instead, so no row stands empty. Nothing while they control none.
 */
export function AllyRows({
  board,
  investigator,
  cards,
  assets,
}: {
  board: BoardView;
  /** Who controls the cards. */
  investigator: InvestigatorView;
  /** The cards in their play area with health or sanity. */
  cards: readonly Ally[];
  /** The catalog's assets with health or sanity to put into play, once it has loaded. */
  assets: readonly SoakAssetDef[] | undefined;
}) {
  const { busy } = usePlay();
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  if (cards.length === 0) return null;
  const canAdd = assets !== undefined && assets.length > 0 && investigator.status === 'active';
  return (
    <ul aria-label={t('allies.title')} data-allies="">
      {cards.map((card) => (
        <AllyRow key={card.id} board={board} owner={investigator} card={card} />
      ))}
      {canAdd && (
        <li>
          <button
            type="button"
            data-icon="add"
            aria-haspopup="dialog"
            aria-label={t('allies.add')}
            disabled={busy}
            onClick={() => setAdding(true)}
          />
          {adding && (
            <PutAssetDialog
              investigator={investigator}
              assets={assets}
              onClose={() => setAdding(false)}
            />
          )}
        </li>
      )}
    </ul>
  );
}

/**
 * One ally's row: a tap on its name opens it on the card shell (`CardDetails`), as a small card's
 * tap does; a double tap on it or on the health or sanity left opens the − / + bubble of its
 * damage and horror (`TokenBubble`), as an investigator's counters do, whose
 * steps place them from the pool or take them back, so a wound the players put on it by hand
 * counts like one the app placed (the engine defeats it at its health or sanity, `AssetDefeated`).
 * The row is the tokens' drop place too (`data-token-card`), so a token dragged from the pool
 * lands on the ally. Once wounds leave it one from defeat, its edge turns red (`data-near-defeat`).
 */
function AllyRow({
  board,
  owner,
  card,
}: {
  board: BoardView;
  owner: InvestigatorView;
  card: Ally;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [bubbleAnchor, setBubbleAnchor] = useState<Element>();
  const tap = useDoubleTap<HTMLElement>(setBubbleAnchor, () => setOpen(true));
  const tokens = board.tokensOn(card.id);
  const { health, sanity } = card.limits;
  const damage = tokens.damage ?? 0;
  const horror = tokens.horror ?? 0;
  // Only a value wounds have brought down to 1: most allies print 1 sanity, and a mark on every
  // one of them would say nothing.
  const healthLow = health !== undefined && damage > 0 && health - damage === 1;
  const sanityLow = sanity !== undefined && horror > 0 && sanity - horror === 1;
  return (
    <li
      data-token-card={card.id}
      data-exhausted={card.exhausted}
      data-near-defeat={healthLow || sanityLow || undefined}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t('cardZoom.open', { name: card.name })}
        onClick={tap}
      >
        {card.name}
      </button>
      {health !== undefined && (
        <Left
          kind="damage"
          left={health - damage}
          max={health}
          low={healthLow}
          onDoubleTap={setBubbleAnchor}
        />
      )}
      {sanity !== undefined && (
        <Left
          kind="horror"
          left={sanity - horror}
          max={sanity}
          low={sanityLow}
          onDoubleTap={setBubbleAnchor}
        />
      )}
      {bubbleAnchor && (
        <TokenBubble
          card={card.id}
          title={card.name}
          tokens={tokens}
          usual={[
            ...(health === undefined ? [] : (['damage'] as const)),
            ...(sanity === undefined ? [] : (['horror'] as const)),
          ]}
          anchor={bubbleAnchor}
          onClose={() => setBubbleAnchor(undefined)}
        />
      )}
      {open && (
        <CardDetails
          board={board}
          card={card}
          owner={owner}
          heldIn="playArea"
          onClose={() => setOpen(false)}
        />
      )}
    </li>
  );
}

/**
 * What is left of an ally's health (`damage`) or sanity (`horror`): the token's face, the count
 * left and the printed value after it ("2/3"), named in words for screen readers; the count turns
 * red while it is `low`, one wound from defeat. A double tap on it opens the ally's bubble
 * (`onDoubleTap`), where the players look for its damage and horror rather than on its name.
 */
function Left({
  kind,
  left,
  max,
  low,
  onDoubleTap,
}: {
  kind: 'damage' | 'horror';
  left: number;
  max: number;
  low: boolean;
  onDoubleTap: (value: HTMLElement) => void;
}) {
  const { t } = useTranslation();
  const tap = useDoubleTap<HTMLElement>(onDoubleTap);
  return (
    <span
      role="img"
      onClick={tap}
      aria-label={t(`allies.${kind}Left`, { left, max })}
      data-left={kind}
      data-low={low || undefined}
    >
      <GameToken kind={kind} />
      <data value={left}>{left}</data>
      <span>{t('allies.of', { max })}</span>
    </span>
  );
}
