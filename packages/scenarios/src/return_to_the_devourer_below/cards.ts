import {
  cardCode,
  cardDbWith,
  eachInZone,
  encounterSetCode,
  forEachCard,
  perInvestigator,
  placeResourcesOnSelf,
  self,
  tokensOn,
  whenEntersPlay,
  type CardDb,
  type CardStats,
  type LocationSymbol,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { theDevourerBelowCards } from '../the_devourer_below/cards';
import {
  RETURN_TO_THE_GATHERING_SETS,
  returnToTheGatheringCardDefs,
} from '../return_to_the_gathering/cards';
import { returnToTheMidnightMasksCardDefs } from '../return_to_the_midnight_masks/cards';

/**
 * ArkhamDB encounter set codes of Return to the Devourer Below (Return to the Night of the Zealot,
 * 2017): the scenario's own set, and the two that replace Core Set ones (Ghouls of Umôrdhoth for
 * Ghouls, the Devourer's Cult for the Dark Cult).
 */
export const RETURN_TO_THE_DEVOURER_BELOW_SETS = {
  returnToTheDevourerBelow: encounterSetCode('return_to_the_devourer_below'),
  ghoulsOfUmordhoth: RETURN_TO_THE_GATHERING_SETS.ghoulsOfUmordhoth,
  theDevourersCult: encounterSetCode('the_devourers_cult'),
} as const;

/** ArkhamDB card codes of the Return to cards the scenario definition refers to by name. */
export const RETURN_TO_THE_DEVOURER_BELOW_CODES = {
  arkhamWoodsGreatWillow: cardCode('50033'),
  arkhamWoodsLakeside: cardCode('50034'),
  arkhamWoodsCorpseRiddenClearing: cardCode('50035'),
  arkhamWoodsWoodenBridge: cardCode('50036'),
  vaultOfEarthlyDemise: cardCode('50032b'),
} as const;

const sets = RETURN_TO_THE_DEVOURER_BELOW_SETS;
const build = setBuilders(sets.returnToTheDevourerBelow);
const woods = ['Woods'];
/** The resources on the Vault of Earthly Demise, X of its "+X fight" and "+X health". */
const vaultResources = tokensOn(self(), 'resource');

/** A new Arkham Woods: unrevealed like the Core Set's six, its revealed side linked to one other. */
function arkhamWoods(
  code: string,
  stats: {
    symbol: LocationSymbol;
    connectsTo: readonly LocationSymbol[];
    shroud: number;
  },
): CardStats {
  return build.location({
    code,
    name: 'Arkham Woods',
    unrevealedSymbol: 'square',
    unrevealedConnectsTo: ['tilde'],
    cluesPerInvestigator: 1,
    traits: woods,
    ...stats,
  });
}

/**
 * Hand-entered card data for Return to the Devourer Below's own cards, keyed by the real ArkhamDB
 * codes: names, traits, connection symbols (read from the cards' pictures: the four new Woods
 * connect in two pairs, Great Willow with Lakeside and Corpse-Ridden Clearing with Wooden Bridge)
 * and values, no card text.
 *
 * Left to the players for now (#1900): Great Willow's surge, Lakeside's and Wooden Bridge's
 * additional chaos token, Corpse-Ridden Clearing's 1 damage per attack, and Umôrdhoth's Hunger.
 * The Vault of Earthly Demise, the scenario card's back, is attached to Umôrdhoth at setup.
 */
export const returnToTheDevourerBelowCardDefs: readonly CardStats[] = [
  arkhamWoods('50033', { symbol: 'heart', connectsTo: ['tilde', 'star'], shroud: 4 }),
  arkhamWoods('50034', { symbol: 'star', connectsTo: ['tilde', 'heart'], shroud: 2 }),
  arkhamWoods('50035', { symbol: 'comma', connectsTo: ['tilde', 'circle'], shroud: 3 }),
  arkhamWoods('50036', { symbol: 'circle', connectsTo: ['tilde', 'comma'], shroud: 3 }),
  build.treachery({
    code: '50037',
    name: "Umôrdhoth's Hunger",
    traits: ['Power'],
    quantity: 2,
    byHand: true,
  }),
  build.treachery({
    code: '50032b',
    name: 'Vault of Earthly Demise',
    traits: ['Eldritch', 'Otherworld'],
    quantity: 1,
    // "Cannot leave play" needs no rule: only Umôrdhoth's defeat would discard it with its host,
    // and that ends the scenario.
    modifiers: [
      { value: 'fight', of: 'host', by: { per: vaultResources, by: 1 } },
      { value: 'health', of: 'host', by: { per: vaultResources, by: perInvestigator(1) } },
    ],
    abilities: [
      whenEntersPlay(forEachCard(eachInZone({ kind: 'actDeck' }), placeResourcesOnSelf(1))),
    ],
  }),
];

/**
 * Card data for Return to the Devourer Below: The Devourer Below's (with The Gathering's and The
 * Midnight Masks'), Ghouls of Umôrdhoth from Return to the Gathering, Return to the Midnight
 * Masks' new Cultists, Narôgath and the Devourer's Cult, and the scenario's own cards. Put it in
 * the `EngineContext` to play it.
 */
export const returnToTheDevourerBelowCards: CardDb = cardDbWith(theDevourerBelowCards, [
  ...returnToTheGatheringCardDefs.filter((card) => card.encounterCode === sets.ghoulsOfUmordhoth),
  ...returnToTheMidnightMasksCardDefs,
  ...returnToTheDevourerBelowCardDefs,
]);
