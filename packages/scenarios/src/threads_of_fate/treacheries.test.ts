import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  blankLocation,
  blankTreachery,
  encounterDeck,
  encounterDiscard,
  instanceId,
  investigatorId,
  newGame,
  outOfGame,
  PlayTable,
  setAside,
} from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { THREADS_OF_FATE_CODES, threadsOfFateCards } from './cards';

const codes = THREADS_OF_FATE_CODES;
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const square = instanceId('square');

describe('The Secret Must Be Kept', () => {
  const secret = instanceId('secret');
  const relicDecksAct1 = cardIn(threadsOfFateCards, codes.theRelicIsMissing);
  const relicDecksAct2 = cardIn(threadsOfFateCards, codes.atTheExhibitCultist);
  const relicDecksAct3 = cardIn(threadsOfFateCards, codes.findTheRelic);
  const alejandrosAct3 = cardIn(threadsOfFateCards, codes.alejandrosPlight);

  /** Alice, alone, about to draw the treachery from the encounter deck. */
  const aliceDrawsTheSecret = () =>
    newGame()
      .withLocation(square, blankLocation('Square'), { revealed: true })
      .withInvestigator(alice, { locationId: square })
      .withCard(secret, cardIn(threadsOfFateCards, codes.theSecretMustBeKept), encounterDeck);

  it.each([
    {
      completed: 'acts 1 and 2 of a deck over, its act 3 still set aside,',
      game: aliceDrawsTheSecret()
        .withCard(instanceId('relic_act_1'), relicDecksAct1, outOfGame)
        .withCard(instanceId('relic_act_2'), relicDecksAct2, outOfGame)
        .withCard(instanceId('relic_act'), relicDecksAct3, setAside),
      difficulty: 3,
      wounds: 1,
    },
    {
      completed: 'one act deck completed',
      game: aliceDrawsTheSecret().withCard(instanceId('relic_act'), relicDecksAct3, outOfGame),
      difficulty: 4,
      wounds: 2,
    },
    {
      completed: 'two act decks completed',
      game: aliceDrawsTheSecret()
        .withCard(instanceId('relic_act'), relicDecksAct3, outOfGame)
        .withCard(instanceId('alejandro_act'), alejandrosAct3, outOfGame),
      difficulty: 5,
      wounds: 3,
    },
  ])(
    'with $completed tests willpower ($difficulty) and deals $wounds damage and $wounds horror at once on a fail',
    ({ game, difficulty, wounds }) => {
      const table = PlayTable.start(game);
      table.drawEncounterCard(alice);
      table.resolveRevelation(secret);
      expect(table.state.pending).toMatchObject([
        { skillTest: { skill: 'willpower', difficulty } },
      ]);

      table.resolveTest('fail');
      table.takeWounds(alice);

      expect(table.board.investigator(alice)).toMatchObject({ damage: wounds, horror: wounds });
      expect(table.state.pending).toEqual([]);
    },
  );

  it('deals nothing when alice passes', () => {
    const table = PlayTable.start(aliceDrawsTheSecret());
    table.drawEncounterCard(alice);
    table.resolveRevelation(secret);

    table.resolveTest('pass');

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(alice)).toMatchObject({ damage: 0, horror: 0 });
  });
});

describe('Nobody’s Home', () => {
  const nobodysHome = instanceId('nobodys_home');
  const next = instanceId('next_treachery');
  const nobodysHomeCard = cardIn(threadsOfFateCards, codes.nobodysHome);

  /** Alice at the Square with `clues` clues, about to draw Nobody's Home, another treachery below it. */
  const aliceDrawsItWith = (clues: number) =>
    PlayTable.start(
      newGame()
        .withLocation(square, blankLocation('Square'), { revealed: true, clues })
        .withInvestigator(alice, { locationId: square })
        .withCard(nobodysHome, nobodysHomeCard, encounterDeck)
        .withCard(next, blankTreachery('next_treachery'), encounterDeck)
        // An empty encounter deck would shuffle the discard pile back in at once.
        .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck),
    );
  /** The same location with 2 clues and Nobody's Home attached, on alice's turn, bob there too. */
  const attachedAtTheSquare = () =>
    PlayTable.start(
      newGame()
        .withLocation(square, blankLocation('Square'), { revealed: true, clues: 2 })
        .withInvestigator(alice, { locationId: square })
        .withInvestigator(bob, { locationId: square })
        .withCard(nobodysHome, nobodysHomeCard, attachedTo(square))
        .withTurnOf(alice),
    );

  it('attaches to alice’s location with 1 clue, without surge', () => {
    const table = aliceDrawsItWith(1);

    table.drawEncounterCard(alice);
    table.resolveRevelation(nobodysHome);

    expect(table.state.cards[nobodysHome]?.zone).toEqual(attachedTo(square));
    expect(table.state.cards[next]?.zone).toEqual(encounterDeck);
  });

  it('is discarded at once and surges at a location without clues, so alice draws the next card', () => {
    const table = aliceDrawsItWith(0);

    table.drawEncounterCard(alice);
    table.resolveRevelation(nobodysHome);

    expect(table.state.cards[nobodysHome]?.zone).toEqual(encounterDiscard);
    expect(table.state.cards[next]?.zone).toEqual(encounterDiscard);
  });

  it('makes alice’s investigation there cost 2 of her 3 actions', () => {
    const table = attachedAtTheSquare();

    table.investigate(alice, { result: 'fail' });

    expect(table.board.investigator(alice).actions).toBe(1);
  });

  it('stays while 1 of the 2 clues is left, and goes with the last one', () => {
    const table = attachedAtTheSquare();

    table.investigate(alice, { result: 'pass', clues: 1 });
    expect(table.state.cards[nobodysHome]?.zone).toEqual(attachedTo(square));
    table.play({ type: 'DiscoverClues', investigatorId: bob, locationId: square, amount: 1 });

    expect(table.state.cards[nobodysHome]?.zone).toEqual(encounterDiscard);
  });
});
