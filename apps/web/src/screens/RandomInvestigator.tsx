import { useTranslation } from 'react-i18next';
import type { BoardView } from '@arkham/engine';
import { usePlay } from './PlayContext';
import { useRandomPick } from './useRandomPick';

/**
 * "A random investigator" (Locked Inside, MH.7b): a pill on the scenario card that picks one of the
 * active investigators at random (`useRandomPick`) and names who it picked. Shown only while more
 * than one investigator plays, since one leaves nothing to pick.
 */
export function RandomInvestigator({ board }: { board: BoardView }) {
  const { t } = useTranslation();
  const { busy } = usePlay();
  const random = useRandomPick(board);
  const active = board.investigators.filter((investigator) => investigator.status === 'active');
  if (active.length < 2) return null;
  const picked = random.picked && 'investigator' in random.picked ? random.picked : undefined;
  return (
    <footer>
      {picked && (
        <p>
          {t('header.pickedInvestigator', { name: board.investigator(picked.investigator).name })}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => random.pick({ investigators: active.map(({ id }) => id) })}
      >
        {t('header.pickInvestigator')}
      </button>
    </footer>
  );
}
