import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  boardView,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  threatAreaOf,
  trait,
  type ChaosToken,
  type Difficulty,
  type GameState,
  type ScenarioReference,
  type SkillTest,
  type SkillTestOutcome,
} from '@arkham/engine';
import { afterAnsweredTest, answerTest, codesIn, tokensOf } from '@arkham/engine/test/utils';
import { theDevourerBelow, theGathering, theMidnightMasks } from '../index';

const study = instanceId('study');
const hall = instanceId('hall');
const dread = instanceId('dread');
const cultistHere = instanceId('cultist_here');
const cultistNextDoor = instanceId('cultist_next_door');
const alice = investigatorId('alice');
/** A willpower (3) test of a card, which no location adds a token to. */
const willpowerTest: SkillTest = { skill: 'willpower', difficulty: 3 };
const cultistCard = blankEnemy('cultist', { traits: [trait('Cultist')] });
const ghoulCard = blankEnemy('ghoul', { traits: [trait('Ghoul')] });
const monsterCard = blankEnemy('monster', { traits: [trait('Monster')] });
const ancientOneCard = blankEnemy('ancient_one', { traits: [trait('Ancient One')] });

/**
 * Alice (2 clues) in the study, next to the hall, testing her willpower against the treachery in
 * her threat area, on `difficulty` with the reference card `reference`.
 */
function aliceTesting(reference: ScenarioReference, difficulty: Difficulty) {
  return newGame()
    .withDifficulty(difficulty)
    .withReferenceCard(reference)
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(study, hall)
    .withInvestigator(alice, {
      locationId: study,
      health: 5,
      sanity: 5,
      tokens: { clue: 2 },
    })
    .withCard(dread, blankTreachery('dread'), threatAreaOf(alice));
}

/** The state after Alice answers her test of `dread` with `outcome` for `revealed` and takes its wounds. */
function afterTest(
  table: ReturnType<typeof aliceTesting>,
  outcome: SkillTestOutcome,
  revealed: readonly ChaosToken[],
): GameState {
  return afterAnsweredTest(table, { investigator: alice, card: dread, outcome, revealed });
}

const woundsOf = (state: GameState) => {
  const { damage, horror } = tokensOf(state, alice);
  return { damage, horror };
};

describe('The Gathering reference card', () => {
  it.each([
    { difficulty: 'standard' as const, outcome: 'fail' as const, horror: 1 },
    { difficulty: 'standard' as const, outcome: 'pass' as const, horror: 0 },
    { difficulty: 'hard' as const, outcome: 'fail' as const, horror: 2 },
  ])(
    'makes alice take $horror horror for the cultist on $difficulty when she answers $outcome',
    ({ difficulty, outcome, horror }) => {
      const state = afterTest(aliceTesting(theGathering.reference, difficulty), outcome, [
        'cultist',
      ]);

      expect(woundsOf(state)).toEqual({ damage: 0, horror });
    },
  );

  it.each([
    { difficulty: 'standard' as const, wounds: { damage: 1, horror: 0 } },
    { difficulty: 'hard' as const, wounds: { damage: 1, horror: 1 } },
  ])(
    'wounds alice for the tablet on $difficulty with a Ghoul at her location',
    ({ difficulty, wounds }) => {
      const table = aliceTesting(theGathering.reference, difficulty).withCard(
        instanceId('ghoul'),
        ghoulCard,
        atLocation(study),
      );

      expect(woundsOf(afterTest(table, 'pass', ['tablet']))).toEqual(wounds);
    },
  );

  it.each([
    { difficulty: 'standard' as const, revealing: [] },
    { difficulty: 'hard' as const, revealing: ['cultist'] },
  ])(
    'makes alice reveal another token after $revealing on $difficulty',
    ({ difficulty, revealing }) => {
      const { context, state } = aliceTesting(theGathering.reference, difficulty).start();

      expect(boardView(context, state).revealRules(alice, willpowerTest).revealing).toEqual(
        revealing,
      );
    },
  );

  it.each([
    { outcome: 'fail' as const, ghoul: engagedWith(alice), deck: ['plain'] },
    { outcome: 'pass' as const, ghoul: { kind: 'encounterDeck' }, deck: ['plain', 'ghoul'] },
  ])(
    'engages alice with the Ghoul from under the encounter deck for the skull on hard when she answers $outcome',
    ({ outcome, ghoul, deck }) => {
      const table = aliceTesting(theGathering.reference, 'hard')
        .withCard(instanceId('plain'), blankTreachery('plain'), { kind: 'encounterDeck' })
        .withCard(instanceId('ghoul'), ghoulCard, { kind: 'encounterDeck' });

      const state = afterTest(table, outcome, ['skull']);

      expect(state.cards[instanceId('ghoul')]?.zone).toEqual(ghoul);
      expect(codesIn(state, { kind: 'encounterDeck' })).toEqual(deck);
    },
  );

  it.each([
    { outcome: 'fail' as const, shuffled: true },
    { outcome: 'pass' as const, shuffled: false },
  ])(
    'shuffles the encounter deck after the skull’s search on hard when alice answers $outcome: $shuffled',
    ({ outcome, shuffled }) => {
      const table = aliceTesting(theGathering.reference, 'hard')
        .withCard(instanceId('plain'), blankTreachery('plain'), { kind: 'encounterDeck' })
        .withCard(instanceId('ghoul'), ghoulCard, { kind: 'encounterDeck' });

      const { events } = answerTest(table, {
        investigator: alice,
        card: dread,
        outcome,
        revealed: ['skull'],
      });

      expect(events.some(({ type }) => type === 'DeckShuffled')).toBe(shuffled);
    },
  );
});

describe('The Midnight Masks reference card', () => {
  const withTwoCultists = (difficulty: Difficulty) =>
    aliceTesting(theMidnightMasks.reference, difficulty)
      .withCard(cultistHere, cultistCard, atLocation(study))
      .withCard(cultistNextDoor, cultistCard, atLocation(hall));

  it.each([
    {
      difficulty: 'standard' as const,
      doom: { here: 1, nextDoor: undefined },
      places: 'on the nearest Cultist',
    },
    { difficulty: 'hard' as const, doom: { here: 1, nextDoor: 1 }, places: 'on each Cultist' },
  ])('places 1 doom $places for the cultist on $difficulty', ({ difficulty, doom }) => {
    const state = afterTest(withTwoCultists(difficulty), 'pass', ['cultist']);

    expect({
      here: state.cards[cultistHere]?.tokens.doom,
      nextDoor: state.cards[cultistNextDoor]?.tokens.doom,
    }).toEqual(doom);
  });

  it.each([
    { difficulty: 'standard' as const, outcome: 'fail' as const, clues: { alice: 1, study: 1 } },
    {
      difficulty: 'standard' as const,
      outcome: 'pass' as const,
      clues: { alice: 2, study: undefined },
    },
    { difficulty: 'hard' as const, outcome: 'fail' as const, clues: { alice: 0, study: 2 } },
  ])(
    'leaves alice $clues.alice of her 2 clues for the tablet on $difficulty when she answers $outcome',
    ({ difficulty, outcome, clues }) => {
      const state = afterTest(aliceTesting(theMidnightMasks.reference, difficulty), outcome, [
        'tablet',
      ]);

      expect({
        alice: tokensOf(state, alice).clue,
        study: state.cards[study]?.tokens.clue,
      }).toEqual(clues);
    },
  );

  it.each([
    { cultists: 'with two Cultists in play', table: withTwoCultists('hard'), revealing: [] },
    {
      cultists: 'with no Cultist in play',
      table: aliceTesting(theMidnightMasks.reference, 'hard'),
      revealing: ['cultist'],
    },
  ])(
    'makes alice reveal another token after $revealing on hard $cultists',
    ({ table, revealing }) => {
      const { context, state } = table.start();

      expect(boardView(context, state).revealRules(alice, willpowerTest).revealing).toEqual(
        revealing,
      );
    },
  );
});

describe('The Devourer Below reference card', () => {
  it.each([
    { difficulty: 'standard' as const, doom: 1 },
    { difficulty: 'hard' as const, doom: 2 },
  ])(
    'places $doom doom on the nearest enemy for the cultist on $difficulty',
    ({ difficulty, doom }) => {
      const table = aliceTesting(theDevourerBelow.reference, difficulty).withCard(
        instanceId('monster'),
        monsterCard,
        atLocation(hall),
      );

      const state = afterTest(table, 'pass', ['cultist']);

      expect(state.cards[instanceId('monster')]?.tokens.doom).toBe(doom);
    },
  );

  it.each([
    { difficulty: 'standard' as const, wounds: { damage: 1, horror: 0 } },
    { difficulty: 'hard' as const, wounds: { damage: 1, horror: 1 } },
  ])(
    'wounds alice for the tablet on $difficulty with a Monster at her location',
    ({ difficulty, wounds }) => {
      const table = aliceTesting(theDevourerBelow.reference, difficulty).withCard(
        instanceId('monster'),
        monsterCard,
        atLocation(study),
      );

      expect(woundsOf(afterTest(table, 'pass', ['tablet']))).toEqual(wounds);
    },
  );

  it.each([
    { difficulty: 'standard' as const, ancientOne: 'in play', revealing: ['elderThing'] },
    { difficulty: 'hard' as const, ancientOne: 'in play', revealing: ['elderThing'] },
    { difficulty: 'hard' as const, ancientOne: 'set aside', revealing: [] },
  ])(
    'makes alice reveal another token after $revealing on $difficulty with an Ancient One $ancientOne',
    ({ difficulty, ancientOne, revealing }) => {
      const { context, state } = aliceTesting(theDevourerBelow.reference, difficulty)
        .withCard(
          instanceId('umordhoth'),
          ancientOneCard,
          ancientOne === 'in play' ? atLocation(hall) : { kind: 'setAside' },
        )
        .start();

      expect(boardView(context, state).revealRules(alice, willpowerTest).revealing).toEqual(
        revealing,
      );
    },
  );

  it('engages alice with a Monster from the encounter discard pile for the skull on hard when she fails', () => {
    const table = aliceTesting(theDevourerBelow.reference, 'hard').withCard(
      instanceId('monster'),
      monsterCard,
      { kind: 'encounterDiscard' },
    );

    const state = afterTest(table, 'fail', ['skull']);

    expect(state.cards[instanceId('monster')]?.zone).toEqual(engagedWith(alice));
  });
});
