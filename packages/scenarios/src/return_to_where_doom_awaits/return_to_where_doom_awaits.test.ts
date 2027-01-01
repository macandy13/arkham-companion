import { describe, expect, it } from 'vitest';
import {
  PlayTable,
  byName,
  cardDbWith,
  decisionId,
  enemyMatching,
  encounterDeck,
  investigatorCode,
  investigatorId,
  type CampaignLog,
  type CardCode,
  type Command,
  type InvestigatorSeat,
  type ScenarioContext,
  type StoryValue,
} from '@arkham/engine';
import {
  cardIn,
  codesIn,
  makeCampaignLog,
  onlyCopyOf,
  rejectionOf,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  ALTERED_PATHS,
  DIVERGING_PATHS,
  DUNWICH_STORY,
  RETURN_TO_WHERE_DOOM_AWAITS_CODES,
  SENTINEL_HILL,
  WHERE_DOOM_AWAITS_CODES,
  returnToWhereDoomAwaits,
  returnToWhereDoomAwaitsCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToWhereDoomAwaitsCards, standardInvestigatorCards),
  scenario: returnToWhereDoomAwaits,
};
const codes = RETURN_TO_WHERE_DOOM_AWAITS_CODES;
const core = WHERE_DOOM_AWAITS_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
/** The five Diverging Paths and the five Altered Paths, as the plain strings `codesIn` lists. */
const diverging: readonly string[] = [...DIVERGING_PATHS, codes.abandonedCamp];
const altered: readonly string[] = [...ALTERED_PATHS, codes.fathomlessLake];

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
    scenarioIds: [returnToWhereDoomAwaits.id],
    position: 0,
  });
}

/** The tank and the seeker's campaign game of Return to Where Doom Awaits, set up with `seed`. */
function started(seed = 1, log = logWith()): PlayTable {
  return PlayTable.setUp(ctx, { seed, investigators: tankAndSeeker, campaign: log });
}

/** The codes of `paths` in the zone of kind `zone`, sorted. */
function pathsIn(table: PlayTable, zone: 'setAside' | 'outOfGame', paths: readonly string[]) {
  return codesIn(table.state, { kind: zone })
    .filter((code) => paths.includes(code))
    .sort();
}

/** The codes of the locations in play of `paths`. */
function pathsInPlay(table: PlayTable, paths: readonly string[]): string[] {
  return table.board.locations
    .map(({ id }) => table.state.cards[id]!.code)
    .filter((code) => paths.includes(code));
}

/** The current act advancing, as the players advance it by hand. */
const actAdvances: Command = { type: 'Advance', deck: 'act' };

/** The tank's turn in round 1, with `spent` of their 3 actions spent already. */
function tankTurnAfterSpending(spent: number): PlayTable {
  const table = started();
  table.nextPhase();
  table.startTurn(tank);
  if (spent > 0) table.spendAction(tank, spent);
  return table;
}

describe('Return to Where Doom Awaits setup', () => {
  it('puts the new Base of the Hill and Ascending Path into play with everyone at the Base, and not the originals', () => {
    const table = started();

    expect(table.board.locations.map(({ id }) => table.state.cards[id]!.code).sort()).toEqual(
      [codes.baseOfTheHill, codes.ascendingPath, core.sentinelPeak].sort(),
    );
    expect(table.board.investigators.map(({ at }) => at)).toEqual([
      'Base of the Hill',
      'Base of the Hill',
    ]);
  });

  it('places the 3 clues the new Base of the Hill prints as everyone starts there', () => {
    expect(started().board.location(byName('Base of the Hill')).clues).toBe(3);
  });

  it.each([1, 2, 3])(
    'sets 3 of the 5 Diverging Paths and 3 of the 5 Altered Paths aside and removes the other 2 of each kind, seed %i',
    (seed) => {
      const table = started(seed);

      expect([
        pathsIn(table, 'setAside', diverging).length,
        pathsIn(table, 'outOfGame', diverging).length,
        pathsIn(table, 'setAside', altered).length,
        pathsIn(table, 'outOfGame', altered).length,
      ]).toEqual([3, 2, 3, 2]);
    },
  );

  it('sets Abandoned Camp and Fathomless Lake aside in some of 8 games and removes them in others', () => {
    const asides = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const aside = codesIn(started(seed).state, { kind: 'setAside' });
      return [aside.includes(codes.abandonedCamp), aside.includes(codes.fathomlessLake)];
    });

    expect(new Set(asides.map(([camp]) => camp))).toEqual(new Set([true, false]));
    expect(new Set(asides.map(([, lake]) => lake))).toEqual(new Set([true, false]));
  });

  it('sets Naomi O’Bannion aside', () => {
    expect(codesIn(started().state, { kind: 'setAside' })).toContain(codes.naomiOBannion);
  });

  it('asks the lead to add Naomi O’Bannion to a deck in place of the clues when Naomi has their back', () => {
    const table = started(
      1,
      logWith({ [DUNWICH_STORY.naomiHasTheInvestigatorsBack]: { kind: 'flag', value: true } }),
    );

    expect(table.state.pending.map(({ id }) => id)).toEqual([
      decisionId('setupByHand:scenario.returnToWhereDoomAwaits.setup.naomi'),
    ]);
  });

  it('puts a Conglomeration of Spheres at the new Ascending Path when Silas was put out of his misery', () => {
    const table = started(
      1,
      logWith({ [DUNWICH_STORY.putSilasBishopOutOfHisMisery]: { kind: 'flag', value: true } }),
    );

    expect(
      table.board.enemyId(
        enemyMatching(byName('Conglomeration of Spheres'), { at: byName('Ascending Path') }),
      ),
    ).toBeDefined();
    expect(table.board.location(byName('Ascending Path')).id).toBe(
      onlyCopyOf(table.state, codes.ascendingPath),
    );
  });

  it('builds the encounter deck from Erratic Fear, Resurgent Evils and Creeping Cold in place of Striking Fear, Ancient Evils and Chilling Cold', () => {
    const sets = new Set(
      codesIn(started().state, encounterDeck).map((code) => cardIn(ctx.cards, code).encounterCode),
    );

    expect(sets).toContain('erratic_fear');
    expect(sets).toContain('resurgent_evils');
    expect(sets).toContain('creeping_cold');
    expect(sets).not.toContain('striking_fear');
    expect(sets).not.toContain('ancient_evils');
    expect(sets).not.toContain('chilling_cold');
  });
});

describe('the new Base of the Hill and Ascending Path', () => {
  it('spends the clue the tank discovers at the new Base of the Hill and puts a random Diverging Path into play next to it, seed 1', () => {
    const table = tankTurnAfterSpending(0);
    const base = onlyCopyOf(table.state, codes.baseOfTheHill);

    table.investigate(tank, { result: 'pass' });

    const [path] = pathsInPlay(table, diverging);
    expect(path).toBeDefined();
    expect(table.board.connectedTo(base)).toContain(onlyCopyOf(table.state, path as CardCode));
    expect([table.board.investigator(tank).clues, table.board.location(base).clues]).toEqual([
      0, 2,
    ]);
    expect(pathsIn(table, 'setAside', diverging)).toHaveLength(2);
  });

  it('advances act 1 with the clue the tank discovers at the new Base of the Hill while the seeker holds 3, and still puts a random Diverging Path into play, seed 1', () => {
    const table = tankTurnAfterSpending(0);
    table.play({ type: 'AdjustInvestigator', investigatorId: seeker, token: 'clue', delta: 3 });

    table.investigate(tank, { result: 'pass' });

    expect(table.board.act?.name).toBe('Ascending the Hill (v. III)');
    expect([table.board.investigator(tank).clues, table.board.investigator(seeker).clues]).toEqual([
      0, 0,
    ]);
    expect(pathsInPlay(table, diverging)).toHaveLength(1);
  });

  it('spends the clue the tank discovers at the new Ascending Path and puts a random Altered Path into play next to it, seed 1', () => {
    const table = started();
    table.play(actAdvances);
    table.nextPhase();
    table.startTurn(tank);
    table.moveTo(tank, byName('Ascending Path'));

    table.investigate(tank, { result: 'pass' });

    const [path] = pathsInPlay(table, altered);
    expect(path).toBeDefined();
    expect(table.board.connectedTo(onlyCopyOf(table.state, codes.ascendingPath))).toContain(
      onlyCopyOf(table.state, path as CardCode),
    );
    expect(table.board.investigator(tank).clues).toBe(0);
  });

  it('reveals the new Ascending Path as act 1 advances', () => {
    const table = started();

    table.play(actAdvances);

    expect(table.board.location(byName('Ascending Path'))).toMatchObject({
      id: onlyCopyOf(table.state, codes.ascendingPath),
      revealed: true,
    });
  });

  it('lets the tank resign with the action of the new Base of the Hill', () => {
    const table = tankTurnAfterSpending(0);

    table.useCardAction(tank, byName('Base of the Hill'), 0);

    expect(table.board.investigator(tank).status).toBe('resigned');
  });

  it('keeps everyone out of the new Ascending Path until it is revealed', () => {
    const table = tankTurnAfterSpending(0);

    expect(rejectionOf(() => table.moveTo(tank, byName('Ascending Path')))).toMatchObject({
      code: 'restricted',
      cannot: 'moveInto',
    });
  });
});

describe('Fathomless Lake', () => {
  it.each([
    { spent: 0, left: 2, doom: 1 },
    { spent: 1, left: 1, doom: 0 },
  ])(
    'places $doom doom on the agenda as the tank reveals it with $left actions left',
    ({ spent, doom }) => {
      const table = tankTurnAfterSpending(spent);
      const lake = onlyCopyOf(table.state, codes.fathomlessLake);
      table.putLocationIntoPlay(lake, SENTINEL_HILL, {
        connectedTo: [onlyCopyOf(table.state, codes.baseOfTheHill)],
      });

      table.moveTo(tank, lake);

      expect(table.board.agenda?.doom).toBe(doom);
    },
  );
});
