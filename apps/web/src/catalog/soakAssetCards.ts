import type { CardCatalog, SoakAssetDef } from '@arkham/carddata';
import { cardImagePath, fixed, trait, type CardStats } from '@arkham/engine';

/**
 * The `CardStats` of the catalog's player asset `def` with health or sanity, so the players can put
 * it into an investigator's play area (`PutAssetIntoPlay`) and the engine defeats it by its wounds
 * (`assetDefeatEvents`). Its abilities stay with the players, who read them on the card.
 */
export function soakAssetCardStats(def: SoakAssetDef): CardStats {
  return {
    code: def.code,
    name: def.name,
    typeCode: 'asset',
    traits: def.traits.map(trait),
    ...(def.health === undefined ? {} : { health: fixed(def.health) }),
    ...(def.sanity === undefined ? {} : { sanity: def.sanity }),
    ...(def.imageSrc === undefined ? {} : { imageSrc: cardImagePath(def.imageSrc) }),
  };
}

/** The soak assets of `catalog` as card data a game adds to its scenario's (`soakAssetCardStats`). */
export function catalogSoakAssetCards(catalog: CardCatalog): CardStats[] {
  return (catalog.soakAssets ?? []).map(soakAssetCardStats);
}
