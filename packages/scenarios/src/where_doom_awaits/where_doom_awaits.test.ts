import { describe, expect, it } from 'vitest';
import {
  PlayTable,
  byName,
  campaign,
  cardDbWith,
  decisionId,
  enemyMatching,
  gainClues,
  investigatorCode,
  skillTestSuggestion,
  investigatorId,
  scenario,
  type CampaignLog,
  type CardCode,
  type Command,
  type Difficulty,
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
  makeCampaignLog,
  rejectionOf,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  ALTERED_PATHS,
  DIVERGING_PATHS,
  DUNWICH_STORY,
  SENTINEL_HILL,
  WHERE_DOOM_AWAITS_CODES,
  WHERE_DOOM_AWAITS_RESOLUTIONS,
  whereDoomAwaits,
  whereDoomAwaitsCards,
  whereDoomAwaitsResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(whereDoomAwaitsCards, standardInvestigatorCards),
  scenario: whereDoomAwaits,
};
const codes = WHERE_DOOM_AWAITS_CODES;
const story = DUNWICH_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const setupKey = 'scenario.whereDoomAwaits.setup';
/** The path codes as the plain strings `codesIn` lists. */
const diverging: readonly string[] = DIVERGING_PATHS;
const altered: readonly string[] = ALTERED_PATHS;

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
    scenarioIds: [whereDoomAwaits.id],
    position: 0,
  });
}

/** A story flag the log holds. */
const flag: StoryValue = { kind: 'flag', value: true };

/**
 * A table of Where Doom Awaits with the tank and the seeker, set up with `seed` from `log`
 * (standalone on `difficulty` without one).
 */
function started({
  seed = 1,
  log,
  difficulty = 'standard',
}: { seed?: number; log?: CampaignLog; difficulty?: Difficulty } = {}): PlayTable {
  return PlayTable.setUp(
    ctx,
    log
      ? { seed, investigators: tankAndSeeker, campaign: log }
      : { seed, investigators: tankAndSeeker, difficulty },
  );
}

/** The one instance of `code`, wherever it lies. */
function cardOf(table: PlayTable, code: CardCode): InstanceId {
  const card = Object.values(table.state.cards).find((each) => each.code === code);
  if (!card) throw new Error(`no copy of ${code}`);
  return card.id;
}

/** How many of `paths` are set aside. */
function setAsideOf(table: PlayTable, paths: readonly string[]): number {
  return codesIn(table.state, { kind: 'setAside' }).filter((code) => paths.includes(code)).length;
}

/** The names of the locations in play, sorted. */
function locationNames(table: PlayTable): string[] {
  return table.board.locations.map(({ name }) => name).sort();
}

/** The current act advancing, as the players advance it by hand. */
const actAdvances: Command = { type: 'Advance', deck: 'act' };
/** The current agenda advancing; no verb advances it outside the mythos phase's doom check. */
const agendaAdvances: Command = { type: 'Advance', deck: 'agenda' };

/**
 * The path `code` put into play next to Base of the Hill, as Base of the Hill's investigation
 * would put a random one, whether setup set it aside or removed it.
 */
function pathNextToTheBase(table: PlayTable, code: CardCode): InstanceId {
  const path = cardOf(table, code);
  table.play({ type: 'PutLocationIntoPlay', locationId: path, mapId: SENTINEL_HILL });
  table.play({
    type: 'AddConnection',
    mapId: SENTINEL_HILL,
    from: cardOf(table, codes.baseOfTheHill),
    to: path,
  });
  return path;
}

/** The tank's turn in round 1, with `spent` of their 3 actions spent already. */
function tankTurnAfterSpending(spent: number): PlayTable {
  const table = started();
  table.nextPhase();
  table.startTurn(tank);
  if (spent > 0) table.spendAction(tank, spent);
  return table;
}

describe('Where Doom Awaits setup', () => {
  it('puts Base of the Hill, Ascending Path and Sentinel Peak into play, with everyone at the Base', () => {
    const table = started();

    expect(locationNames(table)).toEqual(['Ascending Path', 'Base of the Hill', 'Sentinel Peak']);
    expect(table.board.investigators.map(({ at }) => at)).toEqual([
      'Base of the Hill',
      'Base of the Hill',
    ]);
  });

  it.each([1, 2, 3])(
    'sets 3 Diverging Paths, 3 Altered Paths and Seth Bishop aside and removes the fourth of each kind, seed %i',
    (seed) => {
      const table = started({ seed });
      const outOfGame = codesIn(table.state, { kind: 'outOfGame' });

      expect(setAsideOf(table, DIVERGING_PATHS)).toBe(3);
      expect(setAsideOf(table, ALTERED_PATHS)).toBe(3);
      expect(outOfGame.filter((code) => diverging.includes(code))).toHaveLength(1);
      expect(outOfGame.filter((code) => altered.includes(code))).toHaveLength(1);
      expect(codesIn(table.state, { kind: 'setAside' })).toContain(codes.sethBishop);
    },
  );

  it.each<{ records: Record<string, StoryValue>; act2: CardCode; version: string }>([
    {
      records: { [story.restoredSilasBishop]: flag },
      act2: codes.ascendingTheHillV1,
      version: 'v. I',
    },
    {
      records: { [story.failedToRecoverTheNecronomicon]: flag },
      act2: codes.ascendingTheHillV2,
      version: 'v. II',
    },
    {
      records: { [story.necronomiconWasStolen]: flag },
      act2: codes.ascendingTheHillV2,
      version: 'v. II',
    },
    {
      records: { [story.putSilasBishopOutOfHisMisery]: flag },
      act2: codes.ascendingTheHillV3,
      version: 'v. III',
    },
  ])('plays act 2 in its $version from the log $records', ({ records, act2 }) => {
    const deck = codesIn(started({ log: logWith(records) }).state, { kind: 'actDeck' });

    expect(deck).toEqual([codes.thePathToTheHill, act2, codes.theGateOpens]);
  });

  it.each<{ escaped: number; records: Record<string, StoryValue> }>([
    { escaped: 0, records: {} },
    { escaped: 3, records: { [story.broodEscapedIntoTheWild]: { kind: 'count', value: 3 } } },
  ])(
    'places $escaped doom on agenda 1 when $escaped brood escaped into the wild',
    ({ escaped, records }) => {
      const table = started({ log: logWith(records) });

      expect(table.board.agenda?.doom ?? 0).toBe(escaped);
    },
  );

  it.each<{ difficulty: Difficulty; token: string }>([
    { difficulty: 'easy', token: '-3' },
    { difficulty: 'standard', token: '-5' },
    { difficulty: 'hard', token: '-6' },
    { difficulty: 'expert', token: '-7' },
  ])('adds a $token token for the campaign on $difficulty', ({ difficulty, token }) => {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty,
      investigators: tankAndSeeker,
    });

    expect(setup.campaignChaosTokens).toEqual([token]);
  });

  it('puts a Conglomeration of Spheres at Ascending Path and shuffles the rest of its set in when Silas was put out of his misery', () => {
    const table = started({ log: logWith({ [story.putSilasBishopOutOfHisMisery]: flag }) });
    const deck = codesIn(table.state, { kind: 'encounterDeck' });

    expect(
      table.board.enemyId(
        enemyMatching(byName('Conglomeration of Spheres'), { at: byName('Ascending Path') }),
      ),
    ).toBeDefined();
    expect(deck).toContain(codes.conglomerationOfSpheres);
    expect(deck).toContain(codes.servantOfTheLurker);
  });

  it('leaves the Hideous Abominations out when Silas was restored', () => {
    const deck = codesIn(started({ log: logWith({ [story.restoredSilasBishop]: flag }) }).state, {
      kind: 'encounterDeck',
    });

    expect(deck).not.toContain(codes.conglomerationOfSpheres);
    expect(deck).not.toContain(codes.servantOfTheLurker);
  });

  it('asks the players to give the lead investigator a clue when Naomi has their back', () => {
    const table = started({ log: logWith({ [story.naomiHasTheInvestigatorsBack]: flag }) });

    expect(table.state.pending.map(({ id }) => id)).toEqual([
      decisionId(`setupByHand:${setupKey}.naomiOneClue`),
    ]);
  });

  it('asks the players to give the lead investigator 2 clues when Naomi has the back of three investigators', () => {
    const rogue = investigatorId('rogue');
    const log = makeCampaignLog({
      investigators: [
        { ...rolandMember, code: investigatorCode(tank), name: 'Tank' },
        { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
        { ...rolandMember, code: investigatorCode(rogue), name: 'Rogue' },
      ],
      story: { [story.naomiHasTheInvestigatorsBack]: flag },
      scenarioIds: [whereDoomAwaits.id],
      position: 0,
    });

    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: [...tankAndSeeker, { id: rogue, code: investigatorCode(rogue) }],
      campaign: log,
    });

    expect(table.state.pending.map(({ id }) => id)).toEqual([
      decisionId(`setupByHand:${setupKey}.naomiTwoClues`),
    ]);
  });
});

describe('Where Doom Awaits locations', () => {
  it('puts a random set-aside Diverging Path into play next to Base of the Hill as the tank passes its investigation, seed 1', () => {
    const table = tankTurnAfterSpending(0);
    const base = cardOf(table, codes.baseOfTheHill);

    table.useCardAction(tank, byName('Base of the Hill'), 0);
    table.resolveTest('pass', { for: tank });

    const path = table.board.locations.find(({ id }) =>
      diverging.includes(table.state.cards[id]!.code),
    );
    expect(path?.name).toBe('Diverging Path');
    expect(table.board.connectedTo(base)).toContain(path?.id);
    expect(setAsideOf(table, DIVERGING_PATHS)).toBe(2);
  });

  it('lets the seeker search for a path from Base of the Hill after the tank failed theirs in the same round', () => {
    const table = started();
    table.nextPhase();
    table.startTurn(tank);
    table.useCardAction(tank, byName('Base of the Hill'), 0);
    table.resolveTest('fail', { for: tank });
    table.endTurn(tank);
    table.startTurn(seeker);

    table.useCardAction(seeker, byName('Base of the Hill'), 0);
    table.resolveTest('pass', { for: seeker });

    expect(setAsideOf(table, DIVERGING_PATHS)).toBe(2);
  });

  it('refuses the tank a second search for a path from Base of the Hill in the same round, even after a failed one', () => {
    const table = started();
    table.nextPhase();
    table.startTurn(tank);
    table.useCardAction(tank, byName('Base of the Hill'), 0);
    table.resolveTest('fail', { for: tank });

    expect(
      rejectionOf(() => table.useCardAction(tank, byName('Base of the Hill'), 0)),
    ).toMatchObject({ code: 'cardActionLimitReached' });
  });

  it('puts a random set-aside Altered Path into play next to Ascending Path as the tank passes its investigation there, seed 1', () => {
    const table = started();
    // Act 1's back reveals Ascending Path, which can't be entered before.
    table.play(actAdvances);
    table.nextPhase();
    table.startTurn(tank);
    table.moveTo(tank, byName('Ascending Path'));

    table.useCardAction(tank, byName('Ascending Path'), 0);
    table.resolveTest('pass', { for: tank });

    const path = table.board.locations.find(({ id }) =>
      altered.includes(table.state.cards[id]!.code),
    );
    expect(path?.name).toBe('Altered Path');
    expect(table.board.connectedTo(cardOf(table, codes.ascendingPath))).toContain(path?.id);
    expect([setAsideOf(table, ALTERED_PATHS), setAsideOf(table, DIVERGING_PATHS)]).toEqual([2, 3]);
  });

  it('lets the tank resign with the action of Base of the Hill', () => {
    const table = tankTurnAfterSpending(0);

    table.useCardAction(tank, byName('Base of the Hill'), 1);

    expect(table.board.investigator(tank).status).toBe('resigned');
  });

  it('keeps everyone out of Ascending Path until it is revealed', () => {
    const table = tankTurnAfterSpending(0);

    expect(rejectionOf(() => table.moveTo(tank, byName('Ascending Path')))).toMatchObject({
      code: 'restricted',
      cannot: 'moveInto',
    });
  });

  it('gives the tank 2 horror as they reveal Slaughtered Woods with no actions left', () => {
    const table = tankTurnAfterSpending(2);
    const woods = pathNextToTheBase(table, codes.slaughteredWoods);

    table.moveTo(tank, woods);
    table.takeWounds(tank, { horror: 2 });

    expect(table.board.investigator(tank).horror).toBe(2);
  });

  it('deals the tank 2 damage as they reveal A Tear in the Path with no actions left', () => {
    const table = tankTurnAfterSpending(2);
    const tear = pathNextToTheBase(table, codes.aTearInThePath);

    table.moveTo(tank, tear);
    table.takeWounds(tank, { damage: 2 });

    expect(table.board.investigator(tank).damage).toBe(2);
  });

  it('discards the top 5 cards of the tank’s deck as they reveal Uprooted Woods with no actions left', () => {
    const table = tankTurnAfterSpending(2);
    const uprooted = pathNextToTheBase(table, codes.uprootedWoods);

    table.moveTo(tank, uprooted);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: tank, amount: 5 },
    ]);
  });

  it('gives the tank no horror and asks nothing as they reveal Slaughtered Woods with 2 actions left', () => {
    const table = tankTurnAfterSpending(0);
    const woods = pathNextToTheBase(table, codes.slaughteredWoods);

    table.moveTo(tank, woods);

    expect([table.board.investigator(tank).horror, table.state.pending]).toEqual([0, []]);
  });

  it.each([
    { spent: 0, left: 2, horror: 2 },
    { spent: 1, left: 1, horror: 1 },
  ])(
    'gives the tank $horror horror as they reveal Lost Memories with $left actions left',
    ({ spent, horror }) => {
      const table = tankTurnAfterSpending(spent);
      const memories = pathNextToTheBase(table, codes.lostMemories);

      table.moveTo(tank, memories);
      table.takeWounds(tank, { horror });

      expect(table.board.investigator(tank).horror).toBe(horror);
    },
  );

  it('discards the top 4 cards of the tank’s deck as they reveal Eerie Glade with 2 actions left', () => {
    const table = tankTurnAfterSpending(0);
    const glade = pathNextToTheBase(table, codes.eerieGlade);

    table.moveTo(tank, glade);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: tank, amount: 2 },
      { type: 'DiscardFromDeck', investigatorId: tank, amount: 2 },
    ]);
  });

  it("ends the tank's turn as they reveal Frozen Spring", () => {
    const table = tankTurnAfterSpending(0);
    const spring = pathNextToTheBase(table, codes.frozenSpring);

    table.moveTo(tank, spring);

    expect(table.board.investigator(tank).turnTaken).toBe(true);
  });

  it('places 2 doom on Destroyed Path as the tank reveals it and removes 1 as they pass its investigation', () => {
    const table = tankTurnAfterSpending(0);
    const destroyed = pathNextToTheBase(table, codes.destroyedPath);
    table.moveTo(tank, destroyed);
    const placed = table.board.location(destroyed).doom;

    table.useCardAction(tank, byName('Destroyed Path'), 0);
    table.resolveTest('pass', { for: tank });

    expect(placed).toBe(2);
    expect(table.board.location(destroyed).doom).toBe(1);
  });

  it('spawns at Dimensional Gap the first enemy discarded from the encounter deck as the tank reveals it', () => {
    const table = tankTurnAfterSpending(0);
    const gap = pathNextToTheBase(table, codes.dimensionalGap);

    table.moveTo(tank, gap);

    expect(table.board.enemiesAt(gap)).toHaveLength(1);
  });
});

describe('Where Doom Awaits acts and agendas', () => {
  /**
   * Act 3 current, Sentinel Peak still unrevealed, and the tank at Ascending Path in their turn,
   * the tank and the seeker holding `clues`.
   */
  function actThreeWithTheTankAtAscendingPath(clues: { tank: number; seeker: number }) {
    const table = started();
    table.play(actAdvances);
    table.play(actAdvances);
    table.nextPhase();
    table.startTurn(tank);
    table.moveTo(tank, byName('Ascending Path'));
    if (clues.tank > 0) table.play(gainClues(clues.tank, tank));
    if (clues.seeker > 0) table.play(gainClues(clues.seeker, seeker));
    return table;
  }

  it('removes all clues from the locations and reveals Ascending Path as act 1 advances', () => {
    const table = tankTurnAfterSpending(0);
    const woods = pathNextToTheBase(table, codes.slaughteredWoods);
    table.moveTo(tank, woods);
    const before = table.board.location(woods).clues;

    table.play(actAdvances);

    expect([before, table.board.location(woods).clues]).toEqual([2, 0]);
    expect(table.board.location(byName('Ascending Path')).revealed).toBe(true);
  });

  it('removes Seth Bishop from the game as act 2 (v. I) advances', () => {
    const table = started({ log: logWith({ [story.restoredSilasBishop]: flag }) });
    table.play(actAdvances);
    const sethBishop = cardOf(table, codes.sethBishop);

    table.play(actAdvances);

    expect(table.state.cards[sethBishop]!.zone.kind).toBe('outOfGame');
  });

  it.each<{ records: Record<string, StoryValue>; version: string; damage: number }>([
    { records: { [story.necronomiconWasStolen]: flag }, version: 'v. II', damage: 0 },
    { records: {}, version: 'v. III', damage: 2 },
  ])(
    'spawns Seth Bishop at Sentinel Peak with $damage damage as act 2 ($version) advances',
    ({ records, damage }) => {
      const table = started({ log: logWith(records) });
      table.play(actAdvances);
      const sethBishop = cardOf(table, codes.sethBishop);

      table.play(actAdvances);

      expect(table.board.enemy(sethBishop).at).toBe('Sentinel Peak');
      expect(table.state.cards[sethBishop]!.tokens.damage ?? 0).toBe(damage);
    },
  );

  it('advances act 1 as soon as the tank and the seeker hold 2 clues each', () => {
    const table = started();

    table.play(gainClues(2, tank));
    table.play(gainClues(2, seeker));

    expect(codesIn(table.state, { kind: 'actDeck' })[0]).toBe(codes.ascendingTheHillV3);
  });

  it('keeps clues off a Diverging Path revealed while act 2 is current', () => {
    const table = started();
    table.play(actAdvances);
    table.nextPhase();
    table.startTurn(tank);
    const woods = pathNextToTheBase(table, codes.slaughteredWoods);

    table.moveTo(tank, woods);

    expect(table.board.location(woods).clues).toBe(0);
  });

  it('advances act 2 as the tank enters Sentinel Peak, which then gets its 4 clues', () => {
    const table = started();
    table.play(actAdvances);
    table.nextPhase();
    table.startTurn(tank);
    table.moveTo(tank, byName('Ascending Path'));
    table.play(gainClues(2, tank));
    table.play(gainClues(2, seeker));

    table.moveTo(tank, byName('Sentinel Peak'));

    expect(codesIn(table.state, { kind: 'actDeck' })).toEqual([codes.theGateOpens]);
    expect(table.board.location(byName('Sentinel Peak')).clues).toBe(4);
  });

  it('takes 4 clues from the group as the tank enters the unrevealed Sentinel Peak', () => {
    const table = actThreeWithTheTankAtAscendingPath({ tank: 1, seeker: 3 });

    table.moveTo(tank, byName('Sentinel Peak'));

    expect([table.board.investigator(tank).clues, table.board.investigator(seeker).clues]).toEqual([
      0, 0,
    ]);
  });

  it('refuses the tank entry to the unrevealed Sentinel Peak while the group holds 3 clues', () => {
    const table = actThreeWithTheTankAtAscendingPath({ tank: 1, seeker: 2 });

    expect(rejectionOf(() => table.moveTo(tank, byName('Sentinel Peak')))).toMatchObject({
      code: 'enterCostUnpaid',
    });
  });

  it('refuses act 3 to the tank spending 4 clues at Ascending Path', () => {
    const table = actThreeWithTheTankAtAscendingPath({ tank: 4, seeker: 0 });

    expect(rejectionOf(() => table.spendCluesToAdvanceAct([[tank, 4]]))).toMatchObject({
      code: 'cardActionCostUnpaid',
    });
  });

  it('ends the game with Resolution 1 as the tank spends 4 clues at Sentinel Peak', () => {
    const table = actThreeWithTheTankAtAscendingPath({ tank: 8, seeker: 0 });
    table.moveTo(tank, byName('Sentinel Peak'));

    table.spendCluesToAdvanceAct([[tank, 4]]);

    expect(table.state.meta.resolution).toBe(WHERE_DOOM_AWAITS_RESOLUTIONS.enteredTheGate);
  });

  it('shuffles the encounter discard pile back into the deck as agenda 1 advances', () => {
    const table = started();
    const vortex = cardOf(table, codes.vortexOfTime);
    table.play({ type: 'MoveCard', cardId: vortex, to: { kind: 'encounterDiscard' } });

    table.play(agendaAdvances);

    expect(codesIn(table.state, { kind: 'encounterDiscard' })).toEqual([]);
    expect(codesIn(table.state, { kind: 'encounterDeck' })).toContain(codes.vortexOfTime);
  });

  it('ends the game with Resolution 2 as agenda 2 advances', () => {
    const table = started();
    table.play(agendaAdvances);

    table.play(agendaAdvances);

    expect(table.state.meta.resolution).toBe(WHERE_DOOM_AWAITS_RESOLUTIONS.yogSothothEscaped);
  });
});

describe('Where Doom Awaits encounter cards', () => {
  it('moves a Devotee of the Key from Ascending Path to Sentinel Peak at the end of the enemy phase', () => {
    const table = started();
    // Act 1's back reveals Ascending Path, so the Devotee stands at a revealed location.
    table.play(actAdvances);
    const devotee = cardOf(table, codes.devoteeOfTheKey);
    table.play({ type: 'SpawnEnemy', enemyId: devotee, at: cardOf(table, codes.ascendingPath) });
    table.nextPhase();
    table.startTurn(tank);
    table.endTurn(tank);
    table.startTurn(seeker);
    table.endTurn(seeker);
    table.nextPhase();

    table.nextPhase();

    expect(table.board.enemy(devotee).at).toBe('Sentinel Peak');
  });

  it('discards a Devotee of the Key at Sentinel Peak at the end of the enemy phase and places 2 doom on the agenda', () => {
    const table = started();
    const devotee = cardOf(table, codes.devoteeOfTheKey);
    table.play({ type: 'SpawnEnemy', enemyId: devotee, at: cardOf(table, codes.sentinelPeak) });
    table.nextPhase();
    table.startTurn(tank);
    table.endTurn(tank);
    table.startTurn(seeker);
    table.endTurn(seeker);
    table.nextPhase();
    const doom = table.board.agenda?.doom ?? 0;

    table.nextPhase();

    expect(table.state.cards[devotee]?.zone.kind).toBe('encounterDiscard');
    expect(table.board.agenda?.doom).toBe(doom + 2);
  });

  it('spawns a Crazed Shoggoth drawn by the seeker at the Altered Path in play', () => {
    const table = tankTurnAfterSpending(0);
    const uprooted = pathNextToTheBase(table, codes.uprootedWoods);
    table.endTurn(tank);
    const shoggoth = cardOf(table, codes.crazedShoggoth);
    table.play({ type: 'MoveCard', cardId: shoggoth, to: { kind: 'encounterDeck' }, index: 0 });

    table.drawEncounterCard(seeker);

    expect(table.board.enemy(shoggoth).at).toBe(table.board.location(uprooted).name);
  });

  it('discards the top 3 cards of each investigator’s deck as Rites Howled is revealed', () => {
    const table = tankTurnAfterSpending(0);
    table.endTurn(tank);
    const rites = cardOf(table, codes.ritesHowled);
    table.play({ type: 'MoveCard', cardId: rites, to: { kind: 'encounterDeck' }, index: 0 });

    table.drawEncounterCard(seeker);
    table.resolveRevelation(byName('Rites Howled'));

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: tank, amount: 3 },
      { type: 'DiscardFromDeck', investigatorId: seeker, amount: 3 },
    ]);
  });

  it('tests only the investigators at Sentinel Hill locations as Vortex of Time is revealed', () => {
    const table = tankTurnAfterSpending(0);
    const woods = pathNextToTheBase(table, codes.uprootedWoods);
    table.moveTo(tank, woods);
    table.endTurn(tank);
    const vortex = cardOf(table, codes.vortexOfTime);
    table.play({ type: 'MoveCard', cardId: vortex, to: { kind: 'encounterDeck' }, index: 0 });

    table.drawEncounterCard(seeker);
    table.resolveRevelation(byName('Vortex of Time'));
    table.resolveTest('fail', { for: seeker });
    table.takeWounds(seeker, { damage: 2 });

    expect(table.board.investigator(seeker).damage).toBe(2);
    expect(table.board.investigator(tank).damage).toBe(0);
  });
});

describe('Where Doom Awaits reference card', () => {
  /** The change `token` makes to the tank's intellect test (3) at `locationId`. */
  function changeOf(table: PlayTable, token: 'skull' | 'tablet', locationId: InstanceId) {
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: tank, skill: 'intellect', difficulty: 3, locationId },
      { tokens: [token] },
    );
    return suggestion.trace.find((entry) => 'token' in entry.source && entry.source.token === token)
      ?.change;
  }

  it.each<{ difficulty: Difficulty; skull: number }>([
    { difficulty: 'standard', skull: -1 },
    { difficulty: 'hard', skull: -2 },
  ])('reads the skull as $skull on $difficulty at Base of the Hill', ({ difficulty, skull }) => {
    const table = started({ difficulty });

    expect(changeOf(table, 'skull', cardOf(table, codes.baseOfTheHill))).toBe(skull);
  });

  it.each<{ difficulty: Difficulty; skull: number }>([
    { difficulty: 'standard', skull: -3 },
    { difficulty: 'hard', skull: -5 },
  ])(
    'reads the skull as $skull on $difficulty at Uprooted Woods, an Altered Path',
    ({ difficulty, skull }) => {
      const table = started({ difficulty });
      table.nextPhase();
      table.startTurn(tank);
      const uprooted = pathNextToTheBase(table, codes.uprootedWoods);
      table.moveTo(tank, uprooted);

      expect(changeOf(table, 'skull', uprooted)).toBe(skull);
    },
  );

  it.each<{ side: 'easyStandard' | 'hardExpert' }>([
    { side: 'easyStandard' },
    { side: 'hardExpert' },
  ])('has the cultist reveal another token on $side', ({ side }) => {
    expect(whereDoomAwaits.reference![side].cultist?.revealsAnother).toEqual({});
  });

  it('reads the tablet as -2 on agenda 1 and -4 on agenda 2 on Standard', () => {
    const table = started();
    const base = cardOf(table, codes.baseOfTheHill);
    const onAgendaOne = changeOf(table, 'tablet', base);

    table.play(agendaAdvances);

    expect([onAgendaOne, changeOf(table, 'tablet', base)]).toEqual([-2, -4]);
  });
});

describe('Where Doom Awaits resolutions', () => {
  /** What a resolution proposes for `state` once the game has ended with `outcome`. */
  function proposed(state: GameState, outcome: ScenarioOutcome) {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(ctx, ended, whereDoomAwaitsResolutions, outcome, []);
    return proposal?.kind === 'changes' ? proposal.changes : [];
  }

  /** The commands a resolution proposes, by type. */
  function commandTypes(state: GameState, outcome: ScenarioOutcome): string[] {
    return proposed(state, outcome).flatMap((change) =>
      change.kind === 'command' ? [change.command.type] : [],
    );
  }

  it('records that the investigators entered the gate after Resolution 1', () => {
    const changes = proposed(started().state, {
      kind: 'resolution',
      id: WHERE_DOOM_AWAITS_RESOLUTIONS.enteredTheGate,
    });

    expect(changes).toContainEqual(
      expect.objectContaining({
        command: expect.objectContaining({ key: story.investigatorsEnteredTheGate }),
      }),
    );
  });

  it.each<{ ending: string; outcome: ScenarioOutcome }>([
    {
      ending: 'Resolution 2',
      outcome: { kind: 'resolution', id: WHERE_DOOM_AWAITS_RESOLUTIONS.yogSothothEscaped },
    },
    { ending: 'no resolution', outcome: { kind: 'noResolution' } },
  ])(
    'records Yog-Sothoth becoming one with all reality, drives both investigators insane and loses the campaign after $ending',
    ({ outcome }) => {
      expect(commandTypes(started().state, outcome)).toEqual([
        'RecordStory',
        'MarkInsane',
        'MarkInsane',
        'EndCampaign',
      ]);
    },
  );
});
