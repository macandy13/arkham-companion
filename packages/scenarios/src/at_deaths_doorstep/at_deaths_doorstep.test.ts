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
  resignAction,
  resolutionId,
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
  atDeathsDoorstep,
  CIRCLE_STORY,
  DEATHS_DOORSTEP_CODES,
  DEATHS_DOORSTEP_RESOLUTIONS,
  deathsDoorstepCards,
  deathsDoorstepResolutions,
  MANOR_ROOMS,
  MEIGER_MANOR,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(deathsDoorstepCards, standardInvestigatorCards),
  scenario: atDeathsDoorstep,
};

/** A standalone game of At Death's Doorstep on standard with two players, tank and seeker. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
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

describe("At Death's Doorstep setup", () => {
  it('lays out the seven rooms of the manor, none of them Spectral', () => {
    const state = started();
    const rooms = (state.order[zoneKey({ kind: 'location', mapId: MEIGER_MANOR })] ?? []).map(
      (id) => state.cards[id]!.code,
    );

    expect(rooms.sort()).toEqual(MANOR_ROOMS.map(({ room }) => room).sort());
  });

  it('starts each investigator in the Entry Hall', () => {
    const state = started();

    for (const investigator of state.investigators) {
      expect(state.cards[investigator.locationId!]?.code).toBe(DEATHS_DOORSTEP_CODES.entryHall);
    }
  });

  it('sets aside the Spectral rooms, Josef Meiger and the Watcher and Realm of Death sets', () => {
    expect(namesIn(started(), { kind: 'setAside' }).sort()).toEqual([
      'Balcony',
      'Billiards Room',
      'Entry Hall',
      'Josef Meiger',
      'Master Bedroom',
      'Office',
      'Realm of Torment',
      'Realm of Torment',
      'Shapes in the Mist',
      'Shapes in the Mist',
      'The Spectral Watcher',
      'Trophy Room',
      'Victorian Halls',
      "Watcher's Grasp",
      "Watcher's Grasp",
    ]);
  });

  it('builds the encounter deck of the lodge, the spectral predators and spirits, Inexorable Fate and Chilling Cold', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(25);
    expect(deck).toContain('Lodge Neophyte');
    expect(deck).toContain('Mysteries of the Lodge');
    expect(deck).toContain('Shadow Hound');
    expect(deck).toContain('Wraith');
    expect(deck).toContain('Fate of All Fools');
    expect(deck).toContain('Crypt Chill');
    expect(deck).not.toContain('Josef Meiger');
    expect(deck).not.toContain('Realm of Torment');
  });

  it("asks the players to place the missing persons' clues by hand", () => {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });

    expect(setup.byHand).toEqual(['scenario.atDeathsDoorstep.setup.missingPersons']);
  });
});

// Printed values are held to ArkhamDB by `arkhamdb_check.test.ts`; these are the rules the
// cards carry beyond them.
describe("At Death's Doorstep acts, Entry Hall and reference", () => {
  const codes = DEATHS_DOORSTEP_CODES;
  const printed = (code: CardCode) => cardStats(ctx.cards, code);

  it.each([
    { card: 'Hidden Agendas', code: codes.hiddenAgendas, advance: undefined },
    {
      card: 'The Spectral Realm',
      code: codes.theSpectralRealm,
      advance: { kind: 'spendClues', clues: perInvestigator(4) },
    },
    { card: 'Escape the Cage', code: codes.escapeTheCage, advance: undefined },
  ])('advances $card by $advance', ({ code, advance }) => {
    expect(printed(code).advance).toEqual(advance);
  });

  it('lets the investigators resign in the Entry Hall', () => {
    expect(printed(codes.entryHall).actions).toEqual([resignAction()]);
  });

  it.each([
    { side: 'easyStandard', skull: -1, tablet: -2, elderThing: -2 },
    { side: 'hardExpert', skull: -2, tablet: -3, elderThing: -4 },
  ] as const)('modifies skull $skull, tablet $tablet, elder thing $elderThing on $side', (side) => {
    const tokens = atDeathsDoorstep.reference?.[side.side];

    expect([tokens?.skull, tokens?.tablet, tokens?.elderThing].map((t) => t?.modifier)).toEqual([
      side.skull,
      side.tablet,
      side.elderThing,
    ]);
  });
});

describe("At Death's Doorstep agendas", () => {
  it('defeats each investigator and ends the game without a resolution when Over the Threshold advances', () => {
    const state = runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      {
        type: 'Advance',
        deck: 'act',
        to: instanceId(`${DEATHS_DOORSTEP_CODES.theSpectralRealm}#1`),
      },
      {
        type: 'Advance',
        deck: 'agenda',
        to: instanceId(`${DEATHS_DOORSTEP_CODES.overTheThreshold}#1`),
      },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBeUndefined();
    expect(Object.values(state.investigators).map((inv) => inv.status)).toEqual([
      'defeated',
      'defeated',
    ]);
  });

  it('defeats tank but leaves seeker resigned when Over the Threshold advances on act 3', () => {
    const state = runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      { type: 'Advance', deck: 'act', to: instanceId(`${DEATHS_DOORSTEP_CODES.escapeTheCage}#1`) },
      { type: 'Resign', investigatorId: investigatorId('seeker'), immediately: true },
      {
        type: 'Advance',
        deck: 'agenda',
        to: instanceId(`${DEATHS_DOORSTEP_CODES.overTheThreshold}#1`),
      },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect(state.meta.ended).toBe(true);
    expect(Object.values(state.investigators).map((inv) => [inv.id, inv.status])).toEqual([
      ['tank', 'defeated'],
      ['seeker', 'resigned'],
    ]);
  });
});

describe("At Death's Doorstep rooms", () => {
  it.each(MANOR_ROOMS.map(({ room, spectral }) => ({ room, spectral })))(
    'gives room $room the symbol and connections of its Spectral version $spectral',
    ({ room, spectral }) => {
      const [own, ghost] = [cardStats(ctx.cards, room), cardStats(ctx.cards, spectral)];

      expect([own.name, own.symbol, own.connectsTo]).toEqual([
        ghost.name,
        ghost.symbol,
        ghost.connectsTo,
      ]);
    },
  );
});

describe("At Death's Doorstep resolutions", () => {
  /** The game ended (on act 1 unless `onAct` names a later act's card), the clues placed. */
  const ended = (onAct?: string) =>
    runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      ...(onAct ? [{ type: 'Advance', deck: 'act', to: instanceId(onAct) } as const] : []),
      { type: 'EndScenario', resolution: resolutionId('R1') },
    ]).state;
  /** The story records a resolution writes, by key. */
  const recordsOf = (changes: ReturnType<typeof campaign.proposeResolution>) =>
    Object.keys(
      Object.fromEntries(
        (changes ?? []).flatMap((change) =>
          change.kind === 'command' && change.command.type === 'RecordStory'
            ? [[change.command.key, change.command.value]]
            : [],
        ),
      ),
    );

  it.each<{ act: string; onAct: string | undefined; note: keyof typeof CIRCLE_STORY }>([
    {
      act: 'act 1, Hidden Agendas (R2)',
      onAct: undefined,
      note: 'learnedNothingOfTheLodgesSchemes',
    },
    {
      act: 'act 2, The Spectral Realm (R3)',
      onAct: `${DEATHS_DOORSTEP_CODES.theSpectralRealm}#1`,
      note: 'neverSeenOrHeardFromAgain',
    },
    {
      act: 'act 3, Escape the Cage (R1)',
      onAct: `${DEATHS_DOORSTEP_CODES.escapeTheCage}#1`,
      note: 'escapedTheSpectralRealm',
    },
  ])('writes "$note" without a resolution on $act', ({ onAct, note }) => {
    const changes = campaign.proposeResolution(ctx, ended(onAct), deathsDoorstepResolutions, {
      kind: 'noResolution',
    });

    expect(recordsOf(changes)).toEqual([CIRCLE_STORY[note]]);
  });

  it('kills tank, who did not resign, and spares seeker, who resigned, when they are trapped (R3)', () => {
    const seekerResigned = runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      { type: 'Resign', investigatorId: investigatorId('seeker'), immediately: true },
      { type: 'EndScenario', resolution: DEATHS_DOORSTEP_RESOLUTIONS.trapped },
    ]).state;
    const changes = campaign.proposeResolution(ctx, seekerResigned, deathsDoorstepResolutions, {
      kind: 'resolution',
      id: DEATHS_DOORSTEP_RESOLUTIONS.trapped,
    });

    const killed = (changes ?? []).flatMap((change) =>
      change.kind === 'command' && change.command.type === 'MarkKilled'
        ? [change.command.code]
        : [],
    );

    expect(killed).toEqual(['tank']);
  });

  it('reminds the players of Over the Threshold’s physical trauma on act 3', () => {
    const changes = campaign.proposeResolution(
      ctx,
      ended(`${DEATHS_DOORSTEP_CODES.escapeTheCage}#1`),
      deathsDoorstepResolutions,
      { kind: 'noResolution' },
    );

    expect(changes).toContainEqual({
      kind: 'byHand',
      textKey: 'scenario.atDeathsDoorstep.resolution.overTheThreshold',
    });
  });
});
