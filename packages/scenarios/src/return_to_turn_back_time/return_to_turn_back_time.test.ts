import { describe, expect, it } from 'vitest';
import {
  atLocation,
  cardDbWith,
  emptyState,
  encounterDeck,
  execute,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  nextToDeck,
  placeLocation,
  scenario,
  scenarioDeck,
  setAside,
  type Command,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import { answer, codesIn, copiesOf, namesIn, stateAfter } from '@arkham/engine/test/utils';
import {
  DOOM_OF_EZTLI_CODES,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTurnBackTime,
  returnToTurnBackTimeCards,
  TEMPLE_RUINS,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTurnBackTimeCards, zealotInvestigatorCards),
  scenario: returnToTurnBackTime,
};
const original = DOOM_OF_EZTLI_CODES;
const newVersion = RETURN_TO_THE_DOOM_OF_EZTLI_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const exploration = scenarioDeck(explorationDeck);
const advanceAct: Command = { type: 'Advance', deck: 'act' };

/** Roland's and Daisy's standalone game with seed 1, each by-hand setup line marked done. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, { seed: 1, difficulty: 'standard', investigators });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

describe('Return to Turn Back Time setup', () => {
  it('builds the exploration deck of the seven new Ancient locations, no treachery', () => {
    expect(codesIn(started(), exploration).sort()).toEqual(
      [
        newVersion.sealedPassage,
        newVersion.mosaicChamber,
        newVersion.tombOfTheAncients,
        newVersion.throneRoom,
        newVersion.snakePit,
        newVersion.ancientHall,
        newVersion.grandChamber,
      ].sort(),
    );
  });

  it('starts Roland and Daisy at the new Entryway', () => {
    const state = started();
    const entryway = instanceId(`${newVersion.entryway}#1`);

    expect(codesIn(state, { kind: 'location', mapId: TEMPLE_RUINS })).toEqual([
      newVersion.entryway,
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([entryway, entryway]);
  });

  it('sets aside the new Harbinger of Valusia and Chamber of Time, the 3 Pit Vipers, the Relic of Ages, Yig and the Poisoned weaknesses', () => {
    const state = started();
    const names = namesIn(ctx.cards, state, setAside);

    expect(codesIn(state, setAside)).toContain(newVersion.harbingerOfValusia);
    expect(codesIn(state, setAside)).toContain(newVersion.chamberOfTime);
    expect(copiesOf(names, 'Pit Viper')).toBe(3);
    expect(copiesOf(names, 'Relic of Ages')).toBe(1);
    expect(copiesOf(names, 'Yig')).toBe(1);
    expect(copiesOf(names, 'Poisoned')).toBe(4);
  });

  it('leaves the original cards the set replaces or removes out of every zone', () => {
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

  it('shuffles Venomous Hate and the Temporal Hunters in instead of the Venom and Temporal Flux', () => {
    const deck = namesIn(ctx.cards, started(), encounterDeck);

    expect(copiesOf(deck, 'Vengeful Serpent')).toBe(3);
    expect(copiesOf(deck, 'Merging Timelines')).toBe(3);
    expect(copiesOf(deck, 'Tindalos Alpha')).toBe(2);
    expect(copiesOf(deck, 'Fang of Yig')).toBe(0);
    expect(copiesOf(deck, 'A Tear in Time')).toBe(0);
  });

  it('keeps the Return to scenario card next to the agenda deck', () => {
    expect(namesIn(ctx.cards, started(), nextToDeck('agenda'))).toEqual([
      'Return to Turn Back Time',
    ]);
  });
});

describe('Return to Turn Back Time acts with the new Chamber of Time', () => {
  const chamberOfTime = instanceId(`${newVersion.chamberOfTime}#1`);

  it('shuffles the set-aside new Chamber of Time into the exploration deck as act 1 advances', () => {
    const state = stateAfter(ctx, started(), advanceAct);

    expect(codesIn(state, exploration)).toContain(newVersion.chamberOfTime);
    expect(codesIn(state, setAside)).not.toContain(newVersion.chamberOfTime);
  });

  it('spawns Yig in the new Chamber of Time as act 2 advances with Roland there', () => {
    const state = stateAfter(
      ctx,
      started(),
      advanceAct,
      placeLocation(chamberOfTime, TEMPLE_RUINS, { column: 0, row: 4 }),
      {
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: chamberOfTime,
        ignoreConnections: true,
      },
      advanceAct,
    );

    expect(namesIn(ctx.cards, state, atLocation(chamberOfTime))).toContain('Yig');
  });
});

describe('Return to Turn Back Time after a successful exploration', () => {
  it('shuffles the top encounter card into the exploration deck once the found location is in play', () => {
    const state = started();
    const encounterBefore = codesIn(state, encounterDeck);

    const explored = stateAfter(ctx, state, explore(roland, explorationDeck));
    const [found] = Object.values(explored.cards).filter(({ exploredBy }) => exploredBy === roland);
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
