import { cardStats, type CardStats, type EngineContext } from './cards';
import type { AttachPlayerCard } from './commands';
import { isInPlay } from './doom';
import { encounterPilesOfCard } from './encounter_decks';
import type { PlayerCardAttached } from './events';
import { newCardId, requireCard } from './lookup';
import { CommandRejected } from './rejection';
import type { CardInstance, GameState } from './state';
import { outOfGame, type Zone } from './zone';

/**
 * Whether `card` is a player card, which goes back to its owner rather than to the encounter
 * discard: an asset or an event the players put on the table (one they attached), or a weakness
 * drawn from a player deck (`CardInstance.owner`) or of an encounter set (`CardStats.weakness`). A
 * story asset is an asset too, but of an encounter set.
 */
function isPlayerCard(ctx: EngineContext, card: CardInstance): boolean {
  const stats = cardStats(ctx.cards, card.code);
  return card.owner !== undefined || stats.weakness === true || isPlayerCardStats(stats);
}

/**
 * Where `card` goes when it is discarded: its encounter deck's discard (`encounterPilesOfCard`), or
 * out of the scenario for a player card (`isPlayerCard`), since the app doesn't track the players'
 * discard piles.
 */
export function discardPileOf(ctx: EngineContext, card: CardInstance): Zone {
  return isPlayerCard(ctx, card) ? outOfGame : encounterPilesOfCard(ctx, card).discard;
}

/**
 * `AttachPlayerCard`: a new card attached to an enemy or a location in play. Its ID counts up per
 * host, so it stays the same on replay.
 */
export function handleAttachPlayerCard(
  ctx: EngineContext,
  state: GameState,
  cmd: AttachPlayerCard,
): PlayerCardAttached[] {
  const host = requireCard(state.cards, cmd.hostId);
  const hostType = cardStats(ctx.cards, host.code).typeCode;
  if (!isInPlay(state, host) || (hostType !== 'enemy' && hostType !== 'location'))
    throw new CommandRejected({ code: 'invalidAttachmentHost', cardId: host.id });
  const card = cardStats(ctx.cards, cmd.code);
  if (!isPlayerCardStats(card))
    throw new CommandRejected({ code: 'notAPlayerCard', cardCode: cmd.code });
  if (card.attachesTo !== undefined && card.attachesTo !== hostType)
    throw new CommandRejected({ code: 'invalidAttachmentHost', cardId: host.id });
  return [
    {
      type: 'PlayerCardAttached',
      cardId: newCardId(state, `${host.id}:player_card`),
      code: cmd.code,
      hostId: host.id,
    },
  ];
}

/** Whether `card` is a player asset or event: no encounter set (a story asset has one). */
export function isPlayerCardStats({ typeCode, encounterCode }: CardStats): boolean {
  return (typeCode === 'asset' || typeCode === 'event') && encounterCode === undefined;
}
