import { cardStats, type EngineContext } from '../cards';
import { doomGatheredOn } from '../doom';
import { FLOOD_LEVELS } from '../flood';
import type {
  EnemyAttackBegan,
  EnemyAttacked,
  EnemyEngaged,
  EnemyEvaded,
  EncounterCardDrawn,
  Event,
} from '../events';
import type { InstanceId, InvestigatorId } from '../ids';
import { investigatorsAt } from '../engagement';
import { cardsInZone, locationOfCard } from '../lookup';
import type { GameState } from '../state';
import { type WindowEvent, isEndingPhase } from './types';
import { type OpenedWindow, openFor } from './window_listeners';
import {
  addedToVictoryDisplay,
  controlTaken,
  enteredLocation,
  enteredPlay,
  isBeneathAct,
  leftPlay,
  leftPlayFrom,
  movedBetweenWindows,
  movedToLocation,
  placedHereWindows,
} from './card_move_windows';
import { skillTestResolvedWindows, testWindows } from './test_windows';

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
    case 'CardFlipped':
      return cardFlippedWindows(ctx, state, event, events);
    case 'LocationCovered':
      return locationCoveredWindows(ctx, state, event);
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
    case 'InvestigatorMoved':
      return investigatorMovedWindows(ctx, state, event);
    case 'TurnEnded': {
      const { investigatorId } = event;
      return openFor(ctx, state, { window: { on: 'turnEnds' }, investigatorId }, 'yours', 'inPlay');
    }
    case 'ExplorationBegan': {
      const { locationId, investigatorId } = event;
      const began = { window: { on: 'explores' }, subjectId: locationId, investigatorId } as const;
      return openFor(ctx, state, began, 'self');
    }
    case 'ExplorationEnded':
      return explorationEndedWindows(ctx, state, event);
    case 'TurnStarted':
      return openFor(
        ctx,
        state,
        { window: { on: 'turnBegins' }, investigatorId: event.investigatorId },
        'yours',
      );
    case 'PhaseChanged': {
      const { ended, phase } = event;
      return [
        ...(isEndingPhase(ended)
          ? openFor(ctx, state, { window: { on: 'phaseEnds', phase: ended } }, 'inPlay')
          : []),
        ...(isEndingPhase(phase)
          ? openFor(ctx, state, { window: { on: 'phaseBegins', phase } }, 'inPlay')
          : []),
      ];
    }
    case 'EnemyEngaged':
    case 'EnemyAttackBegan':
    case 'EnemyAttacked':
    case 'EnemyEvaded':
      return enemyActionWindows(ctx, state, event);
    case 'CluesDiscovered': {
      const { locationId, investigatorId, amount } = event;
      const discovered = {
        window: { on: 'cluesDiscovered' },
        subjectId: locationId,
        locationId,
        investigatorId,
        discovered: amount,
      } as const;
      return openFor(ctx, state, discovered, 'self', 'currentActOrAgenda', 'inPlay');
    }
    case 'SkillTestResolved':
      return skillTestResolvedWindows(ctx, state, event);
    case 'SkillTestEnded': {
      const { action, outcome, subject, investigatorId } = event;
      return testWindows('testEnded', outcome, action).flatMap((window) =>
        openFor(ctx, state, { window, subjectId: subject, investigatorId }, 'self'),
      );
    }
    case 'PhaseStepsChanged': {
      const [step] = event.steps;
      if (step?.id === 'enemiesAttack' && step.stage === 'begun')
        return openFor(ctx, state, { window: { on: 'enemiesAttack' } }, 'inPlay');
      if (step?.id === 'endRound' && step.stage === 'begun')
        return openFor(ctx, state, { window: { on: 'whenRoundEnds' } }, 'inPlay');
      return [];
    }
    case 'RoundEnded':
      return openFor(ctx, state, { window: { on: 'roundEnds' } }, 'inPlay');
    case 'InvestigatorDefeated':
    case 'InvestigatorResigned':
      return leftScenarioWindows(ctx, state, event, events);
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
      return advancedWindows(ctx, state, event);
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
    case 'CurrentCardChanged':
      return currentCardChangedWindows(ctx, state, event);
    case 'TokensChanged':
      return tokensChangedWindows(ctx, state, event);
    case 'EnemySpawnBlocked':
      return enemySpawnBlockedWindows(ctx, state, event);
    case 'EnemyDefeated':
      return enemyDefeatedWindows(ctx, state, event);
    case 'FloodLevelChanged': {
      const { locationId, from, to } = event;
      const change = FLOOD_LEVELS.indexOf(to) > FLOOD_LEVELS.indexOf(from) ? 'raised' : 'lowered';
      const changed = {
        window: { on: 'floodChanged', change },
        subjectId: locationId,
        locationId,
      } as const;
      return openFor(ctx, state, changed, 'inPlay', 'currentActOrAgenda');
    }
    case 'InvestigatorCaptured': {
      const { investigatorId } = event;
      return openFor(
        ctx,
        state,
        { window: { on: 'captured' }, investigatorId },
        'currentActOrAgenda',
      );
    }
    default:
      return [];
  }
}

/** The windows `CardFlipped` opens (`windowsOpenedBy`). */
function cardFlippedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'CardFlipped' }>,
  events: readonly Event[],
): OpenedWindow[] {
  if (!event.faceUp) return [];
  const drawn = events.find((e) => e.type === 'EncounterCardDrawn' && e.cardId === event.cardId);
  if (drawn?.type !== 'EncounterCardDrawn') {
    // Turned face up in the encounter discard pile, it is not revealed: a single-sided location an
    // effect discarded face down turns up there on its way into play (`PutLocationIntoPlay.withClues`),
    // and its revelation is what is resolving.
    if (state.cards[event.cardId]?.zone.kind === 'encounterDiscard') return [];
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

/** The windows `LocationCovered` opens (`windowsOpenedBy`). */
function locationCoveredWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'LocationCovered' }>,
): OpenedWindow[] {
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
}

/** The windows `InvestigatorMoved` opens (`windowsOpenedBy`). */
function investigatorMovedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'InvestigatorMoved' }>,
): OpenedWindow[] {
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
  const moved = { window: { on: 'moved' }, subjectId: event.to, investigatorId } as const;
  // A card in the mover's threat area hears the entering and the move as theirs (Totality,
  // Undertow); a swap enters without moving (RR "Switch" and "Swap" Abilities).
  return [
    ...openFor(ctx, state, entered, 'self', 'currentActOrAgenda', 'yours'),
    ...(event.swapped ? [] : openFor(ctx, state, moved, 'yours')),
    ...movedBetweenWindows(ctx, state, event),
    ...engaged,
  ];
}

/** The windows `ExplorationEnded` opens (`windowsOpenedBy`). */
function explorationEndedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'ExplorationEnded' }>,
): OpenedWindow[] {
  const explored = { on: 'explored' } as const;
  const { cardId, investigatorId, from } = event;
  // A card in the explorer's threat area hears it as theirs ("if you did not successfully
  // explore this turn", Voice of the Jungle).
  return [
    ...openFor(
      ctx,
      state,
      { window: explored, subjectId: cardId, investigatorId },
      'inPlay',
      'yours',
    ),
    // A card at the location the exploration began at hears it as done there ("after you
    // successfully explore at attached location", Resentful Wilds). A location found on top of the
    // explorer's own is that same place, still holding its attachments.
    ...openFor(
      ctx,
      state,
      { window: explored, subjectId: cardId, investigatorId, locationId: from ?? cardId },
      'here',
    ),
    ...(from === undefined ? [] : exploredFromWindows(ctx, state, from, investigatorId)),
  ];
}

/** The `exploredFrom` window of the location `from`, once `investigatorId`'s exploration from it is over. */
export function exploredFromWindows(
  ctx: EngineContext,
  state: GameState,
  from: InstanceId,
  investigatorId: InvestigatorId,
): OpenedWindow[] {
  return openFor(
    ctx,
    state,
    { window: { on: 'exploredFrom' }, subjectId: from, investigatorId },
    'self',
  );
}

/** The windows an enemy's engagement, attack or evasion opens (`windowsOpenedBy`). */
function enemyActionWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<
    Event,
    { type: 'EnemyEngaged' | 'EnemyAttackBegan' | 'EnemyAttacked' | 'EnemyEvaded' }
  >,
): OpenedWindow[] {
  const on = ENEMY_WINDOWS[event.type];
  const { enemyId, investigatorId } = event;
  const opened = openFor(
    ctx,
    state,
    { window: { on }, subjectId: enemyId, investigatorId },
    'self',
  );
  opened.push(
    ...narrowerEnemyWindows(event).flatMap((window) =>
      openFor(ctx, state, { window, subjectId: enemyId, investigatorId }, 'self'),
    ),
  );
  const enemy = state.cards[enemyId];
  const locationId = enemy && locationOfCard(state, enemy);
  if (event.type === 'EnemyEvaded' && locationId !== undefined)
    opened.push(...defeatedOrEvaded(ctx, state, enemyId, locationId, investigatorId));
  return opened;
}

/** The windows an investigator's defeat or resignation opens (`windowsOpenedBy`). */
function leftScenarioWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'InvestigatorDefeated' | 'InvestigatorResigned' }>,
  events: readonly Event[],
): OpenedWindow[] {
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

/** The windows an agenda or act advancing opens (`windowsOpenedBy`). */
function advancedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'AgendaAdvanced' | 'ActAdvanced' }>,
): OpenedWindow[] {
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
}

/** The windows `CurrentCardChanged` opens (`windowsOpenedBy`). */
function currentCardChangedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'CurrentCardChanged' }>,
): OpenedWindow[] {
  const current =
    event.cardId === undefined
      ? []
      : openFor(ctx, state, { window: { on: 'becameCurrent' }, subjectId: event.cardId }, 'self');
  // The doom gathers on Azathoth as the last agenda goes on: its "10 or more doom" is checked
  // then, not only at the next doom placed.
  const gatheredOn = event.deck === 'agenda' ? doomGatheredOn(ctx, state) : undefined;
  if (gatheredOn === undefined) return current;
  const window = { on: 'tokensPlaced', token: 'doom' } as const;
  return [...current, ...openFor(ctx, state, { window, subjectId: gatheredOn.id }, 'self')];
}

/** The windows `TokensChanged` opens (`windowsOpenedBy`). */
function tokensChangedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'TokensChanged' }>,
): OpenedWindow[] {
  if (event.delta <= 0) return [];
  const window = { on: 'tokensPlaced', token: event.token } as const;
  const onCard = 'cardId' in event ? event.cardId : undefined;
  // A card counts the tokens placed on it. Investigators have no abilities of their own, but
  // the clues they gain count towards an act they must advance as soon as they hold its clues
  // ("they must immediately spend them and advance"). The current agenda and act also hear
  // tokens placed on another card, for an objective on that card ("If there are 1
  // [per_investigator] clues on Henry Deveau", `whenTokensOn`), and every card in play for a
  // forced ability about it ("after a pillar token is placed on the Mouth of K'n-yan",
  // `afterTokensPlacedOn`). The `in` test narrows the event.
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
          ...openFor(
            ctx,
            state,
            { window, subjectId: event.cardId },
            'currentActOrAgenda',
            'inPlay',
          ),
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

/** The windows `EnemySpawnBlocked` opens (`windowsOpenedBy`). */
function enemySpawnBlockedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'EnemySpawnBlocked' }>,
): OpenedWindow[] {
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

/** The windows `EnemyDefeated` opens (`windowsOpenedBy`). */
function enemyDefeatedWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<Event, { type: 'EnemyDefeated' }>,
): OpenedWindow[] {
  const { enemyId, locationId, by, carried } = event;
  // The enemy's own ability, then those of the cards where it was defeated (Billy Cooper),
  // before the objectives: a fixed stand-in, as the rules let the lead order simultaneous
  // forced effects (M1V).
  return [
    ...openFor(
      ctx,
      state,
      {
        window: { on: 'defeated' },
        subjectId: enemyId,
        locationId,
        ...(by && { investigatorId: by }),
        ...(carried && { carried }),
      },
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

/** The `drawResolved` windows of the drawn card `drawn`, once its whole draw is over. */
export function drawResolvedWindows(
  ctx: EngineContext,
  state: GameState,
  { cardId, investigatorId }: EncounterCardDrawn,
): OpenedWindow[] {
  const window = { on: 'drawResolved' } as const;
  return openFor(ctx, state, { window, subjectId: cardId, investigatorId }, 'self', 'yours');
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
 * The windows an attack or evasion opens besides its plain one, for the abilities that ask for more:
 * an attack that dealt damage, an attack of opportunity, an evasion by a passed test.
 */
function narrowerEnemyWindows(
  event: EnemyEngaged | EnemyAttackBegan | EnemyAttacked | EnemyEvaded,
): WindowEvent[] {
  if (event.type === 'EnemyAttacked')
    return [
      ...(event.damaged ? [{ on: 'attacked', damaged: true } as const] : []),
      ...(event.opportunity ? [{ on: 'attacked', opportunity: true } as const] : []),
    ];
  return event.type === 'EnemyEvaded' && event.successful
    ? [{ on: 'evaded', successful: true }]
    : [];
}

/** The window each enemy event opens for the enemy. */
const ENEMY_WINDOWS = {
  EnemyEngaged: 'engaged',
  EnemyAttackBegan: 'attacks',
  EnemyAttacked: 'attacked',
  EnemyEvaded: 'evaded',
} as const;

/** An investigator leaving the scenario, defeated or resigned. */
function isElimination(event: Event): boolean {
  return event.type === 'InvestigatorDefeated' || event.type === 'InvestigatorResigned';
}
