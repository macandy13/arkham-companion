import {
  cardDbWith,
  type CampaignDefinition,
  type CardDb,
  type ScenarioDefinition,
} from '@arkham/engine';
import type { CampaignGuide } from './campaign_guide';
import { brethrenOfAsh } from './brethren_of_ash/campaign';
import { childrenOfBlood } from './children_of_blood/campaign';
import { twilightEstateCards } from './disappearance_at_the_twilight_estate/cards';
import { missingPersonsCards } from './disappearance_at_the_twilight_estate/missing_persons';
import { disappearanceAtTheTwilightEstate } from './disappearance_at_the_twilight_estate/scenario';
import { witchingHourCards } from './the_witching_hour/cards';
import { theWitchingHour } from './the_witching_hour/scenario';
import { deathsDoorstepCards } from './at_deaths_doorstep/cards';
import { atDeathsDoorstep } from './at_deaths_doorstep/scenario';
import { secretNameCards } from './the_secret_name/cards';
import { theSecretName } from './the_secret_name/scenario';
import { wagesOfSinCards } from './the_wages_of_sin/cards';
import { theWagesOfSin } from './the_wages_of_sin/scenario';
import { greaterGoodCards } from './for_the_greater_good/cards';
import { forTheGreaterGood } from './for_the_greater_good/scenario';
import { unionAndDisillusionCards } from './union_and_disillusion/cards';
import { unionAndDisillusion } from './union_and_disillusion/scenario';
import { clutchesOfChaosCards } from './in_the_clutches_of_chaos/cards';
import { inTheClutchesOfChaos } from './in_the_clutches_of_chaos/scenario';
import { blackThroneCards } from './before_the_black_throne/cards';
import { beforeTheBlackThrone } from './before_the_black_throne/scenario';
import { nightOfTheZealot, returnToTheNightOfTheZealot } from './night_of_the_zealot/campaign';
import { returnToTheUntamedWildsCards } from './return_to_the_untamed_wilds/cards';
import { returnToTheUntamedWilds } from './return_to_the_untamed_wilds/scenario';
import { returnToTheDoomOfEztliCards } from './return_to_the_doom_of_eztli/cards';
import { returnToTheDoomOfEztli } from './return_to_the_doom_of_eztli/scenario';
import { returnToThreadsOfFateCards } from './return_to_threads_of_fate/cards';
import { returnToThreadsOfFate } from './return_to_threads_of_fate/scenario';
import { returnToTheBoundaryBeyondCards } from './return_to_the_boundary_beyond/cards';
import { returnToTheBoundaryBeyond } from './return_to_the_boundary_beyond/scenario';
import { returnToHeartOfTheEldersPartOneCards } from './return_to_heart_of_the_elders_part_one/cards';
import { returnToHeartOfTheEldersPartOne } from './return_to_heart_of_the_elders_part_one/scenario';
import { returnToHeartOfTheEldersPartTwoCards } from './return_to_heart_of_the_elders_part_two/cards';
import { returnToHeartOfTheEldersPartTwo } from './return_to_heart_of_the_elders_part_two/scenario';
import { returnToTheCityOfArchivesCards } from './return_to_the_city_of_archives/cards';
import { returnToTheCityOfArchives } from './return_to_the_city_of_archives/scenario';
import { returnToTheDepthsOfYothCards } from './return_to_the_depths_of_yoth/cards';
import { returnToTheDepthsOfYoth } from './return_to_the_depths_of_yoth/scenario';
import { returnToShatteredAeonsCards } from './return_to_shattered_aeons/cards';
import { returnToShatteredAeons } from './return_to_shattered_aeons/scenario';
import { returnToTurnBackTimeCards } from './return_to_turn_back_time/cards';
import { returnToTurnBackTime } from './return_to_turn_back_time/scenario';
import { returnToTheGatheringCards } from './return_to_the_gathering/cards';
import { returnToTheGathering } from './return_to_the_gathering/scenario';
import { returnToTheMidnightMasksCards } from './return_to_the_midnight_masks/cards';
import { returnToTheMidnightMasks } from './return_to_the_midnight_masks/scenario';
import { returnToTheDevourerBelowCards } from './return_to_the_devourer_below/cards';
import { returnToTheDevourerBelow } from './return_to_the_devourer_below/scenario';
import { queenOfAshCards } from './queen_of_ash/cards';
import { queenOfAsh } from './queen_of_ash/scenario';
import { riverOfBloodCards } from './river_of_blood/cards';
import { riverOfBlood } from './river_of_blood/scenario';
import { newHorizonsCards } from './new_horizons/cards';
import { newHorizons } from './new_horizons/scenario';
import { bloodMoneyCards } from './blood_money/cards';
import { bloodMoney } from './blood_money/scenario';
import { smokeAndMirrorsCards } from './smoke_and_mirrors/cards';
import { smokeAndMirrors } from './smoke_and_mirrors/scenario';
import { spreadingFlamesCards } from './spreading_flames/cards';
import { spreadingFlames } from './spreading_flames/scenario';
import { theDevourerBelowCards } from './the_devourer_below/cards';
import { theDevourerBelow } from './the_devourer_below/scenario';
import { returnToTwilightEstateCards } from './return_to_disappearance_at_the_twilight_estate/cards';
import { returnToDisappearanceAtTheTwilightEstate } from './return_to_disappearance_at_the_twilight_estate/scenario';
import { returnToTheWitchingHourCards } from './return_to_the_witching_hour/cards';
import { returnToTheWitchingHour } from './return_to_the_witching_hour/scenario';
import { returnToDeathsDoorstepCards } from './return_to_at_deaths_doorstep/cards';
import { returnToAtDeathsDoorstep } from './return_to_at_deaths_doorstep/scenario';
import { returnToTheSecretNameCards } from './return_to_the_secret_name/cards';
import { returnToTheSecretName } from './return_to_the_secret_name/scenario';
import { returnToTheWagesOfSinCards } from './return_to_the_wages_of_sin/cards';
import { returnToTheWagesOfSin } from './return_to_the_wages_of_sin/scenario';
import { returnToForTheGreaterGoodCards } from './return_to_for_the_greater_good/cards';
import { returnToForTheGreaterGood } from './return_to_for_the_greater_good/scenario';
import { returnToUnionAndDisillusionCards } from './return_to_union_and_disillusion/cards';
import { returnToUnionAndDisillusion } from './return_to_union_and_disillusion/scenario';
import { returnToInTheClutchesOfChaosCards } from './return_to_in_the_clutches_of_chaos/cards';
import { returnToInTheClutchesOfChaos } from './return_to_in_the_clutches_of_chaos/scenario';
import { returnToBeforeTheBlackThroneCards } from './return_to_before_the_black_throne/cards';
import { returnToBeforeTheBlackThrone } from './return_to_before_the_black_throne/scenario';
import { returnToTheCircleUndone, theCircleUndone } from './the_circle_undone/campaign';
import { theGatheringCards } from './the_gathering/cards';
import { theGathering } from './the_gathering/scenario';
import { theMidnightMasksCards } from './the_midnight_masks/cards';
import { theMidnightMasks } from './the_midnight_masks/scenario';
import { returnToTheDunwichLegacy, theDunwichLegacy } from './the_dunwich_legacy/campaign';
import { extracurricularActivityCards } from './extracurricular_activity/cards';
import { extracurricularActivity } from './extracurricular_activity/scenario';
import { theHouseAlwaysWinsCards } from './the_house_always_wins/cards';
import { theHouseAlwaysWins } from './the_house_always_wins/scenario';
import { theMiskatonicMuseumCards } from './the_miskatonic_museum/cards';
import { theMiskatonicMuseum } from './the_miskatonic_museum/scenario';
import { theEssexCountyExpressCards } from './the_essex_county_express/cards';
import { theEssexCountyExpress } from './the_essex_county_express/scenario';
import { bloodOnTheAltarCards } from './blood_on_the_altar/cards';
import { bloodOnTheAltar } from './blood_on_the_altar/scenario';
import { undimensionedAndUnseenCards } from './undimensioned_and_unseen/cards';
import { undimensionedAndUnseen } from './undimensioned_and_unseen/scenario';
import { whereDoomAwaitsCards } from './where_doom_awaits/cards';
import { whereDoomAwaits } from './where_doom_awaits/scenario';
import { lostInTimeAndSpaceCards } from './lost_in_time_and_space/cards';
import { lostInTimeAndSpace } from './lost_in_time_and_space/scenario';
import { returnToExtracurricularActivityCards } from './return_to_extracurricular_activity/cards';
import { returnToExtracurricularActivity } from './return_to_extracurricular_activity/scenario';
import { returnToTheHouseAlwaysWinsCards } from './return_to_the_house_always_wins/cards';
import { returnToTheHouseAlwaysWins } from './return_to_the_house_always_wins/scenario';
import { returnToTheMiskatonicMuseumCards } from './return_to_the_miskatonic_museum/cards';
import { returnToTheMiskatonicMuseum } from './return_to_the_miskatonic_museum/scenario';
import { returnToTheEssexCountyExpressCards } from './return_to_the_essex_county_express/cards';
import { returnToTheEssexCountyExpress } from './return_to_the_essex_county_express/scenario';
import { returnToBloodOnTheAltarCards } from './return_to_blood_on_the_altar/cards';
import { returnToBloodOnTheAltar } from './return_to_blood_on_the_altar/scenario';
import { returnToUndimensionedAndUnseenCards } from './return_to_undimensioned_and_unseen/cards';
import { returnToUndimensionedAndUnseen } from './return_to_undimensioned_and_unseen/scenario';
import { returnToWhereDoomAwaitsCards } from './return_to_where_doom_awaits/cards';
import { returnToWhereDoomAwaits } from './return_to_where_doom_awaits/scenario';
import { returnToLostInTimeAndSpaceCards } from './return_to_lost_in_time_and_space/cards';
import { returnToLostInTimeAndSpace } from './return_to_lost_in_time_and_space/scenario';
import { FORGOTTEN_AGE_GUIDE } from './the_forgotten_age/guide';
import { returnToTheForgottenAge, theForgottenAge } from './the_forgotten_age/campaign';
import { doomOfEztliCards } from './the_doom_of_eztli/cards';
import { theDoomOfEztli } from './the_doom_of_eztli/scenario';
import { untamedWildsCards } from './the_untamed_wilds/cards';
import { theUntamedWilds } from './the_untamed_wilds/scenario';
import { boundaryBeyondCards } from './the_boundary_beyond/cards';
import { heartOfTheEldersCards } from './heart_of_the_elders/cards';
import { heartOfTheEldersPartOne } from './heart_of_the_elders/part_one';
import { heartOfTheEldersPartTwo } from './heart_of_the_elders/part_two';
import { heartOfTheEldersPartTwoCards } from './heart_of_the_elders/part_two_cards';
import { cityOfArchivesCards } from './the_city_of_archives/cards';
import { theCityOfArchives } from './the_city_of_archives/scenario';
import { depthsOfYothCards } from './the_depths_of_yoth/cards';
import { theDepthsOfYoth } from './the_depths_of_yoth/scenario';
import { shatteredAeonsCards } from './shattered_aeons/cards';
import { shatteredAeons } from './shattered_aeons/scenario';
import { turnBackTimeCards } from './turn_back_time/cards';
import { turnBackTime } from './turn_back_time/scenario';
import { theBoundaryBeyond } from './the_boundary_beyond/scenario';
import { inTooDeepCards } from './in_too_deep/cards';
import { inTooDeep } from './in_too_deep/scenario';
import { devilReefCards } from './devil_reef/cards';
import { devilReef } from './devil_reef/scenario';
import { horrorInHighGearCards } from './horror_in_high_gear/cards';
import { horrorInHighGear } from './horror_in_high_gear/scenario';
import { lightInTheFogCards } from './a_light_in_the_fog/cards';
import { aLightInTheFog } from './a_light_in_the_fog/scenario';
import { lairOfDagonCards } from './the_lair_of_dagon/cards';
import { theLairOfDagon } from './the_lair_of_dagon/scenario';
import { intoTheMaelstromCards } from './into_the_maelstrom/cards';
import { intoTheMaelstrom } from './into_the_maelstrom/scenario';
import { theInnsmouthConspiracy } from './the_innsmouth_conspiracy/campaign';
import { pitOfDespairCards } from './the_pit_of_despair/cards';
import { thePitOfDespair } from './the_pit_of_despair/scenario';
import { vanishingOfElinaHarperCards } from './the_vanishing_of_elina_harper/cards';
import { theVanishingOfElinaHarper } from './the_vanishing_of_elina_harper/scenario';
import { threadsOfFateCards } from './threads_of_fate/cards';
import { threadsOfFate } from './threads_of_fate/scenario';

/**
 * A scenario the app plays: its definition, the encounter cards the engine needs to run it, and
 * the stem of its translation keys (the app names it `scenarios.<textKey>`). Every list of
 * scenarios (the web app's catalog, the play tester, the setup tests) maps over `SCENARIOS`, so
 * a new scenario is one entry here.
 */
export interface PlayableScenario {
  readonly definition: ScenarioDefinition;
  readonly cards: CardDb;
  readonly textKey: string;
  /**
   * The ArkhamDB packs holding the scenario's own cards when its campaign's
   * (`PlayableCampaign.packCodes`) don't, as a Return to box's (which only plays with its Core
   * Set); the wizard offers it only to players who own one of these. Omitted, the campaign's do.
   */
  readonly packCodes?: readonly string[];
}

/**
 * A campaign the app plays: its definition, the stem of its translation keys (`campaigns.<textKey>`
 * names it, `story.<textKey>` holds its log's words) and the ArkhamDB packs that contain it
 * (`PackDef.code`), which the settings offer for the collection.
 */
export interface PlayableCampaign {
  readonly definition: CampaignDefinition;
  readonly textKey: string;
  readonly packCodes: readonly string[];
  /**
   * The same campaign with a Return to box's scenarios, offered beside it to players who own
   * `packCodes` (the box only plays with its Core Set). It names itself `campaigns.<textKey>` but
   * shares this campaign's log words (`story.<this textKey>`) and its place in the collection,
   * which lists the box with this campaign's packs.
   */
  readonly returnTo?: {
    readonly definition: CampaignDefinition;
    readonly textKey: string;
    readonly packCodes: readonly string[];
  };
  /**
   * Where the story passages of the campaign's scenarios are in its official guide, for the app to
   * show them. Left out until a campaign's passages are entered (milestone MN, #2539); the Return
   * to version has none, as FFG publishes no guide for the Return to boxes.
   */
  readonly guide?: CampaignGuide;
}

/** Every playable scenario, in campaign order. */
export const SCENARIOS: readonly PlayableScenario[] = [
  { definition: theGathering, cards: theGatheringCards, textKey: 'theGathering' },
  { definition: theMidnightMasks, cards: theMidnightMasksCards, textKey: 'theMidnightMasks' },
  { definition: theDevourerBelow, cards: theDevourerBelowCards, textKey: 'theDevourerBelow' },
  {
    definition: returnToTheGathering,
    cards: returnToTheGatheringCards,
    textKey: 'returnToTheGathering',
    packCodes: ['rtnotz'],
  },
  {
    definition: returnToTheMidnightMasks,
    cards: returnToTheMidnightMasksCards,
    textKey: 'returnToTheMidnightMasks',
    packCodes: ['rtnotz'],
  },
  {
    definition: returnToTheDevourerBelow,
    cards: returnToTheDevourerBelowCards,
    textKey: 'returnToTheDevourerBelow',
    packCodes: ['rtnotz'],
  },
  { definition: spreadingFlames, cards: spreadingFlamesCards, textKey: 'spreadingFlames' },
  { definition: smokeAndMirrors, cards: smokeAndMirrorsCards, textKey: 'smokeAndMirrors' },
  { definition: queenOfAsh, cards: queenOfAshCards, textKey: 'queenOfAsh' },
  { definition: riverOfBlood, cards: riverOfBloodCards, textKey: 'riverOfBlood' },
  { definition: newHorizons, cards: newHorizonsCards, textKey: 'newHorizons' },
  { definition: bloodMoney, cards: bloodMoneyCards, textKey: 'bloodMoney' },
  {
    definition: extracurricularActivity,
    cards: extracurricularActivityCards,
    textKey: 'extracurricularActivity',
  },
  {
    definition: theHouseAlwaysWins,
    cards: theHouseAlwaysWinsCards,
    textKey: 'theHouseAlwaysWins',
  },
  {
    definition: theMiskatonicMuseum,
    cards: theMiskatonicMuseumCards,
    textKey: 'theMiskatonicMuseum',
  },
  {
    definition: theEssexCountyExpress,
    cards: theEssexCountyExpressCards,
    textKey: 'theEssexCountyExpress',
  },
  { definition: bloodOnTheAltar, cards: bloodOnTheAltarCards, textKey: 'bloodOnTheAltar' },
  {
    definition: undimensionedAndUnseen,
    cards: undimensionedAndUnseenCards,
    textKey: 'undimensionedAndUnseen',
  },
  { definition: whereDoomAwaits, cards: whereDoomAwaitsCards, textKey: 'whereDoomAwaits' },
  {
    definition: lostInTimeAndSpace,
    cards: lostInTimeAndSpaceCards,
    textKey: 'lostInTimeAndSpace',
  },
  {
    definition: returnToExtracurricularActivity,
    cards: returnToExtracurricularActivityCards,
    textKey: 'returnToExtracurricularActivity',
    packCodes: ['rtdwl'],
  },
  {
    definition: returnToTheHouseAlwaysWins,
    cards: returnToTheHouseAlwaysWinsCards,
    textKey: 'returnToTheHouseAlwaysWins',
    packCodes: ['rtdwl'],
  },
  {
    definition: returnToTheMiskatonicMuseum,
    cards: returnToTheMiskatonicMuseumCards,
    textKey: 'returnToTheMiskatonicMuseum',
    packCodes: ['rtdwl'],
  },
  {
    definition: returnToTheEssexCountyExpress,
    cards: returnToTheEssexCountyExpressCards,
    textKey: 'returnToTheEssexCountyExpress',
    packCodes: ['rtdwl'],
  },
  {
    definition: returnToBloodOnTheAltar,
    cards: returnToBloodOnTheAltarCards,
    textKey: 'returnToBloodOnTheAltar',
    packCodes: ['rtdwl'],
  },
  {
    definition: returnToUndimensionedAndUnseen,
    cards: returnToUndimensionedAndUnseenCards,
    textKey: 'returnToUndimensionedAndUnseen',
    packCodes: ['rtdwl'],
  },
  {
    definition: returnToWhereDoomAwaits,
    cards: returnToWhereDoomAwaitsCards,
    textKey: 'returnToWhereDoomAwaits',
    packCodes: ['rtdwl'],
  },
  {
    definition: returnToLostInTimeAndSpace,
    cards: returnToLostInTimeAndSpaceCards,
    textKey: 'returnToLostInTimeAndSpace',
    packCodes: ['rtdwl'],
  },
  { definition: theUntamedWilds, cards: untamedWildsCards, textKey: 'theUntamedWilds' },
  { definition: theDoomOfEztli, cards: doomOfEztliCards, textKey: 'theDoomOfEztli' },
  { definition: threadsOfFate, cards: threadsOfFateCards, textKey: 'threadsOfFate' },
  { definition: theBoundaryBeyond, cards: boundaryBeyondCards, textKey: 'theBoundaryBeyond' },
  {
    definition: heartOfTheEldersPartOne,
    cards: heartOfTheEldersCards,
    textKey: 'heartOfTheEldersPartOne',
  },
  {
    definition: heartOfTheEldersPartTwo,
    cards: heartOfTheEldersPartTwoCards,
    textKey: 'heartOfTheEldersPartTwo',
  },
  { definition: theCityOfArchives, cards: cityOfArchivesCards, textKey: 'theCityOfArchives' },
  { definition: theDepthsOfYoth, cards: depthsOfYothCards, textKey: 'theDepthsOfYoth' },
  { definition: shatteredAeons, cards: shatteredAeonsCards, textKey: 'shatteredAeons' },
  { definition: turnBackTime, cards: turnBackTimeCards, textKey: 'turnBackTime' },
  {
    definition: returnToTheUntamedWilds,
    cards: returnToTheUntamedWildsCards,
    textKey: 'returnToTheUntamedWilds',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToTheDoomOfEztli,
    cards: returnToTheDoomOfEztliCards,
    textKey: 'returnToTheDoomOfEztli',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToThreadsOfFate,
    cards: returnToThreadsOfFateCards,
    textKey: 'returnToThreadsOfFate',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToTheBoundaryBeyond,
    cards: returnToTheBoundaryBeyondCards,
    textKey: 'returnToTheBoundaryBeyond',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToHeartOfTheEldersPartOne,
    cards: returnToHeartOfTheEldersPartOneCards,
    textKey: 'returnToHeartOfTheEldersPartOne',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToHeartOfTheEldersPartTwo,
    cards: returnToHeartOfTheEldersPartTwoCards,
    textKey: 'returnToHeartOfTheEldersPartTwo',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToTheCityOfArchives,
    cards: returnToTheCityOfArchivesCards,
    textKey: 'returnToTheCityOfArchives',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToTheDepthsOfYoth,
    cards: returnToTheDepthsOfYothCards,
    textKey: 'returnToTheDepthsOfYoth',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToShatteredAeons,
    cards: returnToShatteredAeonsCards,
    textKey: 'returnToShatteredAeons',
    packCodes: ['rttfa'],
  },
  {
    definition: returnToTurnBackTime,
    cards: returnToTurnBackTimeCards,
    textKey: 'returnToTurnBackTime',
    packCodes: ['rttfa'],
  },
  {
    definition: disappearanceAtTheTwilightEstate,
    // The missing persons are no player's investigators, so the scenario brings their cards.
    cards: cardDbWith(twilightEstateCards, missingPersonsCards),
    textKey: 'disappearanceAtTheTwilightEstate',
  },
  { definition: theWitchingHour, cards: witchingHourCards, textKey: 'theWitchingHour' },
  { definition: atDeathsDoorstep, cards: deathsDoorstepCards, textKey: 'atDeathsDoorstep' },
  { definition: theSecretName, cards: secretNameCards, textKey: 'theSecretName' },
  { definition: theWagesOfSin, cards: wagesOfSinCards, textKey: 'theWagesOfSin' },
  { definition: forTheGreaterGood, cards: greaterGoodCards, textKey: 'forTheGreaterGood' },
  {
    definition: unionAndDisillusion,
    cards: unionAndDisillusionCards,
    textKey: 'unionAndDisillusion',
  },
  {
    definition: inTheClutchesOfChaos,
    cards: clutchesOfChaosCards,
    textKey: 'inTheClutchesOfChaos',
  },
  {
    definition: beforeTheBlackThrone,
    cards: blackThroneCards,
    textKey: 'beforeTheBlackThrone',
  },
  {
    definition: returnToDisappearanceAtTheTwilightEstate,
    // As in the original prologue, the missing persons' cards come with the scenario.
    cards: cardDbWith(returnToTwilightEstateCards, missingPersonsCards),
    textKey: 'returnToDisappearanceAtTheTwilightEstate',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToTheWitchingHour,
    cards: returnToTheWitchingHourCards,
    textKey: 'returnToTheWitchingHour',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToAtDeathsDoorstep,
    cards: returnToDeathsDoorstepCards,
    textKey: 'returnToAtDeathsDoorstep',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToTheSecretName,
    cards: returnToTheSecretNameCards,
    textKey: 'returnToTheSecretName',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToTheWagesOfSin,
    cards: returnToTheWagesOfSinCards,
    textKey: 'returnToTheWagesOfSin',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToForTheGreaterGood,
    cards: returnToForTheGreaterGoodCards,
    textKey: 'returnToForTheGreaterGood',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToUnionAndDisillusion,
    cards: returnToUnionAndDisillusionCards,
    textKey: 'returnToUnionAndDisillusion',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToInTheClutchesOfChaos,
    cards: returnToInTheClutchesOfChaosCards,
    textKey: 'returnToInTheClutchesOfChaos',
    packCodes: ['rttcu'],
  },
  {
    definition: returnToBeforeTheBlackThrone,
    cards: returnToBeforeTheBlackThroneCards,
    textKey: 'returnToBeforeTheBlackThrone',
    packCodes: ['rttcu'],
  },
  { definition: thePitOfDespair, cards: pitOfDespairCards, textKey: 'thePitOfDespair' },
  {
    definition: theVanishingOfElinaHarper,
    cards: vanishingOfElinaHarperCards,
    textKey: 'theVanishingOfElinaHarper',
  },
  { definition: inTooDeep, cards: inTooDeepCards, textKey: 'inTooDeep' },
  { definition: devilReef, cards: devilReefCards, textKey: 'devilReef' },
  { definition: horrorInHighGear, cards: horrorInHighGearCards, textKey: 'horrorInHighGear' },
  { definition: aLightInTheFog, cards: lightInTheFogCards, textKey: 'aLightInTheFog' },
  { definition: theLairOfDagon, cards: lairOfDagonCards, textKey: 'theLairOfDagon' },
  { definition: intoTheMaelstrom, cards: intoTheMaelstromCards, textKey: 'intoTheMaelstrom' },
];

/** Every playable campaign, in play order. */
export const CAMPAIGNS: readonly PlayableCampaign[] = [
  // The Revised Core Set reprints the Core Set with the same campaign. The Return to box is listed
  // too, so the collection settings offer it with the campaign it belongs to.
  {
    definition: nightOfTheZealot,
    textKey: 'nightOfTheZealot',
    packCodes: ['core', 'rcore', 'rtnotz'],
    returnTo: {
      definition: returnToTheNightOfTheZealot,
      textKey: 'returnToTheNightOfTheZealot',
      packCodes: ['rtnotz'],
    },
  },
  { definition: brethrenOfAsh, textKey: 'brethrenOfAsh', packCodes: ['core_2026'] },
  { definition: childrenOfBlood, textKey: 'childrenOfBlood', packCodes: ['cob'] },
  {
    definition: theDunwichLegacy,
    textKey: 'theDunwichLegacy',
    // The Dunwich Legacy's deluxe box and its six Mythos packs; its campaign expansion reprints them.
    // The Return to box is listed too, as with Night of the Zealot.
    packCodes: ['dwl', 'tmm', 'tece', 'bota', 'uau', 'wda', 'litas', 'dwlc', 'rtdwl'],
    returnTo: {
      definition: returnToTheDunwichLegacy,
      textKey: 'returnToTheDunwichLegacy',
      packCodes: ['rtdwl'],
    },
  },
  {
    definition: theForgottenAge,
    textKey: 'theForgottenAge',
    guide: FORGOTTEN_AGE_GUIDE,
    // The Forgotten Age's deluxe box and its six Mythos packs; its campaign expansion reprints them.
    // The Return to box is listed too, as with Night of the Zealot.
    packCodes: ['tfa', 'tof', 'tbb', 'hote', 'tcoa', 'tdoy', 'sha', 'tfac', 'rttfa'],
    returnTo: {
      definition: returnToTheForgottenAge,
      textKey: 'returnToTheForgottenAge',
      packCodes: ['rttfa'],
    },
  },
  {
    definition: theCircleUndone,
    textKey: 'theCircleUndone',
    // The Return to box is listed too, as with Night of the Zealot.
    packCodes: ['tcu', 'tsn', 'wos', 'fgg', 'uad', 'icc', 'bbt', 'rttcu'],
    returnTo: {
      definition: returnToTheCircleUndone,
      textKey: 'returnToTheCircleUndone',
      packCodes: ['rttcu'],
    },
  },
  {
    definition: theInnsmouthConspiracy,
    textKey: 'theInnsmouthConspiracy',
    // The Innsmouth Conspiracy's deluxe box and its six Mythos packs; its campaign expansion reprints them.
    packCodes: ['tic', 'itd', 'def', 'hhg', 'lif', 'lod', 'itm', 'ticc'],
  },
];
