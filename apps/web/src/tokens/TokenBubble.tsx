import {
  SCENARIO_TOKEN_KINDS,
  placeTokens,
  removeTokens,
  type CardTokens,
  type InstanceId,
  type TokenKind,
} from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { CounterBubble, type BubbleCount } from '../screens/CounterBubble';
import { usePlay } from '../screens/PlayContext';
import { GAME_TOKEN_KINDS, heldTokens } from './GameToken';

/**
 * How one kind of token steps on a card where the rules give it a command of its own (`TokenBubble`):
 * an enemy's damage is dealt (`dealDamageTo`, which defeats it at its health) and healed, not
 * placed, so its − and + say so (`lower`, `raise`) and take the step themselves (`onStep`).
 */
export interface TokenStep {
  lower: string;
  raise: string;
  onStep: (delta: -1 | 1) => void;
}

/**
 * The − / + bubble of the tokens on a card in play (MH.1a), the one bubble a double tap on a
 * location or an enemy opens: a count for each kind the card usually holds (`usual`, in that
 * order, even at none) and for any other kind on it now (`tokens`, `BoardView.tokensOn`), then a
 * button to place the first of each kind left (`CounterBubble`'s `place`; a scenario's own kind,
 * such as a breach, only where `scenarioTokens` offers it), so card text such as
 * "place 1 horror on the Theatre" or "place 1 clue on that enemy" has a control with no card of
 * its own. Each step is a card effect, a token placed from the pool or removed to it
 * (`placeTokens`, `removeTokens`, performed), so doom placed counts towards the agenda; a kind with
 * a command of its own steps by `steps`. Undo takes a wrong step back. The buttons are off while a
 * step is queued (`usePlay().busy`).
 */
export function TokenBubble({
  card,
  title,
  tokens,
  usual,
  scenarioTokens = [],
  steps = {},
  anchor,
  onClose,
}: {
  card: InstanceId;
  title: string;
  tokens: CardTokens;
  usual: readonly TokenKind[];
  /** The scenario's own token kinds the card takes (`BoardView.scenarioTokens`); none by default. */
  scenarioTokens?: readonly TokenKind[];
  steps?: Partial<Record<TokenKind, TokenStep>>;
  anchor: Element;
  onClose: () => void;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const held = heldTokens(tokens)
    .map(([kind]) => kind)
    .filter((kind) => !usual.includes(kind));
  const shown = [...usual, ...held];
  const counts = shown.map((kind): BubbleCount => {
    const value = tokens[kind] ?? 0;
    const step = steps[kind];
    return {
      label: t(`tokens.${kind}.label`),
      value: String(value),
      lower: { label: step?.lower ?? t(`tokens.${kind}.remove`), disabled: busy || value === 0 },
      raise: { label: step?.raise ?? t(`tokens.${kind}.add`), disabled: busy },
      onStep:
        step?.onStep ??
        ((delta) =>
          void actions.perform(
            delta < 0 ? removeTokens(card, kind, 1) : placeTokens(card, kind, 1),
          )),
    };
  });
  const placeable = GAME_TOKEN_KINDS.filter(
    (kind) =>
      !shown.includes(kind) &&
      (!(SCENARIO_TOKEN_KINDS as readonly TokenKind[]).includes(kind) ||
        scenarioTokens.includes(kind)),
  );
  const place = placeable.map((kind) => ({
    kind,
    label: t(`tokens.${kind}.add`),
    disabled: busy,
    onPlace: () => void actions.perform(placeTokens(card, kind, 1)),
  }));
  return (
    <CounterBubble anchor={anchor} title={title} counts={counts} place={place} onClose={onClose} />
  );
}
