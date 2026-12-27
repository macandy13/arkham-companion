import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  encounterDeck,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  placeLocation,
  PlayTable,
  scenarioDeck,
  type GameState,
  type EngineContext,
  type InstanceId,
  type SkillTestResult,
} from '@arkham/engine';
import { answer, cardIn, pendingIds, stateAfter, tokensOf } from '@arkham/engine/test/utils';
import {
  ANCIENT_HALL_DECISION,
  BURIAL_PIT_DECISION,
  DOOM_OF_EZTLI_CODES,
  doomOfEztliCards,
} from './cards';

describe('Burial Pit', () => {
  const alice = investigatorId('alice');
  const camp = instanceId('camp');
  const burialPit = instanceId('burial_pit');
  /**
   * Alice at a camp printing Burial Pit's triangle explored and found it; she puts it onto the
   * map, which asks her what it costs. Three blank treacheries wait in the encounter deck, the
   * third so the deck never runs out.
   */
  const placed = (): { context: EngineContext; state: GameState } => {
    const { context, state } = newGame()
      .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['triangle'] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('top_card'), blankTreachery('top_card'), encounterDeck)
      .withCard(instanceId('second_card'), blankTreachery('second_card'), encounterDeck)
      .withCard(instanceId('deck_card'), blankTreachery('deck_card'), encounterDeck)
      .withCard(
        burialPit,
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.burialPit),
        scenarioDeck(explorationDeck),
      )
      .start();
    return {
      context,
      state: stateAfter(
        context,
        state,
        explore(alice, explorationDeck),
        placeLocation(burialPit, mapId('main'), { column: 1, row: 0 }),
      ),
    };
  };

  it('asks alice, who put it into play by exploring, to draw or place doom', () => {
    const { state } = placed();

    expect(pendingIds(state)).toEqual([BURIAL_PIT_DECISION]);
  });

  it('moves alice into Burial Pit before asking', () => {
    const { state } = placed();

    expect(state.investigators.find(({ id }) => id === alice)?.locationId).toBe(burialPit);
  });

  it.each([
    { optionId: 'doom', doom: 2, drawn: [] },
    { optionId: 'mixed', doom: 1, drawn: ['top_card'] },
    { optionId: 'draw', doom: 0, drawn: ['top_card', 'second_card'] },
  ])(
    'places $doom doom on Burial Pit and draws $drawn when alice picks $optionId',
    ({ optionId, doom, drawn }) => {
      const { context, state } = placed();

      const after = stateAfter(context, state, answer(BURIAL_PIT_DECISION, optionId));
      const drawnCards = ['top_card', 'second_card'].filter(
        (id) => after.cards[instanceId(id)]?.zone.kind !== 'encounterDeck',
      );

      expect(after.cards[burialPit]?.tokens.doom ?? 0).toBe(doom);
      expect(drawnCards).toEqual(drawn);
    },
  );
});

/** The clues and doom on `location`, none when it holds none. */
function cluesAndDoomOn(table: PlayTable, location: InstanceId): { clue: number; doom: number } {
  const tokens = table.state.cards[location]?.tokens;
  return { clue: tokens?.clue ?? 0, doom: tokens?.doom ?? 0 };
}

describe('Ancient Hall', () => {
  const alice = investigatorId('alice');
  const ancientHall = instanceId('ancient_hall');
  /**
   * Alice in Ancient Hall, which holds `clues` clues; she ends her turn and the round runs to its
   * end, where she holds `resources` resources (one fewer to start with, as the upkeep phase gives
   * her 1).
   */
  const roundEndedWith = ({ clues, resources }: { clues: number; resources: number }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(ancientHall, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.ancientHall), {
          revealed: true,
          clues,
        })
        .withInvestigator(alice, { locationId: ancientHall, tokens: { resource: resources - 1 } }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    return table;
  };

  it('asks the lead whether to flip a clue or have alice, holding 3 resources, cancel it', () => {
    const table = roundEndedWith({ clues: 2, resources: 3 });

    expect(pendingIds(table.state)).toEqual([ANCIENT_HALL_DECISION]);
  });

  it.each([
    { pick: 'flip', hall: { clue: 1, doom: 1 }, resourcesLeft: 3 },
    { pick: 'cancel', hall: { clue: 2, doom: 0 }, resourcesLeft: 0 },
  ])(
    'leaves $hall on Ancient Hall and alice $resourcesLeft resources when the lead picks $pick',
    ({ pick, hall, resourcesLeft }) => {
      const table = roundEndedWith({ clues: 2, resources: 3 });

      table.answerDecision(ANCIENT_HALL_DECISION, `scenario.theDoomOfEztli.ancientHall.${pick}`);

      expect(cluesAndDoomOn(table, ancientHall)).toEqual(hall);
      expect(tokensOf(table.state, alice).resource).toBe(resourcesLeft);
    },
  );

  it.each([
    { case: 'alice holds 2 resources', clues: 2, resources: 2, hall: { clue: 1, doom: 1 } },
    { case: 'the hall holds no clue', clues: 0, resources: 3, hall: { clue: 0, doom: 0 } },
  ])('flips without asking when $case', ({ clues, resources, hall }) => {
    const table = roundEndedWith({ clues, resources });

    expect(pendingIds(table.state)).toEqual([]);
    expect(cluesAndDoomOn(table, ancientHall)).toEqual(hall);
  });
});

describe('Grand Chamber', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const grandChamber = instanceId('grand_chamber');
  /** Alice and bob in Grand Chamber, which holds 2 clues (1 per investigator), on alice's turn. */
  const aliceAndBobInTheChamber = () =>
    PlayTable.start(
      newGame()
        .withLocation(grandChamber, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.grandChamber), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: grandChamber })
        .withInvestigator(bob, { locationId: grandChamber })
        .withTurnOf(alice),
    );

  it.each([
    { result: 'fail', chamber: { clue: 1, doom: 1 }, aliceClues: 0 },
    { result: { succeededBy: 1 }, chamber: { clue: 0, doom: 1 }, aliceClues: 1 },
    { result: { succeededBy: 2 }, chamber: { clue: 1, doom: 0 }, aliceClues: 1 },
  ] satisfies { result: SkillTestResult; [key: string]: unknown }[])(
    'leaves $chamber on Grand Chamber when alice investigates it: $result',
    ({ result, chamber, aliceClues }) => {
      const table = aliceAndBobInTheChamber();

      table.investigate(alice, { result });

      expect(cluesAndDoomOn(table, grandChamber)).toEqual(chamber);
      expect(tokensOf(table.state, alice).clue).toBe(aliceClues);
    },
  );
});
