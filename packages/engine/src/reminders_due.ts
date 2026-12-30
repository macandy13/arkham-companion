import { shallowEqual } from '@arkham/util';
import type { ListenerScope, WindowEvent } from './abilities/types';
import type { OpenedWindow } from './abilities/window_listeners';
import type { EngineContext } from './cards';
import type { Event } from './events';
import { decisionId, type InstanceId, type InvestigatorId, optionId } from './ids';
import { discardPileOf } from './player_cards';
import type { Reminder } from './reminders';
import type { Decider, Decision, DecisionOption, GameState } from './state';
import { isEndingPhase } from './abilities/types';

/**
 * When a reminder comes back to the players (`Reminder.trigger`, MF.20): one of the timing windows
 * card abilities listen to (`WindowEvent`), read relative to what the reminder sits on, as the
 * card's own text reads ("at the end of your turn" in a threat area, "after you enter this
 * location" on a location, "after this enemy attacks" on an enemy). Only the windows the players
 * can pick: those about the round, a phase, a turn, a test, an enemy, a location, clues, doom and
 * the agenda or act.
 */
export type ReminderTrigger = Extract<
  WindowEvent,
  {
    on:
      | 'turnBegins'
      | 'turnEnds'
      | 'phaseEnds'
      | 'roundEnds'
      | 'explored'
      | 'tested'
      | 'succeeded'
      | 'engaged'
      | 'attacked'
      | 'evaded'
      | 'defeated'
      | 'cluesDiscovered'
      | 'entered'
      | 'enteredLocation'
      | 'tokensPlaced'
      | 'advanced';
  }
>;

/** A reminder that comes back, with the trigger it waits for. */
type TriggeredReminder = Reminder & { trigger: ReminderTrigger; text: string };

/**
 * A reminder that came back: the reminder, who answers it (the investigator the window names, or
 * else the one it belongs to, `holderInvestigator`), and whether the event that brought it back also
 * ended it (its own `ends`, or its card leaving play), so this is its last time.
 */
export interface DueReminder {
  readonly reminder: TriggeredReminder;
  readonly investigatorId?: InvestigatorId;
  readonly lastTime: boolean;
}

/** Whether `reminder` waits for a trigger and has words to show when it comes back. */
function isTriggered(reminder: Reminder): reminder is TriggeredReminder {
  return reminder.trigger !== undefined && reminder.text !== undefined;
}

/**
 * The investigator a reminder belongs to: the one it sits on, or the one whose threat area holds
 * its card, whom the card calls "you" (RR "You/Your"). None for the table, a location or an enemy.
 */
function holderInvestigator(state: GameState, on: Reminder['on']): InvestigatorId | undefined {
  if (on === 'table') return undefined;
  if ('investigator' in on) return on.investigator;
  const zone = state.cards[on.card]?.zone;
  return zone?.kind === 'threatArea' ? zone.investigatorId : undefined;
}

/**
 * The windows `event` opens for everyone in play, whatever listens: the round's and a phase's end,
 * and an exploration. `windowsOpenedBy` opens them only for cards with abilities, and a reminder
 * also waits on cards without any.
 */
function windowsForAll(event: Event): { window: WindowEvent; investigatorId?: InvestigatorId }[] {
  switch (event.type) {
    case 'RoundEnded':
      return [{ window: { on: 'roundEnds' } }];
    case 'PhaseChanged':
      return isEndingPhase(event.ended)
        ? [{ window: { on: 'phaseEnds', phase: event.ended } }]
        : [];
    case 'ExplorationEnded':
      return [{ window: { on: 'explored' }, investigatorId: event.investigatorId }];
    default:
      return [];
  }
}

/**
 * The scopes in which a card a reminder sits on hears a window (`hears`). Not `inPlay`, nor
 * `currentActOrAgenda`, which hears other cards' windows for objectives: a reminder of "when doom
 * is placed on this agenda" must not come back for doom placed on an enemy.
 */
const HEARD_BY_A_CARD: readonly ListenerScope[] = ['self', 'yours', 'here'];

/**
 * Whether `opened` is a window `reminder` waits for: the same window, heard by what the reminder
 * sits on. A card hears its own windows and those of its investigator's turn when in a threat area
 * or the location they are at (the abilities' `self`, `yours` and `here` scopes), but not every
 * window of every card in play (`inPlay`) nor another card's windows an objective hears
 * (`currentActOrAgenda`): Frozen in Fear in Roland Banks's threat area comes back
 * at the end of his turn only. An investigator hears the windows that name them, the table every
 * one of them: "at the end of each investigator's turn".
 */
function hears(reminder: TriggeredReminder, opened: OpenedWindow): boolean {
  if (!shallowEqual<WindowEvent>(opened.window, reminder.trigger)) return false;
  const { on } = reminder;
  if (on === 'table') return true;
  if ('investigator' in on) return opened.investigatorId === on.investigator;
  return opened.cardId === on.card && HEARD_BY_A_CARD.includes(opened.scope);
}

/**
 * The reminders that come back with `event` (MF.20), oldest first, of those held `before` it, so a
 * reminder the event ends (an enemy it defeats, "when this enemy is defeated", or the reminder's
 * own end) still comes back once more, its last time: those whose trigger is one of
 * the windows the event opens (`opened`, from `windowsOpenedBy`) and their holder hears (`hears`),
 * and those waiting for the end of the round, a phase or an exploration, which comes for
 * everyone. A reminder comes back once per event, however many cards hear the window.
 */
export function remindersDueWith(
  before: GameState,
  after: GameState,
  event: Event,
  opened: readonly OpenedWindow[],
): DueReminder[] {
  const forAll = windowsForAll(event);
  return (before.meta.reminders ?? []).filter(isTriggered).flatMap((reminder): DueReminder[] => {
    const heard =
      forAll.find(({ window }) => shallowEqual<WindowEvent>(window, reminder.trigger)) ??
      opened.find((window) => hears(reminder, window));
    if (heard === undefined) return [];
    const investigatorId = heard.investigatorId ?? holderInvestigator(before, reminder.on);
    const lastTime = !(after.meta.reminders ?? []).some(({ id }) => id === reminder.id);
    return [{ reminder, ...(investigatorId !== undefined && { investigatorId }), lastTime }];
  });
}

/** The ID of the decision a reminder that came back raises, one at a time per reminder. */
function dueDecisionId(reminder: Reminder) {
  return decisionId(`reminder:${reminder.id}`);
}

/**
 * The question a reminder that came back asks (MF.20): the reminder's words, answered by the
 * investigator the window names, else the one it belongs to (`holderInvestigator`), else the
 * lead, with what happens to it next. Ask again keeps
 * it for the next time, Remove takes it away, and for a card other than a location Discard puts
 * the card on its discard pile (`discardPileOf`), which takes the reminder with it. On its last
 * time (`DueReminder.lastTime`) the reminder is gone already, so it only says Done. `undefined`
 * once something else took it away meanwhile or it already asks, so an event that brings it back
 * twice asks once.
 */
export function reminderDueDecision(
  ctx: EngineContext,
  state: GameState,
  due: DueReminder,
): Decision | undefined {
  const { reminder, investigatorId, lastTime } = due;
  const id = dueDecisionId(reminder);
  if (state.pending.some((pending) => pending.id === id)) return undefined;
  const card = holderCard(state, reminder.on);
  const kept = state.meta.reminders?.some(({ id: reminded }) => reminded === reminder.id) ?? false;
  if (!kept && !lastTime) return undefined;
  const decider: Decider =
    investigatorId === undefined ? { kind: 'lead' } : { kind: 'investigator', investigatorId };
  const options: DecisionOption[] = !kept
    ? [{ id: optionId('done'), label: 'decision.doneByHand', commands: [] }]
    : [
        { id: optionId('again'), label: 'decision.reminderAgain', commands: [] },
        {
          id: optionId('remove'),
          label: 'decision.reminderRemove',
          commands: [{ type: 'RemoveReminder', reminderId: reminder.id }],
        },
        ...(card === undefined || card.zone.kind === 'location'
          ? []
          : [
              {
                id: optionId('discard'),
                label: 'decision.reminderDiscard',
                target: card.id,
                commands: [
                  { type: 'MoveCard' as const, cardId: card.id, to: discardPileOf(ctx, card) },
                ],
              },
            ]),
      ];
  return {
    id,
    kind: 'chooseOption',
    ...(card && { subject: card.id }),
    prompt: reminder.text,
    decider,
    moment: reminder.trigger,
    options,
  };
}

/** The card a reminder sits on, while it is still on the table. */
function holderCard(state: GameState, on: Reminder['on']) {
  if (on === 'table' || !('card' in on)) return undefined;
  const cardId: InstanceId = on.card;
  return state.cards[cardId];
}
