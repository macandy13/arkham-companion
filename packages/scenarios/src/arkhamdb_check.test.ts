import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CardDef } from '@arkham/carddata';
// The cache's path lives with the Node-side fetch, not in the package index, which the browser loads.
import { CACHE_DIR } from '@arkham/carddata/src/fetch';
import type {
  CardStats,
  RevelationDoom,
  RevelationTest,
  RevelationWounds,
  ScaledValue,
  UsualPlaces,
} from '@arkham/engine';
import { describe, expect, it } from 'vitest';
import { coreSet2026PlayerCardDefs, coreSetPlayerCardDefs } from './player_cards';
import { queenOfAshCardDefs } from './queen_of_ash/cards';
import { RIVER_OF_BLOOD_SETS, riverOfBloodCardDefs } from './river_of_blood/cards';
import { returnToTheGatheringCardDefs } from './return_to_the_gathering/cards';
import {
  RETURN_TO_THE_MIDNIGHT_MASKS_CODES,
  returnToTheMidnightMasksCardDefs,
} from './return_to_the_midnight_masks/cards';
import {
  RETURN_TO_THE_DEVOURER_BELOW_CODES,
  returnToTheDevourerBelowCardDefs,
} from './return_to_the_devourer_below/cards';
import { NEW_HORIZONS_SETS, newHorizonsCardDefs } from './new_horizons/cards';
import { BLOOD_MONEY_SETS, bloodMoneyCardDefs } from './blood_money/cards';
import { smokeAndMirrorsCardDefs } from './smoke_and_mirrors/cards';
import { spreadingFlamesCardDefs } from './spreading_flames/cards';
import { DEVOURER_BELOW_SETS, theDevourerBelowCardDefs } from './the_devourer_below/cards';
import { twilightEstateCardDefs } from './disappearance_at_the_twilight_estate/cards';
import { WITCHING_HOUR_CODES, witchingHourCardDefs } from './the_witching_hour/cards';
import { DEATHS_DOORSTEP_CODES, deathsDoorstepOwnCardDefs } from './at_deaths_doorstep/cards';
import { secretNameOwnCardDefs } from './the_secret_name/cards';
import { wagesOfSinOwnCardDefs } from './the_wages_of_sin/cards';
import { GREATER_GOOD_CODES, greaterGoodOwnCardDefs } from './for_the_greater_good/cards';
import { GATHERING_SETS, theGatheringCardDefs } from './the_gathering/cards';
import {
  UNION_AND_DISILLUSION_CODES,
  unionAndDisillusionOwnCardDefs,
} from './union_and_disillusion/cards';
import {
  CLUTCHES_OF_CHAOS_CODES,
  clutchesOfChaosOwnCardDefs,
} from './in_the_clutches_of_chaos/cards';
import { blackThroneOwnCardDefs } from './before_the_black_throne/cards';
import { MIDNIGHT_MASKS_CODES, theMidnightMasksCardDefs } from './the_midnight_masks/cards';
import { DOOM_OF_EZTLI_SETS, doomOfEztliCardDefs } from './the_doom_of_eztli/cards';
import { untamedWildsCardDefs } from './the_untamed_wilds/cards';
import { pitOfDespairCardDefs } from './the_pit_of_despair/cards';
import { curtainCallOwnCardDefs } from './curtain_call/cards';
import { CARCOSA_CODES, carcosaEncounterCardDefs } from './the_path_to_carcosa/encounter_sets';
import {
  VANISHING_OF_ELINA_HARPER_CODES,
  vanishingOfElinaHarperOwnCardDefs,
} from './the_vanishing_of_elina_harper/cards';
import {
  EXTRACURRICULAR_ACTIVITY_SETS,
  extracurricularActivityCardDefs,
} from './extracurricular_activity/cards';
import { HOUSE_ALWAYS_WINS_SETS, theHouseAlwaysWinsCardDefs } from './the_house_always_wins/cards';
import { MISKATONIC_MUSEUM_SETS, theMiskatonicMuseumCardDefs } from './the_miskatonic_museum/cards';
import {
  ESSEX_COUNTY_EXPRESS_SETS,
  theEssexCountyExpressCardDefs,
} from './the_essex_county_express/cards';
import { BLOOD_ON_THE_ALTAR_SETS, bloodOnTheAltarCardDefs } from './blood_on_the_altar/cards';
import {
  UNDIMENSIONED_AND_UNSEEN_SETS,
  undimensionedAndUnseenCardDefs,
} from './undimensioned_and_unseen/cards';
import {
  WHERE_DOOM_AWAITS_CODES,
  WHERE_DOOM_AWAITS_SETS,
  whereDoomAwaitsCardDefs,
} from './where_doom_awaits/cards';
import {
  LOST_IN_TIME_AND_SPACE_CODES,
  LOST_IN_TIME_AND_SPACE_SETS,
  lostInTimeAndSpaceCardDefs,
} from './lost_in_time_and_space/cards';
import { dunwichEncounterCardDefs } from './the_dunwich_legacy/encounter_sets';
import {
  THREADS_OF_FATE_CODES,
  THREADS_OF_FATE_SETS,
  threadsOfFateCardDefs,
} from './threads_of_fate/cards';
import { BOUNDARY_BEYOND_SETS, boundaryBeyondCardDefs } from './the_boundary_beyond/cards';
import {
  HEART_OF_THE_ELDERS_CODES,
  HEART_OF_THE_ELDERS_SETS,
  heartOfTheEldersCardDefs,
} from './heart_of_the_elders/cards';
import { heartOfTheEldersPartTwoOwnCardDefs } from './heart_of_the_elders/part_two_cards';
import { cityOfArchivesOwnCardDefs } from './the_city_of_archives/cards';
import { depthsOfYothOwnCardDefs } from './the_depths_of_yoth/cards';
import { inTooDeepOwnCardDefs } from './in_too_deep/cards';
import { DEVIL_REEF_CODES, devilReefOwnCardDefs } from './devil_reef/cards';
import {
  HORROR_IN_HIGH_GEAR_CODES,
  horrorInHighGearOwnCardDefs,
} from './horror_in_high_gear/cards';
import { SHATTERED_AEONS_CODES, shatteredAeonsOwnCardDefs } from './shattered_aeons/cards';
import { lightInTheFogOwnCardDefs } from './a_light_in_the_fog/cards';
import { lairOfDagonOwnCardDefs } from './the_lair_of_dagon/cards';
import { INTO_THE_MAELSTROM_CODES, intoTheMaelstromOwnCardDefs } from './into_the_maelstrom/cards';
import { returnToTheForgottenAgeEncounterCardDefs } from './return_to_the_forgotten_age/encounter_sets';
import { returnToTheCircleUndoneEncounterCardDefs } from './return_to_the_circle_undone/encounter_sets';
import { returnToTwilightEstateCard } from './return_to_disappearance_at_the_twilight_estate/cards';
import { returnToTheWitchingHourCardDefs } from './return_to_the_witching_hour/cards';
import { returnToDeathsDoorstepCardDefs } from './return_to_at_deaths_doorstep/cards';
import { returnToTheSecretNameCardDefs } from './return_to_the_secret_name/cards';
import { returnToForTheGreaterGoodCardDefs } from './return_to_for_the_greater_good/cards';
import { returnToBeforeTheBlackThroneCardDefs } from './return_to_before_the_black_throne/cards';
import { returnToInTheClutchesOfChaosCardDefs } from './return_to_in_the_clutches_of_chaos/cards';
import { returnToUnionAndDisillusionCardDefs } from './return_to_union_and_disillusion/cards';
import {
  NEW_HERETIC_SIDES,
  RETURN_TO_THE_WAGES_OF_SIN_CODES,
  returnToTheWagesOfSinCardDefs,
} from './return_to_the_wages_of_sin/cards';
import { returnToTheDoomOfEztliCardDefs } from './return_to_the_doom_of_eztli/cards';
import { returnToTheBoundaryBeyondCardDefs } from './return_to_the_boundary_beyond/cards';
import {
  RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES,
  returnToHeartOfTheEldersPartOneCardDefs,
} from './return_to_heart_of_the_elders_part_one/cards';
import { returnToHeartOfTheEldersPartTwoCardDefs } from './return_to_heart_of_the_elders_part_two/cards';
import { returnToTheCityOfArchivesCardDefs } from './return_to_the_city_of_archives/cards';
import { returnToTurnBackTimeCardDefs } from './return_to_turn_back_time/cards';
import { returnToTheDepthsOfYothCardDefs } from './return_to_the_depths_of_yoth/cards';
import { returnToShatteredAeonsCardDefs } from './return_to_shattered_aeons/cards';
import { returnToTheUntamedWildsCard } from './return_to_the_untamed_wilds/cards';
import {
  RETURN_TO_THREADS_OF_FATE_CODES,
  returnToThreadsOfFateCardDefs,
} from './return_to_threads_of_fate/cards';
import { turnBackTimeOwnCardDefs } from './turn_back_time/cards';
import { returnToTheDunwichLegacyEncounterCardDefs } from './return_to_the_dunwich_legacy/encounter_sets';
import { returnToExtracurricularActivityCardDefs } from './return_to_extracurricular_activity/cards';
import { returnToTheHouseAlwaysWinsCardDefs } from './return_to_the_house_always_wins/cards';
import { returnToTheMiskatonicMuseumCardDefs } from './return_to_the_miskatonic_museum/cards';
import { returnToBloodOnTheAltarCardDefs } from './return_to_blood_on_the_altar/cards';
import { returnToUndimensionedAndUnseenCardDefs } from './return_to_undimensioned_and_unseen/cards';
import { returnToWhereDoomAwaitsCardDefs } from './return_to_where_doom_awaits/cards';
import { returnToLostInTimeAndSpaceCardDefs } from './return_to_lost_in_time_and_space/cards';
import {
  RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES,
  returnToTheEssexCountyExpressCardDefs,
} from './return_to_the_essex_county_express/cards';

// The scenarios' card stats are entered by hand; this check holds them to ArkhamDB's data so a
// typo can't hide. It needs the cards `pnpm carddata:fetch` caches (never committed), so it runs
// where they were fetched (the "Carddata check" workflow) and is skipped elsewhere.
// `toEqual` leaves out the stats a card has in neither source (`undefined`).

/** The printed values both sources have, in one shape so a mismatch shows as a plain diff. */
interface PrintedStats {
  name: string;
  /** A location's unrevealed side's name, where it differs ("Hole in the Wall"). */
  unrevealedName?: string;
  typeCode: string;
  traits: string[];
  encounterCode?: string;
  quantity: number;
  unique: boolean;
  stage?: number;
  shroud?: number;
  clues?: string;
  fight?: number;
  evade?: number;
  health?: string;
  damage?: number;
  horror?: number;
  victory?: number;
  vengeance?: number;
  doom?: string;
  /** Keywords by name, each with its detail, one line each (`keywordLine`: "spawn: Attic"). */
  keywords: string[];
  /**
   * Where a treachery done by hand usually goes (`CardStats.usualPlaces`), entered on every one and
   * read from ArkhamDB's text by `offersThreatArea` and `attachesToLocation`.
   */
  usualPlaces?: UsualPlaces;
  /** The skill tests its revelation asks for (`CardStats.revelationTests`), entered and read alike (`revelationTests`). */
  revelationTests?: readonly RevelationTest[];
  /** The damage and horror its revelation deals (`CardStats.revelationWounds`), entered and read alike (`revelationWounds`). */
  revelationWounds?: readonly RevelationWounds[];
  /** The doom its revelation places (`CardStats.revelationDoom`), entered and read alike (`revelationDoom`). */
  revelationDoom?: readonly RevelationDoom[];
  /** The pictures' paths on arkhamdb.com, which the app fetches at runtime (`CardStats.imageSrc`). */
  imageSrc?: string;
  backImageSrc?: string;
}

/**
 * A keyword as one lower-case line, so the list sorts and diffs plainly: "spawn: attic".
 * ArkhamDB's parser keeps a detail's case as printed mid-sentence ("Prey - most resources").
 */
const keywordLine = ({ name, detail }: { name: string; detail?: string }): string =>
  (detail === undefined ? name : `${name}: ${detail}`).toLowerCase();

/**
 * Keywords this check leaves out on both sides, each with the reason it can't hold them to
 * ArkhamDB: the hand-entered card leaves the keyword to the players on purpose, or ArkhamDB's
 * parser misses it.
 */
const UNCHECKED_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  // "Spawn - St. Mary's Hospital.": `parseKeywords` ends the sentence at "St.".
  [MIDNIGHT_MASKS_CODES.ruthTurner]: ["spawn: st. mary's hospital"],
  // "<p>Alert.</p>" on Nathan Wick's back: `parseKeywords` doesn't read keywords in a paragraph.
  [GREATER_GOOD_CODES.nathanWickIndoctrination]: ['alert'],
  // The same paragraphs on the missing persons' Geist sides, the backs of their Fate cards.
  [UNION_AND_DISILLUSION_CODES.gavriellasGeist]: ['alert', 'hunter'],
  [UNION_AND_DISILLUSION_CODES.jeromesGeist]: ['hunter'],
  [UNION_AND_DISILLUSION_CODES.pennysGeist]: ['hunter'],
  [UNION_AND_DISILLUSION_CODES.valentinosGeist]: ['hunter', 'retaliate'],
  // ArkhamDB has Ichtaca's and Alejandro's text as HTML paragraphs, so their keywords come through
  // as none.
  [SHATTERED_AEONS_CODES.ichtaca]: ['hunter', 'retaliate'],
  [SHATTERED_AEONS_CODES.alejandroVela]: ['alert', 'hunter'],
  // "<p>Hunter. Massive. Retaliate.</p>" on the back of Finding Agent Harper.
  [VANISHING_OF_ELINA_HARPER_CODES.angryMob]: ['hunter', 'massive', 'retaliate'],
  // "Massive." follows the spawn line, which `parseKeywords` reads to the end of the text.
  [SHATTERED_AEONS_CODES.formlessSpawn]: ['massive'],
  // A spawn instruction of two sentences, which `parseKeywords` drops.
  [SHATTERED_AEONS_CODES.temporalDevourer]: [
    'spawn: farthest [[shattered]] or [[extradimensional]] location. if there are no such locations in play, temporal devourer gains surge',
  ],
  // `parseKeywords` strips the [[…]] markup from ArkhamDB's spawn line, which our spawn keeps to
  // tell the Altered trait from a location's name.
  [WHERE_DOOM_AWAITS_CODES.crazedShoggoth]: [
    'spawn: nearest [[altered]] location',
    'spawn: nearest altered location',
  ],
  // `parseKeywords` strips the [[…]] markup from ArkhamDB's spawn line, as for the Crazed Shoggoth.
  [LOST_IN_TIME_AND_SPACE_CODES.interstellarTraveler]: [
    'spawn: any [[extradimensional]] location',
    'spawn: any extradimensional location',
  ],
  // And on Anette Mason and Carl Sanford, the backs of In the Clutches of Chaos's acts 1.
  [CLUTCHES_OF_CHAOS_CODES.anetteMason]: ['alert', 'hunter'],
  [CLUTCHES_OF_CHAOS_CODES.carlSanford]: ['hunter', 'retaliate'],
  // "Spawn - Fishing Vessel's location." opens The Terror of Devil Reef's text, and
  // `parseKeywords` reads the spawn line to the end, keywords and all; the agenda spawns it.
  [DEVIL_REEF_CODES.theTerrorOne]: ['hunter', 'massive', 'retaliate'],
  [DEVIL_REEF_CODES.theTerrorTwo]: ['hunter', 'massive', 'retaliate'],
  // Horror in High Gear's Terror, the back of agenda 1 (v. I), opens with "Spawn - Rearmost
  // location." too, and ArkhamDB parses none of its keywords.
  [HORROR_IN_HIGH_GEAR_CODES.theTerror]: [
    'hunter',
    'massive',
    'retaliate',
    'spawn: rearmost location',
  ],
  // "<p>Hunter. Massive. Retaliate.</p>" on the Awakened and Enraged sides of Into the Maelstrom's
  // Ancient Ones: in a paragraph again.
  [INTO_THE_MAELSTROM_CODES.dagonAwakenedAndEnraged]: ['hunter', 'massive', 'retaliate'],
  [INTO_THE_MAELSTROM_CODES.hydraAwakenedAndEnraged]: ['hunter', 'massive', 'retaliate'],
  // "Peril. Hidden." opens Whispers in Your Head's text without a paragraph break before the
  // revelation, and `parseKeywords` reads neither.
  [CARCOSA_CODES.whispersInYourHeadDismay]: ['peril'],
  [CARCOSA_CODES.whispersInYourHeadDread]: ['peril'],
  [CARCOSA_CODES.whispersInYourHeadAnxiety]: ['peril'],
  [CARCOSA_CODES.whispersInYourHeadDoubt]: ['peril'],
};

/** `stats` without the keywords the check leaves out for its card (`UNCHECKED_KEYWORDS`). */
function withoutUnchecked(code: string, stats: PrintedStats): PrintedStats {
  const unchecked = UNCHECKED_KEYWORDS[code] ?? [];
  return { ...stats, keywords: stats.keywords.filter((line) => !unchecked.includes(line)) };
}

/**
 * "2" or "2 per investigator", as the card prints it. A value with both parts prints its fixed
 * part; its text adds the rest (Umôrdhoth's "+4 health per investigator" on a printed 6).
 */
function printedValue({ fixed, perInvestigator }: ScaledValue): string {
  return perInvestigator && !fixed ? `${perInvestigator} per investigator` : `${fixed}`;
}

/** What the card prints, from the hand-entered stats. */
function enteredStats(stats: CardStats): PrintedStats {
  return {
    name: stats.name,
    unrevealedName: stats.unrevealedName,
    typeCode: stats.typeCode,
    traits: [...stats.traits].sort(),
    encounterCode: stats.encounterCode,
    quantity: stats.quantity ?? 1,
    unique: stats.unique ?? false,
    stage: stats.stage?.number,
    shroud: stats.shroud,
    clues: stats.clues && printedValue(stats.clues),
    fight: stats.fight,
    evade: stats.evade,
    health: stats.health && printedValue(stats.health),
    damage: stats.damage,
    horror: stats.horror,
    victory: stats.victory,
    // An act or agenda gains its vengeance on its back ("It gains Vengeance 1"), which ArkhamDB doesn't list.
    vengeance:
      stats.typeCode === 'act' || stats.typeCode === 'agenda' ? undefined : stats.vengeance,
    doom: stats.doom && printedValue(stats.doom),
    keywords: (stats.keywords ?? []).map(keywordLine).sort(),
    usualPlaces: stats.usualPlaces,
    revelationTests: stats.revelationTests,
    revelationWounds: stats.revelationWounds,
    revelationDoom: stats.revelationDoom,
    imageSrc: stats.imageSrc,
    backImageSrc: stats.backImageSrc,
  };
}

/** What the card prints, from ArkhamDB; `byHand` for a treachery the game runs no rules of. */
function arkhamDbStats(def: CardDef, byHand: boolean): PrintedStats {
  const scaled = (value: number | undefined, perInvestigator: boolean) =>
    value === undefined
      ? undefined
      : perInvestigator && value !== 0
        ? `${value} per investigator`
        : `${value}`;
  const enemy = def.typeCode === 'enemy';
  return {
    name: def.name,
    // An agenda's or act's back has a name of its own, which no hand-entered card keeps.
    unrevealedName: def.typeCode === 'location' ? def.backName : undefined,
    typeCode: def.typeCode,
    traits: [...def.traits].sort(),
    encounterCode: def.encounterCode,
    quantity: def.quantity,
    unique: def.isUnique,
    stage: def.stage,
    // ArkhamDB writes an X shroud (The Gallows: "X is the number of Geist enemies in play") as -2;
    // the hand-entered card prints 0, and the players count X.
    shroud: def.shroud === -2 ? 0 : def.shroud,
    // An act's clue threshold is its spend-clues ability, not a stat (`act` in card_builders).
    clues: def.typeCode === 'act' ? undefined : scaled(def.clues, !def.cluesFixed),
    // An X fight (Feathered Serpent: "X is the number of pillar tokens on Mouth of K'n-yan") is -2
    // there too.
    fight: def.fight === -2 ? 0 : def.fight,
    // An X evade (Eater of the Depths: "X is the current depth level") is -2 there too.
    evade: def.evade === -2 ? 0 : def.evade,
    health: scaled(def.health, def.healthPerInvestigator === true),
    // ArkhamDB leaves out an enemy's 0 damage or horror.
    damage: def.damage ?? (enemy ? 0 : undefined),
    horror: def.horror ?? (enemy ? 0 : undefined),
    victory: def.victory,
    vengeance: def.vengeance,
    doom: scaled(def.doom, false),
    // Elite is a trait on ArkhamDB, which `parseKeywords` also lists as a keyword; the traits
    // compare it already, and the hand-entered cards keep it a trait only.
    keywords: def.keywords
      .filter(({ name }) => name !== 'elite')
      .map(keywordLine)
      .sort(),
    usualPlaces: byHand && def.typeCode === 'treachery' ? def.usualPlaces : undefined,
    revelationTests: byHand && def.typeCode === 'treachery' ? def.revelationTests : undefined,
    revelationWounds: byHand && def.typeCode === 'treachery' ? def.revelationWounds : undefined,
    revelationDoom: byHand && def.typeCode === 'treachery' ? def.revelationDoom : undefined,
    imageSrc: def.imageSrc,
    backImageSrc: def.backImageSrc,
  };
}

/** The ArkhamDB packs whose hand-entered cards this check holds to the fetched ones. */
type CheckedPack =
  | 'core'
  | 'rtnotz'
  | 'core_2026'
  | 'tcu'
  | 'tsn'
  | 'wos'
  | 'fgg'
  | 'uad'
  | 'icc'
  | 'bbt'
  | 'cob'
  | 'tfa'
  | 'tof'
  | 'tbb'
  | 'hote'
  | 'tcoa'
  | 'tdoy'
  | 'sha'
  | 'rttfa'
  | 'rttcu'
  | 'dwl'
  | 'tmm'
  | 'tece'
  | 'bota'
  | 'uau'
  | 'wda'
  | 'litas'
  | 'rtdwl'
  | 'tic'
  | 'itd'
  | 'def'
  | 'hhg'
  | 'lif'
  | 'lod'
  | 'itm'
  | 'ptc';

/**
 * The cards of ArkhamDB pack `pack` as `pnpm carddata:fetch` cached them, or none when it hasn't
 * run. Where the workflow fetched them (`ARKHAMDB_CHECK=required`) a missing file fails instead,
 * so a renamed pack or path can't turn the check into a silent skip.
 */
function cachedPack(pack: CheckedPack): readonly CardDef[] {
  const file = join(CACHE_DIR, 'en', `${pack}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as CardDef[];
  if (process.env.ARKHAMDB_CHECK === 'required') throw new Error(`no fetched cards at ${file}`);
  return [];
}

/**
 * Cards ArkhamDB doesn't list as cards of their own: The Masked Hunter and Narôgath are the reverse
 * sides of the two agenda 1 versions (01121a, 50026a), and the Vault of Earthly Demise that of
 * Return to the Devourer Below's scenario card (50032a) and the Witches' Circle that of The Witching
 * Hour's act 3 (05055), which the pack data only links to. Josef Meiger (05085) is the other way
 * round: the pack lists only his story side, Josef's Plan (05085b). Threads of Fate's acts whose
 * reverse side is a location, a Bystander or an Elite enemy (04117a and the like), and Return to
 * Threads of Fate's (53029 and the like), only link to it, and so do Return to The Wages of Sin's
 * new Hangman's Brook (its Spectral side, 54037b) and new Heretics (their Unfinished Business).
 * The Winged Serpent (04209b), act 1's reverse side in Heart of the Elders, is listed, but with its
 * text as HTML, so its keywords come through as none. Between Worlds' location side (04340b) is
 * no printed card at all: our own code for the treachery while it is in play as a location.
 */
const reverseSides: readonly string[] = [
  SHATTERED_AEONS_CODES.betweenWorldsAsLocation,
  MIDNIGHT_MASKS_CODES.theMaskedHunter,
  RETURN_TO_THE_MIDNIGHT_MASKS_CODES.narogath,
  RETURN_TO_THE_DEVOURER_BELOW_CODES.vaultOfEarthlyDemise,
  WITCHING_HOUR_CODES.witchesCircle,
  DEATHS_DOORSTEP_CODES.josefMeiger,
  HEART_OF_THE_ELDERS_CODES.theWingedSerpent,
  ...[
    THREADS_OF_FATE_CODES.eztliExhibit,
    THREADS_OF_FATE_CODES.harlanEarnstone,
    THREADS_OF_FATE_CODES.cursedHarlanEarnstone,
    THREADS_OF_FATE_CODES.henryDeveau,
    THREADS_OF_FATE_CODES.arkhamPoliceStation,
    THREADS_OF_FATE_CODES.trainTracks,
    THREADS_OF_FATE_CODES.conspiratorHenryDeveau,
    THREADS_OF_FATE_CODES.blackCave,
    THREADS_OF_FATE_CODES.mariaDeSilva,
    THREADS_OF_FATE_CODES.conspiratorMariaDeSilva,
    RETURN_TO_THREADS_OF_FATE_CODES.theHastingsEstate,
    RETURN_TO_THREADS_OF_FATE_CODES.merleGarvin,
    RETURN_TO_THREADS_OF_FATE_CODES.clintonFreeman,
    RETURN_TO_THREADS_OF_FATE_CODES.loadingDocks,
    RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES.theWingedSerpent,
    RETURN_TO_THE_WAGES_OF_SIN_CODES.hangmansBrookSpectral,
    RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES.theConductor,
    ...NEW_HERETIC_SIDES.map(([, story]) => story),
  ],
];

/** Each hand-entered card with a label for the test name. */
const labelled = (cards: readonly CardStats[]) =>
  cards
    .filter((stats) => !reverseSides.includes(stats.code))
    .map((stats) => ({ label: `${stats.code} ${stats.name}`, stats }));

describe.each<{ campaign: string; pack: CheckedPack; cards: readonly CardStats[] }>([
  {
    campaign: 'Night of the Zealot',
    pack: 'core',
    cards: [
      ...theGatheringCardDefs,
      ...theMidnightMasksCardDefs,
      ...theDevourerBelowCardDefs,
      ...coreSetPlayerCardDefs,
    ],
  },
  {
    campaign: 'Return to the Night of the Zealot',
    pack: 'rtnotz',
    cards: [
      ...returnToTheGatheringCardDefs,
      ...returnToTheMidnightMasksCardDefs,
      ...returnToTheDevourerBelowCardDefs,
    ],
  },
  {
    campaign: 'Brethren of Ash',
    pack: 'core_2026',
    cards: [
      ...spreadingFlamesCardDefs,
      ...smokeAndMirrorsCardDefs,
      ...queenOfAshCardDefs,
      ...coreSet2026PlayerCardDefs,
    ],
  },
  {
    campaign: 'The Circle Undone',
    pack: 'tcu',
    // Chilling Cold is the Core Set's set, held to the Core Set pack above.
    cards: [
      ...twilightEstateCardDefs.filter(
        (card) => card.encounterCode !== GATHERING_SETS.chillingCold,
      ),
      ...witchingHourCardDefs,
      ...deathsDoorstepOwnCardDefs,
    ],
  },
  { campaign: 'The Circle Undone', pack: 'tsn', cards: secretNameOwnCardDefs },
  { campaign: 'The Circle Undone', pack: 'wos', cards: wagesOfSinOwnCardDefs },
  { campaign: 'The Circle Undone', pack: 'fgg', cards: greaterGoodOwnCardDefs },
  { campaign: 'The Circle Undone', pack: 'uad', cards: unionAndDisillusionOwnCardDefs },
  { campaign: 'The Circle Undone', pack: 'icc', cards: clutchesOfChaosOwnCardDefs },
  { campaign: 'The Circle Undone', pack: 'bbt', cards: blackThroneOwnCardDefs },
  {
    campaign: 'Children of Blood',
    pack: 'cob',
    // Dead Ends and Flying Terrors are the Core Set (2026)'s sets, held to that pack above.
    cards: riverOfBloodCardDefs.filter(
      (card) =>
        card.encounterCode !== RIVER_OF_BLOOD_SETS.deadEnds &&
        card.encounterCode !== RIVER_OF_BLOOD_SETS.flyingTerrors,
    ),
  },
  {
    campaign: 'Children of Blood, New Horizons',
    pack: 'cob',
    // The shared sets are held to their packs above (River of Blood's, the Core Set (2026)'s).
    cards: newHorizonsCardDefs.filter(
      (card) =>
        card.encounterCode === NEW_HORIZONS_SETS.newHorizons ||
        card.encounterCode === NEW_HORIZONS_SETS.bloodthirst ||
        card.encounterCode === NEW_HORIZONS_SETS.sanguineSecrets ||
        card.encounterCode === NEW_HORIZONS_SETS.stalked,
    ),
  },
  {
    campaign: 'Children of Blood, Blood Money',
    pack: 'cob',
    // The shared sets are held to their packs above.
    cards: bloodMoneyCardDefs.filter((card) => card.encounterCode === BLOOD_MONEY_SETS.bloodMoney),
  },
  {
    campaign: 'The Forgotten Age',
    pack: 'tfa',
    // Ancient Evils and Chilling Cold are the Core Set's sets, held to the Core Set pack above;
    // The Doom of Eztli shares the Forgotten Age sets with The Untamed Wilds, so only its own.
    cards: [
      ...untamedWildsCardDefs.filter((card) => card.encounterCode !== GATHERING_SETS.ancientEvils),
      ...doomOfEztliCardDefs.filter((card) => card.encounterCode === DOOM_OF_EZTLI_SETS.eztli),
    ],
  },
  {
    campaign: 'Threads of Fate',
    pack: 'tof',
    cards: threadsOfFateCardDefs.filter(
      (card) => card.encounterCode === THREADS_OF_FATE_SETS.threadsOfFate,
    ),
  },
  {
    campaign: 'The Boundary Beyond',
    pack: 'tbb',
    cards: boundaryBeyondCardDefs.filter(
      (card) => card.encounterCode === BOUNDARY_BEYOND_SETS.theBoundaryBeyond,
    ),
  },
  {
    campaign: 'Heart of the Elders',
    pack: 'hote',
    cards: heartOfTheEldersCardDefs.filter(
      (card) =>
        card.encounterCode === HEART_OF_THE_ELDERS_SETS.heartOfTheElders ||
        card.encounterCode === HEART_OF_THE_ELDERS_SETS.pillarsOfJudgment,
    ),
  },
  {
    campaign: 'Heart of the Elders, Part 2',
    pack: 'hote',
    cards: heartOfTheEldersPartTwoOwnCardDefs,
  },
  {
    campaign: 'The City of Archives',
    pack: 'tcoa',
    cards: cityOfArchivesOwnCardDefs,
  },
  {
    campaign: 'The Depths of Yoth',
    pack: 'tdoy',
    cards: depthsOfYothOwnCardDefs,
  },
  {
    campaign: 'Shattered Aeons',
    pack: 'sha',
    cards: shatteredAeonsOwnCardDefs,
  },
  {
    campaign: 'Turn Back Time',
    pack: 'sha',
    cards: turnBackTimeOwnCardDefs,
  },
  {
    campaign: 'Return to The Forgotten Age',
    pack: 'rttfa',
    cards: [
      ...returnToTheForgottenAgeEncounterCardDefs,
      returnToTheUntamedWildsCard,
      // The acts that name the new Chamber of Time are The Doom of Eztli's, held to its pack above.
      ...returnToTheDoomOfEztliCardDefs.filter(
        (card) => card.encounterCode !== DOOM_OF_EZTLI_SETS.eztli,
      ),
      ...returnToThreadsOfFateCardDefs,
      ...returnToTheBoundaryBeyondCardDefs,
      ...returnToHeartOfTheEldersPartOneCardDefs,
      ...returnToHeartOfTheEldersPartTwoCardDefs,
      ...returnToTheCityOfArchivesCardDefs,
      ...returnToTurnBackTimeCardDefs,
      ...returnToTheDepthsOfYothCardDefs,
      ...returnToShatteredAeonsCardDefs,
    ],
  },
  {
    campaign: 'Return to The Circle Undone',
    pack: 'rttcu',
    cards: [
      ...returnToTheCircleUndoneEncounterCardDefs,
      returnToTwilightEstateCard,
      ...returnToTheWitchingHourCardDefs,
      ...returnToDeathsDoorstepCardDefs,
      ...returnToTheSecretNameCardDefs,
      ...returnToTheWagesOfSinCardDefs,
      ...returnToForTheGreaterGoodCardDefs,
      ...returnToUnionAndDisillusionCardDefs,
      ...returnToInTheClutchesOfChaosCardDefs,
      ...returnToBeforeTheBlackThroneCardDefs,
    ],
  },
  {
    campaign: 'The Dunwich Legacy, its shared sets',
    pack: 'dwl',
    cards: dunwichEncounterCardDefs,
  },
  {
    campaign: 'Extracurricular Activity',
    pack: 'dwl',
    cards: extracurricularActivityCardDefs.filter(
      (card) => card.encounterCode === EXTRACURRICULAR_ACTIVITY_SETS.extracurricularActivity,
    ),
  },
  {
    campaign: 'The House Always Wins',
    pack: 'dwl',
    cards: theHouseAlwaysWinsCardDefs.filter(
      (card) => card.encounterCode === HOUSE_ALWAYS_WINS_SETS.theHouseAlwaysWins,
    ),
  },
  {
    campaign: 'The Miskatonic Museum',
    pack: 'tmm',
    cards: theMiskatonicMuseumCardDefs.filter(
      (card) => card.encounterCode === MISKATONIC_MUSEUM_SETS.theMiskatonicMuseum,
    ),
  },
  {
    campaign: 'The Essex County Express',
    pack: 'tece',
    cards: theEssexCountyExpressCardDefs.filter(
      (card) => card.encounterCode === ESSEX_COUNTY_EXPRESS_SETS.theEssexCountyExpress,
    ),
  },
  {
    campaign: 'Blood on the Altar',
    pack: 'bota',
    cards: bloodOnTheAltarCardDefs.filter(
      (card) => card.encounterCode === BLOOD_ON_THE_ALTAR_SETS.bloodOnTheAltar,
    ),
  },
  {
    campaign: 'Undimensioned and Unseen',
    pack: 'uau',
    cards: undimensionedAndUnseenCardDefs.filter(
      (card) => card.encounterCode === UNDIMENSIONED_AND_UNSEEN_SETS.undimensionedAndUnseen,
    ),
  },
  {
    campaign: 'Where Doom Awaits',
    pack: 'wda',
    cards: whereDoomAwaitsCardDefs.filter(
      (card) => card.encounterCode === WHERE_DOOM_AWAITS_SETS.whereDoomAwaits,
    ),
  },
  {
    campaign: 'Lost in Time and Space',
    pack: 'litas',
    cards: lostInTimeAndSpaceCardDefs.filter(
      (card) => card.encounterCode === LOST_IN_TIME_AND_SPACE_SETS.lostInTimeAndSpace,
    ),
  },
  {
    campaign: 'Return to The Dunwich Legacy',
    pack: 'rtdwl',
    cards: [
      ...returnToTheDunwichLegacyEncounterCardDefs,
      ...returnToExtracurricularActivityCardDefs,
      ...returnToTheHouseAlwaysWinsCardDefs,
      ...returnToTheMiskatonicMuseumCardDefs,
      ...returnToTheEssexCountyExpressCardDefs,
      ...returnToBloodOnTheAltarCardDefs,
      ...returnToUndimensionedAndUnseenCardDefs,
      ...returnToWhereDoomAwaitsCardDefs,
      ...returnToLostInTimeAndSpaceCardDefs,
    ],
  },
  {
    campaign: 'The Innsmouth Conspiracy',
    pack: 'tic',
    // Agents of Cthulhu and Rats are the Core Set's sets, held to the Core Set pack above.
    cards: pitOfDespairCardDefs.filter(
      (card) =>
        card.encounterCode !== DEVOURER_BELOW_SETS.agentsOfCthulhu &&
        card.encounterCode !== GATHERING_SETS.rats,
    ),
  },
  {
    campaign: 'The Vanishing of Elina Harper',
    pack: 'tic',
    // The shared Innsmouth sets are held to The Pit of Despair's entry, which plays with all of them.
    cards: vanishingOfElinaHarperOwnCardDefs,
  },
  {
    campaign: 'The Path to Carcosa',
    pack: 'ptc',
    // Striking Fear and Rats, which Curtain Call also shuffles in, are held to the Core Set pack above.
    cards: [...curtainCallOwnCardDefs, ...carcosaEncounterCardDefs],
  },
  {
    campaign: 'In Too Deep',
    pack: 'itd',
    cards: inTooDeepOwnCardDefs,
  },
  {
    campaign: 'Devil Reef',
    pack: 'def',
    // The shared sets Devil Reef adds (Agents of Hydra, Malfunction) are in The Pit of Despair's pack.
    cards: devilReefOwnCardDefs,
  },
  {
    campaign: 'Horror in High Gear',
    pack: 'hhg',
    cards: horrorInHighGearOwnCardDefs,
  },
  {
    campaign: 'A Light in the Fog',
    pack: 'lif',
    cards: lightInTheFogOwnCardDefs,
  },
  {
    campaign: 'The Lair of Dagon',
    pack: 'lod',
    cards: lairOfDagonOwnCardDefs,
  },
  {
    campaign: 'Into the Maelstrom',
    pack: 'itm',
    cards: intoTheMaelstromOwnCardDefs,
  },
])('the hand-entered $campaign cards', ({ pack, cards }) => {
  const fetched = cachedPack(pack);

  it.skipIf(fetched.length === 0).each(labelled(cards))(
    'print what ArkhamDB has for $label',
    ({ stats }) => {
      const def = fetched.find((card) => card.code === stats.code);
      const entered = withoutUnchecked(stats.code, enteredStats(stats));

      expect(
        def && withoutUnchecked(stats.code, arkhamDbStats(def, stats.byHand === true)),
      ).toEqual({
        ...entered,
        // ArkhamDB names no back picture for many double-sided cards (Core Set (2026)
        // locations, an agenda whose back is a linked card); the hand-entered path follows
        // arkhamdb.com's naming there, so only a back ArkhamDB names is held to it.
        backImageSrc: def?.backImageSrc && entered.backImageSrc,
        // ArkhamDB has no pictures of newer packs yet (Children of Blood), so only a front it
        // names is held to it, like a back.
        imageSrc: def?.imageSrc && entered.imageSrc,
      });
    },
  );
});
