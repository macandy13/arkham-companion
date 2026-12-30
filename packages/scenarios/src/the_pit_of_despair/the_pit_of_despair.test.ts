import { describe, expect, it } from 'vitest';
import {
  decisionId,
  campaign,
  cardDbWith,
  gainClues,
  GRID_CELLS_PER_CARD,
  removeTokens,
  skillTestSuggestion,
  suggestSkillTest,
  encounterDeck,
  instanceId,
  investigatorId,
  PlayTable,
  pursuit,
  scenarioDeck,
  setAside,
  victoryDisplay,
  type Command,
  type InstanceId,
  type InvestigatorId,
  type GridCell,
  type Key,
  type ChaosToken,
  type Difficulty,
  type FloodLevel,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  daisyMember,
  makeCampaignLog,
  namesIn,
  rejectionOf,
  resolutionSummary,
  rolandMember,
} from '@arkham/engine/test/utils';
import {
  CHAMBER_CELL,
  FIRST_TUNNEL_CELLS,
  INNSMOUTH_CODES,
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  type InnsmouthMemory,
  PIT_OF_DESPAIR_CODES,
  PIT_OF_DESPAIR_RESOLUTIONS,
  THE_PIT,
  pitOfDespairCards,
  pitOfDespairResolutions,
  thePitOfDespair,
  tidalTunnelDeck,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(pitOfDespairCards, zealotInvestigatorCards),
  scenario: thePitOfDespair,
};
const codes = PIT_OF_DESPAIR_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const chamber = instanceId(`${codes.unfamiliarChamber}#1`);
/** The three Tidal Tunnels seed 1 puts left, right and below the chamber. */
const riverLeft = instanceId(`${INNSMOUTH_CODES.undergroundRiver}#1`);
const cavernRight = instanceId(`${INNSMOUTH_CODES.underwaterCavern}#1`);
const graveyardBelow = instanceId(`${codes.fishGraveyard}#1`);
const amalgam = instanceId(`${codes.theAmalgam}#1`);
const fromTheDepths = instanceId(`${codes.fromTheDepths}#1`);
const idolChamber = instanceId(`${codes.idolChamber}#1`);
const altar = instanceId(`${codes.altarToDagon}#1`);
const sealedExit = instanceId(`${codes.sealedExit}#1`);
const boneRiddenPit = instanceId(`${codes.boneRiddenPit}#1`);
const tidalPool = instanceId(`${INNSMOUTH_CODES.tidalPool}#1`);
const lurkingDeepOne = instanceId(`${INNSMOUTH_CODES.lurkingDeepOne}#1`);
const macabreMemento = instanceId(`${INNSMOUTH_CODES.macabreMemento}#1`);
const fracturedConsciousness = instanceId(`${INNSMOUTH_CODES.fracturedConsciousness}#1`);
/** A free place below the Fish Graveyard, for a location the tests bring into play. */
const belowTheGraveyard: GridCell = { column: CHAMBER_CELL.column, row: 2 * GRID_CELLS_PER_CARD };
/** The free places below, left and right of the Fish Graveyard, which lies below the chamber. */
const aroundTheGraveyard: readonly GridCell[] = [
  belowTheGraveyard,
  { column: 0, row: GRID_CELLS_PER_CARD },
  { column: 2 * GRID_CELLS_PER_CARD, row: GRID_CELLS_PER_CARD },
];
const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
const advanceAct: Command = { type: 'Advance', deck: 'act' };

/** Roland's and Daisy's game on Standard once setup has run with seed 1. */
function started(): PlayTable {
  return PlayTable.setUp(ctx, { seed: 1, investigators });
}

/** Gives `investigator` the `key` by hand, as if they had taken it. */
function holdKey(table: PlayTable, key: Key, investigator: InvestigatorId): void {
  table.play({ type: 'MoveKey', key, to: { kind: 'investigator', investigatorId: investigator } });
}

/** Puts `card` on top of the encounter deck by hand, by way of the set-aside cards, as a move within the deck keeps its place. */
function putOnTopOfTheEncounterDeck(table: PlayTable, card: InstanceId): void {
  table.play({ type: 'MoveCard', cardId: card, to: setAside });
  table.play({ type: 'MoveCard', cardId: card, to: encounterDeck, index: 0 });
}

/** Puts the set-aside `location` into play at `cell` of the pit and reveals it, as if Roland had walked in. */
function revealedAt(table: PlayTable, location: InstanceId, cell: GridCell): void {
  table.play({ type: 'PutLocationIntoPlay', locationId: location, mapId: THE_PIT, at: cell });
  table.play({ type: 'RevealLocation', locationId: location });
}

/** Starts the first investigation phase with Roland's turn. */
function rolandsTurn(table: PlayTable): void {
  table.nextPhase();
  table.startTurn(roland);
}

/** Roland at `location`, moved there by hand from wherever he is. */
function rolandAt(table: PlayTable, location: InstanceId): void {
  table.play({
    type: 'MoveInvestigator',
    investigatorId: roland,
    to: location,
    ignoreConnections: true,
  });
}

/** The name of the location at `cell` of the pit, or none when the place is free. */
function nameAt(table: PlayTable, cell: GridCell): string | undefined {
  const layout = table.state.board.maps[THE_PIT]?.layout ?? {};
  const found = Object.entries(layout).find(
    ([, at]) => at.column === cell.column && at.row === cell.row,
  );
  return found === undefined ? undefined : table.board.location(instanceId(found[0])).name;
}

/** The flood level of `location` on the board, `unflooded` without a token. */
function floodOf(table: PlayTable, location: InstanceId): string {
  return table.board.location(location).flood ?? 'unflooded';
}

describe('The Pit of Despair setup', () => {
  it('puts Roland and Daisy in the revealed Unfamiliar Chamber, with three Tidal Tunnels left, right and below it', () => {
    const table = started();

    expect(table.state.investigators.map(({ locationId }) => locationId)).toEqual([
      chamber,
      chamber,
    ]);
    expect(
      [chamber, riverLeft, cavernRight, graveyardBelow].map((id) => {
        const location = table.board.location(id);
        return [location.name, location.revealed, table.state.board.maps[THE_PIT]?.layout[id]];
      }),
    ).toEqual([
      ['Unfamiliar Chamber', true, CHAMBER_CELL],
      ['Tidal Tunnel', false, FIRST_TUNNEL_CELLS[0]],
      ['Tidal Tunnel', false, FIRST_TUNNEL_CELLS[1]],
      ['Tidal Tunnel', false, FIRST_TUNNEL_CELLS[2]],
    ]);
  });

  it('sets the other Tidal Tunnels aside with The Amalgam and its treacheries', () => {
    expect(namesIn(ctx.cards, started().state, setAside).sort()).toEqual([
      'Altar to Dagon',
      'Blindsense',
      'Blindsense',
      'Bone-Ridden Pit',
      'From the Depths',
      'From the Depths',
      'From the Depths',
      'Idol Chamber',
      'Sealed Exit',
      'The Amalgam',
      'Tidal Pool',
      'Tidal Pool',
      'Underground River',
      'Underwater Cavern',
    ]);
  });
});

describe('The Pit of Despair keys at the start', () => {
  it('sets the blue and green keys aside face up and puts one of the three face-down keys on the chamber', () => {
    const table = started();

    expect(table.board.location(chamber).faceDownKeys).toHaveLength(1);
    expect(table.state.keys?.blue).toEqual({ kind: 'setAside' });
    expect(table.state.keys?.green).toEqual({ kind: 'setAside' });
    expect(table.state.faceDownKeys).not.toContain('blue');
  });
});

describe('The Pit of Despair agendas flooding the caves', () => {
  it('partially floods the revealed chamber, not the unrevealed tunnels, as agenda 1 advances', () => {
    const table = started();

    table.play(advanceAgenda);

    expect([chamber, riverLeft].map((id) => floodOf(table, id))).toEqual(['partial', 'unflooded']);
  });

  it('floods the Fish Graveyard a level as Roland reveals it during agenda 2', () => {
    const table = started();
    table.play(advanceAgenda);

    table.play({ type: 'RevealLocation', locationId: graveyardBelow });

    expect(floodOf(table, graveyardBelow)).toBe('partial');
  });

  it('fully floods each revealed location as agenda 2 advances, the Underground River only partially', () => {
    const table = started();
    table.play({ type: 'RevealLocation', locationId: riverLeft });
    table.play(advanceAgenda);

    table.play(advanceAgenda);

    expect([chamber, riverLeft].map((id) => floodOf(table, id))).toEqual(['full', 'partial']);
  });

  it('fully floods the Fish Graveyard as Roland reveals it during agenda 3', () => {
    const table = started();
    table.play(advanceAgenda);
    table.play(advanceAgenda);

    table.play({ type: 'RevealLocation', locationId: graveyardBelow });

    expect(floodOf(table, graveyardBelow)).toBe('full');
  });

  it('defeats Roland and Daisy with 1 physical trauma each as agenda 3 advances', () => {
    const table = started();
    table.play(advanceAgenda);
    table.play(advanceAgenda);

    table.play(advanceAgenda);

    expect(table.state.investigators.map(({ status, defeat }) => [status, defeat])).toEqual([
      ['defeated', { cause: 'cardEffect', trauma: 'physical' }],
      ['defeated', { cause: 'cardEffect', trauma: 'physical' }],
    ]);
  });
});

describe('The Pit of Despair act 1 advancing', () => {
  it('spawns The Amalgam engaged with Roland, the lead investigator', () => {
    const table = started();

    table.play(advanceAct);

    expect(table.state.cards[amalgam]?.zone).toEqual({ kind: 'engaged', investigatorId: roland });
  });

  it('shuffles both Blindsense and the three From the Depths into the encounter deck', () => {
    const table = started();

    table.play(advanceAct);

    expect(
      namesIn(ctx.cards, table.state, encounterDeck).filter(
        (name) => name === 'Blindsense' || name === 'From the Depths',
      ),
    ).toHaveLength(5);
  });

  it('shuffles the Lurking Deep One from the encounter discard pile back into the encounter deck', () => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: lurkingDeepOne, to: { kind: 'encounterDiscard' } });

    table.play(advanceAct);

    expect(table.state.cards[lurkingDeepOne]?.zone).toEqual(encounterDeck);
  });

  it('builds the Tidal Tunnel deck of the eight set-aside locations, the chamber having no free place beside it', () => {
    const table = started();

    table.play(advanceAct);

    expect(namesIn(ctx.cards, table.state, scenarioDeck(tidalTunnelDeck))).toHaveLength(8);
    expect(
      namesIn(ctx.cards, table.state, setAside).filter((name) => name !== 'Blindsense'),
    ).toEqual([]);
  });

  it('puts three Tidal Tunnels below, left and right of the revealed Fish Graveyard', () => {
    const table = started();
    table.play({ type: 'RevealLocation', locationId: graveyardBelow });

    table.play(advanceAct);

    expect(aroundTheGraveyard.map((cell) => nameAt(table, cell))).toEqual([
      'Tidal Tunnel',
      'Tidal Tunnel',
      'Tidal Tunnel',
    ]);
  });

  it('records a meeting with Thomas Dawson under Memories Recovered in a campaign (Flashback I)', () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember],
        scenarioIds: [thePitOfDespair.id],
      }),
    });

    table.play(advanceAct);

    expect(table.state.campaign?.story[INNSMOUTH_STORY.memoriesRecovered]).toEqual({
      kind: 'list',
      entries: [INNSMOUTH_MEMORIES.aMeetingWithThomasDawson],
    });
  });
});

describe('The Pit of Despair The Amalgam and the depths', () => {
  it('sends The Amalgam to the depths when From the Depths finds it in play, and Roland draws another card for the surge', () => {
    const table = started();
    table.play(advanceAct);
    putOnTopOfTheEncounterDeck(table, fromTheDepths);

    table.drawEncounterCard(roland);
    table.resolveRevelation(fromTheDepths);

    expect(table.state.cards[amalgam]?.zone).toEqual(pursuit);
    expect(table.events.filter(({ type }) => type === 'EncounterCardDrawn')).toHaveLength(2);
  });
});

describe('The Pit of Despair From the Depths with The Amalgam in the depths', () => {
  it('brings The Amalgam back engaged with Daisy, who drew it', () => {
    const table = started();
    table.play(advanceAct);
    table.play({ type: 'MoveCard', cardId: amalgam, to: pursuit });
    putOnTopOfTheEncounterDeck(table, fromTheDepths);

    table.drawEncounterCard(daisy);
    table.resolveRevelation(fromTheDepths);

    expect(table.state.cards[amalgam]?.zone).toEqual({ kind: 'engaged', investigatorId: daisy });
  });
});

describe('The Pit of Despair keys at the Idol Chamber, the Altar to Dagon and the Sealed Exit', () => {
  it('places the blue key on the Idol Chamber as it is revealed', () => {
    const table = started();

    revealedAt(table, idolChamber, belowTheGraveyard);

    expect(table.state.keys?.blue).toEqual({ kind: 'card', cardId: idolChamber });
  });

  it('gives Roland, holding the blue key at the Altar, the green key for 4 clues, 2 per investigator', () => {
    const table = started();
    revealedAt(table, altar, belowTheGraveyard);
    rolandAt(table, altar);
    holdKey(table, 'blue', roland);
    table.play(gainClues(4, roland));
    rolandsTurn(table);

    table.useCardAction(roland, altar, 0, [[roland, 4]]);

    expect(table.state.keys?.green).toEqual({ kind: 'investigator', investigatorId: roland });
  });

  it('refuses Roland the green key at the Altar while he holds only two keys, neither blue', () => {
    const table = started();
    revealedAt(table, altar, belowTheGraveyard);
    rolandAt(table, altar);
    holdKey(table, 'red', roland);
    holdKey(table, 'yellow', roland);
    table.play(gainClues(4, roland));
    rolandsTurn(table);

    expect(rejectionOf(() => table.useCardAction(roland, altar, 0, [[roland, 4]]))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it('gives Roland the green key at the Altar for the red and yellow keys he holds and the purple one Daisy holds there', () => {
    const table = started();
    revealedAt(table, altar, belowTheGraveyard);
    rolandAt(table, altar);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: altar,
      ignoreConnections: true,
    });
    holdKey(table, 'red', roland);
    holdKey(table, 'yellow', roland);
    holdKey(table, 'purple', daisy);
    table.play(gainClues(4, roland));
    rolandsTurn(table);

    table.useCardAction(roland, altar, 0, [[roland, 4]]);

    expect(table.state.keys?.green).toEqual({ kind: 'investigator', investigatorId: roland });
  });

  it('refuses Roland the green key at the Altar once Daisy holds it, though he holds the blue key', () => {
    const table = started();
    revealedAt(table, altar, belowTheGraveyard);
    rolandAt(table, altar);
    holdKey(table, 'blue', roland);
    holdKey(table, 'green', daisy);
    table.play(gainClues(4, roland));
    rolandsTurn(table);

    expect(rejectionOf(() => table.useCardAction(roland, altar, 0, [[roland, 4]]))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it('lets Roland resign at the Sealed Exit while Daisy, there with him, holds the green key', () => {
    const table = started();
    revealedAt(table, sealedExit, belowTheGraveyard);
    rolandAt(table, sealedExit);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: sealedExit,
      ignoreConnections: true,
    });
    holdKey(table, 'green', daisy);
    rolandsTurn(table);

    table.useCardAction(roland, sealedExit);

    expect(table.state.investigators[0]).toMatchObject({ status: 'resigned' });
  });

  it('lets Roland, holding the green key, resign at the Sealed Exit, his clues returned and his keys left there', () => {
    const table = started();
    revealedAt(table, sealedExit, belowTheGraveyard);
    rolandAt(table, sealedExit);
    holdKey(table, 'green', roland);
    table.play(gainClues(2, roland));
    rolandsTurn(table);

    table.useCardAction(roland, sealedExit);

    expect(table.state.investigators[0]).toMatchObject({ status: 'resigned', tokens: {} });
    expect(table.state.keys?.green).toEqual({ kind: 'card', cardId: sealedExit });
    expect(table.board.location(sealedExit).clues).toBe(0);
  });

  it('fully floods the Sealed Exit as it is revealed', () => {
    const table = started();

    revealedAt(table, sealedExit, belowTheGraveyard);

    expect(floodOf(table, sealedExit)).toBe('full');
  });
});

describe('The Pit of Despair act 2', () => {
  it('puts Tidal Tunnels beside the Fish Graveyard as it is revealed', () => {
    const table = started();
    table.play(advanceAct);

    table.play({ type: 'RevealLocation', locationId: graveyardBelow });

    expect(aroundTheGraveyard.map((cell) => nameAt(table, cell))).toEqual([
      'Tidal Tunnel',
      'Tidal Tunnel',
      'Tidal Tunnel',
    ]);
  });

  it('ends the game with R1 once Roland and Daisy have both resigned', () => {
    const table = started();
    table.play(advanceAct);
    rolandsTurn(table);

    table.play({ type: 'Resign', investigatorId: roland });
    table.startTurn(daisy);
    table.play({ type: 'Resign', investigatorId: daisy });

    expect(table.state.meta.resolution).toBe(PIT_OF_DESPAIR_RESOLUTIONS.escaped);
  });
});

describe('The Pit of Despair locations and their keys', () => {
  it('lowers the Bone-Ridden Pit’s shroud of 6 by 1 for each key Roland holds there', () => {
    const table = started();
    revealedAt(table, boneRiddenPit, belowTheGraveyard);
    rolandAt(table, boneRiddenPit);
    holdKey(table, 'red', roland);
    holdKey(table, 'blue', roland);

    expect(table.board.location(boneRiddenPit)).toMatchObject({ shroud: 4 });
  });

  it('lets Roland read Flashback II once at the clue-less Bone-Ridden Pit with the yellow key, recording its memory and removing a cultist for the campaign', () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember],
        chaosBag: ['0', 'cultist', 'cultist'],
        scenarioIds: [thePitOfDespair.id],
      }),
    });
    revealedAt(table, boneRiddenPit, belowTheGraveyard);
    rolandAt(table, boneRiddenPit);
    table.play(removeTokens(boneRiddenPit, 'clue', 2));
    holdKey(table, 'yellow', roland);
    rolandsTurn(table);

    table.useCardAction(roland, boneRiddenPit);

    expect(table.state.campaign?.story[INNSMOUTH_STORY.memoriesRecovered]).toEqual({
      kind: 'list',
      entries: [INNSMOUTH_MEMORIES.aBattleWithAHorrifyingDevil],
    });
    expect(table.state.chaosBag.filter((token) => token === 'cultist')).toHaveLength(1);
    expect(rejectionOf(() => table.useCardAction(roland, boneRiddenPit))?.code).toBe(
      'cardActionLimitReached',
    );
  });

  it('asks Roland to take 1 horror as he ends his turn at the Fish Graveyard without a key', () => {
    const table = started();
    table.play({ type: 'RevealLocation', locationId: graveyardBelow });
    rolandAt(table, graveyardBelow);
    rolandsTurn(table);

    table.endTurn(roland);

    expect(table.state.pending.map(({ id }) => id)).toContain(`wounds:${graveyardBelow}:${roland}`);
  });

  it('leaves Roland be as he ends his turn at the Fish Graveyard holding a key', () => {
    const table = started();
    table.play({ type: 'RevealLocation', locationId: graveyardBelow });
    rolandAt(table, graveyardBelow);
    holdKey(table, 'blue', roland);
    rolandsTurn(table);

    table.endTurn(roland);

    expect(table.state.pending.map(({ id }) => id)).not.toContain(
      `wounds:${graveyardBelow}:${roland}`,
    );
  });

  it.each<{
    name: string;
    location: InstanceId;
    reveal: (table: PlayTable) => void;
    key: Key;
    memory: InnsmouthMemory;
    token: ChaosToken;
  }>([
    {
      name: 'Flashback III at the Fish Graveyard with the red key',
      location: graveyardBelow,
      reveal: (table) => table.play({ type: 'RevealLocation', locationId: graveyardBelow }),
      key: 'red',
      memory: INNSMOUTH_MEMORIES.aDecisionToStickTogether,
      token: 'tablet',
    },
    {
      name: 'Flashback IV at the Idol Chamber with the purple key',
      location: idolChamber,
      reveal: (table) => revealedAt(table, idolChamber, belowTheGraveyard),
      key: 'purple',
      memory: INNSMOUTH_MEMORIES.anEncounterWithASecretCult,
      token: 'elderThing',
    },
  ])(
    'lets Roland read $name, once clue-less, recording $memory and removing the $token for the campaign',
    ({ location, reveal, key, memory, token }) => {
      const table = PlayTable.setUp(ctx, {
        seed: 1,
        investigators,
        campaign: makeCampaignLog({
          investigators: [rolandMember, daisyMember],
          chaosBag: ['0', token],
          scenarioIds: [thePitOfDespair.id],
        }),
      });
      reveal(table);
      rolandAt(table, location);
      table.play(removeTokens(location, 'clue', table.board.location(location).clues));
      holdKey(table, key, roland);
      rolandsTurn(table);

      table.useCardAction(roland, location);

      expect(table.state.campaign?.story[INNSMOUTH_STORY.memoriesRecovered]).toEqual({
        kind: 'list',
        entries: [memory],
      });
      expect(table.state.chaosBag).toEqual(['0']);
    },
  );

  it('fully floods an Underwater Cavern as it is revealed', () => {
    const table = started();

    table.play({ type: 'RevealLocation', locationId: cavernRight });

    expect(floodOf(table, cavernRight)).toBe('full');
  });

  it.each<{ level: FloodLevel; shroud: number }>([
    { level: 'unflooded', shroud: 3 },
    { level: 'partial', shroud: 4 },
    { level: 'full', shroud: 5 },
  ])(
    'gives the $level Tidal Pool shroud $shroud and a face-down key as it is revealed',
    ({ level, shroud }) => {
      const table = started();
      revealedAt(table, tidalPool, belowTheGraveyard);
      table.play({ type: 'ChangeFloodLevel', locationId: tidalPool, change: level });

      expect(table.board.location(tidalPool)).toMatchObject({ shroud });
      expect(table.board.location(tidalPool).faceDownKeys).toHaveLength(1);
    },
  );
});

describe('The Pit of Despair chaos tokens in Roland’s test in the chamber', () => {
  /** The change `token` makes to Roland's intellect test in the chamber at `level`. */
  function tokenChange(difficulty: Difficulty, level: FloodLevel, token: ChaosToken): number {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators, difficulty });
    table.play({ type: 'ChangeFloodLevel', locationId: chamber, change: level });
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'intellect', difficulty: 3, locationId: chamber },
      { tokens: [token] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; level: FloodLevel; change: number }>([
    { difficulty: 'standard', level: 'unflooded', change: -1 },
    { difficulty: 'standard', level: 'partial', change: -2 },
    { difficulty: 'standard', level: 'full', change: -3 },
    { difficulty: 'hard', level: 'unflooded', change: -2 },
    { difficulty: 'hard', level: 'full', change: -4 },
  ])(
    'reads the skull as $change on $difficulty in a $level chamber',
    ({ difficulty, level, change }) => {
      expect(tokenChange(difficulty, level, 'skull')).toBe(change);
    },
  );
});

describe('The Pit of Despair chaos tokens with an effect, on Standard', () => {
  /** Roland's test in the chamber failed with `token`, the app drawing it, on Standard. */
  function failedWith(table: PlayTable, token: ChaosToken): void {
    table.play({
      type: 'TestSkill',
      investigatorId: roland,
      cardId: chamber,
      test: { skill: 'intellect', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    table.resolveTest('fail', { revealed: [token] });
  }

  it('asks Roland to take 1 horror for a failed test with the tablet while he holds a key', () => {
    const table = started();
    holdKey(table, 'blue', roland);

    failedWith(table, 'tablet');

    expect(table.state.pending.map(({ id }) => id)).toContain(`wounds:${chamber}:${roland}`);
  });

  it('asks Roland nothing for a failed test with the tablet while he holds no key', () => {
    const table = started();

    failedWith(table, 'tablet');

    expect(table.state.pending).toEqual([]);
  });

  it('brings The Amalgam up from the depths engaged with Roland for a failed test with the elder thing', () => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: amalgam, to: pursuit });

    failedWith(table, 'elderThing');

    expect(table.state.cards[amalgam]?.zone).toEqual({ kind: 'engaged', investigatorId: roland });
  });
});

describe('The Pit of Despair chaos tokens with an effect, the cultist on Standard', () => {
  it.each<{ level: FloodLevel; asked: boolean }>([
    { level: 'partial', asked: true },
    { level: 'unflooded', asked: false },
  ])(
    'asks Roland to take 1 damage for a failed test with the cultist in a $level chamber: $asked',
    ({ level, asked }) => {
      const table = started();
      table.play({ type: 'ChangeFloodLevel', locationId: chamber, change: level });

      table.play({
        type: 'TestSkill',
        investigatorId: roland,
        cardId: chamber,
        test: { skill: 'intellect', difficulty: 3 },
        onPass: [],
        onFail: [],
      });
      table.resolveTest('fail', { revealed: ['cultist'] });

      expect(
        table.state.pending.map(({ id }) => id).includes(decisionId(`wounds:${chamber}:${roland}`)),
      ).toBe(asked);
    },
  );
});

describe('The Pit of Despair chaos tokens with an effect, on Hard', () => {
  it.each<{ token: ChaosToken; setUp: (table: PlayTable) => void }>([
    {
      token: 'cultist',
      setUp: (table) =>
        table.play({ type: 'ChangeFloodLevel', locationId: chamber, change: 'partial' }),
    },
    { token: 'tablet', setUp: (table) => holdKey(table, 'blue', roland) },
  ])('asks Roland to take a wound for the $token though he passes the test', ({ token, setUp }) => {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators, difficulty: 'hard' });
    setUp(table);

    table.play({
      type: 'TestSkill',
      investigatorId: roland,
      cardId: chamber,
      test: { skill: 'intellect', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    table.resolveTest('pass', { revealed: [token] });

    expect(table.state.pending.map(({ id }) => id)).toContain(`wounds:${chamber}:${roland}`);
  });
});

describe('The Pit of Despair encounter cards', () => {
  it('asks Roland to take 1 damage as the Lurking Deep One he draws engages him', () => {
    const table = started();
    putOnTopOfTheEncounterDeck(table, lurkingDeepOne);

    table.drawEncounterCard(roland);

    expect(table.state.pending.map(({ id }) => id)).toContain(`wounds:${lurkingDeepOne}:${roland}`);
  });

  it.each<{ name: string; card: InstanceId; token: ChaosToken }>([
    { name: 'Macabre Memento', card: macabreMemento, token: 'cultist' },
    { name: 'Fractured Consciousness', card: fracturedConsciousness, token: 'tablet' },
  ])('fails Roland’s test against $name on a $token, whatever his skill', ({ card, token }) => {
    const table = started();
    putOnTopOfTheEncounterDeck(table, card);
    table.drawEncounterCard(roland);
    table.resolveRevelation(card);

    const suggestion = suggestSkillTest(ctx, table.state, table.state.pending[0]!, {
      tokens: [token],
    });

    expect(suggestion).toMatchObject({ outcome: 'fail' });
  });
});

describe('The Pit of Despair resolutions', () => {
  it.each<{ name: string; outcome: ScenarioOutcome }>([
    { name: 'R1', outcome: { kind: 'resolution', id: PIT_OF_DESPAIR_RESOLUTIONS.escaped } },
    { name: 'no resolution', outcome: { kind: 'noResolution' } },
  ])(
    'earns the victory display’s experience after $name, with a note not to spend it yet',
    ({ outcome }) => {
      const table = PlayTable.setUp(ctx, {
        seed: 1,
        investigators,
        campaign: makeCampaignLog({
          investigators: [rolandMember, daisyMember],
          scenarioIds: [thePitOfDespair.id],
        }),
      });
      const ended = { ...table.state, meta: { ...table.state.meta, ended: true as const } };

      expect(
        resolutionSummary(campaign.proposeResolution(ctx, ended, pitOfDespairResolutions, outcome)),
      ).toEqual(['scenario.thePitOfDespair.resolution.doNotSpend']);
    },
  );

  it('gives Roland and Daisy 1 experience each for an Underground River in the victory display', () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember],
        scenarioIds: [thePitOfDespair.id],
      }),
    });
    table.play({ type: 'MoveCard', cardId: riverLeft, to: victoryDisplay });
    const ended = { ...table.state, meta: { ...table.state.meta, ended: true as const } };

    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, ended, pitOfDespairResolutions, {
          kind: 'resolution',
          id: PIT_OF_DESPAIR_RESOLUTIONS.escaped,
        }),
      ),
    ).toEqual(['AwardXp 1', 'AwardXp 1', 'scenario.thePitOfDespair.resolution.doNotSpend']);
  });
});
