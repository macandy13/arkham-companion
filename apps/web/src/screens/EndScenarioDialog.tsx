import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ResolutionId } from '@arkham/engine';
import { resolutionMark, resolutionNumber } from '../scenarios/scenarioCatalog';
import { ConfirmDialog } from './ConfirmDialog';
import { ChoiceRows } from './ChoiceRows';

/**
 * Ends the scenario by hand (MC2.19), from the play screen's menu: the scenario's `resolutions`
 * (`BoardView.resolutions`) as radios, the first one picked, for an ending the engine leaves to
 * the players. `onEnd` plays the picked one (a performed `EndScenario`); the resolution dialog
 * then opens over the ended game as after any other ending, where the players can still pick
 * "No resolution".
 */
export function EndScenarioDialog({
  scenarioName,
  resolutions,
  onEnd,
  onCancel,
}: {
  /** The scenario's name, the question's kicker. */
  readonly scenarioName: string;
  readonly resolutions: readonly ResolutionId[];
  readonly onEnd: (resolution: ResolutionId) => void;
  readonly onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState(resolutions[0]);
  return (
    <ConfirmDialog
      kicker={scenarioName}
      title={t('header.endScenarioTitle')}
      confirmLabel={t('header.endScenarioConfirm')}
      onConfirm={() => {
        if (picked !== undefined) onEnd(picked);
      }}
      onCancel={onCancel}
    >
      <p>{t('header.endScenarioText')}</p>
      <ChoiceRows
        legend={t('header.endScenarioPick')}
        name="end-scenario-resolution"
        rows={resolutions.map((resolution) => ({
          key: resolution,
          label: t('resolution.numbered', { n: resolutionNumber(resolution) }),
          mark: resolutionMark(resolution),
        }))}
        picked={picked}
        onPick={setPicked}
      />
    </ConfirmDialog>
  );
}
