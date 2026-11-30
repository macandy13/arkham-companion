import type { CardTokens, TokenKind } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { GameToken, heldTokens } from './GameToken';
import './held_tokens.css';

/**
 * The tokens on a card that the card shows no count of its own for (MH.1b): a small token per
 * kind with its count, each named for assistive technology ("1 horror"), such as the resources on
 * a story asset or the clues a card puts on the agenda. Leaves out the kinds in `except`, which
 * the card counts elsewhere (the agenda's doom token), and draws nothing while none is left. Where
 * it lies on the card is up to the stylesheet of the card it is on.
 */
export function HeldTokens({
  tokens,
  except = [],
}: {
  tokens: CardTokens;
  except?: readonly TokenKind[];
}) {
  const { t } = useTranslation();
  const held = heldTokens(tokens).filter(([kind]) => !except.includes(kind));
  if (held.length === 0) return null;
  return (
    <ul data-held-tokens="">
      {held.map(([kind, count]) => (
        <li key={kind}>
          <GameToken kind={kind} count={count} label={t(`tokens.${kind}.count`, { count })} />
        </li>
      ))}
    </ul>
  );
}
