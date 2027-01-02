import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  campaign,
  type CampaignCommand,
  type CampaignLog,
  type InterludeDefinition,
  type SupplyPicks,
} from '@arkham/engine';
import { ProposedChanges, confirmedCommands, useDescribeCommand } from './ProposedChanges';
import './campaign_dialogs.css';
import { ModalDialog } from '../screens/ModalDialog';
import { ChoiceRows } from '../screens/ChoiceRows';
import { InterludeStory } from '../story/StoryPassage';

/**
 * An interlude between two scenarios (MC1.6e), read like a resolution (`ResolutionDialog`): the
 * players read it aloud from the campaign guide, answer each decision it asks, one at a time and
 * in the guide's order (`campaign.proposeInterlude`), then confirm what it writes into the log,
 * picking an investigator where it asks for one. "Back" takes the last answer back, still picked
 * on its question; before the
 * first, "Not yet" closes the dialog. Writing hands the confirmed commands to `onWrite`; `failed`
 * says the last write was refused, so the log is unchanged. The interlude's story is the guide's
 * own sections where story text is on (`InterludeStory`), otherwise a line naming the interlude
 * (`<storyKey>.interludes.<id>`); its decisions are the keys the definition names.
 */
export function InterludeDialog({
  log,
  interlude,
  storyKey,
  busy,
  failed,
  onWrite,
  onLater,
}: {
  readonly log: CampaignLog;
  readonly interlude: InterludeDefinition;
  /** `CampaignEntry.storyKey` of the campaign. */
  readonly storyKey: string | undefined;
  readonly busy: boolean;
  readonly failed: boolean;
  readonly onWrite: (confirmed: readonly CampaignCommand[]) => void;
  readonly onLater: () => void;
}) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<readonly number[]>([]);
  // The option the open question has picked, before "Next" makes it an answer.
  const [selected, setSelected] = useState(0);
  // The option each choice has picked, by the choice's place in the changes.
  const [picks, setPicks] = useState<ReadonlyMap<number, number>>(new Map());
  // What each investigator bought in a supply shop, by the shop's place in the changes.
  const [shopPicks, setShopPicks] = useState<ReadonlyMap<number, SupplyPicks>>(new Map());
  const describe = useDescribeCommand(log, storyKey);

  const proposal = campaign.proposeInterlude(log, interlude, answers);
  const name = t(`${storyKey}.interludes.${interlude.id}`);
  const answer = (next: readonly number[], picked = 0) => {
    setAnswers(next);
    setSelected(picked);
    setPicks(new Map());
    setShopPicks(new Map());
  };

  return (
    <ModalDialog id="interlude" aria-labelledby="interlude-title" onCancel={onLater}>
      <hgroup>
        <p>{t('interlude.kicker')}</p>
        <h2 id="interlude-title">{proposal.kind === 'question' ? name : t('interlude.title')}</h2>
      </hgroup>
      {answers.length === 0 ? (
        <InterludeStory
          interludeId={interlude.id}
          log={log}
          fallback={<p>{t('interlude.read', { name })}</p>}
        />
      ) : (
        <p>{t('interlude.readOn')}</p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (proposal.kind === 'question') answer([...answers, selected]);
          else onWrite(confirmedCommands(proposal.changes, picks, shopPicks));
        }}
      >
        {proposal.kind === 'question' ? (
          <ChoiceRows
            legend={t(proposal.question.questionKey)}
            name="interlude-answer"
            rows={proposal.question.options.map((labelKey, index) => ({
              key: index,
              label: t(labelKey),
            }))}
            picked={selected}
            onPick={setSelected}
          />
        ) : (
          <ProposedChanges
            changes={proposal.changes}
            picks={picks}
            onPick={(index, option) => setPicks(new Map(picks).set(index, option))}
            describe={describe}
            idPrefix="interlude"
            shopPicks={shopPicks}
            onShopPicks={(index, next) => setShopPicks(new Map(shopPicks).set(index, next))}
            nameOf={(code) => campaign.findInvestigator(log, code)?.name ?? code}
          />
        )}
        {failed && <p role="alert">{t('resolution.failed')}</p>}
        <footer>
          {answers.length === 0 ? (
            <button type="button" onClick={onLater}>
              {t('resolution.later')}
            </button>
          ) : (
            <button type="button" onClick={() => answer(answers.slice(0, -1), answers.at(-1))}>
              {t('resolution.back')}
            </button>
          )}
          <button type="submit" disabled={busy}>
            {proposal.kind === 'question' ? t('resolution.next') : t('resolution.write')}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}
