import { cardCode, cardStats, type CardCode, type CardDb } from '@arkham/engine';
import { describe, expect, it } from 'vitest';
import {
  deathsDoorstepCards,
  depthsOfYothCards,
  newHorizonsCards,
  queenOfAshCards,
  smokeAndMirrorsCards,
  spreadingFlamesCards,
  theGatheringCards,
  untamedWildsCards,
  vanishingOfElinaHarperCards,
  witchingHourCards,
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

describe('objectives “at the end of the round”, which wait for the forced abilities of that moment', () => {
  it.each<{ name: string; code: CardCode; cards: CardDb }>([
    { name: 'Journey to the Nexus', code: cardCode('04285'), cards: depthsOfYothCards },
    { name: 'Lost in the Woods', code: cardCode('05053'), cards: witchingHourCards },
    {
      name: 'The Search for Agent Harper',
      code: cardCode('07060'),
      cards: vanishingOfElinaHarperCards,
    },
    { name: "Where There's Smoke...", code: cardCode('12109'), cards: spreadingFlamesCards },
    { name: 'Searching for Dr. Armitage', code: cardCode('12111'), cards: spreadingFlamesCards },
    { name: 'To New Horizons', code: cardCode('13036'), cards: newHorizonsCards },
  ])('has $name ask as an objective', ({ name, code, cards }) => {
    const card = cardStats(cards, code);

    expect(card.name).toBe(name);
    expect(card.abilities).toContainEqual(
      expect.objectContaining({ window: { on: 'roundEnds' }, objective: true }),
    );
  });
});
