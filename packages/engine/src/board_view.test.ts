import { optionId } from './ids';
import { describe, expect, it } from 'vitest';
import {
  afterEntering,
  afterTest,
  gainResources,
  takeDamage,
  attachToLocation,
  discardSelf,
  encounterDeck,
  resolutionId,
  cardImagePath,
  atLocation,
  becomeActAndAgenda,
  whenAdvanced,
  attachedTo,
  blankAct,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  boardView,
  campaign,
  byAny,
  byCode,
  byId,
  byName,
  cardCode,
  cardName,
  decisionId,
  encounterSetCode,
  engagedWith,
  enemyMatching,
  fixed,
  forEachPoint,
  instanceId,
  investigatorCode,
  investigatorId,
  mapId,
  newGame,
  nextToDeck,
  perInvestigator,
  gainSurge,
  PlayTable,
  skillTest,
  skillTestDecision,
  skillTestOfEither,
  suggestSkillTest,
  whenRevealed,
  resignAction,
  takeHorror,
  TableError,
  threatAreaOf,
  playAreaOf,
  trait,
  type CardAction,
  type CardPlaceView,
  type CardStats,
  type Decider,
  type Zone,
  placeDoomOn,
  placeDoomOnAgenda,
  self,
  tokensOn,
  yourLocation,
  type ChaosToken,
  scenarioDeck,
  scenarioDeckName,
  explore,
  exploreAction,
  explorationDeck,
  placeLocation,
  placeTokens,
  type ScenarioTokenKind,
  pursuit,
  type GameBuilder,
  type PursuitArea,
} from './index';
import { answer, resolveRevelation, stateAfter } from '../test/utils';
import { blankUntilTurnEnds } from './player_effects';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const study = instanceId('study');
const hallway = instanceId('hallway');

describe('the phase and turn', () => {
  it('reads the round and phase, with no turn before the first one starts', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .start();

    const investigation = boardView(context, stateAfter(context, state, { type: 'NextPhase' }));

    expect(investigation).toMatchObject({ round: 1, phase: 'investigation', lead: alice });
    expect(investigation.turn).toBeUndefined();
    expect(boardView(context, state)).toMatchObject({ round: 0, phase: 'setup' });
  });

  it('names whose turn it is', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .start();

    const board = boardView(
      context,
      stateAfter(context, state, { type: 'NextPhase' }, { type: 'StartTurn', investigatorId: bob }),
    );

    expect(board.turn).toBe(bob);
  });

  it('reads the resolution once the scenario has ended', () => {
    const { context, state } = newGame().withLocation(study, blankLocation('study')).start();

    const board = boardView(
      context,
      stateAfter(context, state, { type: 'EndScenario', resolution: resolutionId('r1') }),
    );

    expect(boardView(context, state).ended).toBe(false);
    expect(board).toMatchObject({ ended: true, resolution: resolutionId('r1') });
  });

  it("lists the scenario's resolutions in the guide's order, and none without a scenario", () => {
    const withResolutions = newGame()
      .withLocation(study, blankLocation('study'))
      .withResolutions({
        byId: { [resolutionId('R1')]: [], [resolutionId('R2')]: [], [resolutionId('R3')]: [] },
        none: [],
      })
      .start();
    const bare = newGame().withLocation(study, blankLocation('study')).start();

    expect(boardView(withResolutions.context, withResolutions.state).resolutions).toEqual([
      resolutionId('R1'),
      resolutionId('R2'),
      resolutionId('R3'),
    ]);
    expect(boardView(bare.context, bare.state).resolutions).toEqual([]);
  });
});

describe('investigators', () => {
  it('reads the lasting boosts of their skills, and none while there are none', () => {
    const { context, state } = newGame()
      .withInvestigator(alice, { skills: { willpower: 1, intellect: 2, combat: 3, agility: 4 } })
      .withInvestigator(bob)
      .start();
    const boosted = stateAfter(context, state, {
      type: 'ManualAdjust',
      adjustment: { kind: 'skillBoost', investigatorId: alice, skill: 'combat', delta: 1 },
    });

    const [aliceView, bobView] = boardView(context, boosted).investigators;

    expect(aliceView).toMatchObject({
      boosts: { combat: 1 },
      skillValues: { willpower: 1, intellect: 2, combat: 4, agility: 4 },
    });
    expect(bobView).not.toHaveProperty('boosts');
  });

  it('names the body alice plays in (Body of a Yithian), and none for bob in his own', () => {
    const { context, state } = newGame()
      .withInvestigator(alice, { body: investigatorCode('yithian_body') })
      .withInvestigator(bob)
      .start();

    const [aliceView, bobView] = boardView(context, state).investigators;

    expect(aliceView).toMatchObject({ code: 'alice', body: 'yithian_body' });
    expect(bobView).not.toHaveProperty('body');
  });

  it('reads each investigator with their counters, location and threat area', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, {
        locationId: study,
        health: 7,
        sanity: 6,
        skills: { willpower: 1, intellect: 2, combat: 3, agility: 4 },
        imageSrc: cardImagePath('/bundles/cards/alice.png'),
        tokens: { clue: 2, resource: 5, damage: 3, horror: 1, doom: 2 },
      })
      .withInvestigator(bob)
      .withCard(instanceId('frozen_in_fear'), blankTreachery('frozen_in_fear'), threatAreaOf(alice))
      .withCard(instanceId('lita'), blankAsset('lita'), playAreaOf(alice))
      .start();

    const { investigators } = boardView(context, state);

    expect(investigators).toEqual([
      {
        id: alice,
        code: 'alice',
        name: 'alice',
        status: 'active',
        at: 'study',
        clues: 2,
        resources: 5,
        health: 7,
        damage: 3,
        sanity: 6,
        horror: 1,
        doom: 2,
        skills: { willpower: 1, intellect: 2, combat: 3, agility: 4 },
        skillValues: { willpower: 1, intellect: 2, combat: 3, agility: 4 },
        image: '/bundles/cards/alice.png',
        actions: 3,
        threatArea: ['frozen_in_fear'],
        controls: ['lita'],
      },
      expect.objectContaining({ id: bob, clues: 0 }),
    ]);
    expect(investigators[1]).not.toHaveProperty('at');
    expect(investigators[1]).not.toHaveProperty('threatArea');
    expect(investigators[1]).not.toHaveProperty('controls');
    expect(investigators[1]).not.toHaveProperty('doom');
    expect(investigators[1]).not.toHaveProperty('image');
  });

  it('reads the health and sanity the cards in play give them: sanity 6 with -1 from a treachery in her threat area', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, {
        locationId: study,
        health: 7,
        sanity: 6,
        tokens: { horror: 1 },
      })
      .withCard(
        instanceId('dread'),
        blankTreachery('dread', { modifiers: [{ value: 'sanity', of: 'threatArea', by: -1 }] }),
        threatAreaOf(alice),
      )
      .start();

    expect(boardView(context, state).investigators[0]).toMatchObject({
      health: 7,
      sanity: 5,
      horror: 1,
    });
  });

  it('marks the investigators who have taken their turn this round', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .start();
    const afterAlice = stateAfter(
      context,
      state,
      { type: 'NextPhase' },
      { type: 'StartTurn', investigatorId: alice },
      { type: 'EndTurn', investigatorId: alice },
    );

    const board = boardView(context, afterAlice);

    expect(board.investigator(alice).turnTaken).toBe(true);
    expect(board.investigator(bob)).not.toHaveProperty('turnTaken');
  });

  it('shows the actions an investigator has left', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .start();

    const board = boardView(
      context,
      stateAfter(context, state, { type: 'AdjustActions', investigatorId: alice, delta: -2 }),
    );

    expect(board.investigator(alice).actions).toBe(1);
  });

  it('finds an investigator by id and fails with the board for an unknown one', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .start();
    const board = boardView(context, state);

    expect(board.investigator(alice).id).toBe(alice);
    expect(() => board.investigator(bob)).toThrow(TableError);
    expect(() => board.investigator(bob)).toThrow(/^no investigator with id bob\n/);
  });

  describe('with two investigators', () => {
    const duo = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study });

    it.each([
      { matcher: byId(bob), expected: bob },
      { matcher: bob, expected: bob },
      { matcher: byName('Alice'), expected: alice },
      { matcher: byCode(investigatorCode('bob')), expected: bob },
      { matcher: byAny('bob'), expected: bob },
      { matcher: byAny('ALICE'), expected: alice },
    ])('finds the investigator $expected with $matcher', ({ matcher, expected }) => {
      const { context, state } = duo.start();

      expect(boardView(context, state).investigator(matcher).id).toBe(expected);
    });

    it('fails with the board for a matcher that matches nobody', () => {
      const { context, state } = duo.start();

      expect(() => boardView(context, state).investigator(byAny('zed'))).toThrow(
        /^no investigator with id, code or name "zed"\n/,
      );
    });

    it('fails and lists the ids when several investigators match', () => {
      const { context, state } = newGame()
        .withInvestigator(investigatorId('roland'), { name: 'Roland Banks' })
        .withInvestigator(investigatorId('rita'), { name: 'Rita Young' })
        .withInvestigator(investigatorId('daisy'), { name: 'rita' })
        .start();

      expect(() => boardView(context, state).investigator(byAny('rita'))).toThrow(
        /^2 investigators match with id, code or name "rita"; use one of rita, daisy\n/,
      );
    });
  });

  it.each([
    { field: 'clues' as const, expected: { alice: 2, bob: 0, carol: 1 } },
    { field: 'at' as const, expected: { alice: 'study', bob: 'hallway', carol: undefined } },
    { field: 'actions' as const, expected: { alice: 3, bob: 3, carol: 3 } },
  ])('reads $field of every investigator by id, in seat order', ({ field, expected }) => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withInvestigator(alice, { locationId: study, tokens: { clue: 2 } })
      .withInvestigator(bob, { locationId: hallway })
      .withInvestigator(investigatorId('carol'), { tokens: { clue: 1 } })
      .start();
    const board = boardView(context, state);

    expect(board.perInvestigator(field)).toEqual(expected);
    expect(Object.keys(board.perInvestigator(field))).toEqual(['alice', 'bob', 'carol']);
  });
});

describe('a skill test whose drawn cultist places doom the skull counts', () => {
  /**
   * Alice investigating the study (shroud 2, intellect 3, 1 doom on it) on Standard, with a
   * reference card whose cultist (0) places 1 doom on her location as it comes out and reveals another
   * token, and whose skull is -X, X the doom on her location.
   */
  const aliceInTheStudy = newGame()
    .withDifficulty('standard')
    .withReferenceCard({
      easyStandard: {
        cultist: {
          modifier: 0,
          effectKey: 'cultist',
          revealsAnother: {},
          effects: [{ timing: 'revealed', effects: [placeDoomOn(yourLocation(), 1)] }],
        },
        skull: {
          effectKey: 'skull',
          counted: { kind: 'minusX', x: { kind: 'sum', of: tokensOn(yourLocation(), 'doom') } },
        },
      },
      hardExpert: {},
    })
    .withLocation(study, blankLocation('study', { shroud: 2 }), { revealed: true, doom: 1 })
    .withInvestigator(alice, {
      locationId: study,
      skills: { willpower: 3, intellect: 3, combat: 1, agility: 4 },
    })
    .withChaosBag(['cultist', 'skull'])
    .withTurnOf(alice);
  const { context, state } = aliceInTheStudy.start();
  const investigation = { skill: 'intellect', difficulty: 2, action: 'investigate' } as const;

  it.each<{ order: string; tokens: ChaosToken[] }>([
    { order: 'cultist first', tokens: ['cultist', 'skull'] },
    { order: 'skull first', tokens: ['skull', 'cultist'] },
  ])('makes the skull -2 with the cultist’s doom on the study, $order', ({ tokens }) => {
    const result = boardView(context, state).skillTest(alice, investigation, { tokens }, study);

    expect(result).toMatchObject({ skill: 1, outcome: 'fail' });
  });

  it('suggests the same fail for alice’s pending investigation, the suggestion the play tester answers with', () => {
    const table = PlayTable.start(aliceInTheStudy);
    table.investigate(alice, { result: 'open' });

    const suggestion = suggestSkillTest(table.ctx, table.state, table.state.pending[0]!, {
      tokens: ['cultist', 'skull'],
    });

    expect(suggestion).toMatchObject({ skill: 1, outcome: 'fail' });
  });

  it('leaves the study’s doom at 1 on the board itself', () => {
    const board = boardView(context, state);

    board.skillTest(alice, investigation, { tokens: ['cultist', 'skull'] }, study);

    expect(board.tokensOn(study)).toMatchObject({ doom: 1 });
  });

  it('passes half the draws: the skull alone is -1, after the cultist -2', () => {
    const odds = boardView(context, state).skillTestOdds(alice, investigation, {}, study);

    expect(odds).toEqual({ pass: 1 / 2, fail: 1 / 2, unknown: 0 });
  });
});

describe('a skill test outside any decision', () => {
  const { context, state } = newGame()
    .withLocation(study, blankLocation('study'))
    .withInvestigator(alice, {
      locationId: study,
      skills: { willpower: 3, intellect: 2, combat: 1, agility: 4 },
    })
    .start();

  it.each([
    { input: {}, skill: 3, outcome: 'pass', margin: 0 },
    { input: { modifier: 2 }, skill: 5, outcome: 'pass', margin: 2 },
    { input: { modifier: 1, tokens: ['-2' as const] }, skill: 2, outcome: 'fail', margin: 1 },
    { input: { tokens: ['autoFail' as const] }, skill: 0, outcome: 'fail', margin: 3 },
  ])(
    "takes alice's willpower 3 against 3 with $input to $skill, a $outcome by $margin",
    ({ input, skill, outcome, margin }) => {
      const result = boardView(context, state).skillTest(
        alice,
        { skill: 'willpower', difficulty: 3 },
        input,
      );

      expect(result).toMatchObject({ skill, difficulty: 3, outcome, margin });
    },
  );

  it('doubles the -1 and the odds of alice evading the gaunt, the test being about it', () => {
    const gaunt = instanceId('gaunt');
    const { context: gauntContext, state: gauntState } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, {
        locationId: study,
        skills: { willpower: 3, intellect: 2, combat: 1, agility: 4 },
      })
      .withCard(
        gaunt,
        blankEnemy('gaunt', {
          evade: 3,
          tokenRule: { during: 'evade', effect: { kind: 'doubleNegative' } },
        }),
        engagedWith(alice),
      )
      .withChaosBag(['-1', '0'])
      .start();
    const board = boardView(gauntContext, gauntState);
    const evasion = { skill: 'agility' as const, difficulty: 3, action: 'evade' as const };

    expect(board.skillTest(alice, evasion, { tokens: ['-1'] }, gaunt).skill).toBe(2);
    expect(board.skillTestOdds(alice, evasion, {}, gaunt).pass).toBeCloseTo(1 / 2);
  });

  it("gives the odds of alice's willpower 3 against 3 from the bag, with the players' modifier", () => {
    const { context: bagContext, state: bagState } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, {
        locationId: study,
        skills: { willpower: 3, intellect: 2, combat: 1, agility: 4 },
      })
      .withChaosBag(['0', '-1', '-2', 'elderSign'])
      .start();
    const board = boardView(bagContext, bagState);
    const test = { skill: 'willpower', difficulty: 3 } as const;

    expect(board.skillTestOdds(alice, test)).toEqual({ pass: 1 / 4, fail: 2 / 4, unknown: 1 / 4 });
    expect(board.skillTestOdds(alice, test, { modifier: 1 })).toEqual({
      pass: 2 / 4,
      fail: 1 / 4,
      unknown: 1 / 4,
    });
  });

  it('lists the chaos bag the players draw from', () => {
    const { context: bagContext, state: bagState } = newGame()
      .withChaosBag(['+1', '-1', 'skull', 'autoFail'])
      .start();

    expect(boardView(bagContext, bagState).chaosBag).toEqual(['+1', '-1', 'skull', 'autoFail']);
  });
});

describe('a game in a campaign or standalone', () => {
  it.each([
    {
      game: 'a scenario of a campaign',
      builder: newGame().withCampaign(campaign.createEmptyLog()),
      inCampaign: true,
    },
    { game: 'a standalone game', builder: newGame(), inCampaign: false },
  ])('says whether $game is in a campaign: $inCampaign', ({ builder, inCampaign }) => {
    const { context, state } = builder.start();

    expect(boardView(context, state).inCampaign).toBe(inCampaign);
  });
});

describe('the scenario reference card', () => {
  // Each side lists its tokens out of printed order, so the rows show the card's order.
  const reference = {
    easyStandard: {
      cultist: { modifier: -1, effectKey: 'test.cultist.easyStandard' },
      skull: { effectKey: 'test.skull.easyStandard' },
    },
    hardExpert: {
      tablet: { modifier: -4, effectKey: 'test.tablet.hardExpert' },
      skull: { modifier: -2, effectKey: 'test.skull.hardExpert' },
    },
  };

  it.each([
    {
      difficulty: 'standard',
      side: 'easyStandard',
      rows: [
        { token: 'skull', effectKey: 'test.skull.easyStandard' },
        { token: 'cultist', modifier: -1, effectKey: 'test.cultist.easyStandard' },
      ],
    },
    {
      difficulty: 'expert',
      side: 'hardExpert',
      rows: [
        { token: 'skull', modifier: -2, effectKey: 'test.skull.hardExpert' },
        { token: 'tablet', modifier: -4, effectKey: 'test.tablet.hardExpert' },
      ],
    },
  ] as const)(
    'shows the $side side on $difficulty, its rows in printed order',
    ({ difficulty, side, rows }) => {
      const { context: referenceContext, state: referenceState } = newGame()
        .withReferenceCard(reference, cardCode('test_reference'))
        .withDifficulty(difficulty)
        .start();

      expect(boardView(referenceContext, referenceState).reference).toEqual({
        code: cardCode('test_reference'),
        difficulty,
        side,
        rows,
      });
    },
  );

  it('marks the tablet that deals 1 damage per point failed as reading a fail’s margin, the cultist that hurts unless alice passes by 1 as reading a pass’s, the skull neither', () => {
    const { context: marginContext, state: marginState } = newGame()
      .withReferenceCard({
        easyStandard: {
          skull: { modifier: -1, effectKey: 'skull' },
          cultist: {
            modifier: -2,
            effectKey: 'cultist',
            effects: [{ timing: 'failed', unlessPassedBy: 1, effects: [takeDamage(1)] }],
          },
          tablet: {
            modifier: -2,
            effectKey: 'tablet',
            effects: [{ timing: 'failed', effects: [forEachPoint(takeDamage(1))] }],
          },
        },
        hardExpert: {},
      })
      .withDifficulty('standard')
      .start();

    const rows = boardView(marginContext, marginState).reference?.rows;

    expect(rows?.map(({ token, marginMatters }) => [token, marginMatters])).toEqual([
      ['skull', undefined],
      ['cultist', ['pass']],
      ['tablet', ['fail']],
    ]);
  });

  it('has none on a board without a scenario', () => {
    const { context: bareContext, state: bareState } = newGame().start();

    expect(boardView(bareContext, bareState).reference).toBeUndefined();
  });
});

describe('locations', () => {
  const house = newGame()
    .withLocation(study, blankLocation('study', { clues: fixed(2), shroud: 3 }), { revealed: true })
    .withLocation(hallway, blankLocation('hallway'))
    .withLocation(instanceId('attic'), blankLocation('attic'), { map: mapId('upstairs') })
    .withInvestigator(alice, { locationId: study })
    .withInvestigator(bob, { locationId: study });

  it('reads the locations in map order with what lies on them', () => {
    const { context, state } = house
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), atLocation(study))
      .withCard(instanceId('old_key'), blankAsset('old_key'), atLocation(study))
      .withCard(instanceId('dark_cloud'), blankTreachery('dark_cloud'), attachedTo(study))
      .start();

    const { locations } = boardView(context, state);

    expect(locations).toEqual([
      {
        id: study,
        name: 'study',
        map: mapId('main'),
        revealed: true,
        shroud: 3,
        printedShroud: 3,
        printedClues: { fixed: 2, perInvestigator: 0 },
        clueValue: 2,
        clues: 2,
        investigators: [alice, bob],
        cards: ['ghoul', 'old_key'],
        attachments: ['dark_cloud'],
      },
      { id: hallway, name: 'hallway', map: mapId('main'), revealed: false, clues: 0 },
      {
        id: instanceId('attic'),
        name: 'attic',
        map: mapId('upstairs'),
        revealed: false,
        clues: 0,
      },
    ]);
  });

  it.each([
    ['the attic, its own map', 'attic', mapId('upstairs')],
    ['the rats standing in the attic, its map', 'rats', mapId('upstairs')],
    ['the cloud attached to the attic, its map', 'cloud', mapId('upstairs')],
    ['the ghoul set aside, none', 'ghoul', undefined],
  ])('names the map a card lies on for %s', (_, card, map) => {
    const attic = instanceId('attic');
    const { context, state } = house
      .withCard(instanceId('rats'), blankEnemy('rats'), atLocation(attic))
      .withCard(instanceId('cloud'), blankTreachery('cloud'), attachedTo(attic))
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), { kind: 'setAside' })
      .start();

    expect(boardView(context, state).mapOfCard(instanceId(card))).toBe(map);
  });

  it('counts the facedown cards beneath a location, never naming them', () => {
    const { context, state } = house
      .withCard(
        instanceId('suspect'),
        blankEnemy('suspect'),
        { kind: 'beneath', hostId: study },
        { faceUp: false },
      )
      .start();

    const { locations } = boardView(context, state);

    expect(locations[0]).toMatchObject({ name: 'study', facedownBeneath: 1 });
    expect(locations[0]).not.toHaveProperty('cards');
  });

  describe("the parlor's printed actions", () => {
    const parlor = instanceId('parlor');
    const parlorRevealed = (revealed: boolean) =>
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(
          parlor,
          blankLocation('parlor', { actions: [resignAction(), { free: true, effects: [] }] }),
          { revealed },
        )
        .withInvestigator(alice, { locationId: study })
        .start();

    it('are printed on its revealed side, though alice is in the study and cannot take them', () => {
      const { context, state } = parlorRevealed(true);

      expect(boardView(context, state).location(parlor)).toMatchObject({
        printedActions: [{ designator: 'resign' }, { free: true }],
      });
    });

    it('are not printed on its unrevealed side', () => {
      const { context, state } = parlorRevealed(false);

      expect(boardView(context, state).location(parlor)).not.toHaveProperty('printedActions');
    });
  });

  it("names the exploration deck that the camp's printed Explore action explores", () => {
    const camp = instanceId('camp');
    const { context, state } = newGame()
      .withScenarioDecks([explorationDeck])
      .withLocation(camp, blankLocation('camp', { actions: [exploreAction()] }), {
        revealed: true,
      })
      .start();

    expect(boardView(context, state).location(camp)).toMatchObject({
      printedActions: [{ explores: explorationDeck }],
    });
  });

  describe("the cellar's forced ability", () => {
    const cellar = instanceId('cellar');
    const cellarRevealed = (revealed: boolean) =>
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(
          cellar,
          blankLocation('cellar', {
            abilities: [afterEntering(takeDamage(1)), afterEntering(gainResources(1))],
          }),
          { revealed },
        )
        .withInvestigator(alice, { locationId: study })
        .start();

    it('shows on its revealed side as far as a pill can say it, the resources left to its text', () => {
      const { context, state } = cellarRevealed(true);

      expect(boardView(context, state).location(cellar)).toMatchObject({
        triggers: [
          {
            reaction: false,
            when: { on: 'entered' },
            then: [{ kind: 'wounds', damage: 1, horror: 0 }],
          },
        ],
      });
    });

    it('does not show on its unrevealed side', () => {
      const { context, state } = cellarRevealed(false);

      expect(boardView(context, state).location(cellar)).not.toHaveProperty('triggers');
    });
  });

  describe("the hallway's unrevealed name", () => {
    const hallway = instanceId('hallway');
    const hallwayCard = blankLocation('Hallway', { unrevealedName: 'Hole in the Wall' });
    /** "Hole in the Wall" on its unrevealed side. */
    const hallwayRevealed = (revealed: boolean) =>
      newGame()
        .withLocation(hallway, hallwayCard, {
          revealed,
        })
        .withInvestigator(alice, { locationId: hallway })
        .start();

    it.each([
      { revealed: false, name: 'Hole in the Wall' },
      { revealed: true, name: 'Hallway' },
    ])('is $name while revealed is $revealed', ({ revealed, name }) => {
      const { context, state } = hallwayRevealed(revealed);

      expect(boardView(context, state).location(hallway).name).toBe(name);
    });
  });

  describe("the attic's victory points", () => {
    const attic = instanceId('attic');
    const atticRevealed = (revealed: boolean) =>
      newGame()
        .withLocation(attic, blankLocation('attic', { victory: 1 }), { revealed })
        .withInvestigator(alice, { locationId: attic })
        .start();

    it('are printed on its revealed side', () => {
      const { context, state } = atticRevealed(true);

      expect(boardView(context, state).location(attic)).toMatchObject({ victory: 1 });
    });

    it('are not printed on its unrevealed side', () => {
      const { context, state } = atticRevealed(false);

      expect(boardView(context, state).location(attic)).not.toHaveProperty('victory');
    });
  });

  describe('whether a location with victory is cleared', () => {
    const attic = instanceId('attic');

    it.each([
      { case: 'no clues left', clues: 0, cleared: true },
      { case: 'clues left', clues: 2, cleared: false },
    ])('reads $cleared with $case', ({ clues, cleared }) => {
      const { context, state } = newGame()
        .withLocation(attic, blankLocation('attic', { victory: 1 }), { revealed: true, clues })
        .start();

      expect('cleared' in boardView(context, state).location(attic)).toBe(cleared);
    });

    it('reads a location without victory or vengeance as never cleared', () => {
      const { context, state } = newGame()
        .withLocation(attic, blankLocation('attic'), { revealed: true, clues: 0 })
        .start();

      expect(boardView(context, state).location(attic)).not.toHaveProperty('cleared');
    });
  });

  it.each([
    {
      printed: 'a fixed clue value',
      clues: fixed(3),
      printedClues: { fixed: 3, perInvestigator: 0 },
    },
    {
      printed: 'a clue value per investigator',
      clues: perInvestigator(2),
      printedClues: { fixed: 0, perInvestigator: 2 },
    },
    { printed: 'no clue value', clues: undefined, printedClues: { fixed: 0, perInvestigator: 0 } },
  ])('reads $printed on the revealed side of a location', ({ clues, printedClues }) => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study', clues && { clues }), { revealed: true })
      .start();

    expect(boardView(context, state).location(study)).toMatchObject({ printedClues });
  });

  it('reads a clue value of 2 per investigator as 4 for alice and bob', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study', { clues: perInvestigator(2) }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .start();

    expect(boardView(context, state).location(study)).toMatchObject({ clueValue: 4 });
  });

  it('reads the doom on a location and a shroud that its attachments raise over the printed one', () => {
    const { context, state } = house
      .withLocation(instanceId('cellar'), blankLocation('cellar', { shroud: 2 }), {
        revealed: true,
        doom: 1,
      })
      .withCard(
        instanceId('obscuring_fog'),
        blankTreachery('obscuring_fog', { modifiers: [{ value: 'shroud', of: 'host', by: 2 }] }),
        attachedTo(instanceId('cellar')),
      )
      .start();

    expect(boardView(context, state).location(byName('cellar'))).toMatchObject({
      shroud: 4,
      printedShroud: 2,
      doom: 1,
    });
  });

  it.each([
    { revealed: true, image: '/cards/cellar_revealed.png' },
    { revealed: false, image: '/cards/cellar_unrevealed.png' },
  ])(
    'shows the picture of the side a location shows, revealed: $revealed',
    ({ revealed, image }) => {
      const { context, state } = house
        .withLocation(
          instanceId('cellar'),
          blankLocation('cellar', {
            imageSrc: cardImagePath('/cards/cellar_revealed.png'),
            backImageSrc: cardImagePath('/cards/cellar_unrevealed.png'),
          }),
          { revealed },
        )
        .start();

      expect(boardView(context, state).location(byName('cellar')).image).toBe(image);
    },
  );

  it("shows a location's connection symbol", () => {
    const { context, state } = house
      .withLocation(instanceId('cellar'), blankLocation('cellar', { symbol: 'plus' }))
      .start();

    expect(boardView(context, state).location(byName('cellar')).symbol).toBe('plus');
  });

  it.each([
    { side: 'unrevealed', revealed: false, symbol: 'square' },
    { side: 'revealed', revealed: true, symbol: 'moon' },
  ])(
    "shows the $side side's symbol of a location whose sides print different ones",
    ({ revealed, symbol }) => {
      const quietGlade = blankLocation('quiet_glade', {
        symbol: 'moon',
        unrevealedSymbol: 'square',
      });
      const { context, state } = house
        .withLocation(instanceId('quiet_glade'), quietGlade, { revealed })
        .start();

      expect(boardView(context, state).location(byName('quiet_glade')).symbol).toBe(symbol);
    },
  );

  it('shows an unrevealed location the one symbol both its sides print', () => {
    const { context, state } = house
      .withLocation(instanceId('cellar'), blankLocation('cellar', { symbol: 'plus' }), {
        revealed: false,
      })
      .start();

    expect(boardView(context, state).location(byName('cellar')).symbol).toBe('plus');
  });

  it('leaves out locations that are not on a map', () => {
    const { context, state } = house
      .withCard(instanceId('cellar'), blankLocation('cellar'), { kind: 'setAside' })
      .start();

    const names = boardView(context, state).locations.map((location) => location.name);

    expect(names).toEqual(['study', 'hallway', 'attic']);
  });

  it('reads each map with the layout cells and connections of its locations', () => {
    const attic = instanceId('attic');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } })
      .withLocation(hallway, blankLocation('hallway'))
      .withLocation(attic, blankLocation('attic'), {
        map: mapId('upstairs'),
        at: { column: 2, row: 1 },
      })
      .withConnection(study, hallway)
      .withConnection(hallway, attic, { oneWay: true })
      .start();

    const maps = boardView(context, state).maps.map(({ id, locations, cells, connections }) => ({
      id,
      locations: locations.map((location) => location.name),
      cells,
      connections,
    }));

    expect(maps).toEqual([
      {
        id: mapId('main'),
        locations: ['study', 'hallway'],
        cells: { [study]: { column: 0, row: 0 } },
        connections: [{ from: study, to: hallway, oneWay: false }],
      },
      {
        id: mapId('upstairs'),
        locations: ['attic'],
        cells: { [attic]: { column: 2, row: 1 } },
        connections: [],
      },
    ]);
  });

  it.each([
    { revealed: false, connections: [{ from: study, to: hallway, oneWay: true }] },
    { revealed: true, connections: [{ from: study, to: hallway, oneWay: false }] },
  ])(
    "draws the study's printed connection, both ways once the hallway prints it back: $revealed",
    ({ revealed, connections }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study', { symbol: 'circle', connectsTo: ['square'] }), {
          revealed: true,
        })
        .withLocation(
          hallway,
          blankLocation('hallway', {
            symbol: 'square',
            connectsTo: ['circle'],
            unrevealedConnectsTo: [],
          }),
          { revealed },
        )
        .start();

      expect(boardView(context, state).maps[0]?.connections).toEqual(connections);
    },
  );

  it.each([
    { from: 'study', to: ['hallway'] },
    { from: 'hallway', to: ['study', 'attic'] },
    { from: 'attic', to: [] },
  ])('moves from the $from to $to, the attic only reached one way', ({ from, to }) => {
    const attic = instanceId('attic');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withLocation(attic, blankLocation('attic'))
      .withConnection(study, hallway)
      .withConnection(hallway, attic, { oneWay: true })
      .start();

    expect(boardView(context, state).connectedTo(instanceId(from))).toEqual(to.map(instanceId));
  });

  it('counts alice in the study in play, but not bob, who resigned, nor carol, who is off the map', () => {
    const carol = investigatorId('carol');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study, status: 'resigned' })
      .withInvestigator(carol)
      .start();

    expect(boardView(context, state).investigatorsInPlay.map(({ id }) => id)).toEqual([alice]);
  });

  it('finds alice and bob in the study and nobody in the hallway', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .start();
    const board = boardView(context, state);

    expect(board.investigatorsAt(study).map(({ id }) => id)).toEqual([alice, bob]);
    expect(board.investigatorsAt(hallway)).toEqual([]);
    expect(board.locationOf(bob)).toBe(study);
  });

  it('lists the enemies at each location of a map, the engaged ones at their investigator', () => {
    const { context, state } = house
      .withCard(instanceId('ghoul'), blankEnemy('ghoul', { health: fixed(3) }), atLocation(hallway))
      .withCard(instanceId('rat'), blankEnemy('rat', { health: fixed(1) }), engagedWith(alice))
      .start();

    const [main] = boardView(context, state).maps;

    expect(main?.enemies).toEqual({
      [study]: [{ id: instanceId('rat'), name: 'rat', at: 'study', engagedWith: alice, health: 1 }],
      [hallway]: [{ id: instanceId('ghoul'), name: 'ghoul', at: 'hallway', health: 3 }],
    });
  });

  it('lists the ghoul at the hallway, the rat engaged with alice at the study', () => {
    const { context, state } = house
      .withCard(instanceId('ghoul'), blankEnemy('ghoul', { health: fixed(3) }), atLocation(hallway))
      .withCard(instanceId('rat'), blankEnemy('rat', { health: fixed(1) }), engagedWith(alice))
      .start();
    const board = boardView(context, state);

    expect(board.enemiesAt(hallway).map(({ name }) => name)).toEqual(['ghoul']);
    expect(board.enemiesAt(study).map(({ name }) => name)).toEqual(['rat']);
  });

  it.each([
    { map: 'main', expected: ['study', 'hallway'] },
    { map: 'upstairs', expected: ['attic'] },
    { map: 'cellar', expected: [] },
  ])('lists the locations on the $map map in map order', ({ map, expected }) => {
    const { context, state } = house
      .withCard(instanceId('pantry'), blankLocation('pantry'), { kind: 'setAside' })
      .start();

    expect(boardView(context, state).locationsOn(mapId(map))).toEqual(expected);
  });

  it('turns revealed true once RevealLocation flips the location', () => {
    const { context, state } = house.start();

    const board = boardView(
      context,
      stateAfter(context, state, { type: 'RevealLocation', locationId: hallway }),
    );

    expect(board.location(byName('hallway')).revealed).toBe(true);
    expect(boardView(context, state).location(byName('hallway')).revealed).toBe(false);
  });

  it.each([
    { matcher: byName('study'), found: study },
    { matcher: byName('Study'), found: study },
    { matcher: byId(hallway), found: hallway },
    { matcher: hallway, found: hallway },
    { matcher: byCode(cardCode('hallway')), found: hallway },
    { matcher: byAny('attic'), found: instanceId('attic') },
    { matcher: byAny('HALLWAY'), found: hallway },
  ])('finds the location $found with $matcher', ({ matcher, found }) => {
    const { context, state } = house.start();

    expect(boardView(context, state).location(matcher).id).toBe(found);
  });

  it('fails with the board for a location that is not in play', () => {
    const { context, state } = house
      .withCard(instanceId('cellar'), blankLocation('cellar'), { kind: 'setAside' })
      .start();
    const board = boardView(context, state);

    expect(() => board.location(byName('cellar'))).toThrow(/^no location named "cellar" in play\n/);
    expect(() => board.location(byName('garden'))).toThrow(TableError);
  });

  it('fails and lists the ids when several locations share a name', () => {
    const cellar = blankLocation('cellar');
    const { context, state } = newGame()
      .withLocation(instanceId('cellar_east'), cellar)
      .withLocation(instanceId('cellar_west'), cellar)
      .start();
    const board = boardView(context, state);

    expect(() => board.location(byName('cellar'))).toThrow(TableError);
    expect(() => board.location(byName('cellar'))).toThrow(
      /^2 locations match named "cellar"; use one of cellar_east, cellar_west\n/,
    );
    expect(board.location(byId(instanceId('cellar_west'))).id).toBe('cellar_west');
  });
});

describe('enemies', () => {
  it('reads each enemy in play with where it is and what is on it', () => {
    const ghoul = blankEnemy('ghoul', { health: fixed(4) });
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('lurker'),
        blankEnemy('lurker', { health: fixed(3) }),
        atLocation(hallway),
      )
      .withCard(instanceId('ghoul'), ghoul, engagedWith(alice), {
        tokens: { damage: 2, doom: 1 },
      })
      .withCard(instanceId('set_aside_ghoul'), ghoul, { kind: 'setAside' })
      .start();

    const { enemies } = boardView(context, state);

    expect(enemies).toEqual([
      { name: 'lurker', at: 'hallway', health: 3 },
      { name: 'ghoul', at: 'study', engagedWith: alice, health: 4, damage: 2, doom: 1 },
    ]);
  });

  it("reads an enemy's health for the number of investigators", () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .withCard(
        instanceId('ghoul_priest'),
        blankEnemy('ghoul_priest', { health: perInvestigator(5) }),
        atLocation(study),
      )
      .start();

    const [ghoulPriest] = boardView(context, state).enemies;

    expect(ghoulPriest?.health).toBe(10);
  });

  it('lists the enemies engaged with an investigator', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .withCard(instanceId('lurker'), blankEnemy('lurker'), atLocation(study))
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), engagedWith(alice))
      .withCard(instanceId('rat'), blankEnemy('rat'), engagedWith(bob))
      .start();

    const board = boardView(context, state);

    expect(board.enemiesEngagedWith(alice)).toEqual([
      { id: instanceId('ghoul'), name: 'ghoul', at: 'study', engagedWith: alice, health: 1 },
    ]);
  });

  it("gives an enemy in play its card's picture, for its token", () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('ghoul'),
        blankEnemy('ghoul', { imageSrc: cardImagePath('/cards/ghoul.png') }),
        engagedWith(alice),
      )
      .start();

    expect(boardView(context, state).enemiesEngagedWith(alice)[0]?.image).toBe('/cards/ghoul.png');
  });

  it("reads an enemy's fight and evade as modified where it stands, its card's print and picture", () => {
    const { context, state } = newGame()
      .withLocation(
        study,
        blankLocation('dining_hall', { modifiers: [{ value: 'fight', of: 'enemiesHere', by: 1 }] }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('ghoul'),
        blankEnemy('ghoul', {
          fight: 3,
          evade: 2,
          damage: 1,
          horror: 2,
          imageSrc: cardImagePath('/cards/ghoul.png'),
          traits: [trait('Ghoul')],
          keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Highest [combat]' }],
          victory: 1,
        }),
        engagedWith(alice),
      )
      .start();

    const stats = boardView(context, state).enemyStats(instanceId('ghoul'));

    expect(stats).toEqual({
      image: '/cards/ghoul.png',
      fight: 4,
      evade: 2,
      attack: { damage: 1, horror: 2 },
      traits: ['Ghoul'],
      keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Highest [combat]' }],
      victory: 1,
    });
  });

  it('marks an exhausted enemy', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), engagedWith(alice))
      .start();
    const attacked = stateAfter(
      context,
      state,
      { type: 'NextPhase' },
      { type: 'StartTurn', investigatorId: alice },
      { type: 'EndTurn', investigatorId: alice },
      { type: 'NextPhase' },
      answer('enemyAttack:ghoul:alice', 'attack'),
    );

    const [ghoul] = boardView(context, attacked).enemies;

    expect(ghoul).toMatchObject({ name: 'ghoul', exhausted: true });
  });

  describe('with three rats around', () => {
    const rat = blankEnemy('rat', { health: fixed(1) });
    const ghoul = blankEnemy('ghoul', { health: fixed(3) });
    const rats = newGame()
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .withCard(instanceId('rat_on_alice'), rat, engagedWith(alice))
      .withCard(instanceId('rat_on_bob'), rat, engagedWith(bob))
      .withCard(instanceId('rat_in_hallway'), rat, atLocation(hallway))
      .withCard(instanceId('ghoul'), ghoul, atLocation(study));

    const inHallway = { name: 'rat', at: 'hallway', health: 1 };
    const onAlice = { name: 'rat', at: 'study', engagedWith: alice, health: 1 };
    const ghoulInStudy = { name: 'ghoul', at: 'study', health: 3 };
    const any_rat = byName('rat');

    it.each([
      { selector: byName('ghoul'), found: ghoulInStudy },
      { selector: byName('Ghoul'), found: ghoulInStudy },
      { selector: byAny('rat_in_hallway'), found: inHallway },
      { selector: byAny('GHOUL'), found: ghoulInStudy },
      { selector: byId(instanceId('rat_in_hallway')), found: inHallway },
      { selector: enemyMatching(any_rat, { engagedWith: alice }), found: onAlice },
      {
        selector: enemyMatching(any_rat, { engagedWith: bob }),
        found: { ...onAlice, engagedWith: bob },
      },
      { selector: enemyMatching(any_rat, { at: byName('hallway') }), found: inHallway },
      { selector: enemyMatching(any_rat, { at: byId(hallway) }), found: inHallway },
      { selector: instanceId('rat_in_hallway'), found: inHallway },
      { selector: enemyMatching(instanceId('rat_in_hallway')), found: inHallway },
      { selector: enemyMatching(any_rat, { at: hallway }), found: inHallway },
      { selector: enemyMatching(any_rat, { engagedWith: byName('Alice') }), found: onAlice },
      {
        selector: enemyMatching(any_rat, { engagedWith: alice, at: byName('study') }),
        found: onAlice,
      },
    ])('finds $found with $selector', ({ selector, found }) => {
      const { context, state } = rats.start();

      expect(boardView(context, state).enemy(selector)).toEqual(found);
    });

    it('fails and says how to narrow when several enemies match', () => {
      const { context, state } = rats.start();
      const board = boardView(context, state);

      expect(() => board.enemy(any_rat)).toThrow(
        /^3 enemies match named "rat" \(rat_on_alice, rat_on_bob, rat_in_hallway\); narrow it with enemyMatching\(card, \{ engagedWith, at \}\), or use byId[^\n]*\n/,
      );
    });

    it.each([
      {
        selector: enemyMatching(byName('rat'), { at: byName('study') }),
        hint: 'narrow it with enemyMatching(card, { engagedWith }), or use byId',
      },
      {
        selector: enemyMatching(byName('rat'), { engagedWith: alice, at: byName('study') }),
        hint: 'use byId',
      },
    ])('suggests only the narrowings $selector does not use yet', ({ selector, hint }) => {
      const { context, state } = rats
        .withCard(instanceId('second_rat_on_alice'), rat, engagedWith(alice))
        .start();

      expect(() => boardView(context, state).enemy(selector)).toThrow(`; ${hint}\n`);
    });

    it.each([
      { selector: byName('goblin'), message: 'no enemy in play named "goblin"' },
      {
        selector: enemyMatching(byName('ghoul'), { engagedWith: alice }),
        message: 'no enemy in play named "ghoul" engaged with an investigator with id alice',
      },
      {
        selector: enemyMatching(byName('ghoul'), { at: byName('hallway') }),
        message: 'no enemy in play named "ghoul" at a location named "hallway"',
      },
    ])('fails with the board when $selector matches nothing', ({ selector, message }) => {
      const { context, state } = rats.start();

      expect(() => boardView(context, state).enemy(selector)).toThrow(TableError);
      expect(() => boardView(context, state).enemy(selector)).toThrow(message);
    });

    it('fails when the location of the selector is not in play', () => {
      const { context, state } = rats.start();

      expect(() =>
        boardView(context, state).enemy(enemyMatching(any_rat, { at: byName('cellar') })),
      ).toThrow(/no location named "cellar" in play/);
    });

    it('does not find an enemy outside play', () => {
      const { context, state } = rats
        .withCard(instanceId('stored_goblin'), blankEnemy('goblin'), { kind: 'setAside' })
        .start();

      expect(() => boardView(context, state).enemy(byName('goblin'))).toThrow(TableError);
    });
  });
});

describe('agenda and act', () => {
  it('reads the current agenda with its doom and threshold, the doom in play, and the act with the clues held against its cost', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study, tokens: { clue: 1 } })
      .withInvestigator(bob, { locationId: study, tokens: { clue: 2 } })
      .withAgenda(instanceId('first_agenda'), blankAgenda('first_agenda', fixed(3)))
      .withAct(
        instanceId('first_act'),
        blankAct('first_act', { advance: { kind: 'spendClues', clues: perInvestigator(2) } }),
      )
      .withCard(instanceId('doomed_curse'), blankTreachery('doomed_curse'), threatAreaOf(alice), {
        tokens: { doom: 1 },
      })
      .start();

    const board = boardView(context, stateAfter(context, state, placeDoomOnAgenda(2)));

    expect(board.agenda).toEqual({
      id: instanceId('first_agenda'),
      name: 'first_agenda',
      doom: 2,
      doomCounted: 3,
      threshold: 3,
    });
    expect(board.doomInPlay).toBe(3);
    expect(board.act).toEqual({
      id: instanceId('first_act'),
      name: 'first_act',
      clues: 0,
      advance: { kind: 'spendClues', held: 3, threshold: 4 },
    });
  });

  it('lists the cards beneath the act among the encounter piles, and none once there is no act', () => {
    const firstAct = instanceId('first_act');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withAct(firstAct, blankAct('first_act'))
      .withCard(
        instanceId('questioned_suspect'),
        blankEnemy('questioned_suspect'),
        { kind: 'beneath', hostId: firstAct },
        { faceUp: true },
      )
      .start();
    const actless = newGame().withLocation(study, blankLocation('study')).start();

    expect(boardView(context, state).encounter.beneathAct).toMatchObject([
      { name: 'questioned_suspect' },
    ]);
    expect(boardView(actless.context, actless.state).encounter.beneathAct).toEqual([]);
  });

  it('counts the clues the players put on the act apart from its cost', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withAct(
        instanceId('first_act'),
        blankAct('first_act', { advance: { kind: 'spendClues', clues: fixed(3) } }),
      )
      .start();

    const board = boardView(
      context,
      stateAfter(context, state, {
        type: 'ManualAdjust',
        adjustment: { kind: 'tokens', cardId: instanceId('first_act'), token: 'clue', delta: 2 },
      }),
    );

    expect(board.act).toEqual({
      id: instanceId('first_act'),
      name: 'first_act',
      clues: 2,
      advance: { kind: 'spendClues', held: 0, threshold: 3 },
    });
  });

  it('takes the act threshold from its objective on its own clues', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withAct(
        instanceId('ritual_act'),
        blankAct('ritual_act', {
          advance: { kind: 'cluesOnSelf', clues: perInvestigator(2) },
        }),
      )
      .start();

    expect(boardView(context, state).act).toEqual({
      id: instanceId('ritual_act'),
      name: 'ritual_act',
      clues: 0,
      advance: { kind: 'cluesOnAct', threshold: 2 },
    });
  });

  it('reads an agenda without a doom threshold without one', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withAgenda(instanceId('final_agenda'), blankAgenda('final_agenda', null))
      .start();

    const board = boardView(context, state);

    expect(board.agenda).toEqual({
      id: instanceId('final_agenda'),
      name: 'final_agenda',
      doom: 0,
      doomCounted: 0,
    });
  });

  it('reads one card as act and agenda at once, without the threshold of its front', () => {
    const devourer = instanceId('devourer');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withAgenda(
        devourer,
        blankAgenda('devourer', fixed(3), { abilities: [whenAdvanced(becomeActAndAgenda())] }),
      )
      .withAct(instanceId('first_act'), blankAct('first_act'))
      .start();

    const board = boardView(
      context,
      stateAfter(context, state, { type: 'Advance', deck: 'agenda' }),
    );

    expect(board.agenda).toEqual({ id: devourer, name: 'devourer', doom: 0, doomCounted: 0 });
    expect(board.act).toEqual({ id: devourer, name: 'devourer', clues: 0 });
  });

  it('shows the pictures of the agenda and act fronts', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withAgenda(
        instanceId('first_agenda'),
        blankAgenda('first_agenda', fixed(3), {
          imageSrc: cardImagePath('/cards/first_agenda.png'),
        }),
      )
      .withAct(
        instanceId('first_act'),
        blankAct('first_act', { imageSrc: cardImagePath('/cards/first_act.png') }),
      )
      .start();

    const board = boardView(context, state);

    expect(board.agenda?.image).toBe('/cards/first_agenda.png');
    expect(board.act?.image).toBe('/cards/first_act.png');
  });

  it('has neither on a table without them', () => {
    const { context, state } = newGame().withLocation(study, blankLocation('study')).start();

    const board = boardView(context, state);

    expect(board.agenda).toBeUndefined();
    expect(board.act).toBeUndefined();
  });
});

describe('encounter piles', () => {
  it('shows the Ghoul and Monster traits a deck card prints, for the deck search', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withCard(
        instanceId('ravenous_ghoul'),
        blankEnemy('ravenous_ghoul', { traits: [trait('Ghoul'), trait('Monster')] }),
        { kind: 'encounterDeck' },
      )
      .start();

    expect(boardView(context, state).encounter.deck[0]?.traits).toEqual(['Ghoul', 'Monster']);
  });

  it('counts and lists the deck, the discard pile top first, the set-aside cards, the victory display and the cards next to the agenda deck', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withCard(instanceId('deck_card'), blankTreachery('deck_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('other_deck_card'), blankTreachery('other_deck_card'), {
        kind: 'encounterDeck',
      })
      .withCard(
        instanceId('top_discard'),
        blankTreachery('top_discard', { imageSrc: cardImagePath('/cards/top_discard.png') }),
        { kind: 'encounterDiscard' },
      )
      .withCard(instanceId('lower_discard'), blankEnemy('lower_discard'), {
        kind: 'encounterDiscard',
      })
      .withCard(instanceId('lita'), blankAsset('lita'), { kind: 'setAside' })
      .withCard(instanceId('ghoul_priest'), blankEnemy('ghoul_priest', { victory: 2 }), {
        kind: 'victoryDisplay',
      })
      .withCard(instanceId('tough_crowd'), blankTreachery('tough_crowd'), nextToDeck('agenda'))
      .start();

    expect(boardView(context, state).encounter).toEqual({
      deckCount: 2,
      deck: [
        { id: 'deck_card', code: 'deck_card', name: 'deck_card', type: 'treachery', traits: [] },
        {
          id: 'other_deck_card',
          code: 'other_deck_card',
          name: 'other_deck_card',
          type: 'treachery',
          traits: [],
        },
      ],
      discard: [
        {
          id: 'top_discard',
          code: 'top_discard',
          name: 'top_discard',
          type: 'treachery',
          traits: [],
          image: '/cards/top_discard.png',
        },
        {
          id: 'lower_discard',
          code: 'lower_discard',
          name: 'lower_discard',
          type: 'enemy',
          traits: [],
        },
      ],
      setAside: [{ id: 'lita', code: 'lita', name: 'lita', type: 'asset', traits: [] }],
      explored: [],
      victoryDisplay: [
        {
          id: 'ghoul_priest',
          code: 'ghoul_priest',
          name: 'ghoul_priest',
          type: 'enemy',
          traits: [],
          victory: 2,
        },
      ],
      clearedLocations: [],
      beneathAct: [],
      nextToAct: [],
      nextToAgenda: [
        {
          id: 'tough_crowd',
          code: 'tough_crowd',
          name: 'tough_crowd',
          type: 'treachery',
          traits: [],
        },
      ],
      scenarioDecks: [],
    });
  });

  it('reads empty piles as empty', () => {
    const { context, state } = newGame().withLocation(study, blankLocation('study')).start();

    expect(boardView(context, state).encounter).toEqual({
      deckCount: 0,
      deck: [],
      discard: [],
      setAside: [],
      explored: [],
      victoryDisplay: [],
      clearedLocations: [],
      beneathAct: [],
      nextToAct: [],
      nextToAgenda: [],
      scenarioDecks: [],
    });
  });

  it('says that alice, who explored, stays at the camp while a treachery there lets nobody leave', () => {
    const camp = instanceId('expedition_camp');
    const alice = investigatorId('alice');
    const { context, state } = newGame()
      .withLocation(
        camp,
        blankLocation('expedition_camp', { symbol: 'square', connectsTo: ['circle'] }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(
        instanceId('cave_in'),
        blankTreachery('cave_in', { restrictions: [{ cannot: 'leave', of: 'host' }] }),
        attachedTo(camp),
      )
      .withCard(
        instanceId('river_canyon'),
        blankLocation('river_canyon', { symbol: 'circle' }),
        scenarioDeck(explorationDeck),
      )
      .start();

    const found = stateAfter(context, state, explore(alice, explorationDeck));

    expect(boardView(context, found).encounter.explored).toMatchObject([
      { card: { id: 'river_canyon' }, explorer: 'alice', explorerStays: true },
    ]);
  });

  it('says that the pit alice found has its own text come before her move', () => {
    const camp = instanceId('expedition_camp');
    const alice = investigatorId('alice');
    const { context, state } = newGame()
      .withLocation(
        camp,
        blankLocation('expedition_camp', { symbol: 'square', connectsTo: ['circle'] }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(
        instanceId('snake_pit'),
        blankLocation('snake_pit', { symbol: 'circle', explorerMovesLater: true }),
        scenarioDeck(explorationDeck),
      )
      .start();

    const found = stateAfter(context, state, explore(alice, explorationDeck));

    expect(boardView(context, found).encounter.explored).toMatchObject([
      { card: { id: 'snake_pit' }, explorer: 'alice', explorerMovesLater: true },
    ]);
  });

  it('says that alice chooses between the canyon and the temple she found together', () => {
    const forkedPath = instanceId('forked_path');
    const alice = investigatorId('alice');
    const { context, state } = newGame()
      .withLocation(
        forkedPath,
        blankLocation('forked_path', {
          symbol: 'square',
          connectsTo: ['circle'],
          findsTwoWhile: { kind: 'valueOf', value: tokensOn(self(), 'doom'), max: 0 },
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: forkedPath })
      .withScenarioDecks([explorationDeck])
      .withCard(
        instanceId('canyon'),
        blankLocation('canyon', { symbol: 'circle' }),
        scenarioDeck(explorationDeck),
      )
      .withCard(
        instanceId('temple'),
        blankLocation('temple', { symbol: 'circle' }),
        scenarioDeck(explorationDeck),
      )
      .start();

    const found = stateAfter(context, state, explore(alice, explorationDeck));

    expect(boardView(context, found).encounter.explored).toMatchObject([
      { card: { id: 'canyon' }, explorer: 'alice', explorerChooses: true },
      { card: { id: 'temple' }, explorer: 'alice', explorerChooses: true },
    ]);
  });

  it('lists a location an Explore set aside with its explorer, until the players place it', () => {
    const camp = instanceId('expedition_camp');
    const alice = investigatorId('alice');
    const { context, state } = newGame()
      .withLocation(
        camp,
        blankLocation('expedition_camp', { symbol: 'square', connectsTo: ['circle'] }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('lita'), blankAsset('lita'), { kind: 'setAside' })
      .withCard(
        instanceId('river_canyon'),
        blankLocation('river_canyon', { symbol: 'circle' }),
        scenarioDeck(explorationDeck),
      )
      .start();

    const found = stateAfter(context, state, explore(alice, explorationDeck));
    const placed = stateAfter(
      context,
      found,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect(boardView(context, found).encounter.explored).toEqual([
      {
        card: {
          id: 'river_canyon',
          code: 'river_canyon',
          name: 'river_canyon',
          type: 'location',
          traits: [],
        },
        explorer: 'alice',
      },
    ]);
    expect(boardView(context, placed).encounter.explored).toEqual([]);
  });

  it('lists the decks the scenario declares in its order, an empty one too, then any other deck holding cards', () => {
    const exploration = scenarioDeckName('exploration');
    const unknownPlaces = scenarioDeckName('unknown_places');
    const cultist = scenarioDeckName('cultist');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withScenarioDecks([exploration, unknownPlaces])
      .withCard(instanceId('top_cultist'), blankEnemy('top_cultist'), scenarioDeck(cultist))
      .withCard(instanceId('top_path'), blankLocation('top_path'), scenarioDeck(exploration))
      .withCard(instanceId('lower_path'), blankTreachery('lower_path'), scenarioDeck(exploration))
      .start();

    expect(boardView(context, state).encounter.scenarioDecks).toEqual([
      {
        deck: 'exploration',
        cards: [
          { id: 'top_path', code: 'top_path', name: 'top_path', type: 'location', traits: [] },
          {
            id: 'lower_path',
            code: 'lower_path',
            name: 'lower_path',
            type: 'treachery',
            traits: [],
          },
        ],
      },
      { deck: 'unknown_places', cards: [] },
      {
        deck: 'cultist',
        cards: [
          {
            id: 'top_cultist',
            code: 'top_cultist',
            name: 'top_cultist',
            type: 'enemy',
            traits: [],
          },
        ],
      },
    ]);
  });

  it.each<{ table: string; build: () => GameBuilder; names: string[] | undefined }>([
    { table: 'a scenario without one', build: () => newGame(), names: undefined },
    {
      table: 'a scenario with an empty one',
      build: () => newGame().withPursuitArea(),
      names: [],
    },
    {
      table: 'a scenario without one, Yig moved there',
      build: () => newGame().withCard(instanceId('yig'), blankEnemy('yig'), pursuit),
      names: ['yig'],
    },
  ])('lists the pursuit area for $table: $names', ({ build, names }) => {
    const { context, state } = build().withLocation(study, blankLocation('study')).start();

    expect(boardView(context, state).encounter.pursuit?.map(({ name }) => name)).toEqual(names);
  });

  it.each<{ table: string; build: () => GameBuilder; area: PursuitArea }>([
    {
      table: 'The Depths of Yoth',
      build: () => newGame().withPursuitArea('pursuit'),
      area: 'pursuit',
    },
    {
      table: 'The Pit of Despair',
      build: () => newGame().withPursuitArea('theDepths'),
      area: 'theDepths',
    },
    {
      table: 'a scenario without one, Yig moved there',
      build: () => newGame().withCard(instanceId('yig'), blankEnemy('yig'), pursuit),
      area: 'pursuit',
    },
  ])('names the area for $table: $area', ({ build, area }) => {
    const { context, state } = build().withLocation(study, blankLocation('study')).start();

    expect(boardView(context, state).encounter.pursuitArea).toBe(area);
  });
});

describe('victoryPoints', () => {
  it('counts the victory display and the cleared locations that print victory', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withLocation(instanceId('parlor'), blankLocation('parlor', { victory: 1 }), {
        revealed: true,
        clues: 0,
      })
      .withCard(instanceId('ghoul_priest'), blankEnemy('ghoul_priest', { victory: 2 }), {
        kind: 'victoryDisplay',
      })
      .start();

    expect(boardView(context, state).victoryPoints).toBe(3);
  });

  it('lists the cleared locations beside the victory display, which they join at the end', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study', { victory: 1 }), { revealed: true, clues: 2 })
      .withLocation(instanceId('parlor'), blankLocation('parlor', { victory: 1 }), {
        revealed: true,
        clues: 0,
      })
      .start();

    expect(boardView(context, state).encounter.clearedLocations).toEqual([
      { id: 'parlor', code: 'parlor', name: 'parlor', type: 'location', traits: [], victory: 1 },
    ]);
  });
});

describe('vengeancePoints', () => {
  it('counts the vengeance of the victory display and of a cleared ruin still in play', () => {
    const { context, state } = newGame()
      .withLocation(instanceId('cleared_ruins'), blankLocation('cleared_ruins', { vengeance: 1 }), {
        revealed: true,
        clues: 0,
      })
      .withCard(instanceId('pit_viper'), blankEnemy('pit_viper', { vengeance: 1 }), {
        kind: 'victoryDisplay',
      })
      .withCard(instanceId('serpent'), blankEnemy('serpent', { vengeance: 2 }), {
        kind: 'victoryDisplay',
      })
      .start();

    expect(boardView(context, state).vengeancePoints).toBe(4);
  });
});

describe('the cleared locations’ vengeance', () => {
  it('names the printed vengeance of a cleared ruin, which joins the display at the end', () => {
    const { context, state } = newGame()
      .withLocation(instanceId('cleared_ruins'), blankLocation('cleared_ruins', { vengeance: 1 }), {
        revealed: true,
        clues: 0,
      })
      .start();

    expect(boardView(context, state).encounter.clearedLocations).toEqual([
      {
        id: 'cleared_ruins',
        code: 'cleared_ruins',
        name: 'cleared_ruins',
        type: 'location',
        traits: [],
        vengeance: 1,
      },
    ]);
  });
});

describe('the encounter card being resolved', () => {
  /** Alice in the study; the deck holds a perilous treachery that tests her willpower, then another card. */
  const aliceDraws = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(
          instanceId('crypt_chill'),
          blankTreachery('crypt_chill', {
            keywords: [{ name: 'peril' }],
            abilities: [whenRevealed(skillTest('willpower', 4))],
          }),
          { kind: 'encounterDeck' },
        )
        .withCard(instanceId('next_card'), blankTreachery('next_card'), {
          kind: 'encounterDeck',
        }),
    );

  it('shows the drawn card, whom it was drawn for and its keywords while its revelation test waits', () => {
    const table = aliceDraws();

    table.play({ type: 'DrawCard', investigatorId: alice, from: encounterDeck });

    expect(table.board.resolving).toEqual({
      id: 'crypt_chill',
      code: 'crypt_chill',
      name: 'crypt_chill',
      type: 'treachery',
      traits: [],
      drawnBy: alice,
      keywords: [{ name: 'peril' }],
    });
  });

  it('shows the drawn card beside the test its revelation asks', () => {
    const table = aliceDraws();

    table.play({ type: 'DrawCard', investigatorId: alice, from: encounterDeck });
    table.resolveRevelation(byName('crypt_chill'));

    expect(table.board.decisions).toEqual([
      expect.objectContaining({
        card: {
          id: 'crypt_chill',
          code: 'crypt_chill',
          name: 'crypt_chill',
          type: 'treachery',
          traits: [],
        },
      }),
    ]);
  });

  it('adds surge when the card gained it while resolving', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(
          instanceId('false_lead'),
          blankTreachery('false_lead', {
            abilities: [whenRevealed(gainSurge(), skillTest('intellect', 2))],
          }),
          { kind: 'encounterDeck' },
        )
        .withCard(instanceId('next_card'), blankTreachery('next_card'), {
          kind: 'encounterDeck',
        }),
    );

    table.play({ type: 'DrawCard', investigatorId: alice, from: encounterDeck });
    table.resolveRevelation(byName('false_lead'));

    expect(table.board.resolving?.keywords).toEqual([{ name: 'surge' }]);
  });

  it('shows nothing once the card has resolved', () => {
    const table = aliceDraws();
    table.play({ type: 'DrawCard', investigatorId: alice, from: encounterDeck });
    table.resolveRevelation(byName('crypt_chill'));

    table.answer(byName('crypt_chill'), 'pass');

    expect(table.board.resolving).toBeUndefined();
  });
});

describe('placeOf', () => {
  const placed = instanceId('placed');

  it.each<{ zone: Zone; card: CardStats; place: CardPlaceView }>([
    {
      zone: { kind: 'encounterDiscard' },
      card: blankTreachery('crypt_chill'),
      place: { kind: 'encounterDiscard' },
    },
    {
      zone: threatAreaOf(alice),
      card: blankTreachery('frozen_in_fear'),
      place: { kind: 'threatArea', investigator: alice },
    },
    {
      zone: engagedWith(alice),
      card: blankEnemy('ghoul'),
      place: { kind: 'engaged', investigator: alice },
    },
    {
      zone: playAreaOf(alice),
      card: blankAsset('lita'),
      place: { kind: 'playArea', investigator: alice },
    },
    {
      zone: atLocation(hallway),
      card: blankEnemy('ghoul'),
      place: { kind: 'atLocation', location: cardName('hallway') },
    },
    {
      zone: attachedTo(study),
      card: blankTreachery('obscuring_fog'),
      place: { kind: 'attachedTo', card: cardName('study') },
    },
    {
      zone: nextToDeck('agenda'),
      card: blankTreachery('tough_crowd'),
      place: { kind: 'nextToDeck', deck: 'agenda' },
    },
    {
      zone: scenarioDeck(scenarioDeckName('exploration')),
      card: blankLocation('river_canyon'),
      place: { kind: 'scenarioDeck', deck: scenarioDeckName('exploration') },
    },
    { zone: { kind: 'outOfGame' }, card: blankTreachery('gone'), place: { kind: 'elsewhere' } },
  ])('reads a card in $zone.kind as $place.kind', ({ zone, card, place }) => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withInvestigator(alice, { locationId: study })
      .withCard(placed, card, zone)
      .start();

    expect(boardView(context, state).placeOf(placed)).toEqual(place);
  });
});

describe('decisions and attacks', () => {
  const ghoulOnAlice = newGame()
    .withLocation(study, blankLocation('study', { shroud: 1 }), { revealed: true })
    .withInvestigator(alice, { locationId: study })
    .withCard(
      instanceId('ghoul'),
      blankEnemy('ghoul', { damage: 1, horror: 2 }),
      engagedWith(alice),
    );

  it.each([
    { action: 'investigate', play: { type: 'Investigate', investigatorId: alice } },
    {
      action: 'fight',
      play: { type: 'Fight', investigatorId: alice, enemyId: instanceId('ghoul') },
    },
  ] as const)('reads the $action action a skill test belongs to', ({ action, play }) => {
    const { context, state } = ghoulOnAlice.withTurnOf(alice).start();

    const { decisions } = boardView(context, stateAfter(context, state, play));

    expect(decisions).toEqual([expect.objectContaining({ kind: 'skillTestResult', action })]);
  });

  it('reads an open decision with the card it is about and its default counts', () => {
    const { context, state } = ghoulOnAlice.withTurnOf(alice).start();
    const investigating = stateAfter(context, state, {
      type: 'Investigate',
      investigatorId: alice,
      asAction: true,
    });

    const { decisions } = boardView(context, investigating);

    expect(decisions).toEqual([
      {
        prompt: 'decision.attackOfOpportunity',
        kind: 'confirm',
        about: 'ghoul',
        card: { id: 'ghoul', code: 'ghoul', name: 'ghoul', type: 'enemy', traits: [] },
        for: alice,
        options: ['attack', 'does not provoke'],
        labels: { attack: 'decision.attack', 'does not provoke': 'decision.doesNotProvoke' },
        counts: { attack: { damage: { default: 1, min: 0 }, horror: { default: 2, min: 0 } } },
        assignsWounds: ['attack'],
        provokedBy: { action: 'Investigate', card: 'study' },
      },
    ]);
  });

  it('names the encounter card whose revelation asks a question about no card of its own', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('visions'),
        blankTreachery('visions', {
          abilities: [
            whenRevealed(
              skillTestOfEither(decisionId('visions.skill'), ['willpower', 'agility'], 3),
            ),
          ],
        }),
        { kind: 'encounterDeck' },
      )
      .start();
    const drawn = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('visions'),
    );

    const { decisions } = boardView(context, drawn);

    expect(decisions).toEqual([
      expect.objectContaining({ prompt: 'decision.chooseSkill', about: 'visions' }),
    ]);
  });

  it('fans the next two attacks of opportunity behind the first, the last one alone', () => {
    const { context, state } = ghoulOnAlice
      .withCard(instanceId('rat'), blankEnemy('rat'), engagedWith(alice))
      .withCard(instanceId('cultist'), blankEnemy('cultist'), engagedWith(alice))
      .withCard(instanceId('priest'), blankEnemy('priest'), engagedWith(alice))
      .withTurnOf(alice)
      .start();

    const { decisions } = boardView(
      context,
      stateAfter(context, state, {
        type: 'GainResources',
        investigatorId: alice,
        amount: 1,
        asAction: true,
      }),
    );

    expect(
      decisions.map((decision) => [decision.about, decision.waiting?.map((card) => card.name)]),
    ).toEqual([
      ['ghoul', ['rat', 'cultist']],
      ['rat', ['cultist', 'priest']],
      ['cultist', ['priest']],
      ['priest', undefined],
    ]);
  });

  it.each([
    {
      provoking: { type: 'MoveInvestigator', investigatorId: alice, to: hallway, asAction: true },
      provokedBy: { action: 'MoveInvestigator', card: 'hallway' },
    },
    {
      provoking: {
        type: 'EngageEnemy',
        investigatorId: alice,
        enemyId: instanceId('unengaged_rat'),
        asAction: true,
      },
      provokedBy: { action: 'EngageEnemy', card: 'rat' },
    },
    {
      provoking: { type: 'GainResources', investigatorId: alice, amount: 1, asAction: true },
      provokedBy: { action: 'GainResources' },
    },
    {
      provoking: { type: 'DrawCards', investigatorId: alice, amount: 1, asAction: true },
      provokedBy: { action: 'DrawCards' },
    },
    {
      provoking: { type: 'PlayCard', investigatorId: alice, asAction: true },
      provokedBy: { action: 'PlayCard' },
    },
  ] as const)(
    'names $provokedBy.action as what provoked the attack of opportunity',
    ({ provoking, provokedBy }) => {
      const { context, state } = ghoulOnAlice
        .withLocation(hallway, blankLocation('hallway'), { revealed: true })
        .withConnection(study, hallway)
        .withCard(
          instanceId('unengaged_rat'),
          blankEnemy('rat', { keywords: [{ name: 'aloof' }] }),
          atLocation(study),
        )
        .withTurnOf(alice)
        .start();

      const { decisions } = boardView(context, stateAfter(context, state, provoking));

      expect(decisions).toEqual([expect.objectContaining({ provokedBy })]);
    },
  );

  it('names the card whose action provoked the attack of opportunity', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study', { actions: [{ effects: [takeHorror(1)] }] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), engagedWith(alice))
      .withTurnOf(alice)
      .start();
    const usingTheStudy = stateAfter(context, state, {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: study,
      action: 0,
    });

    const { decisions } = boardView(context, usingTheStudy);

    expect(decisions).toEqual([
      expect.objectContaining({ provokedBy: { action: 'UseCardAction', card: 'study' } }),
    ]);
  });

  it('names no provoking action for a forced attack that is not an attack of opportunity', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('ghoul'),
        blankEnemy('ghoul', { fight: 9, keywords: [{ name: 'retaliate' }] }),
        engagedWith(alice),
      )
      .withTurnOf(alice)
      .start();
    const retaliating = stateAfter(
      context,
      state,
      { type: 'Fight', investigatorId: alice, enemyId: instanceId('ghoul') },
      answer('fight:alice:ghoul', 'fail'),
    );

    const { decisions } = boardView(context, retaliating);

    expect(decisions).toEqual([expect.objectContaining({ prompt: 'decision.retaliate' })]);
    expect(decisions[0]).not.toHaveProperty('provokedBy');
  });

  it('reads no decisions when none is open', () => {
    const { context, state } = ghoulOnAlice.start();

    expect(boardView(context, state).decisions).toEqual([]);
  });

  it('lists the attacks of the enemy phase only while step 3.3 waits for them', () => {
    const { context, state } = ghoulOnAlice.start();
    const afterTurn = stateAfter(
      context,
      state,
      { type: 'NextPhase' },
      { type: 'StartTurn', investigatorId: alice },
      { type: 'EndTurn', investigatorId: alice },
    );

    const enemyPhase = boardView(context, stateAfter(context, afterTurn, { type: 'NextPhase' }));

    expect(enemyPhase).toMatchObject({ phase: 'enemy', step: 'enemiesAttack' });
    expect(enemyPhase.attacksDue).toEqual([{ enemy: 'ghoul', investigator: alice }]);
    expect(boardView(context, afterTurn).attacksDue).toEqual([]);
  });
});

describe("a fail's choice", () => {
  const graveyardTest = (choice: { decider: Decider; kind: 'chooseOption' | 'confirm' }) =>
    skillTestDecision(
      {
        id: decisionId('graveyard'),
        prompt: 'card.graveyard',
        decider: { kind: 'investigator', investigatorId: alice },
        test: { skill: 'willpower', difficulty: 3 },
      },
      {
        onPass: [],
        onFail: [
          {
            type: 'RequestDecision',
            decision: {
              id: decisionId('graveyard_either'),
              kind: choice.kind,
              prompt: 'card.graveyard.either',
              decider: choice.decider,
              options: [
                { id: optionId('horror'), label: 'card.graveyard.horror', commands: [] },
                { id: optionId('rivertown'), label: 'card.graveyard.rivertown', commands: [] },
              ],
            },
          },
        ],
      },
    );

  it.each([
    {
      asked: 'the tested investigator to choose',
      choice: { decider: { kind: 'investigator', investigatorId: alice }, kind: 'chooseOption' },
      followUps: {
        fail: {
          prompt: 'card.graveyard.either',
          options: ['card.graveyard.horror', 'card.graveyard.rivertown'],
        },
      },
    },
    {
      asked: 'the lead investigator to choose',
      choice: { decider: { kind: 'lead' }, kind: 'chooseOption' },
      followUps: undefined,
    },
    {
      asked: 'the tested investigator to confirm',
      choice: { decider: { kind: 'investigator', investigatorId: alice }, kind: 'confirm' },
      followUps: undefined,
    },
  ] as const)(
    'a fail that asks $asked offers it under the fail: $followUps',
    ({ choice, followUps }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .start();

      const { decisions } = boardView(
        context,
        stateAfter(context, state, { type: 'RequestDecision', decision: graveyardTest(choice) }),
      );

      expect(decisions[0]?.followUps).toEqual(followUps);
    },
  );
});

describe('a decision whose options pick locations', () => {
  it('names the location in play each option picks, not an enemy, an investigator or none', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(hallway, blankLocation('hallway'))
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), atLocation(study))
      .start();
    const asked = stateAfter(context, state, {
      type: 'RequestDecision',
      decision: {
        id: decisionId('where_to'),
        kind: 'chooseOption',
        prompt: 'decision.chooseSpawnLocation',
        decider: { kind: 'lead' },
        options: [
          { id: optionId('study'), label: 'Study', target: study, commands: [] },
          { id: optionId('hallway'), label: 'Hallway', target: hallway, commands: [] },
          { id: optionId('ghoul'), label: 'Ghoul', target: instanceId('ghoul'), commands: [] },
          { id: optionId('alice'), label: 'Alice', target: alice, commands: [] },
          { id: optionId('nowhere'), label: 'Nowhere', commands: [] },
        ],
      },
    });

    expect(boardView(context, asked).decisions[0]?.locations).toEqual({
      Study: study,
      Hallway: hallway,
    });
  });
});

describe('a decision with one adjustable amount', () => {
  it('reads the default of the option amount', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .start();
    const asked = stateAfter(context, state, {
      type: 'RequestDecision',
      decision: {
        id: decisionId('discover_clues'),
        kind: 'confirm',
        prompt: 'decision.confirm',
        decider: { kind: 'lead' },
        options: [
          {
            id: optionId('discover'),
            label: 'discover',
            commands: [],
            amounts: { amount: { default: 2, min: 0, max: 3 } },
          },
        ],
      },
    });

    expect(boardView(context, asked).decisions[0]?.counts).toEqual({
      discover: { amount: { default: 2, min: 0, max: 3 } },
    });
  });
});

describe('damage and horror divided from one total', () => {
  it('carries the 3 that the damage and horror alice takes may add up to', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study, health: 5, sanity: 5 })
      .start();
    const asked = stateAfter(context, state, {
      type: 'TakeDividedWounds',
      investigatorId: alice,
      total: 3,
    });

    expect(boardView(context, asked).decisions[0]).toMatchObject({
      counts: { 'take wounds': { damage: { max: 3 }, horror: { max: 3 } } },
      countsAtMost: { 'take wounds': 3 },
    });
  });
});

describe('card actions', () => {
  it('lists the actions the cards offer the investigator, with the card and designator', () => {
    const parley: CardAction = { designator: 'parley', effects: [] };
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study', { actions: [resignAction()] }), {
        revealed: true,
      })
      .withLocation(hallway, blankLocation('hallway', { actions: [resignAction()] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: study })
      .withAgenda(instanceId('agenda'), blankAgenda('agenda', null, { actions: [parley, parley] }))
      .start();

    expect(boardView(context, state).cardActions(alice)).toEqual([
      { cardId: study, card: 'study', action: 0, designator: 'resign' },
      { cardId: instanceId('agenda'), card: 'agenda', action: 0, designator: 'parley', number: 1 },
      { cardId: instanceId('agenda'), card: 'agenda', action: 1, designator: 'parley', number: 2 },
    ]);
  });

  it('finds one card action by its card and index, and none the card does not offer', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study', { actions: [resignAction()] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: study })
      .start();
    const board = boardView(context, state);

    expect(board.cardAction(alice, study, 0)).toMatchObject({ designator: 'resign' });
    expect(board.cardAction(alice, study, 1)).toBeUndefined();
  });

  it.each([
    { printed: 'one plain action', actions: [{ effects: [] }], numbers: [undefined] },
    {
      printed: 'two plain actions and a resign',
      actions: [{ effects: [] }, resignAction(), { effects: [] }],
      numbers: [1, undefined, 2],
    },
  ])(
    'numbers the actions of a kind the study prints more than one of: $printed',
    ({ actions, numbers }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study', { actions }), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .start();

      expect(
        boardView(context, state)
          .cardActions(alice)
          .map(({ number }) => number),
      ).toEqual(numbers);
    },
  );

  it('leaves out the act’s spend-clues advance, which the act shows, and does not number it', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study, tokens: { clue: 2 } })
      .withAct(
        instanceId('first_act'),
        blankAct('first_act', {
          actions: [{ effects: [] }],
          advance: { kind: 'spendClues', clues: fixed(2) },
        }),
      )
      .withTurnOf(alice)
      .start();

    expect(boardView(context, state).cardActions(alice)).toEqual([
      { cardId: instanceId('first_act'), card: 'first_act', action: 0 },
    ]);
  });

  it('names the clues a group cost asks of the investigators, 2 per investigator for two', () => {
    const { context, state } = newGame()
      .withLocation(
        study,
        blankLocation('study', {
          actions: [{ effects: [], cost: { spend: 'groupClues', amount: perInvestigator(2) } }],
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: study, tokens: { clue: 3 } })
      .withInvestigator(bob, { locationId: study, tokens: { clue: 1 } })
      .start();

    expect(boardView(context, state).cardActions(alice)).toEqual([
      { cardId: study, card: 'study', action: 0, groupClues: 4 },
    ]);
  });

  it('names the clue the taker spends on an action that costs alice 1 clue', () => {
    const { context, state } = newGame()
      .withLocation(
        study,
        blankLocation('study', { actions: [{ effects: [], cost: { spend: 'clues', amount: 1 } }] }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: study, tokens: { clue: 2 } })
      .start();

    expect(boardView(context, state).cardActions(alice)).toEqual([
      { cardId: study, card: 'study', action: 0, clues: 1 },
    ]);
  });

  it('keeps the number of the second plain action once the first is used up', () => {
    const { context, state } = newGame()
      .withLocation(
        study,
        blankLocation('study', {
          actions: [{ limit: { per: 'game' }, effects: [] }, { effects: [] }],
        }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: study })
      .withTurnOf(alice)
      .start();
    const afterTheFirst = stateAfter(context, state, {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: study,
      action: 0,
    });

    expect(boardView(context, afterTheFirst).cardActions(alice)).toEqual([
      { cardId: study, card: 'study', action: 1, number: 2 },
    ]);
  });
});

describe('enemy actions', () => {
  const ghoul = instanceId('ghoul');
  /** Alice and Bob in the Study, the Hallway next door, and the ghoul (`card`) at `zone`. */
  const studyWith = (card: CardStats, zone: Zone) =>
    newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(hallway, blankLocation('hallway'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .withCard(ghoul, card, zone)
      .start();

  it.each([
    {
      name: 'fights and evades an enemy engaged with them',
      card: blankEnemy('ghoul'),
      zone: engagedWith(alice),
      expected: ['fight', 'evade'],
    },
    {
      name: 'fights and engages an enemy engaged with someone else there, but cannot evade it',
      card: blankEnemy('ghoul'),
      zone: engagedWith(bob),
      expected: ['fight', 'engage'],
    },
    {
      name: 'only engages an unengaged aloof enemy there',
      card: blankEnemy('aloof_ghoul', { keywords: [{ name: 'aloof' }] }),
      zone: atLocation(study),
      expected: ['engage'],
    },
    {
      name: 'fights and evades a massive enemy there but cannot engage it',
      card: blankEnemy('massive_ghoul', { keywords: [{ name: 'massive' }] }),
      zone: atLocation(study),
      expected: ['fight', 'evade'],
    },
    {
      name: 'does nothing to an enemy at another location',
      card: blankEnemy('aloof_ghoul', { keywords: [{ name: 'aloof' }] }),
      zone: atLocation(hallway),
      expected: [],
    },
  ])('$name', ({ card, zone, expected }) => {
    const { context, state } = studyWith(card, zone);

    expect(boardView(context, state).enemyActions(alice, ghoul)).toEqual(expected);
  });

  it.each([
    {
      name: 'only alice can evade a ready ghoul engaged with her; only bob can be engaged',
      card: blankEnemy('ghoul'),
      zone: engagedWith(alice),
      exhausted: false,
      expected: { evade: [alice], engage: [bob], swap: [] },
    },
    {
      name: 'only alice can evade an exhausted ghoul engaged with her',
      card: blankEnemy('ghoul'),
      zone: engagedWith(alice),
      exhausted: true,
      expected: { evade: [alice], engage: [bob], swap: [] },
    },
    {
      name: 'nobody can evade an exhausted aloof ghoul, but both can be engaged',
      card: blankEnemy('aloof_ghoul', { keywords: [{ name: 'aloof' }] }),
      zone: atLocation(study),
      exhausted: true,
      expected: { evade: [], engage: [alice, bob], swap: [] },
    },
    {
      name: 'nobody can be engaged by a massive ghoul, which both can evade',
      card: blankEnemy('massive_ghoul', { keywords: [{ name: 'massive' }] }),
      zone: atLocation(study),
      exhausted: false,
      expected: { evade: [alice, bob], engage: [], swap: [] },
    },
    {
      name: 'nobody in the study reaches a ghoul in the hallway, but both can swap places with it',
      card: blankEnemy('ghoul'),
      zone: atLocation(hallway),
      exhausted: false,
      expected: { evade: [], engage: [], swap: [alice, bob] },
    },
    {
      name: 'nobody can swap places with an Elite ghoul in the hallway',
      card: blankEnemy('elite_ghoul', { traits: [trait('Elite')] }),
      zone: atLocation(hallway),
      exhausted: false,
      expected: { evade: [], engage: [], swap: [] },
    },
  ])('card effects: $name', ({ card, zone, exhausted, expected }) => {
    const { context, state } = studyWith(card, zone);
    const now = exhausted
      ? stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul })
      : state;

    expect(boardView(context, now).enemyCardEffects(ghoul)).toEqual(expected);
  });
});

describe('TableError', () => {
  it('ends its message with the board', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .start();

    expect(() => boardView(context, state).investigator(bob)).toThrow(
      /^no investigator with id bob\nRound 0, setup phase/,
    );
  });
});

describe('namesIn', () => {
  it('lists the names of the cards in a zone, top first', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withCard(instanceId('top_card'), blankTreachery('top_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('second_card'), blankTreachery('second_card'), { kind: 'encounterDeck' })
      .start();
    const board = boardView(context, state);

    expect(board.namesIn({ kind: 'encounterDeck' })).toEqual(['top_card', 'second_card']);
    expect(board.namesIn({ kind: 'encounterDiscard' })).toEqual([]);
  });
});

describe('cardCodes', () => {
  it('lists each card in the game once, in play, in the encounter deck and set aside', () => {
    const ghoul = blankEnemy('ghoul');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withCard(instanceId('first_ghoul'), ghoul, { kind: 'encounterDeck' })
      .withCard(instanceId('second_ghoul'), ghoul, { kind: 'encounterDeck' })
      .withCard(instanceId('set_aside_priest'), blankEnemy('priest'), { kind: 'setAside' })
      .start();

    const codes = boardView(context, state).cardCodes;

    expect(codes).toEqual([cardCode('study'), cardCode('ghoul'), cardCode('priest')]);
  });
});

describe('cardsIn', () => {
  it('gives each card in a zone its id, code, name, type, traits and pictures, top first', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('two_sided_curse'),
        blankTreachery('two_sided_curse', {
          traits: [trait('Curse')],
          imageSrc: cardImagePath('/cards/curse_front.png'),
          backImageSrc: cardImagePath('/cards/curse_back.png'),
        }),
        { kind: 'threatArea', investigatorId: alice },
      )
      .withCard(instanceId('plain_terror'), blankTreachery('plain_terror'), {
        kind: 'threatArea',
        investigatorId: alice,
      })
      .start();

    const cards = boardView(context, state).cardsIn({ kind: 'threatArea', investigatorId: alice });

    expect(cards).toEqual([
      {
        id: instanceId('two_sided_curse'),
        code: 'two_sided_curse',
        name: 'two_sided_curse',
        type: 'treachery',
        traits: ['Curse'],
        image: '/cards/curse_front.png',
        backImage: '/cards/curse_back.png',
      },
      {
        id: instanceId('plain_terror'),
        code: 'plain_terror',
        name: 'plain_terror',
        type: 'treachery',
        traits: [],
      },
    ]);
  });
});

describe('cardsLyingAt', () => {
  it('lists the story assets at a location, not the cards attached to it, its enemies or vehicles', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('locked_door'), blankTreachery('locked_door'), attachedTo(study))
      .withCard(instanceId('bystander'), blankAsset('bystander'), atLocation(study))
      .withCard(instanceId('lurker'), blankEnemy('lurker'), atLocation(study))
      .withCard(instanceId('car'), blankAsset('car', { vehicle: {} }), atLocation(study))
      .start();

    const cards = boardView(context, state).cardsLyingAt(study);

    expect(cards.map((card) => card.id)).toEqual([instanceId('bystander')]);
  });
});

describe('cardFace', () => {
  it('reads one card by its id: an enemy with its traits and picture', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('ghoul'),
        blankEnemy('ghoul', {
          traits: [trait('Ghoul')],
          imageSrc: cardImagePath('/cards/ghoul.png'),
        }),
        engagedWith(alice),
      )
      .start();

    expect(boardView(context, state).cardFace(instanceId('ghoul'))).toEqual({
      id: instanceId('ghoul'),
      code: 'ghoul',
      name: 'ghoul',
      type: 'enemy',
      traits: ['Ghoul'],
      image: '/cards/ghoul.png',
    });
  });

  it("names the card an act is printed with on its back, with that card's name and type", () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCardData(blankAsset('harlan_earnstone'))
      .withAct(
        instanceId('harlan_is_in_danger'),
        blankAct('harlan_is_in_danger', { reverseCard: cardCode('harlan_earnstone') }),
      )
      .start();

    const act = boardView(context, state).cardFace(instanceId('harlan_is_in_danger'));

    expect(act.reverseCard).toEqual({
      code: 'harlan_earnstone',
      name: 'harlan_earnstone',
      type: 'asset',
    });
  });

  it("names only the code of the card on an act's back that the game's card data lacks", () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withAct(
        instanceId('missing_persons'),
        blankAct('missing_persons', { reverseCard: cardCode('police_station') }),
      )
      .start();

    const act = boardView(context, state).cardFace(instanceId('missing_persons'));

    expect(act.reverseCard).toEqual({ code: 'police_station' });
  });
});

describe('hostChanges', () => {
  it.each([
    {
      card: 'obscuring_fog',
      modifiers: [{ value: 'shroud', of: 'host', by: 2 }],
      hostChanges: [{ kind: 'value', value: 'shroud', by: 2 }],
    },
    {
      card: 'arcane_lock',
      modifiers: [{ value: 'actionCost', of: 'host', actions: ['enter', 'leave'], by: 1 }],
      hostChanges: [{ kind: 'actionCost', actions: ['enter', 'leave'], by: 1 }],
    },
  ] as const)(
    'says what $card attached to the study changes on it',
    ({ card, modifiers, hostChanges }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study', { shroud: 2 }), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(instanceId(card), blankTreachery(card, { modifiers }), attachedTo(study))
        .start();

      expect(boardView(context, state).cardFace(instanceId(card)).hostChanges).toEqual(hostChanges);
    },
  );

  it.each([
    {
      card: 'locked_door',
      restrictions: [{ cannot: 'investigate', of: 'host' }],
      hostChanges: [{ kind: 'cannot', cannot: 'investigate' }],
    },
    {
      card: 'barricade',
      restrictions: [{ cannot: 'enemiesMoveInto', of: 'host', exceptTraits: [trait('Elite')] }],
      hostChanges: [{ kind: 'cannot', cannot: 'enemiesMoveInto', exceptTraits: ['Elite'] }],
    },
  ] as const)(
    'says what $card attached to the study forbids there',
    ({ card, restrictions, hostChanges }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(instanceId(card), blankTreachery(card, { restrictions }), attachedTo(study))
        .start();

      expect(boardView(context, state).cardFace(instanceId(card)).hostChanges).toEqual(hostChanges);
    },
  );

  it.each([
    {
      enemy: 'ghoul',
      traits: [trait('Ghoul')],
      hostChanges: [{ kind: 'cannot', cannot: 'ready' }],
    },
    { enemy: 'ghoul_priest', traits: [trait('Elite')], hostChanges: undefined },
  ])(
    'says handcuffs keep the non-Elite $enemy from readying, and spare an Elite one',
    ({ enemy, traits, hostChanges }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(instanceId(enemy), blankEnemy(enemy, { traits }), engagedWith(alice))
        .withCard(
          instanceId('handcuffs'),
          blankAsset('handcuffs', {
            restrictions: [{ cannot: 'ready', of: 'host', exceptTraits: [trait('Elite')] }],
          }),
          attachedTo(instanceId(enemy)),
        )
        .start();

      expect(boardView(context, state).cardFace(instanceId('handcuffs')).hostChanges).toEqual(
        hostChanges,
      );
    },
  );

  it('shows nothing a blank Locked Door forbids, since a blank text box has no abilities', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(
          instanceId('locked_door'),
          blankTreachery('locked_door', { restrictions: [{ cannot: 'investigate', of: 'host' }] }),
          attachedTo(study),
        )
        .withTurnOf(alice),
    );

    table.play(blankUntilTurnEnds(instanceId('locked_door')));

    expect(table.board.cardFace(instanceId('locked_door')).hostChanges).toBeUndefined();
  });

  it.each([
    { fireInTheStudy: true, hostChanges: [{ kind: 'cannot', cannot: 'damaged' }] },
    { fireInTheStudy: false, hostChanges: undefined },
  ])(
    'shows the fireproof charm keeping the ghoul from damage only at a burning location, fire: $fireInTheStudy',
    ({ fireInTheStudy, hostChanges }) => {
      const game = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(instanceId('ghoul'), blankEnemy('ghoul'), atLocation(study))
        .withCard(
          instanceId('fireproof_charm'),
          blankTreachery('fireproof_charm', {
            restrictions: [
              { cannot: 'damaged', of: 'host', atLocationWith: { code: cardCode('fire') } },
            ],
          }),
          attachedTo(instanceId('ghoul')),
        );
      const { context, state } = (
        fireInTheStudy
          ? game.withCard(instanceId('fire'), blankTreachery('fire'), attachedTo(study))
          : game
      ).start();

      expect(boardView(context, state).cardFace(instanceId('fireproof_charm')).hostChanges).toEqual(
        hostChanges,
      );
    },
  );

  it('says what the fog does after its location is investigated, after its shroud', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('obscuring_fog'),
        blankTreachery('obscuring_fog', {
          modifiers: [{ value: 'shroud', of: 'host', by: 2 }],
          abilities: [
            whenRevealed(attachToLocation()),
            afterTest('investigate', 'pass', discardSelf()),
          ],
        }),
        attachedTo(study),
      )
      .start();

    expect(boardView(context, state).cardFace(instanceId('obscuring_fog')).hostChanges).toEqual([
      { kind: 'value', value: 'shroud', by: 2 },
      {
        kind: 'trigger',
        reaction: false,
        when: { on: 'tested', action: 'investigate', outcome: 'pass' },
        then: [{ kind: 'discardSelf' }],
      },
    ]);
  });

  it('shows no trigger for a blank fog, since a blank text box has no abilities', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(
          instanceId('obscuring_fog'),
          blankTreachery('obscuring_fog', {
            abilities: [afterTest('investigate', 'pass', discardSelf())],
          }),
          attachedTo(study),
        )
        .withTurnOf(alice),
    );

    table.play(blankUntilTurnEnds(instanceId('obscuring_fog')));

    expect(table.board.cardFace(instanceId('obscuring_fog')).hostChanges).toBeUndefined();
  });

  it('says what a card attached to an enemy changes on its fight', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('ghoul'), blankEnemy('ghoul', { fight: 2 }), engagedWith(alice))
      .withCard(
        instanceId('hardened_hide'),
        blankTreachery('hardened_hide', { modifiers: [{ value: 'fight', of: 'host', by: 1 }] }),
        attachedTo(instanceId('ghoul')),
      )
      .start();

    expect(boardView(context, state).cardFace(instanceId('hardened_hide')).hostChanges).toEqual([
      { kind: 'value', value: 'fight', by: 1 },
    ]);
  });

  it('leaves them out for an attached card that changes nothing and for one in a threat area', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('plain_omen'), blankTreachery('plain_omen'), attachedTo(study))
      .withCard(
        instanceId('weakening_curse'),
        blankTreachery('weakening_curse', {
          modifiers: [{ value: 'willpower', of: 'threatArea', by: -1 }],
        }),
        threatAreaOf(alice),
      )
      .start();
    const board = boardView(context, state);

    expect(board.cardFace(instanceId('plain_omen')).hostChanges).toBeUndefined();
    expect(board.cardFace(instanceId('weakening_curse')).hostChanges).toBeUndefined();
  });
});

describe('tokensOn', () => {
  it('gives every kind of token on a card, leaving out the kinds it has none of', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('fanatic'), blankEnemy('fanatic'), engagedWith(alice), {
        tokens: { clue: 2, horror: 1, doom: 0 },
      })
      .start();

    expect(boardView(context, state).tokensOn(instanceId('fanatic'))).toEqual({
      clue: 2,
      horror: 1,
    });
  });

  it('gives the location and the enemy views the kinds they have no field for, as otherTokens', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { clues: 1 })
      .withInvestigator(alice, { locationId: study })
      .withCard(instanceId('fanatic'), blankEnemy('fanatic'), engagedWith(alice), {
        tokens: { clue: 2, damage: 1 },
      })
      .start();
    const board = boardView(context, state);

    expect(board.location(byName('study')).otherTokens).toBeUndefined();
    expect(board.enemy(byName('fanatic'))).toMatchObject({ damage: 1, otherTokens: { clue: 2 } });
  });
});

describe('breaches', () => {
  it('lists breaches on a location among its other tokens, apart from resources', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true, clues: 1 })
      .withInvestigator(alice, { locationId: study })
      .start();
    const breached = stateAfter(context, state, placeTokens(study, 'breach', 2));

    const board = boardView(context, breached);
    expect([board.location(byName('study')).otherTokens, board.tokensOn(study)]).toEqual([
      { breach: 2 },
      { clue: 1, breach: 2 },
    ]);
  });

  it.each<{ scenario: string; tokens: readonly ScenarioTokenKind[] }>([
    { scenario: 'In the Clutches of Chaos', tokens: ['breach'] },
    { scenario: 'a scenario without its own tokens', tokens: [] },
  ])('names the token kinds of $scenario', ({ tokens }) => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withScenarioTokens(tokens)
      .start();

    expect(boardView(context, state).scenarioTokens).toEqual(tokens);
  });
});

describe('encounter sets', () => {
  const rats = encounterSetCode('rats');

  it('names the encounter set of a location, an enemy and a treachery, for their medallions', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study', { encounterCode: rats }))
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('swarm_of_rats'),
        blankEnemy('swarm_of_rats', { encounterCode: rats }),
        engagedWith(alice),
      )
      .withCard(
        instanceId('rat_bite'),
        blankTreachery('rat_bite', { encounterCode: rats }),
        threatAreaOf(alice),
      )
      .start();
    const board = boardView(context, state);

    expect(board.location(byName('study')).encounterSet).toBe('rats');
    expect(board.enemyStats(instanceId('swarm_of_rats')).encounterSet).toBe('rats');
    expect(board.cardsIn({ kind: 'threatArea', investigatorId: alice })[0]?.encounterSet).toBe(
      'rats',
    );
  });

  it('names the scenario set on the agenda, the act and the reference card, for their set marks', () => {
    const theGathering = encounterSetCode('torch');
    const { context, state } = newGame()
      .withAgenda(
        instanceId('whats_going_on'),
        blankAgenda('whats_going_on', fixed(3), { encounterCode: theGathering }),
      )
      .withAct(instanceId('trapped'), blankAct('trapped', { encounterCode: theGathering }))
      .withReferenceCard({ easyStandard: {}, hardExpert: {} })
      .start();
    const board = boardView(context, state);

    expect(board.agenda?.encounterSet).toBe('torch');
    expect(board.act?.encounterSet).toBe('torch');
    expect(board.reference?.encounterSet).toBe('torch');
  });

  it('names none for a card outside every encounter set', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .start();

    expect(boardView(context, state).location(byName('study')).encounterSet).toBeUndefined();
  });
});

describe('clue payers', () => {
  /** An enemy that forbids the investigator engaged with it to spend clues, like The Masked Hunter. */
  const hunterCard = blankEnemy('hunter', {
    restrictions: [{ cannot: ['spend'], what: 'clues', of: 'threatArea' }],
  });

  it.each([
    {
      first: alice,
      required: 3,
      pays: { alice: 2, bob: 1 },
      when: 'alice pays all her 2 first, bob the 1 left',
    },
    {
      first: bob,
      required: 3,
      pays: { alice: 0, bob: 3 },
      when: 'bob, taking the action, pays all 3 of his own',
    },
  ])('lists both with their clues and the split: $when', ({ first, required, pays }) => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study, tokens: { clue: 2 } })
      .withInvestigator(bob, { locationId: study, tokens: { clue: 4 } })
      .start();

    expect(boardView(context, state).cluePayers(first, required)).toEqual([
      { id: alice, name: 'alice', clues: 2, pays: pays.alice },
      { id: bob, name: 'bob', clues: 4, pays: pays.bob },
    ]);
  });

  it('gives a payer the picture of their investigator card, so the dialog can show their art', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, {
        locationId: study,
        imageSrc: cardImagePath('/bundles/cards/alice.png'),
        tokens: { clue: 2 },
      })
      .withInvestigator(bob, { locationId: study, tokens: { clue: 4 } })
      .start();

    expect(boardView(context, state).cluePayers(alice, 3)[0]).toEqual({
      id: alice,
      name: 'alice',
      image: '/bundles/cards/alice.png',
      clues: 2,
      pays: 2,
    });
  });

  it('leaves out alice while the hunter engaged with her forbids her to spend clues', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study, tokens: { clue: 2 } })
      .withInvestigator(bob, { locationId: study, tokens: { clue: 4 } })
      .withCard(instanceId('hunter'), hunterCard, engagedWith(alice))
      .start();

    expect(boardView(context, state).cluePayers(alice, 2)).toEqual([
      { id: bob, name: 'bob', clues: 4, pays: 2 },
    ]);
  });
});

describe('pictures', () => {
  it('lists both sides of every card in the game, set-aside ones too, and each investigator, once', () => {
    const study = instanceId('study');
    const ghoul = blankEnemy('ghoul', { imageSrc: cardImagePath('/cards/ghoul.png') });
    const { context, state } = newGame()
      .withLocation(
        study,
        blankLocation('study', {
          imageSrc: cardImagePath('/cards/study.png'),
          backImageSrc: cardImagePath('/cards/study_back.png'),
        }),
      )
      .withCard(instanceId('ghoul_one'), ghoul, { kind: 'setAside' })
      .withCard(instanceId('ghoul_two'), ghoul, { kind: 'setAside' })
      .withInvestigator(investigatorId('roland'), {
        locationId: study,
        imageSrc: cardImagePath('/cards/roland.png'),
      })
      .start();

    expect(boardView(context, state).pictures).toEqual([
      '/cards/study.png',
      '/cards/study_back.png',
      '/cards/ghoul.png',
      '/cards/roland.png',
    ]);
  });
});
