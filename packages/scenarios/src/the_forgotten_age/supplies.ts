import { supplyId, type SupplyShop } from '@arkham/engine';

/** The supplies of The Forgotten Age's campaign log, as the guide names them. */
export const FORGOTTEN_AGE_SUPPLIES = {
  provisions: supplyId('provisions'),
  medicine: supplyId('medicine'),
  rope: supplyId('rope'),
  blanket: supplyId('blanket'),
  canteen: supplyId('canteen'),
  torches: supplyId('torches'),
  compass: supplyId('compass'),
  map: supplyId('map'),
  binoculars: supplyId('binoculars'),
  chalk: supplyId('chalk'),
  pendant: supplyId('pendant'),
  gasoline: supplyId('gasoline'),
  pocketknife: supplyId('pocketknife'),
  pickaxe: supplyId('pickaxe'),
} as const;

const supplies = FORGOTTEN_AGE_SUPPLIES;

/**
 * The prologue's supplies (campaign guide, "Supplies"): 10, 7, 5 or 4 points per investigator for
 * a team of 1 to 4, Provisions and Medicine bought more than once.
 */
export const PROLOGUE_SHOP: SupplyShop = {
  points: [10, 7, 5, 4],
  offers: [
    { supply: supplies.provisions, cost: 1, repeatable: true },
    { supply: supplies.medicine, cost: 2, repeatable: true },
    { supply: supplies.rope, cost: 3 },
    { supply: supplies.blanket, cost: 2 },
    { supply: supplies.canteen, cost: 2 },
    { supply: supplies.torches, cost: 3 },
    { supply: supplies.compass, cost: 2 },
    { supply: supplies.map, cost: 3 },
    { supply: supplies.binoculars, cost: 2 },
    { supply: supplies.chalk, cost: 2 },
    { supply: supplies.pendant, cost: 1 },
  ],
};

/**
 * Resupply Point's supplies (Interlude III, after Threads of Fate), added to what each investigator
 * already carries: 8, 5, 4 or 3 points per investigator for a team of 1 to 4, Provisions, Medicine
 * and Gasoline bought more than once. Its list differs from the prologue's: no rope, torches, map
 * or pendant, but gasoline, a pocketknife and a pickaxe.
 */
export const RESUPPLY_SHOP: SupplyShop = {
  points: [8, 5, 4, 3],
  offers: [
    { supply: supplies.provisions, cost: 1, repeatable: true },
    { supply: supplies.medicine, cost: 2, repeatable: true },
    { supply: supplies.gasoline, cost: 1, repeatable: true },
    { supply: supplies.blanket, cost: 2 },
    { supply: supplies.canteen, cost: 2 },
    { supply: supplies.compass, cost: 2 },
    { supply: supplies.binoculars, cost: 2 },
    { supply: supplies.chalk, cost: 2 },
    { supply: supplies.pocketknife, cost: 2 },
    { supply: supplies.pickaxe, cost: 2 },
  ],
};
