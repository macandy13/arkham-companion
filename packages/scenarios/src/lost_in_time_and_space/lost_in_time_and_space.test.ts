import { describe, expect, it } from 'vitest';
import {
  PlayTable,
  byName,
  cardDbWith,
  investigatorCode,
  investigatorId,
  neighbours,
  campaign,
  gainClues,
  skillTestSuggestion,
  type Difficulty,
  type CampaignLog,
  type CardCode,
  type Command,
  type GameState,
  type InstanceId,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
  type StoryValue,
} from '@arkham/engine';
import {
  codesIn,
  deferredCommands,
  idsIn,
  makeCampaignLog,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  DIMENSIONAL_DOORWAY_DECISION,
  DUNWICH_CODES,
  DUNWICH_STORY,
  LOST_IN_TIME_AND_SPACE_CODES,
  LOST_IN_TIME_AND_SPACE_RESOLUTIONS,
  TEAR_THROUGH_SPACE_DECISION,
  lostInTimeAndSpace,
  lostInTimeAndSpaceCards,
  lostInTimeAndSpaceResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(lostInTimeAndSpaceCards, standardInvestigatorCards),
  scenario: lostInTimeAndSpace,
};
const codes = LOST_IN_TIME_AND_SPACE_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const encounterDeck = { kind: 'encounterDeck' } as const;
const encounterDiscard = { kind: 'encounterDiscard' } as const;

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A campaign log of the tank and the seeker holding the story records `records`. */
function logWith(records: Record<string, StoryValue>): CampaignLog {
  return makeCampaignLog({
    investigators: [
      { ...rolandMember, code: investigatorCode(tank), name: 'Tank' },
      { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
    ],
    story: records,
    scenarioIds: [lostInTimeAndSpace.id],
    position: 0,
  });
}

/** A table of Lost in Time and Space with the tank and the seeker, set up from `log` if given. */
function started({
  log,
  difficulty = 'standard',
}: { log?: CampaignLog; difficulty?: Difficulty } = {}): PlayTable {
  return PlayTable.setUp(
    ctx,
    log
      ? { seed: 1, investigators: tankAndSeeker, campaign: log }
      : { seed: 1, investigators: tankAndSeeker, difficulty },
  );
}

/** The first instance of `code`, wherever it lies. */
function copyOf(table: PlayTable, code: CardCode): InstanceId {
  const card = Object.values(table.state.cards).find((each) => each.code === code);
  if (!card) throw new Error(`no copy of ${code}`);
  return card.id;
}

/** A copy of `code` still in the encounter deck, moved onto its top. */
function onTopOfTheEncounterDeck(table: PlayTable, code: CardCode): InstanceId {
  const card = Object.values(table.state.cards).find(
    (each) => each.code === code && each.zone.kind === 'encounterDeck',
  );
  if (!card) throw new Error(`no ${code} left in the encounter deck`);
  table.play({ type: 'MoveCard', cardId: card.id, to: encounterDeck, index: 0 });
  return card.id;
}

/** The tank's turn in round 1. */
function tankTurn(log?: CampaignLog): PlayTable {
  const table = started({ log });
  table.nextPhase();
  table.startTurn(tank);
  return table;
}

/** The tank draws the location `code` from the top of the encounter deck, which puts it into play. */
function drawnByTheTank(table: PlayTable, code: CardCode): InstanceId {
  const location = onTopOfTheEncounterDeck(table, code);
  table.drawEncounterCard(tank);
  return location;
}

/** The current agenda advancing; no verb advances it outside the mythos phase's doom check. */
const agendaAdvances: Command = { type: 'Advance', deck: 'agenda' };

/**
 * Agendas 1 and 2 advanced, each turning up an Endless Bridge for the tank (the lead) to resolve
 * from the top of the encounter deck, then agenda 3.
 */
function throughAgenda3(table: PlayTable): void {
  for (let agenda = 1; agenda <= 2; agenda++) {
    onTopOfTheEncounterDeck(table, codes.endlessBridge);
    table.play(agendaAdvances);
  }
  table.play(agendaAdvances);
}
/** The current act advancing, as the players advance it by hand. */
const actAdvances: Command = { type: 'Advance', deck: 'act' };

describe('Lost in Time and Space setup', () => {
  it('puts only Another Dimension into play, with the tank and the seeker there', () => {
    const table = started();

    expect(table.board.locations.map(({ name }) => name)).toEqual(['Another Dimension']);
    expect(table.board.investigator(tank).at).toBe('Another Dimension');
    expect(table.board.investigator(seeker).at).toBe('Another Dimension');
  });

  it('sets The Edge of the Universe, Tear Through Time and Yog-Sothoth aside', () => {
    const table = started();

    expect(codesIn(table.state, { kind: 'setAside' })).toEqual(
      expect.arrayContaining([codes.theEdgeOfTheUniverse, codes.tearThroughTime, codes.yogSothoth]),
    );
  });

  it('shuffles the 4 Tear Through Space and the other single-sided locations into the encounter deck', () => {
    const table = started();
    const deck = codesIn(table.state, encounterDeck);

    expect(deck.filter((code) => code === codes.tearThroughSpace)).toHaveLength(4);
    expect(deck).toEqual(
      expect.arrayContaining([
        codes.prismaticCascade,
        codes.endlessBridge,
        codes.stepsOfYhagharl,
        codes.dimensionalDoorway,
      ]),
    );
  });
});

describe('Lost in Time and Space locations from the encounter deck', () => {
  it('puts a drawn Endless Bridge into play with its 2 clues, connected to Another Dimension, and costs the tank 2 resources', () => {
    const table = tankTurn();
    const resources = table.board.investigator(tank).resources;

    const bridge = drawnByTheTank(table, codes.endlessBridge);

    expect(table.board.location(bridge).clues).toBe(2);
    expect(neighbours(ctx, table.state, copyOf(table, codes.anotherDimension))).toContain(bridge);
    expect(table.board.investigator(tank).resources).toBe(resources - 2);
  });

  it('moves the tank to Another Dimension and deals 1 damage when Collapsing Reality discards the Endless Bridge he stands on', () => {
    const table = tankTurn();
    const bridge = drawnByTheTank(table, codes.endlessBridge);
    table.moveTo(tank, bridge);
    const collapsing = onTopOfTheEncounterDeck(table, codes.collapsingReality);

    table.drawEncounterCard(tank);
    table.resolveRevelation(byName('Collapsing Reality'));
    table.takeWounds(tank);

    expect(table.board.investigator(tank)).toMatchObject({
      at: 'Another Dimension',
      damage: 1,
    });
    expect(idsIn(table.state, encounterDiscard).slice(0, 2)).toEqual([collapsing, bridge]);
  });

  it('deals the tank 2 damage when Collapsing Reality finds him in Another Dimension', () => {
    const table = tankTurn();
    onTopOfTheEncounterDeck(table, codes.collapsingReality);

    table.drawEncounterCard(tank);
    table.resolveRevelation(byName('Collapsing Reality'));
    table.takeWounds(tank);

    expect(table.board.investigator(tank).damage).toBe(2);
  });

  /**
   * The round ended with the Tear Through Space the tank drew in play and the seeker standing on
   * it; its surge draws the Endless Bridge below it.
   */
  function roundEndedOnTheTear(): { table: PlayTable; tear: InstanceId } {
    const table = tankTurn();
    onTopOfTheEncounterDeck(table, codes.endlessBridge);
    const tear = drawnByTheTank(table, codes.tearThroughSpace);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: seeker,
      to: tear,
      ignoreConnections: true,
    });
    table.endTurn(tank);
    table.startTurn(seeker);
    table.endTurn(seeker);
    table.nextPhase();
    table.nextPhase();
    return { table, tear };
  }

  it('places 1 doom on Tear Through Space at the end of the round when the lead picks doom', () => {
    const { table, tear } = roundEndedOnTheTear();

    table.answerDecision(
      TEAR_THROUGH_SPACE_DECISION,
      'scenario.lostInTimeAndSpace.tearThroughSpace.doom',
    );

    expect(table.board.location(tear).doom).toBe(1);
  });

  it('discards Tear Through Space at the end of the round and moves the seeker on it to Another Dimension when the lead picks the discard', () => {
    const { table, tear } = roundEndedOnTheTear();

    table.answerDecision(
      TEAR_THROUGH_SPACE_DECISION,
      'scenario.lostInTimeAndSpace.tearThroughSpace.discard',
    );

    expect(table.state.cards[tear]?.zone).toEqual(encounterDiscard);
    expect(table.board.investigator(seeker).at).toBe('Another Dimension');
  });

  it('has the tank draw Beyond the Veil, the topmost Hex treachery in the encounter discard pile, as he draws the Dimensional Doorway', () => {
    const table = tankTurn();
    const veil = copyOf(table, DUNWICH_CODES.beyondTheVeil);
    table.play({ type: 'MoveCard', cardId: veil, to: encounterDiscard, index: 0 });

    drawnByTheTank(table, codes.dimensionalDoorway);

    expect(table.state.cards[veil]?.zone.kind).toBe('resolving');
  });

  it('has the tank discard a random card from his hand as he draws the Prismatic Cascade', () => {
    const table = tankTurn();

    drawnByTheTank(table, codes.prismaticCascade);

    expect(deferredCommands(table.events)).toContainEqual(
      expect.objectContaining({ type: 'DiscardFromHand', investigatorId: tank }),
    );
  });

  it('moves the tank to the Endless Bridge that Wormhole discards and puts into play, costing him 2 resources once', () => {
    const table = tankTurn();
    const bridge = onTopOfTheEncounterDeck(table, codes.endlessBridge);
    onTopOfTheEncounterDeck(table, codes.wormhole);
    const resources = table.board.investigator(tank).resources;

    table.drawEncounterCard(tank);
    table.resolveRevelation(byName('Wormhole'));

    expect(table.board.investigator(tank).at).toBe('Endless Bridge');
    expect(table.state.cards[bridge]?.zone.kind).toBe('location');
    expect(table.board.investigator(tank).resources).toBe(resources - 2);
  });

  it('gives Vast Expanse surge while no Extradimensional location is in play: the tank draws the Endless Bridge below it', () => {
    const table = tankTurn();
    const bridge = onTopOfTheEncounterDeck(table, codes.endlessBridge);
    onTopOfTheEncounterDeck(table, codes.vastExpanse);

    table.drawEncounterCard(tank);
    table.resolveRevelation(byName('Vast Expanse'));

    expect(table.state.cards[bridge]?.zone.kind).toBe('location');
  });

  it.each<{ rifts: CardCode[]; difficulty: number }>([
    { rifts: [codes.endlessBridge], difficulty: 1 },
    { rifts: [codes.endlessBridge, codes.endlessBridge], difficulty: 2 },
  ])(
    'tests the tank’s willpower against $difficulty with Vast Expanse when $difficulty Extradimensional locations are in play',
    ({ rifts, difficulty }) => {
      const table = tankTurn();
      for (const rift of rifts) {
        onTopOfTheEncounterDeck(table, rift);
        table.drawEncounterCard(tank);
      }
      onTopOfTheEncounterDeck(table, codes.vastExpanse);

      table.drawEncounterCard(tank);
      table.resolveRevelation(byName('Vast Expanse'));

      expect(table.state.pending.find((pending) => pending.skillTest)?.skillTest).toMatchObject({
        skill: 'willpower',
        difficulty,
      });
    },
  );

  /** The tank on the Dimensional Doorway he drew, holding `resources`. */
  function onTheDoorway(resources: number): { table: PlayTable; doorway: InstanceId } {
    const table = tankTurn();
    const doorway = drawnByTheTank(table, codes.dimensionalDoorway);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: doorway,
      ignoreConnections: true,
    });
    table.spendResources(tank, table.board.investigator(tank).resources - resources);
    return { table, doorway };
  }

  it('takes 2 of the tank’s 3 resources when he ends his turn at the Dimensional Doorway and picks the spend', () => {
    const { table, doorway } = onTheDoorway(3);

    table.endTurn(tank);
    table.answerDecision(
      DIMENSIONAL_DOORWAY_DECISION,
      'scenario.lostInTimeAndSpace.dimensionalDoorway.resources',
    );

    expect(table.board.investigator(tank).resources).toBe(1);
    expect(table.state.cards[doorway]?.zone.kind).toBe('location');
  });

  it('shuffles the Dimensional Doorway back without asking when the tank ends his turn there with 1 resource', () => {
    const { table, doorway } = onTheDoorway(1);

    table.endTurn(tank);

    expect(table.state.cards[doorway]?.zone).toEqual(encounterDeck);
    expect(table.board.investigator(tank).resources).toBe(1);
  });

  it('shuffles the Dimensional Doorway back into the encounter deck when the tank ends his turn there and picks the shuffle', () => {
    const table = tankTurn();
    const doorway = drawnByTheTank(table, codes.dimensionalDoorway);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: doorway,
      ignoreConnections: true,
    });

    table.endTurn(tank);
    table.answerDecision(
      DIMENSIONAL_DOORWAY_DECISION,
      'scenario.lostInTimeAndSpace.dimensionalDoorway.shuffle',
    );

    expect(table.state.cards[doorway]?.zone).toEqual(encounterDeck);
    expect(table.board.investigator(tank).at).toBe('Another Dimension');
  });
});

describe('Lost in Time and Space acts and agendas', () => {
  it('puts the Prismatic Cascade above Collapsing Reality and Wormhole into play when the tank takes the act’s action', () => {
    const table = tankTurn();
    onTopOfTheEncounterDeck(table, codes.wormhole);
    onTopOfTheEncounterDeck(table, codes.collapsingReality);
    const cascade = onTopOfTheEncounterDeck(table, codes.prismaticCascade);

    table.useCardAction(tank, byName('Out of this World'));

    expect(table.state.cards[cascade]?.zone.kind).toBe('location');
  });

  /** The table with agenda 1 advanced, an Endless Bridge on top of the encounter deck for its back. */
  function agenda1Advanced(failedToSaveTheStudents: boolean): PlayTable {
    const table = tankTurn(
      logWith({
        [DUNWICH_STORY.failedToSaveTheStudents]: { kind: 'flag', value: failedToSaveTheStudents },
      }),
    );
    onTopOfTheEncounterDeck(table, codes.endlessBridge);
    table.play(agendaAdvances);
    return table;
  }

  /** The Endless Bridge agenda 1 put into play. */
  function bridgeInPlay(table: PlayTable): InstanceId {
    const bridge = Object.values(table.state.cards).find(
      ({ code, zone }) => code === codes.endlessBridge && zone.kind === 'location',
    );
    if (!bridge) throw new Error('no Endless Bridge in play');
    return bridge.id;
  }

  it('deals each investigator 1 horror as agenda 1 advances when the investigators failed to save the students', () => {
    const table = agenda1Advanced(true);

    table.takeWounds(tank);
    table.takeWounds(seeker);

    expect(table.board.investigator(tank).horror).toBe(1);
    expect(table.board.investigator(seeker).horror).toBe(1);
  });

  it('deals no horror as agenda 1 advances when the investigators saved the students', () => {
    const table = agenda1Advanced(false);

    expect(table.board.investigator(tank).horror).toBe(0);
    expect(table.board.investigator(seeker).horror).toBe(0);
  });

  it('has the lead resolve the Endless Bridge agenda 1 turns up exactly once, losing 2 resources', () => {
    const before = tankTurn().board.investigator(tank).resources;

    const table = agenda1Advanced(false);

    expect(table.board.investigator(tank).resources).toBe(before - 2);
    expect(table.board.location(bridgeInPlay(table)).clues).toBe(2);
  });

  /** The table after agendas 1 and 2 advanced, with the sacrificed names `sacrificed` in the log. */
  function agenda2AdvancedWith(sacrificed: string[]): PlayTable {
    const table = tankTurn(
      logWith({ [DUNWICH_STORY.sacrificedToYogSothoth]: { kind: 'list', entries: sacrificed } }),
    );
    for (let agenda = 1; agenda <= 2; agenda++) {
      onTopOfTheEncounterDeck(table, codes.endlessBridge);
      table.play(agendaAdvances);
    }
    return table;
  }

  it('tests nobody as agenda 2 advances without a name sacrificed to Yog-Sothoth', () => {
    const table = agenda2AdvancedWith([]);

    expect(table.state.pending.find((pending) => pending.skillTest)).toBeUndefined();
  });

  it.each<{ sacrificed: string[]; difficulty: number }>([
    { sacrificed: ['Armitage', 'Morgan'], difficulty: 2 },
    { sacrificed: ['Armitage', 'Morgan', 'Rice', 'Zebulon', 'Earl', 'Sefina'], difficulty: 6 },
  ])(
    'tests the tank’s willpower against $difficulty as agenda 2 advances with $difficulty names sacrificed to Yog-Sothoth',
    ({ sacrificed, difficulty }) => {
      const table = agenda2AdvancedWith(sacrificed);

      expect(table.state.pending.find((pending) => pending.skillTest)?.skillTest).toMatchObject({
        skill: 'willpower',
        difficulty,
      });
    },
  );

  it('spawns Yog-Sothoth at The Edge of the Universe as agenda 3 advances while the Edge is in play', () => {
    const table = tankTurn();
    table.play(actAdvances);

    throughAgenda3(table);

    expect(table.board.enemy(copyOf(table, codes.yogSothoth)).at).toBe('The Edge of the Universe');
  });

  it('has Yog-Sothoth attack the tank and the seeker as agenda 4 advances, then turns agenda 4 back over', () => {
    const table = tankTurn();
    throughAgenda3(table);

    table.play(agendaAdvances);
    for (const investigator of [tank, seeker]) {
      table.answer(byName('Yog-Sothoth'), 'attack', { for: investigator });
    }

    expect(table.board.investigator(tank)).toMatchObject({ damage: 1, horror: 5 });
    expect(table.board.investigator(seeker)).toMatchObject({ damage: 1, horror: 5 });
    expect(table.board.agenda?.name).toBe('The End of All Things');
    expect(table.state.cards[copyOf(table, codes.theEndOfAllThings)]?.faceUp).toBe(true);
    expect(table.state.meta.ended).toBeFalsy();
  });

  it('advances act 2 as the tank enters The Edge of the Universe', () => {
    const table = tankTurn();
    table.play(actAdvances);

    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: copyOf(table, codes.theEdgeOfTheUniverse),
      ignoreConnections: true,
    });

    expect(table.board.act?.name).toBe('Close the Rift');
  });

  it('spawns Yog-Sothoth in Another Dimension as agenda 3 advances without The Edge of the Universe in play', () => {
    const table = tankTurn();

    throughAgenda3(table);

    expect(table.board.enemy(copyOf(table, codes.yogSothoth)).at).toBe('Another Dimension');
  });

  it('removes The Edge of the Universe and puts Tear Through Time into play as act 3 advances, the tank back in Another Dimension', () => {
    const table = tankTurn();
    table.play(actAdvances);
    const edge = copyOf(table, codes.theEdgeOfTheUniverse);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: edge,
      ignoreConnections: true,
    });

    table.play(actAdvances);

    expect(table.state.cards[edge]?.zone.kind).toBe('outOfGame');
    expect(table.board.investigator(tank).at).toBe('Another Dimension');
    expect(table.state.cards[copyOf(table, codes.tearThroughTime)]?.zone.kind).toBe('location');
  });
});

describe('Lost in Time and Space act 4', () => {
  /** The tank's turn on act 4, with the tank and the seeker in Tear Through Time. */
  function onAct4(): PlayTable {
    const table = tankTurn();
    table.play(actAdvances);
    table.play(actAdvances);
    table.play(actAdvances);
    const tear = copyOf(table, codes.tearThroughTime);
    for (const investigator of [tank, seeker])
      table.play({
        type: 'MoveInvestigator',
        investigatorId: investigator,
        to: tear,
        ignoreConnections: true,
      });
    return table;
  }

  it('lets the tank resign at Tear Through Time by spending 2 clues', () => {
    const table = onAct4();
    table.play(gainClues(2, tank));

    table.useCardAction(tank, byName('Tear Through Time'));

    expect(table.board.investigator(tank)).toMatchObject({ clues: 0, status: 'resigned' });
  });

  it('ends the game with Resolution 1 once the tank and the seeker resigned', () => {
    const table = onAct4();
    table.play({ type: 'Resign', investigatorId: tank, immediately: true });

    table.play({ type: 'Resign', investigatorId: seeker, immediately: true });

    expect(table.state.meta.resolution).toBe(LOST_IN_TIME_AND_SPACE_RESOLUTIONS.closedTheTear);
  });
});

describe('Lost in Time and Space reference card', () => {
  /** The change the skull makes to the tank's willpower test (3) in Another Dimension. */
  function skullOn(table: PlayTable) {
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      {
        investigatorId: tank,
        skill: 'willpower',
        difficulty: 3,
        locationId: copyOf(table, codes.anotherDimension),
      },
      { tokens: ['skull'] },
    );
    return suggestion.trace.find(
      (entry) => 'token' in entry.source && entry.source.token === 'skull',
    )?.change;
  }

  it.each<{ difficulty: Difficulty; rifts: number; skull: number }>([
    { difficulty: 'standard', rifts: 0, skull: 0 },
    { difficulty: 'standard', rifts: 2, skull: -2 },
    { difficulty: 'hard', rifts: 2, skull: -2 },
  ])(
    'reads the skull as $skull on $difficulty with $rifts Extradimensional locations in play',
    ({ difficulty, rifts, skull }) => {
      const table = started({ difficulty });
      table.nextPhase();
      table.startTurn(tank);
      for (let drawn = 0; drawn < rifts; drawn++) {
        onTopOfTheEncounterDeck(table, codes.endlessBridge);
        table.drawEncounterCard(tank);
      }

      expect(skullOn(table)).toBe(skull);
    },
  );
});

describe('Lost in Time and Space resolutions', () => {
  /** The commands a resolution proposes for `state` once the game has ended with `outcome`. */
  function proposedCommands(state: GameState, outcome: ScenarioOutcome) {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(ctx, ended, lostInTimeAndSpaceResolutions, outcome, []);
    const changes = proposal?.kind === 'changes' ? proposal.changes : [];
    return changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []));
  }

  /** The commands a resolution proposes, by type. */
  function commandTypes(state: GameState, outcome: ScenarioOutcome): string[] {
    return proposedCommands(state, outcome).map(({ type }) => type);
  }

  /** The table with the act deck advanced to act `act`. */
  function onAct(act: number): GameState {
    const table = started();
    for (let advanced = 1; advanced < act; advanced++) table.play(actAdvances);
    return table.state;
  }

  it('wins the campaign without a word in the log when the game ends without a resolution on act 4', () => {
    expect(proposedCommands(onAct(4), { kind: 'noResolution' })).toEqual([
      { type: 'EndCampaign', result: 'won' },
    ]);
  });

  it('records Yog-Sothoth becoming one with all reality, drives both investigators insane and loses the campaign without a resolution on act 2', () => {
    expect(commandTypes(onAct(2), { kind: 'noResolution' })).toEqual([
      'RecordStory',
      'MarkInsane',
      'MarkInsane',
      'EndCampaign',
    ]);
    expect(proposedCommands(onAct(2), { kind: 'noResolution' })).toContainEqual({
      type: 'EndCampaign',
      result: 'lost',
    });
  });

  it('records that the investigators closed the tear, gives each 2 physical and 2 mental trauma, 5 bonus experience and wins the campaign after Resolution 1', () => {
    const outcome = {
      kind: 'resolution',
      id: LOST_IN_TIME_AND_SPACE_RESOLUTIONS.closedTheTear,
    } as const;

    expect(commandTypes(started().state, outcome)).toEqual([
      'RecordStory',
      'AddTrauma',
      'AddTrauma',
      'AddTrauma',
      'AddTrauma',
      'AwardXp',
      'AwardXp',
      'EndCampaign',
    ]);
    const commands = proposedCommands(started().state, outcome);
    expect(commands).toContainEqual(
      expect.objectContaining({ type: 'AddTrauma', kind: 'physical', amount: 2 }),
    );
    expect(commands).toContainEqual(
      expect.objectContaining({ type: 'AddTrauma', kind: 'mental', amount: 2 }),
    );
    expect(commands).toContainEqual(expect.objectContaining({ type: 'AwardXp', amount: 5 }));
  });

  /** A winning ending, the act it is reached on, the log's townsfolk record and the epilogue read. */
  type EpilogueRow = {
    ending: string;
    outcome: ScenarioOutcome;
    act: number;
    calmed: boolean;
    epilogue: string;
  };

  /** The by-hand pages a resolution proposes for `state` once the game has ended with `outcome`. */
  function byHandPages(state: GameState, outcome: ScenarioOutcome): string[] {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(ctx, ended, lostInTimeAndSpaceResolutions, outcome, []);
    const changes = proposal?.kind === 'changes' ? proposal.changes : [];
    return changes.flatMap((change) => (change.kind === 'byHand' ? [change.textKey] : []));
  }

  it.each<EpilogueRow>([
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: LOST_IN_TIME_AND_SPACE_RESOLUTIONS.closedTheTear },
      act: 4,
      calmed: true,
      epilogue: 'story.theDunwichLegacy.epilogueOne',
    },
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: LOST_IN_TIME_AND_SPACE_RESOLUTIONS.closedTheTear },
      act: 4,
      calmed: false,
      epilogue: 'story.theDunwichLegacy.epilogueTwo',
    },
    {
      ending: 'Resolution 3',
      outcome: { kind: 'resolution', id: LOST_IN_TIME_AND_SPACE_RESOLUTIONS.yogSothothFled },
      act: 2,
      calmed: true,
      epilogue: 'story.theDunwichLegacy.epilogueOne',
    },
    {
      ending: 'no resolution on act 4',
      outcome: { kind: 'noResolution' },
      act: 4,
      calmed: false,
      epilogue: 'story.theDunwichLegacy.epilogueTwo',
    },
  ])(
    'points the players to $epilogue after $ending when calming the townsfolk is $calmed',
    ({ outcome, act, calmed, epilogue }) => {
      const log = logWith({ [DUNWICH_STORY.calmedTheTownsfolk]: { kind: 'flag', value: calmed } });
      const table = started({ log });
      for (let advanced = 1; advanced < act; advanced++) table.play(actAdvances);

      expect(byHandPages(table.state, outcome)).toEqual([epilogue]);
    },
  );

  it('reads no epilogue when the investigators lose the campaign without a resolution on act 2', () => {
    expect(byHandPages(onAct(2), { kind: 'noResolution' })).toEqual([]);
  });

  it('records that Yog-Sothoth fled, kills both investigators and wins the campaign after Resolution 3', () => {
    expect(
      commandTypes(started().state, {
        kind: 'resolution',
        id: LOST_IN_TIME_AND_SPACE_RESOLUTIONS.yogSothothFled,
      }),
    ).toEqual(['RecordStory', 'MarkKilled', 'MarkKilled', 'EndCampaign']);
  });

  it('ends the game with Resolution 3 when Yog-Sothoth is defeated', () => {
    const table = tankTurn();
    throughAgenda3(table);

    table.play({ type: 'DefeatEnemy', enemyId: copyOf(table, codes.yogSothoth) });

    expect(table.state.meta.resolution).toBe(LOST_IN_TIME_AND_SPACE_RESOLUTIONS.yogSothothFled);
  });
});
