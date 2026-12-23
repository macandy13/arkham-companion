import { cardStats, type EngineContext } from './cards';
import type { CardCode } from './ids';
import { traitsOf } from './lookup';
import type { CardInstance, GameState, Investigator } from './state';
import {
  encounterDeck,
  encounterDiscard,
  namedEncounterDeck,
  namedEncounterDiscard,
  type EncounterDeckName,
  type ZoneOf,
} from './zone';

/** An encounter deck with its discard pile: the standard pair or a scenario's second one. */
export interface EncounterPiles {
  readonly deck: ZoneOf<'encounterDeck'>;
  readonly discard: ZoneOf<'encounterDiscard'>;
}

const standardPiles: EncounterPiles = { deck: encounterDeck, discard: encounterDiscard };

/** Every encounter deck of the running scenario, the standard one first. */
export function allEncounterPiles(ctx: EngineContext): readonly EncounterPiles[] {
  const second = secondPiles(ctx);
  return second === undefined ? [standardPiles] : [standardPiles, second];
}

/**
 * The encounter deck `investigator` draws from and discards to: the scenario's second deck while
 * they are at a location with its trait (The Wages of Sin: "for all purposes, unless otherwise
 * noted"), else the standard one.
 */
export function encounterPilesOf(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): EncounterPiles {
  const second = ctx.scenario?.secondEncounterDeck;
  const location =
    investigator.locationId === undefined ? undefined : state.cards[investigator.locationId];
  if (second === undefined || location === undefined) return standardPiles;
  return traitsOf(ctx, state, location).includes(second.trait)
    ? pilesNamed(second.name)
    : standardPiles;
}

/**
 * The encounter deck `card` belongs to, by its printed traits: a card with the second deck's trait
 * is built into that deck and discarded to its pile (The Wages of Sin: "Whenever a card with the
 * Spectral trait would be discarded, it is placed in the discard pile for the spectral encounter
 * deck"). Printed, not current, traits: the sorting rule is about the card, and a card blanked
 * while in play still goes back to the pile it came from.
 */
export function encounterPilesOfCard(ctx: EngineContext, card: CardInstance): EncounterPiles {
  return encounterPilesOfCode(ctx, card.code);
}

/** `encounterPilesOfCard` for a card by its code, as the setup builds the decks from codes. */
export function encounterPilesOfCode(ctx: EngineContext, code: CardCode): EncounterPiles {
  const second = ctx.scenario?.secondEncounterDeck;
  if (second === undefined) return standardPiles;
  return cardStats(ctx.cards, code).traits.includes(second.trait)
    ? pilesNamed(second.name)
    : standardPiles;
}

/** The piles a deck zone belongs to: its named second deck, or the standard deck. */
export function encounterPilesOfZone(
  zone: ZoneOf<'encounterDeck'> | ZoneOf<'encounterDiscard'>,
): EncounterPiles {
  return zone.deck === undefined ? standardPiles : pilesNamed(zone.deck);
}

function secondPiles(ctx: EngineContext): EncounterPiles | undefined {
  const second = ctx.scenario?.secondEncounterDeck;
  return second === undefined ? undefined : pilesNamed(second.name);
}

function pilesNamed(name: EncounterDeckName): EncounterPiles {
  return { deck: namedEncounterDeck(name), discard: namedEncounterDiscard(name) };
}
