import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  correctHandSize,
  decisionId,
  eachInvestigator,
  effectiveValue,
  encounterDiscard,
  engagedWith,
  instanceId,
  investigatorId,
  modifiersOn,
  newGame,
  setAside,
  skillValues,
  takeHorror,
  threatAreaOf,
  withModifiedLimits,
  type CardValue,
  type InstanceId,
  boardView,
  enemyAttackList,
  type Command,
  perInvestigator,
  playAreaOf,
  self,
  PlayTable,
  statOf,
  thereAre,
  tokensOn,
  trait,
  you,
  PRINTED_HAND_SIZE,
} from './index';
import { dealDamageTo } from './abilities/dsl';
import { requireInvestigator } from './investigators';
import { requireCard } from './lookup';
import { investigationDifficulty, investigatorOf, rejectionFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const study = instanceId('study');
const hall = instanceId('hall');
const ghoul = instanceId('ghoul');
const fog = instanceId('fog');
const diningHall = instanceId('dining_hall');

/** A ghoul with fight 3 and evade 2. */
const ghoulCard = blankEnemy('ghoul', { fight: 3, evade: 2 });
/** A treachery that gives the card it is attached to +2 shroud. */
const fogCard = blankTreachery('fog', { modifiers: [{ value: 'shroud', of: 'host', by: 2 }] });
/** A location with shroud 1 whose enemies get +1 fight. */
const diningHallCard = blankLocation('dining_hall', {
  shroud: 1,
  modifiers: [{ value: 'fight', of: 'enemiesHere', by: 1 }],
});

/** Alice in the study (shroud 3), next to the hall (shroud 1). */
const aliceInStudy = newGame()
  .withLocation(study, blankLocation('study', { shroud: 3 }), { revealed: true })
  .withLocation(hall, blankLocation('hall', { shroud: 1 }), { revealed: true })
  .withConnection(study, hall)
  .withInvestigator(alice, { locationId: study });

describe('effectiveValue', () => {
  it.each<{ name: string; stat: CardValue; value: number }>([
    { name: 'shroud', stat: 'shroud', value: 3 },
    { name: 'fight, which the study does not print', stat: 'fight', value: 0 },
  ])('is the printed $name without constant abilities', ({ stat, value }) => {
    const { context, state } = aliceInStudy.start();

    expect(effectiveValue(context, state, requireCard(state.cards, study), stat)).toBe(value);
  });

  it.each([
    { name: 'attached to the study', zone: attachedTo(study), shroud: 5 },
    { name: 'attached to the hall', zone: attachedTo(hall), shroud: 3 },
    { name: 'set aside', zone: setAside, shroud: 3 },
  ])('adds the shroud of a card that names its host while $name', ({ zone, shroud }) => {
    const { context, state } = aliceInStudy.withCard(fog, fogCard, zone).start();

    expect(effectiveValue(context, state, requireCard(state.cards, study), 'shroud')).toBe(shroud);
  });

  it('never goes below 0, e.g. -5 shroud on the study (shroud 3)', () => {
    const clearing = blankTreachery('clearing', {
      modifiers: [{ value: 'shroud', of: 'host', by: -5 }],
    });
    const { context, state } = aliceInStudy.withCard(fog, clearing, attachedTo(study)).start();

    expect(effectiveValue(context, state, requireCard(state.cards, study), 'shroud')).toBe(0);
  });

  it.each([
    {
      name: 'unengaged at the revealed dining hall',
      zone: atLocation(diningHall),
      revealed: true,
      fight: 4,
    },
    {
      name: 'engaged with alice at the dining hall',
      zone: engagedWith(alice),
      revealed: true,
      fight: 4,
    },
    { name: 'at the hall', zone: atLocation(hall), revealed: true, fight: 3 },
    {
      name: 'at the unrevealed dining hall',
      zone: atLocation(diningHall),
      revealed: false,
      fight: 3,
    },
  ])('gives an enemy $name the fight its location adds', ({ zone, revealed, fight }) => {
    const { context, state } = newGame()
      .withLocation(diningHall, diningHallCard, { revealed })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: diningHall })
      .withCard(ghoul, ghoulCard, zone)
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'fight')).toBe(fight);
  });
});

describe('effectiveValue with a modifier of each enemy', () => {
  const ritual = instanceId('ritual');
  /** An agenda without a doom threshold whose enemies all get +1 fight while it is the current agenda. */
  const ritualCard = blankAgenda('ritual', null, {
    modifiers: [{ value: 'fight', of: 'eachEnemy', by: 1 }],
  });

  it.each([
    { name: 'at the hall', zone: atLocation(hall), fight: 4 },
    { name: 'engaged with alice', zone: engagedWith(alice), fight: 4 },
    { name: 'set aside', zone: setAside, fight: 3 },
  ])('gives the ghoul (fight 3) $name the fight of the current agenda', ({ zone, fight }) => {
    const { context, state } = aliceInStudy
      .withAgenda(ritual, ritualCard)
      .withCard(ghoul, ghoulCard, zone)
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'fight')).toBe(fight);
  });

  it.each([
    {
      enemy: 'the serpent',
      card: blankEnemy('serpent', { fight: 3, traits: [trait('Serpent')] }),
      fight: 4,
    },
    { enemy: 'the ghoul', card: blankEnemy('ghoul', { fight: 3 }), fight: 3 },
  ])(
    'gives $enemy (fight 3) fight $fight from an agenda raising only each Serpent enemy',
    ({ card, fight }) => {
      const { context, state } = aliceInStudy
        .withAgenda(
          ritual,
          blankAgenda('ritual', null, {
            modifiers: [
              { value: 'fight', of: 'eachEnemy', by: 1, matching: { trait: trait('Serpent') } },
            ],
          }),
        )
        .withCard(instanceId('enemy'), card, atLocation(hall))
        .start();

      expect(
        effectiveValue(context, state, requireCard(state.cards, instanceId('enemy')), 'fight'),
      ).toBe(fight);
    },
  );

  it('gives nothing while the agenda waits under the current one: the ghoul keeps fight 3', () => {
    const { context, state } = aliceInStudy
      .withAgenda(instanceId('first_agenda'), blankAgenda('first_agenda', null))
      .withAgenda(ritual, ritualCard)
      .withCard(ghoul, ghoulCard, atLocation(hall))
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'fight')).toBe(3);
  });
});

describe('effectiveValue with a modifier of each location or enemy a card is attached to', () => {
  const relic = instanceId('relic');
  /** A story asset the act's modifiers look for. */
  const relicCard = blankAsset('relic');
  /** An agenda giving the location the relic is attached to +2 shroud, and the enemy +2 health. */
  const huntCard = blankAgenda('hunt', null, {
    modifiers: [
      { value: 'shroud', of: 'eachLocation', by: 2, matching: { hosting: relicCard.code } },
      { value: 'health', of: 'eachEnemy', by: 2, matching: { hosting: relicCard.code } },
    ],
  });
  const huntWithRelicOn = (host: typeof hall | typeof ghoul) =>
    aliceInStudy
      .withAgenda(instanceId('hunt'), huntCard)
      .withCard(
        ghoul,
        blankEnemy('ghoul', { health: { fixed: 3, perInvestigator: 0 } }),
        atLocation(hall),
      )
      .withCard(relic, relicCard, attachedTo(host))
      .start();

  it.each([
    { location: 'the hall (shroud 1), which holds the relic', id: hall, shroud: 3 },
    { location: 'the study (shroud 3), which does not', id: study, shroud: 3 },
  ])('gives $location shroud $shroud', ({ id, shroud }) => {
    const { context, state } = huntWithRelicOn(hall);

    expect(effectiveValue(context, state, requireCard(state.cards, id), 'shroud')).toBe(shroud);
  });

  it.each([
    { holder: 'the ghoul', host: ghoul, health: 5, hallShroud: 1 },
    { holder: 'the hall', host: hall, health: 3, hallShroud: 3 },
  ])(
    'gives the ghoul (health 3) health $health and the hall shroud $hallShroud while $holder holds the relic',
    ({ host, health, hallShroud }) => {
      const { context, state } = huntWithRelicOn(host);

      expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'health')).toBe(
        health,
      );
      expect(effectiveValue(context, state, requireCard(state.cards, hall), 'shroud')).toBe(
        hallShroud,
      );
    },
  );
});

describe('effectiveValue with a modifier of the location an enemy is at', () => {
  /** "Its location gets +2 shroud." */
  const guardCard = blankEnemy('guard', {
    modifiers: [{ value: 'shroud', of: 'itsLocation', by: 2 }],
  });

  it.each([
    { where: 'at the hall', zone: atLocation(hall), hallShroud: 3, studyShroud: 3 },
    {
      where: 'engaged with alice in the study',
      zone: engagedWith(alice),
      hallShroud: 1,
      studyShroud: 5,
    },
    { where: 'set aside', zone: setAside, hallShroud: 1, studyShroud: 3 },
  ])(
    'gives the hall (shroud 1) shroud $hallShroud and the study (3) $studyShroud with the guard $where',
    ({ zone, hallShroud, studyShroud }) => {
      const { context, state } = aliceInStudy
        .withCard(instanceId('guard'), guardCard, zone)
        .start();

      expect(effectiveValue(context, state, requireCard(state.cards, hall), 'shroud')).toBe(
        hallShroud,
      );
      expect(effectiveValue(context, state, requireCard(state.cards, study), 'shroud')).toBe(
        studyShroud,
      );
    },
  );
});

describe('effectiveValue with an enemy modifier only while at a location without clues', () => {
  /** An agenda giving each enemy +1 fight while it stands at a location with no clues on it. */
  const cluelessHuntCard = blankAgenda('clueless_hunt', null, {
    modifiers: [{ value: 'fight', of: 'eachEnemy', by: 1, whileAtLocationWithout: 'clue' }],
  });

  it.each([
    { where: 'at the hall, which holds no clue', zone: atLocation(hall), hallClues: 0, fight: 4 },
    { where: 'at the hall, which holds 1 clue', zone: atLocation(hall), hallClues: 1, fight: 3 },
    { where: 'set aside, at no location', zone: setAside, hallClues: 0, fight: 3 },
    {
      where: 'engaged with alice in the hall, which holds no clue',
      zone: engagedWith(alice),
      hallClues: 0,
      fight: 4,
    },
  ])('gives the ghoul (fight 3) $where fight $fight', ({ zone, hallClues, fight }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true, clues: hallClues })
      .withInvestigator(alice, { locationId: hall })
      .withAgenda(instanceId('clueless_hunt'), cluelessHuntCard)
      .withCard(ghoul, ghoulCard, zone)
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'fight')).toBe(fight);
  });

  it('gives the ghoul (fight 3) at the unrevealed hall fight 4: a location not yet revealed has no clues on it', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { clues: { fixed: 0, perInvestigator: 2 } }))
      .withInvestigator(alice, { locationId: hall })
      .withAgenda(instanceId('clueless_hunt'), cluelessHuntCard)
      .withCard(ghoul, ghoulCard, atLocation(hall))
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'fight')).toBe(4);
  });
});

describe('effectiveValue with a modifier of the card itself', () => {
  it('adds the shroud a revealed location gives itself: 2 + 1', () => {
    const gloomyCard = blankLocation('gloomy', {
      shroud: 2,
      modifiers: [{ value: 'shroud', of: 'self', by: 1 }],
    });
    const gloomy = instanceId('gloomy');
    const { context, state } = newGame()
      .withLocation(gloomy, gloomyCard, { revealed: true })
      .withInvestigator(alice, { locationId: gloomy })
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, gloomy), 'shroud')).toBe(3);
  });
});

describe('modifiersOn', () => {
  /** A treachery that makes each move of the investigator it threatens cost 1 more. */
  const heavyCard = blankTreachery('heavy', {
    modifiers: [{ value: 'actionCost', of: 'threatArea', actions: ['move'], by: 1 }],
  });
  const heavy = instanceId('heavy');

  it('names the card whose modifier changes the study: the fog attached to it', () => {
    const { context, state } = aliceInStudy.withCard(fog, fogCard, attachedTo(study)).start();

    const active = modifiersOn(context, state, {
      kind: 'card',
      card: requireCard(state.cards, study),
    });

    expect(active).toEqual([
      {
        source: requireCard(state.cards, fog),
        modifier: { value: 'shroud', of: 'host', by: 2 },
        by: 2,
      },
    ]);
  });

  it("gives alice the action cost of the treachery in her threat area, not the study's", () => {
    const { context, state } = aliceInStudy.withCard(heavy, heavyCard, threatAreaOf(alice)).start();

    expect(modifiersOn(context, state, { kind: 'investigator', investigatorId: alice })).toEqual([
      {
        source: requireCard(state.cards, heavy),
        modifier: { value: 'actionCost', of: 'threatArea', actions: ['move'], by: 1 },
        by: 1,
      },
    ]);
    expect(
      modifiersOn(context, state, { kind: 'card', card: requireCard(state.cards, study) }),
    ).toEqual([]);
  });
});

describe('skillValues', () => {
  const dread = instanceId('dread');
  /** Alice (willpower 3, intellect 2, combat 1, agility 4) in the study, combat boosted by 1. */
  const boostedAlice = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(alice, {
      locationId: study,
      skills: { willpower: 3, intellect: 2, combat: 1, agility: 4 },
      skillBoosts: { combat: 1 },
    });

  it.each([
    { name: 'in her threat area', zone: threatAreaOf(alice), willpower: 1 },
    { name: 'set aside', zone: setAside, willpower: 3 },
  ])('adds -2 willpower of a treachery $name to her boosted skills', ({ zone, willpower }) => {
    const { context, state } = boostedAlice
      .withCard(
        dread,
        blankTreachery('dread', { modifiers: [{ value: 'willpower', of: 'threatArea', by: -2 }] }),
        zone,
      )
      .start();

    expect(skillValues(context, state, requireInvestigator(state, alice))).toEqual({
      willpower,
      intellect: 2,
      combat: 2,
      agility: 4,
    });
  });

  it('never goes below 0: intellect 2 with -5', () => {
    const { context, state } = boostedAlice
      .withCard(
        dread,
        blankTreachery('dread', { modifiers: [{ value: 'intellect', of: 'threatArea', by: -5 }] }),
        threatAreaOf(alice),
      )
      .start();

    expect(skillValues(context, state, requireInvestigator(state, alice)).intellect).toBe(0);
  });
});

describe('skillValues with a modifier of each investigator at its location', () => {
  const whisperer = instanceId('whisperer');
  /** An enemy that gives each investigator at its location -1 willpower. */
  const whispererCard = blankEnemy('whisperer', {
    modifiers: [{ value: 'willpower', of: 'investigatorsHere', by: -1 }],
  });
  /** Alice (willpower 3) in the study, next to the hall. */
  const aliceWithWillpower3 = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(study, hall)
    .withInvestigator(alice, {
      locationId: study,
      skills: { willpower: 3, intellect: 2, combat: 1, agility: 4 },
    });

  it.each([
    { name: 'at her location', zone: atLocation(study), willpower: 2 },
    { name: 'engaged with her', zone: engagedWith(alice), willpower: 2 },
    { name: 'at the hall', zone: atLocation(hall), willpower: 3 },
    { name: 'set aside', zone: setAside, willpower: 3 },
  ])('gives alice willpower $willpower with the enemy $name', ({ zone, willpower }) => {
    const { context, state } = aliceWithWillpower3.withCard(whisperer, whispererCard, zone).start();

    expect(skillValues(context, state, requireInvestigator(state, alice)).willpower).toBe(
      willpower,
    );
  });
});

describe('enemy health and attack modifiers', () => {
  const strength = instanceId('strength');
  /** A ghoul with health 3 whose attack deals 1 damage and 1 horror. */
  const brute = blankEnemy('ghoul', {
    fight: 3,
    evade: 2,
    health: { fixed: 3, perInvestigator: 0 },
    damage: 1,
    horror: 1,
  });

  it.each([
    {
      name: '+2 health',
      modifier: { value: 'health', of: 'host', by: 2 } as const,
      defeated: false,
    },
    {
      name: '+2 shroud, which is no health',
      modifier: { value: 'shroud', of: 'host', by: 2 } as const,
      defeated: true,
    },
  ])(
    'a ghoul (health 3) with $name is defeated by 3 damage: $defeated',
    ({ modifier, defeated }) => {
      const { context, state } = aliceInStudy
        .withCard(ghoul, brute, engagedWith(alice))
        .withCard(
          strength,
          blankTreachery('strength', { modifiers: [modifier] }),
          attachedTo(ghoul),
        )
        .start();

      const after = stateAfter(context, state, dealDamageTo(ghoul, 3));

      expect(after.cards[ghoul]?.zone.kind === 'engaged').toBe(!defeated);
    },
  );

  it('shows the ghoul’s raised health on the board: 3 + 2', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, brute, engagedWith(alice))
      .withCard(
        strength,
        blankTreachery('strength', { modifiers: [{ value: 'health', of: 'host', by: 2 }] }),
        attachedTo(ghoul),
      )
      .start();

    expect(boardView(context, state).enemies).toContainEqual(
      expect.objectContaining({ name: 'ghoul', health: 5 }),
    );
  });

  /** A curse: "Attached enemy deals +1 damage and +1 horror." */
  const strengthCurse = blankTreachery('strength', {
    modifiers: [
      { value: 'damage', of: 'host', by: 1 },
      { value: 'horror', of: 'host', by: 1 },
    ],
  });

  it('makes the ghoul’s enemy phase attack deal 2 damage and 2 horror', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, brute, engagedWith(alice))
      .withCard(strength, strengthCurse, attachedTo(ghoul))
      .start();

    expect(enemyAttackList(context, state)).toEqual([
      { enemyId: ghoul, investigatorId: alice, damage: 2, horror: 2 },
    ]);
  });

  it('shows the raised attack in the ghoul’s details', () => {
    const { context, state } = aliceInStudy
      .withCard(ghoul, brute, engagedWith(alice))
      .withCard(strength, strengthCurse, attachedTo(ghoul))
      .start();

    expect(boardView(context, state).enemyStats(ghoul).attack).toEqual({ damage: 2, horror: 2 });
  });
});

describe('a health modifier, by whose health its scope names', () => {
  /** A ghoul with health 3. */
  const healthyGhoul = blankEnemy('ghoul', { health: { fixed: 3, perInvestigator: 0 } });

  it.each([
    { of: 'investigatorsHere' as const, aliceHealth: 7, ghoulHealth: 3 },
    { of: 'enemiesHere' as const, aliceHealth: 8, ghoulHealth: 2 },
  ])(
    '-1 health of $of: alice health $aliceHealth, ghoul $ghoulHealth',
    ({ of, aliceHealth, ghoulHealth }) => {
      const { context, state } = newGame()
        .withLocation(
          study,
          blankLocation('study', { modifiers: [{ value: 'health', of, by: -1 }] }),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: study, health: 8 })
        .withCard(ghoul, healthyGhoul, atLocation(study))
        .start();

      expect(withModifiedLimits(context, state, requireInvestigator(state, alice)).health).toBe(
        aliceHealth,
      );
      expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'health')).toBe(
        ghoulHealth,
      );
    },
  );
});

describe('health and sanity modifiers on an investigator', () => {
  const dread = instanceId('dread');
  /** A treachery that gives the investigator in whose threat area it is -1 sanity. */
  const minusOneSanity = blankTreachery('dread', {
    modifiers: [{ value: 'sanity', of: 'threatArea', by: -1 }],
  });
  /** Alice in the study with health 5 and sanity 5, 3 horror on her. */
  const aliceWithThreeHorror = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(alice, {
      locationId: study,
      health: 5,
      sanity: 5,
      tokens: { horror: 3 },
    });

  it.each([
    { name: 'in her threat area', zone: threatAreaOf(alice), sanity: 4 },
    { name: 'set aside', zone: setAside, sanity: 5 },
  ])('gives alice sanity $sanity with the treachery $name', ({ zone, sanity }) => {
    const { context, state } = aliceWithThreeHorror.withCard(dread, minusOneSanity, zone).start();
    const limits = withModifiedLimits(context, state, requireInvestigator(state, alice));

    expect({ health: limits.health, sanity: limits.sanity }).toEqual({
      health: 5,
      sanity,
    });
  });

  it('never goes below 0: sanity 5 with -7', () => {
    const { context, state } = aliceWithThreeHorror
      .withCard(
        dread,
        blankTreachery('dread', { modifiers: [{ value: 'sanity', of: 'threatArea', by: -7 }] }),
        threatAreaOf(alice),
      )
      .start();

    expect(withModifiedLimits(context, state, requireInvestigator(state, alice)).sanity).toBe(0);
  });

  it.each([
    { by: 'a card effect', command: takeHorror(1, alice) },
    {
      by: 'a correction by hand',
      command: {
        type: 'AdjustInvestigator',
        investigatorId: alice,
        token: 'horror',
        delta: 1,
      } satisfies Command,
    },
  ])(
    'defeats alice by horror at her 4th horror from $by while the treachery is in her threat area',
    ({ command }) => {
      const { context, state } = aliceWithThreeHorror
        .withCard(dread, minusOneSanity, threatAreaOf(alice))
        .start();
      const after = stateAfter(context, state, command);

      expect(investigatorOf(after, alice)).toMatchObject({
        status: 'defeated',
        defeat: { cause: 'horror' },
      });
    },
  );

  it.each([
    {
      value: 'sanity' as const,
      damage: 0,
      horror: 4,
      outcome: 'defeated by horror',
      expected: { status: 'defeated', defeat: { cause: 'horror' } },
    },
    {
      value: 'sanity' as const,
      damage: 0,
      horror: 3,
      outcome: 'active',
      expected: { status: 'active' },
    },
    {
      value: 'health' as const,
      damage: 4,
      horror: 0,
      outcome: 'defeated by damage',
      expected: { status: 'defeated', defeat: { cause: 'damage' } },
    },
  ])(
    'leaves alice (health 5, sanity 5) with $damage damage and $horror horror $outcome as a -1 $value treachery enters her threat area',
    ({ value, damage, horror, expected }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, {
          locationId: study,
          health: 5,
          sanity: 5,
          tokens: { damage, horror },
        })
        .withCard(
          dread,
          blankTreachery('dread', { modifiers: [{ value, of: 'threatArea', by: -1 }] }),
          setAside,
        )
        .start();
      const moved = stateAfter(context, state, {
        type: 'MoveCard',
        cardId: dread,
        to: threatAreaOf(alice),
      });

      expect(investigatorOf(moved, alice)).toMatchObject(expected);
    },
  );
});

describe('modifier amounts per investigator and for each point of a quantity', () => {
  const bob = investigatorId('bob');
  const idol = instanceId('idol');
  /** A ghoul with fight 3 in the study, where alice and bob are. */
  const ghoulInStudy = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(alice, { locationId: study })
    .withInvestigator(bob, { locationId: study })
    .withCard(ghoul, ghoulCard, atLocation(study));

  it('gives the ghoul +1 fight per investigator: 3 + 2 for alice and bob', () => {
    const { context, state } = ghoulInStudy
      .withCard(
        idol,
        blankTreachery('idol', {
          modifiers: [{ value: 'fight', of: 'host', by: perInvestigator(1) }],
        }),
        attachedTo(ghoul),
      )
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'fight')).toBe(5);
  });

  it.each([
    { doom: 0, fight: 3 },
    { doom: 2, fight: 5 },
  ])(
    'gives the ghoul +1 fight for each doom on the idol: $doom doom, fight $fight',
    ({ doom, fight }) => {
      const { context, state } = ghoulInStudy
        .withCard(
          idol,
          blankTreachery('idol', {
            modifiers: [
              { value: 'fight', of: 'host', by: { per: tokensOn(self(), 'doom'), by: 1 } },
            ],
          }),
          attachedTo(ghoul),
          { tokens: { doom } },
        )
        .start();

      expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'fight')).toBe(fight);
    },
  );

  it('gives the ghoul +1 health per investigator for each of the 2 resources on the vault: 1 + 2 × 2', () => {
    const { context, state } = ghoulInStudy
      .withCard(
        idol,
        blankTreachery('vault', {
          modifiers: [
            {
              value: 'health',
              of: 'host',
              by: { per: tokensOn(self(), 'resource'), by: perInvestigator(1) },
            },
          ],
        }),
        attachedTo(ghoul),
        { tokens: { resource: 2 } },
      )
      .start();

    expect(effectiveValue(context, state, requireCard(state.cards, ghoul), 'health')).toBe(5);
  });

  it('gives alice -1 willpower for each clue she has, read by the treachery in her threat area', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study, tokens: { clue: 2 } })
      .withCard(
        idol,
        blankTreachery('idol', {
          modifiers: [
            { value: 'willpower', of: 'threatArea', by: { per: statOf(you(), 'clue'), by: -1 } },
          ],
        }),
        threatAreaOf(alice),
      )
      .start();

    expect(skillValues(context, state, requireInvestigator(state, alice)).willpower).toBe(1);
  });

  it('counts alice’s clues for a ghoul engaged with her: -1 willpower for each clue you have', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study, tokens: { clue: 2 } })
      .withCard(
        ghoul,
        blankEnemy('ghoul', {
          modifiers: [
            { value: 'willpower', of: 'threatArea', by: { per: statOf(you(), 'clue'), by: -1 } },
          ],
        }),
        engagedWith(alice),
      )
      .start();

    expect(skillValues(context, state, requireInvestigator(state, alice)).willpower).toBe(1);
  });
});

describe('an enemy whose health drops to its damage', () => {
  const curse = instanceId('curse');
  /** A ghoul with health 3. */
  const frailGhoul = blankEnemy('ghoul', { health: { fixed: 3, perInvestigator: 0 } });

  it.each([
    { damage: 2, defeated: true },
    { damage: 1, defeated: false },
  ])(
    'defeats the ghoul (health 3) with $damage damage as a -1 health curse attaches to it: $defeated',
    ({ damage, defeated }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(ghoul, frailGhoul, atLocation(study), { tokens: { damage } })
        .withCard(
          curse,
          blankTreachery('curse', { modifiers: [{ value: 'health', of: 'host', by: -1 }] }),
          setAside,
        )
        .start();
      const attached = stateAfter(context, state, {
        type: 'MoveCard',
        cardId: curse,
        to: attachedTo(ghoul),
      });

      expect(boardView(context, attached).enemies.some(({ name }) => name === 'ghoul')).toBe(
        !defeated,
      );
    },
  );

  it('defeats the ghoul (health 3) with 4 damage as the +2 health strength on it is discarded', () => {
    const strength = instanceId('strength');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCard(ghoul, frailGhoul, atLocation(study), { tokens: { damage: 4 } })
      .withCard(
        strength,
        blankTreachery('strength', { modifiers: [{ value: 'health', of: 'host', by: 2 }] }),
        attachedTo(ghoul),
      )
      .start();
    const discarded = stateAfter(context, state, {
      type: 'MoveCard',
      cardId: strength,
      to: encounterDiscard,
    });

    expect(boardView(context, discarded).enemies.some(({ name }) => name === 'ghoul')).toBe(false);
  });
});

describe('a card cost modifier', () => {
  it('raises what each card alice plays costs by 2 while she is in the thicket, not bob’s in the hall', () => {
    const bob = investigatorId('bob');
    const thicket = instanceId('thicket');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(
          thicket,
          blankLocation('thicket', {
            modifiers: [{ value: 'cardCost', of: 'investigatorsHere', by: 2 }],
          }),
          { revealed: true },
        )
        .withConnection(hall, thicket)
        .withInvestigator(alice, { locationId: thicket })
        .withInvestigator(bob, { locationId: hall }),
    );

    expect(table.board.investigator(alice).cardCostChange).toBe(2);
    expect(table.board.investigator(bob).cardCostChange).toBeUndefined();

    table.moveTo(alice, hall, { free: true });

    expect(table.board.investigator(alice).cardCostChange).toBeUndefined();
  });
});

describe('a hand size modifier', () => {
  const shackles = instanceId('shackles');

  it.each([
    { by: -2, handSize: 6 },
    { by: 1, handSize: 9 },
    { by: -10, handSize: 0 },
  ])(
    'shows alice’s hand size as $handSize with a $by hand size treachery in her threat area',
    ({ by, handSize }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(
          shackles,
          blankTreachery('shackles', { modifiers: [{ value: 'handSize', of: 'threatArea', by }] }),
          threatAreaOf(alice),
        )
        .start();

      expect(boardView(context, state).investigator(alice).handSize).toBe(handSize);
    },
  );

  it('raises only alice’s hand size to 10 with a lab assistant in her play area, not bob’s', () => {
    const bob = investigatorId('bob');
    const assistant = instanceId('assistant');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: study })
      .withCard(
        assistant,
        blankAsset('lab_assistant', {
          modifiers: [{ value: 'handSize', of: 'controller', by: 2 }],
        }),
        playAreaOf(alice),
      )
      .start();

    const board = boardView(context, state);
    expect(board.investigator(alice).handSize).toBe(10);
    expect(board.investigator(bob).handSize).toBeUndefined();
  });

  it('lowers alice’s hand size in the study and bob’s in the hall to 6 under an agenda of each investigator -2', () => {
    const bob = investigatorId('bob');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: hall })
      .withAgenda(
        instanceId('lost_memories'),
        blankAgenda('lost_memories', null, {
          modifiers: [{ value: 'handSize', of: 'eachInvestigator', by: -2 }],
        }),
      )
      .start();

    const board = boardView(context, state);
    expect(board.investigator(alice).handSize).toBe(6);
    expect(board.investigator(bob).handSize).toBe(6);
  });

  it.each([
    {
      corrections: [2],
      handSize: 12,
      with: 'a lab assistant and +2 for a card the app doesn’t know',
    },
    { corrections: [2, -2], handSize: 10, with: 'a lab assistant and a +2 taken back' },
    { corrections: [-12], handSize: 0, with: 'a lab assistant and -12' },
  ])('shows alice’s hand size as $handSize with $with', ({ corrections, handSize }) => {
    const assistant = instanceId('assistant');
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCard(
        assistant,
        blankAsset('lab_assistant', {
          modifiers: [{ value: 'handSize', of: 'controller', by: 2 }],
        }),
        playAreaOf(alice),
      )
      .start();

    const corrected = corrections.reduce(
      (current, delta) =>
        stateAfter(context, current, {
          type: 'ManualAdjust',
          adjustment: correctHandSize(alice, delta),
        }),
      state,
    );

    expect(boardView(context, corrected).investigator(alice).handSize).toBe(handSize);
  });

  it.each([
    { counted: 'the +2 alone while the study has her ignore reductions', doom: 1, handSize: 10 },
    { counted: 'both once it doesn’t', doom: 0, handSize: 8 },
  ])(
    'shows alice’s hand size as $handSize with a -2 treachery and a +2 assistant: $counted',
    ({ doom, handSize }) => {
      const { context, state } = newGame()
        .withLocation(
          study,
          blankLocation('study', {
            handSizeNotReducedIf: { kind: 'valueOf', value: tokensOn(self(), 'doom'), min: 1 },
          }),
          { revealed: true, doom },
        )
        .withInvestigator(alice, { locationId: study })
        .withCard(
          instanceId('treachery'),
          blankTreachery('treachery', {
            modifiers: [{ value: 'handSize', of: 'threatArea', by: -2 }],
          }),
          threatAreaOf(alice),
        )
        .withCard(
          instanceId('assistant'),
          blankAsset('lab_assistant', {
            modifiers: [{ value: 'handSize', of: 'controller', by: 2 }],
          }),
          playAreaOf(alice),
        )
        .start();

      expect(boardView(context, state).investigator(alice).handSize ?? PRINTED_HAND_SIZE).toBe(
        handSize,
      );
    },
  );

  it('forgets alice’s own hand size change once it is back at 0', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .start();
    const correct = (delta: number): Command => ({
      type: 'ManualAdjust',
      adjustment: correctHandSize(alice, delta),
    });

    const after = stateAfter(context, stateAfter(context, state, correct(2)), correct(-2));

    expect(investigatorOf(after, alice).handSizeChange).toBeUndefined();
  });

  it.each([0, 0.5])('rejects a hand size change of %s', (delta) => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .start();

    expect(
      rejectionFrom(context, state, {
        type: 'ManualAdjust',
        adjustment: correctHandSize(alice, delta),
      }),
    ).toEqual({ code: 'invalidModifierAmount', amount: delta });
  });

  it('leaves alice’s hand size out while nothing changes the printed 8', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .start();

    expect(boardView(context, state).investigator(alice).handSize).toBeUndefined();
  });
});

describe('a modifier that holds only while its condition does', () => {
  /**
   * Like Screeching Byakhee: +1 fight while engaged with an investigator with remaining sanity 4 or
   * fewer.
   */
  const byakhee = blankEnemy('byakhee', {
    fight: 3,
    modifiers: [
      {
        value: 'fight',
        of: 'self',
        by: 1,
        while: thereAre(
          eachInvestigator({ engagedWith: self(), measuring: { stat: 'remainingSanity', max: 4 } }),
          { min: 1 },
        ),
      },
    ],
  });

  const byakheeId = instanceId('byakhee');
  /** Like Dreams of R'lyeh in a threat area: "You get -1 sanity." */
  const nightmare = blankTreachery('nightmare', {
    modifiers: [{ value: 'sanity', of: 'threatArea', by: -1 }],
  });

  it.each([
    {
      name: 'engaged with alice, 1 horror: 5 sanity left',
      horror: 1,
      nightmare: false,
      zone: engagedWith(alice),
      fight: 3,
    },
    {
      name: 'engaged with alice, 2 horror: 4 sanity left',
      horror: 2,
      nightmare: false,
      zone: engagedWith(alice),
      fight: 4,
    },
    {
      name: 'engaged with alice, 1 horror and -1 sanity from a nightmare: 4 sanity left',
      horror: 1,
      nightmare: true,
      zone: engagedWith(alice),
      fight: 4,
    },
    {
      name: 'unengaged in the hall, alice with 2 horror: 4 sanity left',
      horror: 2,
      nightmare: false,
      zone: atLocation(hall),
      fight: 3,
    },
  ])('has fight $fight $name (sanity 6)', ({ horror, nightmare: dreaming, zone, fight }) => {
    let game = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: study, sanity: 6, tokens: { horror } })
      .withCard(byakheeId, byakhee, zone);
    if (dreaming) game = game.withCard(instanceId('nightmare'), nightmare, threatAreaOf(alice));
    const { context, state } = game.start();

    expect(effectiveValue(context, state, requireCard(state.cards, byakheeId), 'fight')).toBe(
      fight,
    );
  });
});

describe('a location whose shroud changes only while someone investigates it', () => {
  const bob = investigatorId('bob');
  const lake = instanceId('lake');
  const temple = instanceId('temple');
  /** "While you are investigating the lake, it gets +2 shroud for each action you have remaining." */
  const lakeCard = blankLocation('lake', {
    shroud: 2,
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        whileInvestigating: true,
        by: { per: statOf(you(), 'remainingActions'), by: 2 },
      },
    ],
  });
  /** "While you are investigating the temple, if you have 3 or fewer remaining sanity, it gets -2 shroud." */
  const templeCard = blankLocation('temple', {
    shroud: 4,
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        whileInvestigating: true,
        by: -2,
        while: { kind: 'valueOf', value: statOf(you(), 'remainingSanity'), max: 3 },
      },
    ],
  });

  it.each([
    { spentBefore: 0, afterPaying: 2, difficulty: 6 },
    { spentBefore: 2, afterPaying: 0, difficulty: 2 },
  ])(
    'tests alice against $difficulty at the lake (shroud 2) with $afterPaying actions left once she paid for it',
    ({ spentBefore, difficulty }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(lake, lakeCard, { revealed: true })
          .withInvestigator(alice, { locationId: lake })
          .withTurnOf(alice),
      );
      if (spentBefore > 0) table.spendAction(alice, spentBefore);

      expect(table.board.location(lake)).toMatchObject({ shroud: 2 });
      expect(investigationDifficulty(table, alice)).toBe(difficulty);
    },
  );

  it.each([
    { investigator: alice, sanity: 'alice’s 3', difficulty: 2 },
    { investigator: bob, sanity: 'bob’s 4', difficulty: 4 },
  ])(
    'tests against $difficulty at the temple (shroud 4) with $sanity remaining sanity, the other there too',
    ({ investigator, difficulty }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(temple, templeCard, { revealed: true })
          .withInvestigator(alice, { locationId: temple, sanity: 6, tokens: { horror: 3 } })
          .withInvestigator(bob, { locationId: temple, sanity: 6, tokens: { horror: 2 } })
          .withTurnOf(investigator),
      );

      expect(table.board.location(temple)).toMatchObject({ shroud: 4 });
      expect(investigationDifficulty(table, investigator)).toBe(difficulty);
    },
  );
});

describe('a location’s reaction that lowers its shroud for an investigation of it', () => {
  const falls = instanceId('falls');
  const camp = instanceId('camp');
  const reaction = decisionId('falls.reaction');
  /** "[reaction] When you investigate the falls, if you have 3 or fewer remaining sanity: it gets -3 shroud for this investigation." */
  const fallsCard = blankLocation('falls', {
    shroud: 4,
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        whileInvestigating: true,
        by: -3,
        while: { kind: 'valueOf', value: statOf(you(), 'remainingSanity'), max: 3 },
        optional: { id: reaction, prompt: 'use it?', use: 'use it', decline: 'leave it' },
      },
    ],
  });
  /** Alice on her turn at `at`, with `sanity` remaining. */
  const aliceWith = ({ sanity, at = falls }: { sanity: number; at?: InstanceId }) =>
    PlayTable.start(
      newGame()
        .withLocation(falls, fallsCard, { revealed: true })
        .withLocation(camp, blankLocation('camp'), { revealed: true })
        .withInvestigator(alice, { locationId: at, sanity })
        .withTurnOf(alice),
    );

  it.each([
    { answer: 'use it', difficulty: 1 },
    { answer: 'leave it', difficulty: 4 },
  ])(
    'tests alice against $difficulty after she answers “$answer”, for one action',
    ({ answer, difficulty }) => {
      const table = aliceWith({ sanity: 3 });

      table.investigate(alice, { result: 'open' });
      table.answerDecision(reaction, answer);

      expect(table.state.pending).toMatchObject([{ skillTest: { difficulty } }]);
      expect(table.board.investigator(alice).actions).toBe(2);
      expect(table.board.location(falls)).toMatchObject({ shroud: 4 });
    },
  );

  it('asks alice once the rat engaged with her has made its attack of opportunity', () => {
    const rat = instanceId('rat');
    const table = PlayTable.start(
      newGame()
        .withLocation(falls, fallsCard, { revealed: true })
        .withInvestigator(alice, { locationId: falls, sanity: 3 })
        .withCard(rat, blankEnemy('rat'), engagedWith(alice))
        .withTurnOf(alice),
    );

    table.investigate(alice, { result: 'open' });
    expect(table.state.pending.map(({ id }) => id)).not.toContain(reaction);
    table.takeAttackOfOpportunity(rat);
    table.answerDecision(reaction, 'use it');

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 1 } }]);
    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it('tests alice against 4 without a question while its condition doesn’t hold', () => {
    const table = aliceWith({ sanity: 4 });

    table.investigate(alice, { result: 'open' });

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 4 } }]);
  });

  it('tests alice against 4 without a question while a frozen agenda lets nobody trigger reactions', () => {
    const table = PlayTable.start(
      newGame()
        .withAgenda(
          instanceId('agenda'),
          blankAgenda('frozen', perInvestigator(6), {
            restrictions: [{ cannot: ['trigger'], what: 'reactions', of: 'eachInvestigator' }],
          }),
        )
        .withLocation(falls, fallsCard, { revealed: true })
        .withInvestigator(alice, { locationId: falls, sanity: 3 })
        .withTurnOf(alice),
    );

    table.investigate(alice, { result: 'open' });

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 4 } }]);
  });

  it('asks alice as she investigates the falls from the camp, as if she were there', () => {
    const table = aliceWith({ sanity: 3, at: camp });

    table.play({ type: 'Investigate', investigatorId: alice, locationId: falls });
    table.answerDecision(reaction, 'use it');

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 1 } }]);
  });

  it('asks alice as she investigates the falls from a camp whose investigators can’t trigger reactions', () => {
    const silentCamp = blankLocation('silent_camp', {
      restrictions: [{ cannot: ['trigger'], what: 'reactions', of: 'investigatorsHere' }],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(falls, fallsCard, { revealed: true })
        .withLocation(camp, silentCamp, { revealed: true })
        .withInvestigator(alice, { locationId: camp, sanity: 3 })
        .withTurnOf(alice),
    );

    table.play({ type: 'Investigate', investigatorId: alice, locationId: falls });

    expect(table.state.pending.map(({ id }) => id)).toEqual([reaction]);
  });

  it('asks nothing as alice investigates the camp from the falls', () => {
    const table = aliceWith({ sanity: 3 });

    table.play({ type: 'Investigate', investigatorId: alice, locationId: camp });

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 0 } }]);
  });
});

describe('an ally that adds damage to attacks on Monsters while someone controls it', () => {
  const bob = investigatorId('bob');
  const ally = instanceId('ally');
  const enemy = instanceId('enemy');
  /** Like Lita Chantler: investigators at her controller's location deal +1 damage to Monsters. */
  const monsterHunter = blankAsset('monster_hunter', {
    modifiers: [
      {
        value: 'attackDamage',
        of: 'investigatorsHere',
        against: { trait: trait('Monster') },
        by: 1,
        while: thereAre(eachInvestigator({ controlling: self() }), { min: 1 }),
      },
    ],
  });
  const monster = blankEnemy('monster', { traits: [trait('Monster')] });
  const cultist = blankEnemy('cultist');

  it.each([
    {
      name: 'a Monster, the ally in alice’s play area',
      card: monster,
      zone: playAreaOf(alice),
      damage: 2,
    },
    {
      name: 'a cultist, the ally in alice’s play area',
      card: cultist,
      zone: playAreaOf(alice),
      damage: 1,
    },
    {
      name: 'a Monster, the ally at the study, controlled by nobody',
      card: monster,
      zone: atLocation(study),
      damage: 1,
    },
  ])(
    'offers bob in the study $damage damage for a successful attack on $name',
    ({ card, zone, damage }) => {
      const { context, state } = newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withInvestigator(bob, { locationId: study })
        .withCard(ally, monsterHunter, zone)
        .withCard(enemy, card, engagedWith(bob))
        .start();

      const asked = stateAfter(context, state, {
        type: 'Fight',
        investigatorId: bob,
        enemyId: enemy,
      });

      expect(asked.pending[0]?.options.find(({ id }) => id === 'pass')?.amounts?.amount).toEqual({
        default: damage,
        min: 1,
      });
    },
  );
});
