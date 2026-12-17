import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Reliance } from '@arkham/engine';
import type { GameLogSource } from '../state/appStore';
import { automaticChanges } from './gameLog';
import { LineText } from './LineText';
import { Notice } from '../screens/Notice';

/**
 * What the game did by itself in the step just played (`automaticChanges`, M3.13a): the doom of
 * the mythos phase, the resources of the upkeep. It asks nothing, so it never holds up play: it
 * stays at the foot of the map, like every notice, until OK or the next step. Only a step played
 * while the screen is open shows one: the step the game opened at, or went back to with Undo, has
 * been seen before.
 */
export function ChangesNotice({
  log,
  reliance,
}: {
  log: GameLogSource;
  /** How much the players rely on the helpers, which decides the changes told (`showsNotice`). */
  reliance: Reliance;
}) {
  const { t } = useTranslation();
  const changes = useMemo(
    () => automaticChanges(t, log.ctx, log.state, log.entries, reliance),
    [t, log.ctx, log.entries, log.state, reliance],
  );
  const [previous, setPrevious] = useState({ length: log.entries.length, step: changes?.step });
  const [shown, setShown] = useState<string>();
  // Worked out while rendering rather than in an effect, so the notice shows with the step's board.
  if (log.entries.length !== previous.length || changes?.step !== previous.step) {
    setPrevious({ length: log.entries.length, step: changes?.step });
    setShown(log.entries.length > previous.length ? changes?.step : undefined);
  }
  if (changes === undefined || shown !== changes.step) return null;

  return (
    <Notice
      kicker={t('changes.label')}
      data-part="changes"
      actions={[{ label: t('notice.dismiss'), onClick: () => setShown(undefined) }]}
    >
      <ul>
        {changes.lines.map((line, index) => (
          <li key={index}>
            <LineText line={line} />
          </li>
        ))}
      </ul>
      <p>{t('changes.correct')}</p>
    </Notice>
  );
}
