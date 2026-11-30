import type { CardTokens, InstanceId, TokenKind } from '@arkham/engine';
import { useRef, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { overTokenPool } from '../screens/headerDropTarget';
import { usePlay } from '../screens/PlayContext';
import { TokenGhost } from '../screens/TokenGhost';
import { useTokenDrag } from '../screens/useTokenDrag';
import { GameToken, heldTokens, type GameTokenKind } from './GameToken';
import { dropFromCard, tokenTargetAt } from './tokenDrop';
import './held_tokens.css';

/**
 * The tokens on a card that the card shows no count of its own for (MH.1b): a small token per
 * kind with its count, each named for assistive technology ("1 horror"), such as the resources on
 * a story asset or the clues a card puts on the agenda. Leaves out the kinds in `except`, which
 * the card counts elsewhere (the agenda's doom token), and draws nothing while none is left. Where
 * it lies on the card is up to the stylesheet of the card it is on. With `holder`, the card they
 * lie on, each token can be dragged off it (MH.1d, `HeldToken`). A card whose tap handler is not
 * an ancestor of the tokens (a small card's button lies beside them) passes it as `onTap`, which
 * a tap on a token without a drag calls.
 */
export function HeldTokens({
  tokens,
  except = [],
  holder,
  onTap,
}: {
  tokens: CardTokens;
  except?: readonly TokenKind[];
  holder?: InstanceId | undefined;
  onTap?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
}) {
  const { t } = useTranslation();
  const held = heldTokens(tokens).filter(([kind]) => !except.includes(kind));
  if (held.length === 0) return null;
  return (
    <ul data-held-tokens="">
      {held.map(([kind, count]) => {
        const label = t(`tokens.${kind}.count`, { count });
        return (
          <li key={kind}>
            {holder ? (
              <HeldToken kind={kind} count={count} label={label} holder={holder} onTap={onTap} />
            ) : (
              <GameToken kind={kind} count={count} label={label} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * One token kind on the card `holder` that a drag takes one of (`data-drag` with its kind) while
 * no step is queued: dropped on another card it moves there, on the token pool it goes back
 * (`dropFromCard`). The click that ends a drag stops at the token, so the card under it doesn't
 * open as well; a tap without a drag calls `onTap`, or else passes on to the card around it.
 */
function HeldToken({
  kind,
  count,
  label,
  holder,
  onTap,
}: {
  kind: GameTokenKind;
  count: number;
  label: string;
  holder: InstanceId;
  onTap: ((event: MouseEvent<HTMLElement>) => void) | undefined;
}) {
  const { actions, busy } = usePlay();
  const dragged = useRef(false);
  const drag = useTokenDrag((client) => {
    dragged.current = true;
    const target = overTokenPool(client) ? 'pool' : tokenTargetAt(client);
    const effect = target && dropFromCard(kind, holder, target);
    if (effect) void actions.perform(effect);
  });
  const handlers = busy
    ? {}
    : {
        'data-drag': kind,
        ...drag.handlers,
        onPointerDown: (event: Parameters<typeof drag.handlers.onPointerDown>[0]) => {
          dragged.current = false;
          drag.handlers.onPointerDown(event);
        },
      };
  return (
    <>
      <GameToken
        kind={kind}
        count={count}
        label={label}
        {...handlers}
        onClick={(event) => {
          if (dragged.current) event.stopPropagation();
          else onTap?.(event);
        }}
      />
      {drag.at && <TokenGhost kind={kind} at={drag.at} />}
    </>
  );
}
