import { assertNever, sum } from '@arkham/util';

import { locationsInPlay } from './board';
import { cardStats, goesToVictoryDisplay, type EngineContext } from './cards';
import { enemiesAt } from './enemies';
import { investigatorsAt } from './engagement';
import { cardsInZone, requireCard } from './lookup';
import type { CardInstance, GameState } from './state';
import { victoryDisplay } from './zone';

/**
 * The victory points the scenario is worth at its end: the cards in the
 * victory display, plus each revealed location in play with victory and no
 * clues on it, which goes to the victory display as the scenario ends (Rules
 * Reference, "Victory Display"). Counted without moving those locations, so
 * the ended game stays as it was played. Resolutions turn it into experience.
 */
export function victoryPoints(ctx: EngineContext, state: GameState): number {
  return sum(
    endingVictoryDisplay(ctx, state).map((card) => ctx.cards.get(card.code)?.victory ?? 0),
  );
}

/**
 * The vengeance points of the victory display at the scenario's end (The Forgotten Age's
 * "Vengeance X"), read from the same cards as `victoryPoints`, plus each location that counts as
 * there for vengeance while their card says so (`vengeanceHolders`): resolutions add them to Yig's
 * Fury.
 */
export function vengeancePoints(ctx: EngineContext, state: GameState): number {
  const ending = endingVictoryDisplay(ctx, state);
  const held = vengeanceHolders(ctx, state).filter((card) => !ending.includes(card));
  return sum([...ending, ...held].map((card) => ctx.cards.get(card.code)?.vengeance ?? 0));
}

/**
 * The vengeance points of the cards in the victory display now, during play ("X is the number of
 * vengeance points in the victory display", The Untamed Wilds' reference card): a cleared
 * location counts only once it is there, as the scenario ends (`vengeancePoints`), but a location
 * that counts as there while its card says so counts at once (`vengeanceHolders`).
 */
export function vengeanceInDisplay(ctx: EngineContext, state: GameState): number {
  const inDisplay = cardsInZone(state, victoryDisplay).map((id) => requireCard(state.cards, id));
  return sum(
    [...inDisplay, ...vengeanceHolders(ctx, state)].map(
      (card) => ctx.cards.get(card.code)?.vengeance ?? 0,
    ),
  );
}

/**
 * The locations in play that count as in the victory display for vengeance right now
 * (`CardStats.vengeanceInDisplayWhile`: Underground Ruins, Hall of Heresy, City of the Serpents).
 */
function vengeanceHolders(ctx: EngineContext, state: GameState): CardInstance[] {
  return locationsInPlay(ctx, state).filter((card) => {
    const condition = cardStats(ctx.cards, card.code).vengeanceInDisplayWhile;
    switch (condition) {
      case undefined:
        return false;
      case 'enemyHere':
        return enemiesAt(ctx, state, card.id).length > 0;
      case 'investigatorHere':
        return investigatorsAt(state, card.id).length > 0;
      case 'noClues':
        return card.faceUp && (card.tokens.clue ?? 0) === 0;
      case 'doomHere':
        return (card.tokens.doom ?? 0) > 0;
      default:
        return assertNever(condition);
    }
  });
}

/**
 * The cards in the victory display as the scenario ends: those already there, and each revealed
 * location in play with victory or vengeance points and no clues on it, which goes there as it
 * ends.
 */
function endingVictoryDisplay(ctx: EngineContext, state: GameState): CardInstance[] {
  const inDisplay = cardsInZone(state, victoryDisplay).map((id) => requireCard(state.cards, id));
  return [...inDisplay, ...clearedLocations(ctx, state)];
}

/**
 * The revealed locations in play that go to the victory display as the scenario ends (`isCleared`),
 * in card order: they already count towards `victoryPoints`, so the screen lists them beside the
 * display's own cards (`EncounterPilesView.clearedLocations`).
 */
export function clearedLocations(ctx: EngineContext, state: GameState): CardInstance[] {
  return locationsInPlay(ctx, state).filter((card) => isCleared(ctx, card));
}

/**
 * Whether the location `card` would go to the victory display: revealed, with victory or
 * vengeance points and no clues on it. The scenario's end puts each such location there, and so
 * does a card that removes one "or places it in the victory display if it has Victory X and no
 * clues on it" (`RemoveLocation` `victory`).
 */
export function isCleared(ctx: EngineContext, card: CardInstance): boolean {
  return (
    card.faceUp &&
    (card.tokens.clue ?? 0) === 0 &&
    goesToVictoryDisplay(cardStats(ctx.cards, card.code))
  );
}
