import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  cardDbWith,
  encounterDeck,
  instanceId,
  investigatorCode,
  investigatorId,
  newGame,
  PlayTable,
  trait,
  type CampaignLog,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import {
  cardIn,
  codesIn,
  makeCampaignLog,
  rejectionOf,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  BLOOD_ON_THE_ALTAR_CODES,
  BLOOD_ON_THE_ALTAR_SETS,
  DUNWICH_CODES,
  DUNWICH_STORY,
  RETURN_TO_BLOOD_ON_THE_ALTAR_CODES,
  returnToBloodOnTheAltar,
  returnToBloodOnTheAltarCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToBloodOnTheAltarCards, standardInvestigatorCards),
  scenario: returnToBloodOnTheAltar,
};
const core = BLOOD_ON_THE_ALTAR_CODES;
const codes = RETURN_TO_BLOOD_ON_THE_ALTAR_CODES;
const tank = investigatorId('tank');

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/** A standalone game of Return to Blood on the Altar for the tank, shuffled by `seed`. */
function started(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { seed, investigators: tankAlone });
}

/** The tank's campaign game, its log saying the O'Bannion gang has a bone to pick when `grudge`. */
function startedWithTheGang({ grudge }: { grudge: boolean }): PlayTable {
  const story: CampaignLog['story'] = grudge
    ? { [DUNWICH_STORY.oBannionGangHasABoneToPick]: { kind: 'flag', value: true } }
    : {};
  return PlayTable.setUp(ctx, {
    seed: 1,
    investigators: tankAlone,
    campaign: makeCampaignLog({
      investigators: [{ ...rolandMember, code: investigatorCode(tank), name: 'Tank' }],
      story,
      scenarioIds: [returnToBloodOnTheAltar.id],
      position: 0,
    }),
  });
}

/** The codes of the locations in play. */
function locationsInPlay(table: PlayTable): string[] {
  return table.board.locations.map(({ id }) => table.state.cards[id]!.code);
}

/** The codes of the cards dealt beneath the locations. */
function codesBeneathLocations(table: PlayTable): string[] {
  return Object.values(table.state.cards)
    .filter(({ zone }) => zone.kind === 'beneath')
    .map(({ code }) => code);
}

/** The locations in play in the games seeded 1 to 12. */
const twelveVillages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) =>
  locationsInPlay(started(seed)),
);

describe('Return to Blood on the Altar setup', () => {
  it('puts the new Village Commons into play with the tank in it, and not the original', () => {
    const table = started(1);

    expect(locationsInPlay(table)).toContain(codes.villageCommons);
    expect(locationsInPlay(table)).not.toContain(core.villageCommons);
    expect(table.state.cards[table.board.locationOf(tank)!]?.code).toBe(codes.villageCommons);
  });

  it.each([
    { location: 'Bishop’s Brook', code: codes.bishopsBrook },
    { location: 'Burned Ruins', code: codes.burnedRuins },
    { location: 'Osborn’s General Store', code: codes.osbornsGeneralStore },
    { location: 'Congregational Church', code: codes.congregationalChurch },
    { location: 'House in the Reeds', code: codes.houseInTheReeds },
    { location: 'Schoolhouse', code: codes.schoolhouse },
  ])(
    'puts the new $location into play in some of 12 games and leaves it out in others',
    ({ code }) => {
      const villages = twelveVillages.map((village) => village.includes(code));

      expect(villages).toContain(true);
      expect(villages).toContain(false);
    },
  );

  it('puts 5 locations around the Commons in each of 12 games', () => {
    expect(twelveVillages.map((village) => village.length)).toEqual(Array(12).fill(6));
  });

  it('builds the encounter deck from Resurgent Evils in place of Ancient Evils', () => {
    const setsInTheDeck = new Set(
      codesIn(started(1).state, encounterDeck).map((code) => cardIn(ctx.cards, code).encounterCode),
    );

    expect([...setsInTheDeck].sort()).toEqual(
      ['blood_on_the_altar', 'dunwich', 'nightgaunts', 'resurgent_evils', 'whippoorwills'].sort(),
    );
  });

  it('sets both Hired Guns aside when the gang holds no grudge', () => {
    const table = startedWithTheGang({ grudge: false });

    expect(
      codesIn(table.state, { kind: 'setAside' }).filter((code) => code === codes.hiredGun),
    ).toHaveLength(2);
    expect(codesIn(table.state, encounterDeck)).not.toContain(codes.hiredGun);
  });

  it('shuffles one Hired Gun with Naomi’s Crew into the encounter deck after the cards beneath the locations are dealt, and asks the players to spawn the other', () => {
    const table = startedWithTheGang({ grudge: true });
    const naomisCrew = (code: string) =>
      cardIn(ctx.cards, code).encounterCode === BLOOD_ON_THE_ALTAR_SETS.naomisCrew;

    expect(
      codesIn(table.state, { kind: 'setAside' }).filter((code) => code === codes.hiredGun),
    ).toHaveLength(1);
    expect(
      codesIn(table.state, encounterDeck).filter((code) => code === codes.hiredGun),
    ).toHaveLength(1);
    expect(codesIn(table.state, encounterDeck).some(naomisCrew)).toBe(true);
    expect(codesBeneathLocations(table).some(naomisCrew)).toBe(false);
    expect(table.state.pending.map(({ id }) => id)).toContain(
      'setupByHand:scenario.returnToBloodOnTheAltar.setup.hiredGun',
    );
  });
});

describe('the new village locations', () => {
  const alice = investigatorId('alice');
  const road = instanceId('road');
  const place = instanceId('place');
  /** Alice on a road, the location `code` unrevealed next to it, Kidnapped! and Servant of Many Mouths in the encounter deck. */
  const aliceNextTo = (code: string) =>
    PlayTable.start(
      newGame()
        .withLocation(road, blankLocation('road'), { revealed: true })
        .withLocation(place, cardIn(ctx.cards, code))
        .withConnection(road, place)
        .withInvestigator(alice, { locationId: road })
        .withCard(instanceId('kidnapped'), cardIn(ctx.cards, core.kidnapped), encounterDeck)
        .withCard(instanceId('servant'), cardIn(ctx.cards, core.servantOfManyMouths), encounterDeck)
        .withTurnOf(alice),
    );

  it('refuses alice the resource action in the new Village Commons', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(place, cardIn(ctx.cards, codes.villageCommons), { revealed: true })
        .withInvestigator(alice, { locationId: place })
        .withTurnOf(alice),
    );

    expect(rejectionOf(() => table.takeResource(alice))).toMatchObject({
      code: 'restrictedFor',
      cannot: 'resource',
    });
  });

  it.each([
    { result: 'fail' as const, damage: 2 },
    { result: 'pass' as const, damage: 0 },
  ])(
    'deals alice $damage damage as she reveals the new Bishop’s Brook and $result its agility test',
    ({ result, damage }) => {
      const table = aliceNextTo(codes.bishopsBrook);
      table.moveTo(alice, place);

      table.resolveTest(result);
      if (damage > 0) table.takeWounds(alice);

      expect(table.board.investigator(alice).damage ?? 0).toBe(damage);
    },
  );

  it('deals alice 1 damage after she investigates the new Burned Ruins successfully', () => {
    const table = aliceNextTo(codes.burnedRuins);
    table.moveTo(alice, place);

    table.investigate(alice, { result: 'pass' });
    table.takeWounds(alice);

    expect(table.board.investigator(alice).damage).toBe(1);
  });

  it('gives alice 2 resources as she reveals the new Osborn’s General Store', () => {
    const table = aliceNextTo(codes.osbornsGeneralStore);
    const before = table.board.investigator(alice).resources;

    table.moveTo(alice, place);

    expect(table.board.investigator(alice).resources).toBe(before + 2);
  });

  it('draws Kidnapped! from the encounter deck for alice as she reveals the new Congregational Church', () => {
    const table = aliceNextTo(codes.congregationalChurch);

    table.moveTo(alice, place);

    expect(table.state.cards[instanceId('kidnapped')]?.zone).toEqual({ kind: 'resolving' });
  });

  it('draws Servant of Many Mouths from the encounter deck for alice after she discovers a clue in the new Schoolhouse', () => {
    const table = aliceNextTo(codes.schoolhouse);
    table.moveTo(alice, place);

    table.investigate(alice, { result: 'pass' });

    // Servant of Many Mouths spawns at an empty location: the road alice left.
    expect(table.state.cards[instanceId('servant')]?.zone).toEqual({
      kind: 'atLocation',
      locationId: road,
    });
  });
});

describe('the Hired Gun', () => {
  const alice = investigatorId('alice');
  const street = instanceId('street');
  const hiredGun = instanceId('hired_gun');
  const thug = instanceId('thug');
  const huntedDown = instanceId('hunted_down');
  /** A Hired Gun and another Criminal enemy in the street, a Hunted Down being resolved. */
  const withTheHiredGun = PlayTable.start(
    newGame()
      .withLocation(street, blankLocation('street'), { revealed: true })
      .withInvestigator(alice, { locationId: street })
      .withCard(hiredGun, cardIn(ctx.cards, codes.hiredGun), {
        kind: 'atLocation',
        locationId: street,
      })
      .withCard(thug, blankEnemy('thug', { traits: [trait('Criminal')] }), {
        kind: 'atLocation',
        locationId: street,
      })
      .withCard(huntedDown, cardIn(ctx.cards, DUNWICH_CODES.huntedDown), { kind: 'resolving' }),
  );

  it.each([
    { enemy: 'the Hired Gun', id: hiredGun },
    { enemy: 'another Criminal enemy', id: thug },
  ])('gives $enemy hunter', ({ id }) => {
    expect(withTheHiredGun.board.enemyStats(id).keywords).toContainEqual({ name: 'hunter' });
  });

  it('gives Hunted Down peril and surge', () => {
    const names = withTheHiredGun.board.resolvingCard(huntedDown).keywords.map(({ name }) => name);

    expect(names).toEqual(expect.arrayContaining(['peril', 'surge']));
  });
});
