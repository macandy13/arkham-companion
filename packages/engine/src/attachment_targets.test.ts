import { describe, expect, it } from 'vitest';
import {
  direct,
  atEndOfPhase,
  attachedTo,
  eachInvestigator,
  takeHorror,
  thisLocation,
  attachTo,
  blankLocation,
  blankTreachery,
  encounterDeck,
  encounterDiscard,
  gainSurge,
  ifNoCandidate,
  instanceId,
  investigatorId,
  locationWithMost,
  nearestLocation,
  newGame,
  whenRevealed,
  type Command,
} from './index';
import { answer, resolveRevelation, stateAfter, tokensOf } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const study = instanceId('study');
const door = instanceId('door');
const nextCard = instanceId('next_card');

/**
 * "Attach to the location with the most clues and without a copy of Locked Door attached. If
 * there is no such location, Locked Door gains surge."
 */
const lockingDoor = blankTreachery('locking_door', {
  limit: 'onePerLocation',
  abilities: [
    whenRevealed(attachTo(locationWithMost('clue'))),
    ifNoCandidate(locationWithMost('clue'), whenRevealed(gainSurge())),
  ],
});
const plainTreachery = blankTreachery('plain_treachery');

const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

/**
 * Alice (the lead) and bob in the hall with `hallClues`, the study with `studyClues` (revealed
 * unless `studyRevealed` is false); the door
 * is on top of the encounter deck, then a plain treachery and another one, so the deck isn't
 * reshuffled once it has drawn both.
 */
const doorDrawnWith = ({
  hallClues,
  studyClues,
  studyRevealed = true,
}: {
  hallClues: number;
  studyClues: number;
  studyRevealed?: boolean;
}) =>
  newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true, clues: hallClues })
    .withLocation(study, blankLocation('study'), { revealed: studyRevealed, clues: studyClues })
    .withConnection(hall, study)
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall })
    .withCard(door, lockingDoor, encounterDeck)
    .withCard(nextCard, plainTreachery, encounterDeck)
    .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck);

describe('a treachery that attaches to the location with the most clues (Locked Door)', () => {
  it('attaches to the study with 3 clues, not to the hall alice drew it in', () => {
    const { context, state } = doorDrawnWith({ hallClues: 1, studyClues: 3 }).start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('door'));

    expect(after.cards[door]?.zone).toEqual(attachedTo(study));
    expect(after.cards[nextCard]?.zone).toEqual(encounterDeck);
  });

  it('attaches to the hall when the study already has a copy', () => {
    const { context, state } = doorDrawnWith({ hallClues: 1, studyClues: 3 })
      .withCard(instanceId('old_door'), lockingDoor, attachedTo(study))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('door'));

    expect(after.cards[door]?.zone).toEqual(attachedTo(hall));
  });

  it.each([
    { study: 'revealed', hallClues: 2, studyClues: 2, studyRevealed: true },
    { study: 'unrevealed', hallClues: 0, studyClues: 0, studyRevealed: false },
  ])(
    'asks alice, the lead, between the hall with $hallClues clues and the $study study with $studyClues',
    ({ hallClues, studyClues, studyRevealed }) => {
      const { context, state } = doorDrawnWith({ hallClues, studyClues, studyRevealed }).start();

      const asked = stateAfter(context, state, aliceDraws, resolveRevelation('door'));

      expect(asked.pending).toMatchObject([
        {
          id: 'pick:door',
          kind: 'chooseLocation',
          prompt: 'decision.chooseLocationToAttach',
          decider: { kind: 'lead' },
          options: [{ id: hall }, { id: study }],
        },
      ]);
      const after = stateAfter(context, asked, answer('pick:door', study));
      expect(after.cards[door]?.zone).toEqual(attachedTo(study));
    },
  );

  it('is discarded and surges when both locations have a copy', () => {
    const { context, state } = doorDrawnWith({ hallClues: 1, studyClues: 3 })
      .withCard(instanceId('hall_door'), lockingDoor, attachedTo(hall))
      .withCard(instanceId('study_door'), lockingDoor, attachedTo(study))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('door'));

    expect(after.cards[door]?.zone).toEqual(encounterDiscard);
    expect(after.cards[nextCard]?.zone).toEqual(encounterDiscard);
  });
});

/** "Attach to the nearest location without a copy of [this card] attached" (Fire!). */
const spreadingFire = blankTreachery('spreading_fire', {
  limit: 'onePerLocation',
  abilities: [whenRevealed(attachTo(nearestLocation()))],
});

describe('a treachery that attaches to the nearest location without a copy (Fire!)', () => {
  const cellar = instanceId('cellar');
  const fire = instanceId('fire');
  /**
   * The cellar and the study both connect to the hall, which has a fire, where alice (the lead)
   * draws the next one; a plain treachery below it keeps the emptied deck from reshuffling.
   */
  const fireDrawnInTheHall = () =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withConnection(hall, study)
      .withConnection(hall, cellar)
      .withInvestigator(alice, { locationId: hall })
      .withCard(instanceId('hall_fire'), spreadingFire, attachedTo(hall))
      .withCard(fire, spreadingFire, encounterDeck)
      .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck);

  it('asks alice, the lead, between the study and the cellar, each 1 away', () => {
    const { context, state } = fireDrawnInTheHall().start();

    const asked = stateAfter(context, state, aliceDraws, resolveRevelation('fire'));

    expect(asked.pending).toMatchObject([
      {
        id: 'pick:fire',
        kind: 'chooseLocation',
        prompt: 'decision.chooseLocationToAttach',
        decider: { kind: 'lead' },
        options: [{ id: study }, { id: cellar }],
      },
    ]);
    const after = stateAfter(context, asked, answer('pick:fire', cellar));
    expect(after.cards[fire]?.zone).toEqual(attachedTo(cellar));
  });

  it('is discarded when every location has a copy', () => {
    const { context, state } = fireDrawnInTheHall()
      .withCard(instanceId('study_fire'), spreadingFire, attachedTo(study))
      .withCard(instanceId('cellar_fire'), spreadingFire, attachedTo(cellar))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('fire'));

    expect(after.cards[fire]?.zone).toEqual(encounterDiscard);
  });
});

describe('"this location" (thisLocation)', () => {
  /** "When the investigation phase ends: each investigator at this location takes 1 horror." */
  const scorching = {
    abilities: [
      atEndOfPhase(
        'investigation',
        direct(takeHorror(1, eachInvestigator({ at: thisLocation() }))),
      ),
    ],
  };

  it.each([
    { card: 'the hall itself', hallCard: blankLocation('hall', scorching), attached: undefined },
    {
      card: 'a treachery attached to the hall',
      hallCard: blankLocation('hall'),
      attached: blankTreachery('scorching_treachery', scorching),
    },
  ])(
    'is the hall for $card: alice there takes 1 horror, bob in the study none',
    ({ hallCard, attached }) => {
      const builder = newGame()
        .withLocation(hall, hallCard, { revealed: true })
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: study })
        .withTurnOf(alice);
      const { context, state } = (
        attached ? builder.withCard(instanceId('scorching'), attached, attachedTo(hall)) : builder
      ).start();

      const after = stateAfter(
        context,
        state,
        { type: 'EndTurn', investigatorId: alice },
        { type: 'StartTurn', investigatorId: bob },
        { type: 'EndTurn', investigatorId: bob },
        { type: 'NextPhase' },
      );

      expect([alice, bob].map((id) => tokensOf(after, id).horror)).toEqual([1, 0]);
    },
  );

  it.each([
    { where: 'at this location', who: eachInvestigator({ at: thisLocation() }), horror: 0 },
    { where: 'not at this location', who: eachInvestigator({ notAt: thisLocation() }), horror: 1 },
  ])(
    'is nowhere for a revealed treachery: alice, $where, takes $horror horror',
    ({ who, horror }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(
          instanceId('scorching_revelation'),
          blankTreachery('scorching_revelation', {
            abilities: [whenRevealed(direct(takeHorror(1, who)))],
          }),
          encounterDeck,
        )
        .withCard(nextCard, plainTreachery, encounterDeck)
        .start();

      const after = stateAfter(
        context,
        state,
        aliceDraws,
        resolveRevelation('scorching_revelation'),
      );

      expect(tokensOf(after, alice).horror).toBe(horror);
    },
  );
});
