import { assertNever, unique } from '@arkham/util';
import { type EngineContext } from '../cards';
import { cardsWithActiveAbilities } from '../doom';
import type { InstanceId, InvestigatorId } from '../ids';
import { findInvestigator } from '../investigators';
import { cardsInZone, cardsWhoseLocationIs, currentCardIds } from '../lookup';
import type { ChaosToken, GameState, TokenKind } from '../state';
import { type ListenerScope, type WindowEvent } from './types';

/**
 * A window an event opened for one card: the event (`window`), how the card hears it (`scope`,
 * matched against its abilities' `TimingWindow.of`), the card the event is about (`subjectId`,
 * which a window's `filter` checks) and the investigator it names, if any (the drawer of an
 * encounter card).
 */
export interface OpenedWindow {
  window: WindowEvent;
  scope: ListenerScope;
  cardId: InstanceId;
  subjectId?: InstanceId;
  investigatorId?: InvestigatorId;
  /** The location it names itself, if any (where a defeated enemy was); see `windowLocation`. */
  locationId?: InstanceId;
  /** How much the test that opened it succeeded by, when the answer said (`succeeded`). */
  margin?: number;
  /** The tokens the placement that opened it put on the card, and their kind (`tokensPlaced` on the card itself). */
  placed?: { token: TokenKind; amount: number };
  /** The chaos tokens the test that opened it revealed, when the app drew them (`tested`). */
  revealed?: readonly ChaosToken[];
  /** The card a repetition of a `forEach` ability is for (`thatCard`). */
  thatCardId?: InstanceId;
  /** The tokens the defeated enemy it is about carried as it left play (`EnemyDefeated.carried`). */
  carried?: Partial<Record<TokenKind, number>>;
  /** The clues the discovery that opened it took (`CluesDiscovered.amount`). */
  discovered?: number;
}

/** One event as the windows see it, before it is opened for each listening card (`openFor`). */
export interface Occurrence {
  window: WindowEvent;
  subjectId?: InstanceId;
  investigatorId?: InvestigatorId;
  locationId?: InstanceId;
  margin?: number;
  placed?: { token: TokenKind; amount: number };
  revealed?: readonly ChaosToken[];
  carried?: Partial<Record<TokenKind, number>>;
  discovered?: number;
  /** The card the effect calls "that enemy" (`thatCard`) when it isn't the subject. */
  thatCardId?: InstanceId;
  /** The `self` listeners when more than the subject: a tested card and its attachments. */
  self?: readonly InstanceId[];
}

/** `occurrence` opened for every card each of `scopes` names, scope by scope in that order. */
export function openFor(
  ctx: EngineContext,
  state: GameState,
  occurrence: Occurrence,
  ...scopes: ListenerScope[]
): OpenedWindow[] {
  const {
    window,
    subjectId,
    investigatorId,
    locationId,
    margin,
    placed,
    revealed,
    thatCardId,
    carried,
    discovered,
  } = occurrence;
  const named = {
    ...(subjectId && { subjectId }),
    ...(thatCardId && { thatCardId }),
    ...(investigatorId && { investigatorId }),
    ...(locationId && { locationId }),
    ...(margin === undefined ? {} : { margin }),
    ...(placed === undefined ? {} : { placed }),
    ...(revealed === undefined ? {} : { revealed }),
    ...(carried === undefined ? {} : { carried }),
    ...(discovered === undefined ? {} : { discovered }),
  };
  return scopes.flatMap((scope) =>
    listeners(ctx, state, occurrence, scope).map((cardId) => ({ window, scope, cardId, ...named })),
  );
}

/**
 * The cards that hear `occurrence` in `scope` (`ListenerScope`); also what a skill test's margin
 * question reads (`passMarginMatters`), so it asks only where a window would be heard.
 */
export function listeners(
  ctx: EngineContext,
  state: GameState,
  occurrence: Occurrence,
  scope: ListenerScope,
): InstanceId[] {
  const { subjectId, investigatorId } = occurrence;
  switch (scope) {
    case 'self':
      return [...(occurrence.self ?? (subjectId === undefined ? [] : [subjectId]))];
    case 'yours': {
      if (investigatorId === undefined) return [];
      const here = findInvestigator(state, investigatorId)?.locationId;
      return [
        ...cardsInZone(state, { kind: 'threatArea', investigatorId }),
        ...(here === undefined ? [] : [here]),
      ];
    }
    case 'inPlay':
      return cardsWithActiveAbilities(ctx, state).map((card) => card.id);
    case 'currentActOrAgenda':
      return objectiveCards(state);
    case 'here': {
      const { locationId } = occurrence;
      if (locationId === undefined) return [];
      return cardsWhoseLocationIs(state, locationId).map((card) => card.id);
    }
    default:
      return assertNever(scope);
  }
}

/**
 * The cards whose objectives an event can fulfil: the current agenda, then the current act, a
 * fixed order for the lead's choice between simultaneous forced effects (M1V). Only the current
 * ones, so a used-up act or agenda never fires again, and only face up: one turned to its reverse
 * side as it advances shows none of its front's abilities while that side resolves (unless that
 * side made it act and agenda at once), so A Light in
 * the Fog's agenda 2b, which captures everyone, doesn't advance agenda 2 again by its front's "When
 * an investigator is captured: Advance this agenda".
 */
function objectiveCards(state: GameState): InstanceId[] {
  // One card that is act and agenda at once (`BecomeActAndAgenda`) fulfils its objective once.
  const agendas = currentCardIds(state, 'agenda');
  const acts = currentCardIds(state, 'act');
  // A reverse side that became act and agenda (`BecomeActAndAgenda`) is that card's face now.
  const showsItsFront = (id: InstanceId) =>
    state.cards[id]?.faceUp !== false || (agendas.includes(id) && acts.includes(id));
  return unique([...agendas, ...acts]).filter(showsItsFront);
}
