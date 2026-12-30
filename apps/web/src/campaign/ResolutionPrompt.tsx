import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { StoreApi } from 'zustand/vanilla';
import type { AppState, OpenGame } from '../state/app_state';
import { ResolutionDialog } from './ResolutionDialog';
import { ResolutionInLogDialog } from './ResolutionInLogDialog';

/**
 * Opens the resolution dialog over an ended game (`OpenGame.resolution`) and, once the players
 * write it into the campaign log (`AppState.writeResolution`), goes to the campaign screen. "Not
 * yet", or "Done" in a standalone game, closes it until the game is opened again, so the players
 * can still look at the table. An ended game whose resolution the log holds already (`OpenGame.inLog`)
 * offers the log instead (`ResolutionInLogDialog`).
 */
export function ResolutionPrompt({
  store,
  open,
}: {
  readonly store: StoreApi<AppState>;
  readonly open: OpenGame;
}) {
  const navigate = useNavigate();
  const [later, setLater] = useState(false);
  const [failed, setFailed] = useState(false);
  const resolution = open.resolution;
  if (later) return null;
  const { inLog } = open;
  if (inLog !== undefined)
    return (
      <ResolutionInLogDialog
        scenarioId={open.state.meta.scenarioId}
        busy={open.busy}
        onOpenLog={() => void navigate(`/campaign/${inLog}`)}
        onLater={() => setLater(true)}
      />
    );
  if (resolution === undefined) return null;
  return (
    <ResolutionDialog
      resolution={resolution}
      busy={open.busy}
      failed={failed}
      onLater={() => setLater(true)}
      onWrite={(outcome, confirmed) => {
        store
          .getState()
          .writeResolution(outcome, confirmed)
          .then(() => navigate(`/campaign/${resolution.campaignId}`))
          .catch((error: unknown) => {
            console.warn('The resolution could not be written into the campaign log.', error);
            setFailed(true);
          });
      }}
    />
  );
}
