import { cardStats, type EngineContext } from './cards';
import { type Advance, type DeckNumber, type HoldAgendaAdvance } from './commands';
import type { AgendaAdvanceHeld, DecisionRequested } from './events';
import { cardOptionLabels, confirmOptions, requestDecision } from './decisions';
import { decisionId, type InstanceId, optionId } from './ids';
import { activeInvestigators } from './investigators';
import { sum } from '@arkham/util';
import { currentCardId, currentCards, isBlankedByReminder, locationOfCard } from './lookup';
import { effectiveValue } from './modifiers';
import type { CardInstance, DecisionOption, GameState } from './state';
import { heldTokens } from './tokens';

/**
 * Whether a card is in play, i.e. part of the table that doom is counted on:
 * on a map, at a location, engaged, in a threat area or play area, next to the act or agenda
 * deck, or attached to a card in play. Of each agenda and act deck only the current card is in play. Defined
 * by zone alone because the state stores no card types.
 */
export function isInPlay(state: GameState, card: CardInstance): boolean {
  const zone = card.zone;
  switch (zone.kind) {
    case 'location':
    case 'engaged':
    case 'threatArea':
    case 'playArea':
    case 'nextToDeck':
      return true;
    case 'agendaDeck':
      return currentCardId(state, 'agenda', zone.number) === card.id;
    case 'actDeck':
      return currentCardId(state, 'act', zone.number) === card.id;
    case 'atLocation':
    case 'attachedTo': {
      const host = state.cards[zone.kind === 'atLocation' ? zone.locationId : zone.hostId];
      // Hosting cycles are rejected when cards are placed, so the recursion ends.
      return host !== undefined && isInPlay(state, host);
    }
    default:
      return false;
  }
}

/**
 * Every card in play (`isInPlay`), in card order; `cardsWithActiveAbilities` narrows it for windows.
 * Kept per state: the reducer never changes a state in place, and modifiers, restrictions and
 * every board read ask for it many times over one state.
 */
export function cardsInPlay(state: GameState): readonly CardInstance[] {
  let cards = inPlayByState.get(state);
  if (cards === undefined) {
    cards = Object.values(state.cards).filter((card) => isInPlay(state, card));
    inPlayByState.set(state, cards);
  }
  return cards;
}

const inPlayByState = new WeakMap<GameState, readonly CardInstance[]>();

/**
 * Whether an effect treats the card's text box as blank for now (RR "Blank"): a reminder on it
 * (`isBlankedByReminder`, Roald Ellsworth), or a card in play that blanks its location
 * (`CardStats.blanksLocation`, Primordial Gateway). It has none of its printed abilities,
 * modifiers, restrictions, keywords or actions; what other cards give it stays.
 */
export function isBlank(ctx: EngineContext, state: GameState, card: CardInstance): boolean {
  return isBlankedByReminder(state, card) || locationsBlankedByCards(ctx, state).has(card.id);
}

/**
 * The locations a card in play blanks (`CardStats.blanksLocation`). A blanking card whose own text
 * box a reminder blanks (Roald Ellsworth on a Primordial Gateway) has no such ability for now, so
 * it blanks nothing; asking only its reminders keeps one card's blankness from depending on
 * another's. Kept per state, as `cardsInPlay` is.
 */
function locationsBlankedByCards(ctx: EngineContext, state: GameState): ReadonlySet<InstanceId> {
  let blanked = blankedByState.get(state);
  if (blanked === undefined) {
    blanked = new Set(
      cardsInPlay(state).flatMap((card) => {
        if (ctx.cards.get(card.code)?.blanksLocation === undefined) return [];
        if (isBlankedByReminder(state, card)) return [];
        const location = locationOfCard(state, card);
        return location === undefined ? [] : [location];
      }),
    );
    blankedByState.set(state, blanked);
  }
  return blanked;
}

const blankedByState = new WeakMap<GameState, ReadonlySet<InstanceId>>();

/**
 * Whether the card's printed abilities, modifiers and actions are active: all but an unrevealed
 * location's, which are printed on its revealed side (RR "Locations"), and a card whose text box
 * an effect treats as blank (`isBlank`). Its restrictions are kept apart, as some are printed on
 * the unrevealed side (`CardRestriction.unrevealed`).
 */
export function hasActiveAbilities(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
): boolean {
  return (card.zone.kind !== 'location' || card.faceUp) && !isBlank(ctx, state, card);
}

/** The cards in play a window for "each card in play" opens for (`hasActiveAbilities`). */
export function cardsWithActiveAbilities(ctx: EngineContext, state: GameState): CardInstance[] {
  return cardsInPlay(state).filter((card) => hasActiveAbilities(ctx, state, card));
}

/** Cards in play that carry doom, including the current agenda. */
export function cardsWithDoom(state: GameState): CardInstance[] {
  return Object.values(state.cards).filter(
    (card) => (card.tokens.doom ?? 0) > 0 && isInPlay(state, card),
  );
}

/**
 * The card all doom in play counts as on once the agenda deck has run out and the scenario goes
 * on (`CardStats.goesOnWithoutAgenda`, The Final Countdown: "doom that would be placed on the
 * current agenda is instead placed on Azathoth, and all doom in play is considered to be on
 * Azathoth"): the in-play copy of the card that agenda names. Undefined while an agenda is current
 * or no such agenda has advanced. The same agenda keeps its "each location is connected to each
 * location adjacent to it" (`adjacentConnections`).
 */
export function doomGatheredOn(ctx: EngineContext, state: GameState): CardInstance | undefined {
  const agenda = agendaGoneOn(ctx, state);
  if (agenda === undefined) return undefined;
  const code = cardStats(ctx.cards, agenda.code).goesOnWithoutAgenda?.doomOn;
  return cardsInPlay(state).find((card) => card.code === code);
}

/**
 * The last agenda after which the scenario went on (`CardStats.goesOnWithoutAgenda`), out of the
 * game once it advanced; undefined while an agenda is current.
 */
export function agendaGoneOn(ctx: EngineContext, state: GameState): CardInstance | undefined {
  if (currentCards(state, 'agenda').length > 0) return undefined;
  return Object.values(state.cards).find(
    (card) =>
      card.zone.kind === 'outOfGame' &&
      cardStats(ctx.cards, card.code).goesOnWithoutAgenda !== undefined,
  );
}

/**
 * Doom the threshold is compared with: on the agenda and every other card in
 * play plus the players' doom counters. Only active investigators count -
 * a defeated or resigned investigator's cards are no longer in play.
 */
export function doomInPlay(state: GameState): number {
  const onCards = sum(cardsWithDoom(state).map((card) => card.tokens.doom ?? 0));
  const onPlayerCards = sum(activeInvestigators(state).map((inv) => heldTokens(inv, 'doom')));
  return onCards + onPlayerCards;
}

/**
 * The doom `agenda` needs to advance, for this many players, with the modifiers that change it
 * (`effectiveValue`, "the current agenda gets +1 doom threshold"); none when it prints no
 * threshold. Face down, as act and agenda at once (The Devourer Below's Vengeance Awaits), it
 * shows its reverse side, which prints none, so its doom no longer advances it.
 */
export function agendaThreshold(
  ctx: EngineContext,
  state: GameState,
  agenda: CardInstance,
): number | undefined {
  const printed = agenda.faceUp ? ctx.cards.get(agenda.code)?.doom : undefined;
  return printed === undefined ? undefined : effectiveValue(ctx, state, agenda, 'doomThreshold');
}

/**
 * `CheckDoomThreshold`: asks to confirm advancing the agenda when the doom
 * total has reached its threshold. Rules Reference, "Agenda Deck": the agenda
 * then must advance, and this check (mythos phase, or a card that says so)
 * is the only time it can. Declining is not a rules option; the question is a
 * `confirm` only because the app tracks doom on the players' behalf: "no"
 * means "the app's doom count is wrong", to be corrected with `ManualAdjust`,
 * and the question comes back at the next check. Its third answer is for a card that stops the
 * advance until the end of the phase (`HoldAgendaAdvance`, Mystifying Song), played as the agenda
 * would advance; while that holds, the check asks nothing. A single pending question per agenda
 * is enough, so nothing is emitted while one is open. With several agenda decks each agenda counts
 * its own doom (`doomTowards`); when more than one is due, the investigators pick which advances, and the
 * check runs again after it (Black Stars Rise).
 */
export function agendaThresholdDecision(ctx: EngineContext, state: GameState): DecisionRequested[] {
  if (state.meta.agendaAdvanceHeld) return [];
  const due = dueAgendas(ctx, state);
  const [only] = due;
  if (only === undefined) return [];
  const held: DecisionOption = {
    id: optionId('held'),
    label: 'decision.agendaHeld',
    commands: [{ type: 'HoldAgendaAdvance', until: 'phase' }],
  };
  if (due.length === 1)
    return requestDecision(state, {
      id: decisionId(`advanceAgenda:${only.card.id}`),
      kind: 'confirm',
      subject: only.card.id,
      prompt: 'decision.advanceAgenda',
      decider: { kind: 'group' },
      options: [...confirmOptions([advanceOf(only.number)], only.card.id), held],
    });
  // Black Stars Rise: with both thresholds met, the players pick one to advance, then check again.
  const labels = cardOptionLabels(
    ctx,
    state,
    due.map(({ card }) => card.id),
  );
  return requestDecision(state, {
    id: decisionId('advanceWhichAgenda'),
    kind: 'chooseOption',
    prompt: 'decision.advanceWhichAgenda',
    decider: { kind: 'group' },
    options: [
      ...due.map(({ card, number }, index) => ({
        id: optionId(`advance:${card.id}`),
        label: labels[index] ?? card.id,
        target: card.id,
        commands: [advanceOf(number), { type: 'CheckDoomThreshold' as const }],
      })),
      { id: optionId('no'), label: 'decision.no', commands: [] },
      held,
    ],
  });
}

/** `Advance` of the agenda deck `number`, the first without one. */
function advanceOf(number: DeckNumber | undefined): Advance {
  return number === undefined
    ? { type: 'Advance', deck: 'agenda' }
    : { type: 'Advance', deck: 'agenda', number };
}

/**
 * The current agendas whose doom has reached their threshold (`doomTowards`), the first deck's
 * first: with several agenda decks each is checked on its own (Black Stars Rise).
 */
function dueAgendas(
  ctx: EngineContext,
  state: GameState,
): { card: CardInstance; number: DeckNumber | undefined }[] {
  return currentCards(state, 'agenda').filter(({ card }) => {
    const threshold = agendaThreshold(ctx, state, card);
    return threshold !== undefined && doomTowards(state, card.id) >= threshold;
  });
}

/**
 * The doom `agendaId`'s threshold is compared with: all doom in play (`doomInPlay`) but the doom
 * on the other current agendas. Black Stars Rise's guide: "Doom on cards other than the two
 * agendas count towards the doom threshold of both agendas". With one agenda it is all doom in
 * play.
 */
export function doomTowards(state: GameState, agendaId: InstanceId): number {
  const onOtherAgendas = currentCards(state, 'agenda')
    .filter(({ card }) => card.id !== agendaId)
    .map(({ card }) => card.tokens.doom ?? 0);
  return doomInPlay(state) - sum(onOtherAgendas);
}

/** `HoldAgendaAdvance`: holds the doom-threshold advance until the phase ends. */
export function handleHoldAgendaAdvance(cmd: HoldAgendaAdvance): AgendaAdvanceHeld[] {
  return [{ type: 'AgendaAdvanceHeld', until: cmd.until }];
}
