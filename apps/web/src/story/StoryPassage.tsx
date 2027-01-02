import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScenarioId, ScenarioOutcome } from '@arkham/engine';
import { loadSettings } from '../settings/settings';
import { cutPassage, type StoryParagraph } from './guide_passage';
import { loadGuidePages } from './guide_pdf';
import { guidePageUrl, passageFor, type FoundPassage } from './story_passages';
import './story_passage.css';

/** What a passage's story text is so far, for the passage it was loaded for. */
interface Loaded {
  readonly key: string;
  readonly paragraphs: readonly StoryParagraph[] | undefined;
}

/**
 * The story text of `found`, once its guide is loaded and the passage cut out of it; undefined
 * while loading, when nothing was found, and when loading failed (which is warned about). The
 * effect reads `found` by its plain parts, so a new object for the same passage loads nothing.
 */
function useStoryText(found: FoundPassage | undefined): readonly StoryParagraph[] | undefined {
  const pdf = found?.pdf;
  const page = found?.passage.page;
  const heading = found?.passage.heading;
  const key = found && `${found.pdf}#page=${found.passage.page} "${found.passage.heading}"`;
  const [loaded, setLoaded] = useState<Loaded>();
  useEffect(() => {
    if (pdf === undefined || page === undefined || heading === undefined || key === undefined) {
      return;
    }
    let current = true;
    loadGuidePages(pdf, page)
      .then((pages) => {
        const paragraphs = cutPassage(pages, { page, heading });
        if (!paragraphs) console.warn(`No story text under ${key}.`);
        if (current) setLoaded({ key, paragraphs });
      })
      .catch((error: unknown) => {
        console.warn(
          `The campaign guide for ${key} could not be loaded; naming the passage.`,
          error,
        );
      });
    return () => {
      current = false;
    };
  }, [pdf, page, heading, key]);
  return loaded !== undefined && loaded.key === key ? loaded.paragraphs : undefined;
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
  const { t } = useTranslation();
  const found = loadSettings().storyText === 'guide' ? passageFor(scenarioId, outcome) : undefined;
  const paragraphs = useStoryText(found);
  if (!found || !paragraphs) return <>{fallback}</>;
  return (
    <figure>
      <blockquote cite={guidePageUrl(found)}>
        {paragraphs.map((paragraph, index) => (
          <p key={index}>
            {paragraph.map((run, at) => (run.emphasis ? <em key={at}>{run.text}</em> : run.text))}
          </p>
        ))}
      </blockquote>
      <figcaption>
        <a href={guidePageUrl(found)} target="_blank" rel="noreferrer">
          {t('storyPassage.source', {
            campaign: t(`campaigns.${found.campaignTextKey}`),
            page: found.passage.page,
          })}
        </a>{' '}
        {t('storyPassage.copyright')}
      </figcaption>
    </figure>
  );
}
