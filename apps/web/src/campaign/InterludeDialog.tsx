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
import { SectionStory } from '../story/StoryPassage';
import { sectionsFor } from '../story/story_passages';
import { interludePages } from './interlude_pages';

/**
 * An interlude between two scenarios (MC1.6e), read like a resolution (`ResolutionDialog`), one
 * page at a time in the guide's order (`interludePages`): each story section the players read
 * (`SectionStory`, or a line naming it where story text is off), right after it the question it
 * leads to and the changes that follow it, picking an investigator where one is asked for, and
 * last everything the interlude writes into the log, to confirm (`campaign.walkInterlude`).
 * "Back" goes to the page before, asking its question again; on the first page "Not yet" closes
 * the dialog. An interlude whose guide the app doesn't place has only the last page, which asks
 * each question in turn and names the interlude to read (`<storyKey>.interludes.<id>`). Writing
 * hands the confirmed commands to `onWrite`; `failed` says the last write was refused, so the log
 * is unchanged.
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
  const [at, setAt] = useState(0);
  // The option the open question has picked, before "Next" makes it an answer.
  const [selected, setSelected] = useState(0);
  // The option each choice has picked, by the choice's place in the changes.
  const [picks, setPicks] = useState<ReadonlyMap<number, number>>(new Map());
  // What each investigator bought in a supply shop, by the shop's place in the changes.
  const [shopPicks, setShopPicks] = useState<ReadonlyMap<number, SupplyPicks>>(new Map());
  const describe = useDescribeCommand(log, storyKey);

  const walk = campaign.walkInterlude(log, interlude, answers);
  const sections = sectionsFor(interlude.id, log);
  const pages = interludePages(sections, walk);
  const page = pages[Math.min(at, pages.length - 1)] ?? {
    changes: { from: 0, to: 0 },
    answers: { from: 0, to: 0 },
  };
  const name = t(`${storyKey}.interludes.${interlude.id}`);
  // Answers change what follows them, so what was picked after them is picked afresh.
  const answer = (next: readonly number[], picked = 0) => {
    setAnswers(next);
    setSelected(picked);
    setPicks(new Map());
    setShopPicks(new Map());
  };
  // The last page, without a section, asks each question no section leads to in turn.
  const lastPageAnswered =
    at >= pages.length - 1 && page.section === undefined && page.answers.to > page.answers.from;
  const back = () => {
    const before = pages[at - 1];
    // Back on the last page takes its last answer back, as the dialog did before sections.
    const own = lastPageAnswered;
    if (own) answer(answers.slice(0, -1), answers.at(-1));
    else if (before && before.answers.to > before.answers.from)
      answer(answers.slice(0, before.answers.from), answers[before.answers.from]);
    if (!own) setAt(at - 1);
  };

  return (
    <ModalDialog id="interlude" aria-labelledby="interlude-title" onCancel={onLater}>
      <hgroup>
        <p>{t('interlude.kicker')}</p>
        <h2 id="interlude-title">{page.summary ? t('interlude.title') : name}</h2>
      </hgroup>
      {page.section ? (
        <SectionStory
          key={at}
          section={page.section}
          fallback={
            <p>
              {t('interlude.readSection', {
                heading: page.section.found.passage.heading,
                page: page.section.found.passage.page,
              })}
            </p>
          }
        />
      ) : (
        sections.length === 0 && (
          <p>{answers.length === 0 ? t('interlude.read', { name }) : t('interlude.readOn')}</p>
        )
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (page.question) {
            answer([...answers, selected]);
            // A page of its own for a question gives way to the sections its answer picks.
            if (page.section) setAt(at + 1);
          } else if (page.summary) onWrite(confirmedCommands(walk.changes, picks, shopPicks));
          else setAt(at + 1);
        }}
      >
        {page.question && (
          <ChoiceRows
            legend={t(page.question.questionKey)}
            name="interlude-answer"
            rows={page.question.options.map((labelKey, index) => ({
              key: index,
              label: t(labelKey),
            }))}
            picked={selected}
            onPick={setSelected}
          />
        )}
        {!page.question && (page.summary || page.changes.to > page.changes.from) && (
          <ProposedChanges
            changes={walk.changes}
            {...(!page.summary && { only: page.changes })}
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
          {at === 0 && !lastPageAnswered ? (
            <button type="button" onClick={onLater}>
              {t('resolution.later')}
            </button>
          ) : (
            <button type="button" onClick={back}>
              {t('resolution.back')}
            </button>
          )}
          <button type="submit" disabled={busy}>
            {page.summary ? t('resolution.write') : t('resolution.next')}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}
