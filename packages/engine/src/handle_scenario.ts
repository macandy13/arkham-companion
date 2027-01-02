import type {
  Advance,
  AskedByCard,
  BecomeActAndAgenda,
  ReplaceStageDeck,
  OpenStageDeck,
  SkipToStage,
  DeckRef,
  ChangeChaosBag,
  EndScenario,
  FlipBackOver,
  ReleaseChaosToken,
  ResetDeck,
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
  ScenarioEnded,
  StageCardFlippedBack,
  TokensChanged,
} from './events';
import { decisionId, type InstanceId, optionId } from './ids';
import { heldTokens } from './tokens';
import {
  cardsInZone,
  currentCardId,
  currentCardIds,
  currentCards,
  requireCard,
  requireCurrentCard,
} from './lookup';
import { attachedTo, sameZone, setAside, type Zone } from './zone';
import { clearTokensEvents, discardEncounterCard, moveCardEvent } from './placement';
import { CommandRejected } from './rejection';
import {
  sameSealHolder,
  sealHolderOf,
  TOKEN_KINDS,
  type CardInstance,
  type Decision,
  type GameState,
} from './state';
import { isInPlay } from './doom';
import { cardStats, printsAbilityOn, type CardType, type EngineContext } from './cards';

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
 * scenario or a card in play, since only cards in play seal; a release needs no such check, as
 * leaving releases everything. A token the bag doesn't hold seals nothing, as with
 * `ChangeChaosBag`.
 */
export function handleSealChaosToken(state: GameState, cmd: SealChaosToken): ChaosTokenSealed[] {
  const holder = sealHolderOf(cmd);
  if ('cardId' in holder) {
    const card = requireCard(state.cards, holder.cardId);
    if (!isInPlay(state, card))
      throw new CommandRejected({ code: 'cardNotInPlay', cardId: card.id });
  } else activeInvestigator(state, holder.investigatorId);
  if (!state.chaosBag.includes(cmd.token)) return [];
  return [{ type: 'ChaosTokenSealed', token: cmd.token, ...holder }];
}

/** `ReleaseChaosToken`: one copy of a token sealed on the holder back into the bag. */
export function handleReleaseChaosToken(
  state: GameState,
  cmd: ReleaseChaosToken,
): ChaosTokenReleased[] {
  const holder = sealHolderOf(cmd);
  const sealed = state.sealedTokens.some(
    (each) => each.token === cmd.token && sameSealHolder(each, holder),
  );
  if (!sealed) return [];
  return [{ type: 'ChaosTokenReleased', token: cmd.token, ...holder }];
}

/**
 * `Advance`, first step: the card's tokens are cleared, all doom in play for an agenda, and it
 * turns to its reverse side, staying current while that resolves; `completeAdvance` replaces it.
 * A `to` card is checked here, before anything happens (`advanceTargets`).
 * An advance that a card of the deck asked for once that card is no longer current does nothing
 * (`advancedAlready`).
 */
export function handleAdvance(
  ctx: EngineContext,
  state: GameState,
  asked: Advance & AskedByCard,
): Event[] {
  if (advancedAlready(ctx, state, asked)) return [];
  const cmd = ownDeck(state, asked);
  if (isAdvancing(state, cmd)) return [];
  if (cmd.to !== undefined && !advanceTargets(ctx, state, cmd).includes(cmd.to))
    throw new CommandRejected({ code: 'notAnAdvanceTarget', deck: cmd.deck, cardId: cmd.to });
  const cleared =
    cmd.deck === 'agenda'
      ? doomRemoval(ctx, state, requireCurrentCard(state, 'agenda', cmd.number))
      : actTokensRemoval(ctx, requireCurrentCard(state, 'act', cmd.number));
  const advanced = reverseSide(state, cmd);
  const card = requireCurrentCard(state, cmd.deck, cmd.number);
  // On a last card that names no resolution, the back's abilities are what decide the outcome,
  // and an advance they leave undecided is refused whole (`completeAdvance`), which a page asked
  // in between would turn into a page the players could only undo: that card is read after them.
  const last =
    cmd.to === undefined && cmd.resolution === undefined && !nextCardId(state, cmd, card.id);
  const read = last ? undefined : readReverseSideDecision(ctx, state, card.id);
  return [
    ...cleared,
    ...advanced,
    // Requested with the flip, so the back's own abilities, which the flip triggers, wait for it.
    ...(read === undefined ? [] : [{ type: 'DecisionRequested' as const, decision: read }]),
  ];
}

/** Turns a stage card that is face down to its front, as a deck's current card always shows it. */
function turnFaceUp(card: CardInstance): CardFlipped[] {
  return card.faceUp ? [] : [{ type: 'CardFlipped', cardId: card.id, faceUp: true }];
}

/**
 * Whether the deck's current card is already advancing: turned to its reverse side, which is
 * resolving. The front's forced abilities stay active meanwhile (Arkham Grimoire, "Act Deck and
 * Agenda Deck", step 2), so A Light in the Fog's agenda 2, "When an investigator is captured:
 * Advance this agenda", hears the captures its own back makes; advancing it again then does
 * nothing, as it is already advancing (our reading; no ruling found). A card that became act and
 * agenda at once (`BecomeActAndAgenda`) shows that side as its face, so it is not advancing.
 */
function isAdvancing(state: GameState, ref: DeckRef): boolean {
  const current = currentCardId(state, ref.deck, ref.number);
  if (current === undefined || state.cards[current]?.faceUp !== false) return false;
  const other = ref.deck === 'agenda' ? 'act' : 'agenda';
  return !currentCardIds(state, other).includes(current);
}

/**
 * The tokens an advancing act loses at once: all but those it hands on to the next act
 * (`OnAdvance.passesOn`), which wait on it until that act is current (`passedTokens`).
 */
function actTokensRemoval(ctx: EngineContext, act: CardInstance): TokensChanged[] {
  const handedOn = cardStats(ctx.cards, act.code).onAdvance?.passesOn ?? [];
  return clearTokensEvents(
    act,
    TOKEN_KINDS.filter((token) => !handedOn.includes(token)),
  );
}

/**
 * The cards `deck` can advance to instead of its next one (`Advance.to`): the cards of its
 * type still in the deck below the current one, then the set-aside ones (another version of a
 * stage, such as one of Awakening's three copies of act 2a), each zone in its order.
 */
export function advanceTargets(ctx: EngineContext, state: GameState, ref: DeckRef): InstanceId[] {
  const current = currentCardId(state, ref.deck, ref.number);
  return [deckZone(ref), setAside]
    .flatMap((zone) => cardsInZone(state, zone))
    .filter((id) => id !== current && isStageCard(ctx, state, ref.deck, id));
}

/**
 * The cards `deck` can be reset to (`ResetDeck`): the current card itself (They Are Upon You!
 * resets to its own agenda) and the cards of its type that left the game as the deck advanced.
 */
export function resetTargets(ctx: EngineContext, state: GameState, ref: DeckRef): InstanceId[] {
  const current = currentCardId(state, ref.deck, ref.number);
  return [
    ...(current === undefined ? [] : [current]),
    ...cardsInZone(state, { kind: 'outOfGame' }).filter((id) =>
      isStageCard(ctx, state, ref.deck, id),
    ),
  ];
}

/** Whether `cardId` is an agenda (or act) card: both decks put their advanced cards out of the game. */
function isStageCard(
  ctx: EngineContext,
  state: GameState,
  deck: StageDeck,
  cardId: InstanceId,
): boolean {
  return cardStats(ctx.cards, requireCard(state.cards, cardId).code).typeCode === deck;
}

/** The stage number a card prints ("Agenda 2a" is 2), or none for a card without one. */
function stageNumber(ctx: EngineContext, state: GameState, cardId: InstanceId): number | undefined {
  return cardStats(ctx.cards, requireCard(state.cards, cardId).code).stage?.number;
}

/**
 * The cards a reset to `to` puts back behind it, in stage order: the current card and the
 * deck's cards out of the game of a later stage, one card per stage. Of several copies of a
 * stage the one that left the game last is the one the deck went through, since a version it
 * replaced (`toTopOfDeck`) left earlier; the current card's and `to`'s stages are taken.
 */
function cardsBehindReset(
  ctx: EngineContext,
  state: GameState,
  ref: DeckRef,
  to: InstanceId,
): InstanceId[] {
  const stageOf = (id: InstanceId) => stageNumber(ctx, state, id) ?? 0;
  const current = currentCardId(state, ref.deck, ref.number);
  const taken = new Map<number, InstanceId>([[stageOf(to), to]]);
  if (current !== undefined && current !== to) taken.set(stageOf(current), current);
  const outOfGame = resetTargets(ctx, state, ref).filter((id) => id !== current);
  for (const id of outOfGame.reverse())
    if (stageOf(id) > stageOf(to) && !taken.has(stageOf(id))) taken.set(stageOf(id), id);
  return [...taken.values()].filter((id) => id !== to).sort((a, b) => stageOf(a) - stageOf(b));
}

/**
 * `ResetDeck`: the deck goes back to `to` as it was ("reset the agenda deck to agenda 1a",
 * Encore): `to` and the cards behind it (`cardsBehindReset`) go back on top of the deck in stage order, face up and without tokens, and `to` becomes
 * current. Nothing advances, so no reverse side resolves and no doom is removed unless the card
 * says so in another effect.
 */
export function handleResetDeck(
  ctx: EngineContext,
  state: GameState,
  cmd: ResetDeck,
): (CardMoved | CardFlipped | TokensChanged | CurrentCardChanged)[] {
  const { deck, to } = cmd;
  if (!resetTargets(ctx, state, cmd).includes(to))
    throw new CommandRejected({ code: 'notAResetTarget', deck, cardId: to });
  const ordered = [to, ...cardsBehindReset(ctx, state, cmd, to)];
  return [
    ...ordered.flatMap((id, index) => {
      const card = requireCard(state.cards, id);
      return [
        moveCardEvent(card, deckZone(cmd), index),
        ...turnFaceUp(card),
        ...(id === to ? [] : clearTokensEvents(card)),
      ];
    }),
    currentCardChanged(cmd, to),
  ];
}

/**
 * `ReplaceStageDeck`: the deck leaves the game, its current card's tokens back to the pool, and `with`
 * becomes its only and current card.
 */
export function handleReplaceStageDeck(
  ctx: EngineContext,
  state: GameState,
  cmd: ReplaceStageDeck,
): (CardMoved | CardFlipped | TokensChanged | CurrentCardChanged)[] {
  if (!advanceTargets(ctx, state, cmd).includes(cmd.with))
    throw new CommandRejected({ code: 'notAnAdvanceTarget', deck: cmd.deck, cardId: cmd.with });
  const current = requireCurrentCard(state, cmd.deck, cmd.number);
  const replacement = requireCard(state.cards, cmd.with);
  const leaving = cardsInZone(state, deckZone(cmd)).filter((id) => id !== cmd.with);
  return [
    ...clearTokensEvents(current),
    ...leaving.map((id) => moveCardEvent(requireCard(state.cards, id), { kind: 'outOfGame' })),
    moveCardEvent(replacement, deckZone(cmd), 0),
    ...turnFaceUp(replacement),
    currentCardChanged(cmd, replacement.id),
  ];
}

/**
 * `OpenStageDeck`: `with` goes from the set-aside cards onto the empty further deck `number` and
 * becomes its current card. Rejects a card that is not set aside or not of the deck's type, and a
 * deck that already holds cards, which only an advance or a reset changes.
 */
export function handleOpenStageDeck(
  ctx: EngineContext,
  state: GameState,
  cmd: OpenStageDeck,
): (CardMoved | CardFlipped | CurrentCardChanged)[] {
  const card = requireCard(state.cards, cmd.with);
  if (card.zone.kind !== 'setAside' || !isStageCard(ctx, state, cmd.deck, card.id))
    throw new CommandRejected({ code: 'notAnAdvanceTarget', deck: cmd.deck, cardId: cmd.with });
  if (cardsInZone(state, deckZone(cmd)).length > 0)
    throw new CommandRejected({ code: 'stageDeckInPlay', deck: cmd.deck, number: cmd.number });
  return [
    moveCardEvent(card, deckZone(cmd), 0),
    ...turnFaceUp(card),
    currentCardChanged(cmd, card.id),
  ];
}

/**
 * `SkipToStage`: the cards before the first one of `stage` leave the game, and it becomes current.
 * A skipped act's tokens go back to the pool. A skipped agenda still advances ("Advance the agenda
 * directly to agenda 2a (do not resolve agenda 1b)", A Light in the Fog's act 1b): the doom on
 * each card in play goes as on any agenda advance, and the doom the agenda keeps and hands on
 * (`OnAdvance.passesOn`, "Move all doom on it to the next agenda") goes onto the new current card.
 */
export function handleSkipToStage(
  ctx: EngineContext,
  state: GameState,
  cmd: SkipToStage,
): (CardMoved | TokensChanged | CurrentCardChanged)[] {
  const current = requireCurrentCard(state, cmd.deck);
  const deck = cardsInZone(state, deckZone(cmd));
  const target = deck.find(
    (id) => cardStats(ctx.cards, requireCard(state.cards, id).code).stage?.number === cmd.stage,
  );
  if (target === undefined || deck.indexOf(target) <= deck.indexOf(current.id)) return [];
  const leaving = deck
    .slice(0, deck.indexOf(target))
    .map((id) => moveCardEvent(requireCard(state.cards, id), { kind: 'outOfGame' }));
  if (cmd.deck === 'act')
    return [...clearTokensEvents(current), ...leaving, currentCardChanged(cmd, target)];
  // An agenda deck advancing removes all doom from each card in play (Rules Reference, "Act Deck
  // and Agenda Deck"), the skipped agenda's own too unless it keeps it (`keepsDoomOn`); only doom
  // it keeps can be handed on, as on an ordinary advance.
  const doomCleared = doomRemoval(ctx, state, current);
  const ownDoomGoes = doomCleared.some((event) => 'cardId' in event && event.cardId === current.id);
  const handedOn = passedTokens(ctx, current, target).filter(
    (event) => !(ownDoomGoes && event.token === 'doom'),
  );
  const handled = new Set(handedOn.map((event) => event.token));
  const ownTokens = clearTokensEvents(current).filter(
    (event) => !handled.has(event.token) && !(ownDoomGoes && event.token === 'doom'),
  );
  return [...handedOn, ...ownTokens, ...doomCleared, ...leaving, currentCardChanged(cmd, target)];
}

/**
 * `Advance`, second step, which `handle` runs after the
 * forced effects of the first step: the advanced card leaves the game (unless its
 * reverse side placed it somewhere, such as the victory display) and the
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
  ctx: EngineContext,
  state: GameState,
  advance: Pick<Advance & AskedByCard, 'deck' | 'number' | 'to' | 'resolution' | 'source'>,
  cardId: InstanceId,
  asked: boolean,
): (CardFlipped | TokensChanged | CardMoved | CurrentCardChanged | ScenarioEnded)[] {
  const cmd = ownDeck(state, advance);
  const { deck, to, resolution } = cmd;
  const card = requireCard(state.cards, cardId);
  // Its reverse side made it the act as well (`BecomeActAndAgenda`): it stays, and nothing follows.
  if (state.agenda.current === card.id && state.act.current === card.id) return [];
  // Its reverse side flipped it back over (`FlipBackOver`): it stays current, even as the last card.
  if (state.meta.flippingBack === card.id)
    return [...turnFaceUp(card), currentCardChanged(cmd, card.id)];
  const nextId = to ?? nextCardId(state, cmd, card.id);
  // A question that chose no resolution (a prey tie, say) leaves the fallback to end it.
  const decided = state.meta.ended === true || (asked && resolution === undefined);
  // Its reverse side already placed it ("Place this act in the victory display", Turn Back
  // Time's acts): it stays there instead of leaving the game.
  const placed = !sameZone(card.zone, deckZone(cmd));
  const replaced: (TokensChanged | CardMoved | CardFlipped | CurrentCardChanged)[] = [
    // RR "Leaves Play": all attachments on the card are discarded (Light of Aforgomon).
    ...cardsInZone(state, attachedTo(card.id)).flatMap((id) =>
      discardEncounterCard(ctx, state, id),
    ),
    ...passedTokens(ctx, card, nextId),
    ...(placed ? [] : [moveCardEvent(card, { kind: 'outOfGame' })]),
    ...(to === undefined ? [] : toTopOfDeck(ctx, state, cmd, card.id, to)),
    currentCardChanged(cmd, nextId),
  ];
  // Our reading: a deck that runs out beside another deck of its kind ends nothing unless its
  // last card names a resolution (Black Stars Rise's last agendas read "(→R3)").
  const anotherDeck = currentCardIds(state, deck).some((id) => id !== card.id);
  // "There is no longer an agenda deck, but the scenario is not over" (`goesOnWithoutAgenda`).
  const goesOn = deck === 'agenda' && cardStats(ctx.cards, card.code).goesOnWithoutAgenda;
  if (nextId !== undefined || decided || ((anotherDeck || goesOn) && resolution === undefined))
    return replaced;
  if (resolution === undefined) throw new CommandRejected({ code: 'resolutionRequired', deck });
  return [...replaced, { type: 'ScenarioEnded', resolution }];
}

/** The answers on the reverse side's pages: Continue past the page it turns over on, then Done. */
export const REVERSE_SIDE_CONTINUE = optionId('continue');
export const REVERSE_SIDE_DONE = optionId('done');

/**
 * The reverse side of an advancing agenda or act, shown to the players as it turns over, before
 * the game runs the abilities it prints (`CardStats.abilities` on the `advanced` window): those
 * may test an investigator or ask the players to choose, which makes no sense to them before they
 * have read the card. Continue lets those abilities resolve; the card's second page follows once
 * they have (`reverseSideDecision`). None for a back the game runs nothing of, as its second page
 * is then shown at once, nor where that page would be none (`reverseSideDecision`).
 */
function readReverseSideDecision(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): Decision | undefined {
  const page = reverseSideDecision(ctx, state, cardId);
  const stats = cardStats(ctx.cards, requireCard(state.cards, cardId).code);
  if (page === undefined || !printsAbilityOn(stats, 'advanced')) return undefined;
  return {
    id: decisionId(`readReverseSide:${cardId}`),
    kind: 'readReverseSide',
    subject: cardId,
    prompt: page.prompt,
    decider: { kind: 'lead' },
    options: [{ id: REVERSE_SIDE_CONTINUE, label: 'decision.reverseSideContinue', commands: [] }],
  };
}

/**
 * The reverse side of an advancing agenda or act, shown to the players once the effects the game
 * runs of it have resolved and before the next card becomes current (`QueuedStep` `finishAdvance`):
 * its story and the instructions the game leaves to them are printed there, so they read it and do
 * those on the board with the by-hand steps the decision accepts meanwhile (`CommandSpec.byHand`).
 * Done lets the advance go on; Keep this card is "flip it back over" by hand (`FlipBackOver`), for a
 * reverse side that keeps the card with its doom removed, offered while nothing has kept it already.
 * None once the scenario has ended, as the resolution follows instead, and none in a game whose
 * players don't read them (`GameMeta.atTable`).
 */
export function reverseSideDecision(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): Decision | undefined {
  if (state.meta.atTable !== true || state.meta.ended === true) return undefined;
  const card = requireCard(state.cards, cardId);
  const deck = cardStats(ctx.cards, card.code).typeCode === 'act' ? 'act' : 'agenda';
  const bothDecks = state.agenda.current === cardId && state.act.current === cardId;
  const kept = bothDecks || state.meta.flippingBack === cardId;
  return {
    id: decisionId(`reverseSide:${cardId}`),
    kind: 'reverseSide',
    subject: cardId,
    prompt: deck === 'act' ? 'decision.actReverseSide' : 'decision.agendaReverseSide',
    decider: { kind: 'lead' },
    options: [
      { id: REVERSE_SIDE_DONE, label: 'decision.reverseSideDone', commands: [] },
      ...(kept
        ? []
        : [
            {
              id: optionId('keep'),
              label: 'decision.keepStageCard',
              commands: [{ type: 'FlipBackOver' as const, cardId }],
            },
          ]),
    ],
  };
}

/** The tokens `card` hands on to `nextId` as it advances (`OnAdvance.passesOn`). */
function passedTokens(
  ctx: EngineContext,
  card: CardInstance,
  nextId: InstanceId | undefined,
): TokensChanged[] {
  if (nextId === undefined) return [];
  return (cardStats(ctx.cards, card.code).onAdvance?.passesOn ?? []).flatMap((token) => {
    const held = heldTokens(card, token);
    return held === 0
      ? []
      : [
          { type: 'TokensChanged' as const, cardId: card.id, token, delta: -held },
          { type: 'TokensChanged' as const, cardId: nextId, token, delta: held },
        ];
  });
}

/**
 * Puts the card an `Advance` goes to on top of its deck, and takes the cards it skips out of the
 * game: those above it in the deck, and for a set-aside card the deck's cards of its stage or an
 * earlier one, the version it replaces. Otherwise the deck would later turn up a card the
 * scenario has passed (the act 2a that Finding a Way Inside did not choose).
 */
function toTopOfDeck(
  ctx: EngineContext,
  state: GameState,
  ref: DeckRef,
  advancing: InstanceId,
  cardId: InstanceId,
): (CardMoved | CardFlipped)[] {
  const card = requireCard(state.cards, cardId);
  const inDeck = cardsInZone(state, deckZone(ref)).filter((id) => id !== advancing);
  const stage = stageNumber(ctx, state, cardId);
  const skipped = sameZone(card.zone, deckZone(ref))
    ? inDeck.slice(0, inDeck.indexOf(cardId))
    : inDeck.filter(
        (id) => stage !== undefined && (stageNumber(ctx, state, id) ?? Infinity) <= stage,
      );
  return [
    ...skipped.map((id) => moveCardEvent(requireCard(state.cards, id), { kind: 'outOfGame' })),
    moveCardEvent(card, deckZone(ref), 0),
    // A set-aside card may wait face down; as the current card it shows its front (side a).
    ...turnFaceUp(card),
  ];
}

/** The event that makes `cardId` the current card of the deck `ref`, or leaves it without one. */
function currentCardChanged(
  { deck, number }: DeckRef,
  cardId: InstanceId | undefined,
): CurrentCardChanged {
  return {
    type: 'CurrentCardChanged',
    deck,
    ...(cardId === undefined ? {} : { cardId }),
    ...(number === undefined ? {} : { number }),
  };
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
  const actAndAgenda =
    cmd.next === true ? nextCardId(state, { deck: 'agenda' }, current.id) : current.id;
  if (actAndAgenda === undefined) throw new CommandRejected({ code: 'noNextAgenda' });
  return [
    ...cardsInZone(state, { kind: 'actDeck' }).map((cardId) =>
      moveCardEvent(requireCard(state.cards, cardId), { kind: 'outOfGame' }),
    ),
    currentCardChanged({ deck: 'act' }, actAndAgenda),
  ];
}

/**
 * Whether an agenda or act asked to advance its own deck after it has already advanced: an objective
 * met twice at one timing point, as when two investigators in one car enter Falcon Point Approach
 * together ("each investigator is at", Horror in High Gear) or two enter the location an objective
 * names. The objective is met once; the second advance would otherwise advance the card behind it,
 * or find no act at all after the scenario ended.
 */
function advancedAlready(
  ctx: EngineContext,
  state: GameState,
  cmd: Advance & AskedByCard,
): boolean {
  const source = cmd.source && state.cards[cmd.source.cardId];
  if (!source || cardStats(ctx.cards, source.code).typeCode !== cmd.deck) return false;
  return !currentCardIds(state, cmd.deck).includes(source.id);
}

/**
 * The deck an `Advance` means: "advance" in the text of a further deck's current card (Threads of
 * Fate's act decks) advances that card's own deck, so a command without a `number` that such a
 * card asked for takes its deck's number. Otherwise it is the deck the command names.
 */
function ownDeck<C extends Pick<Advance & AskedByCard, 'deck' | 'number' | 'source'>>(
  state: GameState,
  cmd: C,
): C {
  if (cmd.number !== undefined || cmd.source === undefined) return cmd;
  const own = currentCards(state, cmd.deck).find(({ card }) => card.id === cmd.source?.cardId);
  return own?.number === undefined ? cmd : { ...cmd, number: own.number };
}

/** `FlipBackOver`: the card must be a current agenda or act; the advance under way keeps it. */
export function handleFlipBackOver(state: GameState, cmd: FlipBackOver): StageCardFlippedBack[] {
  const current = [...currentCardIds(state, 'agenda'), ...currentCardIds(state, 'act')];
  if (!current.includes(cmd.cardId))
    throw new CommandRejected({ code: 'notCurrentStageCard', cardId: cmd.cardId });
  return [{ type: 'StageCardFlippedBack', cardId: cmd.cardId }];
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
  cmd: Pick<Advance, 'deck' | 'number' | 'to' | 'resolution' | 'by'>,
): (CardFlipped | AgendaAdvanced | ActAdvanced)[] {
  const { deck, to, resolution } = cmd;
  const card = requireCurrentCard(state, deck, cmd.number);
  if (resolution !== undefined && (to ?? nextCardId(state, cmd, card.id)) !== undefined)
    throw new CommandRejected({ code: 'unexpectedResolution', deck });
  return [
    { type: 'CardFlipped', cardId: card.id, faceUp: false },
    {
      type: deck === 'agenda' ? 'AgendaAdvanced' : 'ActAdvanced',
      cardId: card.id,
      ...(cmd.by === undefined ? {} : { investigatorId: cmd.by }),
    },
  ];
}

/** The card that follows `cardId` in a deck, if any. */
function nextCardId(state: GameState, ref: DeckRef, cardId: InstanceId): InstanceId | undefined {
  return cardsInZone(state, deckZone(ref)).find((id) => id !== cardId);
}

/** The zone holding the cards of the deck `ref`, the current one on top. */
function deckZone({ deck, number }: DeckRef): Zone {
  const kind = deck === 'agenda' ? 'agendaDeck' : 'actDeck';
  return number === undefined ? { kind } : { kind, number };
}

/**
 * Removes all doom in play, from cards and from the investigators' counters, but that on the
 * other current agendas: Black Stars Rise's "When one agenda advances, doom on the other agenda
 * is not removed"; and that on the card types the advancing agenda keeps it on
 * (`OnAdvance.keepsDoomOn`).
 */
function doomRemoval(
  ctx: EngineContext,
  state: GameState,
  advancing: CardInstance,
): TokensChanged[] {
  const otherAgendas = currentCardIds(state, 'agenda').filter((id) => id !== advancing.id);
  const kept = new Set<CardType>(cardStats(ctx.cards, advancing.code).onAdvance?.keepsDoomOn);
  const fromCards = cardsWithDoom(state)
    .filter((card) => !otherAgendas.includes(card.id))
    .filter((card) => !kept.has(cardStats(ctx.cards, card.code).typeCode))
    .flatMap((card) => clearTokensEvents(card, ['doom']));
  const fromPlayerCards = activeInvestigators(state).flatMap((inv) =>
    clearTokensEvents(inv, ['doom']),
  );
  return [...fromCards, ...fromPlayerCards];
}

/**
 * A token sealed on a card goes back into the bag once the card has left play, however it left
 * (Rules Reference, "Seal"): checked after every step, as defeat is, so no move has to know.
 */
export function releasedFromCardsOutOfPlay(state: GameState): ChaosTokenReleased[] {
  return state.sealedTokens.flatMap((sealed): ChaosTokenReleased[] => {
    if (!('cardId' in sealed)) return [];
    const card = state.cards[sealed.cardId];
    if (card !== undefined && isInPlay(state, card)) return [];
    return [{ type: 'ChaosTokenReleased', token: sealed.token, cardId: sealed.cardId }];
  });
}
