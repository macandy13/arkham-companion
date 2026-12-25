import type { Key } from '@arkham/engine';
import type { TFunction } from 'i18next';

/**
 * A key's name as the players say it, after the chaos token it is (MC8.12b): "Skull key", which
 * names a key on the map, the investigators' cards and the scenario page alike.
 */
export function keyName(key: Key, t: TFunction): string {
  return t('keys.name', { key: t(`chaosToken.${key}`) });
}
