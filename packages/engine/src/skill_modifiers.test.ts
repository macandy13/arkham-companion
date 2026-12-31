import { describe, expect, it } from 'vitest';
import {
  CommandRejected,
  blankAct,
  blankAsset,
  blankAgenda,
  blankEnemy,
  blankLocation,
  beneath,
  blankTreachery,
  boardView,
  decisionId,
  eachEnemy,
  eachInPlay,
  eachInZone,
  encounterDeck,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  sealChaosToken,
  skillTest,
  whenRevealed,
  newGame,
  playAreaOf,
  threatAreaOf,
  revealsAnotherToken,
  skillTestDecision,
  skillTestOdds,
  skillTestSuggestion,
  statOf,
  suggestSkillTest,
  thereAre,
  tokenModifier,
  tokensOn,
  trait,
  you,
  yourLocation,
  type ChaosToken,
  type Command,
  type CountedToken,
  type Difficulty,
  type InstanceId,
  type InvestigatorId,
  type ScenarioReference,
  type SkillName,
  type SkillTestContext,
  type SkillTestInput,
} from './index';
import { rejectionFrom, resolveRevelation, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const study = instanceId('study');
const ghoul = instanceId('ghoul');

/** The study: shroud 3, 2 clues. */
const studyCard = blankLocation('study', { name: 'Study', shroud: 3, clues: fixed(2) });
/** A Ghoul enemy with fight 4. */
const ghoulCard = blankEnemy('ghoul', { name: 'Ghoul', fight: 4, traits: [trait('Ghoul')] });

/** Alice (willpower 2, intellect 4, combat 3, agility 1) in the unrevealed study. */
const aliceInStudy = newGame()
  .withLocation(study, studyCard)
  .withInvestigator(alice, {
    locationId: study,
    skills: { willpower: 2, intellect: 4, combat: 3, agility: 1 },
  });

/** Alice investigating the study: intellect 4 against shroud 3. */
const investigateStudy: SkillTestContext = {
  investigatorId: alice,
  skill: 'intellect',
  difficulty: 3,
  locationId: study,
};

describe('skillTestSuggestion: cards in play that change the tested skill', () => {
  const dread = instanceId('dread');
  /** A treachery in alice's threat area: "You get -1 [intellect]". */
  const dreadCard = blankTreachery('dread', {
    modifiers: [{ value: 'intellect', of: 'threatArea', by: -1 }],
  });

  it('adds a step for the treachery in her threat area: intellect 4 - 1 = 3', () => {
    const { context, state } = aliceInStudy.withCard(dread, dreadCard, threatAreaOf(alice)).start();

    const suggestion = skillTestSuggestion(context, state, investigateStudy);

    expect(suggestion.trace.filter((step) => step.target === 'skill')).toEqual([
      { target: 'skill', source: { kind: 'baseSkill' }, change: 4, total: 4 },
      { target: 'skill', source: { kind: 'card', cardId: dread }, change: -1, total: 3 },
    ]);
    expect(suggestion.skill).toBe(3);
  });

  it('leaves out a treachery that changes another skill: no card step in her combat test', () => {
    const { context, state } = aliceInStudy.withCard(dread, dreadCard, threatAreaOf(alice)).start();

    const suggestion = skillTestSuggestion(context, state, {
      ...investigateStudy,
      skill: 'combat',
    });

    expect(suggestion.trace.filter((step) => step.source.kind === 'card')).toEqual([]);
  });
});

describe('skillTestSuggestion: an ally that raises the skill value of an investigation of an Ancient location', () => {
  const guide = instanceId('guide');
  const temple = instanceId('temple');
  /** Like Alejandro Vela: "You get +1 skill value while investigating an [[Ancient]] location." */
  const guideCard = blankAsset('guide', {
    modifiers: [
      {
        value: 'testedSkill',
        of: 'controller',
        investigating: { trait: trait('Ancient') },
        by: 1,
      },
    ],
  });
  /** Alice, who controls the guide, and bob in the Ancient temple, the study next to it. */
  const { context, state } = aliceInStudy
    .withLocation(temple, blankLocation('temple', { traits: [trait('Ancient')] }), {
      revealed: true,
    })
    .withInvestigator(bob, {
      locationId: temple,
      skills: { willpower: 2, intellect: 4, combat: 3, agility: 1 },
    })
    .withCard(guide, guideCard, playAreaOf(alice))
    .start();
  const investigateTemple: SkillTestContext = {
    ...investigateStudy,
    action: 'investigate',
    subject: temple,
    locationId: temple,
  };

  it.each<{ test: string; context: SkillTestContext; skill: number }>([
    { test: 'alice’s intellect at the temple', context: investigateTemple, skill: 5 },
    {
      test: 'alice’s willpower at the temple, for a card that investigates with it',
      context: { ...investigateTemple, skill: 'willpower' },
      skill: 3,
    },
    {
      test: 'alice’s intellect at the study, not Ancient',
      context: { ...investigateTemple, subject: study, locationId: study },
      skill: 4,
    },
    {
      test: 'alice’s intellect for an ability of the temple, no investigation',
      context: { ...investigateStudy, subject: temple, locationId: temple },
      skill: 4,
    },
    {
      test: 'bob’s intellect at the temple, who doesn’t control the guide',
      context: { ...investigateTemple, investigatorId: bob },
      skill: 4,
    },
  ])('reads $skill for $test', ({ context: test, skill }) => {
    expect(skillTestSuggestion(context, state, test).skill).toBe(skill);
  });

  it('adds 1 once when a card adds a second skill: intellect 4 + willpower 2 + 1', () => {
    const suggestion = skillTestSuggestion(context, state, investigateTemple, {
      addedSkill: 'willpower',
    });

    expect(suggestion.skill).toBe(7);
  });
});

describe('skillTestSuggestion: a treachery that lowers the skill value of every test', () => {
  /** Like Cursed Luck, in alice's threat area: "You get -1 skill value during skill tests." */
  const curseCard = blankTreachery('curse', {
    modifiers: [{ value: 'testedSkill', of: 'threatArea', by: -1 }],
  });
  /** Alice, with the curse, and bob, without it, in the study. */
  const { context, state } = aliceInStudy
    .withInvestigator(bob, {
      locationId: study,
      skills: { willpower: 2, intellect: 4, combat: 3, agility: 1 },
    })
    .withCard(instanceId('curse'), curseCard, threatAreaOf(alice))
    .start();

  it.each<{ test: string; context: SkillTestContext; skill: number }>([
    {
      test: 'alice’s investigation of the study, intellect 4',
      context: { ...investigateStudy, action: 'investigate', subject: study },
      skill: 3,
    },
    {
      test: 'alice’s willpower test of a revelation, willpower 2',
      context: { ...investigateStudy, skill: 'willpower' },
      skill: 1,
    },
    {
      test: 'bob’s investigation, who has no curse',
      context: { ...investigateStudy, action: 'investigate', subject: study, investigatorId: bob },
      skill: 4,
    },
  ])('reads $skill for $test', ({ context: test, skill }) => {
    expect(skillTestSuggestion(context, state, test).skill).toBe(skill);
  });

  it('leaves alice’s skills on the table as printed, as it only counts during a test', () => {
    const printed = { willpower: 2, intellect: 4, combat: 3, agility: 1 };
    expect(boardView(context, state).perInvestigator('skillValues')).toEqual({
      alice: printed,
      bob: printed,
    });
  });
});

describe("skillTestSuggestion: base values, the players' modifier and tokens", () => {
  const { context, state } = aliceInStudy.start();

  it('starts from the investigator skill and the printed difficulty', () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy);

    expect(suggestion).toEqual({
      skill: 4,
      difficulty: 3,
      outcome: 'pass',
      margin: 1,
      unknownTokens: [],
      trace: [
        { target: 'skill', source: { kind: 'baseSkill' }, change: 4, total: 4 },
        { target: 'difficulty', source: { kind: 'baseDifficulty' }, change: 3, total: 3 },
      ],
    });
  });

  it("adds the players' modifier and the revealed number token to the skill", () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      modifier: 1,
      tokens: ['-3'],
    });

    expect(suggestion.trace).toEqual([
      { target: 'skill', source: { kind: 'baseSkill' }, change: 4, total: 4 },
      { target: 'skill', source: { kind: 'playerModifier' }, change: 1, total: 5 },
      { target: 'skill', source: { kind: 'chaosToken', token: '-3' }, change: -3, total: 2 },
      { target: 'difficulty', source: { kind: 'baseDifficulty' }, change: 3, total: 3 },
    ]);
    expect(suggestion).toMatchObject({ skill: 2, difficulty: 3, outcome: 'fail' });
  });

  it("adds a second skill's printed value when a card tests two skills together", () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      addedSkill: 'willpower',
      tokens: ['-1'],
    });

    expect(suggestion.trace).toEqual([
      { target: 'skill', source: { kind: 'baseSkill' }, change: 4, total: 4 },
      { target: 'skill', source: { kind: 'addedSkill', skill: 'willpower' }, change: 2, total: 6 },
      { target: 'skill', source: { kind: 'chaosToken', token: '-1' }, change: -1, total: 5 },
      { target: 'difficulty', source: { kind: 'baseDifficulty' }, change: 3, total: 3 },
    ]);
  });

  it('takes a negative modifier, e.g. a card that raises the difficulty by 2', () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      modifier: -2,
    });

    expect(suggestion).toMatchObject({ skill: 2, difficulty: 3, outcome: 'fail' });
  });

  it('adds every token revealed, e.g. a bless (+2) and the token it makes the players reveal', () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      tokens: ['bless', '-1'],
    });

    expect(suggestion.skill).toBe(5);
  });

  it('takes -1 for a blood token and adds the token it makes the players reveal', () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      tokens: ['blood', '-1'],
    });

    expect(suggestion).toMatchObject({ skill: 2, unknownTokens: [] });
  });

  it('lists the elder sign as unknown, since its effect is the investigator ability', () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      tokens: ['elderSign'],
    });

    expect(suggestion).toMatchObject({ skill: 4, unknownTokens: ['elderSign'] });
  });

  it('makes the skill 0 and the test a fail on auto-fail, as a step of the trace', () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      modifier: 2,
      tokens: ['autoFail'],
    });

    expect(suggestion).toMatchObject({ skill: 0, outcome: 'fail', unknownTokens: [] });
    expect(suggestion.trace).toContainEqual({
      target: 'skill',
      source: { kind: 'autoFail' },
      change: -6,
      total: 0,
    });
  });

  it.each<{ name: string; tokens: ChaosToken[]; skill: number; outcome: 'pass' | 'fail' }>([
    {
      name: 'takes -1 for one frost token and adds the token it makes the players reveal: 4 - 1 + 0',
      tokens: ['frost', '0'],
      skill: 3,
      outcome: 'pass',
    },
    {
      name: 'fails on a second frost token in the same test, though 4 - 1 + 2 - 1 + 1 would pass',
      tokens: ['frost', 'bless', 'frost', '+1'],
      skill: 0,
      outcome: 'fail',
    },
  ])('$name', ({ tokens, skill, outcome }) => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, { tokens });

    expect(suggestion).toMatchObject({ skill, outcome, unknownTokens: [] });
  });

  it.each<{ name: string; input: SkillTestInput; outcome: 'pass' | 'fail'; margin: number }>([
    { name: 'a pass at intellect 4 against 3', input: {}, outcome: 'pass', margin: 1 },
    {
      name: 'a pass exactly at the difficulty',
      input: { modifier: -1 },
      outcome: 'pass',
      margin: 0,
    },
    {
      name: 'a fail at intellect 1 against 3',
      input: { modifier: -3 },
      outcome: 'fail',
      margin: 2,
    },
    {
      name: 'an auto-fail, by the whole difficulty',
      input: { modifier: 2, tokens: ['autoFail'] },
      outcome: 'fail',
      margin: 3,
    },
  ])('suggests the margin of $name', ({ input, outcome, margin }) => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, input);

    expect(suggestion).toMatchObject({ outcome, margin });
  });

  it('never lowers the skill below 0, as a step of the trace', () => {
    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      tokens: ['-8'],
    });

    expect(suggestion.skill).toBe(0);
    expect(suggestion.trace).toContainEqual({
      target: 'skill',
      source: { kind: 'minimumZero' },
      change: 4,
      total: 0,
    });
  });

  it('rejects a modifier that is not a whole number', () => {
    expect(() => skillTestSuggestion(context, state, investigateStudy, { modifier: 1.5 })).toThrow(
      CommandRejected,
    );
  });
});

describe('skillTestSuggestion: lasting skill boosts', () => {
  const { context, state } = aliceInStudy.start();
  /** The players' correction that changes Alice's lasting boost of `skill` by `delta`. */
  const boost = (skill: SkillName, delta: number): Command => ({
    type: 'ManualAdjust',
    adjustment: { kind: 'skillBoost', investigatorId: alice, skill, delta },
  });

  it('adds the boost of the tested skill as a step of its own after the printed skill', () => {
    const boosted = stateAfter(context, state, boost('intellect', 1));

    const suggestion = skillTestSuggestion(context, boosted, investigateStudy, { tokens: ['-1'] });

    expect(suggestion.trace).toEqual([
      { target: 'skill', source: { kind: 'baseSkill' }, change: 4, total: 4 },
      {
        target: 'skill',
        source: { kind: 'skillBoost', skill: 'intellect' },
        change: 1,
        total: 5,
      },
      { target: 'skill', source: { kind: 'chaosToken', token: '-1' }, change: -1, total: 4 },
      { target: 'difficulty', source: { kind: 'baseDifficulty' }, change: 3, total: 3 },
    ]);
  });

  it('adds the boost of a second skill a card adds to the test', () => {
    const boosted = stateAfter(context, state, boost('willpower', 2));

    const suggestion = skillTestSuggestion(context, boosted, investigateStudy, {
      addedSkill: 'willpower',
    });

    expect(suggestion.trace).toEqual([
      { target: 'skill', source: { kind: 'baseSkill' }, change: 4, total: 4 },
      { target: 'skill', source: { kind: 'addedSkill', skill: 'willpower' }, change: 2, total: 6 },
      {
        target: 'skill',
        source: { kind: 'skillBoost', skill: 'willpower' },
        change: 2,
        total: 8,
      },
      { target: 'difficulty', source: { kind: 'baseDifficulty' }, change: 3, total: 3 },
    ]);
  });

  it('leaves other skills untested and unchanged', () => {
    const boosted = stateAfter(context, state, boost('combat', 1));

    expect(skillTestSuggestion(context, boosted, investigateStudy).skill).toBe(4);
  });

  it.each([
    { name: 'adds up corrections', deltas: [1, 1], expected: { combat: 2 } },
    { name: 'goes below the printed value', deltas: [-1], expected: { combat: -1 } },
    { name: 'forgets a boost back at 0', deltas: [2, -2], expected: undefined },
  ])('$name', ({ deltas, expected }) => {
    const after = deltas.reduce(
      (current, delta) => stateAfter(context, current, boost('combat', delta)),
      state,
    );

    expect(after.investigators.find(({ id }) => id === alice)?.skillBoosts).toEqual(expected);
  });

  it.each([0, 0.5])('rejects a change of %s', (delta) => {
    expect(rejectionFrom(context, state, boost('combat', delta))).toEqual({
      code: 'invalidModifierAmount',
      amount: delta,
    });
  });

  it('raises Investigate with the boosted skill in its suggestion', () => {
    const boosted = stateAfter(context, state, boost('intellect', -2));

    const asked = stateAfter(context, boosted, { type: 'Investigate', investigatorId: alice });

    expect(asked.pending[0]?.suggestion).toMatchObject({ skill: 2, outcome: 'fail' });
  });
});

describe('revealsAnotherToken', () => {
  it.each([
    { token: 'bless', reveals: true },
    { token: 'curse', reveals: true },
    { token: 'frost', reveals: true },
    { token: 'blood', reveals: true },
    { token: '-2', reveals: false },
    { token: 'skull', reveals: false },
    { token: 'autoFail', reveals: false },
  ] as const)('$token makes the tester reveal another: $reveals', ({ token, reveals }) => {
    expect(revealsAnotherToken(token)).toBe(reveals);
  });
});

describe('tokenModifier', () => {
  /** Skull -2 and a cultist without a number on Easy/Standard; nothing on Hard/Expert. */
  const reference: ScenarioReference = {
    easyStandard: {
      skull: { modifier: -2, effectKey: 'test.skull' },
      cultist: { effectKey: 'test.cultist' },
    },
    hardExpert: {},
  };

  it.each<{ token: ChaosToken; difficulty: Difficulty; modifier: number | undefined }>([
    { token: '-3', difficulty: 'standard', modifier: -3 },
    { token: 'bless', difficulty: 'standard', modifier: 2 },
    { token: 'skull', difficulty: 'standard', modifier: -2 },
    { token: 'skull', difficulty: 'hard', modifier: undefined },
    { token: 'cultist', difficulty: 'standard', modifier: undefined },
    { token: 'elderSign', difficulty: 'standard', modifier: undefined },
    { token: 'autoFail', difficulty: 'standard', modifier: undefined },
  ])('gives the $token on $difficulty: $modifier', ({ token, difficulty, modifier }) => {
    const { context, state } = aliceInStudy
      .withDifficulty(difficulty)
      .withReferenceCard(reference)
      .start();

    expect(tokenModifier(context, state, token)).toBe(modifier);
  });
});

describe('skillTestSuggestion: scenario reference card', () => {
  /** Cultist -1 and a skull without number on Easy/Standard; skull -2 and cultist without number on Hard/Expert. */
  const reference: ScenarioReference = {
    easyStandard: {
      skull: { effectKey: 'test.skull.easyStandard' },
      cultist: { modifier: -1, effectKey: 'test.cultist.easyStandard' },
    },
    hardExpert: {
      skull: { modifier: -2, effectKey: 'test.skull.hardExpert' },
      cultist: { effectKey: 'test.cultist.hardExpert' },
    },
  };
  const withReference = aliceInStudy.withReferenceCard(reference).context();

  it('takes a symbol token modifier from the side for the difficulty, with its effect text', () => {
    const suggestion = skillTestSuggestion(
      withReference,
      aliceInStudy.withDifficulty('easy').start().state,
      investigateStudy,
      { tokens: ['cultist'] },
    );

    expect(suggestion.skill).toBe(3);
    expect(suggestion.trace).toContainEqual({
      target: 'skill',
      source: { kind: 'chaosToken', token: 'cultist', effectKey: 'test.cultist.easyStandard' },
      change: -1,
      total: 3,
    });
  });

  it('reads the Hard/Expert side on hard', () => {
    const suggestion = skillTestSuggestion(
      withReference,
      aliceInStudy.withDifficulty('hard').start().state,
      investigateStudy,
      { tokens: ['skull'] },
    );

    expect(suggestion.skill).toBe(2);
  });

  it('lists a symbol whose effect has no number, or that the card does not use, as unknown', () => {
    const suggestion = skillTestSuggestion(
      withReference,
      aliceInStudy.withDifficulty('hard').start().state,
      investigateStudy,
      { tokens: ['cultist', 'tablet'] },
    );

    expect(suggestion).toMatchObject({ skill: 4, unknownTokens: ['cultist', 'tablet'] });
  });
});

describe('skillTestSuggestion: a symbol token the table decides', () => {
  const cultist = instanceId('cultist');
  const ritualSite = instanceId('ritual_site');
  /**
   * Alice in the study with 2 clues, engaged with a Ghoul; a Cultist with 3 doom in the ritual
   * site, which holds 2 doom and 1 breach itself; the current agenda is agenda 1 with 1 doom and the current
   * act is act 2; a Pit Viper worth 2 vengeance in the victory display. Alice's intellect is 4.
   */
  const table = newGame()
    .withLocation(study, studyCard)
    .withInvestigator(alice, {
      locationId: study,
      skills: { willpower: 2, intellect: 4, combat: 3, agility: 1 },
      tokens: { clue: 2 },
    })
    .withLocation(ritualSite, blankLocation('ritual_site', { traits: [trait('Ritual Site')] }), {
      doom: 2,
      breaches: 1,
    })
    .withCard(ghoul, ghoulCard, engagedWith(alice))
    .withCard(
      cultist,
      blankEnemy('cultist', { traits: [trait('Cultist')] }),
      { kind: 'atLocation', locationId: ritualSite },
      { tokens: { doom: 3 } },
    )
    .withCard(
      instanceId('agenda'),
      blankAgenda('agenda_1', fixed(5), { stage: { number: 1 } }),
      { kind: 'agendaDeck' },
      {
        faceUp: true,
        tokens: { doom: 1 },
      },
    )
    .withAct(instanceId('act'), blankAct('act_2', { stage: { number: 2 } }))
    .withCard(instanceId('pit_viper'), blankEnemy('pit_viper', { vengeance: 2 }), {
      kind: 'victoryDisplay',
    });
  const ghoulsHere = eachEnemy({ trait: trait('Ghoul'), at: yourLocation() });

  const ritualSiteTablet: CountedToken = {
    kind: 'when',
    condition: thereAre(eachInPlay({ at: yourLocation(), trait: trait('Ritual Site') }), {
      min: 1,
    }),
    then: -4,
    otherwise: -2,
  };
  const doomHere: CountedToken = {
    kind: 'when',
    condition: thereAre(
      eachInPlay({ at: yourLocation(), typeCode: 'location', holding: { token: 'doom', min: 1 } }),
      { min: 1 },
    ),
    then: -3,
    otherwise: -1,
  };
  const testAt = (locationId: InstanceId): SkillTestContext => ({
    ...investigateStudy,
    locationId,
  });

  it.each<{ effect: string; counted: CountedToken; value: number; test?: SkillTestContext }>([
    {
      effect: '-X, X the Ghoul enemies at your location',
      counted: { kind: 'minusX', x: { kind: 'count', of: ghoulsHere } },
      value: -1,
    },
    {
      effect: '-X, X twice the clues you control',
      counted: { kind: 'minusX', x: { kind: 'sum', of: statOf(you(), 'clue') }, times: 2 },
      value: -4,
    },
    {
      effect: '-X, X the highest doom on a Cultist enemy',
      counted: {
        kind: 'minusX',
        x: { kind: 'highest', of: tokensOn(eachEnemy({ trait: trait('Cultist') }), 'doom') },
      },
      value: -3,
    },
    {
      effect: '-X, X the total doom in play, agenda included',
      counted: { kind: 'minusX', x: { kind: 'doomInPlay' } },
      value: -6,
    },
    {
      effect: '-X, X 1 more than the act number',
      counted: { kind: 'minusX', x: { kind: 'actNumber' }, plus: 1 },
      value: -3,
    },
    {
      effect: '-X, X 1 more than the agenda number',
      counted: { kind: 'minusX', x: { kind: 'agendaNumber' }, plus: 1 },
      value: -2,
    },
    {
      effect: '-X, X the vengeance points in the victory display',
      counted: { kind: 'minusX', x: { kind: 'vengeance' } },
      value: -2,
    },
    {
      effect: '-X, X the Ghoul enemies at your location (min 3)',
      counted: { kind: 'minusX', x: { kind: 'count', of: ghoulsHere }, min: 3 },
      value: -3,
    },
    {
      effect: '-X, X twice the clues you control (max 3)',
      counted: { kind: 'minusX', x: { kind: 'sum', of: statOf(you(), 'clue') }, times: 2, max: 3 },
      value: -3,
    },
    {
      effect: '-2, -4 instead at a Ritual Site, in the study',
      counted: ritualSiteTablet,
      value: -2,
    },
    {
      effect: '-2, -4 instead at a Ritual Site, at the ritual site',
      counted: ritualSiteTablet,
      value: -4,
      test: testAt(ritualSite),
    },
    {
      effect: '-X, X the locations with doom on them',
      counted: {
        kind: 'minusX',
        x: {
          kind: 'count',
          of: eachInPlay({ typeCode: 'location', holding: { token: 'doom', min: 1 } }),
        },
      },
      value: -1,
    },
    {
      effect: '-X, X the total doom on locations in play',
      counted: {
        kind: 'minusX',
        x: { kind: 'sum', of: tokensOn(eachInPlay({ typeCode: 'location' }), 'doom') },
      },
      value: -2,
    },
    {
      effect: '-X, X the total doom and breaches on your location, at the ritual site',
      counted: {
        kind: 'minusX',
        x: {
          kind: 'total',
          of: [
            { kind: 'sum', of: tokensOn(yourLocation(), 'doom') },
            { kind: 'sum', of: tokensOn(yourLocation(), 'breach') },
          ],
        },
      },
      value: -3,
      test: testAt(ritualSite),
    },
    {
      effect: '-1, -3 instead with doom on your location, in the study',
      counted: doomHere,
      value: -1,
    },
    {
      effect: '-1, -3 instead with doom on your location, at the ritual site',
      counted: doomHere,
      value: -3,
      test: testAt(ritualSite),
    },
  ])('reads "$effect" on the table: $value', ({ counted, value, test = investigateStudy }) => {
    const reference: ScenarioReference = {
      easyStandard: { skull: { counted, effectKey: 'test.skull' } },
      hardExpert: {},
    };
    const { context, state } = table.withReferenceCard(reference).start();

    const suggestion = skillTestSuggestion(context, state, test, { tokens: ['skull'] });

    expect(suggestion.trace).toContainEqual({
      target: 'skill',
      source: { kind: 'chaosToken', token: 'skull', effectKey: 'test.skull' },
      change: value,
      total: 4 + value,
    });
  });

  it('counts only the Pit Viper’s 2 vengeance, not the cleared ruins (vengeance 1) still in play', () => {
    const reference: ScenarioReference = {
      easyStandard: {
        skull: { counted: { kind: 'minusX', x: { kind: 'vengeance' } }, effectKey: 'test.skull' },
      },
      hardExpert: {},
    };
    const { context, state } = table
      .withLocation(instanceId('cleared_ruins'), blankLocation('cleared_ruins', { vengeance: 1 }), {
        revealed: true,
      })
      .withReferenceCard(reference)
      .start();

    const suggestion = skillTestSuggestion(context, state, investigateStudy, { tokens: ['skull'] });

    expect(suggestion.trace).toContainEqual({
      target: 'skill',
      source: { kind: 'chaosToken', token: 'skull', effectKey: 'test.skull' },
      change: -2,
      total: 2,
    });
  });

  it.each([
    { sealed: 'none', commands: [] as Command[], value: -1 },
    {
      sealed: 'a blood token on alice and one on bob',
      commands: [sealChaosToken('blood', alice), sealChaosToken('blood', bob)],
      value: -2,
    },
    {
      sealed: 'two blood tokens on alice',
      commands: [sealChaosToken('blood', alice), sealChaosToken('blood', alice)],
      value: -3,
    },
  ])(
    'reads "-X, X 1 more than the blood tokens sealed on you" with $sealed: $value',
    ({ commands, value }) => {
      const reference: ScenarioReference = {
        easyStandard: {
          skull: {
            counted: { kind: 'minusX', x: { kind: 'sealedOnYou', token: 'blood' }, plus: 1 },
            effectKey: 'test.skull',
          },
        },
        hardExpert: {},
      };
      const { context, state } = table
        .withInvestigator(bob, { locationId: study })
        .withChaosBag(['blood', 'blood', 'blood'])
        .withReferenceCard(reference)
        .start();

      const suggestion = skillTestSuggestion(
        context,
        stateAfter(context, state, ...commands),
        investigateStudy,
        { tokens: ['skull'] },
      );

      expect(suggestion.trace).toContainEqual({
        target: 'skill',
        source: { kind: 'chaosToken', token: 'skull', effectKey: 'test.skull' },
        change: value,
        total: 4 + value,
      });
    },
  );

  it('counts a cultist that says "Reveal another token" and prints no number as 0, with the -1 after it', () => {
    const reference: ScenarioReference = {
      easyStandard: { cultist: { effectKey: 'test.cultist', revealsAnother: {} } },
      hardExpert: {},
    };
    const { context, state } = table.withReferenceCard(reference).start();

    const suggestion = skillTestSuggestion(context, state, investigateStudy, {
      tokens: ['cultist', '-1'],
    });

    expect(suggestion.unknownTokens).toEqual([]);
    expect(suggestion.skill).toBe(3);
    expect(suggestion.trace).toContainEqual({
      target: 'skill',
      source: { kind: 'chaosToken', token: 'cultist', effectKey: 'test.cultist' },
      change: 0,
      total: 4,
    });
  });

  it('counts none as a plain 0, not -0', () => {
    const reference: ScenarioReference = {
      easyStandard: {
        skull: {
          counted: {
            kind: 'minusX',
            x: { kind: 'count', of: eachEnemy({ trait: trait('Monster') }) },
          },
          effectKey: 'test.skull',
        },
      },
      hardExpert: {},
    };
    const { context, state } = table.withReferenceCard(reference).start();

    const suggestion = skillTestSuggestion(context, state, investigateStudy, { tokens: ['skull'] });

    const skull = suggestion.trace.find(({ source }) => source.kind === 'chaosToken');
    expect(Object.is(skull?.change, 0)).toBe(true);
  });
});

describe('suggestions on skill test decisions', () => {
  const { context, state } = aliceInStudy.start();

  it('raises Investigate with the suggestion before icons and tokens', () => {
    const asked = stateAfter(context, state, { type: 'Investigate', investigatorId: alice });

    expect(asked.pending[0]?.suggestion).toMatchObject({
      skill: 4,
      difficulty: 3,
      outcome: 'pass',
    });
  });

  it("raises Fight with the enemy's fight value as the difficulty", () => {
    const withGhoul = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const asked = stateAfter(withGhoul.context, withGhoul.state, {
      type: 'Fight',
      investigatorId: alice,
      enemyId: ghoul,
    });

    expect(asked.pending[0]?.suggestion).toMatchObject({
      skill: 3,
      difficulty: 4,
      outcome: 'fail',
    });
  });

  it('attaches the suggestion to a card test raised with RequestDecision', () => {
    const test = skillTestDecision(
      {
        id: decisionId('card:dread'),
        prompt: 'card.dread',
        decider: { kind: 'investigator', investigatorId: alice },
        test: { skill: 'willpower', difficulty: 3 },
      },
      { onPass: [], onFail: [] },
    );

    const asked = stateAfter(context, state, { type: 'RequestDecision', decision: test });

    expect(asked.pending[0]?.suggestion).toMatchObject({
      skill: 2,
      difficulty: 3,
      outcome: 'fail',
    });
  });

  it('suggests nothing for a test the group decides, since nobody’s skill is known', () => {
    const test = skillTestDecision(
      {
        id: decisionId('card:group'),
        prompt: 'card.group',
        decider: { kind: 'group' },
        test: { skill: 'willpower', difficulty: 3 },
      },
      { onPass: [], onFail: [] },
    );

    const asked = stateAfter(context, state, { type: 'RequestDecision', decision: test });

    expect(asked.pending[0]?.suggestion).toBeUndefined();
  });

  it('recomputes the suggestion of a pending decision with what the players entered', () => {
    const asked = stateAfter(context, state, { type: 'Investigate', investigatorId: alice });

    const suggestion = suggestSkillTest(context, asked, asked.pending[0]!, {
      modifier: 1,
      tokens: ['-2'],
    });

    expect(suggestion).toMatchObject({ skill: 3, difficulty: 3, outcome: 'pass' });
  });

  it('follows the players changing their modifier after the reveal, e.g. "when you would fail: +2"', () => {
    const asked = stateAfter(context, state, { type: 'Investigate', investigatorId: alice });
    const decision = asked.pending[0]!;

    const beforeReveal = suggestSkillTest(context, asked, decision, { modifier: 1 });
    const revealed = suggestSkillTest(context, asked, decision, { modifier: 1, tokens: ['-4'] });
    const raised = suggestSkillTest(context, asked, decision, { modifier: 3, tokens: ['-4'] });

    expect([beforeReveal?.outcome, revealed?.outcome, raised?.outcome]).toEqual([
      'pass',
      'fail',
      'pass',
    ]);
  });
});

describe('skillTestSuggestion: an enemy that doubles negative tokens while evaded', () => {
  const gaunt = instanceId('gaunt');
  /** Like Hunting Nightgaunt: evade 1, each revealed token's negative modifier doubled while evading it. */
  const gauntCard = blankEnemy('gaunt', {
    evade: 1,
    tokenRule: { during: 'evade', effect: { kind: 'doubleNegative' } },
  });
  /** A reference card whose skull is -2 on Easy/Standard. */
  const skullMinusTwo: ScenarioReference = {
    easyStandard: { skull: { modifier: -2, effectKey: 'skull' } },
    hardExpert: {},
  };
  /** Alice (agility 1, combat 3) engaged with the gaunt in the study, on Standard. */
  const aliceWithGaunt = aliceInStudy
    .withDifficulty('standard')
    .withReferenceCard(skullMinusTwo)
    .withCard(gaunt, gauntCard, engagedWith(alice));
  const evadeGaunt: SkillTestContext = {
    investigatorId: alice,
    skill: 'agility',
    difficulty: 1,
    action: 'evade',
    subject: gaunt,
  };

  it.each<{ name: string; test: SkillTestContext; tokens: ChaosToken[]; skill: number }>([
    {
      name: 'doubles the -1 evading the gaunt: agility 1 - 2 = 0',
      test: evadeGaunt,
      tokens: ['-1'],
      skill: 0,
    },
    {
      name: 'doubles the skull’s -2 from the reference card: intellect 4 - 4 = 0',
      test: { ...evadeGaunt, skill: 'intellect' },
      tokens: ['skull'],
      skill: 0,
    },
    {
      name: 'leaves the +1 as it is evading the gaunt: agility 1 + 1 = 2',
      test: evadeGaunt,
      tokens: ['+1'],
      skill: 2,
    },
    {
      name: 'makes the auto-fail 0 as always evading the gaunt',
      test: evadeGaunt,
      tokens: ['autoFail'],
      skill: 0,
    },
    {
      name: 'counts the -1 once fighting the gaunt: combat 3 - 1 = 2',
      test: {
        investigatorId: alice,
        skill: 'combat',
        difficulty: 2,
        action: 'fight',
        subject: gaunt,
      },
      tokens: ['-1'],
      skill: 2,
    },
  ])('$name', ({ test, tokens, skill }) => {
    const { context, state } = aliceWithGaunt.start();

    expect(skillTestSuggestion(context, state, test, { tokens }).skill).toBe(skill);
  });

  it('doubles the -1 of alice’s evade action against the gaunt in its decision’s suggestion', () => {
    const { context, state } = aliceWithGaunt.withTurnOf(alice).start();
    const asked = stateAfter(context, state, {
      type: 'Evade',
      investigatorId: alice,
      enemyId: gaunt,
      asAction: true,
    });

    expect(suggestSkillTest(context, asked, asked.pending[0]!, { tokens: ['-1'] })?.skill).toBe(0);
  });

  it('doubles the -1 fighting an enemy whose rule names no action: combat 3 - 2 = 1', () => {
    const anyTestGaunt = blankEnemy('any_test_gaunt', {
      tokenRule: { effect: { kind: 'doubleNegative' } },
    });
    const { context, state } = aliceInStudy
      .withCard(gaunt, anyTestGaunt, engagedWith(alice))
      .start();
    const fightGaunt: SkillTestContext = {
      investigatorId: alice,
      skill: 'combat',
      difficulty: 2,
      action: 'fight',
      subject: gaunt,
    };

    expect(skillTestSuggestion(context, state, fightGaunt, { tokens: ['-1'] }).skill).toBe(1);
  });
});

describe('skillTestSuggestion: a test that a revealed cultist fails automatically', () => {
  const memento = instanceId('memento');
  /**
   * "Test [intellect] (2). If you reveal a [cultist] token during this test, you automatically
   * fail", and, as another card could add, it succeeds on a tablet.
   */
  const mementoCard = blankTreachery('memento', {
    abilities: [
      whenRevealed(skillTest('intellect', 2, { failsOn: ['cultist'], succeedsOn: ['tablet'] })),
    ],
  });
  /** Alice, intellect 4, asked for the test against 2. */
  const { context, state } = aliceInStudy.withCard(memento, mementoCard, encounterDeck).start();
  const asked = stateAfter(
    context,
    state,
    { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
    resolveRevelation('memento'),
  );

  it.each<{ tokens: ChaosToken[]; name: string; outcome: 'pass' | 'fail' }>([
    { tokens: ['cultist'], name: 'fails on the cultist, whatever her skill', outcome: 'fail' },
    {
      tokens: ['bless', 'cultist'],
      name: 'fails on a cultist after another token',
      outcome: 'fail',
    },
    { tokens: ['0'], name: 'passes on any other token as usual', outcome: 'pass' },
    { tokens: ['tablet'], name: 'passes on the tablet it succeeds on', outcome: 'pass' },
    {
      tokens: ['tablet', 'cultist'],
      name: 'fails with the cultist beside the tablet, the failure taking precedence',
      outcome: 'fail',
    },
  ])('$name: $tokens', ({ tokens, outcome }) => {
    const suggestion = suggestSkillTest(context, asked, asked.pending[0]!, { tokens });

    expect(suggestion).toMatchObject({ outcome });
  });

  it('asks for no value of the skull revealed beside the cultist, the test failing anyway', () => {
    const suggestion = suggestSkillTest(context, asked, asked.pending[0]!, {
      tokens: ['skull', 'cultist'],
    });

    expect(suggestion).toMatchObject({ outcome: 'fail', unknownTokens: [] });
  });

  it('shows the automatic failure as the last step of her skill', () => {
    const suggestion = suggestSkillTest(context, asked, asked.pending[0]!, { tokens: ['cultist'] });

    expect(suggestion?.trace.filter((step) => step.target === 'skill').at(-1)).toMatchObject({
      source: { kind: 'autoFail' },
    });
  });
});

describe('skillTestSuggestion: a skull that fails the test instead while a venom is in the tester’s threat area', () => {
  const venom = instanceId('venom');
  /** "[skull]: -2. If you are poisoned, this test automatically fails instead." */
  const reference: ScenarioReference = {
    easyStandard: {
      skull: {
        modifier: -2,
        failsWhile: thereAre(eachInZone(threatAreaOf(you()), { name: 'Venom' }), { min: 1 }),
        effectKey: 'test.skull',
      },
    },
    hardExpert: {},
  };
  /** Alice, intellect 4, and bob, intellect 4, in the study, the venom in bob's threat area. */
  const { context, state } = aliceInStudy
    .withInvestigator(bob, {
      locationId: study,
      skills: { willpower: 2, intellect: 4, combat: 3, agility: 1 },
    })
    .withCard(venom, blankTreachery('venom', { name: 'Venom' }), threatAreaOf(bob))
    .withReferenceCard(reference)
    .start();
  const testOf = (tester: InvestigatorId): SkillTestContext => ({
    investigatorId: tester,
    skill: 'intellect',
    difficulty: 0,
    locationId: study,
  });

  it('fails bob’s test against 0, the -2 not counting', () => {
    const suggestion = skillTestSuggestion(context, state, testOf(bob), { tokens: ['skull'] });

    expect(suggestion).toMatchObject({ skill: 0, outcome: 'fail', unknownTokens: [] });
    expect(suggestion.trace.filter(({ target }) => target === 'skill')).toEqual([
      { target: 'skill', source: { kind: 'baseSkill' }, change: 4, total: 4 },
      { target: 'skill', source: { kind: 'autoFail' }, change: -4, total: 0 },
    ]);
  });

  it('gives alice, whose threat area is empty, the -2', () => {
    expect(skillTestSuggestion(context, state, testOf(alice), { tokens: ['skull'] })).toMatchObject(
      { skill: 2, outcome: 'pass' },
    );
  });

  it('leaves bob’s test alone when another token is revealed', () => {
    expect(skillTestSuggestion(context, state, testOf(bob), { tokens: ['-1'] })).toMatchObject({
      skill: 3,
      outcome: 'pass',
    });
  });

  it('counts the skull as a fail in the odds of bob, and as a pass in alice’s', () => {
    const bag: ChaosToken[] = ['0', 'skull'];

    expect(skillTestOdds(context, state, testOf(bob), bag)).toEqual({
      pass: 1 / 2,
      fail: 1 / 2,
      unknown: 0,
    });
    expect(skillTestOdds(context, state, testOf(alice), bag)).toEqual({
      pass: 1,
      fail: 0,
      unknown: 0,
    });
  });

  it('fails bob’s test when he also reveals a cultist it succeeds on, the failure taking precedence', () => {
    const succeedsOnCultist: SkillTestContext = { ...testOf(bob), succeedsOn: ['cultist'] };

    expect(
      skillTestSuggestion(context, state, succeedsOnCultist, { tokens: ['cultist', 'skull'] }),
    ).toMatchObject({ outcome: 'fail' });
  });
});

describe('skillTestSuggestion: a test that a revealed cultist passes automatically', () => {
  const parley = instanceId('parley');
  /** "Test [intellect] (5). If a [cultist] symbol is revealed during this test, you automatically succeed." */
  const parleyCard = blankTreachery('parley', {
    abilities: [whenRevealed(skillTest('intellect', 5, { succeedsOn: ['cultist'] }))],
  });
  /** Alice, intellect 4, asked for the test against 5. */
  const { context, state } = aliceInStudy.withCard(parley, parleyCard, encounterDeck).start();
  const asked = stateAfter(
    context,
    state,
    { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
    resolveRevelation('parley'),
  );

  type Revealed = {
    tokens: ChaosToken[];
    name: string;
    difficulty: number;
    outcome: 'pass' | 'fail';
    margin: number;
  };
  it.each<Revealed>([
    {
      tokens: ['cultist'],
      name: 'passes by her whole skill, the difficulty being 0',
      difficulty: 0,
      outcome: 'pass',
      margin: 4,
    },
    {
      tokens: ['bless', 'cultist'],
      name: 'passes on a cultist revealed after another token too',
      difficulty: 0,
      outcome: 'pass',
      margin: 6,
    },
    {
      tokens: ['0'],
      name: 'fails on any other token as usual',
      difficulty: 5,
      outcome: 'fail',
      margin: 1,
    },
    {
      tokens: ['cultist', 'autoFail'],
      name: 'fails with an auto-fail beside the cultist, which takes precedence',
      difficulty: 5,
      outcome: 'fail',
      margin: 5,
    },
    {
      tokens: ['frost', 'frost', 'cultist'],
      name: 'fails with a second frost beside the cultist, an automatic failure too',
      difficulty: 5,
      outcome: 'fail',
      margin: 5,
    },
  ])('$name: $tokens', ({ tokens, difficulty, outcome, margin }) => {
    const suggestion = suggestSkillTest(context, asked, asked.pending[0]!, { tokens });

    expect(suggestion).toMatchObject({ difficulty, outcome, margin });
  });

  it('shows the automatic success as the last step of the difficulty', () => {
    const suggestion = suggestSkillTest(context, asked, asked.pending[0]!, { tokens: ['cultist'] });

    expect(suggestion?.trace.at(-1)).toEqual({
      target: 'difficulty',
      source: { kind: 'autoSuccess' },
      change: -5,
      total: 0,
    });
  });
});

describe('skillTestSuggestion: a skull that counts the locations with no card beneath them', () => {
  const hallway = instanceId('hallway');
  const attic = instanceId('attic');
  /** Blood on the Altar's skull: "-1 for each location in play with no encounter card underneath it (max -4)". */
  const skull: CountedToken = {
    kind: 'minusX',
    x: { kind: 'count', of: eachInPlay({ typeCode: 'location', beneathIt: { max: 0 } }) },
    max: 4,
  };
  const reference: ScenarioReference = {
    easyStandard: { skull: { counted: skull, effectKey: 'test.skull' } },
    hardExpert: {},
  };

  it('reads -2 with the study and the attic bare and an omen beneath the hallway', () => {
    const { context, state } = newGame()
      .withLocation(study, studyCard)
      .withLocation(hallway, blankLocation('hallway'))
      .withLocation(attic, blankLocation('attic'))
      .withInvestigator(alice, {
        locationId: study,
        skills: { willpower: 2, intellect: 4, combat: 3, agility: 1 },
      })
      .withCard(instanceId('omen'), blankTreachery('omen'), beneath(hallway))
      .withReferenceCard(reference)
      .start();

    const suggestion = skillTestSuggestion(context, state, investigateStudy, { tokens: ['skull'] });

    expect(suggestion.trace).toContainEqual(
      expect.objectContaining({ source: expect.objectContaining({ token: 'skull' }), change: -2 }),
    );
  });

  /** The skull without its cap, as Blood on the Altar prints it on Hard/Expert. */
  const uncappedSkull: CountedToken = { kind: 'minusX', x: skull.x };

  it.each([
    { side: 'Easy/Standard skull (max -4)', token: skull, change: -4 },
    { side: 'Hard/Expert skull (no max)', token: uncappedSkull, change: -5 },
  ])('reads $change for the $side with five bare locations', ({ token, change }) => {
    const bare = ['hallway', 'attic', 'cellar', 'parlor'] as const;
    const table = bare.reduce(
      (game, name) => game.withLocation(instanceId(name), blankLocation(name)),
      newGame().withLocation(study, studyCard),
    );
    const { context, state } = table
      .withInvestigator(alice, {
        locationId: study,
        skills: { willpower: 2, intellect: 4, combat: 3, agility: 1 },
      })
      .withReferenceCard({
        easyStandard: { skull: { counted: token, effectKey: 'test.skull' } },
        hardExpert: {},
      })
      .start();

    const suggestion = skillTestSuggestion(context, state, investigateStudy, { tokens: ['skull'] });

    expect(suggestion.trace).toContainEqual(
      expect.objectContaining({ source: expect.objectContaining({ token: 'skull' }), change }),
    );
  });
});
