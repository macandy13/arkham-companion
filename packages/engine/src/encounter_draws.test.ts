import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankEnemy,
  blankLocation,
  atLocation,
  blankTreachery,
  drawnThisPhase,
  drawnThisRound,
  gainSurge,
  ifCondition,
  encounterDeck,
  encounterDiscard,
  execute,
  instanceId,
  investigatorId,
  newGame,
  putIntoThreatArea,
  replay,
  setAside,
  thatCard,
  trait,
  whenRevealed,
  you,
  type InstanceId,
  type Trait,
} from './index';
import { resolveRevelation, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');

describe('the cards each investigator drew from the encounter deck this round', () => {
  const firstTreachery = instanceId('first_treachery');
  const secondTreachery = instanceId('second_treachery');
  const thirdTreachery = instanceId('third_treachery');
  const ghoul = instanceId('ghoul');
  /** An act like Strange Occurrences: "The first treachery you draw from the encounter deck each round gains surge." */
  const surgingAct = blankAct('surging_act', {
    abilities: [
      {
        window: { on: 'drawn', of: 'currentActOrAgenda', filter: { typeCode: 'treachery' } },
        condition: {
          kind: 'valueOf',
          value: drawnThisRound(you(), { typeCode: 'treachery' }),
          max: 1,
        },
        effects: [{ type: 'GainSurge', cardId: thatCard() }],
      },
    ],
  });
  /** The act current, alice in the hall, the encounter deck holding `deck`, top first. */
  const aliceDrawingFrom = (...deck: readonly [InstanceId, 'treachery' | 'enemy'][]) =>
    deck
      .reduce(
        (game, [id, kind]) =>
          game.withCard(id, kind === 'enemy' ? blankEnemy(id) : blankTreachery(id), encounterDeck),
        newGame()
          .withAct(instanceId('act'), surgingAct)
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall }),
      )
      .start();
  const aliceDraws = { type: 'DrawCard', investigatorId: alice, from: encounterDeck } as const;

  it('surges the first treachery alice draws, and not the second it draws for her', () => {
    const { context, state } = aliceDrawingFrom(
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
      [thirdTreachery, 'treachery'],
    );

    const drawn = execute(context, state, aliceDraws).state;

    expect(drawn.meta.encounterDraws).toMatchObject([
      { investigatorId: alice, cardId: firstTreachery },
      { investigatorId: alice, cardId: secondTreachery },
    ]);
  });

  it('surges the first treachery alice draws though its revelation, asked first, already put it into her threat area', () => {
    const binding = instanceId('binding_treachery');
    const { context, state } = newGame()
      .withAct(instanceId('act'), surgingAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(
        binding,
        blankTreachery('binding_treachery', { abilities: [whenRevealed(putIntoThreatArea())] }),
        encounterDeck,
      )
      .withCard(secondTreachery, blankTreachery('second_treachery'), encounterDeck)
      .start();
    const asked = execute(context, state, aliceDraws).state;

    const resolved = execute(context, asked, resolveRevelation('binding_treachery')).state;

    expect(resolved.cards[binding]?.zone).toEqual({ kind: 'threatArea', investigatorId: alice });
    expect(resolved.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      binding,
      secondTreachery,
    ]);
  });

  it('surges the first treachery alice draws after an enemy, which the act does not count', () => {
    const { context, state } = aliceDrawingFrom(
      [ghoul, 'enemy'],
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
    );
    const enemyDrawn = execute(context, state, aliceDraws).state;

    const drawn = execute(context, enemyDrawn, aliceDraws).state;

    expect(drawn.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      ghoul,
      firstTreachery,
      secondTreachery,
    ]);
  });

  it('surges the first treachery alice draws from the deck after one she drew from the discard pile, which the act does not count', () => {
    const { context, state } = newGame()
      .withAct(instanceId('act'), surgingAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(thirdTreachery, blankTreachery('third_treachery'), encounterDiscard)
      .withCard(firstTreachery, blankTreachery('first_treachery'), encounterDeck)
      .withCard(secondTreachery, blankTreachery('second_treachery'), encounterDeck)
      .start();
    const fromTheDiscard = execute(context, state, {
      type: 'DrawCard',
      investigatorId: alice,
      from: encounterDiscard,
      pick: { card: thirdTreachery },
    }).state;

    const drawn = execute(context, fromTheDiscard, aliceDraws).state;

    expect(drawn.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      firstTreachery,
      secondTreachery,
    ]);
  });

  it('surges the first treachery alice draws after bob drew one: each investigator counts their own', () => {
    const bobsFirst = instanceId('bobs_first');
    const bobsSecond = instanceId('bobs_second');
    const alicesFirst = instanceId('alices_first');
    const alicesSecond = instanceId('alices_second');
    const { context, state } = newGame()
      .withAct(instanceId('act'), surgingAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(bobsFirst, blankTreachery('bobs_first'), encounterDeck)
      .withCard(bobsSecond, blankTreachery('bobs_second'), encounterDeck)
      .withCard(alicesFirst, blankTreachery('alices_first'), encounterDeck)
      .withCard(alicesSecond, blankTreachery('alices_second'), encounterDeck)
      .start();
    const bobDrawn = execute(context, state, {
      type: 'DrawCard',
      investigatorId: bob,
      from: encounterDeck,
    }).state;

    const drawn = execute(context, bobDrawn, aliceDraws).state;

    expect(drawn.meta.encounterDraws).toMatchObject([
      { investigatorId: bob, cardId: bobsFirst },
      { investigatorId: bob, cardId: bobsSecond },
      { investigatorId: alice, cardId: alicesFirst },
      { investigatorId: alice, cardId: alicesSecond },
    ]);
  });

  it('counts a treachery a search finds in the deck and alice draws, so it surges like one off the top', () => {
    const { context, state } = aliceDrawingFrom(
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
      [thirdTreachery, 'treachery'],
    );

    const drawn = execute(context, state, {
      type: 'DrawCard',
      investigatorId: alice,
      from: encounterDeck,
      pick: { card: secondTreachery },
    }).state;

    expect(drawn.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      secondTreachery,
      firstTreachery,
    ]);
  });

  it('forgets the round’s draws as the round ends', () => {
    const { context, state } = aliceDrawingFrom([firstTreachery, 'treachery']);
    const drawn = execute(context, state, aliceDraws).state;

    const nextRound = replay([{ type: 'RoundEnded', round: 1 }], drawn);

    expect(drawn.meta.encounterDraws).toHaveLength(1);
    expect(nextRound.meta.encounterDraws).toBeUndefined();
  });
});

describe('the copies anyone drew from the encounter deck this phase (Terror from Beyond)', () => {
  const alicesTerror = instanceId('alices_terror');
  const bobsTerror = instanceId('bobs_terror');
  const filler = instanceId('filler');
  /** "If this is not the first copy of Terror drawn this phase", here: it gains surge. */
  const terror = blankTreachery('terror', {
    abilities: [
      ifCondition(
        { kind: 'valueOf', value: drawnThisPhase({ name: 'terror' }), min: 2 },
        whenRevealed(gainSurge()),
      ),
    ],
  });
  /** Alice and bob in the hall, the encounter deck holding alice's and bob's copies above a filler. */
  const twoCopiesAboveAFiller = () =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(alicesTerror, terror, encounterDeck)
      .withCard(bobsTerror, terror, encounterDeck)
      .withCard(filler, blankTreachery('filler'), encounterDeck)
      .start();
  const draws = (investigator: typeof alice) =>
    ({ type: 'DrawCard', investigatorId: investigator, from: encounterDeck }) as const;

  it('counts alice’s copy for bob’s in the same phase, so his surges into the filler', () => {
    const { context, state } = twoCopiesAboveAFiller();
    const aliceDrew = stateAfter(context, state, draws(alice), resolveRevelation('alices_terror'));

    const bobDrew = stateAfter(context, aliceDrew, draws(bob), resolveRevelation('bobs_terror'));

    expect(bobDrew.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      alicesTerror,
      bobsTerror,
      filler,
    ]);
  });

  it('leaves out alice’s copy from the mythos phase, so bob’s in the investigation phase is the first', () => {
    const { context, state } = twoCopiesAboveAFiller();
    const inTheMythosPhase = replay(
      [{ type: 'PhaseChanged', ended: 'setup', phase: 'mythos', round: 1, steps: [] }],
      state,
    );
    const aliceDrew = stateAfter(
      context,
      inTheMythosPhase,
      draws(alice),
      resolveRevelation('alices_terror'),
    );
    const nextPhase = replay(
      [{ type: 'PhaseChanged', ended: 'mythos', phase: 'investigation', round: 1, steps: [] }],
      aliceDrew,
    );

    const bobDrew = stateAfter(context, nextPhase, draws(bob), resolveRevelation('bobs_terror'));

    expect(bobDrew.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      alicesTerror,
      bobsTerror,
    ]);
  });
});

describe('a devourer that spawns at the farthest [[Broken]] or [[Eerie]] location, or gains surge', () => {
  const nearRuin = instanceId('near_ruin');
  const farCave = instanceId('far_cave');
  const devourer = instanceId('devourer');
  const nextCard = instanceId('next_card');
  const devourerCard = blankEnemy('devourer', {
    keywords: [
      {
        name: 'spawn',
        detail:
          'Farthest [[Broken]] or [[Eerie]] location. If there are no such locations in play, Devourer gains surge',
      },
    ],
  });
  /**
   * Hall - near ruin - far cave in a line, alice in the hall, the ruin and the cave with the
   * traits `ruin` and `cave`; `next_card` lies in the encounter deck.
   */
  const lineWith = ({ ruin, cave }: { ruin: readonly Trait[]; cave: readonly Trait[] }) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(nearRuin, blankLocation('near_ruin', { traits: [...ruin] }))
      .withLocation(farCave, blankLocation('far_cave', { traits: [...cave] }))
      .withConnection(hall, nearRuin)
      .withConnection(nearRuin, farCave)
      .withInvestigator(alice, { locationId: hall });
  const aliceDraws = { type: 'DrawCard', investigatorId: alice, from: encounterDeck } as const;
  const broken = trait('Broken');
  const eerie = trait('Eerie');

  type Spawned = { traits: string; ruin: Trait[]; cave: Trait[]; spawnsAt: InstanceId };
  it.each<Spawned>([
    { traits: 'Broken and Eerie', ruin: [broken], cave: [eerie], spawnsAt: farCave },
    { traits: 'Eerie and Broken', ruin: [eerie], cave: [broken], spawnsAt: farCave },
    { traits: 'Broken and without a trait', ruin: [broken], cave: [], spawnsAt: nearRuin },
  ])(
    'spawns at the $spawnsAt when the ruin and the cave are $traits, and alice draws no second card',
    ({ ruin, cave, spawnsAt }) => {
      const { context, state } = lineWith({ ruin, cave })
        .withCard(devourer, devourerCard, encounterDeck)
        .withCard(nextCard, blankTreachery('next_card'), encounterDeck)
        .start();

      const after = execute(context, state, aliceDraws).state;

      expect(after.cards[devourer]?.zone).toEqual(atLocation(spawnsAt));
      expect(after.cards[nextCard]?.zone).toEqual(encounterDeck);
    },
  );

  it('is discarded with neither trait in play, and alice draws the next card', () => {
    const { context, state } = lineWith({ ruin: [], cave: [] })
      .withCard(devourer, devourerCard, encounterDeck)
      .withCard(nextCard, blankTreachery('next_card'), encounterDeck)
      .withCard(instanceId('bottom_card'), blankTreachery('bottom_card'), encounterDeck)
      .start();

    const after = execute(context, state, aliceDraws).state;

    expect(after.cards[devourer]?.zone).toEqual(encounterDiscard);
    expect(after.meta.encounterDraws).toMatchObject([
      { investigatorId: alice, cardId: devourer },
      { investigatorId: alice, cardId: nextCard },
    ]);
  });

  it('draws nobody a card when an effect spawns it from the set-aside cards with neither trait in play', () => {
    const { context, state } = lineWith({ ruin: [], cave: [] })
      .withCard(devourer, devourerCard, setAside)
      .withCard(nextCard, blankTreachery('next_card'), encounterDeck)
      .start();

    const after = execute(context, state, {
      type: 'SpawnEnemy',
      enemyId: devourer,
      investigatorId: alice,
    }).state;

    expect(after.cards[devourer]?.zone).toEqual(encounterDiscard);
    expect(after.cards[nextCard]?.zone).toEqual(encounterDeck);
  });
});
