import type {
  Advance,
  BecomeActAndAgenda,
  ChangeChaosBag,
  EndScenario,
  ReleaseChaosToken,
  SealChaosToken,
  StageDeck,
} from './commands';
import { isPoolToken, poolTokensLeft } from './chaos_bag';
import { cardsWithDoom } from './doom';
import { activeInvestigator, activeInvestigators } from './investigators';
import type {
  ActAdvanced,
  AgendaAdvanced,
  CardFlipped,
  CardMoved,
  ChaosBagChanged,
  ChaosTokenReleased,
  ChaosTokenSealed,
  CurrentCardChanged,
  Event,
  InvestigatorChanged,
  ScenarioEnded,
  TokensChanged,
} from './events';
import type { InstanceId, ResolutionId } from './ids';
import { cardsInZone, requireCard, requireCurrentCard } from './lookup';
import { clearTokensEvents, moveCardEvent } from './placement';
import { CommandRejected } from './rejection';
import type { GameState } from './state';
import type { Zone } from './zone';
import { cardStats, type EngineContext } from './cards';

/**
 * `ChangeChaosBag`: a token into the chaos bag, or one copy of it out of the bag. Removing a token
 * the bag doesn't hold, or adding a bless or curse token when its pool is empty, does nothing
 * rather than refusing the step, since the players resolve as much of an effect as they can
 * (Rules Reference, "Effects"; the FAQ on bless and curse tokens). A bless or curse token's change lasts for the scenario whatever
 * the effect says, since neither carries over to the next one.
 */
export function handleChangeChaosBag(state: GameState, cmd: ChangeChaosBag): ChaosBagChanged[] {
  if (cmd.change === 'remove' && !state.chaosBag.includes(cmd.token)) return [];
  if (!isPoolToken(cmd.token))
    return [{ type: 'ChaosBagChanged', token: cmd.token, change: cmd.change, lasts: cmd.lasts }];
  if (cmd.change === 'add' && poolTokensLeft(cmd.token, state.chaosBag, state.sealedTokens) === 0)
    return [];
  return [{ type: 'ChaosBagChanged', token: cmd.token, change: cmd.change, lasts: 'scenario' }];
}

/**
 * `SealChaosToken`: one copy of a token out of the bag, sealed on an investigator still in the
 * scenario, since only cards in play seal; a release needs no such check, as leaving releases
 * everything. A token the bag doesn't hold seals nothing, as with `ChangeChaosBag`.
 */
export function handleSealChaosToken(state: GameState, cmd: SealChaosToken): ChaosTokenSealed[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!state.chaosBag.includes(cmd.token)) return [];
  return [{ type: 'ChaosTokenSealed', token: cmd.token, investigatorId: investigator.id }];
}

/** `ReleaseChaosToken`: one copy of a token sealed on the investigator back into the bag. */
export function handleReleaseChaosToken(
  state: GameState,
  cmd: ReleaseChaosToken,
): ChaosTokenReleased[] {
  const sealed = state.sealedTokens.some(
    (each) => each.token === cmd.token && each.investigatorId === cmd.investigatorId,
  );
  if (!sealed) return [];
  return [{ type: 'ChaosTokenReleased', token: cmd.token, investigatorId: cmd.investigatorId }];
}

/**
 * `Advance`, first step: the card's tokens are cleared, all doom in play for an agenda, and it
 * turns to its reverse side, staying current while that resolves; `completeAdvance` replaces it.
 * A `to` card is checked here, before anything happens (`advanceTargets`).
 */
export function handleAdvance(ctx: EngineContext, state: GameState, cmd: Advance): Event[] {
  if (cmd.to !== undefined && !advanceTargets(ctx, state, cmd.deck).includes(cmd.to))
    throw new CommandRejected({ code: 'notAnAdvanceTarget', deck: cmd.deck, cardId: cmd.to });
  const cleared =
    cmd.deck === 'agenda'
      ? doomRemoval(state)
      : clearTokensEvents(requireCurrentCard(state, 'act'));
  return [...cleared, ...reverseSide(state, cmd, cmd.resolution)];
}

/**
 * The cards `deck` can advance to instead of its next one (`Advance.to`): the cards of its
 * type still in the deck below the current one, set aside, or out of the game (advanced before,
 * so a deck can go back or be reset), each zone in its order. Only the card type tells an agenda
 * from an act out of the game, since both decks put their advanced cards there.
 */
export function advanceTargets(
  ctx: EngineContext,
  state: GameState,
  deck: StageDeck,
): InstanceId[] {
  const current = state[deck].current;
  const zones: Zone[] = [{ kind: deckZone(deck) }, { kind: 'setAside' }, { kind: 'outOfGame' }];
  return zones
    .flatMap((zone) => cardsInZone(state, zone))
    .filter(
      (id) =>
        id !== current && cardStats(ctx.cards, requireCard(state.cards, id).code).typeCode === deck,
    );
}

/**
 * `Advance`, second step, which `handle` runs after the
 * forced effects of the first step: the advanced card leaves the game and the
 * next card becomes current. When that was the last card, the scenario ends
 * with the command's `resolution` unless the reverse side already ended it or
 * raised a decision whose answer chose the resolution.
 *
 * Why two steps: the rules resolve the reverse side before the next card
 * becomes current, so an effect on "the current agenda/act" must still hit
 * the advancing card, and on the last card it is the reverse side that names
 * the resolution or lets the investigators choose it. The reverse side is
 * the card's `advanced` abilities, opened by the first step's
 * `AgendaAdvanced`/`ActAdvanced`, so `handle` runs
 * this as a step after their follow-ups (`QueuedStep` `finishAdvance`). If
 * the reverse side asks something, this waits for the answer and its events
 * go with that answer.
 * `cardId` is the card that advanced; `asked` tells whether the reverse
 * side raised a decision the players have answered meanwhile.
 */
export function completeAdvance(
  state: GameState,
  { deck, to }: Pick<Advance, 'deck' | 'to'>,
  cardId: InstanceId,
  resolution: ResolutionId | undefined,
  asked: boolean,
): (CardMoved | CardFlipped | CurrentCardChanged | ScenarioEnded)[] {
  const card = requireCard(state.cards, cardId);
  // Its reverse side made it the act as well (`BecomeActAndAgenda`): it stays, and nothing follows.
  if (state.agenda.current === card.id && state.act.current === card.id) return [];
  const nextId = to ?? nextCardId(state, deck, card.id);
  // A question that chose no resolution (a prey tie, say) leaves the fallback to end it.
  const decided = state.meta.ended === true || (asked && resolution === undefined);
  const replaced: (CardMoved | CardFlipped | CurrentCardChanged)[] = [
    moveCardEvent(card, { kind: 'outOfGame' }),
    ...(to === undefined ? [] : toTopOfDeck(state, deck, to)),
    currentCardChanged(deck, nextId),
  ];
  if (nextId !== undefined || decided) return replaced;
  if (resolution === undefined) throw new CommandRejected({ code: 'resolutionRequired', deck });
  return [...replaced, { type: 'ScenarioEnded', resolution }];
}

/**
 * Puts the card an `Advance` goes to on top of its deck, face up: one from out of the game was
 * turned over as it advanced before.
 */
function toTopOfDeck(
  state: GameState,
  deck: StageDeck,
  cardId: InstanceId,
): (CardMoved | CardFlipped)[] {
  const card = requireCard(state.cards, cardId);
  return [
    moveCardEvent(card, { kind: deckZone(deck) }, 0),
    ...(card.faceUp ? [] : [{ type: 'CardFlipped' as const, cardId, faceUp: true }]),
  ];
}

/** The event that makes `cardId` the current card of `deck`, or leaves the deck without one. */
function currentCardChanged(deck: StageDeck, cardId: InstanceId | undefined): CurrentCardChanged {
  return { type: 'CurrentCardChanged', deck, ...(cardId === undefined ? {} : { cardId }) };
}

/**
 * `BecomeActAndAgenda`: the act deck leaves the game and the current agenda, or with `next` the
 * agenda after it, becomes the act too.
 */
export function handleBecomeActAndAgenda(
  state: GameState,
  cmd: BecomeActAndAgenda,
): (CardMoved | CurrentCardChanged)[] {
  const current = requireCurrentCard(state, 'agenda');
  const actAndAgenda = cmd.next === true ? nextCardId(state, 'agenda', current.id) : current.id;
  if (actAndAgenda === undefined) throw new CommandRejected({ code: 'noNextAgenda' });
  return [
    ...cardsInZone(state, { kind: 'actDeck' }).map((cardId) =>
      moveCardEvent(requireCard(state.cards, cardId), { kind: 'outOfGame' }),
    ),
    currentCardChanged('act', actAndAgenda),
  ];
}

/** `EndScenario`: the scenario is over with the command's resolution. */
export function handleEndScenario(cmd: EndScenario): ScenarioEnded[] {
  return [{ type: 'ScenarioEnded', resolution: cmd.resolution }];
}

/**
 * Turns the current card of a deck to its reverse side. A fallback
 * `resolution` is rejected while further cards follow: only running out of
 * cards ends the scenario without a reverse side saying so.
 */
function reverseSide(
  state: GameState,
  { deck, to }: Pick<Advance, 'deck' | 'to'>,
  resolution: ResolutionId | undefined,
): (CardFlipped | AgendaAdvanced | ActAdvanced)[] {
  const card = requireCurrentCard(state, deck);
  if (resolution !== undefined && (to ?? nextCardId(state, deck, card.id)) !== undefined)
    throw new CommandRejected({ code: 'unexpectedResolution', deck });
  return [
    { type: 'CardFlipped', cardId: card.id, faceUp: false },
    { type: deck === 'agenda' ? 'AgendaAdvanced' : 'ActAdvanced', cardId: card.id },
  ];
}

/** The card that follows `cardId` in a deck, if any. */
function nextCardId(state: GameState, deck: StageDeck, cardId: InstanceId): InstanceId | undefined {
  return cardsInZone(state, { kind: deckZone(deck) }).find((id) => id !== cardId);
}

/** The zone holding the cards of `deck`, the current one on top. */
function deckZone(deck: StageDeck): 'agendaDeck' | 'actDeck' {
  return deck === 'agenda' ? 'agendaDeck' : 'actDeck';
}

/** Removes all doom in play: from cards and from the investigators' counters. */
function doomRemoval(state: GameState): (TokensChanged | InvestigatorChanged)[] {
  const fromCards = cardsWithDoom(state).flatMap((card) => clearTokensEvents(card, ['doom']));
  const fromPlayerCards: InvestigatorChanged[] = activeInvestigators(state)
    .filter((inv) => inv.doomOnPlayerCards > 0)
    .map((inv) => ({
      type: 'InvestigatorChanged',
      investigatorId: inv.id,
      stat: 'doomOnPlayerCards',
      delta: -inv.doomOnPlayerCards,
    }));
  return [...fromCards, ...fromPlayerCards];
}
