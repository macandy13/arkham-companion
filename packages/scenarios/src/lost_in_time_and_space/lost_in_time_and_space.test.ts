import { describe, expect, it } from 'vitest';
import {
  PlayTable,
  byName,
  cardDbWith,
  investigatorCode,
  investigatorId,
  neighbours,
  campaign,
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
  idsIn,
  makeCampaignLog,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  DIMENSIONAL_DOORWAY_DECISION,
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
function started({ log }: { log?: CampaignLog } = {}): PlayTable {
  return PlayTable.setUp(
    ctx,
    log
      ? { seed: 1, investigators: tankAndSeeker, campaign: log }
      : { seed: 1, investigators: tankAndSeeker, difficulty: 'standard' },
  );
}

/** The first instance of `code`, wherever it lies. */
function copyOf(table: PlayTable, code: CardCode): InstanceId {
  const card = Object.values(table.state.cards).find((each) => each.code === code);
  if (!card) throw new Error(`no copy of ${code}`);
  return card.id;
}

/** A copy of `code` moved onto the top of the encounter deck. */
function onTopOfTheEncounterDeck(table: PlayTable, code: CardCode): InstanceId {
  const card = copyOf(table, code);
  table.play({ type: 'MoveCard', cardId: card, to: encounterDeck, index: 0 });
  return card;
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
    const bridge = Object.values(table.state.cards).find(
      ({ code, zone }) => code === codes.endlessBridge && zone.kind === 'encounterDeck',
    );
    if (!bridge) throw new Error('no Endless Bridge left in the encounter deck');
    table.play({ type: 'MoveCard', cardId: bridge.id, to: encounterDeck, index: 0 });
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
    onTopOfTheEncounterDeck(table, codes.collapsingReality);

    table.drawEncounterCard(tank);
    table.resolveRevelation(byName('Collapsing Reality'));
    table.takeWounds(tank);

    expect(table.board.investigator(tank)).toMatchObject({
      at: 'Another Dimension',
      damage: 1,
    });
    expect(idsIn(table.state, encounterDiscard)[1]).toBe(bridge);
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
  it('puts the Prismatic Cascade among the top 3 encounter cards into play when the tank takes the act’s action', () => {
    const table = tankTurn();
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

describe('Lost in Time and Space resolutions', () => {
  /** The commands a resolution proposes for `state` once the game has ended with `outcome`, by type. */
  function commandTypes(state: GameState, outcome: ScenarioOutcome): string[] {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(ctx, ended, lostInTimeAndSpaceResolutions, outcome, []);
    const changes = proposal?.kind === 'changes' ? proposal.changes : [];
    return changes.flatMap((change) => (change.kind === 'command' ? [change.command.type] : []));
  }

  /** The table with the act deck advanced to act `act`. */
  function onAct(act: number): GameState {
    const table = started();
    for (let advanced = 1; advanced < act; advanced++) table.play(actAdvances);
    return table.state;
  }

  it('wins the campaign without a word in the log when the game ends without a resolution on act 4', () => {
    expect(commandTypes(onAct(4), { kind: 'noResolution' })).toEqual(['EndCampaign']);
  });

  it('records Yog-Sothoth becoming one with all reality, drives both investigators insane and loses the campaign without a resolution on act 2', () => {
    expect(commandTypes(onAct(2), { kind: 'noResolution' })).toEqual([
      'RecordStory',
      'MarkInsane',
      'MarkInsane',
      'EndCampaign',
    ]);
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
