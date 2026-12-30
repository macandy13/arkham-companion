import { assertNever, unique } from '@arkham/util';
import { cardStats, type EngineContext } from '../cards';
import { cardsWithActiveAbilities, doomGatheredOn, isInPlay } from '../doom';
import type {
  EnemyAttackBegan,
  EnemyAttacked,
  EnemyEngaged,
  EnemyEvaded,
  CardMoved,
  EncounterCardDrawn,
  Event,
  InvestigatorMoved,
  SkillTestResolved,
  TokensChanged,
} from '../events';
import type { InstanceId, InvestigatorId } from '../ids';
import { investigatorsAt } from '../engagement';
import { findInvestigator } from '../investigators';
import { cardsInZone, cardsWhoseLocationIs, currentCardIds, locationOfCard } from '../lookup';
import type {
  CardInstance,
  ChaosToken,
  Decision,
  GameState,
  SkillTestOutcome,
  TestedAction,
  TokenKind,
} from '../state';
import type { Zone } from '../zone';
import { type ListenerScope, type WindowEvent, isEndingPhase } from './types';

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
}

/** One event as the windows see it, before it is opened for each listening card (`openFor`). */
interface Occurrence {
  window: WindowEvent;
  subjectId?: InstanceId;
  investigatorId?: InvestigatorId;
  locationId?: InstanceId;
  margin?: number;
  placed?: { token: TokenKind; amount: number };
  revealed?: readonly ChaosToken[];
  /** The card the effect calls "that enemy" (`thatCard`) when it isn't the subject. */
  thatCardId?: InstanceId;
  /** The `self` listeners when more than the subject: a tested card and its attachments. */
  self?: readonly InstanceId[];
}

/** `occurrence` opened for every card each of `scopes` names, scope by scope in that order. */
function openFor(
  ctx: EngineContext,
  state: GameState,
  occurrence: Occurrence,
  ...scopes: ListenerScope[]
): OpenedWindow[] {
  const { window, subjectId, investigatorId, locationId, margin, placed, revealed, thatCardId } =
    occurrence;
  const named = {
    ...(subjectId && { subjectId }),
    ...(thatCardId && { thatCardId }),
    ...(investigatorId && { investigatorId }),
    ...(locationId && { locationId }),
    ...(margin === undefined ? {} : { margin }),
    ...(placed === undefined ? {} : { placed }),
    ...(revealed === undefined ? {} : { revealed }),
  };
  return scopes.flatMap((scope) =>
    listeners(ctx, state, occurrence, scope).map((cardId) => ({ window, scope, cardId, ...named })),
  );
}

/** The cards that hear `occurrence` in `scope` (`ListenerScope`). */
function listeners(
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
 * The `enteredPlay` window of a card `moved` from out of play into play, for it and the cards
 * attached to it, which come into play with it, naming the investigator who put it there
 * (`CardMoved.by`, the drawer of a spawning enemy); nothing for any other move.
 */
function enteredPlay(ctx: EngineContext, state: GameState, moved: CardMoved): OpenedWindow[] {
  const card = state.cards[moved.cardId];
  if (card === undefined || !isInPlay(state, card)) return [];
  if (isInPlay(state, { ...card, zone: moved.from })) return [];
  const self = [card.id, ...cardsInZone(state, { kind: 'attachedTo', hostId: card.id })];
  return openFor(
    ctx,
    state,
    { window: { on: 'enteredPlay' }, subjectId: card.id, investigatorId: moved.by, self },
    'self',
  );
}

/**
 * The `controlTaken` window of a card `moved` into an investigator's play area, for the card and the current agenda and act, naming that investigator; nothing for any
 * other move.
 */
function controlTaken(ctx: EngineContext, state: GameState, moved: CardMoved): OpenedWindow[] {
  if (moved.to.kind !== 'playArea') return [];
  const { investigatorId } = moved.to;
  return openFor(
    ctx,
    state,
    { window: { on: 'controlTaken' }, subjectId: moved.cardId, investigatorId },
    'currentActOrAgenda',
  );
}

/**
 * The `leftPlay` window of a card `moved` from in play to out of play; nothing for a move within
 * play or outside it.
 */
function leftPlay(ctx: EngineContext, state: GameState, moved: CardMoved): OpenedWindow[] {
  const card = state.cards[moved.cardId];
  if (card === undefined || isInPlay(state, card)) return [];
  const before = { ...card, zone: moved.from };
  if (!isInPlay(state, before)) return [];
  return leftPlayFrom(ctx, state, card.id, locationOfCard(state, before));
}

/**
 * The `leftPlay` window of the card `cardId`, for the cards at `locationId`, which it left play
 * from (`here`, if it was at one), then for the current agenda and act.
 */
function leftPlayFrom(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  locationId: InstanceId | undefined,
): OpenedWindow[] {
  const left = { window: { on: 'leftPlay' }, subjectId: cardId } as const;
  return [
    ...(locationId === undefined ? [] : openFor(ctx, state, { ...left, locationId }, 'here')),
    ...openFor(ctx, state, left, 'currentActOrAgenda'),
  ];
}

/**
 * The `enteredLocation` window of a card `moved` to a location it was not at, from another one or
 * from out of play; nothing for a location card or a move that keeps it where it was.
 */
function movedToLocation(ctx: EngineContext, state: GameState, moved: CardMoved): OpenedWindow[] {
  const card = state.cards[moved.cardId];
  if (card === undefined || card.zone.kind === 'location' || !isInPlay(state, card)) return [];
  const to = locationOfCard(state, card);
  if (to === undefined) return [];
  const before = { ...card, zone: moved.from };
  const from = isInPlay(state, before) ? locationOfCard(state, before) : undefined;
  return from === to ? [] : enteredLocation(ctx, state, card.id, to);
}

/** The `enteredLocation` window of the card `cardId`, which came to `locationId`. */
function enteredLocation(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  locationId: InstanceId,
): OpenedWindow[] {
  return openFor(
    ctx,
    state,
    { window: { on: 'enteredLocation' }, subjectId: cardId, locationId },
    'self',
  );
}

/**
 * The `revealed` window of the card turned face up, naming who drew it when it was drawn, or who
 * entered it when a location was revealed by their move. A revealed location is heard by every
 * card in play too, naming it as the window's location ("After a location is revealed", The Pit
 * of Despair's act 2, The Escape).
 */
function revealed(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  investigatorId?: InvestigatorId,
) {
  const card = state.cards[cardId];
  const location = card !== undefined && cardStats(ctx.cards, card.code).typeCode === 'location';
  const window = { on: 'revealed' } as const;
  return [
    ...openFor(ctx, state, { window, subjectId: cardId, investigatorId }, 'self'),
    // Only the other cards' window names the location, so the card's own "it" stays as it was.
    ...(location
      ? openFor(
          ctx,
          state,
          { window, subjectId: cardId, investigatorId, locationId: cardId },
          'inPlay',
        )
      : []),
  ];
}

/**
 * The windows `event` opens; `state` is the state right after it. `events`
 * is the whole batch it belongs to: a drawn card is turned face up in the
 * same batch as its `EncounterCardDrawn`, which is the only record of who
 * drew it.
 */
export function windowsOpenedBy(
  ctx: EngineContext,
  state: GameState,
  event: Event,
  events: readonly Event[],
): OpenedWindow[] {
  switch (event.type) {
    case 'CardFlipped': {
      if (!event.faceUp) return [];
      const drawn = events.find(
        (e) => e.type === 'EncounterCardDrawn' && e.cardId === event.cardId,
      );
      if (drawn?.type !== 'EncounterCardDrawn') {
        // A location turned face up as an investigator enters it is revealed by them ("After you
        // reveal Field of Graves: Test [willpower] (4)", RR "Locations").
        const entered = events.find((e) => e.type === 'InvestigatorMoved' && e.to === event.cardId);
        return revealed(
          ctx,
          state,
          event.cardId,
          entered?.type === 'InvestigatorMoved' ? entered.investigatorId : undefined,
        );
      }
      // A treachery's revelation waits for the players' answer (`RevelationResolved`).
      if (drawn.asksRevelation) return [];
      return revealed(ctx, state, event.cardId, drawn.investigatorId);
    }
    case 'LocationCovered':
      // The location on top enters play; what was at the covered one was already in play.
      return openFor(
        ctx,
        state,
        {
          window: { on: 'enteredPlay' },
          subjectId: event.locationId,
          investigatorId: event.explorer,
          self: [event.locationId],
        },
        'self',
      );
    case 'EncounterCardDrawn': {
      if (event.fromEncounterDeck !== true) return [];
      const { cardId, investigatorId } = event;
      const drawn = {
        window: { on: 'drawn' },
        subjectId: cardId,
        thatCardId: cardId,
        investigatorId,
      } as const;
      return openFor(ctx, state, drawn, 'currentActOrAgenda');
    }
    case 'RevelationResolved':
      // A cancelled revelation (Ward of Protection) resolves none of the card's revealed abilities.
      if (event.cancelled) return [];
      return revealed(ctx, state, event.cardId, event.investigatorId);
    case 'InvestigatorMoved': {
      if (event.from === undefined) return [];
      const { investigatorId } = event;
      const entered = { window: { on: 'entered' }, subjectId: event.to, investigatorId } as const;
      // An engaged enemy is at its investigator's location, so it enters the new one with them.
      const engaged = cardsInZone(state, { kind: 'engaged', investigatorId }).flatMap((cardId) =>
        enteredLocation(ctx, state, cardId, event.to),
      );
      // The locations' "after you move from … to …" come before the abilities of the enemies moved
      // along: the lead orders simultaneous forced effects (RR "Priority of Simultaneous
      // Resolution") and would take A Pocket in Time's damage per clue before an engaged Temporal
      // Devourer adds a clue to the location entered.
      return [
        ...openFor(ctx, state, entered, 'self', 'currentActOrAgenda'),
        ...movedBetweenWindows(ctx, state, event),
        ...engaged,
      ];
    }
    case 'TurnEnded': {
      const { investigatorId } = event;
      return openFor(ctx, state, { window: { on: 'turnEnds' }, investigatorId }, 'yours', 'inPlay');
    }
    case 'ExplorationEnded': {
      const explored = { on: 'explored' } as const;
      const { cardId, investigatorId } = event;
      // A card in the explorer's threat area hears it as theirs ("if you did not successfully
      // explore this turn", Voice of the Jungle).
      return openFor(
        ctx,
        state,
        { window: explored, subjectId: cardId, investigatorId },
        'inPlay',
        'yours',
      );
    }
    case 'TurnStarted':
      return openFor(
        ctx,
        state,
        { window: { on: 'turnBegins' }, investigatorId: event.investigatorId },
        'yours',
      );
    case 'PhaseChanged': {
      const phase = event.ended;
      if (!isEndingPhase(phase)) return [];
      return openFor(ctx, state, { window: { on: 'phaseEnds', phase } }, 'inPlay');
    }
    case 'EnemyEngaged':
    case 'EnemyAttackBegan':
    case 'EnemyAttacked':
    case 'EnemyEvaded': {
      const on = ENEMY_WINDOWS[event.type];
      const { enemyId, investigatorId } = event;
      const opened = openFor(
        ctx,
        state,
        { window: { on }, subjectId: enemyId, investigatorId },
        'self',
      );
      const narrower = narrowerEnemyWindow(event);
      if (narrower !== undefined)
        opened.push(
          ...openFor(ctx, state, { window: narrower, subjectId: enemyId, investigatorId }, 'self'),
        );
      const enemy = state.cards[enemyId];
      const locationId = enemy && locationOfCard(state, enemy);
      if (event.type === 'EnemyEvaded' && locationId !== undefined)
        opened.push(...defeatedOrEvaded(ctx, state, enemyId, locationId, investigatorId));
      return opened;
    }
    case 'CluesDiscovered': {
      const { locationId, investigatorId } = event;
      const discovered = {
        window: { on: 'cluesDiscovered' },
        subjectId: locationId,
        locationId,
        investigatorId,
      } as const;
      return openFor(ctx, state, discovered, 'self', 'currentActOrAgenda', 'inPlay');
    }
    case 'SkillTestResolved': {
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
    case 'SkillTestEnded': {
      const { action, outcome, subject, investigatorId } = event;
      return testWindows('testEnded', outcome, action).flatMap((window) =>
        openFor(ctx, state, { window, subjectId: subject, investigatorId }, 'self'),
      );
    }
    case 'RoundEnded':
      return openFor(ctx, state, { window: { on: 'roundEnds' } }, 'inPlay');
    case 'InvestigatorDefeated':
    case 'InvestigatorResigned': {
      // Investigators one effect eliminates together ("each investigator is defeated") leave at
      // one timing point, so the objectives on who is left are checked once, after the last.
      if (events.filter(isElimination).at(-1) !== event) return [];
      const { investigatorId } = event;
      return openFor(
        ctx,
        state,
        { window: { on: 'eliminated' }, investigatorId },
        'currentActOrAgenda',
      );
    }
    case 'HauntedResolved': {
      const { locationId, investigatorId } = event;
      return openFor(
        ctx,
        state,
        { window: { on: 'haunted' }, subjectId: locationId, investigatorId },
        'self',
      );
    }
    case 'AgendaAdvanced':
    case 'ActAdvanced':
      return openFor(
        ctx,
        state,
        {
          window: { on: 'advanced' },
          subjectId: event.cardId,
          investigatorId: event.investigatorId,
        },
        // "When the agenda advances" on another card starts before the advance takes effect
        // (RR "When"), so before the advancing card's reverse side.
        'inPlay',
        'self',
      );
    case 'CardMoved':
      if (event.to.kind === 'victoryDisplay' || isBeneathAct(state, event.to))
        return [...leftPlay(ctx, state, event), ...addedToVictoryDisplay(ctx, state, event.cardId)];
      return [
        ...leftPlay(ctx, state, event),
        ...enteredPlay(ctx, state, event),
        ...movedToLocation(ctx, state, event),
        ...controlTaken(ctx, state, event),
      ];
    case 'ReminderAdded':
      return event.reminder.on === 'table' && event.reminder.textIsKey === true
        ? openFor(ctx, state, { window: { on: 'remembered' } }, 'currentActOrAgenda')
        : [];
    case 'CurrentCardChanged': {
      const current =
        event.cardId === undefined
          ? []
          : openFor(
              ctx,
              state,
              { window: { on: 'becameCurrent' }, subjectId: event.cardId },
              'self',
            );
      // The doom gathers on Azathoth as the last agenda goes on: its "10 or more doom" is checked
      // then, not only at the next doom placed.
      const gatheredOn = event.deck === 'agenda' ? doomGatheredOn(ctx, state) : undefined;
      if (gatheredOn === undefined) return current;
      const window = { on: 'tokensPlaced', token: 'doom' } as const;
      return [...current, ...openFor(ctx, state, { window, subjectId: gatheredOn.id }, 'self')];
    }
    case 'TokensChanged': {
      if (event.delta <= 0) return [];
      const window = { on: 'tokensPlaced', token: event.token } as const;
      const onCard = 'cardId' in event ? event.cardId : undefined;
      // A card counts the tokens placed on it. Investigators have no abilities of their own, but
      // the clues they gain count towards an act they must advance as soon as they hold its clues
      // ("they must immediately spend them and advance"). The current agenda and act also hear
      // tokens placed on another card, for an objective on that card ("If there are 1
      // [per_investigator] clues on Henry Deveau", `whenTokensOn`). The `in` test narrows the event.
      const placed =
        'cardId' in event
          ? [
              ...openFor(
                ctx,
                state,
                {
                  window,
                  subjectId: event.cardId,
                  placed: { token: event.token, amount: event.delta },
                },
                'self',
              ),
              ...openFor(ctx, state, { window, subjectId: event.cardId }, 'currentActOrAgenda'),
              ...placedHereWindows(ctx, state, event),
            ]
          : event.token === 'clue'
            ? openFor(
                ctx,
                state,
                { window, investigatorId: event.investigatorId },
                'currentActOrAgenda',
              )
            : [];
      // "All doom in play is considered to be on Azathoth": doom placed anywhere is placed on it.
      const gatheredOn = event.token === 'doom' ? doomGatheredOn(ctx, state) : undefined;
      if (gatheredOn === undefined || gatheredOn.id === onCard) return placed;
      return [...placed, ...openFor(ctx, state, { window, subjectId: gatheredOn.id }, 'self')];
    }
    case 'EnemySpawnBlocked': {
      const { enemyId, locationId, investigatorId } = event;
      if (locationId === undefined) {
        const noneEmpty = {
          window: { on: 'noEmptyLocation' },
          thatCardId: enemyId,
          ...(investigatorId && { investigatorId }),
        } as const;
        return openFor(ctx, state, noneEmpty, 'inPlay');
      }
      const blocked = {
        window: { on: 'spawnBlocked' },
        subjectId: locationId,
        locationId,
        thatCardId: enemyId,
        ...(investigatorId && { investigatorId }),
      } as const;
      return openFor(ctx, state, blocked, 'inPlay');
    }
    case 'EnemyDefeated': {
      const { enemyId, locationId } = event;
      // The enemy's own ability, then those of the cards where it was defeated (Billy Cooper),
      // before the objectives: a fixed stand-in, as the rules let the lead order simultaneous
      // forced effects (M1V).
      return [
        ...openFor(
          ctx,
          state,
          { window: { on: 'defeated' }, subjectId: enemyId, locationId },
          'self',
          'here',
          'currentActOrAgenda',
        ),
        ...(event.by === undefined
          ? investigatorsAt(state, locationId).map(({ id }) => id)
          : [event.by]
        ).flatMap((by) => defeatedOrEvaded(ctx, state, enemyId, locationId, by)),
        ...leftPlayFrom(ctx, state, enemyId, locationId),
        ...(event.to.kind === 'victoryDisplay' ? addedToVictoryDisplay(ctx, state, enemyId) : []),
      ];
    }
    default:
      return [];
  }
}

/** The `drawResolved` windows of the drawn card `drawn`, once its whole draw is over. */
export function drawResolvedWindows(
  ctx: EngineContext,
  state: GameState,
  { cardId, investigatorId }: EncounterCardDrawn,
): OpenedWindow[] {
  const window = { on: 'drawResolved' } as const;
  return openFor(ctx, state, { window, subjectId: cardId, investigatorId }, 'yours');
}

/** The `defeatedOrEvaded` window of an enemy at `locationId` for the cards there, naming `by`. */
function defeatedOrEvaded(
  ctx: EngineContext,
  state: GameState,
  enemyId: InstanceId,
  locationId: InstanceId,
  by: InvestigatorId,
): OpenedWindow[] {
  return openFor(
    ctx,
    state,
    {
      window: { on: 'defeatedOrEvaded' },
      subjectId: enemyId,
      locationId,
      investigatorId: by,
    },
    'here',
  );
}

/**
 * The `tested` or `testEnded` windows of a test: one for any test and one more for the basic
 * action it belongs to, as `succeededWindows` does, so "after you fail this test" hears a card's
 * own test and "after you fail to evade it" only the evade action's.
 */
function testWindows(
  on: 'tested' | 'testEnded',
  outcome: SkillTestOutcome,
  action: TestedAction | undefined,
): WindowEvent[] {
  return [{ on, outcome }, ...(action === undefined ? [] : [{ on, action, outcome }])];
}

/**
 * The `succeeded` windows of a passed test, for the cards at its location (`testLocation`): one
 * for any test and one more for the basic action it belongs to.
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
 * The `tokensPlaced` window for the cards at the location of the card the tokens went on ("after
 * doom is placed on a [[Cultist]] enemy at [this location]"), which binds that card as `thatCard`.
 * None for tokens an ability placed in addition (`TokensChanged.additional`), so "place 1
 * additional doom on that enemy" is not heard as a placement of its own.
 */
function placedHereWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<TokensChanged, { cardId: InstanceId }>,
): OpenedWindow[] {
  const card = state.cards[event.cardId];
  const locationId = card === undefined ? undefined : locationOfCard(state, card);
  if (event.additional || locationId === undefined) return [];
  return openFor(
    ctx,
    state,
    {
      window: { on: 'tokensPlaced', token: event.token },
      subjectId: event.cardId,
      thatCardId: event.cardId,
      locationId,
    },
    'here',
  );
}

/**
 * The `movedBetween` windows of a move: one for the location left, about the destination, and one
 * for the destination, about the location left ("from [this] to an [[Otherworld]] location, or
 * vice versa"). None for an Explore's move onto the location it found.
 */
function movedBetweenWindows(
  ctx: EngineContext,
  state: GameState,
  event: InvestigatorMoved,
): OpenedWindow[] {
  const { from, to, investigatorId } = event;
  if (from === undefined || from === to || event.explored) return [];
  const pairs = [
    { listener: from, other: to },
    { listener: to, other: from },
  ];
  return pairs.flatMap(({ listener, other }) =>
    openFor(
      ctx,
      state,
      {
        window: { on: 'movedBetween' },
        subjectId: other,
        thatCardId: other,
        investigatorId,
        self: [listener],
      },
      'self',
    ),
  );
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
 * Whether how much the skill test `decision` passes by matters to a card: one at its location has
 * a `succeeded` ability with a `margin` condition (Margaret Liu's "by 2 or more"), or the card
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
  const here = where === undefined ? [] : cardsWhoseLocationIs(state, where);
  const tested =
    decision.subject === undefined
      ? []
      : [
          decision.subject,
          ...cardsInZone(state, { kind: 'attachedTo', hostId: decision.subject }),
        ].flatMap((id) => state.cards[id] ?? []);
  return (
    here.some((card) => hasMarginAbility(ctx, card, 'succeeded')) ||
    tested.some((card) => hasMarginAbility(ctx, card, 'tested'))
  );
}

function hasMarginAbility(
  ctx: EngineContext,
  card: CardInstance,
  on: 'succeeded' | 'tested',
): boolean {
  return (cardStats(ctx.cards, card.code).abilities ?? []).some(
    ({ window, condition }) =>
      window.on === on &&
      (window.on !== 'tested' || window.outcome === 'pass') &&
      condition?.kind === 'margin',
  );
}

/**
 * The window an attack or evasion opens besides its plain one, for the abilities that ask for more:
 * an attack that dealt damage, an evasion by a passed test.
 */
function narrowerEnemyWindow(
  event: EnemyEngaged | EnemyAttackBegan | EnemyAttacked | EnemyEvaded,
): WindowEvent | undefined {
  if (event.type === 'EnemyAttacked' && event.damaged) return { on: 'attacked', damaged: true };
  if (event.type === 'EnemyEvaded' && event.successful) return { on: 'evaded', successful: true };
  return undefined;
}

/** The window each enemy event opens for the enemy. */
const ENEMY_WINDOWS = {
  EnemyEngaged: 'engaged',
  EnemyAttackBegan: 'attacks',
  EnemyAttacked: 'attacked',
  EnemyEvaded: 'evaded',
} as const;

/**
 * The cards whose objectives an event can fulfil: the current agenda, then the current act, a
 * fixed order for the lead's choice between simultaneous forced effects (M1V). Only the current
 * ones, so a used-up act or agenda never fires again.
 */
function objectiveCards(state: GameState): InstanceId[] {
  // One card that is act and agenda at once (`BecomeActAndAgenda`) fulfils its objective once.
  return unique([...currentCardIds(state, 'agenda'), ...currentCardIds(state, 'act')]);
}

/** Whether `zone` is beneath the current act, which some objectives count with the victory display. */
function isBeneathAct(state: GameState, zone: Zone): boolean {
  return zone.kind === 'beneath' && zone.hostId === state.act.current;
}

function addedToVictoryDisplay(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): OpenedWindow[] {
  const added = { window: { on: 'addedToVictoryDisplay' }, subjectId: cardId } as const;
  return openFor(ctx, state, added, 'currentActOrAgenda');
}

/** An investigator leaving the scenario, defeated or resigned. */
function isElimination(event: Event): boolean {
  return event.type === 'InvestigatorDefeated' || event.type === 'InvestigatorResigned';
}
