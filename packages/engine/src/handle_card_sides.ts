import { revealEvents } from './board';
import { cardStats, type EngineContext } from './cards';
import type { FlipCard, SwapCard } from './commands';
import { isInPlay } from './doom';
import type { CardCodeChanged, CardFlipped, TokensChanged } from './events';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import { TOKEN_KINDS, type GameState } from './state';

/**
 * `FlipCard`: a card with a back of its own becomes that card, without leaving play, so it gets no
 * new clues (RR "Re-revealing Locations": a location with two revealed sides that flips places no
 * clues); an unrevealed location is revealed as by `RevealLocation`. A revealed location is never
 * turned face down: no card asks for it, and revealing it again would place its clues a second time,
 * which the rules give only to a location that left play and came back. An act or agenda turns over
 * by advancing, and other cards print nothing on their backs.
 */
export function handleFlipCard(
  ctx: EngineContext,
  state: GameState,
  cmd: FlipCard,
): (CardCodeChanged | CardFlipped | TokensChanged)[] {
  const card = requireCard(state.cards, cmd.cardId);
  const stats = cardStats(ctx.cards, card.code);
  if (stats.back !== undefined)
    return [{ type: 'CardCodeChanged', cardId: card.id, code: stats.back }];
  if (stats.typeCode !== 'location' || card.faceUp)
    throw new CommandRejected({ code: 'noOtherSide', cardId: card.id });
  return revealEvents(ctx, state, card.id);
}

/**
 * `SwapCard`: the card must be in play and its version out of play. They trade codes rather than
 * places, so the version is where the card was with everything the state keeps by the card's ID
 * (tokens, attachments, enemies and investigators at it, connections, its map cell), and the
 * replaced card waits out of play as the version did, ready to be swapped back; its tokens leave
 * play with it unless the command moves them to the version. A location's
 * version enters play unrevealed, as any location does unless a card says otherwise (Core Rulebook,
 * "Putting locations into play"), so its reveal places its own clues.
 */
export function handleSwapCard(
  ctx: EngineContext,
  state: GameState,
  cmd: SwapCard,
): (CardCodeChanged | CardFlipped | TokensChanged)[] {
  const card = requireCard(state.cards, cmd.cardId);
  const version = requireCard(state.cards, cmd.versionId);
  if (!isInPlay(state, card)) throw new CommandRejected({ code: 'cardNotInPlay', cardId: card.id });
  if (isInPlay(state, version))
    throw new CommandRejected({ code: 'cardAlreadyInPlay', cardId: version.id });
  const turnedDown: CardFlipped[] =
    card.faceUp && cardStats(ctx.cards, version.code).typeCode === 'location'
      ? [{ type: 'CardFlipped', cardId: card.id, faceUp: false }]
      : [];
  // The tokens leave play with the replaced card, as any card's do, so they go back to the pool.
  const left: TokensChanged[] =
    cmd.tokens === 'move'
      ? []
      : TOKEN_KINDS.flatMap((token) => {
          const amount = card.tokens[token] ?? 0;
          return amount > 0
            ? [{ type: 'TokensChanged', cardId: card.id, token, delta: -amount }]
            : [];
        });
  return [
    { type: 'CardCodeChanged', cardId: card.id, code: version.code },
    { type: 'CardCodeChanged', cardId: version.id, code: card.code },
    ...turnedDown,
    ...left,
  ];
}
