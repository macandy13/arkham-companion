import type { ProposedChange, StepQuestion, StepWalk } from '@arkham/engine';
import type { SectionToRead } from '../story/story_passages';

/** A stretch of a list by its places, from `from` up to but without `to`. */
export interface Stretch {
  readonly from: number;
  readonly to: number;
}

/**
 * One page of the interlude dialog's walk through the guide (`interludePages`): the section the
 * players read on it, then the question and the changes of the interlude's steps that follow
 * that section. `changes` are places in `StepWalk.changes`, `answers` places in the answers
 * given: those the page's question took, which going back to the page asks again. A page without
 * a section asks a question the guide's sections only follow (A Mind Recovered or Forever Lost
 * hang on the answer), shows a check of the supplies the next section is read after
 * (`GuideSection.checksFirst`), or is the last one, which lists every change before it is written
 * (`summary`).
 */
export interface InterludePage {
  readonly section?: SectionToRead;
  readonly changes: Stretch;
  readonly answers: Stretch;
  readonly question?: StepQuestion;
  readonly summary?: true;
  /**
   * The page's answers were given where it stands, on the page itself or on a page of its own
   * that gave way to it (A Mind Recovered after The Custodian's question), so "Back" takes the
   * last of them back there instead of going to the page before.
   */
  readonly answeredHere?: true;
}

/**
 * The pages of an interlude the players walk through, in the guide's order: one per section
 * `sections` lists (`sectionsFor`), each followed by the question and the changes of the steps up
 * to the one it is tied to (`GuideSection.step`), then a last page for what no section is tied
 * to. Where sections share a step, the first asks its question and the last shown shows its
 * changes; a section read after its step (`checksFirst`) gets a page for that step before it; a
 * section that a record picks (`GuideSection.recorded`) is shown once its step is
 * walked and only when the step records it. While a question is open, the pages end with the one
 * asking it: what follows depends on the answer. Without sections there is only the last page,
 * which asks each question in turn, as the dialog did before there were sections.
 */
export function interludePages(
  sections: readonly SectionToRead[],
  walk: StepWalk,
): InterludePage[] {
  const changesUpTo = (steps: number) => (steps === 0 ? 0 : (walk.stepEnds[steps - 1] ?? 0));
  const answersUpTo = (steps: number) => (steps === 0 ? 0 : (walk.answerEnds[steps - 1] ?? 0));
  const given = walk.answerEnds.at(-1) ?? 0;
  // The step that asks the open question; the steps before it are walked in full.
  const asking = walk.question ? walk.stepEnds.length - 1 : undefined;
  const walked = asking ?? walk.stepEnds.length;
  const shows = ({ step, recorded }: SectionToRead) =>
    recorded === undefined ||
    (step !== undefined &&
      step < walked &&
      recordsStory(walk.changes.slice(0, changesUpTo(step + 1)), recorded));

  const pages: InterludePage[] = [];
  let shown = 0;
  let asked = 0;
  for (const [index, section] of sections.entries()) {
    const { step } = section;
    const claims = step !== undefined && step >= shown;
    if (claims && asking !== undefined && asking <= step) {
      pages.push({
        ...(section.recorded === undefined && !section.checksFirst && { section }),
        changes: { from: changesUpTo(shown), to: walk.changes.length },
        answers: { from: asked, to: given },
        question: walk.question,
      });
      return pages;
    }
    if (!shows(section)) continue;
    if (claims && section.checksFirst) {
      // The guide checks the supplies first and the section is read by those it left short.
      const answersTo = answersUpTo(step + 1);
      pages.push(
        {
          changes: { from: changesUpTo(shown), to: changesUpTo(step + 1) },
          ...answersOf(asked, answersTo, true),
        },
        {
          section,
          changes: { from: changesUpTo(step + 1), to: changesUpTo(step + 1) },
          answers: { from: answersTo, to: answersTo },
        },
      );
      shown = step + 1;
      asked = answersTo;
      continue;
    }
    const sharedLater =
      claims && sections.slice(index + 1).some((later) => later.step === step && shows(later));
    const changesTo = claims && !sharedLater ? changesUpTo(step + 1) : changesUpTo(shown);
    const answersTo = claims ? answersUpTo(step + 1) : asked;
    pages.push({
      section,
      changes: { from: changesUpTo(shown), to: changesTo },
      ...answersOf(asked, answersTo, section.recorded !== undefined),
    });
    asked = answersTo;
    if (claims && !sharedLater) shown = step + 1;
  }
  pages.push({
    changes: { from: changesUpTo(shown), to: walk.changes.length },
    ...answersOf(asked, given, true),
    ...(walk.question ? { question: walk.question } : { summary: true }),
  });
  return pages;
}

/**
 * A page's answers, from `from` to `to`; `here` when a page without the question they answer
 * would still have been where it was asked (`InterludePage.answeredHere`).
 */
function answersOf(
  from: number,
  to: number,
  here: boolean,
): Pick<InterludePage, 'answers' | 'answeredHere'> {
  return { answers: { from, to }, ...(here && to > from && { answeredHere: true }) };
}

/** Whether `changes` record the story flag `key`. */
function recordsStory(changes: readonly ProposedChange[], key: string): boolean {
  return changes.some(
    (change) =>
      change.kind === 'command' &&
      change.command.type === 'RecordStory' &&
      change.command.key === key,
  );
}
