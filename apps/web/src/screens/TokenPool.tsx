import { type ReactNode, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { GameToken, type GameTokenKind } from '../tokens/GameToken';
import { TokenGhost } from './TokenGhost';
import { useTokenDrag, type TokenDragHandlers } from './useTokenDrag';
import { dropFromPool, tokenTargetAt } from '../tokens/tokenDrop';
import { usePlay } from './PlayContext';
import type { HeaderCardKind } from './useDetailView';

/**
 * The token pool in the header's top right corner (M3.11c): a doom, a clue, a damage, a horror and
 * a resource token, the supply on the table that card effects take tokens from and that tokens
 * taken off go back to. Any of them dragged off it lands on any card in play it is dropped on
 * (MH.1c, `tokenTargetAt`), as a card effect places it (`dropFromPool`), one step a drop: on a
 * location, an enemy, the agenda, the act, a treachery or a controlled card it is placed there,
 * damage on an enemy is dealt to it, and on an investigator's panel or pawn (MH.1e) damage and
 * horror are taken, a clue or resource gained and doom put on their player cards. An enemy or small
 * card in a threat area is found before the panel it lies on.
 * The pool is also a drop target (`data-pool`): the map gives back a token dropped on it
 * (`overTokenPool`). Not drag sources while a step is queued. A phone's compact header shows it
 * small at its right end, too small to drag from: there a tap anywhere on it calls `onOpen` with
 * `'pool'` (the detail view opens on it, the tokens finger-sized again), as a tap on a header card
 * does (`HeaderSlot`). In the phone's map view the header steps aside but the pool stays, a row
 * under the map at full size, so its tokens drag onto the map (`GameHeader`'s `poolUnderMap`).
 * `bag` ends the pool's tokens (MF.7, the header's `ChaosBagButton`), so the bag and the tokens
 * share one place instead of taking a corner each. It keeps its own tap everywhere: on the compact
 * header it opens its dialog, not the pool's detail view.
 */
export function TokenPool({
  onOpen,
  bag,
}: {
  onOpen?: ((place: HeaderCardKind) => void) | undefined;
  bag?: ReactNode;
}) {
  const { busy } = usePlay();
  const { t } = useTranslation();
  const id = useId();
  const bagPlace = useRef<HTMLSpanElement>(null);
  const doom = usePoolDrag('doom');
  const clue = usePoolDrag('clue');
  const damage = usePoolDrag('damage');
  const horror = usePoolDrag('horror');
  const resource = usePoolDrag('resource');
  const tokens = [
    { kind: 'doom', label: t('header.poolDoom'), drag: doom },
    { kind: 'clue', label: t('header.poolClue'), drag: clue },
    { kind: 'damage', label: t('header.poolDamage'), drag: damage },
    { kind: 'horror', label: t('header.poolHorror'), drag: horror },
    { kind: 'resource', label: t('header.poolResource'), drag: resource },
  ] as const;

  return (
    <section
      aria-labelledby={id}
      data-pool
      data-slot="pool"
      onClickCapture={
        onOpen &&
        ((event) => {
          // The bag's dialog lives inside its place too, so a tap anywhere in it stays the bag's.
          if (event.target instanceof Node && bagPlace.current?.contains(event.target)) return;
          event.stopPropagation();
          onOpen('pool');
        })
      }
    >
      <p id={id}>{t('header.pool')}</p>
      {tokens.map(({ kind, label, drag }) => (
        <PoolToken
          key={kind}
          kind={kind}
          label={label}
          drag={busy || onOpen ? undefined : drag.handlers}
        />
      ))}
      {bag && (
        <span data-part="pool-bag" ref={bagPlace}>
          {bag}
        </span>
      )}
      {tokens.map(
        ({ kind, drag }) => drag.at && <TokenGhost key={kind} kind={kind} at={drag.at} />,
      )}
    </section>
  );
}

/** The drag of the pool's token of `kind`, which places one where it is dropped (`dropFromPool`). */
function usePoolDrag(kind: GameTokenKind) {
  const { actions } = usePlay();
  return useTokenDrag((client) => {
    const target = tokenTargetAt(client);
    const effect = target && dropFromPool(kind, target);
    if (effect) void actions.perform(effect);
  });
}

/** One token of the pool, `data-pool-token` with its `kind`, draggable with `drag`. */
function PoolToken({
  kind,
  label,
  drag,
}: {
  kind: GameTokenKind;
  label: string;
  drag: TokenDragHandlers | undefined;
}) {
  return (
    <GameToken
      kind={kind}
      label={label}
      data-pool-token={kind}
      data-drag={drag && kind}
      {...drag}
    />
  );
}
