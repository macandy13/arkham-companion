import { cardStats, type EngineContext } from './cards';
import type { PutAssetIntoPlay } from './commands';
import type { AssetDefeated, AssetPutIntoPlay } from './events';
import { isActiveInvestigator, requireInvestigator } from './investigators';
import { newCardId } from './lookup';
import { discardPileOf, isPlayerCardStats } from './player_cards';
import { CommandRejected } from './rejection';
import type { CardInstance, GameState } from './state';

/**
 * `PutAssetIntoPlay`: a new card in the investigator's play area. Its ID counts up per
 * investigator, so it stays the same on replay.
 */
export function handlePutAssetIntoPlay(
  ctx: EngineContext,
  state: GameState,
  cmd: PutAssetIntoPlay,
): AssetPutIntoPlay[] {
  const investigator = requireInvestigator(state, cmd.investigatorId);
  if (!isActiveInvestigator(state, investigator.id))
    throw new CommandRejected({ code: 'investigatorNotActive', investigatorId: investigator.id });
  const card = cardStats(ctx.cards, cmd.code);
  if (card.typeCode !== 'asset' || !isPlayerCardStats(card))
    throw new CommandRejected({ code: 'notAPlayerCard', cardCode: cmd.code });
  return [
    {
      type: 'AssetPutIntoPlay',
      cardId: newCardId(state, `${investigator.id}:asset`),
      code: cmd.code,
      investigatorId: investigator.id,
    },
  ];
}

/**
 * The assets in play areas whose damage has reached their health or whose horror has reached
 * their sanity, each to its owner's discard (Rules Reference, "Health and Damage", "Sanity and
 * Horror": a defeated asset is placed in its owner's discard pile). Checked after every batch of
 * events (`emitWithDefeatChecks` in `handle.ts`), like an enemy's health, so damage placed from
 * the pool, moved onto it or corrected by hand defeats it alike.
 */
export function assetDefeatEvents(ctx: EngineContext, state: GameState): AssetDefeated[] {
  return Object.values(state.cards).flatMap((card) => {
    const by = defeatedBy(ctx, card);
    return by === undefined
      ? []
      : [{ type: 'AssetDefeated', cardId: card.id, to: discardPileOf(ctx, card), by }];
  });
}

/** What defeats `card` now: damage at its health (first, when both do) or horror at its sanity. */
function defeatedBy(ctx: EngineContext, card: CardInstance): AssetDefeated['by'] | undefined {
  if (card.zone.kind !== 'playArea') return undefined;
  const stats = cardStats(ctx.cards, card.code);
  if (stats.typeCode !== 'asset') return undefined;
  // A player asset's health is printed as a plain number (`fixed`), never per investigator.
  if (stats.health !== undefined && (card.tokens.damage ?? 0) >= stats.health.fixed)
    return 'damage';
  if (stats.sanity !== undefined && (card.tokens.horror ?? 0) >= stats.sanity) return 'horror';
  return undefined;
}
