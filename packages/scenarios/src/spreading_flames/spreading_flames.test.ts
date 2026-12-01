import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  checkInvariants,
  instanceId,
  investigatorCode,
  investigatorId,
  neighbours,
  skillTestSuggestion,
  zoneKey,
  type Command,
  type InstanceId,
  type InvestigatorId,
  type Zone,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  cancelRevelation,
  codesIn,
  standardInvestigatorCards,
  runFrom,
  startScenario,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  ASH_STORY,
  CAMPUS,
  SEARCHING_FOR_ARMITAGE_DECISION,
  STAY_OR_GO_DECISION,
  WHERE_THERES_SMOKE_DECISION,
  SPREADING_FLAMES_CODES as codes,
  spreadingFlames,
  spreadingFlamesCards,
  spreadingFlamesResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(spreadingFlamesCards, standardInvestigatorCards),
  scenario: spreadingFlames,
};

const yourFriendsRoom = instanceId('12113#1');
const servantOfFlame = instanceId('12114#1');
const miskatonicQuad = instanceId('12116#1');
const dormitories = instanceId('12117#1');
const scienceHall = instanceId('12118#1');
const warrenObservatory = instanceId('12119#1');
const orneLibrary = instanceId('12120#1');
const pastCurfew = instanceId('12106#1');
const litUp = instanceId('12107#1');
const escapeTheDorms = instanceId('12110#1');
const searchingForArmitage = instanceId('12111#1');
const drHenryArmitage = instanceId('12115#1');
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
/**
 * Escape the Dorms advances the way its objective is met: the tank and the seeker reach
 * Miskatonic Quad. Advancing it by hand while they are still in Your Friend's Room would leave
 * the room in play (nobody may be at no location).
 */
const everyoneToTheQuad: Command[] = [tank, seeker].map((investigator) => ({
  type: 'MoveInvestigator',
  investigatorId: investigator,
  to: miskatonicQuad,
  ignoreConnections: true,
}));
/** The two Fire! copies act 3's search finds for 2 investigators, deck first. */
const firstFire = '12129#1';
const secondFire = '12129#2';

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

/** Card names in the encounter discard, top first. */
function discardNames(state: GameState): string[] {
  return namesIn(state, { kind: 'encounterDiscard' });
}

/** Both investigators' turns, then the enemy and upkeep phases, which end round 1. */
const playRoundOne: Command[] = [
  { type: 'NextPhase' },
  { type: 'StartTurn', investigatorId: investigatorId('tank') },
  { type: 'EndTurn', investigatorId: investigatorId('tank') },
  { type: 'StartTurn', investigatorId: investigatorId('seeker') },
  { type: 'EndTurn', investigatorId: investigatorId('seeker') },
  { type: 'NextPhase' },
  { type: 'NextPhase' },
];

/** `amount` clues for the investigator, as discovering them would give. */
function cluesFor(investigator: InvestigatorId, amount: number): Command {
  return { type: 'AdjustInvestigator', investigatorId: investigator, stat: 'clues', delta: amount };
}

describe('Spreading Flames setup', () => {
  it('puts the three agendas and four acts into their decks in stage order', () => {
    const state = startScenario(ctx, { playerCount: 2 });

    expect(namesIn(state, { kind: 'agendaDeck' })).toEqual([
      'Past Curfew',
      'Lit Up',
      'Wild Flames',
    ]);
    expect(namesIn(state, { kind: 'actDeck' })).toEqual([
      "Where There's Smoke...",
      'Escape the Dorms',
      'Searching for Dr. Armitage',
      'Blaze of Glory',
    ]);
  });

  it("starts the investigators in the revealed Your Friend's Room with two clues per investigator", () => {
    const state = startScenario(ctx, { playerCount: 3 });

    expect(codesIn(state, { kind: 'location', mapId: CAMPUS })).toEqual([codes.yourFriendsRoom]);
    expect(state.investigators.map((inv) => inv.locationId)).toEqual([
      yourFriendsRoom,
      yourFriendsRoom,
      yourFriendsRoom,
    ]);
    expect(state.cards[yourFriendsRoom]).toMatchObject({ faceUp: true, tokens: { clue: 6 } });
  });

  it('sets aside the five other locations, Dr. Henry Armitage, the Servant of Flame and the five Fire!', () => {
    const state = startScenario(ctx);

    expect(namesIn(state, { kind: 'setAside' })).toEqual([
      'Dormitories',
      'Miskatonic Quad',
      'Science Hall',
      'Warren Observatory',
      'Orne Library',
      'Dr. Henry Armitage',
      'Servant of Flame',
      ...['Fire!', 'Fire!', 'Fire!', 'Fire!', 'Fire!'],
    ]);
  });

  it('shuffles the other 24 enemies and treacheries of the nine sets into the encounter deck', () => {
    const state = startScenario(ctx);

    const deck = namesIn(state, { kind: 'encounterDeck' }).sort();

    expect(deck).toEqual([
      ...['Bystander', 'Bystander', 'Bystander'],
      ...['Cantor of Flame', 'Cantor of Flame'],
      ...['Cosmic Evils', 'Cosmic Evils', 'Cosmic Evils'],
      ...['Extraplanar Visions', 'Extraplanar Visions'],
      ...['Forbidden Secrets', 'Forbidden Secrets'],
      ...['Hellhound', 'Hellhound'],
      ...['Mutated Experiment', 'Mutated Experiment'],
      ...['Mutated!', 'Mutated!'],
      ...['Noxious Smoke', 'Noxious Smoke'],
      ...['Unspeakable Truths', 'Unspeakable Truths'],
      ...['Wild Compulsion', 'Wild Compulsion'],
    ]);
  });

  it.each([
    ['easy', 16],
    ['standard', 16],
    ['hard', 17],
    ['expert', 18],
  ] as const)('uses the %s chaos bag of %i tokens', (difficulty, size) => {
    const state = startScenario(ctx, { difficulty });

    expect(state.chaosBag).toEqual(spreadingFlames.chaosBag[difficulty]);
    expect(state.chaosBag).toHaveLength(size);
  });

  it.each([
    { playerCount: 1, seed: 1 },
    { playerCount: 2, seed: -7 },
    { playerCount: 3, seed: 2 ** 31 - 1 },
    { playerCount: 4, seed: 0 },
  ])(
    'sets up a consistent state for $playerCount investigators (seed $seed)',
    ({ playerCount, seed }) => {
      const state = startScenario(ctx, { playerCount, seed });

      expect(checkInvariants(state)).toEqual([]);
    },
  );
});

describe('Spreading Flames reference card', () => {
  it('gives the tablet and elder thing modifiers per side and leaves the skull open', () => {
    const { easyStandard, hardExpert } = spreadingFlames.reference;

    expect([
      easyStandard.skull?.modifier,
      easyStandard.tablet?.modifier,
      easyStandard.elderThing?.modifier,
    ]).toEqual([undefined, -1, -3]);
    expect([
      hardExpert.skull?.modifier,
      hardExpert.tablet?.modifier,
      hardExpert.elderThing?.modifier,
    ]).toEqual([undefined, -2, -4]);
  });
});

describe('Spreading Flames skull token', () => {
  /** Tank's intellect 2 test in Your Friend's Room against difficulty 2, with the skull revealed. */
  function skull(state: GameState): number {
    const test = {
      investigatorId: tank,
      skill: 'intellect',
      difficulty: 2,
      locationId: yourFriendsRoom,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: ['skull'] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each([
    { difficulty: 'standard', advanced: 0, value: -1 },
    { difficulty: 'easy', advanced: 2, value: -3 },
    { difficulty: 'hard', advanced: 0, value: -2 },
    { difficulty: 'expert', advanced: 1, value: -3 },
  ] as const)(
    'is $value on $difficulty after $advanced acts advanced',
    ({ difficulty, advanced, value }) => {
      const advances: Command[] = Array.from({ length: advanced }, () => ({
        type: 'Advance',
        deck: 'act',
      }));
      const state = stateAfter(
        ctx,
        startScenario(ctx, { playerCount: 2, difficulty }),
        ...advances,
      );

      expect(skull(state)).toBe(value);
    },
  );
});

describe("Spreading Flames act 1, Where There's Smoke...", () => {
  const advanceSmoke: Command[] = [{ type: 'Advance', deck: 'act' }];

  it('puts the Dormitories and Miskatonic Quad into play, connected to the room and each other', () => {
    const state = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceSmoke);

    expect(codesIn(state, { kind: 'location', mapId: CAMPUS })).toEqual([
      codes.yourFriendsRoom,
      codes.dormitories,
      codes.miskatonicQuad,
    ]);
    expect(neighbours(ctx, state, dormitories)).toEqual([yourFriendsRoom, miskatonicQuad]);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('spawns the Servant of Flame at the Dormitories', () => {
    const state = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceSmoke);

    expect(state.cards[servantOfFlame]?.zone).toEqual({
      kind: 'atLocation',
      locationId: dormitories,
    });
  });

  it('asks as round 1 ends once the investigators hold 2 clues each between them, wherever they are', () => {
    const state = stateAfter(
      ctx,
      startScenario(ctx, { playerCount: 2 }),
      cluesFor(tank, 4),
      ...playRoundOne,
    );

    expect(state.pending.map((decision) => decision.id)).toEqual([WHERE_THERES_SMOKE_DECISION]);
  });

  it('discards the enemies in play, engaged ones included', () => {
    const cantorOfFlame = instanceId('12121#1');
    const hellhound = instanceId('12122#1');
    const withEnemies = stateAfter(
      ctx,
      startScenario(ctx, { playerCount: 2 }),
      {
        type: 'ManualAdjust',
        adjustment: {
          kind: 'moveCard',
          cardId: cantorOfFlame,
          to: { kind: 'atLocation', locationId: yourFriendsRoom },
        },
      },
      {
        type: 'ManualAdjust',
        adjustment: {
          kind: 'moveCard',
          cardId: hellhound,
          to: { kind: 'engaged', investigatorId: tank },
        },
      },
    );

    const state = stateAfter(ctx, withEnemies, ...advanceSmoke);

    expect(discardNames(state)).toEqual(expect.arrayContaining(['Cantor of Flame', 'Hellhound']));
    expect(state.cards[cantorOfFlame]?.zone).toEqual({ kind: 'encounterDiscard' });
    expect(state.cards[hellhound]?.zone).toEqual({ kind: 'encounterDiscard' });
  });

  it('puts only the Fire! still set aside in the encounter discard after Lit Up placed four', () => {
    const fourFireDiscarded = stateAfter(
      ctx,
      startScenario(ctx, { playerCount: 2 }),
      ...['12129#1', '12129#2', '12129#3', '12129#4'].map((fire): Command => ({
        type: 'ManualAdjust',
        adjustment: {
          kind: 'moveCard',
          cardId: instanceId(fire),
          to: { kind: 'encounterDiscard' },
        },
      })),
    );

    const state = stateAfter(ctx, fourFireDiscarded, ...advanceSmoke);

    expect(codesIn(state, { kind: 'attachedTo', hostId: yourFriendsRoom })).toEqual([codes.fire]);
    expect(discardNames(state)).toEqual(['Fire!', 'Fire!', 'Fire!', 'Fire!']);
  });

  it("attaches one Fire! to Your Friend's Room and puts the other four in the encounter discard", () => {
    const state = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceSmoke);

    expect(codesIn(state, { kind: 'attachedTo', hostId: yourFriendsRoom })).toEqual([codes.fire]);
    expect(discardNames(state)).toEqual(['Fire!', 'Fire!', 'Fire!', 'Fire!']);
  });
});

describe('Spreading Flames act 2, Escape the Dorms', () => {
  const advanceToEscape: Command[] = [{ type: 'Advance', deck: 'act' }];
  const advanceEscape: Command[] = everyoneToTheQuad;
  /** `investigator` walks to Miskatonic Quad from wherever they are. */
  const toTheQuad = (investigator: InvestigatorId): Command => ({
    type: 'MoveInvestigator',
    investigatorId: investigator,
    to: miskatonicQuad,
    ignoreConnections: true,
  });

  it.each<{ name: string; commands: Command[]; act: InstanceId; then: string }>([
    {
      name: 'only the tank reaches the Quad',
      commands: [toTheQuad(tank)],
      act: escapeTheDorms,
      then: 'stays current',
    },
    {
      name: 'the tank and then the seeker reach the Quad',
      commands: [toTheQuad(tank), toTheQuad(seeker)],
      act: searchingForArmitage,
      then: 'advances',
    },
    {
      name: 'the tank reaches the Quad and the seeker resigns',
      commands: [toTheQuad(tank), { type: 'Resign', investigatorId: seeker, immediately: true }],
      act: searchingForArmitage,
      then: 'advances',
    },
  ])('$then once $name', ({ commands, act }) => {
    const atEscape = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceToEscape);

    const state = stateAfter(ctx, atEscape, ...commands);

    expect(state.act.current).toBe(act);
  });

  it("removes Your Friend's Room with its Fire! and puts the other three locations into play", () => {
    const atEscape = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceToEscape);

    const state = stateAfter(ctx, atEscape, ...advanceEscape);

    expect(state.cards[yourFriendsRoom]?.zone).toEqual({ kind: 'outOfGame' });
    expect(codesIn(state, { kind: 'location', mapId: CAMPUS })).toEqual([
      codes.dormitories,
      codes.miskatonicQuad,
      codes.orneLibrary,
      codes.scienceHall,
      codes.warrenObservatory,
    ]);
    expect(neighbours(ctx, state, miskatonicQuad)).toEqual([
      dormitories,
      scienceHall,
      warrenObservatory,
      orneLibrary,
    ]);
    expect(discardNames(state)).toEqual(['Fire!', 'Fire!', 'Fire!', 'Fire!', 'Fire!']);
  });

  it('sets the Servant of Flame aside without its damage', () => {
    const atEscape = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceToEscape);
    const damaged = stateAfter(ctx, atEscape, {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: servantOfFlame, token: 'damage', delta: 3 },
    });

    const state = stateAfter(ctx, damaged, ...advanceEscape);

    expect(state.cards[servantOfFlame]).toMatchObject({ zone: { kind: 'setAside' }, tokens: {} });
  });
});

describe('Spreading Flames act 3, Searching for Dr. Armitage', () => {
  const advanceToSearching: Command[] = [{ type: 'Advance', deck: 'act' }, ...everyoneToTheQuad];
  /**
   * Act 3 advances, the lead puts Dr. Henry Armitage under the tank's control, and the Servant of
   * Flame, spawning at Miskatonic Quad where both investigators stand, engages the tank.
   */
  const advanceSearching: Command[] = [
    { type: 'Advance', deck: 'act' },
    answer(`pick:${searchingForArmitage}`, tank),
    answer(`engage:${servantOfFlame}`, tank),
  ];

  it.each([
    { name: 'the tank', picked: tank },
    { name: 'the seeker', picked: investigatorId('seeker') },
  ])(
    'asks the lead whose control Dr. Henry Armitage comes under; picking $name puts him in their play area',
    ({ picked }) => {
      const atSearching = stateAfter(
        ctx,
        startScenario(ctx, { playerCount: 2 }),
        ...advanceToSearching,
      );

      const asked = stateAfter(ctx, atSearching, { type: 'Advance', deck: 'act' });
      const state = stateAfter(ctx, asked, answer(`pick:${searchingForArmitage}`, picked));

      expect(asked.pending).toMatchObject([
        { kind: 'chooseInvestigator', decider: { kind: 'lead' } },
      ]);
      expect(state.cards[drHenryArmitage]?.zone).toEqual({
        kind: 'playArea',
        investigatorId: picked,
      });
    },
  );

  /** Both investigators walk on to Orne Library. */
  const toOrneLibrary: Command[] = [tank, seeker].map((investigator) => ({
    type: 'MoveInvestigator',
    investigatorId: investigator,
    to: orneLibrary,
    ignoreConnections: true,
  }));

  it.each([
    { at: 'Orne Library', moves: toOrneLibrary, asked: [SEARCHING_FOR_ARMITAGE_DECISION] },
    // Escape the Dorms advanced as both reached the Quad, so they already stand there.
    { at: 'Miskatonic Quad', moves: [], asked: [] },
  ])(
    'asks as round 1 ends with both investigators and their 6 clues at $at: $asked',
    ({ moves, asked }) => {
      const atSearching = stateAfter(
        ctx,
        startScenario(ctx, { playerCount: 2 }),
        ...advanceToSearching,
      );
      const moved = stateAfter(ctx, atSearching, ...moves, cluesFor(tank, 6));

      const state = stateAfter(ctx, moved, ...playRoundOne);

      expect(state.pending.map((decision) => decision.id)).toEqual(asked);
    },
  );

  it('spawns the Servant of Flame at Miskatonic Quad, engaging the tank there, with 3 clues per investigator on the Quad', () => {
    const atSearching = stateAfter(
      ctx,
      startScenario(ctx, { playerCount: 2 }),
      ...advanceToSearching,
    );

    const state = stateAfter(ctx, atSearching, ...advanceSearching);

    expect(state.cards[servantOfFlame]?.zone).toEqual({ kind: 'engaged', investigatorId: tank });
    expect(state.cards[miskatonicQuad]?.tokens.clue).toBe(6);
  });

  describe('the search for 1 Fire! per investigator, 2 investigators', () => {
    const atSearching = () =>
      stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceToSearching);

    it('has the lead draw both copies one search found, not a cancelled one again', () => {
      const advanced = stateAfter(ctx, atSearching(), ...advanceSearching);
      const firstCancelled = stateAfter(ctx, advanced, cancelRevelation(firstFire));

      const state = stateAfter(ctx, firstCancelled, cancelRevelation(secondFire));

      expect(advanced.pending).toMatchObject([
        { id: `revelation:${firstFire}`, decider: { investigatorId: tank } },
      ]);
      expect(firstCancelled.pending).toMatchObject([{ id: `revelation:${secondFire}` }]);
      expect(state.pending).toEqual([]);
    });

    it('shuffles the encounter deck once both copies are drawn', () => {
      const advanced = stateAfter(ctx, atSearching(), ...advanceSearching);

      const first = runFrom(ctx, advanced, [cancelRevelation(firstFire)]);
      const second = runFrom(ctx, first.state, [cancelRevelation(secondFire)]);

      const shuffled = { type: 'DeckShuffled', zone: { kind: 'encounterDeck' } };
      expect(first.events).not.toContainEqual(expect.objectContaining(shuffled));
      expect(second.events).toContainEqual(expect.objectContaining(shuffled));
    });
  });
});

/** Past Curfew advances, and each of the two investigators passes its willpower (3) test. */
const pastCurfewAdvancesAndBothPass: Command[] = [
  { type: 'Advance', deck: 'agenda' },
  answer(`test:${pastCurfew}`, 'pass'),
  answer(`test:${pastCurfew}`, 'pass'),
];
/** Lit Up advances, and each of the two investigators passes its agility (3) test. */
const litUpAdvancesAndBothPass: Command[] = [
  { type: 'Advance', deck: 'agenda' },
  answer(`test:${litUp}`, 'pass'),
  answer(`test:${litUp}`, 'pass'),
];

describe('Spreading Flames agenda 2, Lit Up', () => {
  const advanceLitUp = [...pastCurfewAdvancesAndBothPass, ...litUpAdvancesAndBothPass];

  it('puts 4 of the set-aside Fire! in the encounter discard', () => {
    const state = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), ...advanceLitUp);

    expect(discardNames(state)).toEqual(['Fire!', 'Fire!', 'Fire!', 'Fire!']);
    expect(codesIn(state, { kind: 'setAside' })).toContain(codes.fire);
  });

  it("puts no Fire! in the encounter discard once Where There's Smoke... took every copy", () => {
    const smokeAdvanced = stateAfter(ctx, startScenario(ctx, { playerCount: 2 }), {
      type: 'Advance',
      deck: 'act',
    });

    const state = stateAfter(ctx, smokeAdvanced, ...advanceLitUp);

    expect(codesIn(smokeAdvanced, { kind: 'setAside' })).not.toContain(codes.fire);
    expect(discardNames(state)).toEqual(discardNames(smokeAdvanced));
  });
});

describe('Spreading Flames act 4, Blaze of Glory, and the resolutions', () => {
  /**
   * Acts 1 and 3 advance without paying, act 2 as everyone reaches Miskatonic Quad; act 3 puts Dr. Henry Armitage under the tank's control
   * and the Servant of Flame at Miskatonic Quad, engaged with the tank, and the players cancel the two Fire! its search has the lead draw.
   */
  function atBlazeOfGlory(): GameState {
    return stateAfter(
      ctx,
      startScenario(ctx, { playerCount: 2 }),
      { type: 'Advance', deck: 'act' },
      ...everyoneToTheQuad,
      { type: 'Advance', deck: 'act' },
      answer(`pick:${searchingForArmitage}`, tank),
      answer(`engage:${servantOfFlame}`, tank),
      cancelRevelation(firstFire),
      cancelRevelation(secondFire),
    );
  }

  it('asks the lead to stay or go once the Servant of Flame is defeated', () => {
    const asked = stateAfter(ctx, atBlazeOfGlory(), {
      type: 'DefeatEnemy',
      enemyId: servantOfFlame,
    });

    expect(asked.pending).toMatchObject([
      {
        id: STAY_OR_GO_DECISION,
        decider: { kind: 'lead' },
        options: [{ id: 'stay' }, { id: 'go' }],
      },
    ]);
  });

  it.each([
    { option: 'stay', resolution: 'R2', saved: true, trauma: 'physical' },
    { option: 'go', resolution: 'R3', saved: false, trauma: 'mental' },
  ] as const)(
    'ends with $resolution when the lead chooses to $option, recording saved=$saved and $trauma trauma',
    ({ option, resolution, saved, trauma }) => {
      const asked = stateAfter(ctx, atBlazeOfGlory(), {
        type: 'DefeatEnemy',
        enemyId: servantOfFlame,
      });

      const ended = stateAfter(ctx, asked, answer(STAY_OR_GO_DECISION, option));
      const proposal = campaign.proposeResolution(ctx, ended, spreadingFlamesResolutions) ?? [];

      expect(ended.meta).toMatchObject({ ended: true, resolution });
      expect(proposal).toContainEqual({
        kind: 'command',
        command: {
          type: 'RecordStory',
          key: ASH_STORY.savedMiskatonicUniversity,
          value: { kind: 'flag', value: saved },
        },
      });
      expect(proposal).toContainEqual({
        kind: 'command',
        command: {
          type: 'RecordStory',
          key: ASH_STORY.defeatedTheirMaskedPursuer,
          value: { kind: 'flag', value: true },
        },
      });
      expect(proposal).toContainEqual({
        kind: 'choice',
        options: [tank, investigatorId('seeker')].map((investigator) => ({
          type: 'EarnCard',
          code: investigatorCode(investigator),
          card: codes.drHenryArmitage,
        })),
      });
      expect(proposal).toContainEqual({
        kind: 'command',
        command: { type: 'AddTrauma', code: investigatorCode(tank), kind: trauma, amount: 1 },
      });
    },
  );
});

describe('Spreading Flames without a resolution', () => {
  it('records the burned university and 1 mental trauma each once Wild Flames defeats everyone', () => {
    const ended = stateAfter(
      ctx,
      startScenario(ctx, { playerCount: 2 }),
      ...pastCurfewAdvancesAndBothPass,
      ...litUpAdvancesAndBothPass,
      { type: 'Advance', deck: 'agenda' },
    );

    const proposal = campaign.proposeResolution(ctx, ended, spreadingFlamesResolutions) ?? [];

    expect(proposal).toContainEqual({
      kind: 'command',
      command: {
        type: 'RecordStory',
        key: ASH_STORY.savedMiskatonicUniversity,
        value: { kind: 'flag', value: false },
      },
    });
    expect(proposal).toContainEqual({
      kind: 'command',
      command: { type: 'AddTrauma', code: investigatorCode(tank), kind: 'mental', amount: 1 },
    });
  });
});
