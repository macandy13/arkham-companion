import { describe, expect, it } from 'vitest';
import { investigatorCode, supplyId } from '../ids';
import {
  canBuyAnother,
  picksCost,
  purchaseCommands,
  shopPoints,
  type SupplyOffer,
  type SupplyShop,
} from './supply_shop';

const provisions: SupplyOffer = { supply: supplyId('provisions'), cost: 1, repeatable: true };
const rope: SupplyOffer = { supply: supplyId('rope'), cost: 3 };
const map: SupplyOffer = { supply: supplyId('map'), cost: 3 };
/** The prologue's provisions (1, more than once), rope and map (3 each), with 10, 7, 5 or 4 points each. */
const prologueShop: SupplyShop = { points: [10, 7, 5, 4], offers: [provisions, rope, map] };

describe('supply shop', () => {
  it.each([
    { teamSize: 1, points: 10 },
    { teamSize: 2, points: 7 },
    { teamSize: 3, points: 5 },
    { teamSize: 4, points: 4 },
  ])('grants $points points each to a team of $teamSize', ({ teamSize, points }) => {
    expect(shopPoints(prologueShop, teamSize)).toBe(points);
  });

  it('prices a rope and 2 provisions at 5 points', () => {
    expect(picksCost(prologueShop, { [rope.supply]: 1, [provisions.supply]: 2 })).toBe(5);
  });

  it.each([
    { what: 'a third provisions with 3 of 5 points spent', offer: provisions, can: true },
    { what: 'a map, 3 points, with 2 left', offer: map, can: false },
    { what: 'a second rope', offer: rope, can: false },
  ])('can buy $what: $can', ({ offer, can }) => {
    const ropeAndTwoProvisions = { [rope.supply]: 1, [provisions.supply]: 2 };

    expect(canBuyAnother(prologueShop, 7, ropeAndTwoProvisions, offer)).toBe(can);
  });

  it('records what roland bought in the shop’s order, leaving out what he didn’t', () => {
    const roland = investigatorCode('01001');

    expect(
      purchaseCommands(prologueShop, roland, {
        [map.supply]: 1,
        [provisions.supply]: 2,
        [rope.supply]: 0,
      }),
    ).toEqual([
      { type: 'GainSupplies', code: roland, supply: provisions.supply, count: 2 },
      { type: 'GainSupplies', code: roland, supply: map.supply, count: 1 },
    ]);
  });
});
