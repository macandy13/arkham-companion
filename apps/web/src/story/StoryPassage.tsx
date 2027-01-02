import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CampaignLog, InterludeId, ScenarioId, ScenarioOutcome } from '@arkham/engine';
import { loadSettings } from '../settings/settings';
import { cutPassage, type StoryParagraph } from './guide_passage';
import { loadGuidePages } from './guide_pdf';
import { guidePageUrl, passageFor, sectionsFor, type FoundPassage } from './story_passages';
import './story_passage.css';

/** The story text of each passage asked for, for the passages it was loaded for. */
interface Loaded {
  readonly key: string;
  readonly texts: readonly (readonly StoryParagraph[] | undefined)[];
}

/** A passage's address and heading, which name it in a warning and as a React key. */
function nameOf(found: FoundPassage): string {
  return `${found.pdf}#page=${found.passage.page} "${found.passage.heading}"`;
}

/**
 * The story text of each of `founds`, once their guide is loaded and the passages cut out of it:
 * undefined for a passage with no story under its heading (which is warned about), and undefined
 * as a whole while loading and when loading failed (also warned about). The effect reads
 * `founds` as text, so new objects for the same passages load nothing.
 */
function useStoryTexts(
  founds: readonly FoundPassage[],
): readonly (readonly StoryParagraph[] | undefined)[] | undefined {
  const key = JSON.stringify(founds);
  const [loaded, setLoaded] = useState<Loaded>();
  useEffect(() => {
    const wanted = JSON.parse(key) as readonly FoundPassage[];
    if (wanted.length === 0) return;
    let current = true;
    Promise.all(
      wanted.map(async (found) => {
        const pages = await loadGuidePages(found.pdf, found.passage.page);
        const paragraphs = cutPassage(pages, found.passage);
        if (!paragraphs) console.warn(`No story text under ${nameOf(found)}.`);
        return paragraphs;
      }),
    )
      .then((texts) => {
        if (current) setLoaded({ key, texts });
      })
      .catch((error: unknown) => {
        console.warn(
          `The campaign guide for ${wanted.map(nameOf).join(', ')} could not be loaded; naming the passage.`,
          error,
        );
      });
    return () => {
      current = false;
    };
  }, [key]);
  return loaded !== undefined && loaded.key === key ? loaded.texts : undefined;
}

/** A passage's paragraphs as the guide sets them, its stressed words marked. */
function Paragraphs({ paragraphs }: { readonly paragraphs: readonly StoryParagraph[] }) {
  return paragraphs.map((paragraph, index) => (
    <p key={index}>
      {paragraph.map((run, at) => (run.emphasis ? <em key={at}>{run.text}</em> : run.text))}
    </p>
  ));
}

/**
 * The guide and pages a story quotes, from `found`'s page to `lastPage` where it runs over more
 * than one, as a link that opens the guide at the first, and its copyright.
 */
function Source({
  found,
  lastPage = found.passage.page,
}: {
  readonly found: FoundPassage;
  readonly lastPage?: number;
}) {
  const { t } = useTranslation();
  const campaign = t(`campaigns.${found.campaignTextKey}`);
  const first = found.passage.page;
  return (
    <figcaption>
      <a href={guidePageUrl(found)} target="_blank" rel="noreferrer">
        {lastPage === first
          ? t('storyPassage.source', { campaign, page: first })
          : t('storyPassage.sourcePages', { campaign, first, last: lastPage })}
      </a>{' '}
      {t('storyPassage.copyright')}
    </figcaption>
  );
}

/**
 * The story passage the players read when scenario `scenarioId` ends with `outcome` (milestone
 * MN): the guide's text on a sheet of paper, cut out of the official campaign guide PDF on the
 * device (`loadGuidePages`, `cutPassage`), with the guide and its page as its source. `fallback`,
 * the line naming the part to read aloud, stands in its place while story text is off in
 * Settings (`Settings.storyText`), while the guide loads, when its campaign has no guide in the
 * app or the guide can't be loaded.
 */
export function StoryPassage({
  scenarioId,
  outcome,
  fallback,
}: {
  readonly scenarioId: ScenarioId;
  readonly outcome: ScenarioOutcome;
  readonly fallback: ReactNode;
}) {
  const found = loadSettings().storyText === 'guide' ? passageFor(scenarioId, outcome) : undefined;
  const paragraphs = useStoryTexts(found ? [found] : [])?.[0];
  if (!found || !paragraphs) return <>{fallback}</>;
  return (
    <figure>
      <blockquote cite={guidePageUrl(found)}>
        <Paragraphs paragraphs={paragraphs} />
      </blockquote>
      <Source found={found} />
    </figure>
  );
}

/**
 * The story sections the players read in interlude `interludeId` with the campaign `log` as it
 * stands (`sectionsFor`), as `StoryPassage` shows a resolution's: each under its guide heading,
 * open where the log settles that the players read it and closed where only the table can tell
 * (each investigator's own blanket or Poisoned weakness, an answer still to give), with the guide's
 * pages they span as the source. `fallback` stands in as for `StoryPassage`, and a section with no
 * story under its heading is left out.
 */
export function InterludeStory({
  interludeId,
  log,
  fallback,
}: {
  readonly interludeId: InterludeId;
  readonly log: CampaignLog;
  readonly fallback: ReactNode;
}) {
  const sections = loadSettings().storyText === 'guide' ? sectionsFor(interludeId, log) : [];
  const texts = useStoryTexts(sections.map(({ found }) => found));
  const shown = sections.flatMap((section, index) => {
    const paragraphs = texts?.[index];
    return paragraphs ? [{ ...section, paragraphs }] : [];
  });
  const first = shown[0];
  if (!first) return <>{fallback}</>;
  return (
    <figure>
      {shown.map(({ found, open, paragraphs }) => (
        <details key={nameOf(found)} open={open}>
          <summary>{found.passage.heading}</summary>
          <blockquote cite={guidePageUrl(found)}>
            <Paragraphs paragraphs={paragraphs} />
          </blockquote>
        </details>
      ))}
      <Source
        found={first.found}
        lastPage={Math.max(...shown.map(({ found }) => found.passage.page))}
      />
    </figure>
  );
}
