import type { CardCode } from './card_code';
import type { CardTexts } from './card_texts';
import type { InvestigatorDef } from './investigators';
import type { PackDef } from './packs';
import type { ReferencePictures, ReferenceTexts } from './references';
import type { SoakAssetDef } from './soak_assets';
import type { WeaknessDef } from './weaknesses';

/**
 * Everything the investigator picker needs and the scenario card's texts, fetched together and
 * cached as one unit.
 */
export interface CardCatalog {
  /**
   * The shape of the catalog (`CATALOG_FORMAT`) when it was built; a cached catalog of an older
   * shape, or one cached before this field, is fetched in full once (`loadCatalog`).
   */
  format?: number;
  investigators: InvestigatorDef[];
  packs: PackDef[];
  /**
   * The printed texts of the scenario reference cards, by card code (`buildReferences`); absent in
   * a catalog cached before the app read them, until its next refresh.
   */
  references?: Record<CardCode, ReferenceTexts>;
  /**
   * The pictures of the scenario reference cards' sides, by card code (`buildReferencePictures`);
   * absent in a catalog cached before the app read them, until its next refresh.
   */
  referencePictures?: Record<CardCode, ReferencePictures>;
  /**
   * The player weakness enemies and treacheries (`buildWeaknesses`), which a game adds to its
   * card data so an investigator can draw one (`DrawWeakness`); absent in a catalog cached before
   * the app read them, until its next refresh.
   */
  weaknesses?: WeaknessDef[];
  /**
   * The player assets with health or sanity (`buildSoakAssets`), which a game adds to its card
   * data so the players can put one into play (`PutAssetIntoPlay`); absent in a catalog cached
   * before the app read them, until its next refresh.
   */
  soakAssets?: SoakAssetDef[];
  /**
   * The game and flavour text of every card that prints any, by card code (`buildCardTexts`), for the card
   * details; absent in a catalog cached before the app read them, until its next refresh.
   */
  cardTexts?: Record<CardCode, CardTexts>;
  /** `Last-Modified` of the cards response; sent back as `If-Modified-Since` on refresh. */
  lastModified?: string;
}

/**
 * What an investigator card prints besides its stats (`InvestigatorDef`): the subname under the
 * name, the class on the shield, and the traits, ability text and flavour on the notebook page,
 * in ArkhamDB markup. A game names its investigators by card code, and the screen looks these up
 * in the catalog (`printedInvestigatorOf`), so no card text is stored with a game.
 */
export type PrintedInvestigator = Pick<
  InvestigatorDef,
  'subname' | 'factionCode' | 'traits' | 'text' | 'flavor'
>;

/** What the investigator card `code` prints, if the catalog lists it. */
export function printedInvestigatorOf(
  catalog: CardCatalog,
  code: CardCode,
): PrintedInvestigator | undefined {
  return catalog.investigators.find((investigator) => investigator.code === code);
}

/**
 * The catalog's current shape. Raise it whenever the catalog gains data an older cached copy
 * lacks (2: the investigators' traits, ability and flavour texts), or an older copy may hold the
 * wrong data (3: languages without a host of their own cached English cards; 4: the weaknesses; 5: the
 * encounter cards and every card's game text; 6: every card's flavour text; 7: the player assets
 * with health or sanity; 8: the weaknesses' by-hand pills), so
 * the app fetches it in full once instead of revalidating the old copy.
 */
export const CATALOG_FORMAT = 8;

/** Result of a refresh: `notModified` means the cached catalog is still current. */
export type CatalogFetchResult = { status: 'notModified' } | { status: 'ok'; catalog: CardCatalog };

/** The `fetch` signature the catalog loader needs; injectable so tests never hit the network. */
export type FetchFn = (
  url: string,
  init?: { headers?: Record<string, string> },
) => Promise<Response>;
