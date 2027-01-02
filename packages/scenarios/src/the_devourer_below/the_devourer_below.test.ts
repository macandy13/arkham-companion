import { describe, expect, it } from 'vitest';
import {
  campaign,
  campaignId,
  cardDbWith,
  emptyState,
  execute,
  instanceId,
  investigatorCode,
  investigatorId,
  mapId,
  neighbours,
  scenario,
  skillTestSuggestion,
  zoneKey,
  type CampaignCommand,
  type CampaignLog,
  type Command,
  type Difficulty,
  type GameState,
  type InstanceId,
  type ResolutionId,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  makeCampaignLog,
  namesIn,
  rolandMember,
  standardInvestigatorCards,
  startScenario,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  DEVOURER_BELOW_CODES as codes,
  DEVOURER_BELOW_RESOLUTIONS,
  GATHERING_CODES,
  MIDNIGHT_MASKS_CODES,
  MIDNIGHT_MASKS_RESOLUTIONS,
  ZEALOT_STORY,
  nightOfTheZealot,
  theDevourerBelow,
  theDevourerBelowCards,
  theDevourerBelowResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(theDevourerBelowCards, [
    ...standardInvestigatorCards,
    ...zealotInvestigatorCards,
  ]),
  scenario: theDevourerBelow,
};
const woods = mapId('woods');
const mainPath = instanceId(`${codes.mainPath}#1`);
const agenda = instanceId(`${codes.theArkhamWoods}#1`);

describe('The Devourer Below setup', () => {
  it('puts the three agendas and the three acts into their decks', () => {
    const state = startScenario(ctx);

    expect(namesIn(ctx.cards, state, { kind: 'agendaDeck' })).toEqual([
      'The Arkham Woods',
      'The Ritual Begins',
      'Vengeance Awaits',
    ]);
    expect(namesIn(ctx.cards, state, { kind: 'actDeck' })).toEqual([
      'Investigating the Trail',
      'Into the Darkness',
      'Disrupting the Ritual',
    ]);
  });

  it.each([1, 2, 3, 4, 5, 6])(
    'starts on the revealed Main Path with 4 unrevealed Arkham Woods next to it, seed %i',
    (seed) => {
      const state = startScenario(ctx, { seed, playerCount: 2 });
      const locations = state.order[zoneKey({ kind: 'location', mapId: woods })] ?? [];
      const theWoods = locations.filter((id) => id !== mainPath);

      expect(namesIn(ctx.cards, state, { kind: 'location', mapId: woods })).toEqual([
        'Main Path',
        ...Array<string>(4).fill('Arkham Woods'),
      ]);
      expect(state.investigators.map((inv) => inv.locationId)).toEqual([mainPath, mainPath]);
      expect(state.cards[mainPath]?.faceUp).toBe(true);
      expect(theWoods.map((id) => state.cards[id]?.faceUp)).toEqual([false, false, false, false]);
      expect([...neighbours(ctx, state, mainPath)].sort()).toEqual([...theWoods].sort());
      expect(theWoods.map((id) => neighbours(ctx, state, id))).toEqual(
        theWoods.map(() => [mainPath]),
      );
    },
  );

  it('connects the 4 Woods picked with seed 1 to their ring neighbours and the Main Path once revealed', () => {
    const started = startScenario(ctx, { seed: 1 });
    const theWoods = (state: GameState) =>
      (state.order[zoneKey({ kind: 'location', mapId: woods })] ?? []).filter(
        (id) => id !== mainPath,
      );
    const code = (state: GameState, id: InstanceId) => state.cards[id]?.code;

    const state = stateAfter(
      ctx,
      started,
      ...theWoods(started).map((id): Command => ({ type: 'RevealLocation', locationId: id })),
    );

    // Unhallowed Ground and Tangled Thicket are left out, and with them their four connections.
    expect(
      Object.fromEntries(
        theWoods(state).map((id) => [
          code(state, id),
          neighbours(ctx, state, id).map((to) => code(state, to)),
        ]),
      ),
    ).toEqual({
      [codes.arkhamWoodsOldHouse]: [codes.mainPath, codes.arkhamWoodsTwistingPaths],
      [codes.arkhamWoodsTwistingPaths]: [codes.mainPath, codes.arkhamWoodsOldHouse],
      [codes.arkhamWoodsQuietGlade]: [codes.mainPath, codes.arkhamWoodsCliffside],
      [codes.arkhamWoodsCliffside]: [codes.mainPath, codes.arkhamWoodsQuietGlade],
    });
    expect(neighbours(ctx, state, mainPath).map((to) => code(state, to))).toEqual([
      codes.arkhamWoodsTwistingPaths,
      codes.arkhamWoodsQuietGlade,
      codes.arkhamWoodsCliffside,
      codes.arkhamWoodsOldHouse,
    ]);
  });

  it('sets aside the Ritual Site and Umôrdhoth', () => {
    const state = startScenario(ctx);

    expect(namesIn(ctx.cards, state, { kind: 'setAside' }).sort()).toEqual([
      'Ritual Site',
      'Umôrdhoth',
    ]);
  });

  /** The gathered sets' 25 cards, the same whichever Agents set joins them. */
  const gathered = [
    ...['Acolyte', 'Acolyte', 'Acolyte', 'Wizard of the Order'],
    ...['Mysterious Chanting', 'Mysterious Chanting'],
    ...['Ancient Evils', 'Ancient Evils', 'Ancient Evils'],
    ...['Dissonant Voices', 'Dissonant Voices', 'Frozen in Fear', 'Frozen in Fear'],
    ...['Rotting Remains', 'Rotting Remains', 'Rotting Remains'],
    ...['Ghoul Minion', 'Ghoul Minion', 'Ghoul Minion', 'Ravenous Ghoul'],
    ...['Grasping Hands', 'Grasping Hands', 'Grasping Hands'],
    ...["Umôrdhoth's Wrath", "Umôrdhoth's Wrath"],
  ];

  it.each([
    {
      seed: 9,
      agents: ['Offer of Power', 'Offer of Power', 'Yithian Observer', 'Yithian Observer'],
    },
    { seed: 1, agents: ['Goat Spawn', 'Goat Spawn', 'Goat Spawn', 'Relentless Dark Young'] },
    {
      seed: 3,
      agents: ["Dreams of R'lyeh", "Dreams of R'lyeh", 'Young Deep One', 'Young Deep One'],
    },
    {
      seed: 6,
      agents: ['Screeching Byakhee', 'Screeching Byakhee', 'The Yellow Sign', 'The Yellow Sign'],
    },
  ])(
    'shuffles the gathered sets and one Agents set, $agents, with seed $seed',
    ({ seed, agents }) => {
      const state = startScenario(ctx, { seed });

      expect(namesIn(ctx.cards, state, { kind: 'encounterDeck' }).sort()).toEqual(
        [...gathered, ...agents].sort(),
      );
    },
  );

  it('adds an elder thing token to the bag', () => {
    const state = startScenario(ctx, { difficulty: 'standard' });

    expect(state.chaosBag.filter((token) => token === 'elderThing')).toEqual(['elderThing']);
  });

  it('places no doom on agenda 1 and no Ghoul Priest in a standalone game', () => {
    const state = startScenario(ctx);

    expect(state.cards[agenda]?.tokens.doom).toBeUndefined();
    expect(namesIn(ctx.cards, state, { kind: 'encounterDeck' })).not.toContain('Ghoul Priest');
  });
});

describe('The Devourer Below setup in the campaign', () => {
  const rolandSeat = { id: investigatorId('roland'), code: rolandBanks.code };
  /** Roland alone before The Devourer Below, with `story` in the log. */
  const logWith = (story: CampaignLog['story']) =>
    makeCampaignLog({
      investigators: [rolandMember],
      story,
      scenarioIds: [theDevourerBelow.id],
      position: 0,
    });
  /** The first `count` of the six unique Cultists, as The Midnight Masks' resolution lists them. */
  const gotAway = (count: number): CampaignLog['story'] => ({
    [ZEALOT_STORY.cultistsWhoGotAway]: {
      kind: 'list',
      entries: [
        '"Wolf-Man" Drew',
        'Herman Collins',
        'Peter Warren',
        'Victoria Devereux',
        'Ruth Turner',
        'The Masked Hunter',
      ].slice(0, count),
    },
  });

  it.each([
    { count: 0, doom: undefined },
    { count: 1, doom: 1 },
    { count: 2, doom: 1 },
    { count: 3, doom: 2 },
    { count: 4, doom: 2 },
    { count: 5, doom: 3 },
    { count: 6, doom: 3 },
  ])('places $doom doom on agenda 1 for $count Cultists who got away', ({ count, doom }) => {
    const command = scenario.compileSetup(ctx, {
      seed: 1,
      investigators: [rolandSeat],
      campaign: logWith(gotAway(count)),
    });

    expect(command.cards.find((card) => card.id === agenda)?.tokens?.doom).toBe(doom);
  });

  it.each([
    {
      when: 'it was past midnight',
      pastMidnight: true,
      byHand: ['scenario.theDevourerBelow.setup.pastMidnight'],
    },
    { when: 'it was not past midnight', pastMidnight: false, byHand: undefined },
  ])(
    'asks each player to discard 2 random cards from their opening hand by hand when $when',
    ({ pastMidnight, byHand }) => {
      const command = scenario.compileSetup(ctx, {
        seed: 1,
        investigators: [rolandSeat],
        campaign: logWith({
          [ZEALOT_STORY.itIsPastMidnight]: { kind: 'flag', value: pastMidnight },
        }),
      });

      expect(command.byHand).toEqual(byHand);
    },
  );

  /** Peter Warren and The Masked Hunter got away; the others were interrogated. */
  const peterAndTheHunter: CampaignLog['story'] = {
    [ZEALOT_STORY.cultistsWhoGotAway]: {
      kind: 'list',
      entries: ['Peter Warren', 'The Masked Hunter'],
    },
  };

  it('sets aside each enemy recorded under the Cultists who got away, by name', () => {
    const state = execute(
      ctx,
      emptyState(),
      scenario.compileSetup(ctx, {
        seed: 1,
        investigators: [rolandSeat],
        campaign: logWith(peterAndTheHunter),
      }),
    ).state;

    expect(namesIn(ctx.cards, state, { kind: 'setAside' }).sort()).toEqual([
      'Peter Warren',
      'Ritual Site',
      'The Masked Hunter',
      'Umôrdhoth',
    ]);
  });

  it('puts the Ritual Site above the Main Path at act 1 and spawns the Cultists who got away on Roland there', () => {
    const started = execute(
      ctx,
      emptyState(),
      scenario.compileSetup(ctx, {
        seed: 1,
        investigators: [rolandSeat],
        campaign: logWith(peterAndTheHunter),
      }),
    ).state;

    const state = stateAfter(ctx, started, { type: 'Advance', deck: 'act' });

    const ritualSite = instanceId(`${codes.ritualSite}#1`);
    expect(state.cards[ritualSite]).toMatchObject({
      zone: { kind: 'location', mapId: woods },
      faceUp: false,
    });
    expect(state.board.maps[woods]?.layout[ritualSite]).toEqual({ column: 3, row: 0 });
    expect(neighbours(ctx, state, mainPath)).toContain(ritualSite);
    expect(
      namesIn(ctx.cards, state, { kind: 'engaged', investigatorId: rolandSeat.id }).sort(),
    ).toEqual(['Peter Warren', 'The Masked Hunter']);
    expect(namesIn(ctx.cards, state, { kind: 'setAside' })).toEqual(['Umôrdhoth']);
  });

  it('puts only the Ritual Site into play at act 1 when nobody got away', () => {
    const started = execute(
      ctx,
      emptyState(),
      scenario.compileSetup(ctx, { seed: 1, investigators: [rolandSeat], campaign: logWith({}) }),
    ).state;

    const state = stateAfter(ctx, started, { type: 'Advance', deck: 'act' });

    expect(state.cards[instanceId(`${codes.ritualSite}#1`)]?.zone).toEqual({
      kind: 'location',
      mapId: woods,
    });
    expect(namesIn(ctx.cards, state, { kind: 'engaged', investigatorId: rolandSeat.id })).toEqual(
      [],
    );
    expect(namesIn(ctx.cards, state, { kind: 'setAside' })).toEqual(['Umôrdhoth']);
  });

  describe('when agenda 3, Vengeance Awaits, advances', () => {
    const ritualSite = instanceId(`${codes.ritualSite}#1`);
    const devourer = instanceId(`${codes.vengeanceAwaits}#1`);
    const atRitualSite: Zone = { kind: 'atLocation', locationId: ritualSite };
    const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
    /** Agenda 2's reverse side tests Roland's willpower (6); he passes, so takes no Madness. */
    const rolandPassesTheRitualBegins = answer(`test:${codes.theRitualBegins}#1`, 'pass');
    const toVengeanceAwaits = [advanceAgenda, advanceAgenda, rolandPassesTheRitualBegins];
    /** Roland's game, with Peter Warren and The Masked Hunter set aside as the Cultists who got away. */
    const started = () =>
      execute(
        ctx,
        emptyState(),
        scenario.compileSetup(ctx, {
          seed: 1,
          investigators: [rolandSeat],
          campaign: logWith(peterAndTheHunter),
        }),
      ).state;

    it('at act 1 puts the Ritual Site above the Main Path, spawns Umôrdhoth there and becomes The Devourer Below, act and agenda at once', () => {
      const state = stateAfter(ctx, started(), ...toVengeanceAwaits, advanceAgenda);

      expect(state.cards[ritualSite]?.zone).toEqual({ kind: 'location', mapId: woods });
      expect(state.board.maps[woods]?.layout[ritualSite]).toEqual({ column: 3, row: 0 });
      expect(neighbours(ctx, state, mainPath)).toContain(ritualSite);
      expect(namesIn(ctx.cards, state, atRitualSite)).toEqual(['Umôrdhoth']);
      expect(state.agenda.current).toBe(devourer);
      expect(state.act.current).toBe(devourer);
      expect(state.meta.ended).toBeUndefined();
    });

    it.each([
      { act: 'act 2', advances: 1 },
      { act: 'act 3', advances: 2 },
    ])(
      'at $act discards the enemies at the Ritual Site before Umôrdhoth spawns there',
      ({ advances }) => {
        const advanceAct: Command = { type: 'Advance', deck: 'act' };
        const atAct = stateAfter(ctx, started(), ...Array<Command>(advances).fill(advanceAct));
        // Peter Warren is engaged with Roland at the Main Path since act 1 advanced.
        const peterAtTheRitualSite: Command = {
          type: 'ManualAdjust',
          adjustment: {
            kind: 'moveCard',
            cardId: instanceId(`${MIDNIGHT_MASKS_CODES.peterWarren}#1`),
            to: atRitualSite,
          },
        };

        const state = stateAfter(
          ctx,
          atAct,
          peterAtTheRitualSite,
          ...toVengeanceAwaits,
          advanceAgenda,
        );

        expect(namesIn(ctx.cards, state, atRitualSite)).toEqual(['Umôrdhoth']);
        expect(namesIn(ctx.cards, state, { kind: 'encounterDiscard' })).toContain('Peter Warren');
        // Agenda 1's reverse side spawned the first Monster it discarded at the Main Path.
        expect(
          namesIn(ctx.cards, state, { kind: 'engaged', investigatorId: rolandSeat.id }),
        ).toEqual(['The Masked Hunter', 'Ghoul Minion']);
        expect(state.act.current).toBe(devourer);
      },
    );

    it('ends in R2 once Umôrdhoth is defeated', () => {
      const devoured = stateAfter(ctx, started(), ...toVengeanceAwaits, advanceAgenda);

      const state = stateAfter(ctx, devoured, {
        type: 'DefeatEnemy',
        enemyId: instanceId(`${codes.umordhoth}#1`),
      });

      expect(state.meta.resolution).toBe(DEVOURER_BELOW_RESOLUTIONS.umordhothRepelled);
    });
  });

  it('sets up from The Midnight Masks R2: 3 Cultists got away, the Ghoul Priest lives', () => {
    const campaignCtx = { cards: ctx.cards };
    const yes = { kind: 'flag', value: true } as const;
    const records: readonly CampaignCommand[] = [
      { type: 'RecordStory', key: ZEALOT_STORY.ghoulPriestStillAlive, value: yes },
      { type: 'AdvanceScenario', outcome: { kind: 'noResolution' } },
      {
        type: 'RecordStory',
        key: ZEALOT_STORY.cultistsWhoGotAway,
        value: { kind: 'list', entries: ['Peter Warren', 'Victoria Devereux', 'Ruth Turner'] },
      },
      { type: 'RecordStory', key: ZEALOT_STORY.itIsPastMidnight, value: yes },
      {
        type: 'AdvanceScenario',
        outcome: { kind: 'resolution', id: MIDNIGHT_MASKS_RESOLUTIONS.pastMidnight },
      },
    ];
    const started = campaign.executeCommand(
      campaignCtx,
      campaign.createEmptyLog(),
      campaign.compileStart(nightOfTheZealot, {
        campaignId: campaignId('zealot_campaign'),
        difficulty: 'standard',
        investigators: [rolandBanks.code, daisyWalker.code],
      }),
    ).log;
    const log = records.reduce<CampaignLog>(
      (current, record) => campaign.executeCommand(campaignCtx, current, record).log,
      started,
    );

    const command = scenario.compileSetup(ctx, {
      seed: 1,
      investigators: [rolandSeat, { id: investigatorId('daisy'), code: daisyWalker.code }],
      campaign: log,
    });

    expect(campaign.findCurrentScenarioId(log)).toBe(theDevourerBelow.id);
    expect(command.cards.find((card) => card.id === agenda)?.tokens).toEqual({ doom: 2 });
    expect(
      command.cards.filter(
        (card) => card.zone.kind === 'encounterDeck' && card.code === GATHERING_CODES.ghoulPriest,
      ),
    ).toHaveLength(1);
    expect(command.chaosBag).toEqual([...log.chaosBag, 'elderThing']);
  });
});

describe('The Devourer Below skull token', () => {
  /** The skull's change to a willpower test on the Main Path at `difficulty`. */
  function skullWith(difficulty: Difficulty, ...setup: Command[]): number {
    const state = stateAfter(ctx, startScenario(ctx, { difficulty }), ...setup);
    const test = {
      investigatorId: state.investigators[0]!.id,
      skill: 'willpower',
      difficulty: 3,
      locationId: mainPath,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: ['skull'] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }
  const spawnedAtMainPath = (enemyId: InstanceId): Command => ({
    type: 'SpawnEnemy',
    enemyId,
    at: mainPath,
  });

  it.each([
    { difficulty: 'standard', skull: -2, counts: 'the 2 Ghoul Minions, Umôrdhoth is no Monster' },
    { difficulty: 'hard', skull: -3, counts: 'printed' },
  ] as const)('is $skull on $difficulty: $counts', ({ difficulty, skull }) => {
    expect(
      skullWith(
        difficulty,
        spawnedAtMainPath(instanceId(`${codes.umordhoth}#1`)),
        spawnedAtMainPath(instanceId(`${GATHERING_CODES.ghoulMinion}#1`)),
        spawnedAtMainPath(instanceId(`${GATHERING_CODES.ghoulMinion}#2`)),
      ),
    ).toBe(skull);
  });
});

describe('The Devourer Below resolutions', () => {
  const tank = investigatorCode('tank');
  const yes = { kind: 'flag', value: true } as const;
  /** A standalone game with the first standard investigator, ended in `resolution`. */
  const endedIn = (resolution: ResolutionId) =>
    stateAfter(ctx, startScenario(ctx), { type: 'EndScenario', resolution });
  const byHand = (key: string) => ({
    kind: 'byHand',
    textKey: `scenario.theDevourerBelow.resolution.${key}`,
  });

  it('records R1: the ritual broken, 2 mental trauma, 5 XP, and the campaign won', () => {
    const ended = endedIn(DEVOURER_BELOW_RESOLUTIONS.ritualBroken);

    expect(campaign.proposeResolution(ctx, ended, theDevourerBelowResolutions)).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: ZEALOT_STORY.ritualBroken, value: yes },
      },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: tank, kind: 'mental', amount: 2 },
      },
      {
        kind: 'command',
        command: {
          type: 'AwardXp',
          code: tank,
          amount: 5,
          from: { printed: 5, victory: [], perCard: 0 },
        },
      },
      byHand('upgradeDecks'),
      { kind: 'command', command: { type: 'EndCampaign', result: 'won' } },
    ]);
  });

  it('records R2: Umôrdhoth repelled, 2 physical and 2 mental trauma, 10 XP, and the campaign won', () => {
    const ended = endedIn(DEVOURER_BELOW_RESOLUTIONS.umordhothRepelled);

    expect(campaign.proposeResolution(ctx, ended, theDevourerBelowResolutions)).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: ZEALOT_STORY.umordhothRepelled, value: yes },
      },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: tank, kind: 'physical', amount: 2 },
      },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: tank, kind: 'mental', amount: 2 },
      },
      {
        kind: 'command',
        command: {
          type: 'AwardXp',
          code: tank,
          amount: 10,
          from: { printed: 10, victory: [], perCard: 0 },
        },
      },
      byHand('upgradeDecks'),
      { kind: 'command', command: { type: 'EndCampaign', result: 'won' } },
    ]);
  });

  it('records R3: Lita sacrificed, trauma, a Madness weakness by hand, no XP without victory points, and the campaign survived', () => {
    const ended = endedIn(DEVOURER_BELOW_RESOLUTIONS.litaSacrificed);

    expect(campaign.proposeResolution(ctx, ended, theDevourerBelowResolutions)).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: ZEALOT_STORY.litaSacrificed, value: yes },
      },
      byHand('removeLita'),
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: tank, kind: 'physical', amount: 2 },
      },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: tank, kind: 'mental', amount: 2 },
      },
      byHand('madnessWeakness'),
      byHand('upgradeDecks'),
      { kind: 'command', command: { type: 'EndCampaign', result: 'survived' } },
    ]);
  });

  it('records no resolution: Arkham succumbed, each investigator killed, and the campaign lost', () => {
    const ended = stateAfter(ctx, startScenario(ctx), {
      type: 'DefeatInvestigator',
      investigatorId: investigatorId('tank'),
    });

    expect(campaign.proposeResolution(ctx, ended, theDevourerBelowResolutions)).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: ZEALOT_STORY.arkhamSuccumbed, value: yes },
      },
      { kind: 'command', command: { type: 'MarkKilled', code: tank } },
      { kind: 'command', command: { type: 'EndCampaign', result: 'lost' } },
    ]);
  });
});
