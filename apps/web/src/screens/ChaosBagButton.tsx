import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView } from '@arkham/engine';
import { BagDrawing } from './BagDrawing';
import { CardDialog } from './CardDialog';
import { ChaosBag } from './ChaosBag';
import './chaos_bag.css';

/**
 * The chaos bag in the header (ME.32a): our drawing of a cloth bag with the number of tokens in
 * it (`BoardView.chaosBag`), at the header's left end (ME.32c), the token pool's counterpart at
 * its right, where the players find it apart from the cards. A tap opens the bag in a dialog of its own on the page shell
 * (`CardDialog` without a card), where the players pull, seal, release and add tokens
 * (`ChaosBag`). The scenario card's page used to hold it under its rows, where it was hard to find.
 */
export function ChaosBagButton({ board }: { board: BoardView }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = board.chaosBag.length;
  return (
    <>
      <button
        type="button"
        data-part="chaos-bag-button"
        aria-label={t('chaosBag.open', { count })}
        onClick={() => setOpen(true)}
      >
        <BagDrawing />
        <data value={count}>{count}</data>
      </button>
      {open && (
        <CardDialog
          name="chaos-bag"
          title={t('chaosBag.title')}
          onCancel={() => setOpen(false)}
          onClose={() => setOpen(false)}
        >
          <ChaosBag board={board} />
        </CardDialog>
      )}
    </>
  );
}
