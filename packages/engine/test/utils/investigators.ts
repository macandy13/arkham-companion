import {
  blankInvestigator,
  heldTokens,
  investigatorCardStats,
  TOKEN_KINDS,
  type CardStats,
  type Command,
  type Event,
  type GameState,
  type Investigator,
  type InvestigatorId,
  type InvestigatorSeat,
  type TokenKind,
} from '../../src/index';

/**
 * Four invented investigators with distinct health and sanity, so tests about
 * prey, defeat or seat order can tell them apart. Each one's card code is its ID.
 * `investigators(n)` takes the first `n` in seat order.
 */
export const standardInvestigators: readonly Investigator[] = [
  blankInvestigator('tank', {
    seat: 0,
    health: 9,
    sanity: 5,
  }),
  blankInvestigator('seeker', {
    seat: 1,
    health: 6,
    sanity: 9,
  }),
  blankInvestigator('rogue', {
    seat: 2,
    health: 7,
    sanity: 7,
  }),
  blankInvestigator('mystic', {
    seat: 3,
    health: 5,
    sanity: 8,
  }),
];

/** The first `count` (1–4) standard investigators, lead investigator first. */
export function investigators(count: number): Investigator[] {
  if (count < 1 || count > standardInvestigators.length)
    throw new RangeError(`expected 1–4 investigators, got ${count}`);
  return standardInvestigators.slice(0, count);
}

/** The standard investigators' cards, so `compileSetup` can seat them. */
export const standardInvestigatorCards: readonly CardStats[] = standardInvestigators.map((inv) =>
  investigatorCardStats({
    code: inv.code,
    name: inv.name,
    health: inv.health,
    sanity: inv.sanity,
    skills: inv.skills,
  }),
);

/** Seats for the first `count` (1–4) standard investigators, lead investigator first. */
export function investigatorSeats(count: number): InvestigatorSeat[] {
  return investigators(count).map(({ id, code }) => ({ id, code }));
}

/** The investigator with `id` in `state` (fails the test if there is none). */
export function investigatorOf(state: GameState, id: InvestigatorId | string): Investigator {
  const found = state.investigators.find((inv) => inv.id === id);
  if (!found) throw new Error(`no investigator ${id}`);
  return found;
}

/**
 * How many tokens of each kind the investigator `id` holds in `state`, 0 for a kind they hold
 * none of (`Investigator.tokens` leaves those out), so an assertion can say "no horror".
 */
export function tokensOf(state: GameState, id: InvestigatorId | string): Record<TokenKind, number> {
  const investigator = investigatorOf(state, id);
  return Object.fromEntries(
    TOKEN_KINDS.map((token) => [token, heldTokens(investigator, token)]),
  ) as Record<TokenKind, number>;
}

/**
 * The commands among `events` the game handed over to the players (`CommandDeferred`), in order:
 * the player-card steps it cannot do itself, such as a discard from a hand or deck it doesn't know.
 */
export function deferredCommands(events: readonly Event[]): Command[] {
  return events.flatMap((event) => (event.type === 'CommandDeferred' ? [event.command] : []));
}

/**
 * How many cards `investigator` (or anyone, when left out) is told to discard at random from their
 * hand among `events`. The app doesn't know the hands, so each discard is a deferred
 * `DiscardFromHand` left to the players (`CommandDeferred`), one per card.
 */
export function randomHandDiscards(
  events: readonly Event[],
  investigator?: InvestigatorId,
): number {
  return events.filter(
    (event) =>
      event.type === 'CommandDeferred' &&
      event.command.type === 'DiscardFromHand' &&
      event.command.atRandom === true &&
      (investigator === undefined || event.command.investigatorId === investigator),
  ).length;
}
