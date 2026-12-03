import { revealEvents } from './board';
import { cardStats, type EngineContext } from './cards';
import type { FlipCard, SwapCard } from './commands';
import { isInPlay } from './doom';
import type { CardCodeChanged, CardFlipped, TokensChanged } from './events';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import type { GameState } from './state';

/**
 * `FlipCard`: a card with a back of its own becomes that card; a location shows its other side,
 * revealed as by `RevealLocation` (its clues placed) or turned face down again. A location is the
 * only card whose two sides share one code that turns over this way: an act or agenda turns over by
 * advancing, and other cards print nothing on their backs.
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
  if (stats.typeCode !== 'location')
    throw new CommandRejected({ code: 'noOtherSide', cardId: card.id });
  if (!card.faceUp) return revealEvents(ctx, state, card.id);
  return [{ type: 'CardFlipped', cardId: card.id, faceUp: false }];
}

/**
 * `SwapCard`: the card must be in play and its version out of play. They trade codes rather than
 * places, so the version is where the card was with everything the state keeps by the card's ID
 * (tokens, attachments, enemies and investigators at it, connections, its map cell), and the
 * replaced card waits out of play as the version did, ready to be swapped back.
 */
export function handleSwapCard(
  _ctx: EngineContext,
  state: GameState,
  cmd: SwapCard,
): [CardCodeChanged, CardCodeChanged] {
  const card = requireCard(state.cards, cmd.cardId);
  const version = requireCard(state.cards, cmd.versionId);
  if (!isInPlay(state, card)) throw new CommandRejected({ code: 'cardNotInPlay', cardId: card.id });
  if (isInPlay(state, version))
    throw new CommandRejected({ code: 'cardAlreadyInPlay', cardId: version.id });
  return [
    { type: 'CardCodeChanged', cardId: card.id, code: version.code },
    { type: 'CardCodeChanged', cardId: version.id, code: card.code },
  ];
}
