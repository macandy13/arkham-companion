import { useTranslation } from 'react-i18next';

/**
 * The box at the foot of a small page (a pawn's move, a refusal, what the game did) that lets the
 * page leave the board free to play on, or block it again (MO.8, `Settings.smallPages`). Ticking
 * it changes the setting for every small page to come, as well as the page it sits on.
 */
export function FreeBoardBox({
  free,
  onFree,
}: {
  /** Whether the small pages leave the board free now. */
  free: boolean;
  onFree: (free: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <label data-part="free-board">
      <input type="checkbox" checked={free} onChange={(event) => onFree(event.target.checked)} />
      {t('smallPages.leaveBoardFree')}
    </label>
  );
}
