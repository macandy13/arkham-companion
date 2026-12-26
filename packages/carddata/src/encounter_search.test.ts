import { describe, expect, it } from 'vitest';
import {
  matchesSearchFilter,
  searchFilterKey,
  searchFiltersOf,
  type SearchableCard,
  type SearchFilter,
} from './encounter_search';

describe('searchFiltersOf', () => {
  it.each<{ case: string; text: string; filters: SearchFilter[] }>([
    {
      case: 'a trait enemy',
      text: '<b>Forced</b> - When this location is revealed: Search the encounter deck and discard pile for a [[Ghoul]] enemy and spawn it at this location.',
      filters: [{ kind: 'trait', trait: 'Ghoul', type: 'enemy' }],
    },
    {
      case: 'either of two traits',
      text: 'If you fail, search the encounter deck and discard pile for a [[Ghoul]] or [[Geist]] enemy and draw it.',
      filters: [
        { kind: 'trait', trait: 'Ghoul', type: 'enemy' },
        { kind: 'trait', trait: 'Geist', type: 'enemy' },
      ],
    },
    {
      case: 'a trait without a type',
      text: 'If you fail by 3 or more, search the encounter deck and discard pile for a [[Dinosaur]] and spawn it engaged with you.',
      filters: [{ kind: 'trait', trait: 'Dinosaur' }],
    },
    {
      case: 'a trait named again in parentheses, once',
      text: 'Search the encounter deck, discard pile, and all in-play areas for 1 [[Civilian]] enemy and add that enemy to the victory display (2 [[Civilian]] enemies instead if playing on Hard or Expert difficulty).',
      filters: [{ kind: 'trait', trait: 'Civilian', type: 'enemy' }],
    },
    {
      case: 'any enemy',
      text: 'Search the encounter deck and discard pile for an enemy and spawn it at this location.',
      filters: [{ kind: 'type', type: 'enemy' }],
    },
    {
      case: 'a non-Elite enemy',
      text: 'Search the encounter deck and discard pile for a non-[[Elite]] enemy and draw it.',
      filters: [{ kind: 'nonElite' }],
    },
    {
      case: 'the top cards for an enemy',
      text: '[fast] During your turn, exhaust Archibald Hudson: Search the top 9 cards of the encounter deck for an enemy, draw it, and shuffle the encounter deck.',
      filters: [
        { kind: 'top', count: 9 },
        { kind: 'type', type: 'enemy' },
      ],
    },
    {
      case: 'a card by its name',
      text: 'Otherwise, search the encounter deck and discard pile for Nahab and spawn her at your location.',
      filters: [{ kind: 'name', name: 'Nahab' }],
    },
    {
      case: 'a copy of a card whose name keeps small words',
      text: 'Search the encounter deck and discard pile for 1 copy of Swarm of Rats and draw it.',
      filters: [{ kind: 'name', name: 'Swarm of Rats' }],
    },
    {
      case: 'a named enemy after "the"',
      text: 'Search the encounter deck, discard pile, and all play areas for The Crawling Mist enemy and remove it from the game.',
      filters: [{ kind: 'name', name: 'The Crawling Mist' }],
    },
    {
      case: 'a name ending in an exclamation mark',
      text: 'Search the encounter deck and discard pile for a copy of Kidnapped! and draw it.',
      filters: [{ kind: 'name', name: 'Kidnapped!' }],
    },
    {
      case: 'two names joined by "and"',
      text: 'Search the encounter deck and discard pile for both copies of Locked Door and both copies of Secrets in the Attic, and remove them from the game.',
      filters: [
        { kind: 'name', name: 'Locked Door' },
        { kind: 'name', name: 'Secrets in the Attic' },
      ],
    },
    {
      case: 'two searches in one sentence',
      text: 'If you are instructed to search the encounter deck for an Acolyte, search the encounter deck for any 1-health [[Cultist]] enemy, instead.',
      filters: [
        { kind: 'name', name: 'Acolyte' },
        { kind: 'trait', trait: 'Cultist', type: 'enemy' },
      ],
    },
    {
      case: 'a colour of card',
      text: 'Search the encounter deck, encounter discard pile, and each play area for all blue and red encounter cards and remove them from the game.',
      filters: [],
    },
    {
      case: 'no search of the encounter deck',
      text: 'Search your deck for a [[Tome]] asset and draw it.',
      filters: [],
    },
  ])('reads $case', ({ text, filters }) => {
    expect(searchFiltersOf(text)).toEqual(filters);
  });
});

describe('matchesSearchFilter', () => {
  const ghoul_minion: SearchableCard = {
    name: 'Ghoul Minion',
    type: 'enemy',
    traits: ['Ghoul', 'Monster'],
  };
  const ghoul_priest: SearchableCard = {
    name: 'Ghoul Priest',
    type: 'enemy',
    traits: ['Humanoid', 'Monster', 'Ghoul', 'Elite'],
  };
  const grasping_hands: SearchableCard = {
    name: 'Grasping Hands',
    type: 'treachery',
    traits: ['Hazard'],
  };

  it.each<{ card: SearchableCard; filter: SearchFilter; matches: boolean }>([
    { card: ghoul_minion, filter: { kind: 'type', type: 'enemy' }, matches: true },
    { card: grasping_hands, filter: { kind: 'type', type: 'enemy' }, matches: false },
    {
      card: ghoul_minion,
      filter: { kind: 'trait', trait: 'Ghoul', type: 'enemy' },
      matches: true,
    },
    {
      card: grasping_hands,
      filter: { kind: 'trait', trait: 'Hazard', type: 'enemy' },
      matches: false,
    },
    { card: grasping_hands, filter: { kind: 'trait', trait: 'Hazard' }, matches: true },
    { card: ghoul_priest, filter: { kind: 'name', name: 'ghoul priest' }, matches: true },
    { card: ghoul_minion, filter: { kind: 'name', name: 'Ghoul Priest' }, matches: false },
    { card: ghoul_minion, filter: { kind: 'nonElite' }, matches: true },
    { card: ghoul_priest, filter: { kind: 'nonElite' }, matches: false },
    { card: grasping_hands, filter: { kind: 'nonElite' }, matches: false },
    { card: grasping_hands, filter: { kind: 'top', count: 9 }, matches: true },
  ])('$card.name against $filter gives $matches', ({ card, filter, matches }) => {
    expect(matchesSearchFilter(card, filter)).toBe(matches);
  });
});

describe('searchFilterKey', () => {
  it.each<{ first: SearchFilter; second: SearchFilter; same: boolean }>([
    {
      first: { kind: 'name', name: 'Swarm of Rats' },
      second: { kind: 'name', name: 'swarm of rats' },
      same: true,
    },
    {
      first: { kind: 'trait', trait: 'Ghoul', type: 'enemy' },
      second: { kind: 'trait', trait: 'Ghoul' },
      same: false,
    },
    { first: { kind: 'top', count: 9 }, second: { kind: 'top', count: 6 }, same: false },
    { first: { kind: 'nonElite' }, second: { kind: 'nonElite' }, same: true },
    {
      first: { kind: 'type', type: 'enemy' },
      second: { kind: 'type', type: 'treachery' },
      same: false,
    },
  ])('is the same for $first and $second: $same', ({ first, second, same }) => {
    expect(searchFilterKey(first) === searchFilterKey(second)).toBe(same);
  });
});
