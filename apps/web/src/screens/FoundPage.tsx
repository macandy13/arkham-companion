import { useTranslation } from 'react-i18next';
import type { BoardView, EncounterCardView, ExploredLocationView } from '@arkham/engine';
import { CardDialog } from './CardDialog';
import { TaskRows } from './TaskRows';

/**
 * The page of a location an Explore found (MO.4b): its card beside the job of putting it into
 * play, with Undo and Put into play and no Done, as it waits set aside until the players place it
 * (`StepPages`).
 */
export function FoundPage({
  board,
  found,
  onPutIntoPlay,
  onUndo,
  canUndo,
  busy,
}: {
  board: BoardView;
  found: ExploredLocationView;
  onPutIntoPlay: (card: EncounterCardView) => void;
  /** Takes back the Explore that found it. */
  onUndo: () => void;
  canUndo: boolean;
  /** Whether a step is still being played, so Undo waits. */
  busy: boolean;
}) {
  const { t } = useTranslation();
  const { card, explorer, explorerStays, explorerMovesLater, explorerChooses } = found;
  const prompt = explorerStays
    ? 'encounter.foundPromptStays'
    : explorerMovesLater
      ? 'encounter.foundPromptOwnText'
      : explorerChooses
        ? 'encounter.foundPromptChoice'
        : 'encounter.foundPrompt';
  return (
    <CardDialog
      key={`found-${card.id}`}
      name="step"
      card={board.cardFace(card.id)}
      justDrawn
      kicker={t('encounter.foundLabel')}
      title={card.name}
      onCancel={(event) => event.preventDefault()}
    >
      <TaskRows
        label={t('tableTasks.title')}
        tasks={[
          {
            kind: 'effect',
            text: t(prompt, {
              card: card.name,
              name: board.investigator(explorer).name,
            }),
          },
        ]}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onPutIntoPlay(card);
        }}
      >
        <footer>
          {canUndo && (
            <button type="button" disabled={busy} onClick={onUndo}>
              {t('header.undo')}
            </button>
          )}
          <button type="submit">{t('encounter.move.putIntoPlay')}</button>
        </footer>
      </form>
    </CardDialog>
  );
}
