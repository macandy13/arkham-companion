import { describe, expect, it } from 'vitest';
import {
  optionId,
  advanceAct,
  beneath,
  campaign,
  cardDbWith,
  emptyState,
  execute,
  investigatorCode,
  investigatorId,
  mapId,
  neighbours,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  type CampaignLog,
  type Command,
  type Difficulty,
  type GameState,
  type InstanceId,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  rejectionFrom,
  makeCampaignLog,
  onlyCopyOf,
  rolandMember,
  standardInvestigatorCards,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  BLOOD_ON_THE_ALTAR_CODES,
  BLOOD_ON_THE_ALTAR_RESOLUTIONS,
  BLOOD_ON_THE_ALTAR_SETS,
  DUNWICH_STORY,
  type DunwichStoryKey,
  KIDNAPPED_ALLY_DECISION,
  NECRONOMICON_DECISION,
  POTENTIAL_SACRIFICES,
  SACRIFICED,
  bloodOnTheAltar,
  bloodOnTheAltarCards,
  bloodOnTheAltarResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(bloodOnTheAltarCards, standardInvestigatorCards),
  scenario: bloodOnTheAltar,
};
const codes = BLOOD_ON_THE_ALTAR_CODES;
const story = DUNWICH_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const potentialPile = scenarioDeck(POTENTIAL_SACRIFICES);
const sacrificedPile = scenarioDeck(SACRIFICED);

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A standalone game of Blood on the Altar with the tank and the seeker, set up with `seed`. */
function started(seed = 1, difficulty: Difficulty = 'standard'): GameState {
  const setup = scenario.compileSetup(ctx, { seed, difficulty, investigators: tankAndSeeker });
  return execute(ctx, emptyState(), setup).state;
}

/** A campaign game of Blood on the Altar whose log holds the story flags `flags`. */
function startedFromLog(...flags: DunwichStoryKey[]): GameState {
  const log: CampaignLog = makeCampaignLog({
    investigators: [
      { ...rolandMember, code: investigatorCode(tank), name: 'Tank' },
      { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
    ],
    story: Object.fromEntries(flags.map((key) => [key, { kind: 'flag', value: true }])),
    scenarioIds: [bloodOnTheAltar.id],
    position: 0,
  });
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators: tankAndSeeker,
    campaign: log,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The names of the locations in play, sorted. */
function locationNames(state: GameState): string[] {
  return locationsInPlay(state)
    .map((id) => ctx.cards.get(state.cards[id]!.code)!.name)
    .sort();
}

/** The ids of the locations in play. */
function locationsInPlay(state: GameState): InstanceId[] {
  return Object.values(state.cards)
    .filter((card) => card.zone.kind === 'location')
    .map((card) => card.id);
}

/** The location The Hidden Chamber lies beneath. */
function chamberHost(state: GameState): InstanceId {
  const zone = state.cards[onlyCopyOf(state, codes.theHiddenChamber)]!.zone;
  if (zone.kind !== 'beneath') throw new Error('The Hidden Chamber is not beneath a location');
  return zone.hostId;
}

/** The tank goes to the location The Hidden Chamber lies beneath and draws it. */
function tankDrawsTheChamber(state: GameState): GameState {
  const host = chamberHost(state);
  return stateAfter(
    ctx,
    state,
    { type: 'MoveInvestigator', investigatorId: tank, to: host, ignoreConnections: true },
    { type: 'DrawCard', investigatorId: tank, from: beneath(host) },
  );
}

/**
 * `tankDrawsTheChamber`, then Key to the Chamber moved straight onto it, a shortcut for drawing the
 * Key and using its action (tested on its own): "You cannot enter The Hidden Chamber unless Key to
 * the Chamber is attached to The Hidden Chamber."
 */
function tankUnlocksTheChamber(state: GameState): GameState {
  const drawn = tankDrawsTheChamber(state);
  return stateAfter(ctx, drawn, {
    type: 'MoveCard',
    cardId: onlyCopyOf(drawn, codes.keyToTheChamber),
    to: { kind: 'attachedTo', hostId: onlyCopyOf(drawn, codes.theHiddenChamber) },
  });
}

/** The current agenda advancing. */
const agendaAdvances: Command = { type: 'Advance', deck: 'agenda' };

/**
 * `state` after `count` agenda advances, the lead answering agendas 1 and 2's question each time
 * that no ally of theirs is among the potential sacrifices (`noAlly`, or `noAllyTooFew` with
 * fewer than the agenda needs).
 */
function agendasAdvancedWithNoAllyOfTheirs(state: GameState, count: number): GameState {
  let current = state;
  for (let i = 0; i < count; i++) {
    current = stateAfter(ctx, current, agendaAdvances);
    const asked = current.pending[0];
    if (asked?.id === KIDNAPPED_ALLY_DECISION) {
      const offered = asked.options.map(({ id }) => id);
      const noAlly = offered.includes(optionId('noAlly')) ? 'noAlly' : 'noAllyTooFew';
      current = stateAfter(ctx, current, answer(KIDNAPPED_ALLY_DECISION, noAlly));
    }
  }
  return current;
}

describe('Blood on the Altar setup', () => {
  it.each([1, 2, 3, 4])(
    'puts Village Commons and five of the six other village locations into play, seed %i',
    (seed) => {
      const names = locationNames(started(seed));

      expect(names).toHaveLength(6);
      expect(names).toContain('Village Commons');
      expect(new Set(names).size).toBe(6);
    },
  );

  it('starts each investigator in Village Commons', () => {
    const state = started();
    const commons = onlyCopyOf(state, codes.villageCommons);

    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([commons, commons]);
  });

  it.each([1, 2, 3, 4])(
    'deals one card beneath each location but the Commons, The Hidden Chamber and the Key among them, seed %i',
    (seed) => {
      const state = started(seed);
      const commons = onlyCopyOf(state, codes.villageCommons);

      const beneathEach = locationsInPlay(state).map((id) => codesIn(state, beneath(id)));

      expect(codesIn(state, beneath(commons))).toEqual([]);
      expect(beneathEach.filter((cards) => cards.length === 1)).toHaveLength(5);
      expect(beneathEach.flat()).toEqual(
        expect.arrayContaining([codes.theHiddenChamber, codes.keyToTheChamber]),
      );
    },
  );

  it('forms the potential sacrifices of Zebulon Whateley and Earl Sawyer in a standalone game', () => {
    expect(codesIn(started(), potentialPile).sort()).toEqual(
      [codes.zebulonWhateley, codes.earlSawyer].sort(),
    );
  });

  it('adds Dr. Henry Armitage and Dr. Francis Morgan to the potential sacrifices when the log says both were kidnapped', () => {
    const state = startedFromLog(story.henryArmitageKidnapped, story.francisMorganKidnapped);

    expect(codesIn(state, potentialPile).sort()).toEqual(
      [
        codes.drHenryArmitage,
        codes.drFrancisMorgan,
        codes.zebulonWhateley,
        codes.earlSawyer,
      ].sort(),
    );
  });

  it('sets Silas Bishop and Powder of Ibn-Ghazi aside', () => {
    expect(codesIn(started(), { kind: 'setAside' }).sort()).toEqual(
      [codes.silasBishop, codes.powderOfIbnGhazi].sort(),
    );
  });

  it('puts 1 doom on agenda 1 when the investigators were delayed', () => {
    const state = startedFromLog(story.investigatorsWereDelayed);

    expect(state.cards[state.agenda.current!]?.tokens.doom).toBe(1);
  });

  it("shuffles Naomi's Crew into the encounter deck when the O'Bannion gang has a bone to pick", () => {
    const naomisCrew = (state: GameState) =>
      Object.values(state.cards).filter(
        (card) =>
          ctx.cards.get(card.code)?.encounterCode === BLOOD_ON_THE_ALTAR_SETS.naomisCrew &&
          (card.zone.kind === 'encounterDeck' || card.zone.kind === 'beneath'),
      ).length;

    expect(naomisCrew(startedFromLog())).toBe(0);
    expect(naomisCrew(startedFromLog(story.oBannionGangHasABoneToPick))).toBeGreaterThan(0);
  });
});

describe('Blood on the Altar reference card', () => {
  const investigateCommons = (state: GameState) => ({
    investigatorId: tank,
    skill: 'intellect' as const,
    difficulty: 3,
    locationId: onlyCopyOf(state, codes.villageCommons),
  });

  /** The change the token `token` makes to the tank's investigation of the Commons in `state`. */
  function changeOf(state: GameState, token: 'skull' | 'cultist' | 'tablet' | 'elderThing') {
    const suggestion = skillTestSuggestion(ctx, state, investigateCommons(state), {
      tokens: [token],
    });
    return suggestion.trace.find((entry) => 'token' in entry.source && entry.source.token === token)
      ?.change;
  }

  /** `state` with every card beneath a location discarded, so all six locations are bare. */
  function everyCardBeneathDiscarded(state: GameState): GameState {
    const moves = locationsInPlay(state).flatMap((location) =>
      codesIn(state, beneath(location)).length === 0
        ? []
        : Object.values(state.cards)
            .filter((card) => card.zone.kind === 'beneath' && card.zone.hostId === location)
            .map((card): Command => ({
              type: 'MoveCard',
              cardId: card.id,
              to: { kind: 'encounterDiscard' },
            })),
    );
    return stateAfter(ctx, state, ...moves);
  }

  it.each<{ difficulty: Difficulty; skull: number }>([
    { difficulty: 'standard', skull: -1 },
    { difficulty: 'hard', skull: -1 },
  ])(
    'reads the skull as $skull on $difficulty: only the Commons has no card beneath',
    ({ difficulty, skull }) => {
      expect(changeOf(started(1, difficulty), 'skull')).toBe(skull);
    },
  );

  it.each<{ difficulty: Difficulty; skull: number }>([
    { difficulty: 'standard', skull: -4 },
    { difficulty: 'hard', skull: -6 },
  ])(
    'reads the skull as $skull on $difficulty with all six locations bare',
    ({ difficulty, skull }) => {
      expect(changeOf(everyCardBeneathDiscarded(started(1, difficulty)), 'skull')).toBe(skull);
    },
  );

  it.each<{ difficulty: Difficulty; cultist: number; tablet: number; elderThing: number }>([
    { difficulty: 'standard', cultist: -2, tablet: -2, elderThing: -3 },
    { difficulty: 'hard', cultist: -4, tablet: -3, elderThing: -3 },
  ])(
    'reads the cultist $cultist, the tablet $tablet and the elder thing $elderThing on $difficulty',
    ({ difficulty, cultist, tablet, elderThing }) => {
      const state = started(1, difficulty);

      expect([
        changeOf(state, 'cultist'),
        changeOf(state, 'tablet'),
        changeOf(state, 'elderThing'),
      ]).toEqual([cultist, tablet, elderThing]);
    },
  );
});

describe('Blood on the Altar reference card token effects', () => {
  const reference = bloodOnTheAltar.reference!;

  it('has the Easy/Standard tablet reveal another token only in The Hidden Chamber, the Hard/Expert one always', () => {
    expect(reference.easyStandard.tablet?.revealsAnother?.condition).toEqual({
      kind: 'countOf',
      of: { ref: 'eachInPlay', code: codes.theHiddenChamber, at: { ref: 'windowLocation' } },
      min: 1,
    });
    expect(reference.hardExpert.tablet?.revealsAnother).toEqual({});
  });

  it.each([
    { side: 'easyStandard' as const, elderThing: 'failed' },
    { side: 'hardExpert' as const, elderThing: 'revealed' },
  ])(
    'has the cultist add a clue to your location on a fail and the elder thing place doom when $elderThing on $side',
    ({ side, elderThing }) => {
      const tokens = reference[side];

      expect(tokens.cultist?.effects?.map(({ timing }) => timing)).toEqual(['failed']);
      expect(tokens.cultist?.effects?.[0]?.effects).toEqual([
        expect.objectContaining({
          type: 'MoveTokens',
          token: 'clue',
          to: { card: { ref: 'windowLocation' } },
        }),
      ]);
      expect(tokens.elderThing?.effects?.map(({ timing }) => timing)).toEqual([elderThing]);
      expect(tokens.elderThing?.effects?.[0]?.effects).toEqual([
        expect.objectContaining({ token: 'doom', to: 'currentAgenda' }),
      ]);
    },
  );
});

describe('Blood on the Altar agendas', () => {
  /** The ids of the options the pending question offers. */
  function offered(state: GameState): string[] {
    const asked = state.pending[0];
    return asked?.id === KIDNAPPED_ALLY_DECISION ? asked.options.map(({ id }) => id) : [];
  }

  it.each([
    { pile: 'three', log: [story.henryArmitageKidnapped], options: ['noAlly', 'byHand'] },
    { pile: 'two', log: [], options: ['noAllyTooFew', 'byHand'] },
  ])(
    'asks the lead whether an ally of theirs is among the $pile potential sacrifices as agenda 1 advances, offering $options',
    ({ log, options }) => {
      const after = stateAfter(ctx, startedFromLog(...log), agendaAdvances);

      expect(offered(after)).toEqual(options);
      expect(codesIn(after, sacrificedPile)).toEqual([]);
    },
  );

  it.each([
    { pile: 'three', log: [story.henryArmitageKidnapped], answer: 'noAlly', sacrificed: 1 },
    { pile: 'three', log: [story.henryArmitageKidnapped], answer: 'byHand', sacrificed: 0 },
    { pile: 'two', log: [], answer: 'noAllyTooFew', sacrificed: 0 },
  ])(
    'places $sacrificed of the $pile potential sacrifices underneath the agenda deck as agenda 1 advances and the lead answers $answer',
    ({ log, answer: option, sacrificed }) => {
      const asked = stateAfter(ctx, startedFromLog(...log), agendaAdvances);

      const after = stateAfter(ctx, asked, answer(KIDNAPPED_ALLY_DECISION, option));

      expect(codesIn(after, sacrificedPile)).toHaveLength(sacrificed);
      expect(after.pending).toEqual([]);
    },
  );

  it('places one of the two potential sacrifices as agenda 2 advances and the lead answers noAlly', () => {
    const atAgenda2 = agendasAdvancedWithNoAllyOfTheirs(started(), 1);
    const asked = stateAfter(ctx, atAgenda2, agendaAdvances);

    const after = stateAfter(ctx, asked, answer(KIDNAPPED_ALLY_DECISION, 'noAlly'));

    expect(codesIn(atAgenda2, sacrificedPile)).toEqual([]);
    expect(codesIn(after, sacrificedPile)).toHaveLength(1);
  });

  it('makes each investigator resign as agenda 3 advances, ending the game without a resolution', () => {
    const after = agendasAdvancedWithNoAllyOfTheirs(started(), 3);

    expect(after.investigators.map(({ status }) => status)).toEqual(['resigned', 'resigned']);
    expect(after.meta.ended).toBe(true);
  });
});

describe('Blood on the Altar: The Hidden Chamber and the acts', () => {
  it.each([1, 2, 3])(
    'puts The Hidden Chamber into play connected to the location it was drawn from, seed %i',
    (seed) => {
      const state = started(seed);
      const host = chamberHost(state);

      const after = tankDrawsTheChamber(state);
      const chamber = onlyCopyOf(after, codes.theHiddenChamber);

      expect(after.cards[chamber]?.zone.kind).toBe('location');
      expect(neighbours(ctx, after, host)).toContain(chamber);
      expect(neighbours(ctx, after, chamber)).toEqual([host]);
    },
  );

  it('advances act 1 as the tank enters The Hidden Chamber: every location revealed, every clue moved there, Silas Bishop spawned there', () => {
    const drawn = tankUnlocksTheChamber(started());
    const chamber = onlyCopyOf(drawn, codes.theHiddenChamber);

    const after = stateAfter(ctx, drawn, {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: chamber,
    });

    expect(after.cards[after.act.current!]?.code).toBe(codes.theChamberOfTheBeast);
    expect(locationsInPlay(after).every((id) => after.cards[id]?.faceUp)).toBe(true);
    const cluesElsewhere = locationsInPlay(after)
      .filter((id) => id !== chamber)
      .map((id) => after.cards[id]?.tokens.clue ?? 0);
    expect(cluesElsewhere.every((clues) => clues === 0)).toBe(true);
    expect(after.cards[chamber]?.tokens.clue).toBeGreaterThan(0);
    expect(after.cards[onlyCopyOf(after, codes.silasBishop)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: chamber,
    });
  });

  it('gives the tank control of Key to the Chamber as he draws it, and its free action attaches it to The Hidden Chamber next door', () => {
    const start = started();
    const chamberDoor = chamberHost(start);
    const chamberDrawn = tankDrawsTheChamber(start);
    const key = onlyCopyOf(chamberDrawn, codes.keyToTheChamber);
    const keyZone = chamberDrawn.cards[key]!.zone;
    if (keyZone.kind !== 'beneath') throw new Error('Key to the Chamber is not beneath a location');
    const chamber = onlyCopyOf(chamberDrawn, codes.theHiddenChamber);
    const keyDrawn = stateAfter(
      ctx,
      chamberDrawn,
      {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: keyZone.hostId,
        ignoreConnections: true,
      },
      { type: 'DrawCard', investigatorId: tank, from: beneath(keyZone.hostId) },
    );
    expect(keyDrawn.cards[key]?.zone).toEqual({ kind: 'playArea', investigatorId: tank });

    const unlocked = stateAfter(
      ctx,
      keyDrawn,
      {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: chamberDoor,
        ignoreConnections: true,
      },
      { type: 'UseCardAction', investigatorId: tank, cardId: key, action: 0 },
    );

    expect(unlocked.cards[key]?.zone).toEqual({ kind: 'attachedTo', hostId: chamber });
  });

  it("refuses Key to the Chamber's action where The Hidden Chamber is not connected", () => {
    const chamberDrawn = tankDrawsTheChamber(started());
    const key = onlyCopyOf(chamberDrawn, codes.keyToTheChamber);
    const keyZone = chamberDrawn.cards[key]!.zone;
    if (keyZone.kind !== 'beneath') throw new Error('Key to the Chamber is not beneath a location');
    const keyDrawn = stateAfter(
      ctx,
      chamberDrawn,
      {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: keyZone.hostId,
        ignoreConnections: true,
      },
      { type: 'DrawCard', investigatorId: tank, from: beneath(keyZone.hostId) },
    );

    expect(
      rejectionFrom(ctx, keyDrawn, {
        type: 'UseCardAction',
        investigatorId: tank,
        cardId: key,
        action: 0,
      }).code,
    ).toBe('cardActionConditionUnmet');
  });

  it('keeps the tank out of The Hidden Chamber until Key to the Chamber is attached to it', () => {
    const drawn = tankDrawsTheChamber(started());
    const chamber = onlyCopyOf(drawn, codes.theHiddenChamber);

    expect(
      rejectionFrom(ctx, drawn, { type: 'MoveInvestigator', investigatorId: tank, to: chamber }),
    ).toMatchObject({ code: 'restricted', cannot: 'moveInto', locationId: chamber });
  });

  it('only advances act 1 when the players advance it by hand before The Hidden Chamber is in play', () => {
    const state = started();

    const after = stateAfter(ctx, state, advanceAct());

    expect(after.cards[after.act.current!]?.code).toBe(codes.theChamberOfTheBeast);
    expect(after.cards[onlyCopyOf(after, codes.silasBishop)]?.zone.kind).toBe('setAside');
    expect(locationsInPlay(after).map((id) => after.cards[id]?.faceUp)).toEqual(
      locationsInPlay(state).map((id) => state.cards[id]?.faceUp),
    );
  });

  it('moves the 2 clues the seeker holds to The Hidden Chamber too as act 1 advances', () => {
    const drawn = tankUnlocksTheChamber(started());
    const chamber = onlyCopyOf(drawn, codes.theHiddenChamber);
    const tankEnters: Command = { type: 'MoveInvestigator', investigatorId: tank, to: chamber };
    const seekerHolds2Clues: Command = {
      type: 'MoveTokens',
      token: 'clue',
      amount: 2,
      from: 'pool',
      to: { investigator: seeker },
    };

    const withoutSeekerClues = stateAfter(ctx, drawn, tankEnters);
    const after = stateAfter(ctx, drawn, seekerHolds2Clues, tankEnters);

    expect(after.investigators.map(({ tokens }) => tokens.clue ?? 0)).toEqual([0, 0]);
    expect(after.cards[chamber]?.tokens.clue).toBe(
      (withoutSeekerClues.cards[chamber]?.tokens.clue ?? 0) + 2,
    );
  });

  describe("each village location's free action to draw the card underneath", () => {
    /** The tank at the location The Hidden Chamber lies beneath, revealed with its clues. */
    function tankAtTheChamberHost(): { state: GameState; host: InstanceId } {
      const state = started();
      const host = chamberHost(state);
      return {
        host,
        state: stateAfter(ctx, state, {
          type: 'MoveInvestigator',
          investigatorId: tank,
          to: host,
          ignoreConnections: true,
        }),
      };
    }
    const drawUnderneath = (investigatorId: typeof tank, host: InstanceId): Command => ({
      type: 'UseCardAction',
      investigatorId,
      cardId: host,
      action: 0,
    });
    const cluesTaken = (host: InstanceId): Command => ({
      type: 'MoveTokens',
      token: 'clue',
      amount: 'all',
      from: { card: host },
      to: 'pool',
    });

    it('is refused while clues are left on the location', () => {
      const { state, host } = tankAtTheChamberHost();

      expect(rejectionFrom(ctx, state, drawUnderneath(tank, host)).code).toBe(
        'cardActionConditionUnmet',
      );
    });

    it('puts The Hidden Chamber into play once the location has no clues', () => {
      const { state, host } = tankAtTheChamberHost();

      const after = stateAfter(ctx, state, cluesTaken(host), drawUnderneath(tank, host));

      expect(after.cards[onlyCopyOf(after, codes.theHiddenChamber)]?.zone).toEqual({
        kind: 'location',
        mapId: mapId('village'),
      });
    });

    it('is refused to the seeker once the tank has taken it this game (group limit)', () => {
      const { state, host } = tankAtTheChamberHost();
      const taken = stateAfter(ctx, state, cluesTaken(host), drawUnderneath(tank, host), {
        type: 'MoveInvestigator',
        investigatorId: seeker,
        to: host,
        ignoreConnections: true,
      });

      expect(rejectionFrom(ctx, taken, drawUnderneath(seeker, host)).code).toBe(
        'cardActionLimitReached',
      );
    });
  });

  /** The game at act 2, Silas Bishop in The Hidden Chamber with the tank. */
  function atActTwo(): GameState {
    const drawn = tankUnlocksTheChamber(started());
    return stateAfter(ctx, drawn, {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: onlyCopyOf(drawn, codes.theHiddenChamber),
    });
  }

  it('ends the game with Resolution 1 once Silas Bishop is defeated', () => {
    const state = atActTwo();

    const after = stateAfter(ctx, state, {
      type: 'DefeatEnemy',
      enemyId: onlyCopyOf(state, codes.silasBishop),
    });

    expect(after.meta.resolution).toBe(BLOOD_ON_THE_ALTAR_RESOLUTIONS.killedSilas);
  });

  it('asks the lead about the Necronomicon once the tank discovers the last clue in The Hidden Chamber', () => {
    const state = atActTwo();
    const chamber = onlyCopyOf(state, codes.theHiddenChamber);
    const clues = state.cards[chamber]?.tokens.clue ?? 0;

    const after = stateAfter(ctx, state, {
      type: 'DiscoverClues',
      investigatorId: tank,
      locationId: chamber,
      amount: clues,
    });

    expect(clues).toBeGreaterThan(0);
    expect(after.pending[0]).toEqual(expect.objectContaining({ id: NECRONOMICON_DECISION }));
  });

  it.each([
    { answer: 'inPlay', resolution: BLOOD_ON_THE_ALTAR_RESOLUTIONS.restoredSilas },
    { answer: 'notInPlay', resolution: BLOOD_ON_THE_ALTAR_RESOLUTIONS.banishedSilas },
  ])(
    'ends the game with $resolution as act 2 advances and the lead answers $answer about the Necronomicon',
    ({ answer: option, resolution }) => {
      const asked = stateAfter(ctx, atActTwo(), { type: 'Advance', deck: 'act' });

      const after = stateAfter(ctx, asked, answer(NECRONOMICON_DECISION, option));

      expect(after.meta.resolution).toBe(resolution);
    },
  );
});

describe('Blood on the Altar resolutions', () => {
  /** The records a resolution proposes for `state`, in order, the players answering its questions with `answers`. */
  function recordsOf(
    state: GameState,
    outcome: ScenarioOutcome,
    answers: readonly number[] = [],
  ): unknown[] {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(
      ctx,
      ended,
      bloodOnTheAltarResolutions,
      outcome,
      answers,
    );
    if (proposal?.kind !== 'changes') return [];
    return proposal.changes.flatMap((change): unknown[] => {
      if (change.kind !== 'command') return [];
      const { command } = change;
      if (command.type === 'RecordStory') return [{ [command.key]: command.value }];
      if (command.type === 'AwardXp') return [`${command.code} +${command.amount} xp`];
      return [];
    });
  }

  /** Zebulon Whateley moved underneath the agenda deck, Earl Sawyer left in the pile. */
  function zebulonSacrificed(): GameState {
    const state = started();
    return stateAfter(ctx, state, {
      type: 'MoveCard',
      cardId: onlyCopyOf(state, codes.zebulonWhateley),
      to: sacrificedPile,
    });
  }

  const sacrificed = (...names: string[]) => ({
    [story.sacrificedToYogSothoth]: { kind: 'list', entries: names },
  });
  const twoXpEach = [`${investigatorCode(tank)} +2 xp`, `${investigatorCode(seeker)} +2 xp`];

  it.each([
    { id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.killedSilas, fate: story.putSilasBishopOutOfHisMisery },
    { id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.restoredSilas, fate: story.restoredSilasBishop },
    { id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.banishedSilas, fate: story.banishedSilasBishop },
  ])('records $fate, Zebulon sacrificed and 2 experience each after $id', ({ id, fate }) => {
    expect(recordsOf(zebulonSacrificed(), { kind: 'resolution', id })).toEqual([
      { [fate]: { kind: 'flag', value: true } },
      expect.objectContaining(sacrificed('Zebulon Whateley')),
      ...twoXpEach,
    ]);
  });

  it('records the ritual completed, Zebulon and Earl sacrificed, and Dr. Armitage surviving after no resolution', () => {
    expect(recordsOf(zebulonSacrificed(), { kind: 'noResolution' })).toEqual([
      { [story.ritualWasCompleted]: { kind: 'flag', value: true } },
      expect.objectContaining(sacrificed('Zebulon Whateley', 'Earl Sawyer')),
      { [story.henryArmitageSurvived]: { kind: 'flag', value: true } },
      ...twoXpEach,
    ]);
  });

  it('records no survival for Dr. Armitage after no resolution when he was among the potential sacrifices', () => {
    const records = recordsOf(startedFromLog(story.henryArmitageKidnapped), {
      kind: 'noResolution',
    });

    expect(records).not.toContainEqual({
      [story.henryArmitageSurvived]: { kind: 'flag', value: true },
    });
  });
  it.each([
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.killedSilas } as const,
      asked: true,
    },
    {
      ending: 'Resolution 2',
      outcome: { kind: 'resolution', id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.restoredSilas } as const,
      asked: false,
    },
    {
      ending: 'Resolution 3',
      outcome: { kind: 'resolution', id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.banishedSilas } as const,
      asked: true,
    },
    { ending: 'no resolution', outcome: { kind: 'noResolution' } as const, asked: true },
  ])(
    "asks about the defeated seeker's Necronomicon after $ending: $asked",
    ({ outcome, asked }) => {
      const defeated = stateAfter(ctx, started(), {
        type: 'DefeatInvestigator',
        investigatorId: seeker,
      });
      const ended: GameState = { ...defeated, meta: { ...defeated.meta, ended: true } };

      const proposal = campaign.askResolution(ctx, ended, bloodOnTheAltarResolutions, outcome, []);

      expect(proposal?.kind === 'question').toBe(asked);
    },
  );

  it.each([
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.killedSilas } as const,
    },
    {
      ending: 'Resolution 2',
      outcome: { kind: 'resolution', id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.restoredSilas } as const,
    },
    {
      ending: 'Resolution 3',
      outcome: { kind: 'resolution', id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.banishedSilas } as const,
    },
    { ending: 'no resolution', outcome: { kind: 'noResolution' } as const },
  ])(
    'tells the players to take the sacrificed out of every deck for good after $ending',
    ({ outcome }) => {
      const ended: GameState = { ...started(), meta: { ...started().meta, ended: true } };

      const proposal = campaign.askResolution(ctx, ended, bloodOnTheAltarResolutions, outcome, []);

      const byHand = proposal?.kind === 'changes' ? proposal.changes : [];
      expect(byHand).toContainEqual({
        kind: 'byHand',
        textKey: 'scenario.bloodOnTheAltar.resolution.removeTheSacrificed',
      });
    },
  );

  it('records that the Necronomicon was stolen once the players say the defeated seeker had it', () => {
    const defeated = stateAfter(ctx, started(), {
      type: 'DefeatInvestigator',
      investigatorId: seeker,
    });

    const records = recordsOf(
      defeated,
      { kind: 'resolution', id: BLOOD_ON_THE_ALTAR_RESOLUTIONS.killedSilas },
      [0],
    );

    expect(records).toContainEqual({
      [story.necronomiconWasStolen]: { kind: 'flag', value: true },
    });
  });
});
