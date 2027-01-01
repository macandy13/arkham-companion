import {
  eachEnemy,
  searchAndDraw,
  shuffleEncounterDeck,
  tokensOn,
  trait,
  type AbilityCondition,
  type CountedToken,
  type ReferenceSide,
  type RevealsAnother,
  type ScenarioReference,
  type SymbolToken,
  type SymbolTokenEffect,
  type TokenEffect,
  type Trait,
} from '@arkham/engine';

/**
 * The value one side of a reference card prints for a symbol token: the modifier (-2), a value
 * the table decides ("-X", `CountedToken`), or `null` when the effect replaces the modifier
 * ("reveal another token") and the players follow its text.
 */
type PrintedValue = number | CountedToken | null;

/**
 * What one side of a reference card prints for a symbol token, as `referenceCard` takes it: its
 * value alone, or with what the token does beyond it (`TokenEffect`, "If you fail, take 1 horror"),
 * whether it makes the tester reveal another token (`revealAnother`), and when it fails the
 * test instead of changing the skill (`failsWhile`, "If you are poisoned, this test automatically
 * fails instead").
 */
export type PrintedToken =
  | PrintedValue
  | {
      readonly value: PrintedValue;
      readonly effects?: readonly TokenEffect[];
      readonly revealsAnother?: RevealsAnother;
      readonly failsWhile?: AbilityCondition;
    };

/** "-X. X is the highest number of doom on a [[Cultist]] enemy": the most on one of them in play. */
export const mostDoomOnACultist: CountedToken = {
  kind: 'minusX',
  x: { kind: 'highest', of: tokensOn(eachEnemy({ trait: trait('Cultist') }), 'doom') },
};

/** "-X. X is the current act's number", `plus` more where the card says so. */
export function actNumber(plus: number): CountedToken {
  return { kind: 'minusX', x: { kind: 'actNumber' }, plus };
}

/** "-X. X is the current agenda's number", `plus` more where the card says so. */
export function agendaNumber(plus: number): CountedToken {
  return { kind: 'minusX', x: { kind: 'agendaNumber' }, plus };
}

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
        const { value, effects, revealsAnother, failsWhile } = withEffects(printed);
        return [
          token,
          {
            ...valueOf(value),
            effectKey,
            ...(effects && { effects }),
            ...(revealsAnother && { revealsAnother }),
            ...(failsWhile && { failsWhile }),
          },
        ];
      }),
    );
  return { easyStandard: side('easyStandard'), hardExpert: side('hardExpert') };
}

function withEffects(printed: PrintedToken): Exclude<PrintedToken, PrintedValue> {
  return printed !== null && typeof printed === 'object' && 'value' in printed
    ? printed
    : { value: printed };
}

function valueOf(value: PrintedValue): Pick<SymbolTokenEffect, 'modifier' | 'counted'> {
  if (value === null) return {};
  return typeof value === 'number' ? { modifier: value } : { counted: value };
}

/** "If you fail, …": `effects` resolve when the test the token was revealed for fails. */
export function ifYouFail(...effects: TokenEffect['effects']): TokenEffect {
  return { timing: 'failed', effects };
}

/**
 * "If you do not succeed by at least `margin`, …": `effects` resolve when the test the token was
 * revealed for fails, or passes by less than `margin`.
 */
export function unlessYouPassBy(margin: number, ...effects: TokenEffect['effects']): TokenEffect {
  return { timing: 'failed', unlessPassedBy: margin, effects };
}

/**
 * "If you fail, after this skill test, …": `effects` resolve once the failed test has ended, after
 * its results and the abilities that wait for its end.
 */
export function ifYouFailAfterTheTest(...effects: TokenEffect['effects']): TokenEffect {
  return { timing: 'afterFailedTest', effects };
}

/**
 * "Search the encounter deck and discard pile for a [`enemyTrait`] enemy, and draw it. Shuffle the
 * encounter deck." (the Hard/Expert skulls of Night of the Zealot): the tester draws the first
 * match, deck first (`searchAndDraw`), then the deck is shuffled.
 */
export function searchForEnemyAndDraw(enemyTrait: Trait): TokenEffect['effects'] {
  return [searchAndDraw({ trait: enemyTrait, typeCode: 'enemy' }), shuffleEncounterDeck()];
}

/** Effects that resolve as the token is revealed, while `condition` holds when one is given. */
export function asRevealed(
  effects: TokenEffect['effects'],
  condition?: TokenEffect['condition'],
): TokenEffect {
  return { timing: 'revealed', effects, ...(condition && { condition }) };
}

/** "Reveal another token", always or only while `condition` holds as the token comes out. */
export function revealAnother(condition?: AbilityCondition): RevealsAnother {
  return condition ? { condition } : {};
}
