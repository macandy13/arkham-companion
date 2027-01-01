import { camelCaseToWords } from '@arkham/util';
import type { EngineContext } from './cards';
import { printableCardName } from './lookup';
import {
  NAMED_AMOUNTS,
  type AmountRange,
  type Decision,
  type DecisionOption,
  type GameState,
} from './state';

const PROMPT_PREFIX = 'decision.';

/**
 * The question behind each engine-raised prompt key, given the name of the
 * decision's subject card (empty if it has none). English and debug-only: the
 * UI formats decisions from the i18n keys themselves (M3), so these sentences
 * never reach players and need no translation.
 */
const QUESTIONS: Readonly<Record<string, (subject: string) => string>> = {
  'decision.advanceAgenda': (subject) => `Advance agenda ${subject}`,
  'decision.chooseEngagement': (subject) => `Whom does ${subject} engage?`,
  'decision.chooseHunterOrder': () => 'Which hunter moves first?',
  'decision.chooseDrawOrder': () => 'Which drawn card do you resolve first?',
  'decision.chooseCoveringLocation': (subject) => `Which location goes on top of ${subject}?`,
  'decision.drawFromCosmos': () => 'How many clues do you spend to draw from the Cosmos?',
  'decision.chooseCosmosLocation': () => 'Which drawn location do you put into play?',
  'decision.chooseCosmosNeighbour': (subject) => `Next to which location does ${subject} connect?`,
  'decision.chooseCosmosSide': (subject) => `Where does ${subject} connect?`,
  'decision.choosePlaceBeside': (subject) =>
    `Where next to ${subject} does the deck's top location go?`,
  'decision.chooseNextInLine': () => 'Which location comes next in the line, from the left?',
  'decision.chooseLocationToFlood': () => 'Which location of the row floods next?',
  'decision.chooseHunterTarget': (subject) => `Whom does ${subject} hunt?`,
  'decision.choosePrey': (subject) => `Whom does the prey of ${subject} pick?`,
  'decision.chooseEnemyDestination': (subject) => `Where does ${subject} move?`,
  'decision.chooseLeadInvestigator': () => 'Who becomes the lead investigator?',
  'decision.chooseKeyTaker': (subject) => `Who caused ${subject} to leave play and takes its keys?`,
  'decision.chooseEnemyFor': (subject) => `Which enemy does ${subject} affect?`,
  'decision.chooseInvestigatorFor': (subject) => `Which investigator does ${subject} affect?`,
  'decision.chooseLocationFor': (subject) => `Which location does ${subject} affect?`,
  'decision.chooseCardFor': (subject) => `Which card does ${subject} affect?`,
  'decision.chooseCardForDeckTop': (subject) =>
    `Which card does ${subject} put on top of the deck?`,
  'decision.chooseCardForDeckBottom': (subject) =>
    `Which card does ${subject} put on the bottom of the deck?`,
  'decision.chooseMoreDoom': (subject) => `Which enemy gets 1 more doom from ${subject}?`,
  'decision.chooseLocationToMove': (subject) => `Where do you move for ${subject}?`,
  'decision.chooseLocationToAttach': (subject) => `Where does ${subject} attach?`,
  'decision.chooseSpawnLocation': (subject) => `Where does ${subject} spawn?`,
  'decision.investigate': (subject) => `Investigate ${subject}:`,
  'decision.fight': (subject) => `Fight ${subject}:`,
  'decision.evade': (subject) => `Evade ${subject}:`,
  'decision.cardTest': (subject) => `Test for ${subject}:`,
  'decision.attackOfOpportunity': (subject) => `Attack of opportunity by ${subject}:`,
  'decision.retaliate': (subject) => `${subject} retaliates:`,
  'decision.alert': (subject) => `${subject} attacks after the failed evasion:`,
  'decision.cardAttack': (subject) => `${subject} attacks:`,
  'decision.enemyAttack': (subject) => `${subject} attacks:`,
  'decision.wounds': (subject) => `Damage and horror from ${subject}:`,
  'decision.dividedWounds': (subject) => `${subject}: damage and horror, divided as you wish:`,
  'decision.moveCostFailed': (subject) => `${subject}: cancel the move or discard to move?`,
  'decision.spendCluesAtRoundEnd': () => 'The round ends: spend the clues to advance the act?',
};

/**
 * `decision` in plain words for `formatBoard` and test read-backs, e.g.
 * `Whom does Swarm of Rats engage? Roland Banks / Daisy Walker / Wendy Adams [chooseInvestigator]`:
 * the question, the test of a skill test (`intellect (4)`), the options by
 * readable name with their adjustable counts (`pass ×1 (1–3)`,
 * `attack damage ×1 (0+) horror ×2 (0+)`) and the widget
 * kind for debugging. A prompt without a sentence here (scenario- or
 * card-defined) shows its key.
 */
export function describeDecision(ctx: EngineContext, state: GameState, decision: Decision): string {
  const subject = subjectName(ctx, state, decision);
  const question = QUESTIONS[decision.prompt]?.(subject) ?? decision.prompt;
  const test = decision.skillTest
    ? ` ${decision.skillTest.skill} (${decision.skillTest.difficulty})`
    : '';
  const options = decision.options.map(optionWithAmount).join(' / ');
  return `${question}${test} ${options} [${decision.kind}]`;
}

function optionWithAmount(option: DecisionOption): string {
  // An option's one count reads without its name, as it is the only one.
  const counts = NAMED_AMOUNTS.flatMap((name) => {
    const range = option.amounts?.[name];
    if (!range) return [];
    return [name === 'amount' ? amountText(range) : `${name} ${amountText(range)}`];
  });
  return [optionName(option), ...counts].join(' ');
}

/** An adjustable count as `×default (range)`, e.g. `×1 (1–3)` or `×2 (0+)`. */
function amountText(amount: AmountRange): string {
  const range = amount.max === undefined ? `${amount.min}+` : `${amount.min}–${amount.max}`;
  return `×${amount.default} (${range})`;
}

/**
 * The readable name of `option`: its label when that is already a name
 * (investigator, card, location), otherwise the words of its i18n key
 * (`decision.yes` is `yes`, `decision.doesNotProvoke` is `does not provoke`). Never the id
 * itself; `optionNamed` maps a name back to the option.
 */
export function optionName(option: DecisionOption): string {
  if (!option.label.startsWith(PROMPT_PREFIX)) return option.label;
  return camelCaseToWords(option.label.slice(PROMPT_PREFIX.length));
}

/** The option of `decision` whose readable name is `name`, if exactly one has it. */
export function optionNamed(decision: Decision, name: string): DecisionOption | undefined {
  const matches = decision.options.filter((option) => optionName(option) === name);
  return matches.length === 1 ? matches[0] : undefined;
}

function subjectName(ctx: EngineContext, state: GameState, decision: Decision): string {
  return decision.subject === undefined ? '' : printableCardName(ctx, state, decision.subject);
}
