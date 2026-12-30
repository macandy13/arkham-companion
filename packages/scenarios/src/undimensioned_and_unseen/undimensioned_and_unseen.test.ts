import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  boardView,
  campaign,
  cardDbWith,
  emptyState,
  execute,
  investigatorCode,
  investigatorId,
  neighbours,
  playAreaOf,
  scenario,
  skillTestSuggestion,
  type CampaignLog,
  type CardCode,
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
  resolveRevelation,
  codesIn,
  makeCampaignLog,
  rolandMember,
  standardInvestigatorCards,
  stateAfter,
  withDecisionsAnswered,
} from '@arkham/engine/test/utils';
import {
  CREATURES_TRACKS_DECISION,
  DUNWICH_STORY,
  TOWERING_BEASTS_DECISION,
  UNDIMENSIONED_AND_UNSEEN_CODES,
  UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS,
  undimensionedAndUnseen,
  undimensionedAndUnseenCards,
  undimensionedAndUnseenResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(undimensionedAndUnseenCards, standardInvestigatorCards),
  scenario: undimensionedAndUnseen,
};
const codes = UNDIMENSIONED_AND_UNSEEN_CODES;
const story = DUNWICH_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const townsfolk = 'scenario.undimensionedAndUnseen.setup.townsfolk';
const calm = 'scenario.undimensionedAndUnseen.setup.calm';

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/**
 * A game of Undimensioned and Unseen with the tank and the seeker, set up with `seed` from `log`
 * (standalone without one), the townsfolk calmed and the setup's by-hand steps confirmed.
 */
function started({
  seed = 1,
  log,
  difficulty = 'standard',
}: { seed?: number; log?: CampaignLog; difficulty?: Difficulty } = {}): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty,
    investigators: tankAndSeeker,
    choices: { [townsfolk]: calm },
    ...(log && { campaign: log }),
  });
  return withDecisionsAnswered(ctx, execute(ctx, emptyState(), setup).state);
}

/** A campaign log that lists `names` under "Sacrificed to Yog-Sothoth". */
function logSacrificing(...names: string[]): CampaignLog {
  return logWith({ sacrificed: names, tankEarned: [] });
}

/**
 * A campaign log that lists `sacrificed` under "Sacrificed to Yog-Sothoth", the tank having earned
 * the story cards `tankEarned`.
 */
function logWith({
  sacrificed: names,
  tankEarned,
}: {
  sacrificed: string[];
  tankEarned: CardCode[];
}): CampaignLog {
  return makeCampaignLog({
    investigators: [
      { ...rolandMember, code: investigatorCode(tank), name: 'Tank', earnedCards: tankEarned },
      { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
    ],
    story: { [story.sacrificedToYogSothoth]: { kind: 'list', entries: names } },
    scenarioIds: [undimensionedAndUnseen.id],
    position: 0,
  });
}

/** The location in play named `name`, in whichever version setup picked. */
function locationNamed(state: GameState, name: string): InstanceId {
  const found = Object.values(state.cards).find(
    (card) => card.zone.kind === 'location' && ctx.cards.get(card.code)?.name === name,
  );
  if (!found) throw new Error(`${name} is not in play`);
  return found.id;
}

/** The names of the locations in play, sorted. */
function locationNames(state: GameState): string[] {
  return Object.values(state.cards)
    .filter((card) => card.zone.kind === 'location')
    .map((card) => ctx.cards.get(card.code)!.name)
    .sort();
}

/** The ids of the Brood of Yog-Sothoth in play. */
function broodInPlay(state: GameState): InstanceId[] {
  return Object.values(state.cards)
    .filter(
      (card) =>
        card.code === codes.broodOfYogSothoth &&
        (card.zone.kind === 'atLocation' || card.zone.kind === 'engaged'),
    )
    .map((card) => card.id);
}

/** The names of the locations the Brood of Yog-Sothoth in play stand at, sorted. */
function broodLocations(state: GameState): string[] {
  return broodInPlay(state)
    .map((id) => {
      const zone = state.cards[id]!.zone;
      const at = zone.kind === 'atLocation' ? zone.locationId : undefined;
      return at === undefined ? 'engaged' : ctx.cards.get(state.cards[at]!.code)!.name;
    })
    .sort();
}

/** The ids of the set-aside Brood of Yog-Sothoth. */
function setAsideBrood(state: GameState): InstanceId[] {
  return Object.values(state.cards)
    .filter((card) => card.code === codes.broodOfYogSothoth && card.zone.kind === 'setAside')
    .map((card) => card.id);
}

/** Four names under "Sacrificed to Yog-Sothoth": no Brood in play at the start, 2 set aside. */
const fourSacrificed = [
  'Earl Sawyer',
  'Zebulon Whateley',
  'Dr. Henry Armitage',
  'Dr. Francis Morgan',
];

/** How many copies of `code` are set aside. */
function setAsideCopies(state: GameState, code: string): number {
  return codesIn(state, { kind: 'setAside' }).filter((each) => each === code).length;
}

const agendaAdvances: Command = { type: 'Advance', deck: 'agenda' };
const actAdvances: Command = { type: 'Advance', deck: 'act' };

describe('Undimensioned and Unseen setup', () => {
  it.each([1, 2, 3, 4])(
    'puts one version of each of the six locations into play, seed %i',
    (seed) => {
      expect(locationNames(started({ seed }))).toEqual([
        'Blasted Heath',
        'Cold Spring Glen',
        "Devil's Hop Yard",
        'Dunwich Village',
        'Ten-Acre Meadow',
        'Whateley Ruins',
      ]);
    },
  );

  it('starts each investigator in Dunwich Village', () => {
    const state = started();
    const village = locationNamed(state, 'Dunwich Village');

    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([village, village]);
  });

  it("connects Whateley Ruins to Cold Spring Glen, Ten-Acre Meadow and Devil's Hop Yard", () => {
    const state = started();
    const names = neighbours(ctx, state, locationNamed(state, 'Whateley Ruins'))
      .map((id) => ctx.cards.get(state.cards[id]!.code)!.name)
      .sort();

    expect(names).toEqual(['Cold Spring Glen', "Devil's Hop Yard", 'Ten-Acre Meadow']);
  });

  it.each<{ sacrificed: string[]; broodAt: string[]; setAside: number }>([
    { sacrificed: [], broodAt: ['Blasted Heath', 'Cold Spring Glen'], setAside: 3 },
    { sacrificed: ['Earl Sawyer'], broodAt: ['Blasted Heath', 'Cold Spring Glen'], setAside: 3 },
    { sacrificed: ['Earl Sawyer', 'Zebulon Whateley'], broodAt: ['Cold Spring Glen'], setAside: 3 },
    {
      sacrificed: ['Earl Sawyer', 'Zebulon Whateley', 'Dr. Henry Armitage'],
      broodAt: ['Cold Spring Glen'],
      setAside: 2,
    },
    {
      sacrificed: ['Earl Sawyer', 'Zebulon Whateley', 'Dr. Henry Armitage', 'Dr. Francis Morgan'],
      broodAt: [],
      setAside: 2,
    },
  ])(
    'puts a Brood of Yog-Sothoth in $broodAt and sets $setAside aside with $sacrificed sacrificed',
    ({ sacrificed, broodAt, setAside }) => {
      const state = started({ log: logSacrificing(...sacrificed) });

      expect(broodLocations(state)).toEqual(broodAt);
      expect(setAsideCopies(state, codes.broodOfYogSothoth)).toBe(setAside);
    },
  );

  it('sets the four Esoteric Formulas aside and keeps every Brood and Formula out of the encounter deck', () => {
    const state = started();
    const deck = codesIn(state, { kind: 'encounterDeck' });

    expect(setAsideCopies(state, codes.esotericFormula)).toBe(4);
    expect(deck).not.toContain(codes.broodOfYogSothoth);
    expect(deck).not.toContain(codes.esotericFormula);
  });
});

describe('Undimensioned and Unseen agendas', () => {
  it('spawns one of the set-aside Brood at a location as agenda 1 advances', () => {
    const after = stateAfter(ctx, started(), agendaAdvances);

    expect(broodInPlay(after)).toHaveLength(3);
    expect(setAsideCopies(after, codes.broodOfYogSothoth)).toBe(2);
  });

  it("spawns a set-aside Brood at the lead's location as agenda 2 advances, attacking the tank for 2 damage and 2 horror when they fail the agility test", () => {
    const atAgenda2 = stateAfter(ctx, started(), agendaAdvances);
    const spawned = stateAfter(ctx, atAgenda2, agendaAdvances);
    const tankTest = spawned.pending[0]!;

    const failed = withDecisionsAnswered(
      ctx,
      stateAfter(ctx, spawned, { ...answer(tankTest.id, 'fail'), revealed: ['-1'] }),
    );

    expect(broodLocations(spawned)).toContain('Dunwich Village');
    expect(tankTest).toMatchObject({ skillTest: { skill: 'agility', difficulty: 4 } });
    expect(failed.investigators[0]?.tokens).toMatchObject({ damage: 2, horror: 2 });
  });

  it('tests nobody as agenda 2 advances with no Brood left set aside', () => {
    const atAgenda2 = stateAfter(
      ctx,
      started({ log: logSacrificing(...fourSacrificed) }),
      agendaAdvances,
    );
    const lastSetAside = setAsideBrood(atAgenda2)[0]!;
    const noneSetAside = stateAfter(ctx, atAgenda2, {
      type: 'MoveCard',
      cardId: lastSetAside,
      to: { kind: 'outOfGame' },
    });

    const after = stateAfter(ctx, noneSetAside, agendaAdvances);

    expect(broodInPlay(after)).toEqual(broodInPlay(noneSetAside));
    expect(after.pending).toEqual([]);
  });

  it('ends the game with Resolution 1 as agenda 3 advances', () => {
    const atAgenda3 = withDecisionsAnswered(
      ctx,
      stateAfter(ctx, stateAfter(ctx, started(), agendaAdvances), agendaAdvances),
    );

    const after = stateAfter(ctx, atAgenda3, agendaAdvances);

    expect(after.meta.resolution).toBe(UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEscaped);
  });

  it('moves each Brood one location at most at the end of the enemy phase', () => {
    const state = started();
    const before = broodInPlay(state).map((id) => {
      const zone = state.cards[id]!.zone;
      return zone.kind === 'atLocation' ? zone.locationId : undefined;
    });

    const after = stateAfter(
      ctx,
      state,
      { type: 'NextPhase' },
      { type: 'StartTurn', investigatorId: tank },
      { type: 'EndTurn', investigatorId: tank },
      { type: 'StartTurn', investigatorId: seeker },
      { type: 'EndTurn', investigatorId: seeker },
      { type: 'NextPhase' },
      { type: 'NextPhase' },
    );

    broodInPlay(state).forEach((id, index) => {
      const from = before[index]!;
      const zone = after.cards[id]!.zone;
      const to = zone.kind === 'atLocation' ? zone.locationId : undefined;
      expect([from, ...neighbours(ctx, state, from)]).toContain(to);
    });
  });
});

describe('Undimensioned and Unseen acts', () => {
  it('asks the tank and the seeker for 4 clues at Whateley Ruins to advance act 1, 2 per investigator', () => {
    expect(boardView(ctx, started()).act?.advance).toEqual({
      kind: 'spendClues',
      held: 0,
      threshold: 4,
    });
  });

  it('puts a set-aside Esoteric Formula into play for each investigator as act 1 advances', () => {
    const after = stateAfter(ctx, started(), actAdvances);

    expect(codesIn(after, playAreaOf(tank))).toEqual([codes.esotericFormula]);
    expect(codesIn(after, playAreaOf(seeker))).toEqual([codes.esotericFormula]);
    expect(setAsideCopies(after, codes.esotericFormula)).toBe(2);
  });

  it.each<{ sacrificed: string[]; doom: number }>([
    { sacrificed: [], doom: 0 },
    { sacrificed: ['Dr. Henry Armitage'], doom: 1 },
  ])(
    'places $doom doom on the agenda as act 1 advances with $sacrificed sacrificed',
    ({ sacrificed, doom }) => {
      const after = stateAfter(ctx, started({ log: logSacrificing(...sacrificed) }), actAdvances);

      expect(after.cards[after.agenda.current!]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  /** Act 2 with the 4 sacrificed: no Brood in play and 2 set aside, of which `spawned` spawn. */
  function atActTwoWith(spawned: number): GameState {
    let state = stateAfter(
      ctx,
      started({
        log: logSacrificing(
          'Earl Sawyer',
          'Zebulon Whateley',
          'Dr. Henry Armitage',
          'Dr. Francis Morgan',
        ),
      }),
      actAdvances,
    );
    for (let i = 0; i < spawned; i++) state = stateAfter(ctx, state, agendaAdvances);
    return withDecisionsAnswered(ctx, state);
  }

  it('ends the game with Resolution 2 once the last Brood is defeated with none set aside', () => {
    const state = atActTwoWith(2);
    const [first, second] = broodInPlay(state);

    const after = stateAfter(
      ctx,
      state,
      { type: 'DefeatEnemy', enemyId: first! },
      { type: 'DefeatEnemy', enemyId: second! },
    );

    expect(after.meta.resolution).toBe(UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEnded);
  });

  it('plays on when the Brood in play is defeated while another is still set aside', () => {
    const state = atActTwoWith(1);

    const after = stateAfter(ctx, state, { type: 'DefeatEnemy', enemyId: broodInPlay(state)[0]! });

    expect(after.meta.ended).toBeFalsy();
  });
});

describe('Undimensioned and Unseen treacheries', () => {
  /** `state` with the tank drawing a copy of `code` put on top of the encounter deck. */
  function tankDraws(state: GameState, code: string): GameState {
    const card = Object.values(state.cards).find(
      (each) => each.code === code && each.zone.kind === 'encounterDeck',
    )!;
    return stateAfter(
      ctx,
      state,
      { type: 'MoveCard', cardId: card.id, to: { kind: 'encounterDeck' }, index: 0 },
      { type: 'DrawCard', investigatorId: tank, from: { kind: 'encounterDeck' } },
      resolveRevelation(card.id),
    );
  }

  /** The ids of the options the pending decision `id` offers. */
  function offered(state: GameState, id: string): string[] {
    const asked = state.pending.find((each) => each.id === id);
    return asked?.kind === 'chooseOption' ? asked.options.map((option) => option.id) : [];
  }

  it("offers the tank 2 horror or a spawn as The Creatures' Tracks is revealed while a Brood is set aside", () => {
    const drawn = tankDraws(started(), codes.theCreaturesTracks);

    expect(offered(drawn, CREATURES_TRACKS_DECISION)).toEqual(['horror', 'spawn']);
  });

  it("deals the tank 2 horror without asking as The Creatures' Tracks is revealed with no Brood set aside", () => {
    const atAgenda2 = stateAfter(
      ctx,
      started({ log: logSacrificing(...fourSacrificed) }),
      agendaAdvances,
    );
    const noneSetAside = stateAfter(ctx, atAgenda2, {
      type: 'MoveCard',
      cardId: setAsideBrood(atAgenda2)[0]!,
      to: { kind: 'outOfGame' },
    });

    const drawn = tankDraws(noneSetAside, codes.theCreaturesTracks);

    expect(offered(drawn, CREATURES_TRACKS_DECISION)).toEqual([]);
    expect(withDecisionsAnswered(ctx, drawn).investigators[0]?.tokens.horror).toBe(2);
  });

  it("spawns a set-aside Brood when the tank picks The Creatures' Tracks' spawn", () => {
    const drawn = tankDraws(started(), codes.theCreaturesTracks);

    const after = stateAfter(ctx, drawn, answer(CREATURES_TRACKS_DECISION, 'spawn'));

    expect(broodInPlay(after)).toHaveLength(3);
  });

  it('moves each Brood one location toward the tank as Attracting Attention is revealed', () => {
    const state = started();

    const after = tankDraws(state, codes.attractingAttention);

    expect(broodLocations(after)).toEqual(['Dunwich Village', 'Dunwich Village']);
  });

  /** The Brood of Yog-Sothoth standing at the location named `name`. */
  function broodAt(state: GameState, name: string): InstanceId {
    const location = locationNamed(state, name);
    return broodInPlay(state).find((id) => {
      const zone = state.cards[id]!.zone;
      return zone.kind === 'atLocation' && zone.locationId === location;
    })!;
  }

  /** The tank's pick of `brood` for the Towering Beasts they drew. */
  function toweringBeastsOn(state: GameState, brood: InstanceId): Command {
    const beasts = Object.values(state.cards).find((card) => card.code === codes.toweringBeasts)!;
    return answer(`pick:${beasts.id}`, brood);
  }

  it('attaches Towering Beasts to the Brood the tank picks, asking nothing with no Brood at their location', () => {
    const drawn = tankDraws(started(), codes.toweringBeasts);
    const heathBrood = broodAt(drawn, 'Blasted Heath');

    const after = stateAfter(ctx, drawn, toweringBeastsOn(drawn, heathBrood));

    const beasts = Object.values(after.cards).find((card) => card.code === codes.toweringBeasts)!;
    expect(beasts.zone).toEqual(attachedTo(heathBrood));
    expect(after.pending).toEqual([]);
  });

  it('asks the tank whether Towering Beasts went to the Brood at their location, and deals 1 damage for here', () => {
    const state = started();
    const heathBrood = broodAt(state, 'Blasted Heath');
    const broodWithTank = stateAfter(ctx, state, {
      type: 'MoveEnemy',
      enemyId: heathBrood,
      to: locationNamed(state, 'Dunwich Village'),
    });
    const drawn = tankDraws(broodWithTank, codes.toweringBeasts);
    const asked = stateAfter(ctx, drawn, toweringBeastsOn(drawn, heathBrood));

    const after = withDecisionsAnswered(
      ctx,
      stateAfter(ctx, asked, answer(TOWERING_BEASTS_DECISION, 'here')),
    );

    expect(offered(asked, TOWERING_BEASTS_DECISION)).toEqual(['here', 'elsewhere']);
    expect(after.investigators[0]?.tokens.damage).toBe(1);
  });
});

describe('Undimensioned and Unseen modifiers', () => {
  /**
   * The fight and evade of the Brood standing at the location named `name`, revealed, as an
   * unrevealed side prints no ability.
   */
  function broodValuesAt(game: GameState, name: string) {
    const location = locationNamed(game, name);
    const state = stateAfter(ctx, game, { type: 'RevealLocation', locationId: location });
    const brood = broodInPlay(state).find((id) => {
      const zone = state.cards[id]!.zone;
      return zone.kind === 'atLocation' && zone.locationId === location;
    })!;
    const { fight, evade } = boardView(ctx, state).enemyStats(brood);
    return { fight, evade };
  }

  const atAgenda3 = () =>
    withDecisionsAnswered(
      ctx,
      stateAfter(ctx, stateAfter(ctx, started(), agendaAdvances), agendaAdvances),
    );

  it.each<{ agenda: string; at: string; fight: number; evade: number; game: () => GameState }>([
    { agenda: 'agenda 1', at: 'Blasted Heath', fight: 6, evade: 3, game: () => started() },
    { agenda: 'agenda 1', at: 'Cold Spring Glen', fight: 6, evade: 2, game: () => started() },
    { agenda: 'agenda 3', at: 'Blasted Heath', fight: 7, evade: 4, game: atAgenda3 },
    { agenda: 'agenda 3', at: 'Cold Spring Glen', fight: 7, evade: 3, game: atAgenda3 },
  ])(
    'gives the Brood in $at, revealed, fight $fight and evade $evade at $agenda',
    ({ at, fight, evade, game }) => {
      expect(broodValuesAt(game(), at)).toEqual({ fight, evade });
    },
  );
});

describe('Undimensioned and Unseen reference card', () => {
  /** The change the token `token` makes to the tank's intellect test (3) in `state`. */
  function changeOf(state: GameState, token: 'skull' | 'cultist') {
    const suggestion = skillTestSuggestion(
      ctx,
      state,
      { investigatorId: tank, skill: 'intellect', difficulty: 3 },
      { tokens: [token] },
    );
    return suggestion.trace.find((entry) => 'token' in entry.source && entry.source.token === token)
      ?.change;
  }

  it.each<{ difficulty: Difficulty; skull: number }>([
    { difficulty: 'standard', skull: -2 },
    { difficulty: 'hard', skull: -4 },
  ])('reads the skull as $skull on $difficulty with 2 Brood in play', ({ difficulty, skull }) => {
    expect(changeOf(started({ difficulty }), 'skull')).toBe(skull);
  });

  it.each([
    { side: 'easyStandard' as const, wounds: [{ type: 'TakeDamageAndHorror', horror: 1 }] },
    {
      side: 'hardExpert' as const,
      wounds: [{ type: 'TakeDamageAndHorror', damage: 1, horror: 1 }],
    },
  ])(
    'has the cultist reveal another token and wound the tester on a fail on $side',
    ({ side, wounds }) => {
      const cultist = undimensionedAndUnseen.reference![side].cultist;

      expect(cultist?.revealsAnother).toEqual({});
      expect(cultist?.effects?.map(({ timing }) => timing)).toEqual(['failed']);
      expect(cultist?.effects?.[0]?.effects).toEqual(
        wounds.map((wound) => expect.objectContaining(wound)),
      );
    },
  );
});

describe('Undimensioned and Unseen resolutions', () => {
  /** The story records a resolution proposes for `state` once the game has ended with `outcome`. */
  function recordsOf(state: GameState, outcome: ScenarioOutcome): unknown[] {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(
      ctx,
      ended,
      undimensionedAndUnseenResolutions,
      outcome,
      [],
    );
    if (proposal?.kind !== 'changes') return [];
    return proposal.changes.flatMap((change): unknown[] =>
      change.kind === 'command' && change.command.type === 'RecordStory'
        ? [{ [change.command.key]: change.command.value }]
        : [],
    );
  }

  it.each<{ ending: string; outcome: ScenarioOutcome }>([
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEscaped },
    },
    { ending: 'no resolution', outcome: { kind: 'noResolution' } },
  ])(
    'records that the 2 Brood in play and 3 set aside escaped into the wild after $ending',
    ({ outcome }) => {
      expect(recordsOf(started(), outcome)).toEqual([
        { [story.broodEscapedIntoTheWild]: { kind: 'count', value: 5 } },
      ]);
    },
  );

  it('records that no brood escaped into the wild after Resolution 2', () => {
    const outcome: ScenarioOutcome = {
      kind: 'resolution',
      id: UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEnded,
    };

    expect(recordsOf(started(), outcome)).toEqual([
      { [story.noBroodEscapedIntoTheWild]: { kind: 'flag', value: true } },
    ]);
  });

  /** The by-hand steps a resolution proposes for `state` once the game has ended with R2. */
  function byHandAfterR2(state: GameState): string[] {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(
      ctx,
      ended,
      undimensionedAndUnseenResolutions,
      { kind: 'resolution', id: UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEnded },
      [],
    );
    return proposal?.kind === 'changes'
      ? proposal.changes.flatMap((change) => (change.kind === 'byHand' ? [change.textKey] : []))
      : [];
  }

  it.each<{ tankEarned: CardCode[]; byHand: string[] }>([
    { tankEarned: [], byHand: [] },
    {
      tankEarned: [codes.powderOfIbnGhazi],
      byHand: ['scenario.undimensionedAndUnseen.resolution.removePowder'],
    },
  ])(
    'tells the players to remove the Powder of Ibn-Ghazi only when an investigator earned it: $tankEarned',
    ({ tankEarned, byHand }) => {
      const state = started({ log: logWith({ sacrificed: [], tankEarned }) });

      expect(byHandAfterR2(state)).toEqual(byHand);
    },
  );
});
