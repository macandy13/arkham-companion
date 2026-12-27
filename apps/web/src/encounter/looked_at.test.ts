import { describe, expect, it } from 'vitest';
import { instanceId, type InstanceId } from '@arkham/engine';
import { cardsLookedAt, lookAt } from './looked_at';

const evils = instanceId('ancient_evils');
const remains = instanceId('rotting_remains');
const rats = instanceId('swarm_of_rats');
const ghoul = instanceId('ravenous_ghoul');
const fog = instanceId('obscuring_fog');

describe('cardsLookedAt, Ancient Evils and Rotting Remains looked at on Swarm of Rats, Ravenous Ghoul and Obscuring Fog', () => {
  const look = lookAt([evils, remains], [evils, remains, rats, ghoul, fog]);

  it.each<[string, InstanceId[], InstanceId[]]>([
    ['keeps both while nothing moved', [evils, remains, rats, ghoul, fog], [evils, remains]],
    ['keeps Rotting Remains once Ancient Evils is drawn', [remains, rats, ghoul, fog], [remains]],
    ['keeps both moved among themselves', [remains, evils, rats, ghoul, fog], [remains, evils]],
    [
      'keeps both when Ravenous Ghoul is discarded from below',
      [evils, remains, rats, fog],
      [evils, remains],
    ],
    ['ends the look once the cards below are shuffled', [evils, remains, fog, rats, ghoul], []],
    [
      'ends the look once a card is shuffled in',
      [evils, remains, rats, instanceId('dissonant_voices'), ghoul, fog],
      [],
    ],
    [
      'shows only Rotting Remains once Ancient Evils goes to the bottom',
      [remains, rats, ghoul, fog, evils],
      [remains],
    ],
  ])('%s', (_, deck, known) => {
    expect(cardsLookedAt(look, deck)).toEqual(known);
  });
});
