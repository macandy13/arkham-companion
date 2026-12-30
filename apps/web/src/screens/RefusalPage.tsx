import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, Rejection } from '@arkham/engine';
import { FreeBoardBox } from './FreeBoardBox';
import { ModalDialog } from './ModalDialog';
import { rejectionText } from './rejectionText';

/**
 * Says why the last action was refused (`OpenGame.rejection`) as a small page centred over the
 * board (MO.5), in the guide's frame like every other page of the game: "Not possible" as its
 * title, the reason in the players' words, naming the cards and investigators it is about, read
 * from `board` (`rejectionText`), and OK. A refusal stops the players' own action, so it waits
 * for OK rather than slipping past at the foot of the map. A plain dialog, not an `alertdialog`,
 * whose submit base.css draws red for removing something: OK is the page's ordinary brass action.
 */
export function RefusalPage({
  rejection,
  board,
  onDismiss,
  freeBoard,
}: {
  rejection: Rejection;
  board: BoardView;
  onDismiss: () => void;
  /** Whether it leaves the board free, and the box at its foot that changes that (MO.8). */
  freeBoard?: ComponentProps<typeof FreeBoardBox>;
}) {
  const { t, i18n } = useTranslation();
  return (
    <ModalDialog
      aria-labelledby="refusal-title"
      aria-describedby="refusal-reason"
      data-dialog="refusal"
      modal={!freeBoard?.free}
      onCancel={onDismiss}
    >
      <h2 id="refusal-title">{t('toast.label')}</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onDismiss();
        }}
      >
        <p id="refusal-reason">{rejectionText(t, i18n.language, board, rejection)}</p>
        <footer>
          {freeBoard && <FreeBoardBox {...freeBoard} />}
          <button type="submit">{t('toast.dismiss')}</button>
        </footer>
      </form>
    </ModalDialog>
  );
}
