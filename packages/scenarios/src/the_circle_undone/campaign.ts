import {
  campaignDefinitionId,
  cardCode,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
} from '@arkham/engine';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { theWitchingHour } from '../the_witching_hour/scenario';
import { atDeathsDoorstep } from '../at_deaths_doorstep/scenario';
import { tellTheLodge } from '../the_secret_name/intro';
import { theSecretName } from '../the_secret_name/scenario';
import { theWagesOfSin } from '../the_wages_of_sin/scenario';
import { forTheGreaterGood } from '../for_the_greater_good/scenario';
import { unionAndDisillusion } from '../union_and_disillusion/scenario';
import { inTheClutchesOfChaos } from '../in_the_clutches_of_chaos/scenario';
import { beforeTheBlackThrone } from '../before_the_black_throne/scenario';
import { theInnerCircle } from './inner_circle';
import { thePointOfNoReturn } from './point_of_no_return';
import { thePriceOfProgress } from './price_of_progress';
import { returnToTwistOfFate, twistOfFate } from './twist_of_fate';
import { CIRCLE_STORY } from './story';
import { returnToCampaign } from '../return_to';
import { returnToDisappearanceAtTheTwilightEstate } from '../return_to_disappearance_at_the_twilight_estate/scenario';
import { returnToTheWitchingHour } from '../return_to_the_witching_hour/scenario';
import { returnToAtDeathsDoorstep } from '../return_to_at_deaths_doorstep/scenario';
import { returnToTheSecretName } from '../return_to_the_secret_name/scenario';
import { returnToTheWagesOfSin } from '../return_to_the_wages_of_sin/scenario';
import { returnToForTheGreaterGood } from '../return_to_for_the_greater_good/scenario';
import { returnToUnionAndDisillusion } from '../return_to_union_and_disillusion/scenario';
import { returnToInTheClutchesOfChaos } from '../return_to_in_the_clutches_of_chaos/scenario';
import { returnToBeforeTheBlackThrone } from '../return_to_before_the_black_throne/scenario';

/** Translation key prefix of the fate choice's words. */
const fateKeyPrefix = 'story.theCircleUndone.yourFate';

/**
 * The Witching Hour's intro, Anna Kaslow's tarot reading: the lead investigator accepts their
 * fate (2 tablet tokens, and The Tower · XVI and Ace of Rods for their deck) or rejects it (2
 * elder thing tokens). It writes only to the campaign log, before the scenario's setup, so it is
 * the interlude after the prologue: the app asks it as the players move on to The Witching Hour.
 */
const chooseYourFate: InterludeDefinition = {
  id: interludeId('your-fate'),
  afterScenario: disappearanceAtTheTwilightEstate.id,
  steps: [
    {
      kind: 'decide',
      questionKey: `${fateKeyPrefix}.question`,
      options: [
        {
          labelKey: `${fateKeyPrefix}.accept`,
          steps: [
            {
              kind: 'record',
              key: CIRCLE_STORY.acceptedYourFate,
              value: { kind: 'flag', value: true },
            },
            { kind: 'addChaosToken', token: 'tablet' },
            { kind: 'addChaosToken', token: 'tablet' },
            // The lead investigator earns both. An interlude can only name the team ('each'), so
            // the players pick the lead for each card, and the by-hand line says both go to them.
            { kind: 'earnCard', to: 'each', choose: true, card: cardCode('05042') },
            { kind: 'earnCard', to: 'each', choose: true, card: cardCode('05040') },
            { kind: 'byHand', textKey: `${fateKeyPrefix}.addTarot` },
          ],
        },
        {
          labelKey: `${fateKeyPrefix}.reject`,
          steps: [
            {
              kind: 'record',
              key: CIRCLE_STORY.rejectedYourFate,
              value: { kind: 'flag', value: true },
            },
            { kind: 'addChaosToken', token: 'elderThing' },
            { kind: 'addChaosToken', token: 'elderThing' },
          ],
        },
      ],
    },
  ],
};

/**
 * The Circle Undone: its prologue, Disappearance at the Twilight Estate, The Witching Hour
 * with the choice of fate before it, At Death's Doorstep with Interlude II after it, The Secret
 * Name with its intro for members of the Lodge, The Wages of Sin, For the Greater Good with
 * Interlude III after it, Union and Disillusion with its point of no return before it, In the
 * Clutches of Chaos with Interlude IV after it, and Before the Black Throne, whose resolutions end
 * the campaign; the epilogue is read from the book. The campaign bag is the one its guide lists,
 * which the prologue plays with too. The prologue's evidence and the missing persons' fates are
 * written by hand (`twilightEstateResolutions`).
 */
export const theCircleUndone: CampaignDefinition = {
  id: campaignDefinitionId('the-circle-undone'),
  scenarios: [
    disappearanceAtTheTwilightEstate.id,
    theWitchingHour.id,
    atDeathsDoorstep.id,
    theSecretName.id,
    theWagesOfSin.id,
    forTheGreaterGood.id,
    unionAndDisillusion.id,
    inTheClutchesOfChaos.id,
    beforeTheBlackThrone.id,
  ],
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  interludes: [
    chooseYourFate,
    thePriceOfProgress,
    tellTheLodge,
    theInnerCircle,
    thePointOfNoReturn,
    twistOfFate,
  ],
  log: {
    notes: [
      CIRCLE_STORY.acceptedYourFate,
      CIRCLE_STORY.rejectedYourFate,
      CIRCLE_STORY.witchesSpellWasBroken,
      CIRCLE_STORY.escapedTheSpectralRealm,
      CIRCLE_STORY.learnedNothingOfTheLodgesSchemes,
      CIRCLE_STORY.neverSeenOrHeardFromAgain,
      CIRCLE_STORY.josefDisappearedIntoTheMist,
      CIRCLE_STORY.rescuedJosef,
      CIRCLE_STORY.josefIsAlive,
      CIRCLE_STORY.enemiesOfTheLodge,
      CIRCLE_STORY.membersOfTheLodge,
      CIRCLE_STORY.deceivingTheLodge,
      CIRCLE_STORY.toldTheLodgeAboutTheCoven,
      CIRCLE_STORY.hidTheirKnowledgeOfTheCoven,
      CIRCLE_STORY.survivedTheWatchersEmbrace,
      CIRCLE_STORY.guardianOfTheTrapEmerged,
      CIRCLE_STORY.guardianOfTheTrapEmergedAndWasDefeated,
      CIRCLE_STORY.discoveredHowToOpenThePuzzleBox,
      CIRCLE_STORY.inductedIntoTheInnerCircle,
      CIRCLE_STORY.keptTheirMementosHidden,
      CIRCLE_STORY.sidedWithTheLodge,
      CIRCLE_STORY.sidedWithTheCoven,
      CIRCLE_STORY.trueWorkOfTheLodgeHasBegun,
      CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse,
      CIRCLE_STORY.anetteMasonIsPossessedByEvil,
      CIRCLE_STORY.continuedAlone,
      CIRCLE_STORY.askedAnetteForAssistance,
      CIRCLE_STORY.arrestedAnette,
      CIRCLE_STORY.anetteTaughtYouTheSpellsOfOld,
      CIRCLE_STORY.askedSanfordForAssistance,
      CIRCLE_STORY.arrestedSanford,
      CIRCLE_STORY.assumedControlOfTheSilverTwilightLodge,
      CIRCLE_STORY.doomDrawsEverCloser,
      CIRCLE_STORY.azathothDevouredTheUniverse,
      CIRCLE_STORY.azathothSlumbers,
      CIRCLE_STORY.leadInvestigatorJoinedThePipers,
      CIRCLE_STORY.signedTheBlackBook,
    ],
    sheets: [
      { kind: 'nameList', record: CIRCLE_STORY.mementosDiscovered },
      { kind: 'tally', record: CIRCLE_STORY.hereticsUnleashed },
      { kind: 'tally', record: CIRCLE_STORY.pathWindsBeforeYou },
    ],
  },
};

/**
 * Return to The Circle Undone (2021): The Circle Undone with each scenario swapped for its Return
 * to version, so the interludes, the chaos bag and the log stay the campaign's own, except that
 * Twist of Fate reads four more bullets (`returnToTwistOfFate`). Its log shows three more notes,
 * the ones only the Return to scenarios write: Erynn's meeting and joining (The Witching Hour, The
 * Wages of Sin) and Keziah's offer accepted (Union and Disillusion).
 */
export const returnToTheCircleUndone: CampaignDefinition = returnToCampaign(
  {
    ...theCircleUndone,
    interludes: theCircleUndone.interludes?.map((interlude) =>
      interlude === twistOfFate ? returnToTwistOfFate : interlude,
    ),
    log: {
      ...theCircleUndone.log,
      notes: [
        ...theCircleUndone.log.notes,
        CIRCLE_STORY.erynnWantsToMeet,
        CIRCLE_STORY.erynnJoinedTheInvestigators,
        CIRCLE_STORY.covenOfKeziahHoldsTheWorldInItsGrasp,
      ],
    },
  },
  campaignDefinitionId('return-to-the-circle-undone'),
  new Map([
    [disappearanceAtTheTwilightEstate.id, returnToDisappearanceAtTheTwilightEstate.id],
    [theWitchingHour.id, returnToTheWitchingHour.id],
    [atDeathsDoorstep.id, returnToAtDeathsDoorstep.id],
    [theSecretName.id, returnToTheSecretName.id],
    [theWagesOfSin.id, returnToTheWagesOfSin.id],
    [forTheGreaterGood.id, returnToForTheGreaterGood.id],
    [unionAndDisillusion.id, returnToUnionAndDisillusion.id],
    [inTheClutchesOfChaos.id, returnToInTheClutchesOfChaos.id],
    [beforeTheBlackThrone.id, returnToBeforeTheBlackThrone.id],
  ]),
);
