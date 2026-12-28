import { sum } from '@arkham/util';
import type { InvestigatorCode, SupplyId } from '../ids';
import type { GainSupplies } from './campaign_commands';

/** One supply a shop sells: its price in supply points, and whether it can be bought again. */
export interface SupplyOffer {
  readonly supply: SupplyId;
  readonly cost: number;
  /** Bought more than once (The Forgotten Age's Provisions and Medicine); else at most once. */
  readonly repeatable?: true;
}

/**
 * A supply shop (The Forgotten Age's prologue and Resupply Point): each investigator spends the
 * points their team's size grants on `offers`. Leftover points are not recorded and are lost
 * (guide, "Supplies"), so nothing outside the purchase remembers them.
 */
export interface SupplyShop {
  /** Points for each investigator in a team of 1, 2, 3 and 4 investigators. */
  readonly points: readonly [number, number, number, number];
  readonly offers: readonly SupplyOffer[];
}

/** How many of each supply one investigator buys in a shop; absent for none. */
export type SupplyPicks = Readonly<Partial<Record<SupplyId, number>>>;

/** The points each investigator of a team of `teamSize` spends in `shop`. */
export function shopPoints(shop: SupplyShop, teamSize: number): number {
  const index = Math.min(Math.max(teamSize, 1), shop.points.length) - 1;
  return shop.points[index] ?? 0;
}

/** The points `picks` cost in `shop`; a supply the shop doesn't sell costs nothing. */
export function picksCost(shop: SupplyShop, picks: SupplyPicks): number {
  return sum(shop.offers.map((offer) => offer.cost * (picks[offer.supply] ?? 0)));
}

/**
 * Whether one more of `offer` fits `picks` with `points` to spend: within the points left, and
 * once only unless the offer is repeatable.
 */
export function canBuyAnother(
  shop: SupplyShop,
  points: number,
  picks: SupplyPicks,
  offer: SupplyOffer,
): boolean {
  if (!offer.repeatable && (picks[offer.supply] ?? 0) > 0) return false;
  return picksCost(shop, picks) + offer.cost <= points;
}

/** The `GainSupplies` that record `picks` for the investigator `code`, in the shop's order. */
export function purchaseCommands(
  shop: SupplyShop,
  code: InvestigatorCode,
  picks: SupplyPicks,
): GainSupplies[] {
  return shop.offers.flatMap((offer): GainSupplies[] => {
    const count = picks[offer.supply] ?? 0;
    return count > 0 ? [{ type: 'GainSupplies', code, supply: offer.supply, count }] : [];
  });
}
