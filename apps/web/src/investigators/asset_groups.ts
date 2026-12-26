import type { SoakAssetDef } from '@arkham/carddata';
import { containsIgnoringCase } from '@arkham/util';

/**
 * The groups the "Put into play" list shows, in its order: the allies, which most often take the
 * wounds, then the other assets with health or sanity (armor, tomes that take horror).
 */
type AssetGroup = 'allies' | 'others';

/** One group of `assetGroups`, its cards by name. */
interface AssetGroupList {
  group: AssetGroup;
  cards: readonly SoakAssetDef[];
}

/**
 * The catalog's assets with health or sanity grouped as the "Put into play" list shows them
 * (`AssetGroup`), each by name and then level, keeping only those whose name contains `search`
 * (`containsIgnoringCase`, as the weakness list's search does); a group with no card left is left out.
 */
export function assetGroups(assets: readonly SoakAssetDef[], search: string): AssetGroupList[] {
  const groupOf = (card: SoakAssetDef): AssetGroup =>
    card.traits.includes('Ally') ? 'allies' : 'others';
  const found = assets
    .filter((card) => containsIgnoringCase(card.name, search))
    .sort((a, b) => a.name.localeCompare(b.name) || a.xp - b.xp);
  return (['allies', 'others'] as const)
    .map((group) => ({ group, cards: found.filter((card) => groupOf(card) === group) }))
    .filter(({ cards }) => cards.length > 0);
}
