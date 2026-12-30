import { cardStats, type EngineContext } from './cards';
import type { AssetWounds, PutAssetIntoPlay } from './commands';
import { cardsWithActiveAbilities } from './doom';
import type { AssetDefeated, AssetPutIntoPlay, TokensChanged } from './events';
import { isActiveInvestigator, requireInvestigator } from './investigators';
import { newCardId } from './lookup';
import { effectiveValue } from './modifiers';
import { discardPileOf, isPlayerCardStats } from './player_cards';
import { CommandRejected } from './rejection';
import type { CardInstance, GameState } from './state';
import type { InstanceId, InvestigatorId } from './ids';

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
 * the pool or moved onto it defeats it alike. A by-hand correction (`ManualAdjust`) runs no
 * checks, so it defeats nothing itself; an asset it leaves at its health falls at the next check.
 */
export function assetDefeatEvents(ctx: EngineContext, state: GameState): AssetDefeated[] {
  return Object.values(state.cards).flatMap((card) => {
    const by = defeatedBy(ctx, state, card);
    return by === undefined
      ? []
      : [{ type: 'AssetDefeated', cardId: card.id, to: discardPileOf(ctx, card), by }];
  });
}

/** What defeats `card` now: damage at its health (first, when both do) or horror at its sanity. */
function defeatedBy(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
): AssetDefeated['by'] | undefined {
  if (card.zone.kind !== 'playArea') return undefined;
  const limits = assetLimits(ctx, state, card);
  if (limits?.health !== undefined && (card.tokens.damage ?? 0) >= limits.health) return 'damage';
  if (limits?.sanity !== undefined && (card.tokens.horror ?? 0) >= limits.sanity) return 'horror';
  return undefined;
}

/**
 * How much damage and horror defeat an asset (`AssetDefeated`): its health and sanity, each left
 * out when the card prints none (Bulletproof Vest takes no horror). Undefined for any other card
 * and for an asset that prints neither, which takes no damage or horror at all.
 */
export interface AssetLimits {
  health?: number;
  sanity?: number;
}

/**
 * The limits of `card` (`AssetLimits`), read the same by the defeat check and the board view
 * (`CardFaceView.limits`), so the rows the players see fall when the check does.
 */
export function assetLimits(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
): AssetLimits | undefined {
  const stats = cardStats(ctx.cards, card.code);
  if (stats.typeCode !== 'asset') return undefined;
  if (stats.health === undefined && stats.sanity === undefined) return undefined;
  return {
    // The health the cards in play give it, per investigator for the scenario's player count, as an enemy's.
    ...(stats.health === undefined ? {} : { health: effectiveValue(ctx, state, card, 'health') }),
    ...(stats.sanity === undefined ? {} : { sanity: stats.sanity }),
  };
}

/**
 * The wounds the players assigned to `investigator`'s assets (`AssetWounds`), each kind placed on
 * its card (Rules Reference, "Dealing Damage/Horror": assigned, then applied at once with the
 * investigator's part); the defeat check after the batch removes an asset brought to its limit
 * (`assetDefeatEvents`). Rejects a card that isn't an asset in their play area, a kind it has no
 * limit for, more than defeats it ("no more than would defeat each asset"), a card named twice,
 * or a count that is not a whole number of 0 or more (`invalidAssetWounds`).
 */
export function assetWoundEvents(
  ctx: EngineContext,
  state: GameState,
  investigatorId: InvestigatorId,
  assets: readonly AssetWounds[],
): TokensChanged[] {
  const named = new Set<InstanceId>();
  return assets.flatMap((wounds) => {
    const { cardId, damage, horror } = wounds;
    const card = state.cards[cardId];
    const limits = card && assetLimits(ctx, state, card);
    const fits =
      card !== undefined &&
      !named.has(cardId) &&
      card.zone.kind === 'playArea' &&
      card.zone.investigatorId === investigatorId &&
      takes(damage, limits?.health, card.tokens.damage) &&
      takes(horror, limits?.sanity, card.tokens.horror);
    if (!fits) throw new CommandRejected({ code: 'invalidAssetWounds', ...wounds });
    named.add(cardId);
    return (['damage', 'horror'] as const)
      .filter((token) => wounds[token] > 0)
      .map((token): TokensChanged => ({
        type: 'TokensChanged',
        cardId,
        token,
        delta: wounds[token],
      }));
  });
}

/**
 * Whether every damage and horror dealt to an investigator now is direct (RR "Direct Damage/Direct
 * Horror"), so none of it may be assigned to their assets: a card in play with its abilities active
 * says so (`CardStats.makesWoundsDirect`, Light of Aforgomon). A card's wounds then go on the
 * investigator without asking (`handleTakeDamageAndHorror`) and an attack's answer may assign none
 * (`attackDecision`).
 */
export function woundsAreDirect(ctx: EngineContext, state: GameState): boolean {
  return cardsWithActiveAbilities(ctx, state).some(
    (card) => cardStats(ctx.cards, card.code).makesWoundsDirect === true,
  );
}

/** Whether a card at `limit` holding `held` can take `amount` more: none without a limit, at most what defeats it. */
function takes(amount: number, limit: number | undefined, held: number | undefined): boolean {
  if (!Number.isInteger(amount) || amount < 0) return false;
  if (amount === 0) return true;
  return limit !== undefined && amount <= limit - (held ?? 0);
}
