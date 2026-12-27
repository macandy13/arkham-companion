import { describe, expect, it } from 'vitest';
import {
  cardCode,
  cardName,
  instanceId,
  trait,
  type CardType,
  type EncounterCardView,
} from '@arkham/engine';
import type { SearchFilter } from '@arkham/carddata';
import { deckSearchMatches, genericSearchesBeside } from './deck_search';

/** An encounter card view named `name`, of `type`, with `traits`. */
const card = (name: string, type: CardType, traits: string[] = []): EncounterCardView => ({
  id: instanceId(name),
  code: cardCode(name),
  name: cardName(name),
  type,
  traits: traits.map(trait),
});

describe('deckSearchMatches', () => {
  const swarm = card('Swarm of Rats', 'enemy', ['Creature']);
  const evils = card('Ancient Evils', 'treachery', ['Omen']);
  const ghoul = card('Ravenous Ghoul', 'enemy', ['Ghoul']);
  const minion = card('Ghoul Minion', 'enemy', ['Ghoul']);

  it.each<[string, SearchFilter | undefined, string, boolean, string[]]>([
    [
      'sorts the cards found by name',
      { kind: 'type', type: 'enemy' },
      '',
      false,
      ['Ghoul Minion', 'Ravenous Ghoul', 'Swarm of Rats'],
    ],
    [
      'keeps deck order, the discard pile after, when asked',
      { kind: 'type', type: 'enemy' },
      '',
      true,
      ['Swarm of Rats', 'Ravenous Ghoul', 'Ghoul Minion'],
    ],
    ['matches part of a name in any case', undefined, 'RATS', false, ['Swarm of Rats']],
    [
      'matches the text in a trait and the filter together',
      { kind: 'type', type: 'enemy' },
      'ghoul',
      false,
      ['Ghoul Minion', 'Ravenous Ghoul'],
    ],
    [
      'matches every card for no text and no filter',
      undefined,
      '',
      true,
      ['Swarm of Rats', 'Ancient Evils', 'Ravenous Ghoul', 'Ghoul Minion'],
    ],
  ])('%s', (_, filter, text, inDeckOrder, names) => {
    const deck = [swarm, evils, ghoul];
    const discard = [minion];

    const found = deckSearchMatches(deck, discard, { text, filter }, inDeckOrder);

    expect(found.map((each) => each.name)).toEqual(names);
  });
});

describe('deckSearchMatches with Top 2', () => {
  it('looks only at the deck’s top two cards, never the discard pile', () => {
    const deck = [
      card('Swarm of Rats', 'enemy'),
      card('Ancient Evils', 'treachery'),
      card('Ravenous Ghoul', 'enemy'),
    ];
    const discard = [card('Ghoul Minion', 'enemy')];

    const found = deckSearchMatches(
      deck,
      discard,
      { text: '', filter: { kind: 'top', count: 2 } },
      true,
    );

    expect(found.map((each) => each.name)).toEqual(['Swarm of Rats', 'Ancient Evils']);
  });
});

describe('genericSearchesBeside', () => {
  it.each<[string, SearchFilter[], SearchFilter[]]>([
    [
      'offers every generic filter beside a trait search',
      [{ kind: 'trait', trait: 'Ghoul', type: 'enemy' }],
      [
        { kind: 'type', type: 'enemy' },
        { kind: 'type', type: 'treachery' },
        { kind: 'nonElite' },
        { kind: 'top', count: 9 },
      ],
    ],
    [
      'leaves out the scenario’s own Top 9 and treachery search',
      [
        { kind: 'top', count: 9 },
        { kind: 'type', type: 'treachery' },
      ],
      [{ kind: 'type', type: 'enemy' }, { kind: 'nonElite' }],
    ],
  ])('%s', (_, scenario, generic) => {
    expect(genericSearchesBeside(scenario)).toEqual(generic);
  });
});
