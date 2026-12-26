import type { CardCode } from './card_code';

/**
 * A player asset with health or sanity in the catalog: an ally (Guard Dog) or an item that soaks
 * damage or horror (Bulletproof Vest). The players put one into an investigator's play area so
 * the game tracks the wounds on it (`PutAssetIntoPlay`); its card data comes from here
 * (`soakAssetCardStats` in the app). Other player cards stay in the players' hands, which the app
 * doesn't track, so they are left out (`buildSoakAssets`).
 */
export interface SoakAssetDef {
  code: CardCode;
  name: string;
  traits: string[];
  /** Printed health, if any; a player card's never scales with the investigators. */
  health?: number;
  /** Printed sanity, if any. */
  sanity?: number;
  /** Experience level, 0 for a level 0 card; the "+ Ally or asset" list tells copies apart by it. */
  xp: number;
  imageSrc?: string;
}
