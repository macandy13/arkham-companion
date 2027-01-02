import { optionId } from './ids';
import { describe, expect, it } from 'vitest';
import {
  youMustEither,
  loseResources,
  discardAsset,
  byName,
  direct,
  discardTopOfDeck,
  removeTopOfDeckFromGame,
  execute,
  atLocation,
  attachedTo,
  anEnemy,
  blankEnemy,
  blankLocation,
  afterTest,
  blankTreachery,
  cardsInYourHand,
  eachEnemy,
  discardSelf,
  decisionId,
  encounterDeck,
  engagedWith,
  fixed,
  forEachPoint,
  handle,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  placeDoomOn,
  plusDifficultyIf,
  plusDifficultyPer,
  putIntoThreatArea,
  skillTest,
  skillTestDecision,
  skillTestOfEither,
  statOf,
  takeDamage,
  trait,
  takeHorror,
  whenRevealed,
  you,
  yourLocation,
  vengeancePoints,
  enemyValueOf,
  victoryDisplay,
  zoneKey,
  type CardStats,
  type Command,
  type Zone,
} from './index';
import { requireInvestigator } from './investigators';
import {
  answer,
  deferredCommands,
  rejectionFrom,
  resolveRevelation,
  stateAfter,
  tokensOf,
} from '../test/utils';
import { heldTokens } from './tokens';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const study = instanceId('study');
const hallway = instanceId('hallway');
const ghoul = instanceId('ghoul');

/** The study (shroud 3, 2 clues) next to the bare hallway (shroud 1, no clues). */
const studyCard = blankLocation('study', { name: 'Study', shroud: 3, clues: fixed(2) });
const hallwayCard = blankLocation('hallway', { name: 'Hallway', shroud: 1 });

/**
 * A ghoul (fight 4, evade 2, 3 health), a massive ghoul (evade 5), an aloof
 * ghoul (fight 3) and a ghoul that is both massive and aloof (fight 3).
 */
const ghoulCard = blankEnemy('ghoul', { fight: 4, evade: 2, health: fixed(3) });
const massiveGhoul = blankEnemy('massive_ghoul', { evade: 5, keywords: [{ name: 'massive' }] });
const aloofGhoul = blankEnemy('aloof_ghoul', { fight: 3, keywords: [{ name: 'aloof' }] });
const massiveAloofGhoul = blankEnemy('massive_aloof_ghoul', {
  fight: 3,
  keywords: [{ name: 'massive' }, { name: 'aloof' }],
});

/**
 * Treacheries with a revelation test that is discarded (willpower 4) or stays
 * in the threat area (agility 2), and one without a test.
 */
const chillingTreachery = blankTreachery('chilling_treachery', {
  abilities: [whenRevealed(skillTest('willpower', 4))],
});
const clingingTreachery = blankTreachery('clinging_treachery', {
  abilities: [whenRevealed(putIntoThreatArea(), skillTest('agility', 2))],
});
const plainTreachery = blankTreachery('plain_treachery');

/**
 * Location attachments that add 2 shroud and leave after a successful
 * investigation (fog) or add 1 and stay (lasting fog).
 */
const fogCard = blankTreachery('fog', {
  name: 'Fog',
  abilities: [afterTest('investigate', 'pass', discardSelf())],
  modifiers: [{ value: 'shroud', of: 'host', by: 2 }],
});
const lastingFogCard = blankTreachery('lasting_fog', {
  name: 'Lasting Fog',
  modifiers: [{ value: 'shroud', of: 'host', by: 1 }],
});

/**
 * Alice (willpower 2, intellect 4) in the revealed study (2 clues) next to the
 * unrevealed hallway; still in setup, so no turn is needed.
 */
const aliceInStudy = newGame()
  .withLocation(study, studyCard, { revealed: true })
  .withLocation(hallway, hallwayCard)
  .withConnection(study, hallway)
  .withInvestigator(alice, {
    locationId: study,
    skills: { willpower: 2, intellect: 4, combat: 3, agility: 3 },
  });

describe('Investigate', () => {
  const investigate: Command = { type: 'Investigate', investigatorId: alice };

  it('asks alice for an intellect test against the shroud, passing for 1 to 2 clues', () => {
    const { context, state } = aliceInStudy.start();

    const asked = stateAfter(context, state, investigate);

    expect(asked.pending).toEqual([
      {
        id: 'investigate:alice',
        kind: 'skillTestResult',
        prompt: 'decision.investigate',
        subject: study,
        decider: { kind: 'investigator', investigatorId: alice },
        skillTest: { skill: 'intellect', difficulty: 3, action: 'investigate' },
        // The whole suggestion is covered in skill_modifiers.test.ts.
        suggestion: expect.objectContaining({ skill: 4, difficulty: 3, outcome: 'pass' }),
        options: [
          {
            id: 'pass',
            label: 'decision.pass',
            amounts: { amount: { default: 1, min: 1, max: 2 } },
            commands: [
              {
                type: 'DiscoverClues',
                investigatorId: alice,
                locationId: study,
                amount: { answer: 'amount' },
                investigation: true,
              },
              {
                type: 'EndSkillTest',
                investigatorId: alice,
                subject: study,
                action: 'investigate',
                outcome: 'pass',
              },
            ],
          },
          {
            id: 'fail',
            label: 'decision.fail',
            commands: [
              {
                type: 'EndSkillTest',
                investigatorId: alice,
                subject: study,
                action: 'investigate',
                outcome: 'fail',
              },
            ],
          },
        ],
      },
    ]);
  });

  it('discovers 1 clue on a pass by default', () => {
    const { context, state } = aliceInStudy.start();

    const passed = stateAfter(context, state, investigate, answer('investigate:alice', 'pass'));

    expect(tokensOf(passed, alice).clue).toBe(1);
    expect(passed.cards[study]!.tokens.clue).toBe(1);
  });

  it('discovers nothing on a pass when the clues were taken off while the test was open', () => {
    const { context, state } = aliceInStudy.start();
    const removeBothClues: Command = {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: study, token: 'clue', delta: -2 },
    };

    const passed = stateAfter(
      context,
      state,
      investigate,
      removeBothClues,
      answer('investigate:alice', 'pass'),
    );

    expect(tokensOf(passed, alice).clue).toBe(0);
    expect(passed.pending).toEqual([]);
  });

  it('discovers only the clues left when some were taken off while the test was open', () => {
    const { context, state } = aliceInStudy.start();
    const removeOneClue: Command = {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: study, token: 'clue', delta: -1 },
    };

    const passed = stateAfter(
      context,
      state,
      investigate,
      removeOneClue,
      answer('investigate:alice', 'pass', 2),
    );

    expect(tokensOf(passed, alice).clue).toBe(1);
  });

  it('discovers the number of clues the players confirm', () => {
    const { context, state } = aliceInStudy.start();

    const passed = stateAfter(context, state, investigate, answer('investigate:alice', 'pass', 2));

    expect(tokensOf(passed, alice).clue).toBe(2);
    expect(passed.cards[study]!.tokens.clue ?? 0).toBe(0);
  });

  it.each([
    { name: 'more clues than the location has', amount: 3 },
    { name: 'no clue', amount: 0 },
  ])('rejects confirming $name', ({ amount }) => {
    const { context, state } = aliceInStudy.start();
    const asked = stateAfter(context, state, investigate);

    expect(rejectionFrom(context, asked, answer('investigate:alice', 'pass', amount))).toEqual({
      code: 'amountOutOfRange',
      decisionId: decisionId('investigate:alice'),
      optionId: 'pass',
      amount,
      min: 1,
      max: 2,
    });
  });

  it('rejects a count for the fail option', () => {
    const { context, state } = aliceInStudy.start();
    const asked = stateAfter(context, state, investigate);

    expect(rejectionFrom(context, asked, answer('investigate:alice', 'fail', 1))).toEqual({
      code: 'amountNotAdjustable',
      decisionId: decisionId('investigate:alice'),
      optionId: 'fail',
    });
  });

  it('changes nothing on a fail', () => {
    const { context, state } = aliceInStudy.start();

    const failed = stateAfter(context, state, investigate, answer('investigate:alice', 'fail'));

    expect(tokensOf(failed, alice).clue).toBe(0);
    expect(failed.cards[study]!.tokens.clue).toBe(2);
  });

  it('accepts a pass at a location without clues, which discovers nothing', () => {
    const { context, state } = aliceInStudy.start();
    const inHallway = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: hallway,
    });

    const passed = stateAfter(context, inHallway, investigate, answer('investigate:alice', 'pass'));

    expect(tokensOf(passed, alice).clue).toBe(0);
    expect(passed.pending).toEqual([]);
  });

  it('rejects an investigator who is not at a location', () => {
    const { context, state: nowhere } = newGame()
      .withLocation(study, studyCard)
      .withInvestigator(alice)
      .start();

    expect(rejectionFrom(context, nowhere, investigate)).toEqual({
      code: 'investigatorHasNoLocation',
      investigatorId: alice,
    });
  });
});

describe('Investigate another location', () => {
  const attic = instanceId('attic');
  /** Alice in the study; the revealed attic (shroud 1, 1 clue) connects to nothing. */
  const aliceBesideTheAttic = aliceInStudy.withLocation(
    attic,
    blankLocation('attic', { shroud: 1, clues: fixed(1) }),
    { revealed: true },
  );
  const investigateAttic: Command = {
    type: 'Investigate',
    investigatorId: alice,
    locationId: attic,
  };

  it("tests against the attic's shroud 1 and discovers its clue for alice in the study", () => {
    const { context, state } = aliceBesideTheAttic.start();

    const asked = stateAfter(context, state, investigateAttic);
    const passed = stateAfter(context, asked, answer('investigate:alice', 'pass'));

    expect(asked.pending[0]).toMatchObject({
      subject: attic,
      skillTest: { skill: 'intellect', difficulty: 1, action: 'investigate' },
    });
    expect(requireInvestigator(passed, alice)).toMatchObject({ locationId: study });
    expect(tokensOf(passed, alice)).toMatchObject({ clue: 1 });
    expect(passed.cards[attic]!.tokens.clue ?? 0).toBe(0);
  });

  it('rejects the unrevealed hallway, as a card investigates only a revealed location', () => {
    const { context, state } = aliceInStudy.start();

    expect(
      rejectionFrom(context, state, {
        type: 'Investigate',
        investigatorId: alice,
        locationId: hallway,
      }),
    ).toEqual({ code: 'locationUnrevealed', cardId: hallway });
  });

  it('rejects an attic set aside, which is not on the map', () => {
    const { context, state } = aliceInStudy
      .withCard(attic, blankLocation('attic'), { kind: 'setAside' })
      .start();

    expect(rejectionFrom(context, state, investigateAttic)).toEqual({
      code: 'notALocation',
      cardId: attic,
    });
  });
});

describe('Investigate a location investigated with another skill', () => {
  const oldHouse = instanceId('old_house');
  /** "This location is investigated using [willpower] instead of …" */
  const oldHouseCard = blankLocation('old_house', { shroud: 2, investigatedWith: 'willpower' });

  it.each([
    { side: 'revealed', revealed: true, skill: 'willpower' },
    { side: 'unrevealed', revealed: false, skill: 'intellect' },
  ])('tests alice’s $skill at the $side old house', ({ revealed, skill }) => {
    const { context, state } = newGame()
      .withLocation(oldHouse, oldHouseCard, { revealed })
      .withInvestigator(alice, { locationId: oldHouse })
      .start();

    const asked = stateAfter(context, state, { type: 'Investigate', investigatorId: alice });

    expect(asked.pending[0]?.skillTest).toMatchObject({ skill, action: 'investigate' });
  });
});

describe('Investigate at a location with attachments', () => {
  const investigate: Command = { type: 'Investigate', investigatorId: alice };
  const fog = instanceId('fog_card');
  const lastingFog = instanceId('lasting_fog_card');
  const bothFogsInStudy = aliceInStudy
    .withCard(fog, fogCard, attachedTo(study))
    .withCard(lastingFog, lastingFogCard, attachedTo(study));

  it('tests against the printed shroud 3 plus 2 and 1 from the attachments', () => {
    const { context, state } = bothFogsInStudy.start();

    const asked = stateAfter(context, state, investigate);

    expect(asked.pending[0]?.skillTest).toEqual({
      skill: 'intellect',
      difficulty: 6,
      modifiedFrom: {
        printed: 3,
        changes: [
          { cardId: fog, by: 2 },
          { cardId: lastingFog, by: 1 },
        ],
      },
      action: 'investigate',
    });
  });

  it('names each attachment in the trace of the difficulty', () => {
    const { context, state } = bothFogsInStudy.start();

    const asked = stateAfter(context, state, investigate);

    expect(
      asked.pending[0]?.suggestion?.trace.filter((step) => step.target === 'difficulty'),
    ).toEqual([
      { target: 'difficulty', source: { kind: 'baseDifficulty' }, change: 3, total: 3 },
      { target: 'difficulty', source: { kind: 'card', cardId: fog }, change: 2, total: 5 },
      { target: 'difficulty', source: { kind: 'card', cardId: lastingFog }, change: 1, total: 6 },
    ]);
  });

  it('discards the fog on a pass and keeps the lasting fog', () => {
    const { context, state } = bothFogsInStudy.start();

    const asked = stateAfter(context, state, investigate);

    const passed = stateAfter(context, asked, answer('investigate:alice', 'pass'));
    expect(tokensOf(passed, alice).clue).toBe(1);
    expect(passed.order[zoneKey(attachedTo(study))]).toEqual([lastingFog]);
    expect(passed.order[zoneKey({ kind: 'encounterDiscard' })]).toEqual([fog]);
  });

  it('keeps both on a fail', () => {
    const { context, state } = bothFogsInStudy.start();

    const failed = stateAfter(context, state, investigate, answer('investigate:alice', 'fail'));

    expect(failed.order[zoneKey(attachedTo(study))]).toEqual([fog, lastingFog]);
  });
});

describe('Fight', () => {
  const fight: Command = { type: 'Fight', investigatorId: alice, enemyId: ghoul };

  it('asks alice for a combat test against the fight value, passing for the basic 1 damage or more', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const asked = stateAfter(context, state, fight);

    expect(asked.pending[0]).toMatchObject({
      id: 'fight:alice:ghoul',
      prompt: 'decision.fight',
      subject: ghoul,
      skillTest: { skill: 'combat', difficulty: 4, action: 'fight' },
      options: [
        {
          id: 'pass',
          amounts: { amount: { default: 1, min: 1 } },
          commands: [
            {
              type: 'MoveTokens',
              token: 'damage',
              amount: { answer: 'amount' },
              from: 'pool',
              to: { card: ghoul },
            },
            { type: 'EndSkillTest', subject: ghoul, action: 'fight', outcome: 'pass' },
          ],
        },
        {
          id: 'fail',
          commands: [
            { type: 'FailedAttack', investigatorId: alice, enemyId: ghoul, damage: 1 },
            { type: 'EndSkillTest', subject: ghoul, action: 'fight', outcome: 'fail' },
          ],
        },
      ],
    });
  });

  it('deals 1 damage on a pass by default', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();
    const asked = stateAfter(context, state, fight);

    const passed = stateAfter(context, asked, answer('fight:alice:ghoul', 'pass'));

    expect(passed.cards[ghoul]!.tokens.damage).toBe(1);
  });

  it('deals the damage of the weapon used by default', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();
    const asked = stateAfter(context, state, { ...fight, damage: 2 });

    const passed = stateAfter(context, asked, answer('fight:alice:ghoul', 'pass'));

    expect(passed.cards[ghoul]!.tokens.damage).toBe(2);
  });

  it('deals the damage the players confirm, which can defeat the enemy', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();
    const asked = stateAfter(context, state, fight);

    const passed = stateAfter(context, asked, answer('fight:alice:ghoul', 'pass', 3));

    expect(passed.cards[ghoul]!.zone).toEqual({ kind: 'encounterDiscard' });
  });

  it('can attack an unengaged enemy at the location', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const asked = stateAfter(context, state, { type: 'DisengageEnemy', enemyId: ghoul }, fight);

    expect(asked.pending.map((decision) => decision.id)).toEqual(['fight:alice:ghoul']);
  });

  it('rejects attacking an aloof enemy nobody is engaged with', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, aloofGhoul, atLocation(study)).start();

    expect(rejectionFrom(context, state, fight)).toEqual({
      code: 'aloofNotEngaged',
      cardId: ghoul,
    });
  });

  it('can attack an aloof enemy engaged with another investigator at the location', () => {
    const { context, state } = newGame()
      .withLocation(study, studyCard)
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .withCard(ghoul, aloofGhoul, engagedWith(bob))
      .start();

    const asked = stateAfter(context, state, fight);

    expect(asked.pending[0]).toMatchObject({
      id: 'fight:alice:ghoul',
      skillTest: { skill: 'combat', difficulty: 3 },
    });
  });

  it('can attack a massive aloof enemy, which counts as engaged with everyone at its location', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, massiveAloofGhoul, atLocation(study))
      .start();

    const asked = stateAfter(context, state, fight);

    expect(asked.pending[0]).toMatchObject({
      id: 'fight:alice:ghoul',
      skillTest: { skill: 'combat', difficulty: 3 },
    });
  });

  it('rejects an enemy at another location', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, atLocation(hallway)).start();

    expect(rejectionFrom(context, state, fight)).toEqual({
      code: 'investigatorNotAtLocation',
      investigatorId: alice,
      locationId: hallway,
    });
  });

  it('rejects an aloof ghoul in the hallway nobody is engaged with, even at any location', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, aloofGhoul, atLocation(hallway))
      .start();

    expect(rejectionFrom(context, state, { ...fight, atAnyLocation: true })).toEqual({
      code: 'aloofNotEngaged',
      cardId: ghoul,
    });
  });

  it('attacks an aloof ghoul in the hallway nobody is engaged with when the attack ignores aloof', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, aloofGhoul, atLocation(hallway))
      .start();

    const asked = stateAfter(context, state, { ...fight, atAnyLocation: true, ignoreAloof: true });

    expect(asked.pending[0]).toMatchObject({ id: 'fight:alice:ghoul', subject: ghoul });
  });

  it('attacks the ghoul in the hallway when a card lets alice fight at any location', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, atLocation(hallway)).start();

    const asked = stateAfter(context, state, { ...fight, atAnyLocation: true });
    const passed = stateAfter(context, asked, answer('fight:alice:ghoul', 'pass'));

    expect(passed.cards[ghoul]).toMatchObject({ zone: atLocation(hallway), tokens: { damage: 1 } });
  });

  it('rejects an enemy that is not in play', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, ghoulCard, { kind: 'encounterDeck' })
      .start();

    expect(rejectionFrom(context, state, fight)).toEqual({
      code: 'enemyNotInPlay',
      cardId: ghoul,
    });
  });

  it('rejects a damage amount that is not positive', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    expect(rejectionFrom(context, state, { ...fight, damage: 0 })).toEqual({
      code: 'invalidTokenDelta',
      delta: 0,
    });
  });
});

describe('failed Fight', () => {
  /** Alice and bob (2 health left) in the study. */
  const aliceAndHurtBobInStudy = newGame()
    .withLocation(study, studyCard)
    .withInvestigator(alice, { locationId: study })
    .withInvestigator(bob, { locationId: study, health: 3, tokens: { damage: 1 } });
  const fightForTwo: Command = { type: 'Fight', investigatorId: alice, enemyId: ghoul, damage: 2 };

  it('deals the attack`s damage to the other investigator engaged with the enemy, which can defeat them', () => {
    const { context, state } = aliceAndHurtBobInStudy
      .withCard(ghoul, ghoulCard, engagedWith(bob))
      .start();

    const failed = stateAfter(context, state, fightForTwo, answer('fight:alice:ghoul', 'fail'));

    expect(requireInvestigator(failed, bob)).toMatchObject({ health: 3, status: 'defeated' });
    expect(tokensOf(failed, bob)).toMatchObject({ damage: 3 });
  });

  it('deals no damage to bob when the enemy was moved onto alice while the test was open', () => {
    const { context, state } = aliceAndHurtBobInStudy
      .withCard(ghoul, ghoulCard, engagedWith(bob))
      .start();
    const moveOntoAlice: Command = {
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: ghoul, to: engagedWith(alice) },
    };

    const failed = stateAfter(
      context,
      state,
      fightForTwo,
      moveOntoAlice,
      answer('fight:alice:ghoul', 'fail'),
    );

    expect(tokensOf(failed, bob).damage).toBe(1);
  });

  it.each<{ name: string; card: CardStats; zone: Zone; before: Command[] }>([
    { name: 'engaged with the fighter', card: ghoulCard, zone: engagedWith(alice), before: [] },
    {
      name: 'unengaged',
      card: ghoulCard,
      zone: engagedWith(alice),
      before: [{ type: 'DisengageEnemy', enemyId: ghoul }],
    },
    { name: 'massive', card: massiveGhoul, zone: atLocation(study), before: [] },
  ])('deals no damage for an enemy that is $name', ({ card, zone, before }) => {
    const { context, state } = aliceAndHurtBobInStudy.withCard(ghoul, card, zone).start();

    const failed = stateAfter(
      context,
      state,
      ...before,
      fightForTwo,
      answer('fight:alice:ghoul', 'fail'),
    );

    expect(failed.investigators.map((inv) => [inv.id, heldTokens(inv, 'damage')])).toEqual([
      ['alice', 0],
      ['bob', 1],
    ]);
  });
});

describe('Evade', () => {
  const evade: Command = { type: 'Evade', investigatorId: alice, enemyId: ghoul };

  it('asks alice for an agility test against the evade value', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const asked = stateAfter(context, state, evade);

    expect(asked.pending[0]).toMatchObject({
      id: 'evade:alice:ghoul',
      prompt: 'decision.evade',
      skillTest: { skill: 'agility', difficulty: 2 },
    });
  });

  it('exhausts and disengages the enemy on a pass', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();
    const asked = stateAfter(context, state, evade);

    const passed = stateAfter(context, asked, answer('evade:alice:ghoul', 'pass'));

    expect(passed.cards[ghoul]).toMatchObject({ exhausted: true, zone: atLocation(study) });
  });

  it('only disengages an enemy that is already exhausted', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const asked = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul }, evade);

    const events = handle(context, asked, answer('evade:alice:ghoul', 'pass'));

    expect(events.map((event) => event.type)).toEqual([
      'DecisionResolved',
      'SkillTestResolved',
      'EnemyDisengaged',
      'EnemyEvaded',
      'SkillTestEnded',
    ]);
  });

  it('only exhausts an enemy moved off alice while the test was open', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();
    const moveToHallway: Command = {
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: ghoul, to: atLocation(hallway) },
    };

    const passed = stateAfter(
      context,
      state,
      evade,
      moveToHallway,
      answer('evade:alice:ghoul', 'pass'),
    );

    expect(passed.cards[ghoul]).toMatchObject({ exhausted: true, zone: atLocation(hallway) });
  });

  it('only exhausts a massive enemy, which stays engaged with everyone at its location', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, massiveGhoul, atLocation(study))
      .start();
    const asked = stateAfter(context, state, evade);

    const passed = stateAfter(context, asked, answer('evade:alice:ghoul', 'pass'));

    expect(passed.cards[ghoul]).toMatchObject({ exhausted: true, zone: atLocation(study) });
  });

  it('leaves the enemy engaged on a fail', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, engagedWith(alice)).start();
    const asked = stateAfter(context, state, evade);

    const failed = stateAfter(context, asked, answer('evade:alice:ghoul', 'fail'));

    expect(failed.cards[ghoul]).toMatchObject({ exhausted: false, zone: engagedWith(alice) });
  });

  it('rejects an enemy that is not engaged with the investigator', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, atLocation(hallway)).start();

    expect(rejectionFrom(context, state, evade)).toEqual({ code: 'notEngaged', cardId: ghoul });
  });

  it('rejects a ghoul still in the encounter deck, even when alice may evade at any location', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, encounterDeck).start();

    expect(rejectionFrom(context, state, { ...evade, atAnyLocation: true })).toEqual({
      code: 'enemyNotInPlay',
      cardId: ghoul,
    });
  });

  it('exhausts the unengaged ghoul in the hallway when a card lets alice evade at any location', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, ghoulCard, atLocation(hallway)).start();

    const asked = stateAfter(context, state, { ...evade, atAnyLocation: true });
    const passed = stateAfter(context, asked, answer('evade:alice:ghoul', 'pass'));

    expect(passed.cards[ghoul]).toMatchObject({ exhausted: true, zone: atLocation(hallway) });
  });

  it('rejects an aloof enemy at the location that nobody is engaged with', () => {
    const { context, state } = aliceInStudy.withCard(ghoul, aloofGhoul, atLocation(study)).start();

    expect(rejectionFrom(context, state, evade)).toEqual({ code: 'notEngaged', cardId: ghoul });
  });
});

describe('Fight and Evade against values a location changes', () => {
  /** A revealed location whose enemies get +1 fight and +2 evade, where alice is engaged with the ghoul (fight 4, evade 2). */
  const ghoulOnAliceInDarkHall = newGame()
    .withLocation(
      hallway,
      blankLocation('dark_hall', {
        modifiers: [
          { value: 'fight', of: 'enemiesHere', by: 1 },
          { value: 'evade', of: 'enemiesHere', by: 2 },
        ],
      }),
      { revealed: true },
    )
    .withInvestigator(alice, { locationId: hallway })
    .withCard(ghoul, ghoulCard, engagedWith(alice));

  it.each<{ action: Command; skillTest: object }>([
    {
      action: { type: 'Fight', investigatorId: alice, enemyId: ghoul },
      skillTest: {
        skill: 'combat',
        difficulty: 5,
        modifiedFrom: { printed: 4, changes: [{ cardId: hallway, by: 1 }] },
        action: 'fight',
      },
    },
    {
      action: { type: 'Evade', investigatorId: alice, enemyId: ghoul },
      skillTest: {
        skill: 'agility',
        difficulty: 4,
        modifiedFrom: { printed: 2, changes: [{ cardId: hallway, by: 2 }] },
        action: 'evade',
      },
    },
  ])('raises $action.type against the changed value', ({ action, skillTest }) => {
    const { context, state } = ghoulOnAliceInDarkHall.start();

    const asked = stateAfter(context, state, action);

    expect(asked.pending[0]?.skillTest).toEqual(skillTest);
  });
});

describe('revelation test', () => {
  const chill = instanceId('chill');
  const draw: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };
  /** The chilling treachery (willpower 4) on top of the encounter deck, a plain one below it. */
  const chillOnTop = aliceInStudy
    .withCard(chill, chillingTreachery, { kind: 'encounterDeck' })
    .withCard(instanceId('next_card'), plainTreachery, { kind: 'encounterDeck' });

  it('asks the drawer for the test of a treachery that has one', () => {
    const { context, state } = chillOnTop.start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('chill'));

    expect(drawn.pending).toEqual([
      {
        id: 'test:chill',
        kind: 'skillTestResult',
        prompt: 'decision.cardTest',
        subject: chill,
        decider: { kind: 'investigator', investigatorId: alice },
        skillTest: { skill: 'willpower', difficulty: 4 },
        suggestion: expect.objectContaining({ skill: 2, difficulty: 4, outcome: 'fail' }),
        options: [
          {
            id: 'pass',
            label: 'decision.pass',
            commands: [
              { type: 'EndSkillTest', investigatorId: alice, subject: chill, outcome: 'pass' },
            ],
          },
          {
            id: 'fail',
            label: 'decision.fail',
            commands: [
              { type: 'EndSkillTest', investigatorId: alice, subject: chill, outcome: 'fail' },
            ],
          },
        ],
      },
    ]);
  });

  it('keeps the card out of the discard while its revelation is resolved', () => {
    const { context, state } = chillOnTop.start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('chill'));

    expect(drawn.cards[chill]!.zone).toEqual({ kind: 'resolving' });
  });

  it.each(['pass', 'fail'])('discards the card on top of the discard on a %s', (optionId) => {
    const { context, state } = chillOnTop.start();

    const resolved = stateAfter(
      context,
      state,
      draw,
      resolveRevelation('chill'),
      answer('test:chill', optionId),
    );

    expect(resolved.order[zoneKey({ kind: 'encounterDiscard' })]).toEqual([chill]);
  });

  it('leaves what failing costs to the players', () => {
    const { context, state } = chillOnTop.start();

    const failed = stateAfter(
      context,
      state,
      draw,
      resolveRevelation('chill'),
      answer('test:chill', 'fail'),
    );

    expect(failed.pending).toEqual([]);
    expect(tokensOf(failed, alice)).toMatchObject({ damage: 0, horror: 0 });
  });

  it('puts a treachery into the threat area before its test, as its revelation lists them', () => {
    const clinging = instanceId('clinging');
    const { context, state } = aliceInStudy
      .withCard(clinging, clingingTreachery, { kind: 'encounterDeck' })
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('clinging'));
    const answered = stateAfter(context, drawn, answer('test:clinging', 'fail'));

    expect(drawn.cards[clinging]!.zone).toEqual({ kind: 'threatArea', investigatorId: alice });
    expect(answered.cards[clinging]!.zone).toEqual({ kind: 'threatArea', investigatorId: alice });
  });

  it('asks nothing for a treachery without a test', () => {
    const { context, state } = aliceInStudy
      .withCard(instanceId('plain'), plainTreachery, { kind: 'encounterDeck' })
      .start();

    const drawn = stateAfter(context, state, draw);

    expect(drawn.pending).toEqual([]);
  });
});

describe("windows of a card's own test", () => {
  const omen = instanceId('omen');
  const draw: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };
  /**
   * "Revelation – Test [willpower] (4). If you fail, take 2 damage. After you fail this test: take
   * 1 horror. After this test ends: take 1 damage. After you fail to investigate it: take 1 more
   * horror."
   */
  const omenCard = blankTreachery('omen', {
    abilities: [
      whenRevealed(skillTest('willpower', 4, { onFail: [direct(takeDamage(2))] })),
      { window: { on: 'tested', outcome: 'fail' }, effects: [direct(takeHorror(1))] },
      { window: { on: 'testEnded', outcome: 'fail' }, effects: [direct(takeDamage(1))] },
      afterTest('investigate', 'fail', direct(takeHorror(1))),
    ],
  });
  const omenOnTop = aliceInStudy
    .withCard(omen, omenCard, { kind: 'encounterDeck' })
    .withCard(instanceId('next_card'), plainTreachery, { kind: 'encounterDeck' });

  it.each([
    { answered: 'fail', horror: 1, damage: 3 },
    { answered: 'pass', horror: 0, damage: 0 },
  ])(
    'gives alice $horror horror and $damage damage when she answers $answered, not the investigate one',
    ({ answered, horror, damage }) => {
      const { context, state } = omenOnTop.start();
      const asked = stateAfter(context, state, draw, resolveRevelation('omen'));

      const after = stateAfter(context, asked, answer('test:omen', answered));

      expect(tokensOf(after, alice).horror).toBe(horror);
      expect(tokensOf(after, alice).damage).toBe(damage);
    },
  );

  it('takes the fail’s horror before the test’s 2 damage, and the end’s damage after the test ended', () => {
    const { context, state } = omenOnTop.start();
    const asked = stateAfter(context, state, draw, resolveRevelation('omen'));

    const { events } = execute(context, asked, answer('test:omen', 'fail'));

    const steps = events.flatMap((event) => {
      if (event.type === 'TokensChanged' && 'investigatorId' in event)
        return [`${event.token} +${event.delta}`];
      return event.type === 'SkillTestEnded' ? ['test ended'] : [];
    });
    expect(steps).toEqual(['horror +1', 'damage +2', 'test ended', 'damage +1']);
  });
});

describe('test of either of two skills', () => {
  const sway = instanceId('sway');
  const swayChoice = decisionId('sway.skill');
  /** A treachery whose revelation tests willpower (3) or agility (3), giving 1 horror on a fail. */
  const swayingTreachery = blankTreachery('swaying_treachery', {
    abilities: [
      whenRevealed(
        skillTestOfEither(swayChoice, ['willpower', 'agility'], 3, {
          onFail: [direct(takeHorror(1))],
        }),
      ),
    ],
  });
  const draw: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it('lets the drawer pick the skill', () => {
    const { context, state } = aliceInStudy
      .withCard(sway, swayingTreachery, { kind: 'encounterDeck' })
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('sway'));

    expect(drawn.pending).toMatchObject([
      {
        id: swayChoice,
        kind: 'chooseOption',
        prompt: 'decision.chooseSkill',
        decider: { kind: 'investigator', investigatorId: alice },
        options: [
          { id: 'willpower', label: 'skill.willpower' },
          { id: 'agility', label: 'skill.agility' },
        ],
      },
    ]);
  });

  it.each([
    { skill: 'willpower', result: 'pass', horror: 0 },
    { skill: 'agility', result: 'fail', horror: 1 },
  ])(
    'tests $skill (3) once picked; a $result costs $horror horror',
    ({ skill, result, horror }) => {
      const { context, state } = aliceInStudy
        .withCard(sway, swayingTreachery, { kind: 'encounterDeck' })
        .start();
      const picked = stateAfter(
        context,
        state,
        draw,
        resolveRevelation('sway'),
        answer(swayChoice, skill),
      );

      const resolved = stateAfter(context, picked, answer('test:sway', result));

      expect(picked.pending).toMatchObject([{ skillTest: { skill, difficulty: 3 } }]);
      expect(tokensOf(resolved, alice).horror).toBe(horror);
    },
  );
});

describe('a per-point effect that picks an enemy', () => {
  const hex = instanceId('hex');
  const leftCultist = instanceId('left_cultist');
  const rightCultist = instanceId('right_cultist');
  const cultistCard = blankEnemy('cultist', { traits: [trait('Cultist')] });
  /** A treachery testing willpower (3); each point failed places 1 doom on a Cultist without doom. */
  const hexTreachery = blankTreachery('hex_treachery', {
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          onFail: [
            forEachPoint(
              placeDoomOn(anEnemy({ trait: trait('Cultist'), withoutToken: 'doom' }), 1),
            ),
          ],
        }),
      ),
    ],
  });
  /** Alice in the Study with two Cultists without doom in the Hallway. */
  const twoCultists = newGame()
    .withLocation(study, studyCard, { revealed: true })
    .withLocation(hallway, hallwayCard)
    .withConnection(study, hallway)
    .withInvestigator(alice, { locationId: study })
    .withCard(leftCultist, cultistCard, atLocation(hallway))
    .withCard(rightCultist, cultistCard, atLocation(hallway))
    .withCard(hex, hexTreachery, { kind: 'encounterDeck' });

  it('asks which Cultist gets the first point, then places the second on the other', () => {
    const { context, state } = twoCultists.start();
    const failed = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('hex'),
      { ...answer('test:hex', 'fail'), margin: 2 },
    );

    const placed = stateAfter(context, failed, answer('pick:hex', 'right_cultist'));

    expect(failed.pending).toMatchObject([
      { kind: 'chooseCard', options: [{ id: leftCultist }, { id: rightCultist }] },
    ]);
    expect(placed.cards[rightCultist]?.tokens.doom).toBe(1);
    expect(placed.cards[leftCultist]?.tokens.doom).toBe(1);
  });
});

describe('a per-point discard from the deck', () => {
  const visions = instanceId('visions');
  /** A treachery testing willpower (5); each point failed discards the top card of the deck. */
  const visionsTreachery = blankTreachery('visions_treachery', {
    name: 'Visions',
    abilities: [
      whenRevealed(skillTest('willpower', 5, { onFail: [forEachPoint(discardTopOfDeck(1))] })),
    ],
  });

  it('hands over one discard of 3 cards from alice’s deck when she fails by 3', () => {
    const table = PlayTable.start(
      aliceInStudy.withCard(visions, visionsTreachery, { kind: 'encounterDeck' }),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Visions'));
    table.resolveTest({ failedBy: 3 });

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: alice, amount: 3 },
    ]);
  });

  it('hands over one removal of 2 cards of alice’s deck from the game when each point she fails by removes the top card', () => {
    const fading = instanceId('fading');
    /** A treachery testing willpower (5); each point failed removes the top card of the deck from the game. */
    const fadingTreachery = blankTreachery('fading_treachery', {
      name: 'Fading',
      abilities: [
        whenRevealed(
          skillTest('willpower', 5, { onFail: [forEachPoint(removeTopOfDeckFromGame(1))] }),
        ),
      ],
    });
    const table = PlayTable.start(
      aliceInStudy.withCard(fading, fadingTreachery, { kind: 'encounterDeck' }),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Fading'));
    table.resolveTest({ failedBy: 2 });

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: alice, amount: 2, removedFromGame: true },
    ]);
  });
});

describe('a per-point effect inside a choice the failed test asks', () => {
  const lapse = instanceId('lapse');
  const choiceId = decisionId('lapse_choice');
  /**
   * A treachery testing agility (3); a fail asks to discard an asset or lose 1 resource for each
   * point failed by.
   */
  const lapseTreachery = blankTreachery('lapse_treachery', {
    name: 'Lapse',
    abilities: [
      whenRevealed(
        skillTest('agility', 3, {
          onFail: [
            youMustEither(choiceId, 'lapse.prompt', [
              { id: 'asset', label: 'lapse.asset', effects: [discardAsset()] },
              {
                id: 'resources',
                label: 'lapse.resources',
                effects: [forEachPoint(loseResources(1))],
              },
            ]),
          ],
        }),
      ),
    ],
  });

  /** Alice drawing the Lapse and revealing it, its test open. */
  const aliceTestsTheLapse = () => {
    const table = PlayTable.start(
      aliceInStudy.withCard(lapse, lapseTreachery, { kind: 'encounterDeck' }),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Lapse'));
    return table;
  };

  it('asks how much alice failed by, as an option of the choice reads it', () => {
    const table = aliceTestsTheLapse();

    expect(table.board.decisions[0]?.asksMargin).toEqual(['fail']);
  });

  it('takes 3 of alice’s 5 resources as she fails by 3 and loses resources', () => {
    const table = aliceTestsTheLapse();

    table.resolveTest({ failedBy: 3 });
    table.answerDecision(choiceId, 'lapse.resources');

    expect(table.board.investigator(alice).resources).toBe(2);
  });
});

describe('test of either of two skills that defeats its tester', () => {
  const ruin = instanceId('ruin');
  const ruinChoice = decisionId('ruin.skill');
  /** A treachery testing willpower or agility (3); a fail deals 1 damage, then 1 horror. */
  const ruinousTreachery = blankTreachery('ruinous_treachery', {
    abilities: [
      whenRevealed(
        skillTestOfEither(ruinChoice, ['willpower', 'agility'], 3, {
          onFail: [direct(takeDamage(1)), direct(takeHorror(1))],
        }),
      ),
    ],
  });

  it("drops the fail's horror once its damage defeated the tester", () => {
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true })
      .withInvestigator(alice, { locationId: study, health: 5, tokens: { damage: 4 } })
      .withInvestigator(bob, { locationId: study })
      .withCard(ruin, ruinousTreachery, { kind: 'encounterDeck' })
      .start();
    const picked = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('ruin'),
      answer(ruinChoice, 'agility'),
    );

    const failed = stateAfter(context, picked, answer('test:ruin', 'fail'));

    expect(requireInvestigator(failed, alice)).toMatchObject({ status: 'defeated' });
    expect(tokensOf(failed, alice)).toMatchObject({ horror: 0 });
  });
});

describe('test of either skill against a count the drawer enters', () => {
  const visions = instanceId('visions');
  const visionsChoice = decisionId('visions.skill');
  /** A treachery testing willpower or intellect (X), X the cards in the drawer's hand. */
  const handSizeTreachery = blankTreachery('hand_size_treachery', {
    abilities: [
      whenRevealed(
        skillTestOfEither(visionsChoice, ['willpower', 'intellect'], cardsInYourHand, {
          onFail: [direct(takeHorror(1))],
        }),
      ),
    ],
  });
  const draw: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it('asks for the cards in hand with each skill, from 0 and starting at 5', () => {
    const { context, state } = aliceInStudy
      .withCard(visions, handSizeTreachery, { kind: 'encounterDeck' })
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('visions'));

    expect(drawn.pending).toMatchObject([
      {
        id: visionsChoice,
        options: [
          { id: 'willpower', amounts: { cardsInHand: { default: 5, min: 0 } } },
          { id: 'intellect', amounts: { cardsInHand: { default: 5, min: 0 } } },
        ],
      },
    ]);
  });

  it.each([
    { cardsInHand: 2, difficulty: 2 },
    { cardsInHand: 0, difficulty: 0 },
    { cardsInHand: undefined, difficulty: 5 },
  ])(
    'tests intellect against $difficulty when the drawer holds $cardsInHand cards',
    ({ cardsInHand, difficulty }) => {
      const { context, state } = aliceInStudy
        .withCard(visions, handSizeTreachery, { kind: 'encounterDeck' })
        .start();

      const picked = stateAfter(context, state, draw, resolveRevelation('visions'), {
        type: 'ResolveDecision',
        decisionId: visionsChoice,
        optionId: optionId('intellect'),
        ...(cardsInHand === undefined ? {} : { amounts: { cardsInHand } }),
      });

      expect(picked.pending).toMatchObject([{ skillTest: { skill: 'intellect', difficulty } }]);
    },
  );

  it('refuses fewer than 0 cards in hand', () => {
    const { context, state } = aliceInStudy
      .withCard(visions, handSizeTreachery, { kind: 'encounterDeck' })
      .start();
    const drawn = stateAfter(context, state, draw, resolveRevelation('visions'));

    const rejection = rejectionFrom(context, drawn, {
      type: 'ResolveDecision',
      decisionId: visionsChoice,
      optionId: optionId('willpower'),
      amounts: { cardsInHand: -1 },
    });

    expect(rejection).toMatchObject({ code: 'amountOutOfRange', name: 'cardsInHand', min: 0 });
  });
});

describe('test difficulty from the table', () => {
  const drawnTreachery = instanceId('drawn_treachery');
  const draw: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };
  /** Treacheries testing willpower (2) with +1 for each damage on the drawer, or -1 for each. */
  const perDamageTreachery = blankTreachery('per_damage_treachery', {
    abilities: [
      whenRevealed(
        skillTest('willpower', 2, {
          difficultyChanges: [plusDifficultyPer(statOf(you(), 'damage'))],
        }),
      ),
    ],
  });
  const lessPerDamageTreachery = blankTreachery('less_per_damage_treachery', {
    abilities: [
      whenRevealed(
        skillTest('willpower', 2, {
          difficultyChanges: [plusDifficultyPer(statOf(you(), 'damage'), -1)],
        }),
      ),
    ],
  });
  /** A treachery testing intellect (2), +2 while the drawer has 2 or more clues. */
  const cluesTreachery = blankTreachery('clues_treachery', {
    abilities: [
      whenRevealed(
        skillTest('intellect', 2, {
          difficultyChanges: [
            plusDifficultyIf({ kind: 'valueOf', value: statOf(you(), 'clue'), min: 2 }, 2),
          ],
        }),
      ),
    ],
  });
  /** A treachery testing willpower (2), +2 while an enemy is at the drawer's location. */
  const enemyHereTreachery = blankTreachery('enemy_here_treachery', {
    abilities: [
      whenRevealed(
        skillTest('willpower', 2, {
          difficultyChanges: [
            plusDifficultyIf({ kind: 'countOf', of: eachEnemy({ at: yourLocation() }), min: 1 }, 2),
          ],
        }),
      ),
    ],
  });
  /** The revealed study next to the hallway, before alice joins. */
  const studyNextToHallway = newGame()
    .withLocation(study, studyCard, { revealed: true })
    .withLocation(hallway, hallwayCard)
    .withConnection(study, hallway);

  it.each([
    { damage: 0, difficulty: 2 },
    { damage: 3, difficulty: 5 },
  ])('adds 1 for each damage: with $damage damage it is $difficulty', ({ damage, difficulty }) => {
    const { context, state } = studyNextToHallway
      .withInvestigator(alice, { locationId: study, health: 8, tokens: { damage } })
      .withCard(drawnTreachery, perDamageTreachery, { kind: 'encounterDeck' })
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('drawn_treachery'));

    expect(drawn.pending).toMatchObject([{ skillTest: { skill: 'willpower', difficulty } }]);
  });

  it('never lowers the difficulty below 0', () => {
    const { context, state } = studyNextToHallway
      .withInvestigator(alice, { locationId: study, health: 8, tokens: { damage: 3 } })
      .withCard(drawnTreachery, lessPerDamageTreachery, { kind: 'encounterDeck' })
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('drawn_treachery'));

    expect(drawn.pending).toMatchObject([{ skillTest: { difficulty: 0 } }]);
  });

  it.each([
    { clues: 1, difficulty: 2 },
    { clues: 2, difficulty: 4 },
  ])('adds 2 for 2 or more clues: with $clues clues it is $difficulty', ({ clues, difficulty }) => {
    const { context, state } = studyNextToHallway
      .withInvestigator(alice, { locationId: study, tokens: { clue: clues } })
      .withCard(drawnTreachery, cluesTreachery, { kind: 'encounterDeck' })
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('drawn_treachery'));

    expect(drawn.pending).toMatchObject([{ skillTest: { skill: 'intellect', difficulty } }]);
  });

  it.each([
    { case: 'no enemy', ghoulAt: undefined, difficulty: 2 },
    { case: 'a ghoul in the study', ghoulAt: study, difficulty: 4 },
    { case: 'a ghoul only in the hallway', ghoulAt: hallway, difficulty: 2 },
  ])(
    'adds 2 for an enemy at your location: with $case it is $difficulty',
    ({ ghoulAt, difficulty }) => {
      const setup = studyNextToHallway
        .withInvestigator(alice, { locationId: study })
        .withCard(drawnTreachery, enemyHereTreachery, { kind: 'encounterDeck' });
      const { context, state } = (
        ghoulAt === undefined ? setup : setup.withCard(ghoul, ghoulCard, atLocation(ghoulAt))
      ).start();

      const drawn = stateAfter(context, state, draw, resolveRevelation('drawn_treachery'));

      expect(drawn.pending).toMatchObject([
        { id: 'test:drawn_treachery', skillTest: { difficulty } },
      ]);
    },
  );

  it('adds 1 for each vengeance point in the victory display: 2 + 3 from a cleared ruin and a boa, none from a cleared temple still in play', () => {
    const perVengeanceTreachery = blankTreachery('per_vengeance_treachery', {
      abilities: [
        whenRevealed(
          skillTest('willpower', 2, { difficultyChanges: [plusDifficultyPer(vengeancePoints())] }),
        ),
      ],
    });
    const { context, state } = studyNextToHallway
      .withInvestigator(alice, { locationId: study })
      .withCard(drawnTreachery, perVengeanceTreachery, { kind: 'encounterDeck' })
      .withCard(
        instanceId('cleared_ruin'),
        blankLocation('cleared_ruin', { vengeance: 1 }),
        victoryDisplay,
      )
      .withCard(instanceId('boa'), blankEnemy('boa', { vengeance: 2 }), victoryDisplay)
      .withLocation(
        instanceId('cleared_temple'),
        blankLocation('cleared_temple', { vengeance: 1 }),
        {
          revealed: true,
        },
      )
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('drawn_treachery'));

    expect(drawn.pending).toMatchObject([
      { id: 'test:drawn_treachery', skillTest: { difficulty: 5 } },
    ]);
  });

  it('adds the fight of the ghoul it names, 4, to a test of 0', () => {
    const fightFourGhoul = blankEnemy('fight_four_ghoul', { fight: 4 });
    /** "Test [willpower] (X), where X is the ghoul's fight value." */
    const ghoulFightTreachery = blankTreachery('ghoul_fight_treachery', {
      abilities: [
        whenRevealed(
          skillTest('willpower', 0, {
            difficultyChanges: [plusDifficultyPer(enemyValueOf(eachEnemy(), 'fight'))],
          }),
        ),
      ],
    });
    const { context, state } = studyNextToHallway
      .withInvestigator(alice, { locationId: study })
      .withCard(drawnTreachery, ghoulFightTreachery, { kind: 'encounterDeck' })
      .withCard(ghoul, fightFourGhoul, atLocation(hallway))
      .start();

    const drawn = stateAfter(context, state, draw, resolveRevelation('drawn_treachery'));

    expect(drawn.pending).toMatchObject([
      { id: 'test:drawn_treachery', skillTest: { difficulty: 4 } },
    ]);
  });
});

describe('card-driven skill test', () => {
  it('applies the fail effect of a card the players resolved at the table', () => {
    const { context, state } = aliceInStudy.start();
    const request: Command = {
      type: 'RequestDecision',
      decision: skillTestDecision(
        {
          id: decisionId('mishap'),
          prompt: 'card.mishap',
          decider: { kind: 'investigator', investigatorId: alice },
          test: { skill: 'willpower', difficulty: 3 },
        },
        {
          onPass: [],
          onFail: [takeHorror(2, alice)],
        },
      ),
    };

    const failed = stateAfter(context, state, request, answer('mishap', 'fail'));

    expect(tokensOf(failed, alice).horror).toBe(2);
  });
});
