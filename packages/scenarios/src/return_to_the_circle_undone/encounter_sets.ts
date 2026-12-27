import {
  cardCode,
  encounterSetCode,
  fixed,
  type CardStats,
  type EncounterSetCode,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { TWILIGHT_ESTATE_SETS } from '../disappearance_at_the_twilight_estate/cards';
import { GATHERING_SETS } from '../the_gathering/cards';
import { WITCHING_HOUR_SETS } from '../the_witching_hour/cards';

/**
 * ArkhamDB encounter set codes of the Return to The Circle Undone box's sets that several of its
 * scenarios gather: Return to At Death's Doorstep, whose Spectral Wine Cellar the prologue puts
 * into play too, and the seven new sets that replace a set of The Circle Undone or the Core Set
 * (`returnToSets`).
 */
export const RETURN_TO_THE_CIRCLE_UNDONE_SETS = {
  returnToAtDeathsDoorstep: encounterSetCode('return_to_at_deaths_doorstep'),
  unspeakableFate: encounterSetCode('unspeakable_fate'),
  unstableRealm: encounterSetCode('unstable_realm'),
  bloodthirstySpirits: encounterSetCode('bloodthirsty_spirits'),
  chillingMists: encounterSetCode('chilling_mists'),
  cityOfTheDamned: encounterSetCode('city_of_the_damned'),
  hexcraft: encounterSetCode('hexcraft'),
  impendingEvils: encounterSetCode('impending_evils'),
} as const;

/** ArkhamDB card codes of the shared Return to cards that setups name. */
export const RETURN_TO_THE_CIRCLE_UNDONE_CODES = {
  spectralWineCellar: cardCode('54028'),
  unstableEnergies: cardCode('54068'),
  fromTheOtherSide: cardCode('54069'),
} as const;

const sets = RETURN_TO_THE_CIRCLE_UNDONE_SETS;

/**
 * The sets each Return to scenario gathers a new set for instead, as the Return to scenario cards
 * and the ArkhamCards guides list them: Unspeakable Fate for Inexorable Fate, the Unstable Realm
 * for the Realm of Death, Bloodthirsty Spirits for Trapped Spirits, Chilling Mists for the Core
 * Set's Chilling Cold, the City of the Damned for the City of Sins, Hexcraft for Witchcraft and
 * Impending Evils for the Core Set's Ancient Evils. Every Return to scenario of the box swaps all
 * of those it would gather, so one map serves them all.
 */
const SET_SWAPS: ReadonlyMap<EncounterSetCode, EncounterSetCode> = new Map([
  [TWILIGHT_ESTATE_SETS.inexorableFate, sets.unspeakableFate],
  [TWILIGHT_ESTATE_SETS.realmOfDeath, sets.unstableRealm],
  [TWILIGHT_ESTATE_SETS.trappedSpirits, sets.bloodthirstySpirits],
  [GATHERING_SETS.chillingCold, sets.chillingMists],
  [WITCHING_HOUR_SETS.cityOfSins, sets.cityOfTheDamned],
  [WITCHING_HOUR_SETS.witchcraft, sets.hexcraft],
  [GATHERING_SETS.ancientEvils, sets.impendingEvils],
]);

/** A base scenario's encounter sets with each one the Return to box replaces swapped for its new set. */
export function returnToSets(sets: readonly EncounterSetCode[]): EncounterSetCode[] {
  return sets.map((set) => SET_SWAPS.get(set) ?? set);
}

const build = setBuilders(sets.returnToAtDeathsDoorstep);
const spectral = ['Spectral'];

/**
 * The shared Return to sets' cards as printed, entered by hand from ArkhamDB, the Wine Cellar's
 * symbols read from its picture. The Spectral Wine Cellar prints the hourglass and connects to the
 * Victorian Halls' T; its "Victorian Halls is connected to Wine Cellar" is a map connection of the
 * scenarios that put it into play. Its reaction and Haunted ability are played from the card's
 * details like the other Spectral rooms', the treacheries are marked `byHand`
 * (`docs/tasks/README.md`, the recipe's first pass), and so is Screeching Banshee's forced
 * "resolve each haunted ability at its location".
 */
export const returnToTheCircleUndoneEncounterCardDefs: readonly CardStats[] = [
  build.location({
    code: RETURN_TO_THE_CIRCLE_UNDONE_CODES.spectralWineCellar,
    name: 'Wine Cellar',
    traits: spectral,
    shroud: 5,
    cluesPerInvestigator: 2,
    symbol: 'hourglass',
    connectsTo: ['t'],
  }),
  build.treachery({
    code: '54062',
    name: 'Trespasser!',
    set: sets.hexcraft,
    traits: ['Curse'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 2 }],
    revelationWounds: [
      { damage: 2, horror: 0 },
      { damage: 0, horror: 2 },
    ],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54063',
    name: 'Despoiled',
    set: sets.hexcraft,
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54064',
    name: 'Maligned',
    set: sets.hexcraft,
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54065',
    name: 'Impending Evils',
    set: sets.impendingEvils,
    traits: ['Omen'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [],
    revelationWounds: [{ damage: 1, horror: 1 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54066',
    name: 'Unavoidable Demise',
    set: sets.unspeakableFate,
    traits: ['Hazard', 'Spectral'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [{ skill: 'agility', difficulty: 2 }],
    revelationWounds: [{ damage: 2, horror: 0 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54067',
    name: 'Fate of All Fools',
    set: sets.unspeakableFate,
    traits: ['Omen', 'Spectral'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: RETURN_TO_THE_CIRCLE_UNDONE_CODES.unstableEnergies,
    name: 'Unstable Energies',
    set: sets.unstableRealm,
    traits: ['Hazard', 'Spectral'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: RETURN_TO_THE_CIRCLE_UNDONE_CODES.fromTheOtherSide,
    name: 'From the Other Side',
    set: sets.unstableRealm,
    traits: ['Terror', 'Spectral'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54070',
    name: 'Vice and Villainy',
    set: sets.cityOfTheDamned,
    traits: ['Curse'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54071',
    name: 'Unhallowed Land',
    set: sets.cityOfTheDamned,
    traits: ['Curse'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 5 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54072',
    name: 'Supernatural Tempest',
    set: sets.chillingMists,
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 5 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '54073',
    name: 'Mists from Beyond',
    set: sets.chillingMists,
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.enemy({
    code: '54074',
    name: 'Screeching Banshee',
    set: sets.bloodthirstySpirits,
    traits: ['Monster', 'Geist', 'Spectral'],
    fight: 3,
    evade: 1,
    health: fixed(3),
    damage: 2,
    horror: 0,
    quantity: 2,
    keywords: [{ name: 'hunter' }],
  }),
  build.treachery({
    code: '54075',
    name: 'Bloodthirsty Spirits',
    set: sets.bloodthirstySpirits,
    traits: ['Terror', 'Spectral'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];
