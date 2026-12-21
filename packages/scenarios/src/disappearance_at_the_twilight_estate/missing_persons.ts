import {
  cardImagePath,
  investigatorCardStats,
  investigatorCode,
  type CardStats,
  type InvestigatorCard,
} from '@arkham/engine';

/*
 * The four missing persons of The Circle Undone's prologue, the stand-ins the players play
 * instead of their own investigators. Only the stats the engine models are hand-entered from
 * ArkhamDB (05046–05049): health, sanity and the printed skills, with the path of the card's
 * picture on arkhamdb.com, since the missing persons are encounter cards the app's investigator
 * catalog doesn't list. Each one's setup on the card's
 * back is done by hand (`disappearanceAtTheTwilightEstate`).
 */

/** Gavriella Mizrah (05046): health 8, sanity 4, skills 3/2/4/1. */
export const gavriellaMizrah: InvestigatorCard = {
  code: investigatorCode('05046'),
  imageSrc: cardImagePath('/bundles/cards/05046.png'),
  name: 'Gavriella Mizrah',
  health: 8,
  sanity: 4,
  skills: { willpower: 3, intellect: 2, combat: 4, agility: 1 },
};

/** Jerome Davids (05047): health 4, sanity 8, skills 2/4/1/3. */
export const jeromeDavids: InvestigatorCard = {
  code: investigatorCode('05047'),
  imageSrc: cardImagePath('/bundles/cards/05047.png'),
  name: 'Jerome Davids',
  health: 4,
  sanity: 8,
  skills: { willpower: 2, intellect: 4, combat: 1, agility: 3 },
};

/** Valentino Rivas (05048): health 5, sanity 7, skills 1/3/2/4. */
export const valentinoRivas: InvestigatorCard = {
  code: investigatorCode('05048'),
  imageSrc: cardImagePath('/bundles/cards/05048.png'),
  name: 'Valentino Rivas',
  health: 5,
  sanity: 7,
  skills: { willpower: 1, intellect: 3, combat: 2, agility: 4 },
};

/** Penny White (05049): health 7, sanity 5, skills 4/1/3/2. */
export const pennyWhite: InvestigatorCard = {
  code: investigatorCode('05049'),
  imageSrc: cardImagePath('/bundles/cards/05049.png'),
  name: 'Penny White',
  health: 7,
  sanity: 5,
  skills: { willpower: 4, intellect: 1, combat: 3, agility: 2 },
};

/** The four in the campaign guide's order, the prologue's `standIns`. */
export const MISSING_PERSONS: readonly InvestigatorCard[] = [
  gavriellaMizrah,
  jeromeDavids,
  valentinoRivas,
  pennyWhite,
];

/** The missing persons as card data, for the `CardDb` of a game that seats them. */
export const missingPersonsCards: readonly CardStats[] = MISSING_PERSONS.map(investigatorCardStats);
