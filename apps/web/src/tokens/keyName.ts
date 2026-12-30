import { isKeyColour, type Key } from '@arkham/engine';
import type { TFunction } from 'i18next';

/**
 * The word for a key as the players say it: the chaos token it is ("Skull", MC8.12b) or its
 * colour ("Red", The Innsmouth Conspiracy), as the game log's lines put it in their sentence.
 */
export function keyWord(key: Key, t: TFunction): string {
  return isKeyColour(key) ? t(`keys.colour.${key}`) : t(`chaosToken.${key}`);
}

/**
 * A key's name as the players say it: "Skull key", "Red key", which names a key on the map, the
 * investigators' cards and the scenario page alike. A key lying face down is just a "Face-down
 * key", as nobody may know its colour yet.
 */
export function keyName(key: Key, t: TFunction, faceDown = false): string {
  return faceDown ? t('keys.faceDownName') : t('keys.name', { key: keyWord(key, t) });
}
