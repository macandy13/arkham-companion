import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useReturnHere } from './AppBar';
import { NavLink } from 'react-router';
import type { StoreApi } from 'zustand/vanilla';
import { type BoardView, type CampaignLog, endScenario, ROUND_PHASES } from '@arkham/engine';
import type { AppState, OpenGame } from '../state/appStore';
import { GameLogDialog } from '../log/GameLogDialog';
import { EndScenarioDialog } from './EndScenarioDialog';
import { GameExportButton } from './GameExportButton';
import { Menu } from './Menu';
import { OfflineMark } from './OfflineMark';
import { RemindersButton } from './RemindersDialog';
import { SavePicturesButton } from './SavePicturesButton';
import { usePlay } from './PlayContext';
import { turnIsTheStep } from '../investigators/turnSteps';
import { logEntry } from './writeInLog';
import { findCampaign } from '../scenarios/scenarioCatalog';
import type { LogEntryWriting } from '../log/GameLogDialog';
import type { GameActions } from '../state/gameActions';

/**
 * The play screen's status row under the header, as in the prototype: the round as its heading,
 * the phase track with the current phase marked, then "Next", which runs the phase assistant, and
 * round icon buttons for undo, the reminders (`RemindersButton`, MH.4d2), the game log
 * (`GameLogDialog`) and the menu. A phone
 * has room for only Next, undo and the menu at a touch size, so the menu also holds the game log,
 * which the stylesheet shows there only on a phone (game.css), and "End the scenario" with a
 * resolution the players pick (`EndScenarioDialog`), for an ending the engine leaves to them. The board's counts change in place
 * through their − / + bubbles (`CounterBubble`, M6.10), so there is no mode for corrections.
 * Next is the row's primary (`data-primary`, the brass pill) unless an investigator's turn is the
 * step at hand (`turnIsTheStep`, MI.13): then their panel's Start turn or End is the one brass step
 * and Next an outlined pill. Its buttons wait while a step is queued (`OpenGame.busy`), since a second tap would act
 * on whatever the first one leaves open; the log opens meanwhile, only its going back and writing
 * wait. Until the game ends, the log takes the players' own entries (`logEntry`): a campaign log
 * line in a campaign game, a note in a standalone one.
 * `board` is the open game's `OpenGame.board`.
 */
export function GameStatus({
  store,
  open,
  board,
}: {
  store: StoreApi<AppState>;
  open: OpenGame;
  board: BoardView;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const { log } = open;
  const scenarioName = open.scenarioNameKey ? t(open.scenarioNameKey) : t('header.thisGame');
  const [logOpen, setLogOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  return (
    <section id="status" aria-labelledby="status-round">
      <h2 id="status-round">
        {board.phase === 'setup'
          ? t('games.phases.setup')
          : t('header.round', { round: board.round })}
      </h2>
      <ol aria-label={t('header.phases')}>
        {ROUND_PHASES.map((phase) => (
          <li key={phase} aria-current={phase === board.phase ? 'step' : undefined}>
            {t(`games.phases.${phase}`)}
          </li>
        ))}
      </ol>
      <button
        type="button"
        data-primary={turnIsTheStep(board) ? undefined : ''}
        disabled={busy}
        onClick={() => void actions.nextPhase()}
      >
        {t('header.next')}
      </button>
      <button
        type="button"
        data-icon="undo"
        aria-label={t('header.undo')}
        disabled={busy || !open.canUndo}
        onClick={() => void actions.undo()}
      />
      <RemindersButton board={board} />
      {log && <LogButton onOpen={() => setLogOpen(true)} />}
      {log && logOpen && (
        <GameLogDialog
          log={log}
          scenario={open.scenarioNameKey ? t(open.scenarioNameKey) : undefined}
          reliance={open.reliance}
          onRelianceChange={(reliance) => void store.getState().setReliance(reliance)}
          onGoBack={busy ? undefined : (step) => void actions.undoTo(step)}
          writing={board.ended ? undefined : logWriting(log.state.campaign, busy, actions)}
          onClose={() => setLogOpen(false)}
        />
      )}
      <OfflineMark />
      <GameMenu store={store} heading={scenarioName}>
        {(close) => (
          <>
            {log && (
              <li>
                <LogButton
                  inMenu
                  onOpen={() => {
                    close();
                    setLogOpen(true);
                  }}
                />
              </li>
            )}
            <li>
              <SavePicturesButton board={board} />
            </li>
            {board.resolutions.length > 0 && (
              <li>
                <button
                  type="button"
                  data-icon="campaign-log"
                  aria-haspopup="dialog"
                  disabled={busy || board.ended}
                  onClick={() => {
                    close();
                    setEnding(true);
                  }}
                >
                  {t('header.endScenario')}
                </button>
              </li>
            )}
          </>
        )}
      </GameMenu>
      {ending && (
        <EndScenarioDialog
          scenarioName={scenarioName}
          resolutions={board.resolutions}
          onEnd={(resolution) => {
            setEnding(false);
            void actions.perform(endScenario(resolution));
          }}
          onCancel={() => setEnding(false)}
        />
      )}
    </section>
  );
}

/** The button that opens the game log, an icon in the status row, named in the menu (`inMenu`). */
function LogButton({ onOpen, inMenu = false }: { onOpen: () => void; inMenu?: boolean }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      data-icon="log"
      aria-label={inMenu ? undefined : t('log.open')}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      {inMenu && t('log.open')}
    </button>
  );
}

/**
 * The play screen's menu behind a round icon button (MD.5a): the game's own entries under the
 * scenario's name (the status row's buttons a phone moves into it, given by `children` with the
 * way to close the menu as they act, and the game's export), then the way back to the game list,
 * the settings and About, which the title bar holds on the other screens; the table skins stay in
 * Settings alone (MI.15a).
 * The play screen leaves the title bar out, so the table keeps its height.
 */
function GameMenu({
  store,
  heading,
  children,
}: {
  store: StoreApi<AppState>;
  /** Heads the game's own entries: the scenario's name, or "This game" without one. */
  heading: string;
  children: (close: () => void) => ReactNode;
}) {
  const { t } = useTranslation();
  const here = useReturnHere();
  return (
    <Menu icon="menu" label={t('header.menu')} navLabel={t('nav.label')}>
      {(close) => (
        <div>
          <section aria-labelledby="game-menu-game">
            <h3 id="game-menu-game">{heading}</h3>
            <ul>
              {children(close)}
              <li>
                <GameExportButton store={store} />
              </li>
            </ul>
          </section>
          <hr />
          <ul>
            <li>
              <NavLink to="/" data-icon="games">
                {t('header.allGames')}
              </NavLink>
            </li>
            <li>
              <NavLink to="/settings" state={here} data-icon="settings">
                {t('settings.title')}
              </NavLink>
            </li>
            <li>
              <NavLink to="/about" state={here} data-icon="about">
                {t('about.title')}
              </NavLink>
            </li>
          </ul>
        </div>
      )}
    </Menu>
  );
}

/**
 * How the game log writes the players' own entry (`logEntry`): into a section of the game's copy of
 * the campaign log `campaignLog`, whose campaign names the sections, or as a note in a standalone
 * game.
 */
function logWriting(
  campaignLog: CampaignLog | undefined,
  busy: boolean,
  actions: GameActions,
): LogEntryWriting {
  const entry = campaignLog && findCampaign(campaignLog.definitionId);
  return {
    ...(entry && { sections: { sheets: entry.definition.log.sheets, storyKey: entry.storyKey } }),
    busy,
    entry: (words, section) => logEntry(campaignLog, words, section),
    note: (words) => logEntry(undefined, words, { kind: 'notes' }),
    onWrite: (step) => void actions.perform(step),
  };
}
