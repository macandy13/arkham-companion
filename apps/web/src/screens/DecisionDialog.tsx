import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  NAMED_AMOUNTS,
  answeredTokens,
  isDrawnEnemyDecision,
  isSetupByHandStep,
  type BoardView,
  type ChoiceView,
  type DecisionCounts,
  type DecisionView,
  type SkillTestOutcome,
  type TestDraw,
  type NamedAmount,
} from '@arkham/engine';
import { assertNever, sum } from '@arkham/util';
import { ResolvingCard } from '../encounter/ResolvingCard';
import {
  DifficultyTerms,
  SkillTestBlock,
  Stepper,
  useSkillTest,
} from '../investigators/TestCalculation';
import type { ClueSpend, DecisionAmounts } from '../state/gameActions';
import { CardDialog } from './CardDialog';
import { CosmosCardNote } from './CosmosCardNote';
import { useCluePayment } from './CluePaymentDialog';
import {
  PlaceWoundsDialog,
  placesWounds,
  type WoundPlacement,
} from '../investigators/PlaceWoundsDialog';
import { ActionGroup } from './ActionRow';
import { ByHandPage } from './ByHandPage';
import { DrawnEnemyPage } from './DrawnEnemyPage';
import { HandOverAction } from './HandOverAction';
import { SetupByHandPage } from './SetupByHandPage';
import { ReadReverseSidePage, ReverseSidePage } from './ReverseSidePage';
import { ReminderDuePage } from './ReminderDuePage';
import { phaseOf } from './StepPages';
import { triggerKey } from './reminderTriggers';
import { usePlay } from './PlayContext';
import { photoCaption } from './photo_caption';
import { usePhone } from './usePhone';

/**
 * The first open decision (`BoardView.decisions[0]`) as a card dialog over the board
 * (`CardDialog`): the card it is about beside the page (`DecisionView.card`), the investigator who
 * answers it in the kicker over the question in the players' words, the encounter card being
 * resolved, its text and keywords, if its revelation asked (`ResolvingCard`), for an
 * attack of opportunity the action that provoked it (`DecisionView.provokedBy`), for a drawn card's
 * question before its revelation the Hand over pill (`HandOverAction`), a drawn enemy's page before
 * it spawns (`DrawnEnemyPage`), the test of a skill test, and
 * one button per option, answered through `GameActions.answer` with the default
 * counts. A skill test's outcomes are no buttons but two rubber stamps to pick from (Passed, Failed; a
 * radio each), answered with Done. A skill test one investigator takes also brings the test block of the skill test
 * dialog (`SkillTestBlock`): the players keep the test's skill, switch to another or add one (a
 * card can test a different one), set their modifier and let the app draw, and the calculation
 * (`BoardView.skillTest`) picks the outcome it works out, which then answers with its margin; the
 * other outcome, picked by hand, overrides it without one. Either answer passes the tokens drawn, so the bless and
 * curse among them go back to their pool. The screen mounts one dialog per decision, so a draw
 * never carries over to the next.
 * The game cannot go on before it is answered, so Escape does not close it; Undo takes back
 * the step that raised it instead, and its grab handle lowers it out of the way, so the players
 * can change the board on the game screen first. A
 * decision whose options pick locations (`DecisionView.locations`) offers to pick one on the map:
 * the dialog lowers while the screen lights them (`picking`, `onPicking`), and raising it stops. An
 * advancing agenda's or act's reverse side shows the card's back, whole beside the page on a
 * tablet (`ReverseSidePage`). The engine's labels are i18n keys or names already readable
 * (investigators, locations); a key the strings lack shows as the option's readable name.
 */
export function DecisionDialog({
  board,
  decision,
  justDrawn = false,
  picking = false,
  onPicking,
}: {
  board: BoardView;
  decision: DecisionView;
  /** Whether its card is the encounter card just drawn, which deals in (`useJustDrawn`). */
  justDrawn?: boolean;
  /** Whether the players are picking one of the decision's locations on the map. */
  picking?: boolean;
  /** Starts picking on the map, or stops it; without it the dialog offers no map. */
  onPicking?: (picking: boolean) => void;
}) {
  const { t } = useTranslation();
  const [lowered, setLowered] = useState(false);
  const lower = (to: boolean) => {
    setLowered(to);
    if (!to) onPicking?.(false);
  };
  const phone = usePhone();
  const reverseSide = decision.kind === 'reverseSide' || decision.kind === 'readReverseSide';
  const { card } = decision;
  return (
    <CardDialog
      name="decision"
      {...(card ? { card, caption: photoCaption(t, board, card) } : {})}
      side={reverseSide ? 'back' : 'front'}
      // On a phone only the card's top peeks out beside the sheet, so a tap opens it to read.
      whole={reverseSide && !phone}
      justDrawn={justDrawn}
      {...decisionHeading(t, board, decision)}
      onCancel={(event) => event.preventDefault()}
      lowered={lowered || picking}
      onLower={lower}
    >
      <DecisionPage board={board} decision={decision} {...(onPicking ? { onPicking } : {})} />
    </CardDialog>
  );
}

/**
 * The parts of a decision's card dialog over its page: the cards waiting behind its card, the
 * investigator who answers it with the kicker naming them, and the question as the title (a setup
 * step done at the table: the Setup kicker over "At the table"). Shared
 * by the decision dialog and a details dialog that shows the decision its action raised
 * (`DetailsDialog`).
 */
export function decisionHeading(
  t: TFunction,
  board: BoardView,
  decision: DecisionView,
): Pick<ComponentProps<typeof CardDialog>, 'waiting' | 'actor' | 'kicker' | 'title'> {
  // A setup step done at the table is one more job there, so it reads like the others: the setup
  // as the kicker, the dialog's own title, and the step itself as its row (`SetupByHandPage`).
  if (isSetupByHandStep(decision))
    return { kicker: t('tableTasks.setup'), title: t('tableTasks.title') };
  const actor = actorOf(board, decision);
  // A reminder that came back is a job at the table too, named by the moment it came back at.
  if (decision.moment)
    return {
      ...(actor ? { actor } : {}),
      kicker: t(`reminders.moment.${triggerKey(decision.moment)}`),
      title: t('tableTasks.title'),
    };
  // A drawn enemy's page before it spawns reads like the page of any card drawn: the phase and its
  // drawer in the kicker, the card as the title, Done to go on.
  if (isDrawnEnemyDecision(decision) && actor)
    return {
      actor,
      kicker: t('stepPages.drawnFor', { phase: phaseOf(board, t), name: actor.name }),
      title: t(decision.prompt, { card: decision.about }),
    };
  return {
    ...(decision.waiting ? { waiting: decision.waiting } : {}),
    ...(actor ? { actor, kicker: t('decision.decides', { name: actor.name }) } : {}),
    title: t(decision.prompt, { card: decision.about, defaultValue: decision.prompt }),
  };
}

/**
 * A decision's page (`DecisionDialog`): what it is about, its test with the draw, and its
 * options with Undo, Pick on the map (with `onPicking`) and, when a row is picked before it
 * answers, Done at the foot. Its draw and picks belong to one decision, so the caller mounts one
 * page per decision.
 */
export function DecisionPage({
  board,
  decision,
  onPicking,
}: {
  board: BoardView;
  decision: DecisionView;
  onPicking?: (picking: boolean) => void;
}) {
  if (decision.kind === 'byHand') return <ByHandPage board={board} decision={decision} />;
  if (isDrawnEnemyDecision(decision)) return <DrawnEnemyPage board={board} decision={decision} />;
  if (decision.kind === 'readReverseSide') return <ReadReverseSidePage decision={decision} />;
  if (decision.kind === 'reverseSide') return <ReverseSidePage decision={decision} />;
  if (isSetupByHandStep(decision)) return <SetupByHandPage decision={decision} />;
  if (decision.moment) return <ReminderDuePage decision={decision} />;
  return <AnswerPage board={board} decision={decision} onPicking={onPicking} />;
}

/** `DecisionPage` for every decision but a card done by hand: the question and its options. */
function AnswerPage({
  board,
  decision,
  onPicking,
}: {
  board: BoardView;
  decision: DecisionView;
  onPicking?: ((picking: boolean) => void) | undefined;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const { test } = decision;
  const tested = decision.kind === 'skillTestResult' ? decision.for : undefined;
  const run = useSkillTest(board, tested, test, decision.testSubject);
  const suggested = run?.finished ? run.result : undefined;
  const [counts, setCounts] = useState(() => defaultCounts(decision.counts));
  // An outcome that depends on its margin (a per-point fail, "if you succeed by 2 or more", or a
  // drawn token's "for each point you fail by" or "if you do not succeed by at least 1") needs it;
  // without a draw in the app that gave this outcome, the players give it, from 1 for a fail (the
  // engine's own default) and 0 for a pass.
  const asksMarginOf = (option: string): option is SkillTestOutcome =>
    (decision.asksMargin?.some((outcome) => outcome === option) === true ||
      (run?.finished === true && drawnReadsMargin(board, run.drawn, option))) &&
    suggested?.outcome !== option;
  const [margins, setMargins] = useState<Record<SkillTestOutcome, number>>({ pass: 0, fail: 1 });
  // A pick made before the draw worked out another outcome gives way to that outcome: the draw
  // re-picks, and the players can still pick the other row after it.
  const [chosen, setChosen] = useState<{ option: string; under: string | undefined }>();
  const picked =
    chosen !== undefined && chosen.under === suggested?.outcome
      ? chosen.option
      : pickedFirst(decision, suggested?.outcome);
  const setPicked = (option: string) => setChosen({ option, under: suggested?.outcome });
  const [nextPicks, setNextPicks] = useState<Record<string, string>>({});
  const [nextCounts, setNextCounts] = useState(() =>
    defaultCounts(
      Object.fromEntries(
        Object.values(decision.followUps ?? {}).flatMap((choice) =>
          Object.entries(choice.counts ?? {}),
        ),
      ),
    ),
  );
  const nextPicked = (option: string) =>
    nextPicks[option] ?? decision.followUps?.[option]?.options[0];
  const cluePayment = useCluePayment(board);
  const [placing, setPlacing] = useState<string>();
  const send = (
    option: string,
    { spend, placed }: { spend?: readonly ClueSpend[]; placed?: WoundPlacement } = {},
  ) => {
    const next = nextPicked(option);
    const amounts = countsOf(counts[option]);
    void actions.answer(
      option,
      {
        ...amounts,
        ...(placed === undefined
          ? {}
          : {
              amounts: { ...amounts.amounts, ...keptWounds(counts[option], placed) },
              assets: placed.assets,
            }),
        ...(option === suggested?.outcome ? { margin: suggested.margin } : {}),
        ...(asksMarginOf(option) ? { margin: margins[option] } : {}),
        ...(run?.finished ? answeredTokens(run.drawn) : {}),
        ...(run && run.skills[0] !== test?.skill ? { skill: run.skills[0] } : {}),
        ...(spend === undefined ? {} : { spend }),
      },
      ...(next === undefined ? [] : [{ option: next, counts: countsOf(nextCounts[next]) }]),
    );
  };
  // An option that spends clues as a group asks who pays first, where the players have a split to
  // choose (In the Clutches of Chaos's acts 1, spent the moment the clues are held, and The Untamed
  // Wilds' act 1, spent as the round ends).
  // An option that deals wounds the players may assign asks where they go first, where the
  // investigator has allies to take part of them.
  const answer = (option: string) => {
    if (
      decision.assignsWounds?.includes(option) === true &&
      placesWounds(board, decision.for, counts[option]?.damage ?? 0, counts[option]?.horror ?? 0)
    ) {
      setPlacing(option);
      return;
    }
    const required = decision.splitsClues?.[option];
    const act = board.act;
    if (required === undefined || act === undefined) send(option);
    else
      cluePayment.pay(
        required,
        act.id,
        (spend) => send(option, spend === undefined ? {} : { spend }),
        decision.for ?? board.lead,
      );
  };

  const actor = actorOf(board, decision);
  // A row with counts, a follow-up or a margin to give is picked first and answered with Done; a
  // plain row answers on its tap, so a dialog of plain rows shows no Done it could never use. A
  // test's outcomes are always picked, then answered with Done: the draw picks its outcome, and a
  // tap on the other one must not close the page before the players see what they picked.
  const picksOutcome = test !== undefined;
  const picksFirst = (option: string) =>
    picksOutcome ||
    decision.counts?.[option] !== undefined ||
    decision.followUps?.[option] !== undefined ||
    asksMarginOf(option);
  const needsDone = decision.options.some(picksFirst);
  return (
    <>
      {cluePayment.dialog}
      {placing !== undefined && decision.for !== undefined && (
        <PlaceWoundsDialog
          board={board}
          investigator={decision.for}
          damage={counts[placing]?.damage ?? 0}
          horror={counts[placing]?.horror ?? 0}
          card={decision.card?.id}
          onPlaced={(placed) => {
            setPlacing(undefined);
            send(placing, { placed });
          }}
          onClose={() => setPlacing(undefined)}
        />
      )}
      {board.resolving && (
        <ResolvingCard board={board} card={board.resolving} decider={decision.for} />
      )}
      {decision.provokedBy && actor && (
        <p>
          {t(`decision.provokedBy.${decision.provokedBy.action}`, {
            name: actor.name,
            card: decision.provokedBy.card,
            enemy: decision.about,
          })}
        </p>
      )}
      {test && (
        <p>
          {t('decision.test', { skill: t(`skill.${test.skill}`), difficulty: test.difficulty })}
        </p>
      )}
      {run && <DifficultyTerms board={board} trace={run.result.trace} />}
      {run && tested !== undefined && (
        <SkillTestBlock board={board} investigator={board.investigator(tested)} run={run} />
      )}
      {decision.drawerChoices && (
        <footer>
          <ActionGroup title={t('cardActions.adjust')}>
            <HandOverAction board={board} decision={decision} />
          </ActionGroup>
        </footer>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (picked !== undefined) answer(picked);
        }}
      >
        <ul
          aria-label={t('decision.options')}
          data-tray={decision.cosmos ? '' : undefined}
          data-outcomes={picksOutcome ? '' : undefined}
        >
          {/* Two options can share a name (two enemies of one card), so the position is the key. */}
          {decision.options.map((option, index) => {
            const followUp = decision.followUps?.[option];
            const fromTheGame =
              countsFromTheGame(decision.counts?.[option]) || followUp !== undefined;
            // The margin is part of the outcome's answer, so its row is picked, then Done, like a
            // row with counts; no max, since the dialog doesn't know the test's modified difficulty.
            const marginHere = asksMarginOf(option);
            const withCounts = picksFirst(option);
            const key = <span aria-hidden="true">{optionKey(option, index)}</span>;
            const label = <span>{optionLabel(t, decision, option)}</span>;
            return (
              <li key={index}>
                {picksOutcome ? (
                  <label>
                    <input
                      type="radio"
                      name="outcome"
                      disabled={busy}
                      checked={option === picked}
                      onChange={() => setPicked(option)}
                    />
                    {key}
                    {label}
                  </label>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    aria-pressed={withCounts ? option === picked : undefined}
                    onClick={() => (withCounts ? setPicked(option) : answer(option))}
                  >
                    {key}
                    {label}
                  </button>
                )}
                {decision.cosmos?.[option] && (
                  <CosmosCardNote
                    view={decision.cosmos[option]}
                    drawer={actorOf(board, decision)?.name}
                  />
                )}
                {fromTheGame && <p>{t('decision.fromTheGame')}</p>}
                {marginHere && (
                  <Stepper
                    label={t(
                      option === 'pass' ? 'decision.count.passedBy' : 'decision.count.failedBy',
                    )}
                    value={margins[option]}
                    shown={String(margins[option])}
                    min={0}
                    onChange={(changed) => {
                      setMargins({ ...margins, [option]: changed });
                      setPicked(option);
                    }}
                  />
                )}
                <CountSteppers
                  choice={decision}
                  action={decision.action}
                  option={option}
                  counts={counts}
                  onChange={(changed) => {
                    setCounts(changed);
                    setPicked(option);
                  }}
                />
                {followUp && option === picked && (
                  <ul
                    aria-label={t(followUp.prompt, {
                      card: decision.about,
                      defaultValue: followUp.prompt,
                    })}
                  >
                    {followUp.options.map((next, nextIndex) => (
                      <li key={nextIndex}>
                        <button
                          type="button"
                          disabled={busy}
                          aria-pressed={next === nextPicked(option)}
                          onClick={() => setNextPicks({ ...nextPicks, [option]: next })}
                        >
                          {optionLabel(t, followUp, next)}
                        </button>
                        <CountSteppers
                          choice={followUp}
                          action={undefined}
                          option={next}
                          counts={nextCounts}
                          onChange={(changed) => {
                            setNextCounts(changed);
                            setNextPicks({ ...nextPicks, [option]: next });
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        <footer>
          <button type="button" disabled={busy} onClick={() => void actions.undo()}>
            {t('header.undo')}
          </button>
          {(decision.locations || decision.places) && onPicking && (
            <button type="button" disabled={busy} onClick={() => onPicking(true)}>
              {t('decision.pickOnMap')}
            </button>
          )}
          {needsDone && (
            <button type="submit" disabled={busy || picked === undefined}>
              {t('decision.done')}
            </button>
          )}
        </footer>
      </form>
    </>
  );
}

/**
 * The option `option` of `choice` in the players' words: its label translated when the engine
 * gave one (`ChoiceView.labels`), else its readable name, which a missing string also falls back to.
 */
export function optionLabel(t: TFunction, choice: ChoiceView, option: string): string {
  return t(choice.labels?.[option] ?? option, { defaultValue: option });
}

/** The investigator who answers `decision`, when it is for one. */
function actorOf(board: BoardView, decision: DecisionView) {
  return decision.for === undefined ? undefined : board.investigator(decision.for);
}

/**
 * Whether a token of the app's `drawn` reads the margin of the test's `outcome`
 * (`ReferenceRowView.marginMatters`), as each token resolves (`answeredTokens`: a token
 * treated as another resolves the other's effect).
 */
function drawnReadsMargin(board: BoardView, drawn: TestDraw, outcome: string): boolean {
  const { revealed, resolved } = answeredTokens(drawn);
  const tokens = resolved ?? revealed;
  return (
    board.reference?.rows.some(
      ({ token, marginMatters }) =>
        marginMatters?.some((read) => read === outcome) === true && tokens.includes(token),
    ) === true
  );
}

/**
 * The option Done answers before the players pick one: a test's outcome the draw works out (none
 * before the draw), else the first option with counts (an attack of opportunity: take the
 * attack). An option without counts is never picked for them, since a tap on it answers at once.
 */
function pickedFirst(decision: DecisionView, suggested: string | undefined): string | undefined {
  if (decision.test) return suggested;
  return decision.options.find(
    (option) =>
      decision.counts?.[option] !== undefined || decision.followUps?.[option] !== undefined,
  );
}

/** The key of an option's row, like the guide's: ✓ for a pass, ✗ for a fail, else its number. */
function optionKey(option: string, index: number): string {
  if (option === 'pass') return '✓';
  if (option === 'fail') return '✗';
  return String(index + 1);
}

/**
 * Whether an option's counts include one the game worked out (clues discovered, an attack's
 * damage), which the row marks "from the game"; the cards in hand are the players' own count.
 */
function countsFromTheGame(ranges: DecisionCounts | undefined): boolean {
  return ranges !== undefined && Object.keys(ranges).some((name) => name !== 'cardsInHand');
}

/** A count an option can carry (`NAMED_AMOUNTS`, in the order the dialog shows their steppers). */
type CountName = NamedAmount;

/** The counts the players set, by option name, each starting at the engine's default. */
type Counts = Record<string, Partial<Record<CountName, number>>>;

function defaultCounts(ranges: Record<string, DecisionCounts> = {}): Counts {
  return Object.fromEntries(
    Object.entries(ranges).map(([option, counts]) => [
      option,
      Object.fromEntries(
        NAMED_AMOUNTS.flatMap((name) => {
          const range = counts[name];
          return range ? [[name, range.default]] : [];
        }),
      ),
    ]),
  );
}

/**
 * The wounds of a placement that stay on the investigator, for the kinds the option counts: a card
 * that deals only damage asks no horror, and the engine refuses a count it didn't ask for.
 */
function keptWounds(
  counts: Counts[string] = {},
  placed: WoundPlacement,
): DecisionAmounts['amounts'] {
  return Object.fromEntries(
    (['damage', 'horror'] as const)
      .filter((kind) => counts[kind] !== undefined)
      .map((kind) => [kind, placed[kind]]),
  );
}

/** An option's counts as the answer carries them (`amounts`). */
function countsOf(counts: Counts[string] = {}): DecisionAmounts {
  const named = Object.fromEntries(
    NAMED_AMOUNTS.flatMap((name) => {
      const value = counts[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );
  return Object.keys(named).length > 0 ? { amounts: named } : {};
}

/**
 * A stepper per count of `option` of `choice` (the decision, or the choice one of its options
 * asks next), within the count's limits, next to the option's button.
 */
function CountSteppers({
  choice,
  action,
  option,
  counts,
  onChange,
}: {
  choice: ChoiceView;
  action: DecisionView['action'];
  option: string;
  counts: Counts;
  onChange: (counts: Counts) => void;
}) {
  const { t } = useTranslation();
  const ranges = choice.counts?.[option] ?? {};
  const atMost = choice.countsAtMost?.[option];
  return NAMED_AMOUNTS.flatMap((name) => {
    const range = ranges[name];
    const value = counts[option]?.[name];
    if (!range || value === undefined) return [];
    const max = maxWithin(range.max, atMost, counts[option] ?? {}, name);
    return [
      <Stepper
        key={name}
        label={t(countLabel(name, action))}
        value={value}
        shown={String(value)}
        min={range.min}
        {...(max === undefined ? {} : { max })}
        onChange={(changed) =>
          onChange({ ...counts, [option]: { ...counts[option], [name]: changed } })
        }
      />,
    ];
  });
}

/**
 * The most count `name` may be raised to: its own limit, and where the counts share a total
 * (`ChoiceView.countsAtMost`: damage and horror divided as the investigator wishes) what the
 * other counts leave of it, so the dialog never offers an answer the engine refuses.
 */
function maxWithin(
  own: number | undefined,
  atMost: number | undefined,
  counts: Counts[string],
  name: CountName,
): number | undefined {
  if (atMost === undefined) return own;
  const others = sum(NAMED_AMOUNTS.map((other) => (other === name ? 0 : (counts[other] ?? 0))));
  return Math.min(own ?? Infinity, atMost - others);
}

/**
 * The i18n key naming a count: a skill test's `amount` by the action it belongs to (clues an
 * investigation discovers, damage a fight deals), a plain count otherwise.
 */
function countLabel(name: CountName, action: DecisionView['action']): string {
  if (name !== 'amount') return `decision.count.${name}`;
  switch (action) {
    case 'investigate':
      return 'decision.count.clues';
    case 'fight':
      return 'decision.count.dealt';
    case 'evade':
    case undefined:
      return 'decision.count.amount';
    default:
      return assertNever(action);
  }
}
