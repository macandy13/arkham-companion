import { constantConditionHolds } from './abilities/conditions';
import { hasActiveAbilities } from './doom';
import { asArray, sum, uniqueBy } from '@arkham/util';
import {
  cardStats,
  goesToVictoryDisplay,
  printedSymbols,
  printsAbilityOn,
  printsConnectionTo,
  type CardStats,
  type EngineContext,
} from './cards';
import type {
  CoverLocation,
  DiscardEncounterCardsUntil,
  DrawCard,
  DrawEncounterCards,
  DrawWeakness,
  ShuffleEncounterDeck,
  ShuffleEncounterDiscard,
  ShuffleScenarioDeck,
  Explore,
  ExploreTarget,
  GainSurge,
  ResolveRevelation,
  ResolveRevelationOf,
  ChangeDrawer,
  UncoverLocation,
} from './commands';
import type {
  CardFlipped,
  DeckShuffled,
  EncounterCardDrawn,
  DecisionRequested,
  DrawerChanged,
  Event,
  ExplorationEnded,
  RevelationResolved,
  SurgeGained,
  WeaknessDrawn,
} from './events';
import { cardOptionLabels, requestDecision } from './decisions';
import { decisionId, type InstanceId, type InvestigatorId, optionId, targetOption } from './ids';
import {
  activeInvestigator,
  activeInvestigators,
  isActiveInvestigator,
  findInvestigator,
} from './investigators';
import { cardHasKeyword } from './card_keywords';
import { hasKeyword } from './keywords';
import { cardsInZone, matchesStats, newCardId, requireCard, type CardFilter } from './lookup';
import { shownSymbols } from './board';
import { coverEvents, matchesSymbolOf, uncoverEvents } from './covering';
import { cardMoved, shuffleZone } from './placement';
import {
  allEncounterPiles,
  encounterPilesOf,
  encounterPilesOfCard,
  encounterPilesOfZone,
  type EncounterPiles,
} from './encounter_decks';
import { discardPileOf } from './player_cards';
import { spawnEvents } from './spawn';
import { replay } from './reducer';
import { costWhileHere } from './costs_while_here';
import { CommandRejected } from './rejection';
import { shuffle } from './rng';
import type { CardInstance, Decision, GameState, Investigator, QueuedStep } from './state';
import {
  drawnZone,
  encounterDeck,
  resolvingZone,
  namedEncounterDeck,
  sameZone,
  scenarioDeck,
  setAside,
  victoryDisplay,
  type Zone,
  type ZoneOf,
} from './zone';
import { requireNotRestricted, requireNotRestrictedFor } from './restrictions';

/**
 * `DrawCard`: draws one card into the `resolving` zone and turns it face up. The card is the top
 * of `from` or the one `pick` finds; all go through `revealDrawn`, so a card taken from the
 * discard, the Cultist deck or beneath a location is revealed and placed exactly like one from the
 * encounter deck. Placing it waits: Rules Reference, "Revelation": the revelation resolves as the
 * card is drawn, before an enemy spawns or a treachery is placed or discarded, so `handle` places
 * it (`placeDrawnCard`) only after the forced effects of the reveal, and draws again for surge
 * (`surgeDraw`) after that.
 */
export function handleDrawCard(ctx: EngineContext, state: GameState, cmd: DrawCard): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const { pick } = cmd;
  if (pick === undefined)
    return drawTop(ctx, state, investigator, asArray(cmd.from)[0] ?? encounterDeck);
  // A search or a pick "from the encounter deck" (or its discard) reads the drawer's own deck:
  // The Wages of Sin's spectral deck at a Spectral location, "for all purposes".
  const piles = encounterPilesOf(ctx, state, investigator);
  const zones = asArray(cmd.from).map((zone) => drawersZone(zone, piles));
  if ('card' in pick) {
    const { zone } = requireCard(state.cards, pick.card);
    // The picked card was found by a reference, which reads the zones as written unless the
    // drawer is the window's investigator (`onDrawersDeck`), so either reading counts.
    return [...asArray(cmd.from), ...zones].some((from) => sameZone(from, zone))
      ? drawFound(ctx, state, investigator, pick.card)
      : [];
  }
  const target = findMatch(ctx, state, zones, pick.match);
  const [only, ...others] = zones;
  const fromDeck = only !== undefined && others.length === 0 && sameZone(only, piles.deck);
  if (target === undefined)
    return pick.discardSkipped && fromDeck
      ? discardDeckForDiscardMatch(ctx, state, cmd, piles, pick.match)
      : [];
  // Only a deck match has cards above it to discard; a discard match has none.
  const skipped = (pick.discardSkipped ? cardsAbove(state, piles.deck, target) : []).map((id) =>
    discardedFromDeck(ctx, state, requireCard(state.cards, id)),
  );
  return [...skipped, ...drawFound(ctx, replay(skipped, state), investigator, target)];
}

/**
 * The top card of `from`: from an encounter deck with its discard shuffled back in first when
 * the deck is empty (`drawOne`); rejected when there is none.
 */
function drawTop(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  from: Zone,
): Event[] {
  if (from.kind === 'encounterDeck')
    return (
      drawOne(ctx, state, investigator, pilesToDraw(ctx, state, investigator, from)) ??
      rejectEmptyDeck()
    );
  const [top] = cardsInZone(state, from);
  if (top === undefined) throw new CommandRejected({ code: 'nothingToDraw', zone: from });
  return revealDrawn(ctx, state, investigator, top);
}

/** A card a `pick` found: an encounter card goes through `drawOne`'s refill, any other is revealed. */
function drawFound(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  cardId: InstanceId,
): Event[] {
  const { zone } = requireCard(state.cards, cardId);
  if (zone.kind !== 'encounterDeck' && zone.kind !== 'encounterDiscard')
    return revealDrawn(ctx, state, investigator, cardId);
  return drawOne(ctx, state, investigator, encounterPilesOfZone(zone), cardId) ?? rejectEmptyDeck();
}

/**
 * Discarding until a match turns up with no match left in the deck (Infested Pipes late in the
 * scenario): Rules Reference, "Encounter Deck": the deck runs out, so the discard – now holding
 * the whole deck – is shuffled back and the discarding goes on until the match from the discard
 * turns up. Without a match in the discard either, nothing fits and the effect resolves as far as
 * it can (Golden Rules): discarding and shuffling back would end where it started, as after Rise
 * of the Ghouls' own shuffle.
 */
function discardDeckForDiscardMatch(
  ctx: EngineContext,
  state: GameState,
  cmd: DrawCard,
  piles: EncounterPiles,
  match: CardFilter,
): Event[] {
  if (findMatch(ctx, state, [piles.discard], match) === undefined) return [];
  const discarded = cardsInZone(state, piles.deck).map((id) =>
    discardedFromDeck(ctx, state, requireCard(state.cards, id)),
  );
  const emptied = replay(discarded, state);
  const shuffled = shuffleInto(emptied, cardsInZone(emptied, piles.discard), piles.deck);
  return [...discarded, ...shuffled, ...handleDrawCard(ctx, replay(shuffled, emptied), cmd)];
}

function rejectEmptyDeck(): never {
  throw new CommandRejected({ code: 'encounterDeckEmpty' });
}

/**
 * `DrawEncounterCards`: the top cards leave the deck together (`drawnTogether`), then the drawer
 * picks which to resolve next while more than one waits (see the command). A drawer defeated by
 * one of them draws no more; the cards still waiting go back on top of the encounter deck, and the
 * "Then" part is dropped (`thenAfterDraw`).
 * With the deck and its discard both short, fewer cards (or none) are drawn and nothing is
 * refused, as for a mythos draw or a surge (`canDrawEncounter`), but the "Then" part is dropped.
 */
export function handleDrawEncounterCards(
  ctx: EngineContext,
  state: GameState,
  cmd: DrawEncounterCards,
): Event[] {
  if (cmd.cards !== undefined && !isActiveInvestigator(state, cmd.investigatorId)) {
    return returnWaiting(ctx, state, cmd.cards);
  }
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const then = cmd.then === undefined ? {} : { then: cmd.then };
  if (cmd.cards === undefined) {
    const piles = encounterPilesOf(ctx, state, investigator);
    const { events, cards } = drawnTogether(state, piles, cmd.count);
    // Rules Reference, "Then": a draw short of its count did not resolve in full, so no "Then".
    const drawn = handleDrawEncounterCards(ctx, replay(events, state), {
      type: 'DrawEncounterCards',
      investigatorId: investigator.id,
      cards,
      ...(cards.length === cmd.count ? then : {}),
    });
    return [...events, ...drawn];
  }
  const waiting = cmd.cards.filter((id) => sameZone(requireCard(state.cards, id).zone, drawnZone));
  const [next, ...others] = waiting;
  if (next === undefined) return [];
  const drawOf = (card: InstanceId): DrawCard => ({
    type: 'DrawCard',
    investigatorId: investigator.id,
    from: drawnZone,
    pick: { card },
  });
  if (others.length === 0) return handleDrawCard(ctx, state, drawOf(next));
  const labels = cardOptionLabels(ctx, state, waiting);
  return requestDecision(state, {
    id: decisionId('drawOrder'),
    kind: 'chooseCard',
    decider: { kind: 'investigator', investigatorId: investigator.id },
    prompt: 'decision.chooseDrawOrder',
    options: waiting.map((card, i) => ({
      id: targetOption(card),
      label: labels[i] ?? card,
      target: card,
      commands: [
        drawOf(card),
        {
          type: 'DrawEncounterCards',
          investigatorId: investigator.id,
          cards: waiting.filter((other) => other !== card),
          ...then,
        },
      ],
    })),
  });
}

/**
 * Puts the drawn `cards` still waiting in the `drawn` zone back on top of their encounter deck
 * (`encounterPilesOfCard`), in their deck order: a defeated drawer draws them no more.
 */
function returnWaiting(
  ctx: EngineContext,
  state: GameState,
  cards: readonly InstanceId[],
): Event[] {
  const waiting = cards.filter((id) => sameZone(requireCard(state.cards, id).zone, drawnZone));
  return [...waiting].reverse().map((id) => {
    const card = requireCard(state.cards, id);
    return cardMoved(state, card, encounterPilesOfCard(ctx, card).deck, 0);
  });
}

/**
 * The top `count` cards of the `piles`' deck, moved together to the `drawn` zone, where no
 * surge or effect on the deck reaches them. With fewer in the deck, the discard is shuffled back
 * in (Rules Reference, "Drawing Cards": "If a deck empties middraw, reset the deck and complete
 * the draw") and the rest come from the top of the new deck.
 */
function drawnTogether(
  state: GameState,
  piles: EncounterPiles,
  count: number,
): { events: Event[]; cards: InstanceId[] } {
  const take = (from: GameState, ids: readonly InstanceId[]): Event[] =>
    ids.map((id) => cardMoved(from, requireCard(from.cards, id), drawnZone));
  const first = cardsInZone(state, piles.deck).slice(0, count);
  const taken = take(state, first);
  if (first.length === count) return { events: taken, cards: [...first] };
  const emptied = replay(taken, state);
  const reset = refillIfEmpty(emptied, piles);
  const refilled = replay(reset, emptied);
  const rest = cardsInZone(refilled, piles.deck).slice(0, count - first.length);
  return {
    events: [...taken, ...reset, ...take(refilled, rest)],
    cards: [...first, ...rest],
  };
}

/**
 * The surge draw that follows `events`, the events of one `DrawCard`
 * without its forced effects: another draw from the top for the same
 * investigator if the drawn card has surge. Rules Reference, "Surge": the
 * draw comes after the card has resolved, so `handle` runs it only after the
 * card's forced effects and decisions.
 */
export function surgeDraw(events: readonly Event[]): DrawCard | undefined {
  const drawn = events.find((event) => event.type === 'EncounterCardDrawn');
  return drawn?.surge ? encounterDraw(drawn.investigatorId) : undefined;
}

/** `investigatorId` draws the top card of the encounter deck: the mythos draw, a surge. */
export function encounterDraw(investigatorId: InvestigatorId): DrawCard {
  return { type: 'DrawCard', investigatorId, from: encounterDeck };
}

/**
 * `GainSurge`: the drawn card draws again once placed (`CardInstance.gainedSurge`). A "when drawn"
 * effect giving surge (Strange Occurrences) waits behind the card's revelation question, so by the
 * time it runs the revelation may already have put the card into a threat area (Words of Power);
 * its placement is still queued then, and the surge, which only comes after the revelation, is
 * still due.
 */
export function handleGainSurge(state: GameState, cmd: GainSurge): SurgeGained[] {
  const drawn =
    requireCard(state.cards, cmd.cardId).zone.kind === 'resolving' ||
    queuedPlacementOf(state, cmd.cardId) !== undefined;
  if (!drawn) throw new CommandRejected({ code: 'notResolving', cardId: cmd.cardId });
  return [{ type: 'SurgeGained', cardId: cmd.cardId }];
}

/** The queued placement of the drawn card `id`, which names the investigator it was drawn for. */
export function queuedPlacementOf(
  state: GameState,
  id: InstanceId,
): Extract<QueuedStep, { kind: 'placeDrawnCard' }> | undefined {
  return state.meta.queue?.find(
    (step): step is Extract<QueuedStep, { kind: 'placeDrawnCard' }> =>
      step.kind === 'placeDrawnCard' && step.drawn.cardId === id,
  );
}

/**
 * `ResolveRevelation`: the players' answer to `revelationDecision`, recorded for the revealed
 * window (`windowsOpenedBy`) to open or not.
 */
export function handleResolveRevelation(
  ctx: EngineContext,
  state: GameState,
  cmd: ResolveRevelation,
): RevelationResolved[] {
  const card = requireCard(state.cards, cmd.cardId);
  // A card done by hand may already lie wherever the players put it (attached, shuffled back),
  // but only one the game runs no rules of, which has no revelation for an outside "done" to run.
  const doneByHand = cmd.byHand === true && cardStats(ctx.cards, card.code).byHand === true;
  if (card.zone.kind !== 'resolving' && !doneByHand)
    throw new CommandRejected({ code: 'notResolving', cardId: cmd.cardId });
  const { cardId, investigatorId } = cmd;
  return [
    {
      type: 'RevelationResolved',
      cardId,
      investigatorId,
      ...(cmd.cancelled && { cancelled: true }),
    },
  ];
}

/**
 * `ResolveRevelationOf`: the revealed window of a card that is not being drawn opens. A card the
 * game runs no rules of (`CardStats.byHand`) has no window to open, so it gets the by-hand page a
 * drawn one gets instead (`byHandDecision`), and the players do its revelation on the board.
 */
export function handleResolveRevelationOf(
  ctx: EngineContext,
  state: GameState,
  cmd: ResolveRevelationOf,
): Event[] {
  const card = requireCard(state.cards, cmd.cardId);
  if (card.zone.kind === 'resolving')
    throw new CommandRejected({ code: 'resolvingRevelation', cardId: cmd.cardId });
  if (cardStats(ctx.cards, card.code).byHand === true)
    return [
      { type: 'DecisionRequested', decision: byHandDecision(cmd.cardId, cmd.investigatorId) },
    ];
  return [{ type: 'RevelationResolved', cardId: cmd.cardId, investigatorId: cmd.investigatorId }];
}

/**
 * `ChangeDrawer`: the drawn card's open question is asked of the new drawer instead (the
 * treachery's `revelationDecision`, the enemy's `drawnEnemyDecision`, the by-hand page's
 * `byHandDecision`), who then also places it and surges for it (`DrawerChanged`), so a drawn enemy
 * spawns for them. Every card that hands a draw over takes only "a non-peril encounter card", so
 * peril refuses it, and a weakness from a player deck is no encounter card yet when they are played
 * (FAQ on "Let me handle this!"), so it is refused too.
 */
export function handleChangeDrawer(
  ctx: EngineContext,
  state: GameState,
  cmd: ChangeDrawer,
): DrawerChanged[] {
  const { cardId } = cmd;
  const card = requireCard(state.cards, cardId);
  const asked = askedOfDrawer(state, cardId);
  if (card.zone.kind !== 'resolving' || asked?.decider.kind !== 'investigator')
    throw new CommandRejected({ code: 'notResolving', cardId });
  refuseHandOver(ctx, card);
  const from = asked.decider.investigatorId;
  const investigatorId = activeInvestigator(state, cmd.investigatorId).id;
  if (investigatorId === from)
    throw new CommandRejected({ code: 'alreadyDrawer', cardId, investigatorId });
  return [
    {
      type: 'DrawerChanged',
      cardId,
      from,
      investigatorId,
      decision: askAgain(asked, cardId, investigatorId),
    },
  ];
}

/** The decision `asked` (`askedOfDrawer`) of the drawn card `cardId`, asked of `investigatorId` instead. */
function askAgain(asked: Decision, cardId: InstanceId, investigatorId: InvestigatorId): Decision {
  if (asked.kind === 'byHand') return byHandDecision(cardId, investigatorId);
  if (isDrawnEnemyDecision(asked)) return drawnEnemyDecision(cardId, investigatorId);
  return revelationDecision(cardId, investigatorId);
}

/** The question or by-hand page the drawn card `cardId` waits on, if any (`asksDrawer`). */
function askedOfDrawer(state: GameState, cardId: InstanceId): Decision | undefined {
  return state.pending.find((decision) => decision.subject === cardId && asksDrawer(decision));
}

/** Whether `decision` is one a drawn card asks its drawer before it resolves. */
function asksDrawer(decision: Decision): boolean {
  return (
    isRevelationDecision(decision) || isDrawnEnemyDecision(decision) || decision.kind === 'byHand'
  );
}

/** Refuses to hand over a weakness from a player deck or a card with peril (`handleChangeDrawer`). */
function refuseHandOver(ctx: EngineContext, card: CardInstance): void {
  if (card.owner !== undefined)
    throw new CommandRejected({ code: 'weaknessDraw', cardId: card.id });
  if (hasKeyword(cardStats(ctx.cards, card.code), 'peril'))
    throw new CommandRejected({ code: 'perilDraw', cardId: card.id });
}

/** Whether `card` may be handed over at all: no weakness from a player deck, no peril. */
function handsOver(ctx: EngineContext, card: CardInstance): boolean {
  return card.owner === undefined && !hasKeyword(cardStats(ctx.cards, card.code), 'peril');
}

/** Every active investigator but `drawer`, in seat order. */
function othersThan(state: GameState, drawer: InvestigatorId | undefined): InvestigatorId[] {
  return activeInvestigators(state)
    .map(({ id }) => id)
    .filter((id) => id !== drawer);
}

/**
 * Who may take over the drawn card `decision` asks about (`ChangeDrawer`): every other
 * investigator still in the game, while it waits for its question or by-hand page, is
 * no weakness from a player deck and has no peril; none for any other decision. The play screen
 * offers them as Hand over.
 */
export function drawerChoices(
  ctx: EngineContext,
  state: GameState,
  decision: Decision,
): InvestigatorId[] {
  const { decider, subject } = decision;
  if (decider.kind !== 'investigator' || subject === undefined) return [];
  if (!asksDrawer(decision)) return [];
  const card = state.cards[subject];
  if (card?.zone.kind !== 'resolving' || !handsOver(ctx, card)) return [];
  return othersThan(state, decider.investigatorId);
}

/** What every `revelationDecision`'s id starts with, before the card's instance id. */
const REVELATION_ID_PREFIX = 'revelation:';

/** Whether `decision` is a drawn treachery's question before its revelation (`revelationDecision`). */
export function isRevelationDecision(decision: Pick<Decision, 'id'>): boolean {
  return decision.id.startsWith(REVELATION_ID_PREFIX);
}

/** The id of `revelationDecision`'s option that cancels the revelation, which a bot looks for. */
export const CANCEL_REVELATION_OPTION = optionId('cancel');

/**
 * The question a drawn treachery asks its drawer before its revelation: resolve it, or cancel
 * it with a card such as Ward of Protection ("When you draw a non-weakness treachery card"),
 * which the players hold in their hands, out of the app's sight. So every treachery asks, and
 * the players offer the cancel only where their card fits.
 */
function revelationDecision(cardId: InstanceId, investigatorId: InvestigatorId): Decision {
  const answer = (cancelled: boolean): ResolveRevelation => ({
    type: 'ResolveRevelation',
    cardId,
    investigatorId,
    ...(cancelled && { cancelled: true }),
  });
  return {
    id: decisionId(`${REVELATION_ID_PREFIX}${cardId}`),
    kind: 'confirm',
    subject: cardId,
    prompt: 'decision.revelation',
    decider: { kind: 'investigator', investigatorId },
    options: [
      { id: optionId('resolve'), label: 'decision.resolveRevelation', commands: [answer(false)] },
      {
        id: CANCEL_REVELATION_OPTION,
        label: 'decision.cancelRevelation',
        commands: [answer(true)],
      },
    ],
  };
}

/**
 * The by-hand page of a drawn card the game runs no rules of (MH.8b): the card waits in
 * `resolving` while the players do its text on the board with the by-hand steps the decision
 * accepts meanwhile (Move to…, Remind: `CommandSpec.byHand`), then say they are done. Done
 * resolves its revelation like `revelationDecision`'s answer, with no ability to run, so the card
 * is placed as any drawn treachery (discarded) unless the players have moved it already.
 */
function byHandDecision(cardId: InstanceId, investigatorId: InvestigatorId): Decision {
  return {
    id: decisionId(`byHand:${cardId}`),
    kind: 'byHand',
    subject: cardId,
    prompt: 'decision.byHand',
    decider: { kind: 'investigator', investigatorId },
    options: [
      {
        id: optionId('done'),
        label: 'decision.doneByHand',
        commands: [{ type: 'ResolveRevelation', cardId, investigatorId, byHand: true }],
      },
    ],
  };
}

/** The prompt of every `drawnEnemyDecision`, which tells it apart in a `DecisionView` too. */
const DRAWN_ENEMY_PROMPT = 'decision.drawnEnemy';

/**
 * Whether `decision` is a drawn enemy's page before it spawns (`drawnEnemyDecision`), told by its
 * prompt, so the play screen can read it from a `DecisionView` as well.
 */
export function isDrawnEnemyDecision(decision: Pick<Decision, 'prompt'>): boolean {
  return decision.prompt === DRAWN_ENEMY_PROMPT;
}

/**
 * The page a drawn enemy waits on in `resolving` before its revelation and spawn: the drawer sees
 * it first, as they see a drawn treachery, and the players may hand it over there ("after …
 * draws … but before resolving that card's effects", `ChangeDrawer`). Its one answer resolves the
 * revelation, so a revealed ability opens then, and the queued `placeDrawnCard` spawns it.
 */
function drawnEnemyDecision(cardId: InstanceId, investigatorId: InvestigatorId): Decision {
  return {
    id: decisionId(`drawnEnemy:${cardId}`),
    kind: 'confirm',
    subject: cardId,
    prompt: DRAWN_ENEMY_PROMPT,
    decider: { kind: 'investigator', investigatorId },
    options: [
      {
        id: optionId('spawn'),
        label: 'decision.spawnEnemy',
        commands: [{ type: 'ResolveRevelation', cardId, investigatorId }],
      },
    ],
  };
}

/**
 * Whether the investigator can draw an encounter card: they are still in the
 * scenario and the deck they draw from (`encounterPilesOf`) or its discard has a card. A mythos
 * draw or a surge without either is skipped rather than refused.
 */
export function canDrawEncounter(
  ctx: EngineContext,
  state: GameState,
  investigatorId: InvestigatorId,
): boolean {
  const investigator = findInvestigator(state, investigatorId);
  if (investigator === undefined || !isActiveInvestigator(state, investigatorId)) return false;
  return cardsInPiles(state, encounterPilesOf(ctx, state, investigator)) > 0;
}

/**
 * The first card of `zones` that fulfils every field of `match`, each zone top-down in order;
 * none when no card matches.
 */
function findMatch(
  ctx: EngineContext,
  state: GameState,
  zones: readonly Zone[],
  match: CardFilter,
): InstanceId | undefined {
  return zones
    .flatMap((zone) => cardsInZone(state, zone))
    .find((id) => matchesStats(cardStats(ctx.cards, requireCard(state.cards, id).code), match));
}

/**
 * `zone` as `piles`, the drawer's encounter deck and discard, read it: the plain encounter deck or
 * discard becomes theirs, any other zone (a named deck, the Cultist deck) stays as it is.
 */
function drawersZone(zone: Zone, piles: EncounterPiles): Zone {
  if (zone.kind === 'encounterDeck' && zone.deck === undefined) return piles.deck;
  if (zone.kind === 'encounterDiscard' && zone.deck === undefined) return piles.discard;
  return zone;
}

/** The cards of `deck` above `cardId`, top first; none when it is not in that deck. */
function cardsAbove(state: GameState, deck: Zone, cardId: InstanceId): readonly InstanceId[] {
  const cards = cardsInZone(state, deck);
  const index = cards.indexOf(cardId);
  return index < 0 ? [] : cards.slice(0, index);
}

/** `DiscardEncounterCardsUntil`: see the command. */
export function handleDiscardEncounterCardsUntil(
  ctx: EngineContext,
  state: GameState,
  cmd: DiscardEncounterCardsUntil,
): Event[] {
  const from = cmd.deck === undefined ? encounterDeck : namedEncounterDeck(cmd.deck);
  const deck = cardsInZone(state, from).map((id) => requireCard(state.cards, id));
  const matches = deck
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => matchesStats(cardStats(ctx.cards, card.code), cmd.match));
  if (matches.length === 0) return [];
  const end = matches.length < cmd.count ? deck.length : (matches[cmd.count - 1]?.index ?? 0) + 1;
  return deck.slice(0, end).map((card) => discardedFromDeck(ctx, state, card));
}

/** `card` discarded off an encounter deck onto the top of its own discard pile (`discardPileOf`). */
function discardedFromDeck(ctx: EngineContext, state: GameState, card: CardInstance): Event {
  return cardMoved(state, card, discardPileOf(ctx, card), 0);
}

/**
 * `ShuffleEncounterDeck`: the deck (the standard one, or the second deck `deck` names) in a new
 * order; an empty deck stays as it is.
 */
export function handleShuffleEncounterDeck(
  state: GameState,
  cmd: ShuffleEncounterDeck,
): DeckShuffled[] {
  return shuffleZone(state, cmd.deck === undefined ? encounterDeck : namedEncounterDeck(cmd.deck));
}

/**
 * `Explore`: the deck's cards from the top until a sought location or a non-location card. A
 * found location is set aside for its explorer (`LocationExplored`); a treachery is drawn as an
 * encounter card (`revealDrawn`, placed by `DrawCard`'s continuation). The locations passed over
 * lie next to the deck meanwhile, so they are shuffled back in at the end; the found card has left
 * the deck by then, so the shuffle can't return it. The rules shuffle them back once the action
 * has ended, after a drawn treachery resolves; shuffling with the draw is the same, as a shuffle
 * randomises the deck either way. Only an effect that reveals from the exploration deck while the
 * action resolves (Shattered Aeons' Worlds Beyond) could tell the difference. From a location with
 * an ability "when you explore while at" it, the first call only begins (`Explore.begun`).
 */
export function handleExplore(ctx: EngineContext, state: GameState, cmd: Explore): Event[] {
  // What interrupted the exploration (a treachery's damage) defeated its explorer: it ends there.
  if (cmd.begun && !isActiveInvestigator(state, cmd.investigatorId)) return [];
  const explorer = activeInvestigator(state, cmd.investigatorId);
  const standing = explorer.locationId === undefined ? undefined : state.cards[explorer.locationId];
  if (standing !== undefined) requireNotRestricted(ctx, state, standing, 'explore', explorer.id);
  requireNotRestrictedFor(ctx, state, explorer.id, 'explore', 'self');
  const zone = scenarioDeck(cmd.deck);
  const deck = cardsInZone(state, zone);
  if (deck.length === 0) {
    // An exploration under way finds nothing then (`keepsExploring`); only starting one is refused.
    if (cmd.begun) return [];
    throw new CommandRejected({ code: 'nothingToDraw', zone });
  }
  const owed = cmd.begun ? undefined : costWhileHere(ctx, state, explorer, cmd);
  if (owed !== undefined) {
    if ('question' in owed) return owed.question;
    const paid = replay([owed.payment], state);
    return [owed.payment, ...handleExplore(ctx, paid, { ...cmd, costSettled: true })];
  }
  if (
    !cmd.begun &&
    standing !== undefined &&
    printsAbilityOn(cardStats(ctx.cards, standing.code), 'explores')
  )
    return [
      { type: 'ExplorationBegan', locationId: standing.id, investigatorId: cmd.investigatorId },
    ];
  const seeking = cmd.seeking ?? 'connecting';
  const seeksTwo = seeking === 'connecting' && findsTwo(ctx, state, explorer);
  const foundBefore = cmd.begun && seeksTwo ? foundAlone(state, explorer.id) : undefined;
  const wanted = seeksTwo && foundBefore === undefined ? 2 : 1;
  const found: InstanceId[] = [];
  let passed = false;
  for (const id of deck) {
    const card = requireCard(state.cards, id);
    const stats = cardStats(ctx.cards, card.code);
    if (stats.typeCode !== 'location') {
      const explored = locationsExplored(state, explorer.id, found, foundBefore);
      const afterwards = replay(explored, state);
      const drawn = revealDrawn(ctx, afterwards, explorer, id);
      const shuffled = passed ? shuffleZone(replay(drawn, afterwards), zone) : [];
      return [...explored, ...drawn, ...shuffled];
    }
    if (seeking === 'matchingSymbol') {
      const here = explorer.locationId && state.cards[explorer.locationId];
      if (here && matchesSymbolOf(ctx, here, stats)) {
        const covered = coverEvents(ctx, state, here.id, id, explorer.id);
        const ended: ExplorationEnded = {
          type: 'ExplorationEnded',
          cardId: here.id,
          investigatorId: explorer.id,
        };
        const shuffled = passed ? shuffleZone(replay(covered, state), zone) : [];
        return [...covered, ...shuffled, ended];
      }
    } else if (isSought(ctx, state, explorer, stats, seeking)) {
      found.push(id);
      if (found.length === wanted) break;
      continue;
    }
    passed = true;
  }
  const explored = locationsExplored(state, explorer.id, found, foundBefore);
  return [...explored, ...(passed ? shuffleZone(replay(explored, state), zone) : [])];
}

/** Whether `explorer`'s location has them find 2 connecting locations (`CardStats.findsTwoWhile`). */
function findsTwo(ctx: EngineContext, state: GameState, explorer: Investigator): boolean {
  if (explorer.locationId === undefined) return false;
  const here = requireCard(state.cards, explorer.locationId);
  const { findsTwoWhile } = cardStats(ctx.cards, here.code);
  return (
    findsTwoWhile !== undefined &&
    hasActiveAbilities(ctx, state, here) &&
    constantConditionHolds(ctx, state, findsTwoWhile, here, explorer.id)
  );
}

/**
 * The location `explorer` found that waits to be placed without a second one: the first of the 2 an
 * exploration seeks, when a drawn treachery interrupted it before the second (`keepsExploring`).
 */
function foundAlone(state: GameState, explorer: InvestigatorId): InstanceId | undefined {
  return cardsInZone(state, setAside).find((id) => {
    const card = requireCard(state.cards, id);
    return card.exploredBy === explorer && card.exploredAlongside === undefined;
  });
}

/**
 * The locations `explorer` found, set aside until the players place them; two found together name
 * each other, also when the same exploration found one of them before (`foundBefore`).
 */
function locationsExplored(
  state: GameState,
  explorer: InvestigatorId,
  found: readonly InstanceId[],
  foundBefore: InstanceId | undefined,
): Event[] {
  return found.flatMap((id): Event[] => {
    const other = found.find((candidate) => candidate !== id) ?? foundBefore;
    return [
      cardMoved(state, requireCard(state.cards, id), setAside),
      {
        type: 'LocationExplored',
        cardId: id,
        investigatorId: explorer,
        ...(other !== undefined && { alongside: other }),
      },
    ];
  });
}

/**
 * Whether the location `stats` is the one an explore seeks: one a filter matches, or one the
 * explorer's location connects to. Connections are read off the card the explorer would leave, on
 * the side that is up ("Move"), so a found card printing the explorer's symbol alone doesn't count;
 * the found card's symbol is that of its revealed side, the side a single-sided exploration
 * location has.
 */
function isSought(
  ctx: EngineContext,
  state: GameState,
  explorer: Investigator,
  stats: CardStats,
  seeking: Exclude<ExploreTarget, 'matchingSymbol'>,
): boolean {
  if (seeking !== 'connecting') return matchesStats(stats, seeking);
  const here = explorer.locationId && state.cards[explorer.locationId];
  if (!here) return false;
  return printsConnectionTo(shownSymbols(ctx, here), printedSymbols(stats, 'revealed'));
}

/**
 * `CoverLocation`: the matching location the players chose goes on top (`coverEvents`), and the
 * searched deck is shuffled, also when none matched. Without a choice, the lead investigator picks
 * one of each different matching location; copies alike need no question.
 */
export function handleCoverLocation(
  ctx: EngineContext,
  state: GameState,
  cmd: CoverLocation,
): Event[] {
  const location = requireCard(state.cards, cmd.locationId);
  if (location.zone.kind !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId: location.id });
  const zone = scenarioDeck(cmd.deck);
  const matching = cardsInZone(state, zone).filter((id) =>
    matchesSymbolOf(ctx, location, cardStats(ctx.cards, requireCard(state.cards, id).code)),
  );
  if (cmd.topId !== undefined && !matching.includes(cmd.topId))
    throw new CommandRejected({
      code: 'symbolMismatch',
      cardId: cmd.topId,
      locationId: location.id,
    });
  const choices = uniqueBy(matching, (id) => requireCard(state.cards, id).code);
  const topId = cmd.topId ?? (choices.length === 1 ? choices[0] : undefined);
  if (topId === undefined && choices.length > 1) {
    const labels = cardOptionLabels(ctx, state, choices);
    return requestDecision(state, {
      id: decisionId(`cover:${location.id}`),
      kind: 'chooseCard',
      subject: location.id,
      decider: { kind: 'lead' },
      prompt: 'decision.chooseCoveringLocation',
      options: choices.map((id, i) => ({
        id: targetOption(id),
        label: labels[i] ?? id,
        target: id,
        commands: [{ ...cmd, topId: id }],
      })),
    });
  }
  const covered = topId === undefined ? [] : coverEvents(ctx, state, location.id, topId);
  return [...covered, ...shuffleZone(replay(covered, state), zone)];
}

/**
 * `UncoverLocation`: the location beneath takes its place again (`uncoverEvents`); one sent into a
 * scenario deck is shuffled in.
 */
export function handleUncoverLocation(
  ctx: EngineContext,
  state: GameState,
  cmd: UncoverLocation,
): Event[] {
  const uncovered = uncoverEvents(ctx, state, cmd);
  if (cmd.to.kind !== 'scenarioDeck') return uncovered;
  return [...uncovered, ...shuffleZone(replay(uncovered, state), cmd.to)];
}

/** `ShuffleScenarioDeck`: that deck in a new order; an empty deck stays as it is. */
export function handleShuffleScenarioDeck(
  state: GameState,
  cmd: ShuffleScenarioDeck,
): DeckShuffled[] {
  return shuffleZone(state, scenarioDeck(cmd.deck));
}

/**
 * `ShuffleEncounterDiscard`: the whole discard goes into the encounter deck,
 * which is then shuffled. Rules Reference, "Discard Piles": shuffling an empty
 * discard pile into a deck does not shuffle the deck, so that yields nothing.
 */
export function handleShuffleEncounterDiscard(
  ctx: EngineContext,
  state: GameState,
  cmd: ShuffleEncounterDiscard,
): Event[] {
  if (cmd.ifDeckEmpty) return refillEmptyDecks(ctx, state);
  const piles = encounterPilesOfZone(
    cmd.deck === undefined ? encounterDeck : namedEncounterDeck(cmd.deck),
  );
  return shuffleInto(state, cardsInZone(state, piles.discard), piles.deck);
}

/**
 * The cards a surge chain that starts with the draw in `events` can draw (`TriggerBudget`): those
 * in the encounter decks and their discards (`encounterCardCount`), plus a first card drawn from
 * elsewhere, which is none of them: a weakness from a player deck (not in `state` yet), a card
 * from the Cultist deck or beneath a location (`DrawCard`).
 */
export function surgeChainCards(
  ctx: EngineContext,
  state: GameState,
  events: readonly Event[],
): number {
  const drawn = events.find((event) => event.type === 'EncounterCardDrawn');
  const from = drawn && state.cards[drawn.cardId]?.zone.kind;
  const fromElsewhere =
    drawn !== undefined && from !== 'encounterDeck' && from !== 'encounterDiscard' ? 1 : 0;
  return encounterCardCount(ctx, state) + fromElsewhere;
}

/**
 * Cards in the encounter decks and their discards, i.e. how many cards could still be drawn: all
 * decks, as a surge chain can move between them with its drawer.
 */
export function encounterCardCount(ctx: EngineContext, state: GameState): number {
  return sum(allEncounterPiles(ctx).map((piles) => cardsInPiles(state, piles)));
}

/** Cards in one encounter deck and its discard. */
function cardsInPiles(state: GameState, piles: EncounterPiles): number {
  return cardsInZone(state, piles.deck).length + cardsInZone(state, piles.discard).length;
}

/**
 * Draws `target` (default: the top card of the `piles`' deck) into the
 * `resolving` zone and reveals it. `undefined` when there is no card left to
 * draw.
 */
function drawOne(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  piles: EncounterPiles,
  target?: InstanceId,
): Event[] | undefined {
  // Draws keep the deck refilled themselves; an empty deck with a discard can
  // still come from a manual correction or a setup, and the rule applies then too.
  const refill = refillIfEmpty(state, piles);
  const cardId = target ?? cardsInZone(replay(refill, state), piles.deck)[0];
  if (cardId === undefined) return undefined;
  return [...refill, ...revealDrawn(ctx, replay(refill, state), investigator, cardId)];
}

/**
 * `DrawWeakness`: the weakness comes into the game as a new card the drawer owns, and is then
 * drawn like an encounter card (`revealDrawn`), so its revelation, peril, surge and placement are
 * the encounter draw's.
 */
export function handleDrawWeakness(
  ctx: EngineContext,
  state: GameState,
  cmd: DrawWeakness,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const { typeCode } = cardStats(ctx.cards, cmd.code);
  if (typeCode !== 'enemy' && typeCode !== 'treachery')
    throw new CommandRejected({ code: 'notAWeaknessToDraw', cardCode: cmd.code });
  const drawn: WeaknessDrawn = {
    type: 'WeaknessDrawn',
    cardId: newCardId(state, `${investigator.id}:weakness`),
    code: cmd.code,
    investigatorId: investigator.id,
  };
  return [drawn, ...revealDrawn(ctx, replay([drawn], state), investigator, drawn.cardId)];
}

/**
 * Moves `cardId` into the `resolving` zone and reveals it as drawn by `investigator`; a treachery
 * whose revelation the app resolves asks the players first (`revelationDecision`), an enemy waits
 * on its page before it spawns where the players see it first (`drawnEnemyDecision`,
 * `GameMeta.atTable`), and a card the game runs no rules of
 * (`CardStats.byHand`) waits for them to do it by hand (`byHandDecision`).
 */
function revealDrawn(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  cardId: InstanceId,
): Event[] {
  const card = requireCard(state.cards, cardId);
  const stats = cardStats(ctx.cards, card.code);
  // A revelation the app resolves asks, and a card it runs no rules of waits on its by-hand page;
  // a treachery without a revealed ability asks nothing, its text being left to the players. An
  // enemy waits on its own page whatever its rules where the players see drawn enemies first
  // (`GameMeta.atTable`), and spawns once that is answered; any other drawn card marked
  // by hand waits on its page too (a story asset shuffled into the encounter
  // deck, "Jazz" Mulligan: "Revelation – Put him into play at your location").
  const enemy = stats.typeCode === 'enemy';
  const asksSpawn = enemy && state.meta.atTable === true;
  const byHand = !enemy && stats.byHand === true;
  const asksRevelation =
    asksSpawn || byHand || (stats.typeCode === 'treachery' && printsAbilityOn(stats, 'revealed'));
  const drawn: EncounterCardDrawn = {
    type: 'EncounterCardDrawn',
    investigatorId: investigator.id,
    cardId,
    peril: hasKeyword(stats, 'peril'),
    surge: cardHasKeyword(ctx, state, card, 'surge'),
    ...(card.zone.kind === 'encounterDeck' && { fromEncounterDeck: true }),
    ...(asksRevelation && { asksRevelation: true }),
  };
  const resolving = cardMoved(state, card, resolvingZone);
  const revealed: CardFlipped = { type: 'CardFlipped', cardId, faceUp: true };
  const decision = asksSpawn
    ? drawnEnemyDecision(cardId, investigator.id)
    : byHand
      ? byHandDecision(cardId, investigator.id)
      : revelationDecision(cardId, investigator.id);
  const asked: DecisionRequested[] = asksRevelation
    ? [{ type: 'DecisionRequested', decision }]
    : [];
  return [drawn, resolving, revealed, ...asked];
}

/**
 * The rest of a `DrawCard` once the drawn card's revelation has
 * resolved: the card is placed (`placement`), and if that left the deck
 * empty the discard is shuffled back in, so a discarded card is in the deck
 * again before the next draw. A card the revelation has already moved out of
 * `resolving` (`putIntoThreatArea`) is not placed, but the deck is still
 * refilled. A drawer who has left the scenario meanwhile
 * has no location or threat area to take the card (`withoutDrawer`).
 */
export function placeDrawnCard(
  ctx: EngineContext,
  state: GameState,
  drawn: EncounterCardDrawn,
): Event[] {
  const card = requireCard(state.cards, drawn.cardId);
  if (card.zone.kind !== 'resolving') return refillEmptyDecks(ctx, state);
  const drawer = findInvestigator(state, drawn.investigatorId);
  const stats = cardStats(ctx.cards, card.code);
  const placed =
    drawer?.status === 'active'
      ? placement(ctx, state, stats, card.id, drawer)
      : withoutDrawer(ctx, state, stats, card);
  return [...placed, ...refillEmptyDecks(ctx, replay(placed, state))];
}

/**
 * Rules Reference: "If the encounter deck is empty, shuffle the encounter
 * discard pile back into the encounter deck." Nothing while the deck has cards
 * or the discard is empty. Each deck takes back only its own discard (The Wages of Sin: "Each of
 * the two encounter decks have their own discard pile").
 */
function refillIfEmpty(state: GameState, piles: EncounterPiles): Event[] {
  if (cardsInZone(state, piles.deck).length > 0) return [];
  return shuffleInto(state, cardsInZone(state, piles.discard), piles.deck);
}

/** `refillIfEmpty` for every encounter deck of the scenario, since a placed card may have emptied any. */
function refillEmptyDecks(ctx: EngineContext, state: GameState): Event[] {
  return allEncounterPiles(ctx).reduce<Event[]>(
    (events, piles) => [...events, ...refillIfEmpty(replay(events, state), piles)],
    [],
  );
}

/**
 * The piles a draw from `from` takes from: a named deck its own, and the plain encounter deck the
 * one the drawer uses where they are (`encounterPilesOf`), since an effect that names no deck
 * means the drawer's (The Wages of Sin: "unless otherwise noted").
 */
function pilesToDraw(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  from: ZoneOf<'encounterDeck'>,
): EncounterPiles {
  return from.deck === undefined
    ? encounterPilesOf(ctx, state, investigator)
    : encounterPilesOfZone(from);
}

/**
 * The events that place a drawn card, which waits in the `resolving` zone.
 * An enemy spawns (spawn instruction, engagement) like `SpawnEnemy`, with
 * the drawer as fallback location; every other card goes to the top of the
 * discard, unless its revelation put it somewhere else (`putIntoThreatArea`,
 * `attachToLocation`, `attachTo`). It runs once the revelation has resolved, a revelation test's answer
 * included (Rules Reference: a card is discarded after its revelation
 * resolves).
 */
function placement(
  ctx: EngineContext,
  state: GameState,
  stats: CardStats,
  cardId: InstanceId,
  investigator: Investigator,
): Event[] {
  if (stats.typeCode === 'enemy')
    return spawnEvents(ctx, state, cardId, { investigatorId: investigator.id });
  const card = requireCard(state.cards, cardId);
  // A treachery with victory points or vengeance goes to the victory display as its revelation
  // completes (Rules Reference, "Victory Display", "Vengeance X").
  if (goesToVictoryDisplay(stats)) return [cardMoved(state, card, victoryDisplay)];
  // Index 0 is the top, and the discard's top is what "topmost" effects look for.
  return [cardMoved(state, card, discardPileOf(ctx, card), 0)];
}

/**
 * The placement of a drawn card whose drawer was eliminated by its
 * revelation. An enemy with a spawn instruction still spawns there, since
 * the instruction does not need the drawer; without one it would spawn
 * engaged with the drawer, an instruction that can no longer be fulfilled,
 * so it is discarded (2026 Core rulebook p. 19). Any other card is
 * discarded, as the drawer's threat area and location are gone with them.
 * The rules have no explicit ruling on this case (rules.md, "Encounter
 * draws").
 */
function withoutDrawer(
  ctx: EngineContext,
  state: GameState,
  stats: CardStats,
  card: CardInstance,
): Event[] {
  if (stats.typeCode === 'enemy' && stats.spawnAt !== undefined)
    return spawnEvents(ctx, state, card.id, {});
  if (stats.typeCode === 'treachery' && goesToVictoryDisplay(stats))
    return [cardMoved(state, card, victoryDisplay)];
  return [cardMoved(state, card, discardPileOf(ctx, card), 0)];
}

/**
 * Moves `cardIds` into `zone` and shuffles the whole zone with the state's
 * RNG. The shuffled order is in the event, so replaying never draws random
 * numbers. Nothing for an empty list, so an empty discard does not shuffle.
 */
function shuffleInto(state: GameState, cardIds: readonly InstanceId[], zone: Zone): Event[] {
  if (cardIds.length === 0) return [];
  const moves = cardIds.map((cardId) => cardMoved(state, requireCard(state.cards, cardId), zone));
  const remaining = cardsInZone(state, zone).filter((id) => !cardIds.includes(id));
  const [order, rngState] = shuffle([...remaining, ...cardIds], state.meta.rngState);
  const shuffled: DeckShuffled = { type: 'DeckShuffled', zone, order, rngState };
  return [...moves, shuffled];
}
