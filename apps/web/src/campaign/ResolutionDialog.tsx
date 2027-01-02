import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { campaign, type CampaignCommand, type ScenarioOutcome } from '@arkham/engine';
import type { PendingResolution } from '../state/app_state';
import {
  findCampaignOfScenario,
  findScenario,
  resolutionMark,
  resolutionNumber,
} from '../scenarios/scenarioCatalog';
import { ProposedChanges, confirmedCommands, useDescribeCommand } from './ProposedChanges';
import { ExperienceSum } from './ExperienceSum';
import './campaign_dialogs.css';
import { ModalDialog } from '../screens/ModalDialog';
import { ChoiceRows } from '../screens/ChoiceRows';
import { StoryPassage } from '../story/StoryPassage';

/**
 * The end of a scenario in two steps (MC1.6c, design: docs/product.md "Campaign screen"). First
 * "The scenario is over": the scenario's resolutions, the one the game reached tagged "from the
 * game", for the players to confirm or to pick another if the table played the ending differently.
 * A resolution that asks the players something ("Is Carl Sanford good?") asks it next, one
 * question at a time like an interlude (`InterludeDialog`), "Back" taking the last answer back.
 * Then "Into the campaign log": how its experience adds up from the victory display
 * (`ExperienceSum`), then what that resolution writes, grouped like the log page, with the steps
 * the players do at the table. A defeat by damage and horror at once, or a story card one of
 * several investigators earns, asks the players to pick; the first option is picked until they do.
 * Both steps name the part of the guide to read aloud; with story text on in Settings, the second
 * shows the passage itself instead where the app knows its guide (`StoryPassage`). Writing hands the
 * resolution and the confirmed commands to `onWrite`; "Not yet" leaves the game as it is. Without
 * a campaign (`PendingResolution.campaignId`) the second step only lists the steps and closes.
 * `failed` says the last write was refused, so the log is unchanged.
 */
export function ResolutionDialog({
  resolution,
  busy,
  failed,
  onWrite,
  onLater,
}: {
  readonly resolution: PendingResolution;
  readonly busy: boolean;
  readonly failed: boolean;
  readonly onWrite: (outcome: ScenarioOutcome, confirmed: readonly CampaignCommand[]) => void;
  readonly onLater: () => void;
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState<'pick' | 'read'>('pick');
  const [outcome, setOutcome] = useState(resolution.reached);
  // The players' answers to the picked resolution's questions so far.
  const [answers, setAnswers] = useState<readonly number[]>([]);
  // The option the open question has picked, before "Next" makes it an answer.
  const [selected, setSelected] = useState(0);
  // The option each choice has picked, by the choice's place in the chosen resolution's changes.
  const [picks, setPicks] = useState<ReadonlyMap<number, number>>(new Map());
  const describe = useDescribeCommand(
    resolution.campaign,
    findCampaignOfScenario(resolution.scenarioId)?.storyKey,
  );

  const proposal = resolution.options
    .find((option) => campaign.sameOutcome(option.outcome, outcome))
    ?.propose(answers) ?? { kind: 'changes', changes: [] };
  const question = step === 'read' && proposal.kind === 'question' ? proposal.question : undefined;
  const changes = proposal.kind === 'changes' ? proposal.changes : [];
  const confirmed = confirmedCommands(changes, picks);
  const answer = (next: readonly number[], picked = 0) => {
    setAnswers(next);
    setSelected(picked);
    setPicks(new Map());
  };
  const scenario = findScenario(resolution.scenarioId);
  const kicker = [
    ...(scenario ? [t(scenario.nameKey)] : []),
    ...(step === 'pick' ? [] : [outcomeName(t, outcome)]),
  ].join(' · ');
  const inCampaign = resolution.campaignId !== undefined;

  return (
    <ModalDialog id="resolution" aria-labelledby="resolution-title" onCancel={onLater}>
      <hgroup>
        <p>{kicker}</p>
        <h2 id="resolution-title">
          {step === 'pick'
            ? t('resolution.over')
            : question
              ? t('resolution.decide')
              : t(inCampaign ? 'resolution.title' : 'resolution.standaloneTitle')}
        </h2>
      </hgroup>
      {step === 'read' ? (
        <StoryPassage
          scenarioId={resolution.scenarioId}
          outcome={outcome}
          fallback={<p>{readAloud(t, outcome)}</p>}
        />
      ) : (
        <p>{readAloud(t, outcome)}</p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (step === 'pick') setStep('read');
          else if (question) answer([...answers, selected]);
          else if (inCampaign) onWrite(outcome, confirmed);
          else onLater();
        }}
      >
        {step === 'pick' && (
          <ChoiceRows
            legend={t('resolution.pickResolution')}
            name="resolution-outcome"
            rows={resolution.options.map(({ outcome: option }) => ({
              key: outcomeKey(option),
              label: outcomeName(t, option),
              mark: outcomeMark(option),
              fromTheGame: campaign.sameOutcome(option, resolution.reached),
            }))}
            picked={outcomeKey(outcome)}
            onPick={(key) => {
              const option = resolution.options.find((each) => outcomeKey(each.outcome) === key);
              if (option === undefined) return;
              setOutcome(option.outcome);
              answer([]);
            }}
          />
        )}
        {question && (
          <ChoiceRows
            legend={t(question.questionKey)}
            name="resolution-answer"
            rows={question.options.map((labelKey, index) => ({ key: index, label: t(labelKey) }))}
            picked={selected}
            onPick={setSelected}
          />
        )}
        {step === 'read' && !question && (
          <>
            <ExperienceSum changes={changes} idPrefix="resolution" />
            <ProposedChanges
              changes={changes}
              picks={picks}
              onPick={(index, option) => setPicks(new Map(picks).set(index, option))}
              describe={describe}
              idPrefix="resolution"
            />
          </>
        )}
        {failed && <p role="alert">{t('resolution.failed')}</p>}
        <footer>
          {step === 'pick' ? (
            <button type="button" onClick={onLater}>
              {t('resolution.later')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                answers.length === 0
                  ? setStep('pick')
                  : answer(answers.slice(0, -1), answers.at(-1))
              }
            >
              {t('resolution.back')}
            </button>
          )}
          <button type="submit" disabled={busy}>
            {step === 'pick' || question
              ? t('resolution.next')
              : t(inCampaign ? 'resolution.write' : 'resolution.done')}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}

type Translate = ReturnType<typeof useTranslation>['t'];

/** A key that tells outcomes apart in a list: the resolution id, or `none`. */
function outcomeKey(outcome: ScenarioOutcome): string {
  return outcome.kind === 'noResolution' ? 'none' : outcome.id;
}

/** "Resolution 2" or "No resolution", as the guide titles them. */
function outcomeName(t: Translate, outcome: ScenarioOutcome): string {
  return outcome.kind === 'noResolution'
    ? t('resolution.none')
    : t('resolution.numbered', { n: resolutionNumber(outcome.id) });
}

/** The key column of `outcome`'s row, as the guide marks it: "R2", or a dash for no resolution. */
function outcomeMark(outcome: ScenarioOutcome): string {
  return outcome.kind === 'noResolution' ? '—' : resolutionMark(outcome.id);
}

/** Which part of the campaign guide the players read aloud for `outcome`. */
function readAloud(t: Translate, outcome: ScenarioOutcome): string {
  return outcome.kind === 'noResolution'
    ? t('resolution.readNone')
    : t('resolution.read', { n: resolutionNumber(outcome.id) });
}
