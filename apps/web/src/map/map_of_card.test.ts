import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  instanceId,
  mapId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { mapOfCard } from './map_of_card';

describe('mapOfCard', () => {
  /** The Hallway downstairs; the Attic upstairs, a Swarm of Rats in it; a ghoul set aside. */
  const house = () =>
    PlayTable.start(
      newGame()
        .withLocation(instanceId('hallway'), blankLocation('Hallway'), { map: mapId('downstairs') })
        .withLocation(instanceId('attic'), blankLocation('Attic'), { map: mapId('upstairs') })
        .withCard(instanceId('rats'), blankEnemy('Swarm of Rats'), atLocation(instanceId('attic')))
        .withCard(instanceId('ghoul'), blankEnemy('Ghoul Minion'), { kind: 'setAside' }),
    ).board;

  it.each([
    ['the Attic, its own map', 'attic', mapId('upstairs')],
    ['the Swarm of Rats, the map of the Attic it stands in', 'rats', mapId('upstairs')],
    ['the ghoul set aside, none', 'ghoul', undefined],
  ])('names for %s', (_, card, map) => {
    expect(mapOfCard(house(), instanceId(card))).toBe(map);
  });
});
