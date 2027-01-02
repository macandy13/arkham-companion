import type { IntroToRead } from '../story/story_passages';
import type { SetupAnswers } from '../wizard/setupQuestions';

/**
 * The introduction as the next scenario dialog pages through it (`NextScenarioDialog`): the
 * sections the players read, each followed on its page by the setup question it `asks`, and the
 * setup questions no shown section asks, left for the setup page after them.
 */
export interface IntroPages {
  readonly sections: readonly IntroToRead[];
  readonly leftForSetup: readonly string[];
}

/**
 * Pages the introduction's `sections` (`introFor`) by the setup's `answers` as they stand
 * (`setupAnswers`, a default for each question not picked yet): a section an answer picks
 * (`chosen`) shows only for that answer to a question the setup asks, so the pages after a
 * question follow its answer as the players change it. A section asks only a question the setup
 * asks with the log as it is; the setup page keeps the rest, in the setup's order.
 */
export function introPages(sections: readonly IntroToRead[], answers: SetupAnswers): IntroPages {
  const shown = sections.filter(
    ({ chosen }) => !chosen || answers[chosen.question] === chosen.answer,
  );
  const asked = new Set(shown.flatMap(({ asks }) => (asks === undefined ? [] : [asks])));
  return {
    sections: shown,
    leftForSetup: Object.keys(answers).filter((question) => !asked.has(question)),
  };
}
