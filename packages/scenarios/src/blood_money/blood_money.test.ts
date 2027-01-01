import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  investigatorCode,
  investigatorId,
  PlayTable,
  scenario,
  type CampaignLog,
  type CardCode,
  type Command,
  type Difficulty,
  type GameState,
  type ResolutionId,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  codesIn,
  investigatorSeats,
  makeCampaignLog,
  namesIn,
  onlyCopyOf,
  rolandMember,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  BLOOD_MONEY_CODES,
  BLOOD_MONEY_RESOLUTIONS,
  BLOOD_STORY,
  bloodMoney,
  bloodMoneyCards,
  bloodMoneyResolutions,
  PENTHOUSE,
} from '../index';
import { rolandBanks, zealotInvestigatorCards } from '../investigators';

const codes = BLOOD_MONEY_CODES;

const ctx: ScenarioContext = {
  cards: cardDbWith(
    cardDbWith(bloodMoneyCards, standardInvestigatorCards),
    zealotInvestigatorCards,
  ),
  scenario: bloodMoney,
};

/** A standalone game of Blood Money on `difficulty` with `players` investigators. */
function started(difficulty: Difficulty, players: number): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty,
    investigators: investigatorSeats(players),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Roland alone in a Children of Blood campaign before Blood Money, with `story` in the log. */
function startedFromLog(story: CampaignLog['story']): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators: [{ id: investigatorId('roland'), code: rolandBanks.code }],
    campaign: makeCampaignLog({
      investigators: [rolandMember],
      story,
      scenarioIds: [bloodMoney.id],
      position: 0,
    }),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The names of the enemies at `location`, engaged ones where their investigator is. */
function enemiesAt(state: GameState, location: CardCode): string[] {
  const locationId = onlyCopyOf(state, location);
  return Object.values(state.cards).flatMap((card) => {
    const stats = cardStats(ctx.cards, card.code);
    if (stats.typeCode !== 'enemy') return [];
    const { zone } = card;
    const at =
      zone.kind === 'atLocation'
        ? zone.locationId
        : zone.kind === 'engaged'
          ? state.investigators.find((inv) => inv.id === zone.investigatorId)?.locationId
          : undefined;
    return at === locationId ? [stats.name] : [];
  });
}

const yes = { kind: 'flag', value: true } as const;

describe('Blood Money setup', () => {
  it('puts the five starting locations into play and starts the investigators at the Foyer', () => {
    const state = started('standard', 2);
    const foyer = onlyCopyOf(state, codes.foyer);

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: PENTHOUSE }).sort()).toEqual([
      'Dining Hall',
      'Foyer',
      'Kitchen',
      'Office',
      'Study',
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([foyer, foyer]);
  });

  it.each<{ players: number; guests: Record<string, number> }>([
    { players: 1, guests: { Study: 1, Office: 0, 'Dining Hall': 0 } },
    { players: 2, guests: { Study: 1, Office: 1, 'Dining Hall': 0 } },
    { players: 3, guests: { Study: 1, Office: 1, 'Dining Hall': 1 } },
    { players: 4, guests: { Study: 1, Office: 1, 'Dining Hall': 1 } },
  ])(
    'spawns Suspicious Guests at $guests with $players investigators, 3 more in the encounter deck',
    ({ players, guests }) => {
      const state = started('standard', players);
      const at = (location: CardCode) =>
        enemiesAt(state, location).filter((name) => name === 'Suspicious Guest').length;

      expect({
        Study: at(codes.study),
        Office: at(codes.office),
        'Dining Hall': at(codes.diningHall),
      }).toEqual(guests);
      expect(
        namesIn(ctx.cards, state, { kind: 'encounterDeck' }).filter(
          (name) => name === 'Suspicious Guest',
        ),
      ).toHaveLength(3);
    },
  );

  it('spawns Priscilla Thomas at the Dining Hall', () => {
    expect(enemiesAt(started('standard', 1), codes.diningHall)).toContain('Priscilla Thomas');
  });

  it.each<{ difficulty: Difficulty; howard: CardCode; julia: CardCode; balcony: boolean }>([
    {
      difficulty: 'easy',
      howard: codes.howardWilkesFirstChild,
      julia: codes.juliaSternFirstVictim,
      balcony: true,
    },
    {
      difficulty: 'standard',
      howard: codes.howardWilkesTooFarGone,
      julia: codes.juliaSternOutForBlood,
      balcony: true,
    },
    {
      difficulty: 'hard',
      howard: codes.howardWilkesUltimatePredator,
      julia: codes.juliaSternChildOfVengeance,
      balcony: false,
    },
    {
      difficulty: 'expert',
      howard: codes.howardWilkesUltimatePredator,
      julia: codes.juliaSternChildOfVengeance,
      balcony: false,
    },
  ])(
    'sets $howard and $julia aside on $difficulty, the Balcony too: $balcony',
    ({ difficulty, howard, julia, balcony }) => {
      const state = started(difficulty, 1);
      const setAside = codesIn(state, { kind: 'setAside' });
      const bosses = setAside.filter((code) =>
        ['Howard Wilkes', 'Julia Stern'].includes(cardStats(ctx.cards, code).name),
      );

      expect(bosses.sort()).toEqual([howard, julia].sort());
      expect(setAside.includes(codes.balcony)).toBe(balcony);
      expect(setAside).toContain(codes.masterBedroom);
    },
  );

  it('sets aside the Children of Blood, Spawn of Zburamoarte, Sanguine Rebirth, the Sanguine Secrets enemies and Chosen of Zburamoarte', () => {
    const state = started('standard', 1);
    const setAside = namesIn(ctx.cards, state, { kind: 'setAside' });
    const deck = namesIn(ctx.cards, state, { kind: 'encounterDeck' });
    const count = (name: string) => setAside.filter((each) => each === name).length;

    expect({
      'Child of Blood': count('Child of Blood'),
      'Spawn of Zburamoarte': count('Spawn of Zburamoarte'),
      'Sanguine Rebirth': count('Sanguine Rebirth'),
      'Sanguine Cultist': count('Sanguine Cultist'),
      'Blood-Crazed Zealot': count('Blood-Crazed Zealot'),
      'Chosen of Zburamoarte': count('Chosen of Zburamoarte'),
    }).toEqual({
      'Child of Blood': 6,
      'Spawn of Zburamoarte': 3,
      'Sanguine Rebirth': 2,
      'Sanguine Cultist': 3,
      'Blood-Crazed Zealot': 1,
      'Chosen of Zburamoarte': 1,
    });
    for (const name of [
      'Child of Blood',
      'Spawn of Zburamoarte',
      'Sanguine Rebirth',
      'Morbid Rituals',
      'Howard Wilkes',
      'Julia Stern',
    ])
      expect(deck).not.toContain(name);
    expect(deck).toEqual(expect.arrayContaining(['Arcane Lock', 'Bloodthirst', 'Grasping Hands']));
  });

  it.each([
    { players: 2, afflicted: 0 },
    { players: 3, afflicted: 7 },
  ])(
    'shuffles $afflicted Afflicted cards into the deck with $players investigators',
    ({ players, afflicted }) => {
      const deck = namesIn(ctx.cards, started('standard', players), { kind: 'encounterDeck' });

      expect(
        deck.filter((name) =>
          ['Frenzied Hunger', 'Torturous Transformation', 'Rotting Remains'].includes(name),
        ),
      ).toHaveLength(afflicted);
    },
  );

  it('adds a cultist token to the chaos bag', () => {
    expect(started('standard', 1).chaosBag.filter((token) => token === 'cultist')).toHaveLength(1);
  });
});

describe('Blood Money setup in the campaign', () => {
  it.each<{ story: CampaignLog['story']; agendas: string[] }>([
    {
      story: { [BLOOD_STORY.leftZburamoarteAlive]: yes },
      agendas: ['Party Without a Host', 'Feeding Frenzy (v. I)', 'Under a Blood Moon'],
    },
    {
      story: { [BLOOD_STORY.defeatedZburamoarte]: yes },
      agendas: ['Party Without a Host', 'Feeding Frenzy (v. II)', 'Under a Blood Moon'],
    },
  ])('builds the agenda deck $agendas from the log', ({ story, agendas }) => {
    expect(namesIn(ctx.cards, startedFromLog(story), { kind: 'agendaDeck' })).toEqual(agendas);
  });

  it.each<{ story: CampaignLog['story']; julia: number }>([
    { story: { [BLOOD_STORY.sparedJuliaStern]: yes }, julia: 1 },
    { story: { [BLOOD_STORY.failedToStopJuliaStern]: yes }, julia: 1 },
    { story: { [BLOOD_STORY.killedJuliaStern]: yes }, julia: 0 },
  ])('sets $julia Julia Stern aside when the log says $story', ({ story, julia }) => {
    const setAside = namesIn(ctx.cards, startedFromLog(story), { kind: 'setAside' });

    expect(setAside.filter((name) => name === 'Julia Stern')).toHaveLength(julia);
  });
});

describe('Blood Money agendas and acts', () => {
  const advance = (deck: 'agenda' | 'act'): Command => ({ type: 'Advance', deck });

  it('defeats each investigator still in the game as Under a Blood Moon, the last agenda, advances', () => {
    const state = runFrom(ctx, started('standard', 2), [
      advance('agenda'),
      advance('agenda'),
      advance('agenda'),
    ]).state;

    expect(state.investigators.map(({ status }) => status)).toEqual(['defeated', 'defeated']);
    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBeUndefined();
  });

  it('puts the Master Bedroom and, on Standard, the Balcony into play as Deal or No Deal advances, and shuffles the Cultists and Sanguine Rebirth in', () => {
    const state = runFrom(ctx, started('standard', 1), [advance('act')]).state;

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: PENTHOUSE })).toEqual(
      expect.arrayContaining(['Master Bedroom', 'Balcony']),
    );
    expect(namesIn(ctx.cards, state, { kind: 'setAside' })).not.toContain('Sanguine Rebirth');
    expect(codesIn(state, { kind: 'encounterDeck' })).toEqual(
      expect.arrayContaining([codes.sanguineCultist, codes.bloodCrazedZealot]),
    );
  });

  /** Plays the first round on `table`: the tank's turn, then the enemy and upkeep phases. */
  const playFirstRound = (table: PlayTable) => {
    const tank = table.state.investigators[0]!.id;
    table.nextPhase();
    table.startTurn(tank);
    table.endTurn(tank);
    const firstRound = table.state.meta.round;
    while (table.state.meta.round === firstRound) table.nextPhase();
  };

  it.each([
    { priscilla: 'defeated', act: codes.whereIsWilkes },
    { priscilla: 'in play', act: codes.dealOrNoDeal },
  ])(
    'makes $act the act after the first round with Priscilla Thomas $priscilla',
    ({ priscilla, act }) => {
      const table = PlayTable.setUp(ctx, { seed: 1, investigators: investigatorSeats(1) });
      if (priscilla === 'defeated')
        table.play({
          type: 'DefeatEnemy',
          enemyId: onlyCopyOf(table.state, codes.priscillaThomas),
        });

      playFirstRound(table);

      expect(table.state.act.current).toBe(onlyCopyOf(table.state, act));
    },
  );

  it('spawns the Howard Wilkes the difficulty set aside at the Master Bedroom as Where Is Wilkes? advances, and advances agenda 1a', () => {
    const state = runFrom(ctx, started('standard', 1), [advance('act'), advance('act')]).state;

    expect(enemiesAt(state, codes.masterBedroom)).toEqual(['Howard Wilkes']);
    expect(namesIn(ctx.cards, state, { kind: 'agendaDeck' })[0]).toBe('Feeding Frenzy (v. I)');
  });

  it('leaves the Balcony out on Hard, where it is not set aside, as Deal or No Deal advances', () => {
    const state = runFrom(ctx, started('hard', 1), [advance('act')]).state;

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: PENTHOUSE })).not.toContain(
      'Balcony',
    );
  });

  it('advances Where Is Wilkes? as an investigator enters the Master Bedroom', () => {
    const atAct2 = runFrom(ctx, started('standard', 1), [advance('act')]).state;
    const tank = atAct2.investigators[0]!.id;

    const state = runFrom(ctx, atAct2, [
      {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: onlyCopyOf(atAct2, codes.masterBedroom),
        ignoreConnections: true,
      },
    ]).state;

    expect(state.act.current).toBe(onlyCopyOf(atAct2, codes.bloodbath));
  });

  it('leaves agenda 2 alone as Where Is Wilkes? advances once agenda 1 is gone', () => {
    const state = runFrom(ctx, started('standard', 1), [
      advance('agenda'),
      advance('act'),
      advance('act'),
    ]).state;

    expect(namesIn(ctx.cards, state, { kind: 'agendaDeck' })[0]).toBe('Feeding Frenzy (v. I)');
  });

  it('ends the game in R1 as Bloodbath advances once Howard Wilkes is defeated', () => {
    const atAct3 = runFrom(ctx, started('standard', 1), [advance('act'), advance('act')]).state;
    const howard = onlyCopyOf(atAct3, codes.howardWilkesTooFarGone);

    const state = runFrom(ctx, atAct3, [{ type: 'DefeatEnemy', enemyId: howard }]).state;

    expect(state.meta.resolution).toBe(BLOOD_MONEY_RESOLUTIONS.wilkesDefeated);
  });

  it('ends the game in R2 as Bloodbath advances once each surviving investigator has resigned', () => {
    const atAct3 = runFrom(ctx, started('standard', 1), [advance('act'), advance('act')]).state;
    const tank = atAct3.investigators[0]!.id;

    const state = runFrom(ctx, atAct3, [
      { type: 'Resign', investigatorId: tank, immediately: true },
    ]).state;

    expect(state.meta.resolution).toBe(BLOOD_MONEY_RESOLUTIONS.escapedTheParty);
  });
});

describe('Blood Money resolutions', () => {
  const tank = investigatorCode('tank');
  const record = (key: string) =>
    ({ kind: 'command', command: { type: 'RecordStory', key, value: yes } }) as const;
  const byHand = (key: string) =>
    ({ kind: 'byHand', textKey: `scenario.bloodMoney.resolution.${key}` }) as const;
  const trauma = [
    { kind: 'command', command: { type: 'AddTrauma', code: tank, kind: 'physical', amount: 1 } },
    { kind: 'command', command: { type: 'AddTrauma', code: tank, kind: 'mental', amount: 1 } },
  ];
  const endCampaign = (result: 'won' | 'lost') =>
    ({ kind: 'command', command: { type: 'EndCampaign', result } }) as const;
  /** A standalone game with the tank alone, nothing in the victory display, ended in `resolution`. */
  const endedIn = (resolution: ResolutionId) =>
    runFrom(ctx, started('standard', 1), [{ type: 'EndScenario', resolution }]).state;
  const propose = (game: GameState, outcome?: ScenarioOutcome) =>
    campaign.proposeResolution(ctx, game, bloodMoneyResolutions, outcome);

  it('R1 records that the investigators stopped the children of blood and wins the campaign', () => {
    expect(propose(endedIn(BLOOD_MONEY_RESOLUTIONS.wilkesDefeated))).toEqual([
      record(BLOOD_STORY.stoppedTheChildrenOfBlood),
      byHand('civilianXp'),
      byHand('sealedBlood'),
      byHand('epilogueThree'),
      endCampaign('won'),
    ]);
  });

  it.each<{ story: CampaignLog['story']; epilogue: string }>([
    {
      story: { [BLOOD_STORY.defeatedZburamoarte]: yes, [BLOOD_STORY.sparedJuliaStern]: yes },
      epilogue: 'epilogueTwoAndFour',
    },
    {
      story: { [BLOOD_STORY.defeatedZburamoarte]: yes, [BLOOD_STORY.killedJuliaStern]: yes },
      epilogue: 'epilogueTwo',
    },
    {
      story: { [BLOOD_STORY.leftZburamoarteAlive]: yes, [BLOOD_STORY.sparedJuliaStern]: yes },
      epilogue: 'epilogueThree',
    },
  ])('R1 in a campaign whose log says $story names $epilogue', ({ story, epilogue }) => {
    const ended = runFrom(ctx, startedFromLog(story), [
      { type: 'EndScenario', resolution: BLOOD_MONEY_RESOLUTIONS.wilkesDefeated },
    ]).state;

    expect(propose(ended)).toContainEqual(byHand(epilogue));
  });

  it('kills the investigator defeated during the game, whatever the resolution', () => {
    const twoPlayers = started('standard', 2);
    const [, defeated] = twoPlayers.investigators;
    const ended = runFrom(ctx, twoPlayers, [
      { type: 'DefeatInvestigator', investigatorId: defeated!.id },
      { type: 'EndScenario', resolution: BLOOD_MONEY_RESOLUTIONS.wilkesDefeated },
    ]).state;

    expect(propose(ended)).toContainEqual({
      kind: 'command',
      command: { type: 'MarkKilled', code: defeated!.code },
    });
  });

  it('R2 records that they failed, gives 1 physical and 1 mental trauma and wins the campaign', () => {
    expect(propose(endedIn(BLOOD_MONEY_RESOLUTIONS.escapedTheParty))).toEqual([
      record(BLOOD_STORY.failedToStopTheChildrenOfBlood),
      ...trauma,
      byHand('civilianXp'),
      byHand('sealedBlood'),
      byHand('epilogueOne'),
      endCampaign('won'),
    ]);
  });

  it('without a resolution, as Under a Blood Moon defeats the tank, records that they failed and loses the campaign', () => {
    const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
    const ended = runFrom(ctx, started('standard', 1), [
      advanceAgenda,
      advanceAgenda,
      advanceAgenda,
    ]).state;

    expect(propose(ended)).toEqual([
      { kind: 'command', command: { type: 'MarkKilled', code: tank } },
      record(BLOOD_STORY.failedToStopTheChildrenOfBlood),
      // The killed tank takes no trauma: a killed investigator gets no further change.
      byHand('sealedBloodOnly'),
      byHand('epilogueOne'),
      endCampaign('lost'),
    ]);
  });
});
