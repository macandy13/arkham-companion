/**
 * The moment or event a line of card text waits for, as a reminder of it comes back then
 * (`reminderTriggerOf`). The same shapes as the engine's `ReminderTrigger`, which carddata cannot
 * import (it never depends on the engine): keep the two in step.
 */
export type CardTrigger =
  | { on: 'turnEnds' }
  | { on: 'turnBegins' }
  | { on: 'roundEnds' }
  | { on: 'phaseEnds'; phase: 'mythos' | 'investigation' | 'enemy' }
  | { on: 'entered' }
  | { on: 'tested'; action?: 'investigate' | 'fight' | 'evade'; outcome: 'pass' | 'fail' }
  | { on: 'succeeded'; action?: 'investigate' | 'fight' | 'evade' }
  | { on: 'engaged' }
  | { on: 'attacked' }
  | { on: 'evaded' }
  | { on: 'defeated' }
  | { on: 'cluesDiscovered' }
  | { on: 'tokensPlaced'; token: 'doom' }
  | { on: 'advanced' }
  | { on: 'explored' };

/** Whose turn or which investigator a timing names: "your", "each investigator's", "an" … */
const WHOSE = String.raw`(?:your|the|each|an|each investigator's|an investigator's|that investigator's|their)`;

/**
 * The basic action a test is made with, from "while investigating", "attack", "evade"; none
 * when the words name several ("fight or evade"), as the trigger then hears any test.
 */
function actionOf(words: string): 'investigate' | 'fight' | 'evade' | undefined {
  const named = (
    [
      ['investigate', /\binvestigat(?!or)/],
      ['fight', /\b(?:fight|attack)/],
      ['evade', /\bevad/],
    ] as const
  ).filter(([, pattern]) => pattern.test(words));
  return named.length === 1 ? named[0]?.[0] : undefined;
}

/**
 * The timings a reminder can wait for, in the order they are tried: the first whose words open the
 * timing clause wins. A fixed moment first ("at the end of the round"), then the events the engine
 * opens a window for (an investigator entering a location, a failed test, an enemy attacking). A
 * timing whose words match but that the engine can't hear gives none rather than a wrong one.
 */
const TIMINGS: readonly {
  words: RegExp;
  trigger: (clause: string) => CardTrigger | undefined;
}[] = [
  {
    words: /^(?:at the end of the round|when the round ends)/,
    trigger: () => ({ on: 'roundEnds' }),
  },
  {
    words: new RegExp(
      String.raw`^(?:at the end of ${WHOSE} turn|when ${WHOSE} turn ends|(?:when|after) you end your turn)`,
    ),
    trigger: () => ({ on: 'turnEnds' }),
  },
  {
    words: new RegExp(
      String.raw`^(?:at the (?:start|beginning) of ${WHOSE} turn|when ${WHOSE} turn begins)`,
    ),
    trigger: () => ({ on: 'turnBegins' }),
  },
  {
    words:
      /^(?:at the end of the (?:mythos|investigation|enemy) phase|when the (?:mythos|investigation|enemy) phase ends)/,
    trigger: (clause) => ({
      on: 'phaseEnds',
      phase: /mythos/.test(clause) ? 'mythos' : /enemy/.test(clause) ? 'enemy' : 'investigation',
    }),
  },
  {
    // The engine hears only a successful exploration once it ended (`ExplorationEnded`), not "when".
    words:
      /^after (?:you|an investigator) (?:successfully )?explores?\b|^after you put .* into play by (?:exploring successfully|successfully exploring)/,
    trigger: (clause) =>
      /not successful|unsuccessful/.test(clause) ? undefined : { on: 'explored' },
  },
  {
    words: /\bfails? (?:a|the|any)\b.*\btest\b|\bfails? to (?:investigate|attack|evade)/,
    // A failed test merely at a location opens no window of the location's own.
    trigger: (clause) =>
      atLocation(clause) ? undefined : { on: 'tested', outcome: 'fail', ...withAction(clause) },
  },
  {
    words: /\bsucceeds? at (?:a|the|any)\b.*\btest\b|\bsuccessfully (?:investigate|attack|evade)/,
    trigger: (clause) =>
      atLocation(clause)
        ? { on: 'succeeded', ...withAction(clause) }
        : { on: 'tested', outcome: 'pass', ...withAction(clause) },
  },
  {
    words: /\bdiscovers? (?:a |any |\d+ (?:or more )?)?clues?/,
    trigger: () => ({ on: 'cluesDiscovered' }),
  },
  {
    words:
      /^(?:when|after) (?:you|an investigator|each investigator) (?:enters?|moves? (?:in)?to) (?!play)/,
    trigger: () => ({ on: 'entered' }),
  },
  {
    words: /\bis defeated\b|\bdefeats? (?:this|that|attached)/,
    trigger: () => ({ on: 'defeated' }),
  },
  {
    words: /^(?!(?:when|after) (?:you|an investigator|each investigator) attacks?\b).*\battacks\b/,
    trigger: () => ({ on: 'attacked' }),
  },
  { words: /\bengages?\b/, trigger: () => ({ on: 'engaged' }) },
  { words: /\b(?:is evaded|evades? (?:this|that|attached))/, trigger: () => ({ on: 'evaded' }) },
  {
    words: /\bdoom is placed|\bplaces? (?:\d+ )?doom/,
    trigger: () => ({ on: 'tokensPlaced', token: 'doom' }),
  },
  { words: /\b(?:agenda|act) (?:advances|would advance)/, trigger: () => ({ on: 'advanced' }) },
];

/**
 * Whether a test's clause names the investigator's place rather than what was tested ("an
 * investigator at this location succeeds at a skill test"): a test of anything there, which only
 * `succeeded` hears, not the location's own `tested`.
 */
function atLocation(clause: string): boolean {
  return (
    /\bat (?:this|attached|its|your|that) location\b/.test(clause) && actionOf(clause) === undefined
  );
}

/** `{ action }` when the clause names a basic action, else nothing. */
function withAction(clause: string): { action?: 'investigate' | 'fight' | 'evade' } {
  const action = actionOf(clause);
  return action === undefined ? {} : { action };
}

/**
 * The trigger a reminder of a line of card text should wait for, read off its timing clause, the
 * words before the colon of "Forced – At the end of your turn: …" or "After you fail a skill test
 * while investigating this location: …" (MF.20). `undefined` when the line has no timing clause
 * ("Attached location gets +2 shroud", a lasting effect that `lastingEndOf` ends instead) or one
 * the engine can't see yet (a card played, a card drawn, a resource spent: #2593–#2595). With
 * several timings in one line the first clause counts. English card text only; like
 * `lastingEndOf`, it only presets the Remind dialog, where the players change it.
 */
export function reminderTriggerOf(text: string): CardTrigger | undefined {
  const clause = timingClause(text);
  if (clause === undefined) return undefined;
  return TIMINGS.find(({ words }) => words.test(clause))?.trigger(clause);
}

/**
 * The first timing clause in the text, lower-cased without markup: what follows "Forced –" or a
 * sentence start up to the colon, when it begins with when, after, at or each time.
 */
function timingClause(text: string): string | undefined {
  const words = text
    .replace(/<[^>]+>/g, '')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .toLowerCase()
    .replaceAll('’', "'");
  const match =
    /(?:^|[.\n]|[-–—]\s)\s*((?:when|after|at|each time|the first time)\b[^:]{0,160}):/.exec(words);
  return match?.[1]?.replace(/^(?:each time|the first time)\s*/, 'when ').trim();
}
