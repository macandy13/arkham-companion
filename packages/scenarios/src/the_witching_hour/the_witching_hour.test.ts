import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  atLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  perInvestigator,
  resolutionId,
  scenario,
  zoneKey,
  type CardCode,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import {
  cardIn,
  investigatorSeats,
  namesIn,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  CIRCLE_STORY,
  LOST_IN_THE_WOODS_DECISION,
  theWitchingHour,
  UNION_AND_DISILLUSION_CODES,
  WITCHING_HOUR_CODES,
  WITCHING_HOUR_RESOLUTIONS,
  WITCHING_HOUR_WOODS,
  witchingHourCards,
  witchingHourResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(witchingHourCards, standardInvestigatorCards),
  scenario: theWitchingHour,
};

/** A standalone game of The Witching Hour on standard with `players` (tank first, then seeker). */
function started(players = 2): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: investigatorSeats(players),
  });
  return execute(ctx, emptyState(), setup).state;
}

describe('The Witching Hour setup', () => {
  const woods = { kind: 'location', mapId: WITCHING_HOUR_WOODS } as const;

  it('deals 3 Witch-Haunted Woods in front of tank, the lead, and 2 in front of seeker', () => {
    const state = started();
    const inFrontOf = (investigator: string) =>
      (state.order[zoneKey(woods)] ?? []).filter(
        (id) => state.cards[id]?.inFrontOf === investigator,
      );

    expect(namesIn(ctx.cards, state, woods)).toEqual(Array(5).fill('Witch-Haunted Woods'));
    expect(inFrontOf('tank')).toHaveLength(3);
    expect(inFrontOf('seeker')).toHaveLength(2);
  });

  it('starts each investigator at one of the Woods in front of them', () => {
    const state = started();

    for (const investigator of state.investigators) {
      const start = investigator.locationId && state.cards[investigator.locationId];
      expect(start).toMatchObject({ inFrontOf: investigator.id, faceUp: true });
    }
  });

  it('sets aside the six Arkham Woods, Anette Mason, the Witches’ Circle and both Agents sets', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'Anette Mason',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Daemonic Piping',
      'Daemonic Piping',
      'Daemonic Piping',
      'Goat Spawn',
      'Goat Spawn',
      'Goat Spawn',
      'Piper of Azathoth',
      'Relentless Dark Young',
      "Witches' Circle",
    ]);
  });

  it('builds the encounter deck of the coven, witchcraft, city of sins, Ancient Evils and Striking Fear', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(26);
    expect(deck).toContain('Coven Initiate');
    expect(deck).toContain('Centuries of Secrets');
    expect(deck).toContain('Rotting Remains');
    expect(deck).not.toContain('Anette Mason');
    expect(deck).not.toContain('Daemonic Piping');
  });
});

describe('The Witching Hour acts', () => {
  const act = (code: CardCode) => cardStats(ctx.cards, code);

  it.each([
    { stage: 1, code: WITCHING_HOUR_CODES.lostInTheWoods, cannotEnterOthers: true },
    { stage: 2, code: WITCHING_HOUR_CODES.witchHauntings, cannotEnterOthers: true },
    { stage: 3, code: WITCHING_HOUR_CODES.pathsIntoTwilight, cannotEnterOthers: false },
    { stage: 4, code: WITCHING_HOUR_CODES.aCircleUnbroken, cannotEnterOthers: false },
  ])(
    'act $stage connects the locations in front of you; cannot enter others’ is $cannotEnterOthers',
    ({ code, cannotEnterOthers }) => {
      expect(act(code).connections).toEqual({ link: 'inFront' });
      expect(act(code).restrictions ?? []).toEqual(
        cannotEnterOthers ? [{ cannot: 'moveInto', of: 'inFrontOfOthers' }] : [],
      );
    },
  );

  it('lets the group spend 2 clues each on Lost in the Woods only as the round ends', () => {
    expect(act(WITCHING_HOUR_CODES.lostInTheWoods).advance).toEqual({
      kind: 'spendCluesAtRoundEnd',
      decision: LOST_IN_THE_WOODS_DECISION,
      clues: perInvestigator(2),
    });
  });

  it('lets the group spend 3 clues each on Paths into Twilight at any time', () => {
    expect(act(WITCHING_HOUR_CODES.pathsIntoTwilight).advance).toEqual({
      kind: 'spendClues',
      clues: perInvestigator(3),
    });
  });

  it('leaves Witch Hauntings, where a single investigator spends the clues, to the players', () => {
    expect(act(WITCHING_HOUR_CODES.witchHauntings).advance).toBeUndefined();
  });
});

describe("The Witching Hour's circle", () => {
  const circle = instanceId(`${WITCHING_HOUR_CODES.witchesCircle}#1`);
  const anette = instanceId(`${WITCHING_HOUR_CODES.anetteMason}#1`);
  const tank = investigatorId('tank');
  /** A standalone game advanced to Paths into Twilight and past it, to A Circle Unbroken. */
  const atTheCircle = () =>
    runFrom(ctx, started(), [
      {
        type: 'Advance',
        deck: 'act',
        to: instanceId(`${WITCHING_HOUR_CODES.pathsIntoTwilight}#1`),
      },
      { type: 'Advance', deck: 'act' },
    ]).state;

  it('puts the Witches’ Circle into play on the woods and spawns Anette Mason there when Paths into Twilight advances', () => {
    const state = atTheCircle();

    expect(state.cards[circle]?.zone).toEqual({ kind: 'location', mapId: WITCHING_HOUR_WOODS });
    expect(state.cards[anette]?.zone).toEqual({ kind: 'atLocation', locationId: circle });
  });

  it('ends in R1 when Anette Mason is defeated on A Circle Unbroken', () => {
    const state = runFrom(ctx, atTheCircle(), [{ type: 'DefeatEnemy', enemyId: anette }]).state;

    expect(state.meta.resolution).toBe(WITCHING_HOUR_RESOLUTIONS.anetteDefeated);
  });

  it('ends in R2 when the last clue on the Witches’ Circle is discovered', () => {
    const state = atTheCircle();
    const clues = state.cards[circle]?.tokens.clue ?? 0;

    const ended = runFrom(ctx, state, [
      { type: 'MoveInvestigator', investigatorId: tank, to: circle, ignoreConnections: true },
      { type: 'DiscoverClues', investigatorId: tank, locationId: circle, amount: clues },
    ]).state;

    expect(clues).toBe(6);
    expect(ended.meta.resolution).toBe(WITCHING_HOUR_RESOLUTIONS.circleBroken);
  });
});

describe('The Witching Hour agendas', () => {
  it('defeats each investigator and ends the game without a resolution when The Night Howls advances', () => {
    const state = runFrom(ctx, started(), [
      { type: 'Advance', deck: 'agenda', to: instanceId(`${WITCHING_HOUR_CODES.theNightHowls}#1`) },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBeUndefined();
    expect(Object.values(state.investigators).map((inv) => inv.status)).toEqual([
      'defeated',
      'defeated',
    ]);
  });
});

describe('The Witching Hour reference card', () => {
  it.each([
    { side: 'easyStandard', skull: -1, tablet: -1, elderThing: -3 },
    { side: 'hardExpert', skull: -2, tablet: -2, elderThing: -4 },
  ] as const)('modifies skull $skull, tablet $tablet, elder thing $elderThing on $side', (side) => {
    const tokens = theWitchingHour.reference?.[side.side];

    expect([tokens?.skull, tokens?.tablet, tokens?.elderThing].map((t) => t?.modifier)).toEqual([
      side.skull,
      side.tablet,
      side.elderThing,
    ]);
  });
});

describe('The Witching Hour resolutions', () => {
  /** The game ended (on act 1 unless `onAct` names a later act's card). */
  const ended = (onAct?: string) =>
    runFrom(ctx, started(), [
      ...(onAct ? [{ type: 'Advance', deck: 'act', to: instanceId(onAct) } as const] : []),
      { type: 'EndScenario', resolution: resolutionId('R1') },
    ]).state;
  /** The story records a resolution writes, by key. */
  const recordsOf = (changes: ReturnType<typeof campaign.proposeResolution>) =>
    Object.fromEntries(
      (changes ?? []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'RecordStory'
          ? [[change.command.key, change.command.value]]
          : [],
      ),
    );

  it('breaks the spell and finds the flute and the ritual components when Anette Mason is defeated (R1)', () => {
    const changes = campaign.proposeResolution(ctx, ended(), witchingHourResolutions, {
      kind: 'resolution',
      id: WITCHING_HOUR_RESOLUTIONS.anetteDefeated,
    });

    expect(recordsOf(changes)).toEqual({
      [CIRCLE_STORY.witchesSpellWasBroken]: { kind: 'flag', value: true },
      [CIRCLE_STORY.mementosDiscovered]: {
        kind: 'list',
        entries: ['Mesmerizing Flute', 'Ritual Components'],
      },
    });
  });

  it('breaks the spell and finds the flute and a scrap of torn shadow when the circle is broken (R2)', () => {
    const changes = campaign.proposeResolution(ctx, ended(), witchingHourResolutions, {
      kind: 'resolution',
      id: WITCHING_HOUR_RESOLUTIONS.circleBroken,
    });

    expect(recordsOf(changes)).toEqual({
      [CIRCLE_STORY.witchesSpellWasBroken]: { kind: 'flag', value: true },
      [CIRCLE_STORY.mementosDiscovered]: {
        kind: 'list',
        entries: ['Mesmerizing Flute', 'Scrap of Torn Shadow'],
      },
    });
  });

  it('reminds the players of The Night Howls’ weakness or mental trauma without a resolution', () => {
    const changes = campaign.proposeResolution(ctx, ended(), witchingHourResolutions, {
      kind: 'noResolution',
    });

    expect(changes).toContainEqual({
      kind: 'byHand',
      textKey: 'scenario.theWitchingHour.resolution.nightHowls',
    });
  });

  const flute = { kind: 'list', entries: ['Mesmerizing Flute'] };
  it.each([
    { act: 'act 1 (R3)', onAct: undefined, mementos: undefined },
    {
      act: 'act 2, Witch Hauntings (R3)',
      onAct: `${WITCHING_HOUR_CODES.witchHauntings}#1`,
      mementos: undefined,
    },
    {
      act: 'act 3, Paths into Twilight (R3)',
      onAct: `${WITCHING_HOUR_CODES.pathsIntoTwilight}#1`,
      mementos: flute,
    },
    {
      act: 'act 4, A Circle Unbroken (R4)',
      onAct: `${WITCHING_HOUR_CODES.aCircleUnbroken}#1`,
      mementos: flute,
    },
  ])('casts the spell without a resolution on $act', ({ onAct, mementos }) => {
    const changes = campaign.proposeResolution(ctx, ended(onAct), witchingHourResolutions, {
      kind: 'noResolution',
    });

    expect(recordsOf(changes)).toEqual({
      [CIRCLE_STORY.witchesSpellWasBroken]: { kind: 'flag', value: false },
      ...(mementos && { [CIRCLE_STORY.mementosDiscovered]: mementos }),
    });
  });
});

describe('The Witching Hour witches gathering at the circle', () => {
  const alice = investigatorId('alice');
  const circle = instanceId('witches_circle');
  const barn = instanceId('overgrown_barn');
  const mine = instanceId('abandoned_mine');
  const nightHowls = instanceId('the_night_howls');
  const initiateAtCircle = instanceId('initiate_at_circle');
  const initiateAtMine = instanceId('initiate_at_mine');
  const exhaustedInitiate = instanceId('exhausted_initiate');
  const cardOf = (code: string) => cardIn(witchingHourCards, code);
  const covenInitiate = UNION_AND_DISILLUSION_CODES.covenInitiate;
  /**
   * Alice's round on The Night Howls in the Overgrown Barn; the Abandoned Mine connects to it and
   * to the Witches' Circle. A Coven Initiate (Witch) waits at the circle, two more at the mine,
   * one of which each test exhausts.
   */
  const table = () =>
    PlayTable.start(
      newGame()
        .withLocation(circle, cardOf(WITCHING_HOUR_CODES.witchesCircle), { revealed: true })
        .withLocation(barn, cardOf(WITCHING_HOUR_CODES.overgrownBarn), { revealed: true })
        .withLocation(mine, cardOf(WITCHING_HOUR_CODES.abandonedMine), { revealed: true })
        .withAgenda(nightHowls, cardOf(WITCHING_HOUR_CODES.theNightHowls))
        .withCard(initiateAtCircle, cardOf(covenInitiate), atLocation(circle))
        .withCard(initiateAtMine, cardOf(covenInitiate), atLocation(mine))
        .withCard(exhaustedInitiate, cardOf(covenInitiate), atLocation(mine))
        .withInvestigator(alice, { locationId: barn }),
    );
  /** Plays alice's round from the mythos phase up to the enemy phase. */
  const toTheEnemyPhase = (played: PlayTable) => {
    played.nextPhase();
    played.startTurn(alice);
    played.endTurn(alice);
    played.nextPhase();
  };

  it('moves the ready witch at the mine to the circle as the enemy phase begins, leaving the exhausted one', () => {
    const played = table();
    played.play({ type: 'ExhaustCard', cardId: exhaustedInitiate });
    toTheEnemyPhase(played);

    expect(played.state.cards[initiateAtMine]?.zone).toEqual(atLocation(circle));
    expect(played.state.cards[exhaustedInitiate]?.zone).toEqual(atLocation(mine));
  });

  it('places 1 doom on The Night Howls for each witch at the circle as the round ends', () => {
    const played = table();
    played.play({ type: 'ExhaustCard', cardId: exhaustedInitiate });
    toTheEnemyPhase(played);
    const ended = () => played.events.some(({ type }) => type === 'RoundEnded');
    while (!ended()) played.nextPhase();

    expect(played.state.cards[nightHowls]?.tokens.doom).toBe(2);
  });
});
