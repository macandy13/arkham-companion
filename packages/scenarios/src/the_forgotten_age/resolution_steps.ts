import { byHand, victoryXp, type ResolutionStep } from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from './story';

/**
 * What several of the campaign's scenarios end with, after the Harbinger of Valusia's fate where they read it
 * (`harbingersFate`): the vengeance in the victory display raises Yig's Fury, the victory points
 * are experience, and each investigator who had a Poisoned weakness in their threat area at the
 * end, or as they left the game, adds it to their deck (by hand: the app keeps no decks; the line's
 * text is `<textKeyPrefix>.poisoned`).
 */
export function vengeanceVictoryAndPoison(textKeyPrefix: string): readonly ResolutionStep[] {
  return [
    { kind: 'addVengeance', key: FORGOTTEN_AGE_STORY.yigsFury },
    victoryXp(),
    byHand(`${textKeyPrefix}.poisoned`),
  ];
}
