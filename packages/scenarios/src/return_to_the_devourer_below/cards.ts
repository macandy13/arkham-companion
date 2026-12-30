import {
  cardCode,
  cardDbWith,
  decisionId,
  discardAtRandom,
  eachEnemy,
  eachInZone,
  encounterSetCode,
  forEachCard,
  forEachInvestigator,
  healEnemy,
  killInvestigator,
  limited,
  perInvestigator,
  placeResourcesOnSelf,
  resolvingZone,
  self,
  tokensOn,
  whenEntersPlay,
  whenRevealed,
  youMustEither,
  type Ability,
  type CardDb,
  type CardRestriction,
  type TokenRule,
  type CardStats,
  type LocationSymbol,
  type EncounterSetCode,
} from '@arkham/engine';
import { decisionTextKey, setBuilders } from '../card_builders';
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
  umordhothsHunger: cardCode('50037'),
  vaultOfEarthlyDemise: cardCode('50032b'),
} as const;

/**
 * Id of Umôrdhoth's Hunger's question to each investigator after their random discard: is their
 * hand empty now? The game doesn't track hands, so only they can say, and an empty hand kills them.
 */
const UMORDHOTHS_HUNGER_DECISION = decisionId('returnToTheDevourerBelow.umordhothsHunger');

const sets = RETURN_TO_THE_DEVOURER_BELOW_SETS;
const umordhothsHunger = decisionTextKey(UMORDHOTHS_HUNGER_DECISION);
const build = setBuilders(sets.returnToTheDevourerBelow);
const woods = ['Woods'];
/** The resources on the Vault of Earthly Demise, X of its "+X fight" and "+X health". */
const vaultResources = tokensOn(self(), 'resource');

/**
 * A new Arkham Woods: unrevealed like the Core Set's six, its revealed side linked to one other.
 * Return to The Witching Hour's three new ones are built the same way, of their own `set`.
 */
export function arkhamWoods(
  code: string,
  stats: {
    set?: EncounterSetCode;
    symbol: LocationSymbol;
    connectsTo: readonly LocationSymbol[];
    shroud: number;
    abilities?: Ability[];
    restrictions?: readonly CardRestriction[];
    tokenRule?: TokenRule;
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
 * Great Willow's "Forced – After an investigator at this location succeeds at a skill test on a
 * treachery: That treachery gains surge. (Group limit once per round.)": the treachery tested is
 * the one being resolved, so only a revelation's test gives surge, and a test on a treachery
 * already in a threat area, which can't surge any more, leaves the limit unspent.
 */
const greatWillowSurge: Ability = limited(
  {
    window: { on: 'succeeded', filter: { typeCode: 'treachery' } },
    effects: [{ type: 'GainSurge', cardId: eachInZone(resolvingZone, { typeCode: 'treachery' }) }],
  },
  { per: 'round', group: true },
);

/**
 * Hand-entered card data for Return to the Devourer Below's own cards, keyed by the real ArkhamDB
 * codes: names, traits, connection symbols (read from the cards' pictures: the four new Woods
 * connect in two pairs, Great Willow with Lakeside and Corpse-Ridden Clearing with Wooden Bridge),
 * values and abilities, no card text.
 *
 * Lakeside's and Wooden Bridge's additional chaos token is drawn by the app's chaos bag
 * (`tokenRule`); with a real bag the players draw it.
 * The Vault of Earthly Demise, the scenario card's back, is attached to Umôrdhoth at setup.
 */
export const returnToTheDevourerBelowCardDefs: readonly CardStats[] = [
  arkhamWoods('50033', {
    symbol: 'heart',
    connectsTo: ['tilde', 'star'],
    shroud: 4,
    abilities: [greatWillowSurge],
  }),
  arkhamWoods('50034', {
    symbol: 'star',
    connectsTo: ['tilde', 'heart'],
    shroud: 2,
    tokenRule: { during: 'investigate', effect: { kind: 'revealAdditional' } },
  }),
  arkhamWoods('50035', {
    symbol: 'comma',
    connectsTo: ['tilde', 'circle'],
    shroud: 3,
    restrictions: [{ cannot: 'moreThan1DamagePerAttack', of: 'enemiesHere' }],
  }),
  arkhamWoods('50036', {
    symbol: 'circle',
    connectsTo: ['tilde', 'comma'],
    shroud: 3,
    tokenRule: { during: 'evade', effect: { kind: 'revealAdditional' } },
  }),
  build.treachery({
    code: '50037',
    name: "Umôrdhoth's Hunger",
    traits: ['Power'],
    quantity: 2,
    abilities: [
      forEachInvestigator(
        whenRevealed(
          discardAtRandom(1),
          youMustEither(UMORDHOTHS_HUNGER_DECISION, `${umordhothsHunger}.prompt`, [
            { id: 'cardsLeft', label: `${umordhothsHunger}.cardsLeft`, effects: [] },
            {
              id: 'handEmpty',
              label: `${umordhothsHunger}.handEmpty`,
              effects: [killInvestigator()],
            },
          ]),
        ),
      ),
      whenRevealed(healEnemy(eachEnemy(), 1)),
    ],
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
