import { describe, expect, it } from 'vitest';
import {
  PlayTable,
  byName,
  cardDbWith,
  dealDamageTo,
  encounterDeck,
  investigatorCode,
  investigatorId,
  type CampaignLog,
  type CardCode,
  type Command,
  type InstanceId,
  type InvestigatorId,
  type InvestigatorSeat,
  type ScenarioContext,
  type StoryValue,
} from '@arkham/engine';
import {
  cardIn,
  codesIn,
  deferredCommands,
  makeCampaignLog,
  onlyCopyOf,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  DUNWICH_STORY,
  LOST_IN_TIME_AND_SPACE_CODES,
  RETURN_TO_LOST_IN_TIME_AND_SPACE_CODES,
  TOWERING_LUMINOSITY_DECISION,
  UNSTABLE_VORTEX_DECISION,
  lostInTimeAndSpace,
  returnToLostInTimeAndSpace,
  returnToLostInTimeAndSpaceCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToLostInTimeAndSpaceCards, standardInvestigatorCards),
  scenario: returnToLostInTimeAndSpace,
};
const codes = RETURN_TO_LOST_IN_TIME_AND_SPACE_CODES;
const core = LOST_IN_TIME_AND_SPACE_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const encounterDiscard = { kind: 'encounterDiscard' } as const;

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A campaign log of the tank and the seeker holding the story records `records`. */
function logWith(records: Record<string, StoryValue> = {}): CampaignLog {
  return makeCampaignLog({
    investigators: [
      { ...rolandMember, code: investigatorCode(tank), name: 'Tank' },
      { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
    ],
    story: records,
    scenarioIds: [returnToLostInTimeAndSpace.id],
    position: 0,
  });
}

/** The campaign log of a game where the investigators completed the ritual in Where Doom Awaits. */
const ritualCompleted = logWith({
  [DUNWICH_STORY.ritualWasCompleted]: { kind: 'flag', value: true },
});

/** The tank and the seeker's campaign game of Return to Lost in Time and Space, set up from `log`. */
function started(log = logWith()): PlayTable {
  return PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker, campaign: log });
}

/** The tank's turn in round 1, in a game set up from `log`. */
function tankTurn(log = logWith()): PlayTable {
  const table = started(log);
  table.nextPhase();
  table.startTurn(tank);
  return table;
}

/** `who` moved to `location` by a card effect, ignoring connections. */
function moved(table: PlayTable, who: InvestigatorId, location: InstanceId): void {
  table.play({
    type: 'MoveInvestigator',
    investigatorId: who,
    to: location,
    ignoreConnections: true,
  });
}

/** The current agenda advancing, as the doom check advances it. */
const agendaAdvances: Command = { type: 'Advance', deck: 'agenda' };

/** Act 1 advanced by hand, whose reverse side puts The Edge of the Universe into play. */
function withTheEdgeOfTheUniverseInPlay(table: PlayTable): void {
  table.play({ type: 'Advance', deck: 'act' });
}

/**
 * Agendas 1 and 2 advanced, each turning up an Endless Bridge for the tank (the lead) to resolve
 * from the top of the encounter deck, so agenda 3 (v. II) is current.
 */
function atAgenda3(table: PlayTable): void {
  for (let agenda = 1; agenda <= 2; agenda++) {
    table.putOnTopOfEncounterDeck(core.endlessBridge);
    table.play(agendaAdvances);
  }
}

describe('Return to Lost in Time and Space setup', () => {
  it('puts Realms Beyond into play beside Another Dimension, spawns Yog-Sothoth there and starts everyone in Another Dimension', () => {
    const table = started();

    expect(table.board.locations.map(({ name }) => name).sort()).toEqual([
      'Another Dimension',
      'Realms Beyond',
    ]);
    expect(table.board.enemy(onlyCopyOf(table.state, core.yogSothoth)).at).toBe('Realms Beyond');
    expect(table.board.investigators.map(({ at }) => at)).toEqual([
      'Another Dimension',
      'Another Dimension',
    ]);
  });

  it('sets The Edge of the Universe, Tear Through Time and Seth Bishop aside', () => {
    expect(codesIn(started().state, { kind: 'setAside' }).sort()).toEqual(
      [core.theEdgeOfTheUniverse, core.tearThroughTime, codes.sethBishop].sort(),
    );
  });

  it('puts Breaking Through (v. II) in place of agenda 3', () => {
    expect(codesIn(started().state, { kind: 'agendaDeck' })).toEqual([
      core.allIsOne,
      core.pastPresentAndFuture,
      codes.breakingThroughV2,
      core.theEndOfAllThings,
    ]);
  });

  it.each<{ ritual: string; log: CampaignLog; act2: CardCode }>([
    { ritual: 'not completed', log: logWith(), act2: core.intoTheBeyond },
    { ritual: 'completed', log: ritualCompleted, act2: codes.intoTheBeyondV2 },
  ])('builds act 2 from $act2 when the ritual was $ritual', ({ log, act2 }) => {
    expect(codesIn(started(log).state, { kind: 'actDeck' })).toEqual([
      core.outOfThisWorld,
      act2,
      core.closeTheRift,
      core.findingANewWay,
    ]);
  });

  it('shuffles Indecipherable Stairs, Towering Luminosity and Unstable Vortex into the encounter deck with the original locations', () => {
    const deck = codesIn(started().state, encounterDeck);

    expect(deck).toEqual(
      expect.arrayContaining([
        codes.indecipherableStairs,
        codes.toweringLuminosity,
        codes.unstableVortex,
        core.dimensionalDoorway,
      ]),
    );
    expect(deck.filter((code) => code === core.tearThroughSpace)).toHaveLength(4);
  });

  it('builds the encounter deck from Beyond the Threshold and Yog-Sothoth’s Emissaries in place of The Beyond and Agents of Yog-Sothoth', () => {
    const sets = new Set(
      codesIn(started().state, encounterDeck).map((code) => cardIn(ctx.cards, code).encounterCode),
    );

    expect(sets).toContain('beyond_the_threshold');
    expect(sets).toContain('yog_sothoths_emissaries');
    expect(sets).toContain('return_to_lost_in_time_and_space');
    expect(sets).not.toContain('the_beyond');
    expect(sets).not.toContain('agents_of_yog_sothoth');
  });
});

describe('Realms Beyond', () => {
  it('keeps Yog-Sothoth from taking damage there', () => {
    const table = started();
    const yog = onlyCopyOf(table.state, core.yogSothoth);

    table.play(dealDamageTo(yog, 3));

    expect(table.state.cards[yog]?.tokens.damage ?? 0).toBe(0);
  });

  it('keeps Yog-Sothoth there when a card would move it to Another Dimension', () => {
    const table = started();
    const yog = onlyCopyOf(table.state, core.yogSothoth);

    table.moveEnemy(byName('Yog-Sothoth'), byName('Another Dimension'));

    expect(table.board.enemy(yog).at).toBe('Realms Beyond');
  });
});

describe('Return to Lost in Time and Space acts and agendas', () => {
  it('moves Yog-Sothoth to The Edge of the Universe and removes Realms Beyond, the seeker there going to Another Dimension, as agenda 3 (v. II) advances', () => {
    const table = tankTurn();
    withTheEdgeOfTheUniverseInPlay(table);
    const realms = onlyCopyOf(table.state, codes.realmsBeyond);
    moved(table, seeker, realms);
    atAgenda3(table);

    table.play(agendaAdvances);

    expect(table.board.enemy(onlyCopyOf(table.state, core.yogSothoth)).at).toBe(
      'The Edge of the Universe',
    );
    expect(table.state.cards[realms]?.zone.kind).toBe('outOfGame');
    expect(table.board.investigator(seeker).at).toBe('Another Dimension');
    expect(table.board.agenda?.name).toBe('The End of All Things');
  });

  it('moves Yog-Sothoth to Another Dimension as agenda 3 (v. II) advances without The Edge of the Universe in play', () => {
    const table = tankTurn();
    atAgenda3(table);

    table.play(agendaAdvances);

    expect(table.board.enemy(onlyCopyOf(table.state, core.yogSothoth)).at).toBe(
      'Another Dimension',
    );
    expect(table.state.cards[onlyCopyOf(table.state, codes.realmsBeyond)]?.zone.kind).toBe(
      'outOfGame',
    );
  });

  it('removes The Edge of the Universe as act 3 advances and sends the tank there to Realms Beyond instead of Another Dimension', () => {
    const table = tankTurn();
    withTheEdgeOfTheUniverseInPlay(table);
    const edge = onlyCopyOf(table.state, core.theEdgeOfTheUniverse);
    moved(table, tank, edge);
    expect(table.board.act?.name).toBe('Close the Rift');

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.state.cards[edge]?.zone.kind).toBe('outOfGame');
    expect(table.board.investigator(tank).at).toBe('Realms Beyond');
  });

  it('advances act 2 (v. II) as the tank enters The Edge of the Universe and spawns Seth Bishop there', () => {
    const table = tankTurn(ritualCompleted);
    withTheEdgeOfTheUniverseInPlay(table);

    moved(table, tank, onlyCopyOf(table.state, core.theEdgeOfTheUniverse));

    expect(table.board.act?.name).toBe('Close the Rift');
    expect(table.board.enemy(onlyCopyOf(table.state, codes.sethBishop)).at).toBe(
      'The Edge of the Universe',
    );
  });
});

describe('Return to Lost in Time and Space locations from the encounter deck', () => {
  it('puts a drawn Indecipherable Stairs into play with its 1 clue and has the tank discard the top 3 cards of his deck', () => {
    const table = tankTurn();

    const stairs = table.drawEncounterCardOf(tank, codes.indecipherableStairs);

    expect(table.board.location(stairs).clues).toBe(1);
    expect(deferredCommands(table.events)).toContainEqual(
      expect.objectContaining({ type: 'DiscardFromDeck', investigatorId: tank, amount: 3 }),
    );
  });

  it.each<{ option: string; doom: number; damage: number }>([
    { option: 'doom', doom: 1, damage: 0 },
    { option: 'damage', doom: 0, damage: 2 },
  ])(
    'puts a drawn Towering Luminosity into play with its 4 clues and $doom doom, the tank taking $damage damage, when he picks $option',
    ({ option, doom, damage }) => {
      const table = tankTurn();

      const luminosity = table.drawEncounterCardOf(tank, codes.toweringLuminosity);
      table.answerDecision(
        TOWERING_LUMINOSITY_DECISION,
        `scenario.returnToLostInTimeAndSpace.toweringLuminosity.${option}`,
      );
      if (damage > 0) table.takeWounds(tank);

      const { clues, doom: doomOnIt = 0 } = table.board.location(luminosity);
      expect([clues, doomOnIt]).toEqual([4, doom]);
      expect(table.board.investigator(tank).damage).toBe(damage);
    },
  );

  /** A Towering Luminosity with its 4 clues and the 1 doom the tank picked, the tank standing on it. */
  function onTheLuminosity(): { table: PlayTable; luminosity: InstanceId } {
    const table = tankTurn();
    const luminosity = table.drawEncounterCardOf(tank, codes.toweringLuminosity);
    table.answerDecision(
      TOWERING_LUMINOSITY_DECISION,
      'scenario.returnToLostInTimeAndSpace.toweringLuminosity.doom',
    );
    moved(table, tank, luminosity);
    return { table, luminosity };
  }

  it('flips 1 of Towering Luminosity’s clues to doom when the tank fails to investigate it and picks the flip', () => {
    const { table, luminosity } = onTheLuminosity();

    table.investigate(tank, { result: 'fail' });
    table.answerDecision(
      TOWERING_LUMINOSITY_DECISION,
      'scenario.returnToLostInTimeAndSpace.toweringLuminosity.flip',
    );

    expect(table.board.location(luminosity)).toMatchObject({ clues: 3, doom: 2 });
  });

  it('discards Towering Luminosity, the tank going to Realms Beyond, when he fails to investigate it and picks the discard', () => {
    const { table, luminosity } = onTheLuminosity();

    table.investigate(tank, { result: 'fail' });
    table.answerDecision(
      TOWERING_LUMINOSITY_DECISION,
      'scenario.returnToLostInTimeAndSpace.toweringLuminosity.discard',
    );

    expect(table.state.cards[luminosity]?.zone).toEqual(encounterDiscard);
    expect(table.board.investigator(tank).at).toBe('Realms Beyond');
  });

  it('has the tank discard the Tear Through Space in play as he draws Unstable Vortex', () => {
    const table = tankTurn();
    const tear = table.drawEncounterCardOf(tank, core.tearThroughSpace);

    table.drawEncounterCardOf(tank, codes.unstableVortex);

    expect(table.state.cards[tear]?.zone).toEqual(encounterDiscard);
  });

  /** The Unstable Vortex the tank drew, the tank standing on it. */
  function onTheVortex(): { table: PlayTable; vortex: InstanceId } {
    const table = tankTurn();
    const vortex = table.drawEncounterCardOf(tank, codes.unstableVortex);
    moved(table, tank, vortex);
    return { table, vortex };
  }

  it('has the tank draw Collapsing Reality from the top of the encounter deck when he ends his turn at Unstable Vortex and picks the draw', () => {
    const { table, vortex } = onTheVortex();
    const collapsingReality = table.putOnTopOfEncounterDeck(core.collapsingReality);

    table.endTurn(tank);
    table.answerDecision(
      UNSTABLE_VORTEX_DECISION,
      'scenario.returnToLostInTimeAndSpace.unstableVortex.draw',
    );

    expect(table.state.cards[collapsingReality]?.zone.kind).toBe('resolving');
    expect(table.state.cards[vortex]?.zone.kind).toBe('location');
  });

  it('shuffles Unstable Vortex into the encounter deck, the tank going to Realms Beyond, when he ends his turn there and picks the shuffle', () => {
    const { table, vortex } = onTheVortex();

    table.endTurn(tank);
    table.answerDecision(
      UNSTABLE_VORTEX_DECISION,
      'scenario.returnToLostInTimeAndSpace.unstableVortex.shuffle',
    );

    expect(table.state.cards[vortex]?.zone).toEqual(encounterDeck);
    expect(table.board.investigator(tank).at).toBe('Realms Beyond');
  });
});

describe('Return to Lost in Time and Space resolutions', () => {
  it('are Lost in Time and Space’s, which read The Dunwich Legacy’s epilogue', () => {
    expect(returnToLostInTimeAndSpace.resolutions).toBe(lostInTimeAndSpace.resolutions);
  });
});
