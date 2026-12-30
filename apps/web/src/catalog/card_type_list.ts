import type { PlayerCardType } from '@arkham/engine';
import type { TFunction } from 'i18next';

/**
 * "assets and events": the player card types an effect names, joined as one list, for the log line
 * and the players' task of a hand discard by type (`DiscardEachCardOfType`, Terror from Beyond).
 */
export function cardTypeList(t: TFunction, types: readonly PlayerCardType[]): string {
  return types.map((type) => t(`log.restricted.cardTypes.${type}`)).join(t('log.restricted.and'));
}
