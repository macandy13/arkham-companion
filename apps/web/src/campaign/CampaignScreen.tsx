import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import {
  campaign,
  campaignId as toCampaignId,
  type CampaignCommand,
  type CampaignId,
  type CampaignInvestigator,
  type CampaignLog,
  type GameSummary,
  type InterludeDefinition,
  type PlayedScenario,
  type ScenarioId,
  type ScenarioOutcome,
  type StoredCampaignEvent,
  type SupplyId,
} from '@arkham/engine';
import type { CatalogSource } from '../catalog/useCatalog';
import type { AppState, GameLogSource } from '../state/app_state';
import { GameLogDialog } from '../log/GameLogDialog';
import { CampaignHistoryDialog } from './CampaignHistoryDialog';
import {
  findCampaign,
  findScenario,
  resolutionNumber,
  scenarioCardName,
} from '../scenarios/scenarioCatalog';
import { assertNever, range } from '@arkham/util';
import { useAppBar, type ScreenActions } from '../screens/AppBar';
import { downloadCampaignExport } from '../screens/downloadFile';
import { ColumnBubble, type ColumnField } from './ColumnBubble';
import { CampaignSheets } from './CampaignSheets';
import { InterludeDialog } from './InterludeDialog';
import { NextScenarioDialog } from './NextScenarioDialog';
import { ResolutionUndo } from './ResolutionUndo';
import { Tally } from './Tally';
import '@fontsource/felipa/latin-400.css';
import '@fontsource/libre-caslon-text/latin-700.css';
import './campaign_log.css';
import { Spinner } from '../brand/AppMark';

/**
 * Route `/campaign/:id`: the campaign log, drawn after the campaign log sheet of the Core Set
 * (docs/product.md "Campaign screen"): an index card with a column per investigator, a napkin
 * with the scenarios, each played one ticked with its resolution, then the campaign notes and the
 * campaign's own sheets (`CampaignSheets`); each scenario's games open their game log
 * (`PlayedGameLog`), so the players can look back at how it went; once the campaign is over, the card says how it ended
 * (`CampaignOver`). Below them, a button opens the interlude due before the next scenario
 * (`InterludeDialog`), or a link continues the scenario in play, or a button sets the next one up
 * (`NextScenarioDialog`), and
 * after a resolution or an interlude was written a toast offers to take it back (`ResolutionUndo`).
 * Opened from the play screen's menu, its way back returns to the game (`AppBarContent.returns`).
 * The app bar's menu opens the log's history (`CampaignHistoryDialog`), every change written into
 * it with when and why, and exports the campaign with its games under its title, as its cover on
 * home does, so the players can back it up or carry it to another device from the log itself.
 */
export function CampaignScreen({
  store,
  catalog,
}: {
  store: StoreApi<AppState>;
  catalog: CatalogSource;
}) {
  const { t } = useTranslation();
  // The route only matches with an `:id` segment; the fallback only satisfies the type.
  const campaignId = toCampaignId(useParams().id ?? '');
  const opened = useStore(store, (s) => s.campaign);
  const written = useStore(store, (s) => s.writtenResolution);
  const [correcting, setCorrecting] = useState(false);
  const [reading, setReading] = useState<GameSummary>();
  const stopReading = useCallback(() => setReading(undefined), []);
  const [readingHistory, setReadingHistory] = useState(false);
  const stopReadingHistory = useCallback(() => setReadingHistory(false), []);
  const shown = opened?.campaignId === campaignId ? opened : undefined;
  const entry = shown && findCampaign(shown.log.definitionId);
  const name = shown && (entry ? t(entry.nameKey) : shown.title);
  const title = shown?.title;
  const actions = useMemo<ScreenActions | undefined>(
    () =>
      title === undefined
        ? undefined
        : {
            heading: title || t('appBar.campaignLog'),
            entries: [
              {
                label: t('campaignHistory.open'),
                icon: 'log',
                onSelect: () => setReadingHistory(true),
              },
              {
                label: t('games.export'),
                icon: 'export',
                onSelect: () => {
                  downloadCampaignExport(store, campaignId, title).catch((error: unknown) => {
                    console.warn(`The campaign ${campaignId} could not be exported.`, error);
                  });
                },
              },
            ],
          },
    [t, store, campaignId, title],
  );
  useAppBar({
    title: name ?? t('appBar.campaignLog'),
    subtitle: name && t('appBar.campaignLog'),
    up: '/',
    returns: true,
    actions,
  });

  useEffect(() => {
    void store.getState().openCampaign(campaignId);
  }, [store, campaignId]);

  if (opened === null) return <p role="alert">{t('campaignLog.missing')}</p>;
  if (!shown)
    return (
      <p>
        <Spinner />
        {t('campaignLog.loading')}
      </p>
    );
  const { log, games } = shown;
  const supplies = entry?.definition.log.supplies ?? [];
  const correct = (commands: readonly CampaignCommand[]) => {
    setCorrecting(true);
    return store
      .getState()
      .correctCampaign(commands)
      .finally(() => setCorrecting(false));
  };

  return (
    <article id="campaign-log" aria-labelledby="campaign-name">
      <section id="campaign-investigators" aria-labelledby="campaign-investigators-title">
        <header>
          <p>{t('campaignLog.title')}</p>
          <h1 id="campaign-name">{name}</h1>
        </header>
        {log.result && <CampaignOver log={log} endedAt={shown.endedAt} />}
        <h2 id="campaign-investigators-title">{t('campaignLog.investigators')}</h2>
        <ol>
          {log.investigators.map((member) => (
            <InvestigatorColumn
              key={member.code}
              member={member}
              supplies={supplies}
              busy={correcting}
              onCorrect={(commands) => {
                correct(commands).catch((error: unknown) => {
                  console.warn('The correction could not be written into the log.', error);
                });
              }}
            />
          ))}
          {range(campaign.MAX_TEAM_SIZE - log.investigators.length).map((blank) => (
            <InvestigatorColumn key={blank} supplies={supplies} />
          ))}
        </ol>
      </section>
      <ScenarioList log={log} games={games} onReadLog={setReading} />
      {reading && <PlayedGameLog store={store} game={reading} onClose={stopReading} />}
      {readingHistory && (
        <CampaignHistory
          store={store}
          campaignId={campaignId}
          campaignName={name ?? shown.title}
          storyKey={shown.storyKey}
          scenarioIds={log.scenarioIds}
          onClose={stopReadingHistory}
        />
      )}
      {entry && (
        <CampaignSheets
          log={log}
          entry={entry}
          busy={correcting}
          onWrite={(key, value) => correct([campaign.writeStory(key, value)])}
        />
      )}
      <NextStep
        store={store}
        catalog={catalog}
        campaignId={campaignId}
        log={log}
        games={games}
        interlude={shown.interlude}
        storyKey={shown.storyKey}
      />
      {written?.campaignId === campaignId && (
        <ResolutionUndo
          kind={written.kind}
          onUndo={() => store.getState().undoResolution()}
          onDismiss={() => store.getState().dismissWrittenResolution()}
        />
      )}
    </article>
  );
}

/**
 * How the campaign ended (MC1.6f), under the card's head: a stamp with the result (won, lost or
 * survived) and the day it ended, then which ending to read aloud when the last scenario's
 * resolution ended it; a campaign lost earlier, with no investigator left to replace a fallen
 * one, has none to read.
 */
function CampaignOver({
  log,
  endedAt,
}: {
  readonly log: CampaignLog;
  /** Epoch ms of `CampaignEnded` (`OpenCampaign.endedAt`). */
  readonly endedAt: number | undefined;
}) {
  const { t, i18n } = useTranslation();
  const last = log.playedScenarios.at(-1);
  const finished = log.position === log.scenarioIds.length;
  const scenario = last && findScenario(last.scenarioId);
  const ended = endedAt === undefined ? undefined : new Date(endedAt);
  return (
    <>
      <section id="campaign-result" aria-labelledby="campaign-result-title">
        <h2 id="campaign-result-title">{t('campaignLog.over')}</h2>
        <p>{t(`campaignLog.result.${log.result}`)}</p>
        {ended && (
          <p>
            <time dateTime={ended.toISOString()}>
              {ended.toLocaleDateString(i18n.resolvedLanguage, { dateStyle: 'long' })}
            </time>
          </p>
        )}
      </section>
      {finished && last && scenario && (
        <p id="campaign-ending">{endingToRead(last.outcome, t(scenario.nameKey))}</p>
      )}
    </>
  );

  function endingToRead(outcome: ScenarioOutcome, scenarioName: string): string {
    switch (outcome.kind) {
      case 'resolution':
        return t('campaignLog.readEnding', {
          n: resolutionNumber(outcome.id),
          scenario: scenarioName,
        });
      case 'noResolution':
        return t('campaignLog.readNoResolution', { scenario: scenarioName });
      default:
        return assertNever(outcome);
    }
  }
}

/**
 * One investigator's column of the index card, with the fields of the printed log. Without a
 * `member` only the printed labels show, like a seat on the sheet no one has taken yet; such a
 * seat is marked `data-seat="empty"`, so the phone, which stacks the columns, can leave it out.
 * A campaign with `supplies` adds the Supplies field: what the investigator still carries, a
 * supply taken more than once with its count. With `onCorrect`, a tap on the experience, a kind
 * of trauma or a living member's supplies opens its − / + bubble (`ColumnBubble`), as a tap on a
 * count does at the table.
 */
export function InvestigatorColumn({
  member,
  supplies,
  busy = false,
  onCorrect,
}: {
  readonly member?: CampaignInvestigator;
  /** The campaign's supplies (`CampaignLogLayout.supplies`); none leaves the field out. */
  readonly supplies: readonly SupplyId[];
  readonly busy?: boolean;
  /** Writes the commands of one step of a bubble into the log. */
  readonly onCorrect?: (commands: readonly CampaignCommand[]) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<{ field: ColumnField; anchor: Element }>();
  const carried = Object.entries(member?.supplies ?? {}).flatMap(([supply, count = 0]) =>
    count > 0 ? [t('campaignLog.supply', { supply: t(`supplies.${supply}`), count })] : [],
  );
  const unspentXp = member && member.xpEarned - member.xpSpent;
  const totals = ({ xpEarned, xpSpent }: CampaignInvestigator) =>
    t('campaignLog.xpTotals', { earned: xpEarned, spent: xpSpent });
  // A fallen member carries nothing any more, so only a living one's supplies change.
  const correctable = (field: ColumnField) =>
    member && onCorrect && (field !== 'supplies' || member.fate === 'alive') ? member : undefined;
  const bubbled = open && correctable(open.field);
  /** `shown` as the button that opens `field`'s bubble, where the column can be corrected. */
  const opener = (field: ColumnField, value: string | number, shown: ReactNode) => {
    const of = correctable(field);
    if (!of) return shown;
    const name = t('adjustLog.title', { name: of.name, field: t(`adjustLog.${field}`) });
    return (
      <button
        type="button"
        aria-label={t('header.counterValue', { name, value })}
        onClick={(event) => setOpen({ field, anchor: event.currentTarget })}
      >
        {shown}
      </button>
    );
  };
  return (
    <li data-seat={member ? undefined : 'empty'}>
      <dl>
        <dt>{t('campaignLog.investigator')}</dt>
        <dd>
          {member?.name}
          {member && member.fate !== 'alive' && <em>{t(`campaignLog.fate.${member.fate}`)}</em>}
        </dd>
        <dt>{t('campaignLog.unspentXp')}</dt>
        <dd>
          {member && (
            <>
              {opener(
                'xp',
                `${unspentXp}, ${totals(member)}`,
                <data value={unspentXp}>{unspentXp}</data>,
              )}
              <small>{totals(member)}</small>
            </>
          )}
        </dd>
        <dt>{t('campaignLog.trauma')}</dt>
        <dd>
          <dl>
            <dt>{t('campaignLog.physical')}</dt>
            <dd>
              {member &&
                opener(
                  'physical',
                  member.physicalTrauma,
                  <Tally
                    count={member.physicalTrauma}
                    label={t('campaignLog.traumaCount', { count: member.physicalTrauma })}
                  />,
                )}
            </dd>
            <dt>{t('campaignLog.mental')}</dt>
            <dd>
              {member &&
                opener(
                  'mental',
                  member.mentalTrauma,
                  <Tally
                    count={member.mentalTrauma}
                    label={t('campaignLog.traumaCount', { count: member.mentalTrauma })}
                  />,
                )}
            </dd>
          </dl>
        </dd>
        <dt>{t('campaignLog.earnedCards')}</dt>
        <dd>{member?.earnedCards.map(scenarioCardName).join(', ')}</dd>
        {supplies.length > 0 && (
          <>
            <dt>{t('campaignLog.supplies')}</dt>
            <dd>
              {opener(
                'supplies',
                carried.join(', ') || t('campaignLog.noSupplies'),
                // An empty field leaves nothing to tap, so a living member's says they carry none.
                carried.join(', ') || (correctable('supplies') ? t('campaignLog.noSupplies') : ''),
              )}
            </dd>
          </>
        )}
      </dl>
      {open && bubbled && onCorrect && (
        <ColumnBubble
          member={bubbled}
          field={open.field}
          supplies={supplies}
          anchor={open.anchor}
          busy={busy}
          onCorrect={onCorrect}
          onClose={() => setOpen(undefined)}
        />
      )}
    </li>
  );
}

/**
 * The napkin: the campaign's scenarios in order, the played ones ticked with their resolution.
 * Beside a scenario, a log button for each of its games (`games`, oldest first, numbered when it
 * was replayed) opens what happened in it (`onReadLog`).
 */
function ScenarioList({
  log,
  games,
  onReadLog,
}: {
  readonly log: CampaignLog;
  readonly games: readonly GameSummary[];
  readonly onReadLog: (game: GameSummary) => void;
}) {
  const { t } = useTranslation();
  return (
    <section id="campaign-scenarios" aria-labelledby="campaign-scenarios-title">
      <h2 id="campaign-scenarios-title">{t('campaignLog.scenarios')}</h2>
      <ol>
        {log.scenarioIds.map((id, i) => {
          // A replayed game doesn't tick the scenario off: it is played again.
          const played = log.playedScenarios.find((p) => p.scenarioId === id && !p.replayed);
          const scenario = findScenario(id);
          const name = scenario ? t(scenario.nameKey) : id;
          const isNext = i === log.position && log.result === undefined;
          const itsGames = games
            .filter((game) => game.scenarioId === id)
            .sort((a, b) => a.createdAt - b.createdAt);
          return (
            <li key={id} aria-current={isNext ? 'step' : undefined}>
              <label>
                <input type="checkbox" checked={played !== undefined} readOnly disabled />
                {name}
              </label>
              {played && <span>{outcomeLabel(t, played)}</span>}
              {isNext && <span>{t('campaignLog.next')}</span>}
              {itsGames.map((game, n) => (
                <button
                  key={game.gameId}
                  type="button"
                  data-icon="log"
                  aria-haspopup="dialog"
                  aria-label={
                    itsGames.length === 1
                      ? t('campaignLog.gameLog', { scenario: name })
                      : t('campaignLog.gameLogNumbered', { scenario: name, n: n + 1 })
                  }
                  onClick={() => onReadLog(game)}
                />
              ))}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * The game log of one of the campaign's games (`game`), read from the store as it opens: the play
 * screen's log page, only to read, as the game itself isn't open here.
 */
function PlayedGameLog({
  store,
  game,
  onClose,
}: {
  store: StoreApi<AppState>;
  game: GameSummary;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [log, setLog] = useState<GameLogSource>();
  useEffect(() => {
    let current = true;
    store
      .getState()
      .readGameLog(game.gameId)
      .then((read) => {
        if (!current) return;
        if (read) setLog(read);
        else {
          console.warn(`The game log of ${game.gameId} could not be read.`);
          onClose();
        }
      })
      .catch((error: unknown) => {
        console.warn(`The game log of ${game.gameId} could not be read.`, error);
        if (current) onClose();
      });
    return () => {
      current = false;
    };
  }, [store, game.gameId, onClose]);
  if (!log) return null;
  const scenario = findScenario(game.scenarioId);
  return (
    <GameLogDialog
      log={log}
      scenario={scenario ? t(scenario.nameKey) : game.title}
      onClose={onClose}
    />
  );
}

/**
 * The campaign log's history (`CampaignHistoryDialog`), its stored steps read from the store as it
 * opens.
 */
function CampaignHistory({
  store,
  campaignId,
  campaignName,
  storyKey,
  scenarioIds,
  onClose,
}: {
  store: StoreApi<AppState>;
  campaignId: CampaignId;
  campaignName: string;
  storyKey: string | undefined;
  scenarioIds: readonly ScenarioId[];
  onClose: () => void;
}) {
  const [stored, setStored] = useState<readonly StoredCampaignEvent[]>();
  useEffect(() => {
    let current = true;
    store
      .getState()
      .readCampaignHistory(campaignId)
      .then((read) => {
        if (current) setStored(read);
      })
      .catch((error: unknown) => {
        console.warn(`The history of campaign ${campaignId} could not be read.`, error);
        if (current) onClose();
      });
    return () => {
      current = false;
    };
  }, [store, campaignId, onClose]);
  if (!stored) return null;
  return (
    <CampaignHistoryDialog
      stored={stored}
      campaignName={campaignName}
      storyKey={storyKey}
      scenarioIds={scenarioIds}
      onClose={onClose}
    />
  );
}

/** How the log writes a played scenario's outcome next to its name ("R1", "no resolution"). */
function outcomeLabel(t: ReturnType<typeof useTranslation>['t'], played: PlayedScenario): string {
  const { outcome } = played;
  if (outcome.kind === 'noResolution') return t('campaignLog.noResolution');
  return t('campaignLog.resolution', { n: resolutionNumber(outcome.id) });
}

/**
 * The `interlude` due before the next scenario, first; then back to the game of the scenario in
 * play, if the campaign has one that is not over yet; otherwise the way to set the next scenario
 * up. A prologue is due before the first scenario, whose game the wizard has already set up, so
 * the interlude comes before that game's link: The Forgotten Age's supplies are bought there.
 */
function NextStep({
  store,
  catalog,
  campaignId,
  log,
  games,
  interlude,
  storyKey,
}: {
  readonly store: StoreApi<AppState>;
  readonly catalog: CatalogSource;
  readonly campaignId: CampaignId;
  readonly log: CampaignLog;
  readonly games: GameSummary[];
  readonly interlude: InterludeDefinition | undefined;
  readonly storyKey: string | undefined;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [settingUp, setSettingUp] = useState(false);
  const scenarioId = log.scenarioIds[log.position];
  const game = games.find((g) => g.scenarioId === scenarioId);
  const scenario = scenarioId && findScenario(scenarioId);
  if (!scenario || log.result) return null;
  const name = t(scenario.nameKey);
  if (interlude)
    return <InterludeStep store={store} log={log} interlude={interlude} storyKey={storyKey} />;
  if (game) {
    return (
      <footer>
        <Link to={`/game/${game.gameId}`}>{t('campaignLog.continue', { scenario: name })}</Link>
      </footer>
    );
  }
  return (
    <footer>
      <button type="button" data-primary onClick={() => setSettingUp(true)}>
        {t('nextScenario.setUp', { scenario: name })}
      </button>
      {settingUp && (
        <NextScenarioDialog
          log={log}
          entry={findCampaign(log.definitionId)}
          scenario={scenario}
          catalog={catalog}
          onCancel={() => setSettingUp(false)}
          onLose={() => store.getState().loseCampaign(campaignId)}
          onStart={async (start) => {
            const gameId = await store.getState().startNextScenario({ ...start, campaignId });
            await navigate(`/game/${gameId}`);
          }}
        />
      )}
    </footer>
  );
}

/** The interlude due before the next scenario: a button that opens it, and its dialog. */
function InterludeStep({
  store,
  log,
  interlude,
  storyKey,
}: {
  readonly store: StoreApi<AppState>;
  readonly log: CampaignLog;
  readonly interlude: InterludeDefinition;
  /** `OpenCampaign.storyKey`. */
  readonly storyKey: string | undefined;
}) {
  const { t } = useTranslation();
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = t(`${storyKey}.interludes.${interlude.id}`);
  return (
    <footer>
      <button type="button" data-primary onClick={() => setReading(true)}>
        {t('interlude.begin', { name })}
      </button>
      {reading && (
        <InterludeDialog
          log={log}
          interlude={interlude}
          storyKey={storyKey}
          busy={busy}
          failed={failed}
          onLater={() => setReading(false)}
          onWrite={(confirmed) => {
            setBusy(true);
            setFailed(false);
            store
              .getState()
              .writeInterlude(confirmed)
              .catch((error: unknown) => {
                console.warn('The interlude could not be written into the log.', error);
                setFailed(true);
              })
              .finally(() => setBusy(false));
          }}
        />
      )}
    </footer>
  );
}
