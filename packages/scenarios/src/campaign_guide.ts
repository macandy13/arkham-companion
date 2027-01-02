import type { InterludeId, LogCondition, ResolutionId, ScenarioId } from '@arkham/engine';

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
 * One story section of an interlude in the guide ("Restful Sleep:", "Out of Gas:"), or its
 * untitled opening under the interlude's title (`heading` is then the title's first words,
 * "Interlude III"). The guide says which sections to read ("If Ichtaca is in the dark, read Silent
 * Journey"); the app reads that check from the log before the interlude writes anything
 * (`campaign.interludeConditionHolds`) and leaves out a section whose check fails:
 * - `when`: read only when this holds;
 * - `unless`: read only when this does not hold (no one carries gasoline);
 * - `atTheTable`: the check is one only the players can answer (each investigator's own blanket,
 *   a Poisoned weakness, the lookout they pick), so the section is offered closed under its
 *   heading, for those it applies to; with `when` or `unless` too, only where the log allows it
 *   (no binoculars, no lookout reads Shapes in the Trees);
 * - `recorded`: read only when the interlude's own steps record this story flag, which an answer
 *   given in it decides (Expedition's End 2 when the relic goes to the museum);
 * - none of them: every group reads it.
 *
 * `step` ties the section to the interlude's steps (`InterludeDefinition.steps`, by index): the
 * app walks the players through the sections one page at a time and asks the questions and
 * shows the changes of the steps up to this one right after it, the guide's "read X, then cross
 * off …" (`walkInterlude`). Where sections share a step, the first asks its question and the
 * last shows its changes, so a section the answer picks comes between them. `checksFirst`: the
 * guide checks the supplies before the section, which those the check left short read ("cross
 * off one provisions per investigator … for each they cannot, read Low on Rations"), so the
 * step's changes come on a page before it.
 */
export interface GuideSection extends GuidePassage {
  readonly when?: LogCondition;
  readonly unless?: LogCondition;
  readonly atTheTable?: true;
  readonly recorded?: string;
  readonly step?: number;
  readonly checksFirst?: true;
}

/**
 * One section of a scenario's introduction in the guide ("Intro 2:"), or its untitled opening
 * under the scenario's title (`heading` is then the title's first words, "Scenario I"), read
 * before the scenario's setup. The guide's checks pick it as for an interlude's sections
 * (`GuideSection`): `when` and `unless` read the campaign log, `atTheTable` marks a section only
 * the players can pick (whom they consult in Heart of the Elders). The intro's own questions are
 * the scenario's setup questions (`ChooseStep`, by their `key`): `asks` is the one the section
 * ends on, asked right after it, and `chosen` reads a section only for one answer to one of them
 * (Intro 4 when the investigators stop Ichtaca).
 */
export interface IntroSection extends GuidePassage {
  readonly when?: LogCondition;
  readonly unless?: LogCondition;
  readonly atTheTable?: true;
  readonly asks?: string;
  readonly chosen?: { readonly question: string; readonly answer: string };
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
  /** Its introduction's sections in the guide's order, read before its setup. */
  readonly intro?: readonly IntroSection[];
  readonly resolutions: Readonly<Partial<Record<ResolutionId, GuidePassage>>>;
  readonly noResolution?: GuidePassage | { readonly sameAs: ResolutionId };
}

/**
 * A campaign's official guide (`PlayableCampaign.guide`): the address of the PDF that Fantasy
 * Flight Games publishes on its product page, and the passages of the campaign's scenarios in it,
 * by `ScenarioDefinition.id`, and of its interludes, by `InterludeDefinition.id`, in the guide's
 * order. Only page numbers, headings and the checks that pick them live here (milestone MN,
 * #2539).
 */
export interface CampaignGuide {
  readonly pdf: string;
  readonly scenarios: Readonly<Partial<Record<ScenarioId, ScenarioPassages>>>;
  readonly interludes?: Readonly<Partial<Record<InterludeId, readonly GuideSection[]>>>;
}
