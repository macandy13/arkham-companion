import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  cardStats,
  emptyState,
  encounterDeck,
  execute,
  explore,
  explorationDeck,
  investigatorCode,
  investigatorId,
  nextToDeck,
  placeLocation,
  scenario,
  scenarioDeck,
  setAside,
  zoneKey,
  type CardCode,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import { answer, stateAfter, standardInvestigatorCards } from '@arkham/engine/test/utils';
import {
  DOOM_OF_EZTLI_CODES,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheDoomOfEztli,
  returnToTheDoomOfEztliCards,
  TEMPLE_RUINS,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheDoomOfEztliCards, standardInvestigatorCards),
  scenario: returnToTheDoomOfEztli,
};
const tank = investigatorId('tank');
const exploration = scenarioDeck(explorationDeck);
const original = DOOM_OF_EZTLI_CODES;
const returnTo = RETURN_TO_THE_DOOM_OF_EZTLI_CODES;

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/**
 * A standalone game of Return to The Doom of Eztli for the tank, the setup's by-hand step (what
 * the log changes) done.
 */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: tankAlone,
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    answer('setupByHand:scenario.theDoomOfEztli.setup.fromTheLog', 'done'),
  );
}

/** Card codes in `zone`, top first. */
function codesIn(state: GameState, zone: Zone): CardCode[] {
  return (state.order[zoneKey(zone)] ?? []).map((id) => state.cards[id]!.code);
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return codesIn(state, zone).map((code) => cardStats(ctx.cards, code).name);
}

/** How many cards named `name` are in `zone`. */
function copiesIn(state: GameState, zone: Zone, name: string): number {
  return namesIn(state, zone).filter((each) => each === name).length;
}

describe('Return to The Doom of Eztli setup', () => {
  it('builds the exploration deck of the seven new Ancient locations, no treachery', () => {
    expect(codesIn(started(), exploration).sort()).toEqual(
      [
        returnTo.sealedPassage,
        returnTo.mosaicChamber,
        returnTo.tombOfTheAncients,
        returnTo.throneRoom,
        returnTo.snakePit,
        returnTo.ancientHall,
        returnTo.grandChamber,
      ].sort(),
    );
  });

  it('starts the tank at the new Entryway', () => {
    expect(codesIn(started(), { kind: 'location', mapId: TEMPLE_RUINS })).toEqual([
      returnTo.entryway,
    ]);
  });

  it('sets aside the new Harbinger of Valusia and Chamber of Time, the 3 Pit Vipers, the Relic of Ages and the Poisoned weaknesses', () => {
    const state = started();

    expect(codesIn(state, setAside)).toContain(returnTo.harbingerOfValusia);
    expect(codesIn(state, setAside)).toContain(returnTo.chamberOfTime);
    expect(copiesIn(state, setAside, 'Pit Viper')).toBe(3);
    expect(copiesIn(state, setAside, 'Relic of Ages')).toBe(1);
    expect(copiesIn(state, setAside, 'Poisoned')).toBe(4);
  });

  it('leaves the original Harbinger, Chamber of Time, Burial Pit, Underground Ruins and Secret Passage out of every zone', () => {
    const everyCode = Object.values(started().cards).map(({ code }) => code);

    for (const code of [
      original.harbingerOfValusia,
      original.chamberOfTime,
      original.entryway,
      original.ancientHall,
      original.grandChamber,
      original.burialPit,
      original.undergroundRuins,
      original.secretPassage,
    ]) {
      expect(everyCode).not.toContain(code);
    }
  });

  it('shuffles Venomous Hate and the Temporal Hunters in instead of the Venom and Temporal Flux, and the treacheries the original exploration deck took', () => {
    const state = started();

    expect(copiesIn(state, encounterDeck, 'Vengeful Serpent')).toBe(3);
    expect(copiesIn(state, encounterDeck, 'Serpent Guardian')).toBe(1);
    expect(copiesIn(state, encounterDeck, 'Wrath of Yig')).toBe(1);
    expect(copiesIn(state, encounterDeck, 'Merging Timelines')).toBe(3);
    expect(copiesIn(state, encounterDeck, 'Tindalos Alpha')).toBe(2);
    expect(copiesIn(state, encounterDeck, 'Fang of Yig')).toBe(0);
    expect(copiesIn(state, encounterDeck, 'A Tear in Time')).toBe(0);
    expect(copiesIn(state, encounterDeck, 'Ill Omen')).toBe(2);
    expect(copiesIn(state, encounterDeck, 'Deep Dark')).toBe(3);
  });

  it('keeps the Return to scenario card next to the agenda deck in place of the reference card', () => {
    expect(namesIn(started(), nextToDeck('agenda'))).toEqual(['Return to The Doom of Eztli']);
  });
});

describe('Return to The Doom of Eztli act 1, Into the Ruins', () => {
  it('shuffles the set-aside new Chamber of Time into the exploration deck as it advances', () => {
    const advanced = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    expect(codesIn(advanced, exploration)).toContain(returnTo.chamberOfTime);
    expect(codesIn(advanced, setAside)).not.toContain(returnTo.chamberOfTime);
  });
});

describe('Return to The Doom of Eztli after a successful exploration', () => {
  it('shuffles the top encounter card into the exploration deck once the found location is in play', () => {
    const state = started();
    const encounterBefore = codesIn(state, encounterDeck);

    const explored = stateAfter(ctx, state, explore(tank, explorationDeck));
    const [found] = Object.values(explored.cards).filter(({ exploredBy }) => exploredBy === tank);
    const after = stateAfter(
      ctx,
      explored,
      placeLocation(found!.id, TEMPLE_RUINS, { column: 0, row: 4 }),
    );

    expect(codesIn(after, exploration)).toHaveLength(7);
    expect(codesIn(after, exploration)).toContain(encounterBefore[0]);
    expect(codesIn(after, encounterDeck)).toEqual(encounterBefore.slice(1));
  });
});
