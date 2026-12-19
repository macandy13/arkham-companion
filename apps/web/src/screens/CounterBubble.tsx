import { useTranslation } from 'react-i18next';
import { GameToken, type GameTokenKind } from '../tokens/GameToken';
import { PaperBubble } from './PaperBubble';
import './counter_bubble.css';

/** What one button of the bubble says it does and whether it is off, as a stepper's side. */
export interface BubbleSide {
  label: string;
  disabled: boolean;
}

/**
 * One count the bubble steps (`CounterBubble`): its name (`label`, shown over its buttons when the
 * bubble steps more than one count), the count as shown (`value`), its − (`lower`) and + (`raise`),
 * and `onStep` with −1 or +1 for the count as shown.
 */
export interface BubbleCount {
  label: string;
  value: string;
  lower: BubbleSide;
  raise: BubbleSide;
  onStep: (delta: -1 | 1) => void;
}

/**
 * A button under the counts that places the first token of a kind the card holds none of
 * (`TokenBubble`): the token's face, named for what it does (`label`).
 */
export interface BubblePlace {
  kind: GameTokenKind;
  label: string;
  disabled: boolean;
  onPlace: () => void;
}

/**
 * A way to take away what the bubble counts (a scenario's counter, MI.14b), under its counts:
 * a delete icon pill named for what it removes (`label`).
 */
export interface BubbleRemove {
  label: string;
  disabled: boolean;
  onRemove: () => void;
}

/**
 * The − / + bubble of the counts on a card (M6.9, M6.10): opened by a double tap on the counter
 * or the card (`anchor`), it stands on paper over it, pointing at it, titled with what it changes
 * (`title`, such as "Roland Banks · Health" or "Study"), over each count (`counts`) between a −
 * and a + the size of a touch target; a count is named over its buttons where there are several
 * (a location's clues and doom). Under them, a row of tokens to place (`place`) starts a count of
 * a kind the card holds none of, or a Remove for a count the players added themselves (`remove`).
 * Each tap is one step. It is a `PaperBubble`, which places it and
 * closes it (`onClose`) on a press away, Escape, a scroll or a resize.
 */
export function CounterBubble({
  anchor,
  title,
  counts,
  place = [],
  remove,
  onClose,
}: {
  anchor: Element;
  title: string;
  counts: readonly BubbleCount[];
  place?: readonly BubblePlace[];
  remove?: BubbleRemove;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <PaperBubble anchor={anchor} title={title} kind="counter" onClose={onClose}>
      {counts.map((count) => (
        <section key={count.label} aria-label={count.label}>
          {counts.length > 1 && <h3>{count.label}</h3>}
          <button
            type="button"
            aria-label={count.lower.label}
            disabled={count.lower.disabled}
            onClick={() => count.onStep(-1)}
          >
            −
          </button>
          <output>{count.value}</output>
          <button
            type="button"
            aria-label={count.raise.label}
            disabled={count.raise.disabled}
            onClick={() => count.onStep(1)}
          >
            +
          </button>
        </section>
      ))}
      {place.length > 0 && (
        <footer role="group" aria-label={t('tokens.place')}>
          {place.map((token) => (
            <button
              key={token.kind}
              type="button"
              aria-label={token.label}
              disabled={token.disabled}
              onClick={token.onPlace}
            >
              <GameToken kind={token.kind} />
            </button>
          ))}
        </footer>
      )}
      {remove && (
        <footer>
          <button
            type="button"
            data-icon="delete"
            data-part="remove"
            aria-label={remove.label}
            disabled={remove.disabled}
            onClick={remove.onRemove}
          >
            {t('header.removeCaption')}
          </button>
        </footer>
      )}
    </PaperBubble>
  );
}
