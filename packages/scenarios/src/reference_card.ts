import type {
  CountedToken,
  ReferenceSide,
  ScenarioReference,
  SymbolToken,
  SymbolTokenEffect,
} from '@arkham/engine';

/**
 * What one side of a reference card prints for a symbol token, as `referenceCard` takes it: the
 * modifier (-2), a value the table decides ("-X", `CountedToken`), or `null` when the effect
 * replaces the modifier ("reveal another token") and the players follow its text.
 */
export type PrintedToken = number | CountedToken | null;

/**
 * The reference card of the scenario whose translations sit under `scenario.<textKey>`: each
 * printed token with its effect text's key, `scenario.<textKey>.reference.<side>.<token>`, so a
 * scenario lists only what the card prints.
 */
export function referenceCard(
  textKey: string,
  sides: Readonly<Record<ReferenceSide, Partial<Record<SymbolToken, PrintedToken>>>>,
): ScenarioReference {
  const side = (name: ReferenceSide): Partial<Record<SymbolToken, SymbolTokenEffect>> =>
    Object.fromEntries(
      Object.entries(sides[name]).map(([token, printed]) => {
        const effectKey = `scenario.${textKey}.reference.${name}.${token}`;
        if (printed === null) return [token, { effectKey }];
        if (typeof printed === 'number') return [token, { modifier: printed, effectKey }];
        return [token, { counted: printed, effectKey }];
      }),
    );
  return { easyStandard: side('easyStandard'), hardExpert: side('hardExpert') };
}
