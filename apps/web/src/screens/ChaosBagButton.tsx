import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, ChaosToken } from '@arkham/engine';
import { ChaosTokenFace } from '../tokens/ChaosTokenFace';
import { CardDialog } from './CardDialog';
import { ChaosBag } from './ChaosBag';
import './chaos_bag.css';

/**
 * The tokens the pile shows: three symbol tokens, recognisable at a glance, drawn without their
 * names (a number token would print its figure, visible text the button's name lacks).
 */
const PILE = ['elderSign', 'skull', 'tablet'] as const satisfies readonly ChaosToken[];

/**
 * The chaos bag in the header (ME.32a): a small pile of chaos tokens (MF.7) with the number of
 * tokens in the bag (`BoardView.chaosBag`) on a badge, at the end of the token pool's tokens
 * (`TokenPool`), where it reads as one more token place instead of standing out beside the cards. A tap opens the bag in a dialog of its own on the page shell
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
        <span data-part="bag-stack">
          {PILE.map((token) => (
            <ChaosTokenFace key={token} token={token} named={false} />
          ))}
        </span>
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
