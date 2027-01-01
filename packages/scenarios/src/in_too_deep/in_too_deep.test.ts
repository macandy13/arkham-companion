import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  encounterDeck,
  gainClues,
  instanceId,
  investigatorId,
  PlayTable,
  setAside,
  skillTestSuggestion,
  yes,
  type ChaosToken,
  type InstanceId,
  type KeyColour,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  daisyMember,
  makeCampaignLog,
  resolutionSummary,
  rolandMember,
  answer,
  rejectionOf,
  takeWounds,
} from '@arkham/engine/test/utils';
import {
  IN_TOO_DEEP_CODES,
  IN_TOO_DEEP_RESOLUTIONS,
  INNSMOUTH_STORY,
  inTooDeep,
  inTooDeepCards,
  inTooDeepResolutions,
  outForBlood,
  underlinedHideout,
  VANISHING_OF_ELINA_HARPER_CODES,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const texts = 'scenario.inTooDeep';
const ctx: ScenarioContext = {
  cards: cardDbWith(inTooDeepCards, zealotInvestigatorCards),
  scenario: inTooDeep,
};
const codes = IN_TOO_DEEP_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const coastline = instanceId(`${codes.desolateCoastline}#1`);
const slums = instanceId(`${codes.shorewardSlums}#1`);
const jail = instanceId(`${codes.innsmouthJail}#1`);
const harbour = instanceId(`${codes.innsmouthHarbour}#1`);
const house = instanceId(`${codes.theHouseOnWaterStreet}#1`);
const esotericOrder = instanceId(`${codes.esotericOrderOfDagon}#1`);
const gilman = instanceId(`${codes.gilmanHouse}#1`);
const bookshop = instanceId(`${codes.theLittleBookshop}#1`);
const joeSargent = instanceId(`${codes.joeSargent}#1`);
const teachings = instanceId(`${codes.teachingsOfTheOrder}#1`);
const bridge = instanceId(`${codes.fishStreetBridge}#1`);
const ravager1 = instanceId(`${codes.ravagerFromTheDeep}#1`);
const ravager2 = instanceId(`${codes.ravagerFromTheDeep}#2`);
const youngDeepOne1 = instanceId(`${codes.youngDeepOne}#1`);
const youngDeepOne2 = instanceId(`${codes.youngDeepOne}#2`);
const sawbone = instanceId(`${codes.sawboneAlley}#1`);
const pulledBack = instanceId(`${codes.pulledBack}#1`);
const square = instanceId(`${codes.innsmouthSquare}#1`);
const grocery = instanceId(`${codes.firstNationalGrocery}#1`);
const marsh = instanceId(`${codes.marshRefinery}#1`);
const churchGreen = instanceId(`${codes.newChurchGreen}#1`);
const station = instanceId(`${codes.railroadStation}#1`);
const shoggoth = instanceId(`${codes.innsmouthShoggoth}#1`);
const inundated = instanceId(`${codes.inundated}#1`);
const angryMob = instanceId(`${VANISHING_OF_ELINA_HARPER_CODES.angryMob}#1`);
const robertFriendly = instanceId(`${VANISHING_OF_ELINA_HARPER_CODES.robertFriendly}#1`);

/** Roland's and Daisy's game on Standard once setup has run with seed 1, outside a campaign. */
function started(): PlayTable {
  return PlayTable.setUp(ctx, { seed: 1, investigators });
}

/** Roland's and Daisy's game in a campaign whose log says what `story` records, with `chaosBag` in its bag. */
function inTheCampaign(
  story: Record<string, typeof yes>,
  chaosBag: readonly ChaosToken[] = ['0', '-1', 'skull'],
): PlayTable {
  return PlayTable.setUp(ctx, {
    seed: 1,
    investigators,
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [inTooDeep.id],
      story,
      chaosBag: [...chaosBag],
    }),
  });
}

/** Starts the first investigation phase with Roland's turn. */
function rolandsTurn(table: PlayTable): void {
  table.nextPhase();
  table.startTurn(roland);
}

/** Roland moved to `location` by hand, revealing it as he enters. */
function rolandAt(table: PlayTable, location: InstanceId): void {
  table.play({
    type: 'MoveInvestigator',
    investigatorId: roland,
    to: location,
    ignoreConnections: true,
    ignoreBarriers: true,
  });
}

/**
 * Cancels each encounter card drawn and every card a surge draws after it (agenda 3b has each
 * investigator draw one), so a test can go on to agenda 4.
 */
function cancelTheDrawnCards(table: PlayTable): void {
  for (let left = 10; left > 0 && table.state.pending.length > 0; left--) {
    table.play(answer(table.state.pending[0]!.id, 'cancel'));
  }
}

/** Puts `card` on top of the encounter deck by hand, by way of the set-aside cards. */
function putOnTopOfTheEncounterDeck(table: PlayTable, card: InstanceId): void {
  table.play({ type: 'MoveCard', cardId: card, to: setAside });
  table.play({ type: 'MoveCard', cardId: card, to: encounterDeck, index: 0 });
}

describe('In Too Deep setup', () => {
  it('puts all 15 streets into play with 24 barriers between them, Roland and Daisy at Desolate Coastline', () => {
    const table = started();

    expect([
      table.board.locations.length,
      (table.state.board.barriers ?? []).reduce((sum, { count }) => sum + count, 0),
      table.board.locationOf(roland),
      table.board.locationOf(daisy),
    ]).toEqual([15, 24, coastline, coastline]);
  });

  it.each([
    { street: 'The House on Water Street', location: house, flood: 'partial' },
    { street: 'Innsmouth Harbour', location: harbour, flood: 'partial' },
    { street: 'Desolate Coastline', location: coastline, flood: 'partial' },
    { street: 'Innsmouth Square', location: square, flood: undefined },
  ])('floods $street to $flood', ({ location, flood }) => {
    expect(started().board.location(location).flood).toBe(flood);
  });

  it('connects the streets side by side, with 2 barriers between Shoreward Slums and Desolate Coastline', () => {
    const table = started();

    expect([
      table.board.connectedTo(coastline),
      table.board.barriersBetween(slums, coastline),
    ]).toEqual([[harbour, slums], 2]);
  });

  it('places the black key on Innsmouth Jail, the hideout underlined in the log, and sets the six other keys aside face down', () => {
    const table = inTheCampaign({ [underlinedHideout('innsmouthJail')]: yes });

    expect([table.state.keys?.black, [...(table.state.faceDownKeys ?? [])].sort()]).toEqual([
      { kind: 'card', cardId: jail },
      ['blue', 'green', 'purple', 'red', 'white', 'yellow'],
    ]);
  });

  it('leaves the black key out when no hideout is underlined', () => {
    expect(started().state.keys?.black).toBeUndefined();
  });

  it('brings Robert Friendly, out for blood, into play at Innsmouth Harbour without clues', () => {
    const table = inTheCampaign({ [outForBlood('robertFriendly')]: yes });

    expect([
      table.board.enemiesAt(harbour).map(({ id }) => id),
      table.state.cards[robertFriendly]?.tokens.clue ?? 0,
    ]).toEqual([[robertFriendly], 0]);
  });
});

describe('In Too Deep Suspects', () => {
  it('leaves Robert Friendly, out for blood, without his parley, as each agenda says no Suspect can be parleyed with', () => {
    const table = inTheCampaign({ [outForBlood('robertFriendly')]: yes });
    rolandsTurn(table);
    rolandAt(table, harbour);
    table.answerOnly('pass reaction');

    expect(rejectionOf(() => table.useCardAction(roland, robertFriendly))?.code).toBe(
      'unknownCardAction',
    );
  });
});

describe('In Too Deep Suspects losing aloof', () => {
  it("has Robert Friendly, out for blood, engage Roland as he enters Innsmouth Harbour, as each agenda takes the Suspects' aloof away", () => {
    const table = inTheCampaign({ [outForBlood('robertFriendly')]: yes });
    rolandsTurn(table);

    rolandAt(table, harbour);

    expect(table.events.filter(({ type }) => type === 'EnemyEngaged')).toEqual([
      { type: 'EnemyEngaged', enemyId: robertFriendly, investigatorId: roland },
    ]);
  });
});

describe('In Too Deep act 1, Through the Labyrinth', () => {
  it('lets Roland spend 3 clues, 1 per investigator and 1, to remove 1 of the 2 barriers between Desolate Coastline and Shoreward Slums', () => {
    const table = started();
    rolandsTurn(table);
    table.play(gainClues(3, roland));

    table.useCardAction(roland, table.board.act!.id, 0, [[roland, 3]]);

    expect([
      table.board.barriersBetween(coastline, slums),
      table.state.investigators[0]?.tokens.clue ?? 0,
    ]).toEqual([1, 0]);
  });

  it('ends the game with R1 once Roland and Daisy have both resigned at the Railroad Station', () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, station);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: station,
      ignoreConnections: true,
      ignoreBarriers: true,
    });

    table.useCardAction(roland, station);
    table.startTurn(daisy);
    table.useCardAction(daisy, station);

    expect(table.state.meta.resolution).toBe(IN_TOO_DEEP_RESOLUTIONS.escaped);
  });
});

describe('In Too Deep agendas', () => {
  it('deals Roland 1 damage as his turn ends at fully flooded Desolate Coastline during agenda 1', () => {
    const table = started();
    table.play({ type: 'ChangeFloodLevel', locationId: coastline, change: 'full' });
    rolandsTurn(table);

    table.endTurn(roland);
    table.play(takeWounds(`${codes.barricadedStreets}#1`, roland));

    expect(table.state.investigators[0]?.tokens.damage ?? 0).toBe(1);
  });

  it('spawns the Angry Mob at Innsmouth Square with one of the face-down keys as agenda 2 advances', () => {
    const table = started();
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([
      table.board.enemiesAt(square).map(({ id }) => id),
      Object.values(table.state.keys ?? {}).filter(
        (place) => place.kind === 'card' && place.cardId === angryMob,
      ),
    ]).toEqual([[angryMob], [{ kind: 'card', cardId: angryMob }]]);
  });

  it('floods each Coastal street one level more as agenda 1 advances: Desolate Coastline fully', () => {
    const table = started();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([table.board.location(coastline).flood, table.board.location(square).flood]).toEqual([
      'full',
      undefined,
    ]);
  });

  it('shuffles both set-aside Ravagers from the Deep and Young Deep Ones into the encounter deck as agenda 1 advances', () => {
    const table = started();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(
      [ravager1, ravager2, youngDeepOne1, youngDeepOne2].map(
        (card) => table.state.cards[card]?.zone,
      ),
    ).toEqual([encounterDeck, encounterDeck, encounterDeck, encounterDeck]);
  });
});

describe('In Too Deep last agendas', () => {
  it('floods Innsmouth Square fully and has Roland, first in player order, draw an encounter card as agenda 3 advances', () => {
    const table = started();
    table.play({ type: 'Advance', deck: 'agenda' });
    table.play({ type: 'Advance', deck: 'agenda' });
    const drawnBefore = table.events.length;

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([
      table.board.location(square).flood,
      table.events
        .slice(drawnBefore)
        .flatMap((event) => (event.type === 'EncounterCardDrawn' ? [event.investigatorId] : [])),
    ]).toEqual(['full', [roland]]);
  });

  it('records that Innsmouth was consumed by the rising tide and defeats Roland and Daisy with a physical trauma as agenda 4 advances', () => {
    const table = inTheCampaign({});
    table.play({ type: 'Advance', deck: 'agenda' });
    table.play({ type: 'Advance', deck: 'agenda' });
    table.play({ type: 'Advance', deck: 'agenda' });
    cancelTheDrawnCards(table);

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([
      table.events.filter(({ type }) => type === 'InvestigatorDefeated'),
      table.events.filter(({ type }) => type === 'CampaignStoryRecorded'),
    ]).toMatchObject([
      [
        { investigatorId: roland, trauma: 'physical' },
        { investigatorId: daisy, trauma: 'physical' },
      ],
      [{ key: INNSMOUTH_STORY.innsmouthWasConsumedByTheRisingTide }],
    ]);
  });
});

describe('In Too Deep streets', () => {
  it('spawns the set-aside Innsmouth Shoggoth exhausted as Innsmouth Square is revealed', () => {
    const table = started();

    rolandAt(table, square);

    expect([
      table.board.enemiesAt(square).map(({ id }) => id),
      table.state.cards[shoggoth]?.exhausted,
    ]).toEqual([[shoggoth], true]);
  });

  it('lets Roland, holding a key, move from Marsh Refinery to a connecting street for free', () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, marsh);
    table.play({
      type: 'MoveKey',
      key: 'red',
      to: { kind: 'investigator', investigatorId: roland },
    });
    table.play({ type: 'ChangeBarriers', between: [marsh, house], delta: -1 });

    table.useCardAction(roland, marsh);
    table.answerOnly('The House on Water Street');

    expect(table.board.locationOf(roland)).toBe(house);
  });

  it('offers Roland, holding a key at Marsh Refinery, New Church Green and the House on Water Street, cleared, but not Fish Street Bridge behind 1 barrier', () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, marsh);
    table.play({
      type: 'MoveKey',
      key: 'red',
      to: { kind: 'investigator', investigatorId: roland },
    });
    table.play({ type: 'ChangeBarriers', between: [marsh, churchGreen], delta: -3 });
    table.play({ type: 'ChangeBarriers', between: [marsh, house], delta: -1 });
    table.play({ type: 'ChangeBarriers', between: [marsh, bridge], delta: 1 });

    table.useCardAction(roland, marsh);

    expect(table.board.decisions.at(-1)?.options).toEqual([
      'New Church Green',
      'The House on Water Street',
    ]);
  });
});

describe('In Too Deep cards that move investigators and barriers', () => {
  it('lets Roland, entering Innsmouth Harbour, move on to The House on Water Street by its reaction', () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, harbour);

    table.answerOnly('use reaction');

    expect(table.board.locationOf(roland)).toBe(house);
  });

  it("moves Roland, failing Pulled Back's test at Innsmouth Square, east to Fish Street Bridge past its 2 barriers", () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, square);
    putOnTopOfTheEncounterDeck(table, pulledBack);

    table.drawEncounterCard(roland);
    table.resolveRevelation(pulledBack);
    table.resolveTest('fail');

    expect(table.board.locationOf(roland)).toBe(bridge);
  });

  it("places a third barrier toward First National Grocery, west of Innsmouth Square, as Roland fails the Ravager from the Deep's test after it engages him", () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, square);
    putOnTopOfTheEncounterDeck(table, ravager1);

    table.drawEncounterCard(roland);
    table.resolveTest('fail');

    expect(table.board.barriersBetween(square, grocery)).toBe(3);
  });
});

describe('In Too Deep flashbacks', () => {
  /** Roland at `location` in a campaign whose log says `story`, holding the `keys` the investigators control between them. */
  function rolandHoldingKeysAt(
    location: InstanceId,
    keys: readonly KeyColour[],
    story: Record<string, typeof yes> = {},
    chaosBag?: readonly ChaosToken[],
  ): PlayTable {
    const table = inTheCampaign(story, chaosBag);
    rolandsTurn(table);
    rolandAt(table, location);
    for (const key of keys) {
      table.play({ type: 'MoveKey', key, to: { kind: 'investigator', investigatorId: roland } });
    }
    return table;
  }

  it('puts Joe Sargent into play with Roland, the only investigator at Innsmouth Square, once they control 2 keys (Flashback V)', () => {
    const table = rolandHoldingKeysAt(square, ['red', 'blue']);

    table.useCardAction(roland, square, 1);

    expect(table.state.cards[joeSargent]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: roland,
    });
  });

  it('lets the investigators leave Teachings of the Order set aside at The Little Bookshop once they control 5 keys (Flashback VI)', () => {
    const table = rolandHoldingKeysAt(bookshop, ['red', 'blue', 'green', 'yellow', 'purple']);

    table.useCardAction(roland, bookshop, 1);
    table.answerOnly(`${texts}.teachings.leave`);

    expect(table.state.cards[teachings]?.zone).toEqual(setAside);
  });

  it('puts Teachings of the Order into play with Daisy, the investigator the lead picks, once the investigators take it (Flashback VI)', () => {
    const table = rolandHoldingKeysAt(bookshop, ['red', 'blue', 'green', 'yellow', 'purple']);

    table.useCardAction(roland, bookshop, 1);
    table.answerOnly(`${texts}.teachings.take`);
    table.answerOnly('Daisy Walker');

    expect(table.state.cards[teachings]?.zone).toEqual({ kind: 'playArea', investigatorId: daisy });
  });

  it('adds a +1 token to the chaos bag for the campaign at Sawbone Alley once the investigators control all 7 keys (Flashback VII)', () => {
    const table = rolandHoldingKeysAt(
      sawbone,
      ['red', 'blue', 'green', 'yellow', 'purple', 'white', 'black'],
      {
        [underlinedHideout('innsmouthJail')]: yes,
      },
    );

    table.useCardAction(roland, sawbone);

    expect(table.events.filter(({ type }) => type === 'ChaosBagChanged')).toEqual([
      { type: 'ChaosBagChanged', token: '+1', change: 'add', lasts: 'campaign' },
    ]);
  });

  it('takes the tablet, the token the investigators choose, out of the chaos bag for the campaign at Innsmouth Jail once Roland holds the black key (Flashback VIII)', () => {
    const table = rolandHoldingKeysAt(
      jail,
      ['black'],
      { [underlinedHideout('innsmouthJail')]: yes },
      ['0', 'cultist', 'tablet', 'elderThing'],
    );

    table.useCardAction(roland, jail, 1);
    table.answerOnly(`${texts}.jailbreak.tablet`);

    expect(table.events.filter(({ type }) => type === 'ChaosBagChanged')).toEqual([
      { type: 'ChaosBagChanged', token: 'tablet', change: 'remove', lasts: 'campaign' },
    ]);
  });

  it('refuses Roland a second Flashback VII at Sawbone Alley (once per game, our reading)', () => {
    const table = rolandHoldingKeysAt(
      sawbone,
      ['red', 'blue', 'green', 'yellow', 'purple', 'white', 'black'],
      {
        [underlinedHideout('innsmouthJail')]: yes,
      },
    );
    table.useCardAction(roland, sawbone);

    expect(rejectionOf(() => table.useCardAction(roland, sawbone))?.code).toBe(
      'cardActionLimitReached',
    );
  });

  it('refuses Roland Flashback VIII at Innsmouth Jail while Daisy, not he, holds the black key', () => {
    const table = rolandHoldingKeysAt(jail, [], { [underlinedHideout('innsmouthJail')]: yes }, [
      '0',
      'cultist',
      'tablet',
      'elderThing',
    ]);
    table.play({
      type: 'MoveKey',
      key: 'black',
      to: { kind: 'investigator', investigatorId: daisy },
    });

    expect(rejectionOf(() => table.useCardAction(roland, jail, 1))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('In Too Deep Inundated', () => {
  it('places 1 barrier toward each street beside the Grocery without one, the Esoteric Order, Gilman House and the cleared Square, and none toward the barred Bookshop', () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, grocery);
    table.play({ type: 'ChangeBarriers', between: [grocery, square], delta: -2 });
    putOnTopOfTheEncounterDeck(table, inundated);

    table.drawEncounterCard(roland);
    table.resolveRevelation(inundated);

    expect([
      table.board.barriersBetween(grocery, esotericOrder),
      table.board.barriersBetween(grocery, gilman),
      table.board.barriersBetween(grocery, square),
      table.board.barriersBetween(grocery, bookshop),
      table.events.filter(({ type }) => type === 'EncounterCardDrawn').length,
    ]).toEqual([1, 1, 1, 2, 1]);
  });

  it('gains surge at Desolate Coastline, which takes no barriers, though the way to the Harbour is free', () => {
    const table = started();
    rolandsTurn(table);
    putOnTopOfTheEncounterDeck(table, inundated);

    table.drawEncounterCard(roland);
    table.resolveRevelation(inundated);

    expect([
      table.board.barriersBetween(coastline, harbour),
      table.events.filter(({ type }) => type === 'EncounterCardDrawn').length,
    ]).toEqual([0, 2]);
  });

  it('gains surge at the Railroad Station, where both streets beside it already have barriers toward it', () => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, station);
    putOnTopOfTheEncounterDeck(table, inundated);

    table.drawEncounterCard(roland);
    table.resolveRevelation(inundated);

    expect(table.events.filter(({ type }) => type === 'EncounterCardDrawn')).toHaveLength(2);
  });
});

describe('In Too Deep reference card', () => {
  it.each([
    { street: 'Railroad Station', location: station, east: 4 },
    { street: 'Innsmouth Square', location: square, east: 2 },
    { street: 'Shoreward Slums', location: slums, east: 1 },
  ])('makes the skull -$east at $street, one for each street east of it', ({ location, east }) => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, location);

    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'intellect', difficulty: 3, locationId: location },
      { tokens: ['skull'] },
    );

    expect(suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0).toBe(
      -east,
    );
  });
});

describe('In Too Deep elder thing', () => {
  it('makes the elder thing -2 at Desolate Coastline, with its 2 barriers toward Shoreward Slums', () => {
    const table = started();
    rolandsTurn(table);

    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'intellect', difficulty: 3, locationId: coastline },
      { tokens: ['elderThing'] },
    );

    expect(suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change).toBe(-2);
  });
});

describe('In Too Deep Railroad Station and Fish Street Bridge', () => {
  it("tests Roland's agility as he enters the flooded Railroad Station", () => {
    const table = started();
    rolandsTurn(table);
    table.play({ type: 'ChangeFloodLevel', locationId: station, change: 'partial' });

    rolandAt(table, station);

    expect(table.state.pending.map(({ id }) => id)).toContain(`test:${station}`);
  });

  it('gives Fish Street Bridge 1 shroud plus 1 for each of its 2 barriers toward the Square and 1 toward the Harbour', () => {
    const table = started();

    rolandAt(table, bridge);

    expect(table.board.location(bridge)).toMatchObject({ revealed: true, shroud: 4 });
  });
});

describe('In Too Deep resolutions', () => {
  it.each<{ name: string; outcome: ScenarioOutcome; summary: string[] }>([
    {
      name: 'R1',
      outcome: { kind: 'resolution', id: IN_TOO_DEEP_RESOLUTIONS.escaped },
      summary: [
        `${INNSMOUTH_STORY.madeItSafelyToTheirVehicles}: true`,
        'AwardXp 2',
        'AwardXp 2',
        'scenario.inTooDeep.resolution.doNotSpend',
      ],
    },
    {
      name: 'no resolution',
      outcome: { kind: 'noResolution' },
      summary: ['scenario.inTooDeep.resolution.doNotSpend'],
    },
  ])('records and earns after $name: $summary', ({ outcome, summary }) => {
    const table = inTheCampaign({});
    const ended = { ...table.state, meta: { ...table.state.meta, ended: true as const } };

    expect(
      resolutionSummary(campaign.proposeResolution(ctx, ended, inTooDeepResolutions, outcome)),
    ).toEqual(summary);
  });
});
