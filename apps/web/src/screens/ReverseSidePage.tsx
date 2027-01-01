import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { sideTextOf, type SideText } from '@arkham/carddata';
import type { DecisionView } from '@arkham/engine';
import { printedSideOf } from '../catalog/cardFace';
import { cardLines, printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import type { LogLine } from '../log/gameLog';
import { usePlay } from './PlayContext';
import { TaskRows } from './TaskRows';

/**
 * What the game did by itself in the step that opened the reverse side's page, in the log's words
 * (`changesAsking`): the game screen works it out from the log, which the page doesn't hold. It
 * holds the back's own changes, caused by the card, and those of whatever else changed the board in
 * the same step (the mythos phase's doom that advanced the agenda).
 */
export const DoneByAppContext = createContext<readonly LogLine[]>([]);

/**
 * The first page of an advancing agenda's or act's reverse side (the engine's `readReverseSide`
 * decision), shown as it turns over, before the app runs what it can of it: its story and its
 * instructions whole, from the card catalog, so the players know what is happening before any
 * test or question the back asks; a line saying Continue lets the app do its part, then Undo and
 * Continue, the primary. The second page (`ReverseSidePage`) follows once the app is done.
 */
export function ReadReverseSidePage({ decision }: { decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const text = useBackText(decision);
  const [next] = decision.options;
  return (
    <>
      {printedLength(text) > 0 && (
        <div data-part="text">{printedText(text, { flavorFirst: true })}</div>
      )}
      <p>{t('decision.readReverseSideHint')}</p>
      <footer>
        <button type="button" disabled={busy} onClick={() => void actions.undo()}>
          {t('header.undo')}
        </button>
        <button
          type="button"
          data-primary
          disabled={busy || next === undefined}
          onClick={() => next !== undefined && void actions.answer(next)}
        >
          {t('decision.reverseSideContinue')}
        </button>
      </footer>
    </>
  );
}

/**
 * The page of an advancing agenda's or act's reverse side (the engine's `reverseSide` decision),
 * which the players read before the next card becomes current: the story it prints, from the card
 * catalog, then what the app did of its instructions as rows ticked already (`DoneByAppContext`;
 * or, where it did nothing, as a scenario not automated yet runs none, a line saying so and the
 * instructions themselves as the job left to the players at the table (`TaskRows`). Under them
 * Undo, Keep this card where the engine offers it (a reverse side that keeps the card with its
 * doom removed: `FlipBackOver`) and Done, the primary, which lets the deck go on. Meanwhile
 * the players lower the dialog and do on the board what the app doesn't, as the engine takes
 * those by-hand steps while the page waits (`CommandSpec.byHand`). The dialog shows the card's
 * back (`CardDialog`'s `side`), and its card zoom opens on the back too. Where the app ran part of
 * the back (changes caused by the card itself), its list stands for the instructions, with a line to adjust by hand what it missed: the
 * players read them on the first page, and listing them again as a job asked them to redo what
 * the app did. The instructions are the job only where the app ran nothing of the back, even when
 * something else changed the board in the same step.
 */
export function ReverseSidePage({ decision }: { decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const doneByApp = useContext(DoneByAppContext);
  const { text, flavor } = useBackText(decision);
  // Done, which lets the advance go on, comes first (`reverseSideDecision`).
  const [done, ...others] = decision.options;
  return (
    <>
      {flavor !== undefined && (
        <div data-part="text">{printedText({ flavor }, { flavorFirst: true })}</div>
      )}
      {doneByApp.length > 0 ? (
        <TaskRows
          legend={t('decision.doneByApp')}
          tasks={doneByApp.map(({ text, cause }) => ({
            kind: 'effect',
            text,
            // A rule or another card's ability can change the board in the same step (the mythos
            // phase that advanced the agenda), so those name what did it; the back's own don't.
            ...(cause !== undefined && cause !== decision.about && { from: cause }),
            done: true,
          }))}
        />
      ) : (
        <p>{t('decision.doneByAppNone')}</p>
      )}
      {/* Only the back's own changes stand for its instructions; a list of other causes' changes
          (mythos doom) leaves all of them to the table. */}
      {doneByApp.some(({ cause }) => cause === decision.about) ? (
        <p>{t('decision.doneByAppAdjust')}</p>
      ) : (
        <>
          <TaskRows
            legend={t('tableTasks.title')}
            tasks={[
              text === undefined
                ? {
                    kind: 'effect',
                    text: t('tableTasks.cardText'),
                    from: t('tableTasks.cardTextNote'),
                  }
                : { kind: 'effect', text: cardLines(text), from: t('tableTasks.doIt') },
            ]}
          />
          <p>{t('decision.reverseSideHint')}</p>
        </>
      )}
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
 * What the back of the decision's agenda or act prints, from the card catalog: the card its back is
 * printed as where that is a card of its own (`printedSideOf`: Threads of Fate's act 1s).
 */
function useBackText({ card }: DecisionView): SideText {
  const printed = card && printedSideOf(card, 'back');
  return sideTextOf(useCardTexts(printed?.code), printed?.side ?? 'back');
}
