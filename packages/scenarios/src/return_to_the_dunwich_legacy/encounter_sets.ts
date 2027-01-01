import {
  cardCode,
  encounterSetCode,
  fixed,
  type CardStats,
  type EncounterSetCode,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { DUNWICH_SETS } from '../the_dunwich_legacy/encounter_sets';
import { DEVOURER_BELOW_SETS } from '../the_devourer_below/cards';
import { GATHERING_SETS } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS } from '../the_midnight_masks/cards';

/**
 * ArkhamDB encounter set codes of the Return to The Dunwich Legacy box's sets that several of its
 * scenarios gather in place of an original set: Beyond the Threshold for The Beyond, Resurgent
 * Evils for Ancient Evils, Secret Doors for Locked Doors, Creeping Cold for Chilling Cold, Erratic
 * Fear for Striking Fear and Yog-Sothoth's Emissaries for Agents of Yog-Sothoth.
 */
export const RETURN_TO_THE_DUNWICH_LEGACY_SETS = {
  beyondTheThreshold: encounterSetCode('beyond_the_threshold'),
  resurgentEvils: encounterSetCode('resurgent_evils'),
  secretDoors: encounterSetCode('secret_doors'),
  creepingCold: encounterSetCode('creeping_cold'),
  erraticFear: encounterSetCode('erratic_fear'),
  yogSothothsEmissaries: encounterSetCode('yog_sothoths_emissaries'),
} as const;

/** ArkhamDB card codes of the shared Return to sets' cards. */
export const RETURN_TO_THE_DUNWICH_LEGACY_CODES = {
  hauntingRecollections: cardCode('51061'),
  aBalefulWelcome: cardCode('51062'),
  infiniteDoorway: cardCode('51063'),
  resurgentEvils: cardCode('51064'),
  secretDoor: cardCode('51065'),
  inexplicableCold: cardCode('51066'),
  oppressiveMists: cardCode('51067'),
  violentCommands: cardCode('51068'),
  idleHands: cardCode('51069'),
  needForKnowledge: cardCode('51070'),
  vassalOfTheLurker: cardCode('51071'),
  eldritchAccord: cardCode('51072'),
} as const;

const sets = RETURN_TO_THE_DUNWICH_LEGACY_SETS;

/**
 * The original sets each Return to scenario gathers a new set for instead, as the Return to
 * scenario cards and the ArkhamCards guides list them (`return_campaigns/rtdwl/`).
 */
export const RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS: ReadonlyMap<
  EncounterSetCode,
  EncounterSetCode
> = new Map([
  [DUNWICH_SETS.theBeyond, sets.beyondTheThreshold],
  [GATHERING_SETS.ancientEvils, sets.resurgentEvils],
  [MIDNIGHT_MASKS_SETS.lockedDoors, sets.secretDoors],
  [GATHERING_SETS.chillingCold, sets.creepingCold],
  [GATHERING_SETS.strikingFear, sets.erraticFear],
  [DEVOURER_BELOW_SETS.agentsOfYogSothoth, sets.yogSothothsEmissaries],
]);

const codes = RETURN_TO_THE_DUNWICH_LEGACY_CODES;
/** A treachery whose revelation the app neither tests nor deals, for the players to do. */
export const noRevelationWounds = { revelationTests: [], revelationWounds: [], revelationDoom: [] };
const offTheTable = { threatArea: false, location: false };
const onALocation = { threatArea: false, location: true };
const inTheThreatArea = { threatArea: true, location: false };

/**
 * The shared Return to sets' cards as printed, entered by hand from ArkhamDB. The treacheries are
 * marked `byHand` (`docs/tasks/README.md`, the recipe's first pass); Vassal of the Lurker's
 * discard from the top of each deck at its location at the end of the enemy phase is left to the
 * players.
 */
export const returnToTheDunwichLegacyEncounterCardDefs: readonly CardStats[] = [
  setBuilders(sets.beyondTheThreshold).treachery({
    code: codes.hauntingRecollections,
    name: 'Haunting Recollections',
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: offTheTable,
    revelationTests: [],
    revelationWounds: [{ damage: 0, horror: 1 }],
    revelationDoom: [],
  }),
  setBuilders(sets.beyondTheThreshold).treachery({
    code: codes.aBalefulWelcome,
    name: 'A Baleful Welcome',
    traits: ['Hex'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: offTheTable,
    ...noRevelationWounds,
  }),
  setBuilders(sets.beyondTheThreshold).treachery({
    code: codes.infiniteDoorway,
    name: 'Infinite Doorway',
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: onALocation,
    ...noRevelationWounds,
  }),
  setBuilders(sets.resurgentEvils).treachery({
    code: codes.resurgentEvils,
    name: 'Resurgent Evils',
    traits: ['Omen'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: offTheTable,
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [{ doom: 1, on: 'agenda' }],
  }),
  setBuilders(sets.secretDoors).treachery({
    code: codes.secretDoor,
    name: 'Secret Door',
    traits: ['Obstacle'],
    quantity: 2,
    byHand: true,
    usualPlaces: onALocation,
    ...noRevelationWounds,
  }),
  setBuilders(sets.creepingCold).treachery({
    code: codes.inexplicableCold,
    name: 'Inexplicable Cold',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: offTheTable,
    revelationTests: [{ skill: 'agility', difficulty: 4 }],
    revelationWounds: [{ damage: 1, horror: 0 }],
    revelationDoom: [],
  }),
  setBuilders(sets.creepingCold).treachery({
    code: codes.oppressiveMists,
    name: 'Oppressive Mists',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: onALocation,
    ...noRevelationWounds,
  }),
  setBuilders(sets.erraticFear).treachery({
    code: codes.violentCommands,
    name: 'Violent Commands',
    traits: ['Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: inTheThreatArea,
    ...noRevelationWounds,
  }),
  setBuilders(sets.erraticFear).treachery({
    code: codes.idleHands,
    name: 'Idle Hands',
    traits: ['Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: inTheThreatArea,
    ...noRevelationWounds,
  }),
  setBuilders(sets.erraticFear).treachery({
    code: codes.needForKnowledge,
    name: 'Need for Knowledge',
    traits: ['Terror'],
    quantity: 3,
    byHand: true,
    usualPlaces: offTheTable,
    revelationTests: [{ skill: 'intellect' }],
    revelationWounds: [{ damage: 0, horror: 1 }],
    revelationDoom: [],
  }),
  setBuilders(sets.yogSothothsEmissaries).enemy({
    code: codes.vassalOfTheLurker,
    name: 'Vassal of the Lurker',
    traits: ['Monster', 'Abomination'],
    quantity: 2,
    fight: 3,
    evade: 2,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [{ name: 'hunter' }],
  }),
  setBuilders(sets.yogSothothsEmissaries).treachery({
    code: codes.eldritchAccord,
    name: 'Eldritch Accord',
    traits: ['Pact'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: offTheTable,
    revelationTests: [{ skill: 'willpower' }],
    revelationWounds: [{ damage: 0, horror: 2 }],
    revelationDoom: [],
  }),
];
