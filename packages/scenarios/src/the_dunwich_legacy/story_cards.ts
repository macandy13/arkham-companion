import { cardCode, fixed, trait, type CardStats } from '@arkham/engine';

/** Codes of The Dunwich Legacy's story assets that no scenario plays, only the log earns. */
export const DUNWICH_STORY_CARD_CODES = {
  /** Earned in Interlude I, Armitage's Fate, when the investigators rescued him. */
  drHenryArmitage: cardCode('02040'),
} as const;

/**
 * The story assets an interlude lets an investigator earn, entered by hand from ArkhamDB so the
 * campaign log can name them; they join a scenario's card data (Extracurricular Activity's) only
 * for that.
 */
export const dunwichStoryCardDefs: readonly CardStats[] = [
  {
    code: DUNWICH_STORY_CARD_CODES.drHenryArmitage,
    name: 'Dr. Henry Armitage',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Miskatonic')],
    health: fixed(2),
    // His printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    quantity: 1,
  },
];
