import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  encounterDeck,
  explore,
  explorationDeck,
  scenarioDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  skillTest,
  whenRevealed,
  byName,
  type CardStats,
} from '@arkham/engine';
import { drawnCards } from './drawnCards';

const study = instanceId('study');
const alder = investigatorId('alder');

/** What `step` does to `table`: the board before it, its events and the board after it. */
const stepOn = (table: PlayTable, step: () => void) => {
  const before = table.board;
  const logged = table.events.length;
  step();
  return { before, events: table.events.slice(logged), after: table.board };
};

describe('drawnCards', () => {
  /** Alder in the Study; `topCard` lies on the encounter deck, a plain treachery under it. */
  const aldersDraw = (topCard: CardStats) =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withCard(instanceId('top_card'), topCard, { kind: 'encounterDeck' })
        .withCard(instanceId('next_card'), blankTreachery('next_card'), {
          kind: 'encounterDeck',
        }),
    );

  it.each([
    { topCard: blankTreachery('top_card'), place: { kind: 'encounterDiscard' } },
    { topCard: blankEnemy('top_card'), place: { kind: 'engaged', investigator: alder } },
  ])('lists a $topCard.typeCode drawn for alder where it went', ({ topCard, place }) => {
    const table = aldersDraw(topCard);

    const { before, events, after } = stepOn(table, () =>
      table.play({ type: 'DrawCard', investigatorId: alder, from: encounterDeck }),
    );

    expect(drawnCards(before, after, events)).toEqual([
      { card: expect.objectContaining({ name: 'top_card' }), drawnFor: alder, place },
    ]);
  });

  it('leaves out a card the revelation dialog shows, while it resolves and once its test is answered', () => {
    const table = aldersDraw(
      blankTreachery('top_card', { abilities: [whenRevealed(skillTest('willpower', 4))] }),
    );

    const drawing = stepOn(table, () =>
      table.play({ type: 'DrawCard', investigatorId: alder, from: encounterDeck }),
    );
    expect(drawnCards(drawing.before, drawing.after, drawing.events)).toEqual([]);
    const resolving = stepOn(table, () => table.resolveRevelation(byName('top_card')));
    expect(drawnCards(resolving.before, resolving.after, resolving.events)).toEqual([]);

    const answering = stepOn(table, () => table.answer(byName('top_card'), 'pass'));

    expect(drawnCards(answering.before, answering.after, answering.events)).toEqual([]);
  });

  it('lists the location alder found exploring, set aside for the players to place', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { symbol: 'square', connectsTo: ['circle'] }), {
          revealed: true,
        })
        .withInvestigator(alder, { locationId: study })
        .withScenarioDecks([explorationDeck])
        .withCard(
          instanceId('river_canyon'),
          blankLocation('river_canyon', { symbol: 'circle' }),
          scenarioDeck(explorationDeck),
        ),
    );

    const { before, events, after } = stepOn(table, () =>
      table.play(explore(alder, explorationDeck)),
    );

    expect(drawnCards(before, after, events)).toEqual([
      {
        card: expect.objectContaining({ name: 'river_canyon' }),
        exploredBy: alder,
        place: { kind: 'setAside' },
      },
    ]);
  });
});
