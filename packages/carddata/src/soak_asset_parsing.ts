import { z } from 'zod';
import { normaliseCard } from './schema';
import type { SoakAssetDef } from './soak_assets';

// Apart from soak_assets.ts, so the app's start-up code, which needs only the type, doesn't pull
// in zod: this parses fetched data only (`fetchCatalog`).

/** The raw ArkhamDB fields that make a card a player asset with health or sanity. */
const RawSoakAssetSchema = z.object({
  type_code: z.literal('asset'),
  duplicate_of_code: z.null().optional(),
  // A story asset (Lita Chantler) is of an encounter set, which its scenario defines.
  encounter_code: z.null().optional(),
  health: z.number().int().nullish(),
  sanity: z.number().int().nullish(),
  xp: z.number().int().nullish(),
});

/**
 * The player assets of `rawCards` (ArkhamDB's cards list) that print health or sanity, sorted by
 * code. A reprint (`duplicate_of_code`) is left out, as it plays like its original, and so is a
 * story asset, which its scenario defines.
 */
export function buildSoakAssets(rawCards: unknown): SoakAssetDef[] {
  if (!Array.isArray(rawCards)) throw new Error('Expected an array of cards');
  return rawCards
    .flatMap((raw: unknown) => {
      const asset = RawSoakAssetSchema.safeParse(raw);
      if (!asset.success) return [];
      const { health, sanity, xp } = asset.data;
      if (health == null && sanity == null) return [];
      const card = normaliseCard(raw);
      const def: SoakAssetDef = {
        code: card.code,
        name: card.name,
        traits: card.traits,
        ...(health == null ? {} : { health }),
        ...(sanity == null ? {} : { sanity }),
        xp: xp ?? 0,
        ...(card.imageSrc === undefined ? {} : { imageSrc: card.imageSrc }),
      };
      return [def];
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}
