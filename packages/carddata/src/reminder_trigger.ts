import { stripMarkup, unwrapTraits } from './markup';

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

/** The parts of a trigger its key names (`cardTriggerKey`), each absent where the window has none. */
interface TriggerParts {
  readonly on: string;
  readonly phase?: string;
  readonly action?: string;
  readonly outcome?: string;
  readonly token?: string;
}

/**
 * A key naming `trigger`, the same for equal triggers: the window, then its phase, action, outcome
 * or token, as `tested.investigate.fail`. The web app names its moments' translations by it
 * (`reminders.moment.<key>`) and the table profile counts triggers by it. It reads the parts by
 * name, so the engine's `ReminderTrigger` fits as well.
 */
export function cardTriggerKey(trigger: TriggerParts): string {
  return [trigger.on, trigger.phase, trigger.action, trigger.outcome, trigger.token]
    .filter((part) => part !== undefined)
    .join('.');
}

/** The phases whose end a reminder can wait for; the upkeep phase's end is the round's. */
const ENDING_PHASES = ['mythos', 'investigation', 'enemy'] as const;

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
  const [only, ...others] = named;
  return others.length === 0 ? only?.[0] : undefined;
}

/** `{ action }` when the clause names a basic action, else nothing. */
function withAction(clause: string): { action?: 'investigate' | 'fight' | 'evade' } {
  const action = actionOf(clause);
  return action === undefined ? {} : { action };
}

/** A pattern from parts, `SELF` standing for the words that name the card itself. */
function pattern(source: string, self: string): RegExp {
  return new RegExp(source.replaceAll('SELF', self));
}

/** One timing a reminder can wait for: the words of its clause and the trigger they give. */
interface Timing {
  readonly words: string;
  readonly trigger: (clause: string) => CardTrigger | undefined;
}

/**
 * The timings a reminder can wait for, in the order they are tried: the first whose words match
 * the timing clause wins. A fixed moment first ("at the end of the round"), then the events the
 * engine opens a window for. An event counts only when its subject is the card itself (`SELF`:
 * "this location", "it", the card's name), as a reminder on a card hears only
 * that card's windows (`hears` in the engine): "after you enter this location", "after Lupine
 * Hybrid attacks", but not "after an enemy engages you" on a treachery, which only the enemy
 * hears. A timing whose words match but that the engine can't hear gives none rather than a wrong
 * one.
 */
const TIMINGS: readonly Timing[] = [
  {
    words: String.raw`^(?:at the end of the round|when the round ends)`,
    trigger: () => ({ on: 'roundEnds' }),
  },
  {
    words: String.raw`^(?:at the end of ${WHOSE} turn|when ${WHOSE} turn ends|(?:when|after) you end your turn)`,
    trigger: () => ({ on: 'turnEnds' }),
  },
  {
    words: String.raw`^(?:at the (?:start|beginning) of ${WHOSE} turn|when ${WHOSE} turn begins)`,
    trigger: () => ({ on: 'turnBegins' }),
  },
  {
    words: String.raw`^(?:at the end of the (?:mythos|investigation|enemy) phase|when the (?:mythos|investigation|enemy) phase ends)`,
    trigger: (clause) => {
      const phase = ENDING_PHASES.find((named) =>
        new RegExp(String.raw`^(?:at the end of the|when the) ${named} phase`).test(clause),
      );
      return phase === undefined ? undefined : { on: 'phaseEnds', phase };
    },
  },
  // Every successful exploration opens `explored`, once it ended (`ExplorationEnded`).
  {
    words: String.raw`^after (?:you|an investigator) successfully explores?$`,
    trigger: () => ({ on: 'explored' }),
  },
  {
    words: String.raw`^(?:when|after) (?:you|an investigator) fails? (?:a skill test (?:while|by \d+ or more while) (?:investigating|attacking|fighting|evading) SELF|to (?:investigate|attack|evade) SELF)`,
    trigger: (clause) => ({ on: 'tested', outcome: 'fail', ...withAction(clause) }),
  },
  {
    words: String.raw`^(?:when|after) (?:you|an investigator) (?:succeeds? at a skill test (?:while|by \d+ or more while) (?:investigating|attacking|fighting|evading) SELF|successfully (?:investigates?|attacks?|fights?|evades?)(?: or (?:investigates?|attacks?|fights?|evades?))? SELF)`,
    trigger: (clause) => ({ on: 'tested', outcome: 'pass', ...withAction(clause) }),
  },
  // "At this location" names the tester's place, a test of anything there: only `succeeded` hears it.
  {
    words: String.raw`^(?:when|after) (?:you|an investigator) at this location succeeds? at a skill test`,
    trigger: () => ({ on: 'succeeded' }),
  },
  {
    words: String.raw`^(?:when|after) (?:you|an investigator) discovers? (?:a |any |\d+ (?:or more )?)?clues? (?:at|from) SELF`,
    trigger: () => ({ on: 'cluesDiscovered' }),
  },
  {
    words: String.raw`^(?:when|after) (?:you|an investigator|each investigator) (?:enters?|moves? (?:in)?to) SELF`,
    trigger: () => ({ on: 'entered' }),
  },
  {
    words: String.raw`^(?:when|after) (?:SELF is defeated|(?:you|an investigator) defeats? SELF)`,
    trigger: () => ({ on: 'defeated' }),
  },
  {
    words: String.raw`^(?:when|after) SELF attacks(?: you)?$`,
    trigger: () => ({ on: 'attacked' }),
  },
  {
    words: String.raw`^(?:when|after) (?:SELF engages (?:you|an investigator)|(?:you|an investigator) engages? SELF)`,
    trigger: () => ({ on: 'engaged' }),
  },
  {
    words: String.raw`^(?:when|after) (?:SELF is evaded|(?:you|an investigator) (?:successfully )?evades? SELF$)`,
    trigger: () => ({ on: 'evaded' }),
  },
  {
    words: String.raw`^(?:when|after) (?:(?:any amount of |\d+ )?doom is placed on SELF|SELF (?:gains|has) doom)`,
    trigger: () => ({ on: 'tokensPlaced', token: 'doom' }),
  },
  { words: String.raw`^(?:when|after) SELF advances`, trigger: () => ({ on: 'advanced' }) },
];

/**
 * The words that name the card itself in its own text: "this location", "it", and its name when
 * given, each a whole word ("its location" is another card's, and so is the Vault of Secrets for
 * a card named Vault). Not "attached enemy": that is the card it is attached to, whose
 * windows a reminder on the attachment doesn't hear.
 */
function selfWords(name: string | undefined): string {
  const own = String.raw`this (?:location|enemy|agenda|act|card|story card)|it`;
  const whole = String.raw`(?![\w']| of\b)`;
  if (name === undefined) return `(?:${own})${whole}`;
  const escaped = name
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return `(?:${own}|(?:the )?${escaped})${whole}`;
}

/**
 * The trigger a reminder of a line of card text should wait for, read off its timing clause, the
 * words before the colon of "Forced – At the end of your turn: …" or "After you fail a skill test
 * while investigating this location: …" (MF.20), for a reminder on the card that prints it (its
 * `name` recognises "After Lupine Hybrid attacks"). `undefined` when the line has no timing clause
 * ("Attached location gets +2 shroud", a lasting effect that `lastingEndOf` ends instead), a
 * "would" (the engine's windows open after the event), an event of another card ("after an enemy
 * engages you"), or one the engine can't see yet (a card played, a card drawn, a resource spent:
 * #2593–#2595). "At the end of each investigator's turn" reaches a card only at its own
 * investigator's turn: a reminder of it belongs on the table. With several timings in one
 * line the first clause counts. English card text only; like `lastingEndOf`, it only presets the
 * Remind dialog, where the players change it.
 */
export function reminderTriggerOf(text: string, name?: string): CardTrigger | undefined {
  const clause = timingClause(text);
  if (clause === undefined || /\bwould\b/.test(clause)) return undefined;
  const self = selfWords(name);
  return TIMINGS.find(({ words }) => pattern(words, self).test(clause))?.trigger(clause);
}

/**
 * The first timing clause in the text, lower-cased without markup: what follows "Forced –" or a
 * sentence start up to the colon, when it begins with when, after, at or each time.
 */
function timingClause(text: string): string | undefined {
  const words = unwrapTraits(stripMarkup(text)).toLowerCase().replaceAll('’', "'");
  const match =
    /(?:^|[.\n]|[-–—]\s)\s*((?:when|after|at|each time|the first time)\b[^:]{0,160}):/.exec(words);
  return match?.[1]?.replace(/^(?:each time|the first time)\s*/, 'when ').trim();
}
