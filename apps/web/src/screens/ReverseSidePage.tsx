import { useTranslation } from 'react-i18next';
import { sideTextOf } from '@arkham/carddata';
import type { CardFaceView, DecisionView } from '@arkham/engine';
import { printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { usePlay } from './PlayContext';

/**
 * The page of an advancing agenda's or act's reverse side (the engine's `reverseSide` decision),
 * which the players read before the next card becomes current: the story and instructions it
 * prints, from the card catalog, under a line saying what is left to them, then Undo, Keep this
 * card where the engine offers it (a reverse side that keeps the card with its doom removed:
 * `FlipBackOver`) and Done, the brass primary, which lets the deck go on. Meanwhile the players
 * lower the dialog and do on the board what the app doesn't, as the engine takes those by-hand
 * steps while the page waits (`CommandSpec.byHand`). The dialog shows the card's back
 * (`reverseSideCard`).
 */
export function ReverseSidePage({ decision }: { decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const text = sideTextOf(useCardTexts(decision.card?.code), 'back');
  // Done, which lets the advance go on, comes first (`reverseSideDecision`).
  const [done, ...others] = decision.options;
  return (
    <>
      {printedLength(text) > 0 && (
        <div data-part="text">{printedText(text, { flavorFirst: true })}</div>
      )}
      <p>{t('decision.reverseSideHint')}</p>
      <footer>
        <button type="button" disabled={busy} onClick={() => void actions.undo()}>
          {t('header.undo')}
        </button>
        {others.map((option) => (
          <button
            key={option}
            type="button"
            disabled={busy}
            onClick={() => void actions.answer(option)}
          >
            {t(decision.labels?.[option] ?? option, { defaultValue: option })}
          </button>
        ))}
        <button
          type="button"
          data-primary
          disabled={busy || done === undefined}
          onClick={() => done !== undefined && void actions.answer(done)}
        >
          {t('decision.reverseSideDone')}
        </button>
      </footer>
    </>
  );
}

/**
 * The card a `reverseSide` decision's dialog shows: its back, whose picture the players read, with
 * its front as the side a tap turns it to.
 */
export function reverseSideCard(card: CardFaceView): CardFaceView {
  const { image, backImage, ...rest } = card;
  return {
    ...rest,
    ...(backImage === undefined ? {} : { image: backImage }),
    ...(image === undefined ? {} : { backImage: image }),
  };
}
