import { cardCode, cardStats, type CardCode, type CardDb } from '@arkham/engine';
import { describe, expect, it } from 'vitest';
import {
  deathsDoorstepCards,
  queenOfAshCards,
  smokeAndMirrorsCards,
  theGatheringCards,
  untamedWildsCards,
} from './index';

describe('cards that act “when the round ends”, before every “at the end of the round”', () => {
  it.each<{ name: string; code: CardCode; cards: CardDb }>([
    { name: 'The Barrier', code: cardCode('01109'), cards: theGatheringCards },
    { name: 'Exploring the Rainforest', code: cardCode('04046'), cards: untamedWildsCards },
    { name: 'Master Bedroom', code: cardCode('05075'), cards: deathsDoorstepCards },
    { name: 'Flash Flood', code: cardCode('12159'), cards: smokeAndMirrorsCards },
    { name: 'Stop the Rite', code: cardCode('12173'), cards: queenOfAshCards },
    { name: 'Dark Magician', code: cardCode('12189'), cards: queenOfAshCards },
  ])('has $name wait for that moment', ({ name, code, cards }) => {
    const card = cardStats(cards, code);

    expect(card.name).toBe(name);
    expect(card.abilities?.map(({ window }) => window.on)).toContain('whenRoundEnds');
  });
});
