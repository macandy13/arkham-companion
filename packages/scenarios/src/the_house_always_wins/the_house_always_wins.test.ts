import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  gainClues,
  emptyState,
  execute,
  investigatorCode,
  investigatorId,
  resolutionId,
  scenario,
  scenarioId,
  playAreaOf,
  type CampaignLog,
  type CardCode,
  type ScenarioOutcome,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import {
  codesIn,
  makeCampaignLog,
  namesIn,
  onlyCopyOf,
  rolandMember,
  runFrom,
  standardInvestigatorCards,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  CLOVER_CLUB,
  DUNWICH_STORY,
  HOUSE_ALWAYS_WINS_CODES,
  HOUSE_ALWAYS_WINS_RESOLUTIONS,
  theHouseAlwaysWins,
  theHouseAlwaysWinsResolutions,
  theHouseAlwaysWinsCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(theHouseAlwaysWinsCards, standardInvestigatorCards),
  scenario: theHouseAlwaysWins,
};
const codes = HOUSE_ALWAYS_WINS_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A standalone game of The House Always Wins with the tank and the seeker. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: tankAndSeeker,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The tank and the seeker in a campaign game, the campaign having played `played` before. */
function startedInCampaign(played: CampaignLog['playedScenarios']): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators: tankAndSeeker,
    campaign: makeCampaignLog({
      investigators: [
        { ...rolandMember, code: investigatorCode(tank), name: 'Tank' },
        { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
      ],
      playedScenarios: played,
      scenarioIds: [scenarioId('extracurricular-activity'), theHouseAlwaysWins.id],
      position: played.length,
    }),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** A campaign that played Extracurricular Activity first, to Resolution 1. */
const afterExtracurricularActivity: CampaignLog['playedScenarios'] = [
  {
    scenarioId: scenarioId('extracurricular-activity'),
    outcome: { kind: 'resolution', id: resolutionId('R1') },
  },
];

describe('The House Always Wins setup', () => {
  it('puts La Bella Luna and three rooms of the Clover Club into play, with both investigators at La Bella Luna', () => {
    const state = started();
    const luna = onlyCopyOf(state, codes.laBellaLuna);

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: CLOVER_CLUB }).sort()).toEqual([
      'Clover Club Bar',
      'Clover Club Cardroom',
      'Clover Club Lounge',
      'La Bella Luna',
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([luna, luna]);
  });

  it('puts the Clover Club Pit Boss into play in the Lounge', () => {
    const state = started();

    expect(state.cards[onlyCopyOf(state, codes.cloverClubPitBoss)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: onlyCopyOf(state, codes.cloverClubLounge),
    });
  });

  it('sets aside the Darkened Hall, the three back rooms, Peter Clover, Dr. Morgan, Hideous Abominations and Striking Fear', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'Art Gallery',
      'Back Alley',
      'Conglomeration of Spheres',
      'Conglomeration of Spheres',
      'Darkened Hall',
      'Dissonant Voices',
      'Dissonant Voices',
      'Dr. Francis Morgan',
      'Frozen in Fear',
      'Frozen in Fear',
      'Peter Clover',
      'Rotting Remains',
      'Rotting Remains',
      'Rotting Remains',
      'Servant of the Lurker',
      'VIP Area',
    ]);
  });

  it('builds the encounter deck from The House Always Wins, Bad Luck, Naomi’s Crew and Rats', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'encounterDeck' }).sort()).toEqual([
      'Arousing Suspicions',
      'Arousing Suspicions',
      'Cursed Luck',
      'Cursed Luck',
      'Cursed Luck',
      'Hunted Down',
      'Hunted Down',
      'Mobster',
      'Mobster',
      "O'Bannion's Thug",
      "O'Bannion's Thug",
      'Something in the Drinks',
      'Something in the Drinks',
      'Swarm of Rats',
      'Swarm of Rats',
      'Swarm of Rats',
      'Twist of Fate',
      'Twist of Fate',
      'Twist of Fate',
    ]);
  });

  it.each([
    { game: 'a standalone game, played as the first scenario', start: started, act3: codes.allIn },
    {
      game: 'a campaign that played Extracurricular Activity first',
      start: () => startedInCampaign(afterExtracurricularActivity),
      act3: codes.fold,
    },
    {
      game: 'a campaign that played Return to Extracurricular Activity first',
      start: () =>
        startedInCampaign([
          {
            scenarioId: scenarioId('return-to-extracurricular-activity'),
            outcome: { kind: 'resolution', id: resolutionId('R1') },
          },
        ]),
      act3: codes.fold,
    },
  ])('ends the act deck with $act3 in $game', ({ start, act3 }) => {
    const state = start();

    expect(codesIn(state, { kind: 'actDeck' }).sort()).toEqual(
      [codes.beginnersLuck, codes.skinGame, act3].sort(),
    );
  });
});

describe('The House Always Wins reference card', () => {
  it.each<{ side: 'easyStandard' | 'hardExpert'; skull: number; cultist: number; tablet: number }>([
    { side: 'easyStandard', skull: -2, cultist: -3, tablet: -2 },
    { side: 'hardExpert', skull: -3, cultist: -3, tablet: -2 },
  ])(
    'modifies skull $skull, cultist $cultist, tablet $tablet on $side',
    ({ side, skull, cultist, tablet }) => {
      const tokens = theHouseAlwaysWins.reference?.[side];

      expect([tokens?.skull, tokens?.cultist, tokens?.tablet].map((t) => t?.modifier)).toEqual([
        skull,
        cultist,
        tablet,
      ]);
    },
  );
});

describe('The House Always Wins back rooms', () => {
  it('puts the Art Gallery, the VIP Area and the Back Alley into play as the Darkened Hall is revealed', () => {
    const withHall = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    const after = stateAfter(ctx, withHall, {
      type: 'RevealLocation',
      locationId: onlyCopyOf(withHall, codes.darkenedHall),
    });

    expect(namesIn(ctx.cards, after, { kind: 'setAside' })).not.toContain('VIP Area');
    expect(codesIn(after, { kind: 'location', mapId: CLOVER_CLUB })).toEqual(
      expect.arrayContaining([codes.artGallery, codes.vipArea, codes.backAlley]),
    );
  });
});

describe('The House Always Wins agendas', () => {
  it('ends the game with Resolution 4 as agenda 3 advances', () => {
    const ended = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(ended.meta).toMatchObject({ ended: true, resolution: 'R4' });
  });
});

describe('The House Always Wins acts', () => {
  it('puts the Darkened Hall into play and spawns the first Criminal enemy of the encounter deck there as act 1 advances at agenda 1', () => {
    const after = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });
    const hall = onlyCopyOf(after, codes.darkenedHall);

    expect(codesIn(after, { kind: 'location', mapId: CLOVER_CLUB })).toContain(codes.darkenedHall);
    expect(namesIn(ctx.cards, after, { kind: 'atLocation', locationId: hall })).toEqual([
      expect.stringMatching(/^(O'Bannion's Thug|Mobster)$/),
    ]);
  });

  it('spawns no enemy in the Darkened Hall as act 1 advances at agenda 2', () => {
    const atAgenda2 = stateAfter(ctx, started(), { type: 'Advance', deck: 'agenda' });

    const after = stateAfter(ctx, atAgenda2, { type: 'Advance', deck: 'act' });
    const hall = onlyCopyOf(after, codes.darkenedHall);

    expect(
      Object.values(after.cards).filter(
        ({ zone }) => zone.kind === 'atLocation' && zone.locationId === hall,
      ),
    ).toEqual([]);
  });

  it.each([
    {
      game: 'a standalone game',
      start: started,
      ally: codes.drFrancisMorgan,
      room: codes.vipArea,
    },
    {
      game: 'a campaign that played Extracurricular Activity first',
      start: () => startedInCampaign(afterExtracurricularActivity),
      ally: codes.peterClover,
      room: codes.cloverClubBar,
    },
  ])('puts $ally into play in $room as act 2 advances in $game', ({ start, ally, room }) => {
    const afterAct1 = stateAfter(ctx, start(), { type: 'Advance', deck: 'act' });
    const withRooms = stateAfter(ctx, afterAct1, {
      type: 'RevealLocation',
      locationId: onlyCopyOf(afterAct1, codes.darkenedHall),
    });

    const after = stateAfter(ctx, withRooms, { type: 'Advance', deck: 'act' });

    expect(after.cards[onlyCopyOf(after, ally)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: onlyCopyOf(after, room),
    });
  });
});

describe('The House Always Wins act 1 objective', () => {
  it.each([
    { seekerGains: 4, current: codes.skinGame },
    { seekerGains: 3, current: codes.beginnersLuck },
  ])(
    'makes $current the current act as the seeker gains $seekerGains clues beside the tank’s 4, the 8 they must spend at once',
    ({ seekerGains, current }) => {
      const after = runFrom(ctx, started(), [
        gainClues(4, tank),
        gainClues(seekerGains, seeker),
      ]).state;

      expect(after.cards[after.act.current!]?.code).toBe(current);
    },
  );
});

describe('The House Always Wins agenda 1', () => {
  it.each([
    { agenda: 'agenda 1, where Criminal enemies are aloof', toAgenda2: false, engaged: false },
    { agenda: 'agenda 2', toAgenda2: true, engaged: true },
  ])(
    'has the Clover Club Pit Boss engage the tank moving into the Lounge at $agenda: $engaged',
    ({ toAgenda2, engaged }) => {
      const initial = started();
      const pitBoss = onlyCopyOf(initial, codes.cloverClubPitBoss);
      const lounge = onlyCopyOf(initial, codes.cloverClubLounge);

      const after = runFrom(ctx, initial, [
        ...(toAgenda2 ? [{ type: 'Advance', deck: 'agenda' } as const] : []),
        { type: 'MoveInvestigator', investigatorId: tank, to: lounge, ignoreConnections: true },
      ]).state;

      expect(after.cards[pitBoss]?.zone).toEqual(
        engaged
          ? { kind: 'engaged', investigatorId: tank }
          : { kind: 'atLocation', locationId: lounge },
      );
    },
  );
});

describe('The House Always Wins resolutions', () => {
  const story = DUNWICH_STORY;

  /**
   * The game `start` at act 3 (All In standalone, Fold after Extracurricular Activity), ended as the tank and the seeker
   * resigned; with `allyWithTheTank` that ally was in the tank's play area as they resigned, and
   * with `seekerDefeated` the seeker was defeated instead of resigning.
   */
  function endedAtAct3({
    start,
    allyWithTheTank,
    seekerDefeated = false,
  }: {
    start: () => GameState;
    allyWithTheTank?: CardCode;
    seekerDefeated?: boolean;
  }): GameState {
    let state = stateAfter(
      ctx,
      start(),
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );
    if (allyWithTheTank)
      state = stateAfter(ctx, state, {
        type: 'MoveCard',
        cardId: onlyCopyOf(state, allyWithTheTank),
        to: playAreaOf(tank),
      });
    if (seekerDefeated)
      state = {
        ...state,
        investigators: state.investigators.map((investigator) =>
          investigator.id === seeker ? { ...investigator, status: 'defeated' } : investigator,
        ),
      };
    else
      state = stateAfter(ctx, state, { type: 'Resign', investigatorId: seeker, immediately: true });
    return stateAfter(ctx, state, { type: 'Resign', investigatorId: tank, immediately: true });
  }

  /**
   * The flags, chaos tokens, trauma and by-hand steps a resolution proposes, in order, the players
   * answering "Did any player cheat?" with `cheated`.
   */
  function changesOf(state: GameState, outcome: ScenarioOutcome, cheated = false): string[] {
    const proposal = campaign.askResolution(ctx, state, theHouseAlwaysWinsResolutions, outcome, [
      cheated ? 0 : 1,
    ]);
    if (proposal?.kind !== 'changes') return [];
    return proposal.changes.flatMap((change) => {
      if (change.kind === 'byHand') return [change.textKey];
      if (change.kind !== 'command') return [];
      const { command } = change;
      if (command.type === 'RecordStory') return [command.key];
      if (command.type === 'AddChaosToken') return [`+${command.token}`];
      if (command.type === 'AddTrauma') return [`${command.amount} ${command.kind} trauma`];
      return [];
    });
  }

  it.each([
    {
      ending: 'the tank resigned with Dr. Morgan at All In',
      game: () => endedAtAct3({ start: started, allyWithTheTank: codes.drFrancisMorgan }),
      changes: [story.oBannionGangHasABoneToPick, story.rescuedFrancisMorgan],
    },
    {
      ending: 'the tank resigned with Peter Clover at Fold',
      game: () =>
        endedAtAct3({
          start: () => startedInCampaign(afterExtracurricularActivity),
          allyWithTheTank: codes.peterClover,
        }),
      changes: [story.naomiHasTheInvestigatorsBack, story.francisMorganKidnapped],
    },
    {
      ending: 'both resigned without Dr. Morgan',
      game: () => endedAtAct3({ start: started }),
      changes: [story.oBannionGangHasABoneToPick, story.francisMorganKidnapped],
    },
    {
      ending: 'the tank resigned with Dr. Morgan after the seeker was defeated',
      game: () =>
        endedAtAct3({
          start: started,
          allyWithTheTank: codes.drFrancisMorgan,
          seekerDefeated: true,
        }),
      changes: ['scenario.theHouseAlwaysWins.resolution.allyHolder'],
    },
  ])('proposes $changes without a resolution once $ending', ({ game, changes }) => {
    expect(changesOf(game(), { kind: 'noResolution' })).toEqual(changes);
  });

  it('records the collapse, with 1 physical trauma for the tank and the seeker, after Resolution 4', () => {
    const state = started();
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };

    expect(
      changesOf(ended, { kind: 'resolution', id: HOUSE_ALWAYS_WINS_RESOLUTIONS.buildingCollapsed }),
    ).toEqual([
      story.oBannionGangHasABoneToPick,
      story.francisMorganKidnapped,
      '1 physical trauma',
      '1 physical trauma',
      story.unconsciousForSeveralHours,
    ]);
  });

  it('adds an elder thing token once the players say someone cheated', () => {
    expect(changesOf(endedAtAct3({ start: started }), { kind: 'noResolution' }, true)).toEqual([
      story.oBannionGangHasABoneToPick,
      story.francisMorganKidnapped,
      '+elderThing',
    ]);
  });

  it.each([
    { resolution: 'Resolution 1', id: HOUSE_ALWAYS_WINS_RESOLUTIONS.leftEmptyHanded, xp: 1 },
    { resolution: 'Resolution 2', id: HOUSE_ALWAYS_WINS_RESOLUTIONS.rescuedMorgan, xp: 0 },
    { resolution: 'Resolution 3', id: HOUSE_ALWAYS_WINS_RESOLUTIONS.leftWithPeter, xp: 0 },
    { resolution: 'Resolution 4', id: HOUSE_ALWAYS_WINS_RESOLUTIONS.buildingCollapsed, xp: 1 },
  ])(
    'gives each investigator $xp experience beyond an empty victory display after $resolution',
    ({ id, xp }) => {
      const proposal = campaign.askResolution(
        ctx,
        endedAtAct3({ start: started }),
        theHouseAlwaysWinsResolutions,
        { kind: 'resolution', id },
        [1],
      );

      const awards = (proposal?.kind === 'changes' ? proposal.changes : []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'AwardXp'
          ? [change.command.amount]
          : [],
      );
      expect(awards).toEqual(xp === 0 ? [] : [xp, xp]);
    },
  );

  it('lets any one investigator add Dr. Francis Morgan to their deck after Resolution 2', () => {
    const proposal = campaign.askResolution(
      ctx,
      endedAtAct3({ start: started }),
      theHouseAlwaysWinsResolutions,
      { kind: 'resolution', id: HOUSE_ALWAYS_WINS_RESOLUTIONS.rescuedMorgan },
      [1],
    );

    const offered = (proposal?.kind === 'changes' ? proposal.changes : []).flatMap((change) =>
      change.kind === 'choice'
        ? change.options.flatMap((option) => (option.type === 'EarnCard' ? [option] : []))
        : [],
    );
    expect(offered).toEqual([
      { type: 'EarnCard', code: investigatorCode(tank), card: codes.drFrancisMorgan },
      { type: 'EarnCard', code: investigatorCode(seeker), card: codes.drFrancisMorgan },
    ]);
  });

  it('asks whether any player cheated', () => {
    const proposal = campaign.askResolution(
      ctx,
      endedAtAct3({ start: started }),
      theHouseAlwaysWinsResolutions,
      { kind: 'noResolution' },
      [],
    );

    expect(proposal).toEqual({
      kind: 'question',
      question: {
        questionKey: 'scenario.theHouseAlwaysWins.resolution.cheated.question',
        options: [
          'scenario.theHouseAlwaysWins.resolution.cheated.yes',
          'scenario.theHouseAlwaysWins.resolution.cheated.no',
        ],
      },
    });
  });
});
