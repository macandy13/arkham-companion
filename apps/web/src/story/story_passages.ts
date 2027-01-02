import type { ScenarioId, ScenarioOutcome } from '@arkham/engine';
import { CAMPAIGNS, type GuidePassage } from '@arkham/scenarios';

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
