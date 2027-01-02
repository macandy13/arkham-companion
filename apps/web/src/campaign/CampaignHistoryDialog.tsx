import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  campaign,
  type CampaignChangeCause,
  type CampaignEvent,
  type InvestigatorCode,
  type ScenarioId,
  type ScenarioOutcome,
  type StoredCampaignEvent,
  type XpAccount,
  type XpEarnedFrom,
} from '@arkham/engine';
import { assertNever, runsBy, sum } from '@arkham/util';
import { findScenario, resolutionNumber, scenarioCardName } from '../scenarios/scenarioCatalog';
import { CardDialog } from '../screens/CardDialog';
import { useBackCloses } from '../screens/useBackCloses';
import {
  historySteps,
  investigatorNames,
  mergeSharedXp,
  type HistoryStep,
} from './campaign_history';
import { tableNoteHeading, useDescribeCommand } from './ProposedChanges';
import '../log/game_log.css';

/**
 * The campaign log's history (MF.52b): every step ever written into the log (`stored`), oldest
 * first, as the game log shows a game's steps. A heading per day the campaign was played stays on
 * top while its steps scroll by; each step says what wrote it (a scenario's resolution, an
 * interlude, or the players by hand), when, and a line per change. Experience a resolution counted
 * from the table says where it came from: the victory points of each card in the victory display,
 * the cards the resolution counted and its printed bonus (`XpEarnedFrom`), so the players can see
 * how the victory display became experience. It is the game log's page (`CardDialog` named `log`,
 * game_log.css), opened scrolled to the end, and the back gesture closes it (`useBackCloses`).
 */
export function CampaignHistoryDialog({
  stored,
  campaignName,
  storyKey,
  scenarioIds,
  onClose,
}: {
  readonly stored: readonly StoredCampaignEvent[];
  /** The page's kicker. */
  readonly campaignName: string;
  /** `CampaignEntry.storyKey` of the campaign, which words its records and names its interludes. */
  readonly storyKey: string | undefined;
  /** The campaign's scenarios in their order now (`CampaignLog.scenarioIds`). */
  readonly scenarioIds: readonly ScenarioId[];
  readonly onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const steps = useRef<HTMLOListElement>(null);
  const close = useBackCloses(onClose);
  const names = investigatorNames(stored);
  const lines = useHistoryLines(names, storyKey, scenarioIds);
  const days = runsBy(historySteps(stored), (step) =>
    new Date(step.timestamp).toLocaleDateString(i18n.language, { dateStyle: 'long' }),
  );
  useEffect(() => {
    if (steps.current) steps.current.scrollTop = steps.current.scrollHeight;
  }, []);

  return (
    <CardDialog
      name="log"
      kicker={campaignName}
      title={t('campaignHistory.title')}
      onCancel={(event) => {
        event.preventDefault();
        if (event.target === event.currentTarget) close();
      }}
      onClose={close}
    >
      <ol ref={steps}>
        {days.map(({ key: day, items }) => (
          <Day key={items[0]?.id} day={day} steps={items} lines={lines} storyKey={storyKey} />
        ))}
      </ol>
    </CardDialog>
  );
}

/** One day the campaign was played: its date as the heading, then its steps in order. */
function Day({
  day,
  steps,
  lines,
  storyKey,
}: {
  readonly day: string;
  readonly steps: readonly HistoryStep[];
  readonly lines: (step: HistoryStep) => readonly string[];
  readonly storyKey: string | undefined;
}) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  return (
    <li aria-labelledby={headingId}>
      <header>
        <h3 id={headingId}>{day}</h3>
      </header>
      <ol>
        {steps.map((step) => {
          const time = new Date(step.timestamp);
          return (
            <li key={step.id}>
              <p>
                {stepTitle(t, step, storyKey)}
                <time dateTime={time.toISOString()}>
                  {time.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
                </time>
              </p>
              <ul>
                {lines(step).map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </li>
  );
}

/** What wrote a step: the campaign's start, a resolution, an interlude, or the players by hand. */
function stepTitle(t: TFunction, step: HistoryStep, storyKey: string | undefined): string {
  if (step.events.some((event) => event.type === 'CampaignStarted'))
    return t('campaignHistory.begins');
  return causeTitle(t, step.cause, storyKey);
}

function causeTitle(
  t: TFunction,
  cause: CampaignChangeCause | undefined,
  storyKey: string | undefined,
): string {
  switch (cause?.kind) {
    case undefined:
    case 'player':
      return t('campaignHistory.byHand');
    case 'resolution':
      return outcomeTitle(t, cause.scenarioId, cause.outcome);
    case 'interlude':
      return t('campaignHistory.interlude', {
        name: t(`${storyKey}.interludes.${cause.interludeId}`),
      });
    default:
      return assertNever(cause);
  }
}

function outcomeTitle(t: TFunction, scenarioId: ScenarioId, outcome: ScenarioOutcome): string {
  const scenario = scenarioName(t, scenarioId);
  switch (outcome.kind) {
    case 'resolution':
      return t('campaignHistory.resolution', { scenario, n: resolutionNumber(outcome.id) });
    case 'noResolution':
      return t('campaignHistory.noResolution', { scenario });
    default:
      return assertNever(outcome);
  }
}

function scenarioName(t: TFunction, id: ScenarioId): string {
  const scenario = findScenario(id);
  return scenario ? t(scenario.nameKey) : id;
}

/**
 * The lines of a step in the players' words, with the names of `names`: the resolution and
 * interlude dialogs' words where a change reads the same (their `resolution.*` texts, and
 * `useDescribeCommand` for story records), and the history's own for what only a correction or
 * the log's bookkeeping writes. Experience several investigators
 * earned alike reads once for all of them (`mergeSharedXp`); the scenario a resolution moves on to
 * is left out, as the step's title names the scenario already.
 */
function useHistoryLines(
  names: ReadonlyMap<InvestigatorCode, string>,
  storyKey: string | undefined,
  scenarioIds: readonly ScenarioId[],
): (step: HistoryStep) => readonly string[] {
  const { t } = useTranslation();
  // Only story records go through the dialogs' describer: their words depend on the campaign.
  const describe = useDescribeCommand(undefined, storyKey);
  const nameOf = (code: InvestigatorCode) => names.get(code) ?? code;

  const xpLine = (codes: readonly InvestigatorCode[], count: number, from?: XpEarnedFrom) => {
    const [only] = codes;
    const earned =
      codes.length === 1 && only
        ? t('resolution.xp', { name: nameOf(only), count })
        : t('campaignHistory.xpEach', { names: codes.map(nameOf).join(', '), count });
    return from ? t('campaignHistory.xpFrom', { earned, parts: xpParts(t, from) }) : earned;
  };

  const eventLine = (event: CampaignEvent, step: HistoryStep): string | undefined => {
    switch (event.type) {
      case 'CampaignStarted':
        return t('campaignHistory.started', {
          difficulty: t(`wizard.difficulties.${event.difficulty}`),
          names: event.investigators.map(({ name }) => name).join(', '),
        });
      case 'StoryRecorded':
        return describe(campaign.writeStory(event.key, event.value));
      case 'StoryRecordRemoved':
        return t('campaignHistory.removed', { note: noteName(event.key) });
      case 'ChaosTokenAdded':
        return t('resolution.addToken', { token: t(`chaosToken.${event.token}`) });
      case 'ChaosTokenRemoved':
        return t('resolution.removeToken', { token: t(`chaosToken.${event.token}`) });
      case 'XpChanged':
        return xpChange(event.code, event.account, event.delta);
      case 'TraumaChanged':
        return event.delta > 0
          ? t(`resolution.trauma.${event.kind}`, { name: nameOf(event.code), count: event.delta })
          : t(`campaignHistory.traumaHealed.${event.kind}`, {
              name: nameOf(event.code),
              count: -event.delta,
            });
      case 'InvestigatorFateChanged':
        return event.fate === 'alive'
          ? t('campaignHistory.alive', { name: nameOf(event.code) })
          : t(`resolution.${event.fate}`, { name: nameOf(event.code) });
      case 'CardEarned':
        return t('resolution.earnCard', {
          name: nameOf(event.code),
          card: scenarioCardName(event.card),
        });
      case 'SuppliesChanged':
        return t(`resolution.${event.delta > 0 ? 'gainSupplies' : 'useSupplies'}`, {
          name: nameOf(event.code),
          supply: t(`supplies.${event.supply}`),
          count: Math.abs(event.delta),
        });
      case 'InvestigatorReplaced':
        return t('campaignHistory.replaced', { by: event.by.name, name: nameOf(event.code) });
      case 'InvestigatorLeft':
        return t('campaignHistory.left', { name: nameOf(event.code) });
      case 'InvestigatorJoined':
        return t('campaignHistory.joined', { name: event.investigator.name });
      case 'ScenarioPlayed':
        return event.replayed
          ? t('campaignHistory.replayed', { scenario: scenarioName(t, event.scenarioId) })
          : t('campaignHistory.played', {
              scenario: scenarioName(t, event.scenarioId),
              outcome:
                event.outcome.kind === 'resolution'
                  ? t('resolution.numbered', { n: resolutionNumber(event.outcome.id) })
                  : t('resolution.none'),
            });
      case 'ScenarioPositionChanged':
        // A resolution moves on to the next scenario by itself; only a correction says so.
        if (step.cause !== undefined && step.cause.kind !== 'player') return undefined;
        return t('campaignHistory.position', {
          scenario: positionScenario(event.position),
        });
      case 'ScenarioOrderChanged':
        return t('campaignHistory.order', {
          names: event.scenarioIds.map((id) => scenarioName(t, id)).join(', '),
        });
      case 'InterludePlayed':
        // The step's title names the interlude.
        return undefined;
      case 'CampaignEnded':
        return t(`resolution.campaignEnds.${event.result}`);
      default:
        return assertNever(event);
    }
  };

  // The store keeps no earlier order beside the event, so a correction of the position names the
  // scenario at that place in today's order.
  const positionScenario = (position: number): string => {
    const id = scenarioIds[position];
    return id ? scenarioName(t, id) : t('campaignHistory.ended');
  };

  const xpChange = (code: InvestigatorCode, account: XpAccount, delta: number) => {
    const name = nameOf(code);
    if (account === 'earned')
      return delta > 0
        ? xpLine([code], delta)
        : t('campaignHistory.xpLost', { name, count: -delta });
    return delta > 0
      ? t('campaignHistory.xpSpent', { name, count: delta })
      : t('campaignHistory.xpUnspent', { name, count: -delta });
  };

  const noteName = (key: string): string => {
    const place = campaign.tableNotePlace(key);
    if (place !== undefined)
      return t('campaignLog.tableNoteOn', { sheet: tableNoteHeading(t, storyKey, place) });
    const handWritten = campaign.handWrittenText(key);
    return handWritten ?? t(`${storyKey}.${key}`);
  };

  return (step) =>
    mergeSharedXp(step.events).flatMap((entry) => {
      if ('codes' in entry) return [xpLine(entry.codes, entry.amount, entry.from)];
      const line = eventLine(entry, step);
      return line === undefined ? [] : [line];
    });
}

/** Where experience came from, in words: the victory points with their cards, counted cards, bonus. */
function xpParts(t: TFunction, from: XpEarnedFrom): string {
  const cards = from.victory ?? [];
  const victory = sum(cards.map(({ points }) => points));
  return [
    ...(cards.length > 0
      ? [
          t('campaignHistory.parts.victory', {
            count: victory,
            cards: cards
              .map(({ card, points }) =>
                t('campaignHistory.parts.victoryCard', { card: scenarioCardName(card), points }),
              )
              .join(', '),
          }),
        ]
      : []),
    ...(from.perCard > 0 ? [t('campaignHistory.parts.perCard', { count: from.perCard })] : []),
    ...(from.printed > 0 ? [t('campaignHistory.parts.printed', { count: from.printed })] : []),
  ].join(' + ');
}
