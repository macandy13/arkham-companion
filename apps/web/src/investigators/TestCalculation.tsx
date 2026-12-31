import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  continueDraw,
  drawFinished,
  resolvedTokens,
  revealAnother,
  SKILL_NAMES,
  tokenCounts,
  type BoardView,
  type ChaosToken,
  type InstanceId,
  type InvestigatorId,
  type InvestigatorView,
  type ModifierSource,
  type ModifierStep,
  type SkillName,
  type SkillTest,
  type SkillTestOdds,
  type SkillTestSuggestion,
  type TestDraw,
} from '@arkham/engine';
import { assertNever, sum, withoutEach } from '@arkham/util';
import { DrawnTokenList } from './DrawnTokenList';
import { applyTokenAction, type DrawnTokenAction } from './drawn_token_action';
import { signed, signedOrUnknown } from '../tokens/tokenValue';
import './test_calculation.css';

/** The skills a test adds up: the tested one first, then the one a card adds to it. */
type TestedSkills = readonly [SkillName, SkillName?];

/**
 * A skill test as the players run it at the table (MD.2b): the skills tested, their modifier and
 * the tokens drawn so far, and what the engine makes of them (`BoardView.skillTest`), the skill
 * value alone before a token is out. Kept by the dialog that shows the test (`useSkillTest`), so
 * its answer can use the result.
 */
export interface SkillTestRun {
  skills: TestedSkills;
  pick: (skill: SkillName) => void;
  modifier: number;
  setModifier: (modifier: number) => void;
  /** The tokens drawn so far, each with what the players' cards made of it (ME.24). */
  drawn: TestDraw;
  /** The tokens the test resolves (`resolvedTokens`), as the result strip shows them. */
  revealed: readonly ChaosToken[];
  draw: () => void;
  /** What a card does to the drawn token at `index` (`applyTokenAction`). */
  act: (index: number, action: DrawnTokenAction) => void;
  /** One more token, as a card says (`revealAnother`); absent while the bag holds no other. */
  revealAnother?: () => void;
  /** The kinds the drawn token at `index` can be replaced with (`replaceOptions`). */
  replaceOptions: (index: number) => readonly ChaosToken[];
  /** The calculation with the tokens drawn so far; its outcome counts only once `finished`. */
  result: SkillTestSuggestion;
  /** Whether the tokens drawn settle the test: false before the first and while one asks for another. */
  finished: boolean;
  /**
   * Before a token is drawn from a bag with tokens in it, how likely the test is to pass
   * (`BoardView.skillTestOdds`): with the players' modifier, then with each of `EXTRA_ICONS` more
   * committed icons, so they see how far to over-commit (M6.7c).
   */
  odds?: readonly SkillTestOdds[];
}

/** How many more committed icons the skill test shows the odds of, besides the players' own modifier. */
const EXTRA_ICONS = 2;

/**
 * The run of `investigator`'s `test`, or nothing when there is no test or no one takes it (a
 * decision that is no skill test): hooks cannot be called conditionally, so the decision dialog
 * calls it either way. The players keep the test's skill or switch to another (a card can test a
 * different one), add a second one a card adds to it (`pickSkill`), set their modifier and let
 * the app draw: the engine draws nothing itself, so the draw happens here, at the edge. `subject`
 * is what the test is about (`DecisionView.testSubject`), for a location's extra token.
 */
export function useSkillTest(
  board: BoardView,
  investigator: InvestigatorId | undefined,
  test: SkillTest | undefined,
  subject?: InstanceId,
): SkillTestRun | undefined {
  const [picked, setSkills] = useState<TestedSkills>();
  const [modifier, setModifier] = useState(0);
  const [drawn, setDrawn] = useState<TestDraw>([]);
  const revealed = resolvedTokens(drawn);
  if (investigator === undefined || test === undefined) return undefined;
  const skills = picked ?? [test.skill];
  const [tested, added] = skills;
  const taken = { ...test, skill: tested };
  const addedSkill = added === undefined ? {} : { addedSkill: added };
  const result = board.skillTest(
    investigator,
    taken,
    { modifier, tokens: revealed, ...addedSkill },
    subject,
  );
  const rules = board.revealRules(investigator, test, subject);
  const odds =
    revealed.length === 0 && board.chaosBag.length > 0
      ? Array.from({ length: EXTRA_ICONS + 1 }, (_, extra) =>
          board.skillTestOdds(
            investigator,
            taken,
            { modifier: modifier + extra, ...addedSkill },
            subject,
          ),
        )
      : undefined;
  return {
    skills,
    pick: (each) => setSkills(pickSkill(skills, each)),
    modifier,
    setModifier,
    drawn,
    revealed,
    draw: () => setDrawn(continueDraw(board.chaosBag, drawn, Math.random, rules)),
    act: (index, action) =>
      setDrawn(applyTokenAction(drawn, index, action, board.chaosBag, Math.random, rules)),
    ...(drawFinished(drawn, rules) && board.chaosBag.length > drawn.length
      ? {
          revealAnother: () => setDrawn(revealAnother(board.chaosBag, drawn, Math.random, rules)),
        }
      : {}),
    replaceOptions: (index) => replaceOptions(board.chaosBag, drawn, index),
    result,
    finished: drawFinished(drawn, rules),
    ...(odds ? { odds } : {}),
  };
}

/**
 * The kinds the token at `index` of `draw` can be replaced with: each kind still in `bag` once the
 * other drawn tokens are out of it, since the token itself goes back in when it is swapped.
 */
function replaceOptions(bag: readonly ChaosToken[], draw: TestDraw, index: number): ChaosToken[] {
  const others = draw.flatMap((drawn, at) => (at === index ? [] : [drawn.token]));
  return tokenCounts(withoutEach(bag, others)).map(({ token }) => token);
}

/**
 * The skills tested after tapping `skill`. Tapping another skill adds it as the second (or
 * replaces the second); tapping a chosen one drops it, unless it is the only one, since a test
 * always has a skill.
 */
function pickSkill(skills: TestedSkills, skill: SkillName): TestedSkills {
  const [tested, added] = skills;
  if (skill === tested) return added === undefined ? skills : [added];
  if (skill === added) return [tested];
  return [tested, skill];
}

/**
 * The test block of every skill test dialog (MD.2b): the investigator's four skills as toggles and
 * the test itself (`ResultStrip`), where the players set the difficulty too when no card gives it
 * (`onDifficulty`, the panel's own test).
 */
export function SkillTestBlock({
  board,
  investigator,
  run,
  difficulty,
  onDifficulty,
}: {
  board: BoardView;
  investigator: InvestigatorView;
  run: SkillTestRun;
  difficulty?: number;
  onDifficulty?: (difficulty: number) => void;
}) {
  return (
    <>
      <SkillToggles investigator={investigator} chosen={run.skills} onPick={run.pick} />
      <ResultStrip
        board={board}
        result={run.result}
        run={run}
        skill={run.skills[0]}
        finished={run.finished}
        {...(run.odds ? { odds: run.odds } : {})}
        {...(board.chaosBag.length > 0 ? { onDraw: run.draw } : {})}
        {...(difficulty !== undefined && onDifficulty ? { difficulty, onDifficulty } : {})}
      />
    </>
  );
}

/**
 * The investigator's four skills as toggles, each its glyph from the investigator card and its
 * value, the `chosen` ones pressed; `onPick` gets the one tapped.
 */
function SkillToggles({
  investigator,
  chosen,
  onPick,
}: {
  investigator: InvestigatorView;
  chosen: readonly (SkillName | undefined)[];
  onPick: (skill: SkillName) => void;
}) {
  const { t } = useTranslation();
  return (
    <section aria-label={t('investigators.skills')} data-part="skills">
      <ul>
        {SKILL_NAMES.map((each) => (
          <li key={each}>
            <button
              type="button"
              aria-pressed={chosen.includes(each)}
              aria-label={t('investigators.skillValue', {
                skill: t(`skill.${each}`),
                value: investigator.skillValues[each],
              })}
              data-skill={each}
              onClick={() => onPick(each)}
            >
              <data value={investigator.skillValues[each]}>{investigator.skillValues[each]}</data>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The test in three columns (MD.2b), read left to right like the sum at the table: the skill value
 * in big print over what makes it, with the players' modifier (committed cards and card effects)
 * to step under it; the tokens drawn in the order they came out (`DrawnTokenList`: a symbol token
 * with its effect under it, a token a card changed marked so, each tappable to change it as a card
 * says, and their sum when several resolve); then the difficulty, with − and + where the players
 * set it (`onDifficulty`). Before a token is out the draw button (`onDraw`, left out when the bag
 * is empty) stands where the tokens go and the chances under the columns; the draw takes every
 * token the test reveals, so it is not offered again, but a card can reveal another. Once the
 * tokens settle the test, the outcome is stamped under the columns, with the total against the
 * difficulty and the margin. A token whose effect the app does not know shows a "?" and a reminder
 * to add it by hand.
 */
function ResultStrip({
  board,
  result,
  run,
  skill,
  finished,
  odds,
  onDraw,
  difficulty,
  onDifficulty,
}: {
  board: BoardView;
  result: SkillTestSuggestion;
  run: SkillTestRun;
  skill: SkillName;
  finished: boolean;
  odds?: readonly SkillTestOdds[];
  onDraw?: () => void;
  difficulty?: number;
  onDifficulty?: (difficulty: number) => void;
}) {
  const { t } = useTranslation();
  const { drawn, revealed } = run;
  const terms = result.trace.filter(isSkillTerm);
  const effects = tokenEffects(result.trace, revealed);
  const known = effects.flatMap((effect) => effect ?? []);
  return (
    <section aria-label={t('skillTest.result')} data-part="strip">
      <div data-part="value">
        <ol aria-label={t('skillTest.calculation')}>
          {terms.map((step, index) => (
            <li key={index}>
              {termName(board, step, skill, t)}{' '}
              <data value={step.change}>{index === 0 ? step.change : signed(step.change)}</data>
            </li>
          ))}
          <li>
            <data value={sum(terms.map((step) => step.change))}>
              {sum(terms.map((step) => step.change))}
            </data>
          </li>
        </ol>
        <Stepper
          label={t('skillTest.modifier')}
          hint={t('skillTest.modifierHint')}
          value={run.modifier}
          shown={run.modifier === 0 ? t('skillTest.nothingAdded') : signed(run.modifier)}
          onChange={run.setModifier}
        />
      </div>
      <figure>
        {drawn.length > 0 && <DrawnTokenList run={run} effects={effects} />}
        {drawn.length === 0 && onDraw && (
          <button type="button" data-primary onClick={onDraw}>
            {t('skillTest.draw')}
          </button>
        )}
        {revealed.length > 1 && (
          <figcaption>
            {t('skillTest.tokenSum', {
              tokens: effects.map(signedOrUnknown).join(' '),
              total: signed(sum(known)),
            })}
          </figcaption>
        )}
      </figure>
      <div data-part="against">
        {difficulty !== undefined && onDifficulty ? (
          <Stepper
            label={t('skillTest.difficulty')}
            value={difficulty}
            shown={String(difficulty)}
            min={0}
            onChange={onDifficulty}
          />
        ) : (
          <p>
            <data value={result.difficulty}>{result.difficulty}</data> {t('skillTest.difficulty')}
          </p>
        )}
      </div>
      {odds && <PassChances odds={odds} />}
      {drawn.length > 0 &&
        (finished ? (
          <output data-outcome={result.outcome}>
            <span>{t(`skillTest.outcome.${result.outcome}`)}</span>{' '}
            <span>
              {t(`skillTest.against.${result.outcome}`, {
                skill: result.skill,
                difficulty: result.difficulty,
              })}
            </span>{' '}
            <span>{t('skillTest.margin', { margin: result.margin })}</span>
          </output>
        ) : (
          <output>{t('skillTest.revealAnother')}</output>
        ))}
      {result.unknownTokens.map((unknown) => (
        <p key={unknown}>{t('skillTest.unknownToken', { token: t(`chaosToken.${unknown}`) })}</p>
      ))}
    </section>
  );
}

/**
 * What made a test's difficulty when cards in play changed it (ME.7b): the printed value, then
 * each card and what it adds ("Obscuring Fog +2"), from the trace's difficulty steps. Nothing when
 * no card changes it, since the test line already gives the number.
 */
export function DifficultyTerms({
  board,
  trace,
}: {
  board: BoardView;
  trace: readonly ModifierStep[];
}) {
  const { t } = useTranslation();
  const steps = trace.filter(
    (step) =>
      step.target === 'difficulty' &&
      step.source.kind !== 'minimumZero' &&
      step.source.kind !== 'autoSuccess',
  );
  if (!steps.some((step) => step.source.kind === 'card')) return null;
  return (
    <ol aria-label={t('skillTest.difficulty')} data-part="difficulty">
      {steps.map((step, index) => (
        <li key={index}>
          {difficultyTermName(board, step.source, t)}{' '}
          <data value={step.change}>{index === 0 ? step.change : signed(step.change)}</data>
        </li>
      ))}
    </ol>
  );
}

/** The name of one term of the difficulty: the printed value or the card that changes it. */
function difficultyTermName(
  board: BoardView,
  source: ModifierSource,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  switch (source.kind) {
    case 'card':
      return board.cardFace(source.cardId).name;
    case 'baseDifficulty':
      return t('skillTest.printed');
    case 'baseSkill':
    case 'addedSkill':
    case 'skillBoost':
    case 'playerModifier':
    case 'chaosToken':
    case 'autoFail':
    case 'autoSuccess':
    case 'minimumZero':
      // No difficulty step has these; `DifficultyTerms` leaves out what sets it to 0.
      return '';
    default:
      return assertNever(source);
  }
}

/** One number with − and + buttons, the − off at `min` and the + at `max` when it has them. */
export function Stepper({
  label,
  hint,
  value,
  shown,
  min,
  max,
  onChange,
}: {
  label: string;
  /** What the number stands for, under the label (the modifier's committed cards). */
  hint?: string;
  value: number;
  shown: string;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <section aria-label={label} data-part="stepper">
      <p>
        {label}
        {hint !== undefined && <span>{hint}</span>}
      </p>
      <button
        type="button"
        aria-label={t('skillTest.lower', { what: label })}
        disabled={min !== undefined && value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <data value={value}>{shown}</data>
      <button
        type="button"
        aria-label={t('skillTest.raise', { what: label })}
        disabled={max !== undefined && value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </section>
  );
}

/**
 * The steps that make the skill value before any token: the printed skill, a skill a card adds,
 * a lasting boost, each card in play that changes it ("You get −1 [willpower]") and the players' modifier. Tokens and the caps (auto-fail, nothing below 0)
 * show in the strip's other columns.
 */
function isSkillTerm(step: ModifierStep): step is SkillTerm {
  if (step.target !== 'skill') return false;
  switch (step.source.kind) {
    case 'baseSkill':
    case 'addedSkill':
    case 'skillBoost':
    case 'playerModifier':
    case 'card':
      return true;
    case 'baseDifficulty':
    case 'chaosToken':
    case 'autoFail':
    case 'autoSuccess':
    case 'minimumZero':
      return false;
    default:
      return assertNever(step.source);
  }
}

/** A step that makes the skill value before any token (`isSkillTerm`). */
type SkillTerm = ModifierStep & {
  source: Extract<
    ModifierSource,
    { kind: 'baseSkill' | 'addedSkill' | 'skillBoost' | 'playerModifier' | 'card' }
  >;
};

/** The name of one term of the skill value, as the players say it. */
function termName(
  board: BoardView,
  step: SkillTerm,
  skill: SkillName,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  const { source } = step;
  switch (source.kind) {
    case 'baseSkill':
      return t(`skill.${skill}`);
    case 'addedSkill':
      return t(`skill.${source.skill}`);
    case 'skillBoost':
      return t('skillTest.boost', { skill: t(`skill.${source.skill}`) });
    case 'playerModifier':
      return t('skillTest.modifier');
    case 'card':
      return board.cardFace(source.cardId).name;
    default:
      return assertNever(source);
  }
}

/**
 * The effect of each token drawn, in the order drawn, read from the trace's token steps (which
 * keep that order); `undefined` for a token the engine cannot tell (the elder sign, a symbol
 * without a number) and for auto-fail, which is no modifier.
 */
function tokenEffects(
  trace: readonly ModifierStep[],
  revealed: readonly ChaosToken[],
): (number | undefined)[] {
  const steps = trace.filter((step) => step.source.kind === 'chaosToken');
  let next = 0;
  return revealed.map((token) => {
    const step = steps[next];
    if (step?.source.kind !== 'chaosToken' || step.source.token !== token) return undefined;
    next += 1;
    return step.change;
  });
}
/**
 * The chance to pass before a token is drawn (M6.7c), in the outcome's place: with the players'
 * modifier, the part a card decides (the elder sign, a symbol without a number) when there is
 * one, then with each extra committed icon that makes it pass more often.
 */
function PassChances({ odds }: { odds: readonly SkillTestOdds[] }) {
  const { t, i18n } = useTranslation();
  const percent = new Intl.NumberFormat(i18n.language, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  const [now, ...more] = odds;
  if (!now) return null;
  const better = more
    .map((each, index) => ({ icons: index + 1, pass: each.pass, before: odds[index]?.pass ?? 1 }))
    .filter(({ pass, before }) => pass > before);
  return (
    <ul aria-label={t('skillTest.odds.title')} data-part="odds">
      <li>{t('skillTest.odds.pass', { chance: percent.format(now.pass) })}</li>
      {now.unknown > 0 && (
        <li>{t('skillTest.odds.unknown', { chance: percent.format(now.unknown) })}</li>
      )}
      {better.map(({ icons, pass }) => (
        <li key={icons}>
          {t('skillTest.odds.more', { icons: signed(icons), chance: percent.format(pass) })}
        </li>
      ))}
    </ul>
  );
}
