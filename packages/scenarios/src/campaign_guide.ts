import type { ResolutionId, ScenarioId } from '@arkham/engine';

/**
 * Where a story passage starts in an official campaign guide: the PDF page it starts on (counted
 * from 1, as a PDF viewer counts, not the number printed in the corner) and the first words of its
 * bold heading, as printed ("Resolution 2", "If no resolution was reached"). The guide's text is
 * never in the app: the web app fetches the guide on the player's device and cuts the passage out
 * from this heading to the first step that is not story text (docs/architecture/campaign.md,
 * "Story passages"). A passage that runs on into the next column or page needs nothing more.
 */
export interface GuidePassage {
  readonly page: number;
  readonly heading: string;
}

/**
 * The story passages of one scenario, by what the resolution step of the app names: each
 * resolution id of `ScenarioDefinition.resolutions` and "no resolution". Without a resolution the
 * guide either prints a passage of its own or sends the players to a resolution ("Read
 * Resolution 1"), which `noResolution` names by its id. It is left out when the guide picks the
 * resolution by something the app doesn't pass on (The Doom of Eztli: how the investigators left),
 * and the app then names the part to read instead of showing it.
 */
export interface ScenarioPassages {
  readonly resolutions: Readonly<Partial<Record<ResolutionId, GuidePassage>>>;
  readonly noResolution?: GuidePassage | { readonly sameAs: ResolutionId };
}

/**
 * A campaign's official guide (`PlayableCampaign.guide`): the address of the PDF that Fantasy
 * Flight Games publishes on its product page, and the passages of the campaign's scenarios in it,
 * by `ScenarioDefinition.id`. Only page numbers and headings live here (milestone MN, #2539).
 */
export interface CampaignGuide {
  readonly pdf: string;
  readonly scenarios: Readonly<Partial<Record<ScenarioId, ScenarioPassages>>>;
}
