import { createContext, useContext } from 'react';
import type { InvestigatorClass } from '@arkham/carddata';
import type { InvestigatorCode } from '@arkham/engine';

/** Finds an investigator's class by their card's code (`classOf` on the loaded card catalog). */
export type InvestigatorClassLookup = (code: InvestigatorCode) => InvestigatorClass | undefined;

/**
 * The card catalog's investigator classes for the pieces the map draws (`GameScreen` provides it
 * once the catalog has loaded). A context, like `CardTextsContext`, since the pawns sit deep in the
 * map's tiles, which have no other use for the catalog; without a provider (before the catalog
 * loads, or in a test) no investigator has a class.
 */
export const InvestigatorClassContext = createContext<InvestigatorClassLookup>(() => undefined);

/** The class the investigator card `code` prints, if the loaded catalog has it. */
export function useInvestigatorClass(code: InvestigatorCode): InvestigatorClass | undefined {
  return useContext(InvestigatorClassContext)(code);
}
