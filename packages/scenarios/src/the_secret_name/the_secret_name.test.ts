import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  perInvestigator,
  PlayTable,
  scenario,
  zoneKey,
  type CardCode,
  type GameState,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  investigatorSeats,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  CIRCLE_STORY,
  DECREPIT_DOORS,
  SECRET_NAME_CODES,
  SECRET_NAME_RESOLUTIONS,
  secretNameCards,
  secretNameResolutions,
  theSecretName,
  TWILIGHT_ABYSS_DECISION,
  UNKNOWN_PLACES_DECK,
  WITCH_HOUSE,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(secretNameCards, standardInvestigatorCards),
  scenario: theSecretName,
};
const codes = SECRET_NAME_CODES;

/** A standalone game of The Secret Name on standard with two players, tank and seeker, set up with `seed`. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: investigatorSeats(2),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

describe('The Secret Name setup', () => {
  it("lays out the Moldy Halls, Walter Gilman's Room and the three rooms behind the Decrepit Doors", () => {
    const state = started();
    const rooms = (state.order[zoneKey({ kind: 'location', mapId: WITCH_HOUSE })] ?? []).map(
      (id) => state.cards[id]!.code,
    );

    expect(rooms.sort()).toEqual(
      [codes.moldyHalls, codes.walterGilmansRoom, ...DECREPIT_DOORS].sort(),
    );
  });

  it('starts each investigator in the Moldy Halls', () => {
    const state = started();

    for (const investigator of state.investigators) {
      expect(state.cards[investigator.locationId!]?.code).toBe(codes.moldyHalls);
    }
  });

  it("sets aside Nahab, the Site of the Sacrifice, Keziah's Room, The Black Book, Strange Geometry and Ghostly Presence", () => {
    expect(namesIn(started(), { kind: 'setAside' }).sort()).toEqual([
      'Ghostly Presence',
      'Ghostly Presence',
      "Keziah's Room",
      'Nahab',
      'Site of the Sacrifice',
      'Strange Geometry',
      'Strange Geometry',
      'The Black Book',
    ]);
  });

  it.each([1, 2, 3, 4, 5, 6])(
    'hides the Witch House Ruins among the bottom four of the seven Unknown Places, seed %i',
    (seed) => {
      const places = namesIn(started(seed), { kind: 'scenarioDeck', deck: UNKNOWN_PLACES_DECK });

      expect(places).toHaveLength(7);
      expect(places.slice(0, 3)).not.toContain('Witch House Ruins');
      expect(places.slice(3)).toContain('Witch House Ruins');
    },
  );

  it('builds the encounter deck of its own set, City of Sins, Inexorable Fate, Realm of Death, Witchcraft and Rats', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toContain('Brown Jenkin');
    expect(deck).toContain('Meddlesome Familiar');
    expect(deck).toContain('Swarm of Rats');
    expect(deck).not.toContain('Nahab');
    expect(deck).not.toContain('Ghostly Presence');
    expect(deck).not.toContain('Strange Geometry');
  });
});

// Printed values are held to ArkhamDB by `arkhamdb_check.test.ts`; these are the rules the
// cards carry beyond them.
describe('The Secret Name acts and rooms', () => {
  const printed = (code: CardCode) => cardStats(ctx.cards, code);

  it.each([
    {
      card: 'Investigating the Witch House',
      code: codes.investigatingTheWitchHouse,
      advance: {
        kind: 'spendClues',
        clues: perInvestigator(3),
        location: codes.walterGilmansRoom,
      },
    },
    {
      card: 'Beyond the Witch House',
      code: codes.beyondTheWitchHouse,
      advance: { kind: 'spendClues', clues: perInvestigator(5), location: codes.witchHouseRuins },
    },
    { card: 'Stopping the Ritual', code: codes.stoppingTheRitual, advance: undefined },
  ])('advances $card by $advance', ({ code, advance }) => {
    expect(printed(code).advance).toEqual(advance);
  });

  it("asks 1 clue per investigator of those in the Moldy Halls to enter Walter Gilman's Room while it is locked", () => {
    expect(printed(codes.walterGilmansRoom).enterCost).toEqual({
      spend: 'groupClues',
      amount: perInvestigator(1),
      at: codes.moldyHalls,
    });
  });

  it.each(DECREPIT_DOORS.map((code) => ({ code })))(
    'shows room $code as a Decrepit Door connected to the Moldy Halls while unrevealed',
    ({ code }) => {
      const room = printed(code);

      expect([room.unrevealedName, room.unrevealedSymbol, room.connectsTo]).toEqual([
        'Decrepit Door',
        'plus',
        ['triangle'],
      ]);
    },
  );
});

describe('The Secret Name ends', () => {
  it('ends with R1 when Marked for Sacrifice advances', () => {
    const state = runFrom(ctx, started(), [
      { type: 'Advance', deck: 'agenda', to: instanceId(`${codes.markedForSacrifice}#1`) },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect([state.meta.ended, state.meta.resolution]).toEqual([
      true,
      SECRET_NAME_RESOLUTIONS.wokeOutside,
    ]);
  });

  it('ends with R2 when Stopping the Ritual advances', () => {
    const state = runFrom(ctx, started(), [
      { type: 'Advance', deck: 'act', to: instanceId(`${codes.stoppingTheRitual}#1`) },
      { type: 'Advance', deck: 'act' },
    ]).state;

    expect([state.meta.ended, state.meta.resolution]).toEqual([
      true,
      SECRET_NAME_RESOLUTIONS.stoppedTheRitual,
    ]);
  });
});

describe('The Secret Name resolutions', () => {
  /** The game ended with R1 on act 1 unless `onAct` names a later act's card; the outcome proposed is each test's own. */
  const ended = (onAct?: string) =>
    runFrom(ctx, started(), [
      ...(onAct ? [{ type: 'Advance', deck: 'act', to: instanceId(onAct) } as const] : []),
      { type: 'EndScenario', resolution: SECRET_NAME_RESOLUTIONS.wokeOutside },
    ]).state;
  /** The mementos a resolution's changes add to "Mementos Discovered". */
  const mementosOf = (changes: ReturnType<typeof campaign.proposeResolution>) =>
    (changes ?? []).flatMap((change) =>
      change.kind === 'command' &&
      change.command.type === 'RecordStory' &&
      change.command.key === CIRCLE_STORY.mementosDiscovered &&
      change.command.value.kind === 'list'
        ? change.command.value.entries
        : [],
    );
  /** Whether the changes offer The Black Book. */
  const offersTheBlackBook = (changes: ReturnType<typeof campaign.proposeResolution>) =>
    (changes ?? []).some(
      (change) =>
        change.kind === 'choice' &&
        change.options.some(
          (option) => option.type === 'EarnCard' && option.card === codes.theBlackBook,
        ),
    );

  it.each<{ act: string; onAct: string | undefined; mementos: string[]; book: boolean }>([
    { act: 'act 1', onAct: undefined, mementos: [], book: false },
    {
      act: 'act 2',
      onAct: `${codes.beyondTheWitchHouse}#1`,
      mementos: ["Gilman's Journal"],
      book: true,
    },
    {
      act: 'act 3',
      onAct: `${codes.stoppingTheRitual}#1`,
      mementos: ["Gilman's Journal", "Keziah's Formulae"],
      book: true,
    },
  ])(
    'finds $mementos on $act in R1, The Black Book offered: $book',
    ({ onAct, mementos, book }) => {
      const changes = campaign.proposeResolution(ctx, ended(onAct), secretNameResolutions, {
        kind: 'resolution',
        id: SECRET_NAME_RESOLUTIONS.wokeOutside,
      });

      expect([mementosOf(changes), offersTheBlackBook(changes)]).toEqual([mementos, book]);
    },
  );

  it.each<{ act: string; onAct: string | undefined; mementos: string[] }>([
    { act: 'act 1', onAct: undefined, mementos: [] },
    { act: 'act 2', onAct: `${codes.beyondTheWitchHouse}#1`, mementos: ["Gilman's Journal"] },
    {
      act: 'act 3',
      onAct: `${codes.stoppingTheRitual}#1`,
      mementos: ["Gilman's Journal", "Keziah's Formulae"],
    },
  ])('finds $mementos on $act without a resolution, as in R1', ({ onAct, mementos }) => {
    const changes = campaign.proposeResolution(ctx, ended(onAct), secretNameResolutions, {
      kind: 'noResolution',
    });

    expect(mementosOf(changes)).toEqual(mementos);
  });

  it('finds all three mementos in R2, with 2 bonus experience and The Black Book offered', () => {
    const changes = campaign.proposeResolution(ctx, ended(), secretNameResolutions, {
      kind: 'resolution',
      id: SECRET_NAME_RESOLUTIONS.stoppedTheRitual,
    });

    expect(mementosOf(changes)).toEqual(["Gilman's Journal", "Keziah's Formulae", 'Worn Crucifix']);
    expect(offersTheBlackBook(changes)).toBe(true);
    expect(changes).toContainEqual({
      kind: 'command',
      command: { type: 'AwardXp', code: 'tank', amount: 2 },
    });
  });

  it('adds a skull token with The Black Book, for the players to drop if nobody takes it', () => {
    const changes = campaign.proposeResolution(ctx, ended(), secretNameResolutions, {
      kind: 'resolution',
      id: SECRET_NAME_RESOLUTIONS.stoppedTheRitual,
    });

    expect(changes).toContainEqual({
      kind: 'command',
      command: { type: 'AddChaosToken', token: 'skull' },
    });
  });
});

describe('The Secret Name Twilight Abyss, put into play beside the Witch House', () => {
  const tank = investigatorId('tank');
  const twilightAbyss = instanceId(`${codes.twilightAbyss}#1`);

  /** Round 1's investigation phase, the Twilight Abyss in play, tank stepping into it by hand. */
  function tankEntersTheAbyss(): PlayTable {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const table = PlayTable.from(ctx, setup);
    for (const key of setup.byHand ?? []) table.play(answer(`setupByHand:${key}`, 'done'));
    table.nextPhase();
    table.play({ type: 'PutLocationIntoPlay', locationId: twilightAbyss, mapId: WITCH_HOUSE });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: twilightAbyss,
      ignoreConnections: true,
    });
    return table;
  }

  it.each<{ skill: 'combat' | 'agility'; failedBy: number }>([
    { skill: 'combat', failedBy: 2 },
    { skill: 'agility', failedBy: 1 },
  ])(
    'deals tank $failedBy damage after entering it and failing the $skill test (3) by $failedBy',
    ({ skill, failedBy }) => {
      const table = tankEntersTheAbyss();
      table.play(answer(TWILIGHT_ABYSS_DECISION, skill));
      table.resolveTest({ failedBy });
      table.takeWounds(tank);

      expect(table.board.investigator(tank).damage).toBe(failedBy);
    },
  );

  it('deals tank no damage after entering it and passing the agility test (3)', () => {
    const table = tankEntersTheAbyss();
    table.play(answer(TWILIGHT_ABYSS_DECISION, 'agility'));
    table.resolveTest('pass');

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(tank).damage).toBe(0);
  });
});
