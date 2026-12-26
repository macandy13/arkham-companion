import { shallowEqual } from '@arkham/util';
import type { WindowEvent } from './abilities/types';
import type { OpenedWindow } from './abilities/windows';
import type { EngineContext } from './cards';
import type { Event } from './events';
import { decisionId, type InstanceId, type InvestigatorId } from './ids';
import { isInPlay } from './doom';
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

/** A reminder that came back: the reminder and who the window names, who answers it. */
export interface DueReminder {
  readonly reminder: TriggeredReminder;
  readonly investigatorId?: InvestigatorId;
}

/**
 * The windows `event` opens for everyone in play, whatever listens: the round's and a phase's end,
 * and an exploration. `windowsOpenedBy` opens them only for cards with abilities, and a reminder
 * also waits on cards without any.
 */
function windowsForAll(event: Event): WindowEvent[] {
  switch (event.type) {
    case 'RoundEnded':
      return [{ on: 'roundEnds' }];
    case 'PhaseChanged':
      return isEndingPhase(event.ended) ? [{ on: 'phaseEnds', phase: event.ended }] : [];
    case 'ExplorationEnded':
      return [{ on: 'explored' }];
    default:
      return [];
  }
}

/**
 * Whether `opened` is a window `reminder` waits for: the same window, heard by what the reminder
 * sits on. A card hears its own windows and those of its investigator's turn when in a threat area
 * or the location they are at (the abilities' `self`, `yours` and `here` scopes), but not every
 * window of every card in play (`inPlay`): Frozen in Fear in Roland Banks's threat area comes back
 * at the end of his turn only. An investigator hears the windows that name them, the table every
 * one of them: "at the end of each investigator's turn".
 */
function hears(reminder: TriggeredReminder, opened: OpenedWindow): boolean {
  if (!shallowEqual<WindowEvent>(opened.window, reminder.trigger)) return false;
  const { on } = reminder;
  if (on === 'table') return true;
  if ('investigator' in on) return opened.investigatorId === on.investigator;
  return opened.cardId === on.card && opened.scope !== 'inPlay';
}

/**
 * The reminders that come back with `event` (MF.20), oldest first, of those held `before` it, so a
 * reminder on an enemy the event defeats still comes back ("when this enemy is defeated"): those whose trigger is one of
 * the windows the event opens (`opened`, from `windowsOpenedBy`) and their holder hears (`hears`),
 * and those waiting for the end of the round, a phase or an exploration, which comes for
 * everyone. A reminder comes back once per event, however many cards hear the window.
 */
export function remindersDueWith(
  before: GameState,
  event: Event,
  opened: readonly OpenedWindow[],
): DueReminder[] {
  const forAll = windowsForAll(event);
  return (before.meta.reminders ?? []).flatMap((reminder): DueReminder[] => {
    if (reminder.trigger === undefined || reminder.text === undefined) return [];
    const triggered = reminder as TriggeredReminder;
    if (forAll.some((window) => shallowEqual<WindowEvent>(window, triggered.trigger)))
      return [{ reminder: triggered }];
    const heard = opened.find((window) => hears(triggered, window));
    if (heard === undefined) return [];
    return [
      {
        reminder: triggered,
        ...(heard.investigatorId !== undefined && { investigatorId: heard.investigatorId }),
      },
    ];
  });
}

/** The ID of the decision a reminder that came back raises, one at a time per reminder. */
function dueDecisionId(reminder: Reminder) {
  return decisionId(`reminder:${reminder.id}`);
}

/**
 * The question a reminder that came back asks (MF.20): the reminder's words, answered by the
 * investigator the window names or else the lead, with what happens to it next. Ask again keeps
 * it for the next time, Remove takes it away, and for a card other than a location Discard puts
 * the card on its discard pile (`discardPileOf`), which takes the reminder with it. A reminder
 * whose card left play with the event (a defeated enemy) went with it, so it only says Done.
 * `undefined` once the reminder is gone otherwise or already asks, so an event that brings it
 * back twice asks once.
 */
export function reminderDueDecision(
  ctx: EngineContext,
  state: GameState,
  due: DueReminder,
): Decision | undefined {
  const { reminder, investigatorId } = due;
  const id = dueDecisionId(reminder);
  if (state.pending.some((pending) => pending.id === id)) return undefined;
  const card = holderCard(state, reminder.on);
  const kept = state.meta.reminders?.some(({ id: reminded }) => reminded === reminder.id) ?? false;
  const leftPlay = card !== undefined && !isInPlay(state, card);
  if (!kept && !leftPlay) return undefined;
  const decider: Decider =
    investigatorId === undefined ? { kind: 'lead' } : { kind: 'investigator', investigatorId };
  const options: DecisionOption[] = leftPlay
    ? [{ id: 'done', label: 'decision.doneByHand', commands: [] }]
    : [
        { id: 'again', label: 'decision.reminderAgain', commands: [] },
        {
          id: 'remove',
          label: 'decision.reminderRemove',
          commands: [{ type: 'RemoveReminder', reminderId: reminder.id }],
        },
        ...(card === undefined || card.zone.kind === 'location'
          ? []
          : [
              {
                id: 'discard',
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
    options,
  };
}

/** The card a reminder sits on, while it is still on the table. */
function holderCard(state: GameState, on: Reminder['on']) {
  if (on === 'table' || !('card' in on)) return undefined;
  const cardId: InstanceId = on.card;
  return state.cards[cardId];
}
