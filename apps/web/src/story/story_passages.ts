import {
  campaign,
  type CampaignLog,
  type InterludeId,
  type ScenarioId,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  CAMPAIGNS,
  type CampaignGuide,
  type GuidePassage,
  type IntroSection,
} from '@arkham/scenarios';

/**
 * Where the story passage for an ended scenario is: the guide PDF's address, the passage in it
 * and the campaign's translation key stem, for the passage's caption ("The Forgotten Age
 * campaign guide, page 6").
 */
export interface FoundPassage {
  readonly pdf: string;
  readonly passage: GuidePassage;
  readonly campaignTextKey: string;
}

/**
 * The guide passage the players read when scenario `scenarioId` ends with `outcome`: the
 * resolution's own, or for "no resolution" the guide's passage for it or the resolution it sends
 * the players to (`ScenarioPassages.noResolution`). None when the scenario's campaign has no guide
 * in the app (`PlayableCampaign.guide`) or the guide doesn't place this ending.
 */
export function passageFor(
  scenarioId: ScenarioId,
  outcome: ScenarioOutcome,
): FoundPassage | undefined {
  for (const { guide, textKey } of CAMPAIGNS) {
    const passages = guide?.scenarios[scenarioId];
    if (!guide || !passages) continue;
    const none = outcome.kind === 'noResolution' ? passages.noResolution : undefined;
    const passage =
      outcome.kind === 'resolution'
        ? passages.resolutions[outcome.id]
        : none && 'sameAs' in none
          ? passages.resolutions[none.sameAs]
          : none;
    return passage && { pdf: guide.pdf, passage, campaignTextKey: textKey };
  }
  return undefined;
}

/** The address that opens `found`'s guide at its page in the browser's PDF viewer. */
export function guidePageUrl({ pdf, passage }: FoundPassage): string {
  return `${pdf}#page=${passage.page}`;
}

/**
 * A section of an interlude the players read (`GuideSection`): `open` when the log settles that
 * they read it, closed under its heading when only the table can tell (`atTheTable`). `step`,
 * `recorded` and `checksFirst` are the section's own, which place it among the interlude's steps
 * (`interludePages`).
 */
export interface SectionToRead {
  readonly found: FoundPassage;
  readonly open: boolean;
  readonly step?: number;
  readonly recorded?: string;
  readonly checksFirst?: true;
}

/**
 * The guide sections of interlude `interludeId` that the players read with the campaign `log` as
 * it stands before the interlude writes anything, in the guide's order: a section whose `when`
 * fails or whose `unless` holds is left out. Empty when the campaign has no guide in the app or
 * the guide places no section for the interlude. A check the log can't answer (a mistake in the
 * guide's data) is warned about and the section offered closed, for the players to decide.
 */
export function sectionsFor(interludeId: InterludeId, log: CampaignLog): SectionToRead[] {
  for (const { guide, textKey } of CAMPAIGNS) {
    const sections = guide?.interludes?.[interludeId];
    if (!guide || !sections) continue;
    return sections.flatMap((section) => {
      const read = toRead(guide, textKey, section, log);
      const { step, recorded, checksFirst } = section;
      return read
        ? [
            {
              ...read,
              ...(step !== undefined && { step }),
              ...(recorded !== undefined && { recorded }),
              ...(checksFirst && { checksFirst }),
            },
          ]
        : [];
    });
  }
  return [];
}

/**
 * A section of a scenario's introduction the players read (`IntroSection`), as `SectionToRead`
 * for an interlude's: `asks` is the setup question asked right after it and `chosen` the answer
 * to a setup question that picks it (`introPages`).
 */
export interface IntroToRead extends SectionToRead {
  readonly asks?: string;
  readonly chosen?: IntroSection['chosen'];
}

/**
 * The introduction's sections of scenario `scenarioId` that the players read with the campaign
 * `log` as it stands before the scenario, in the guide's order, picked by the log as
 * `sectionsFor` picks an interlude's. Sections picked by a setup answer (`chosen`) are all
 * included; which of them shows is the setup's answers' business.
 */
export function introFor(scenarioId: ScenarioId, log: CampaignLog): IntroToRead[] {
  for (const { guide, textKey } of CAMPAIGNS) {
    const sections = guide?.scenarios[scenarioId]?.intro;
    if (!guide || !sections) continue;
    return sections.flatMap((section) => {
      const read = toRead(guide, textKey, section, log);
      const { asks, chosen } = section;
      return read
        ? [{ ...read, ...(asks !== undefined && { asks }), ...(chosen && { chosen }) }]
        : [];
    });
  }
  return [];
}

/** The checks and place in the guide that interlude and intro sections share. */
type CheckedSection = Pick<IntroSection, 'page' | 'heading' | 'when' | 'unless' | 'atTheTable'>;

/** `section` as the players read it, or undefined when the log rules it out. */
function toRead(
  guide: CampaignGuide,
  campaignTextKey: string,
  section: CheckedSection,
  log: CampaignLog,
): SectionToRead | undefined {
  const reads = readsSection(section, log);
  if (reads === false) return undefined;
  const passage: GuidePassage = { page: section.page, heading: section.heading };
  return {
    found: { pdf: guide.pdf, passage, campaignTextKey },
    open: reads === true && section.atTheTable !== true,
  };
}

/** Whether the log settles that the players read `section`; undefined when it can't tell. */
function readsSection(section: CheckedSection, log: CampaignLog): boolean | undefined {
  try {
    if (section.when && !campaign.interludeConditionHolds(log, section.when)) return false;
    if (section.unless && campaign.interludeConditionHolds(log, section.unless)) return false;
    return true;
  } catch (error) {
    console.warn(
      `The log can't answer the check of "${section.heading}"; offering it closed.`,
      error,
    );
    return undefined;
  }
}
