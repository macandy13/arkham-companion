import { describe, expect, it } from 'vitest';
import { blankEnemy, cardCode, cardDbFrom, trait } from '.';
import { parseSpawn } from './spawn_instruction';

describe('parseSpawn', () => {
  const nearest = { measure: { kind: 'distance' }, extreme: 'fewest' };
  const farthest = { measure: { kind: 'distance' }, extreme: 'most' };
  const location = { ref: 'eachInPlay', typeCode: 'location' };

  it.each([
    { text: 'Engaged with prey', reads: [{ kind: 'engagedWithPrey' }] },
    { text: 'Cellar.', reads: [{ select: { among: { ...location, name: 'Cellar' } } }] },
    {
      text: 'Any [[Arkham]] location',
      reads: [{ select: { among: { ...location, trait: trait('[[Arkham]]') } } }],
    },
    {
      text: 'Any empty [[Arkham]] location',
      reads: [{ select: { among: { ...location, trait: trait('[[Arkham]]'), empty: true } } }],
    },
    {
      text: 'Farthest empty location',
      reads: [{ select: { among: { ...location, empty: true }, best: farthest } }],
    },
    { text: 'Location nearest to you', reads: [{ select: { among: location, best: nearest } }] },
    {
      text: 'Location with the most clues',
      reads: [
        {
          select: {
            among: location,
            best: { measure: { kind: 'tokens', token: 'clue' }, extreme: 'most' },
          },
        },
      ],
    },
    {
      text: 'Rearmost location.',
      reads: [
        { select: { among: location, best: { measure: { kind: 'column' }, extreme: 'fewest' } } },
      ],
    },
    {
      text: 'Most clues',
      reads: [
        {
          select: {
            among: location,
            best: { measure: { kind: 'tokens', token: 'clue' }, extreme: 'most' },
          },
        },
      ],
    },
    {
      text: 'Fewest breaches',
      reads: [
        {
          select: {
            among: location,
            best: { measure: { kind: 'tokens', token: 'breach' }, extreme: 'fewest' },
          },
        },
      ],
    },
    {
      text: 'Most breaches (or Silver Twilight Lodge if there are no locations in play with breaches on them)',
      reads: [
        {
          select: {
            among: { ...location, holding: { token: 'breach', min: 1 } },
            best: { measure: { kind: 'tokens', token: 'breach' }, extreme: 'most' },
          },
        },
        { select: { among: { ...location, name: 'Silver Twilight Lodge' } } },
      ],
    },
    {
      text: 'Any location connected to yours',
      reads: [{ select: { among: { ...location, connectedTo: { ref: 'windowLocation' } } } }],
    },
    {
      text: 'Attic or Cellar (whichever is nearest to you)',
      reads: [{ select: { among: { ...location, name: ['Attic', 'Cellar'] }, best: nearest } }],
    },
    {
      text: 'Any location (empty, if able)',
      reads: [{ select: { among: { ...location, empty: true } } }, { select: { among: location } }],
    },
    {
      text: 'Any empty location ([[Ancient]], if able)',
      reads: [
        { select: { among: { ...location, empty: true, trait: trait('Ancient') } } },
        { select: { among: { ...location, empty: true } } },
      ],
    },
    {
      text: 'Any empty location (Ancient, if able)',
      reads: [
        { select: { among: { ...location, empty: true, trait: trait('Ancient') } } },
        { select: { among: { ...location, empty: true } } },
      ],
    },
    {
      text: "If Yig is in play, spawn Pit Warden at Yig's location. Otherwise, place Pit Warden in the pursuit area",
      reads: [{ kind: 'locationOfEnemy', name: 'Yig' }, { kind: 'pursuit' }],
    },
    {
      text: 'Farthest [[Shattered]] or [[Extradimensional]] location. If there are no such locations in play, Temporal Devourer gains surge',
      reads: [
        {
          select: {
            among: { ...location, trait: [trait('Shattered'), trait('Extradimensional')] },
            best: farthest,
          },
        },
        { kind: 'surge' },
      ],
    },
    {
      text: 'Nearest [[Woods]] location',
      reads: [{ select: { among: { ...location, trait: [trait('Woods')] }, best: nearest } }],
    },
    {
      text: 'Your House. Otherwise, Rivertown.',
      reads: [
        { select: { among: { ...location, name: 'Your House' } } },
        { select: { among: { ...location, name: 'Rivertown' } } },
      ],
    },
    {
      text: 'Farthest location with at least 2 clues',
      reads: [
        { select: { among: { ...location, holding: { token: 'clue', min: 2 } }, best: farthest } },
      ],
    },
    {
      text: 'Put a random set-aside location into play and spawn Eater of the Depths there.',
      reads: [{ kind: 'randomSetAsideLocation' }],
    },
    {
      text: 'Location with the most [[Cultist]] enemies',
      reads: [
        {
          select: {
            among: location,
            best: {
              measure: { kind: 'enemies', of: { trait: trait('Cultist') } },
              extreme: 'most',
            },
          },
        },
      ],
    },
  ])('reads "$text"', ({ text, reads }) => {
    expect(parseSpawn(text)).toMatchObject(reads);
  });

  it('is read into the card data as it loads', () => {
    const spawner = blankEnemy('spawner', { keywords: [{ name: 'spawn', detail: 'Cellar' }] });

    const loaded = cardDbFrom([spawner]).get(cardCode('spawner'));

    expect(loaded?.spawnAt).toMatchObject([{ select: { among: { name: 'Cellar' } } }]);
  });
});
