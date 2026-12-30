import { cardStats, type EngineContext } from '../cards';
import type { Event, SkillTestResolved } from '../events';
import type { InstanceId, InvestigatorId } from '../ids';
import { findInvestigator } from '../investigators';
import { cardsIn, cardsInZone, cardsWhoseLocationIs, locationOfCard } from '../lookup';
import type { CardInstance, Decision, GameState, SkillTestOutcome, TestedAction } from '../state';
import { defaultScope, type ListenerScope, type WindowEvent } from './types';
import { type OpenedWindow, openFor } from './window_listeners';

/** The windows `SkillTestResolved` opens (`windowsOpenedBy`). */
export function skillTestResolvedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'SkillTestResolved' }>,
): OpenedWindow[] {
  const { action, subject, outcome, investigatorId, revealed, margin } = event;
  const aboutAnyTest = [
    ...(outcome === 'pass'
      ? succeededWindows(ctx, state, event)
      : failedWindows(ctx, state, event)),
    ...tokenRevealedWindows(ctx, state, event),
  ];
  if (subject === undefined) return aboutAnyTest;
  const self = [subject, ...cardsInZone(state, { kind: 'attachedTo', hostId: subject })];
  const tested = testWindows('tested', outcome, action).flatMap((window) =>
    openFor(
      ctx,
      state,
      {
        window,
        subjectId: subject,
        investigatorId,
        self,
        ...(revealed && { revealed }),
        // The `margin` condition reads how much a test succeeded by, never a fail margin.
        ...(outcome === 'pass' && margin !== undefined ? { margin } : {}),
      },
      'self',
    ),
  );
  return [...tested, ...aboutAnyTest];
}

/**
 * The `tested` or `testEnded` windows of a test: one for any test and one more for the basic
 * action it belongs to, as `succeededWindows` does, so "after you fail this test" hears a card's
 * own test and "after you fail to evade it" only the evade action's.
 */
export function testWindows(
  on: 'tested' | 'testEnded',
  outcome: SkillTestOutcome,
  action: TestedAction | undefined,
): WindowEvent[] {
  return [{ on, outcome }, ...(action === undefined ? [] : [{ on, action, outcome }])];
}

/**
 * The `succeeded` windows of a passed test, for the cards at its location (`testLocation`) and,
 * with `of: 'yours'`, for the tester's own cards ("After you succeed at a skill test", Cursed
 * Luck in their threat area, which another investigator's test at that location must not fire):
 * one for any test and one more for the basic action it belongs to.
 */
function succeededWindows(
  ctx: EngineContext,
  state: GameState,
  event: SkillTestResolved,
): OpenedWindow[] {
  const { action, subject, investigatorId, margin } = event;
  if (investigatorId === undefined) return [];
  const locationId = testLocation(state, subject, investigatorId);
  if (locationId === undefined) return [];
  const windows: WindowEvent[] = [
    { on: 'succeeded' },
    ...(action === undefined ? [] : [{ on: 'succeeded' as const, action }]),
  ];
  return windows.flatMap((window) =>
    openFor(
      ctx,
      state,
      {
        window,
        investigatorId,
        locationId,
        ...(subject && { subjectId: subject }),
        ...(margin === undefined ? {} : { margin }),
      },
      'here',
      'yours',
    ),
  );
}

/** The `failed` window of a failed test's skill, for the tester's location and threat area. */
function failedWindows(
  ctx: EngineContext,
  state: GameState,
  { skillTest, subject, investigatorId }: SkillTestResolved,
): OpenedWindow[] {
  const window = { on: 'failed', skill: skillTest.skill } as const;
  return openFor(ctx, state, { window, subjectId: subject, investigatorId }, 'yours');
}

/**
 * The `tokenRevealed` windows of a resolved test whose tokens the app drew: for the cards at its
 * location (`testLocation`), then for every card in play ("at any location").
 */
function tokenRevealedWindows(
  ctx: EngineContext,
  state: GameState,
  event: SkillTestResolved,
): OpenedWindow[] {
  const { subject, investigatorId, revealed } = event;
  if (investigatorId === undefined || revealed === undefined || revealed.length === 0) return [];
  const locationId = testLocation(state, subject, investigatorId);
  return openFor(
    ctx,
    state,
    {
      window: { on: 'tokenRevealed' },
      investigatorId,
      revealed,
      ...(locationId && { locationId }),
      ...(subject && { subjectId: subject }),
    },
    'here',
    'inPlay',
  );
}

/**
 * Where a test about `subject` by `investigatorId` takes place, for "at [its] location": the
 * subject's location, or the tester's own for a subject at no location (a revelation).
 */
function testLocation(
  state: GameState,
  subject: InstanceId | undefined,
  investigatorId: InvestigatorId,
): InstanceId | undefined {
  const about = subject === undefined ? undefined : state.cards[subject];
  return (
    (about === undefined ? undefined : locationOfCard(state, about)) ??
    findInvestigator(state, investigatorId)?.locationId
  );
}

/**
 * Whether how much the skill test `decision` passes by matters to a card: one at its location or
 * in the tester's threat area has a `succeeded` ability with a `margin` condition (Margaret Liu's
 * "by 2 or more", Cursed Luck's "by 1 or more"), or the card
 * tested or one attached to it has a passed `tested` one (Grand Chamber's "do not succeed by at
 * least 2"). The answer then says the margin (`DecisionView.asksMargin`), as a threshold counts
 * only with a margin the players confirm.
 */
export function passMarginMatters(
  ctx: EngineContext,
  state: GameState,
  decision: Decision,
): boolean {
  if (decision.decider.kind !== 'investigator') return false;
  const where = testLocation(state, decision.subject, decision.decider.investigatorId);
  const tester = decision.decider.investigatorId;
  const testerAt = findInvestigator(state, tester)?.locationId;
  const here = where === undefined ? [] : cardsWhoseLocationIs(state, where);
  const yours = [
    ...cardsIn(state, { kind: 'threatArea', investigatorId: tester }),
    ...(testerAt === undefined ? [] : [state.cards[testerAt]].flatMap((card) => card ?? [])),
  ];
  const tested =
    decision.subject === undefined
      ? []
      : [
          decision.subject,
          ...cardsInZone(state, { kind: 'attachedTo', hostId: decision.subject }),
        ].flatMap((id) => state.cards[id] ?? []);
  return (
    here.some((card) => hasMarginAbility(ctx, card, 'succeeded', 'here')) ||
    yours.some((card) => hasMarginAbility(ctx, card, 'succeeded', 'yours')) ||
    tested.some((card) => hasMarginAbility(ctx, card, 'tested', 'self'))
  );
}

/** Whether `card` has an ability on `on`, heard in `scope`, that a margin condition limits. */
function hasMarginAbility(
  ctx: EngineContext,
  card: CardInstance,
  on: 'succeeded' | 'tested',
  scope: ListenerScope,
): boolean {
  return (cardStats(ctx.cards, card.code).abilities ?? []).some(
    ({ window, condition }) =>
      window.on === on &&
      (window.of ?? defaultScope(window.on)) === scope &&
      (window.on !== 'tested' || window.outcome === 'pass') &&
      condition?.kind === 'margin',
  );
}
