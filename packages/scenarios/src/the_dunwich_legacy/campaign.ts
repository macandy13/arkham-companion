import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type ScenarioId,
  type CardCode,
  type InterludeDefinition,
  type InterludeStep,
  type LogCondition,
  logSays,
  record,
} from '@arkham/engine';
import { BLOOD_ON_THE_ALTAR_CODES } from '../blood_on_the_altar/cards';
import { bloodOnTheAltar } from '../blood_on_the_altar/scenario';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { theHouseAlwaysWins } from '../the_house_always_wins/scenario';
import { theMiskatonicMuseum } from '../the_miskatonic_museum/scenario';
import { theEssexCountyExpress } from '../the_essex_county_express/scenario';
import { undimensionedAndUnseen } from '../undimensioned_and_unseen/scenario';
import { whereDoomAwaits } from '../where_doom_awaits/scenario';
import { lostInTimeAndSpace } from '../lost_in_time_and_space/scenario';
import { returnToCampaign } from '../return_to';
import { RETURN_TO_DUNWICH_IDS } from '../return_to_the_dunwich_legacy/ids';
import { returnToBloodOnTheAltar } from '../return_to_blood_on_the_altar/scenario';
import { returnToLostInTimeAndSpace } from '../return_to_lost_in_time_and_space/scenario';
import { returnToTheEssexCountyExpress } from '../return_to_the_essex_county_express/scenario';
import { returnToTheMiskatonicMuseum } from '../return_to_the_miskatonic_museum/scenario';
import { returnToUndimensionedAndUnseen } from '../return_to_undimensioned_and_unseen/scenario';
import { returnToWhereDoomAwaits } from '../return_to_where_doom_awaits/scenario';
import { DUNWICH_STORY } from './story';
import { DUNWICH_STORY_CARD_CODES } from './story_cards';

const story = DUNWICH_STORY;

/** The translation keys of the campaign's interludes, below its story key. */
const textKey = 'story.theDunwichLegacy';

/**
 * The prologue: the players choose which of the two missing professors to look for first, that
 * scenario is played first and the other one follows ("Proceed to either Scenario I-A or I-B").
 * The Return to campaign plays its own versions of the two (`dunwichPrologue`).
 */
export const DUNWICH_PROLOGUE: InterludeDefinition = dunwichPrologue(
  extracurricularActivity.id,
  theHouseAlwaysWins.id,
);

/**
 * The prologue offering `riceScenario` (Extracurricular Activity, to look for Professor Rice) or
 * `morganScenario` (The House Always Wins, to look for Dr. Morgan) first.
 */
function dunwichPrologue(
  riceScenario: ScenarioId,
  morganScenario: ScenarioId,
): InterludeDefinition {
  return {
    id: interludeId('dunwich-prologue'),
    steps: [
      {
        kind: 'decide',
        questionKey: `${textKey}.prologue.question`,
        options: [
          {
            labelKey: `${textKey}.prologue.rice`,
            steps: [{ kind: 'playNext', scenario: riceScenario }],
          },
          {
            labelKey: `${textKey}.prologue.morgan`,
            steps: [{ kind: 'playNext', scenario: morganScenario }],
          },
        ],
      },
    ],
  };
}

/** "Once the players have completed" a scenario, in its original or its Return to version. */
function playedEither(original: ScenarioId, returnTo: ScenarioId): LogCondition {
  return {
    kind: 'anyOf',
    conditions: [
      { kind: 'played', scenario: original },
      { kind: 'played', scenario: returnTo },
    ],
  };
}

/**
 * Interlude I, Armitage's Fate, read once both opening scenarios are played, after whichever came
 * second. Investigators who were "unconscious for several hours" (an R4 of either) find Armitage
 * kidnapped and each earn 2 bonus experience from Wilbur Whateley's journal; otherwise they find
 * him at home, and any one of them may add him to their deck.
 */
export const ARMITAGES_FATE: InterludeDefinition = {
  id: interludeId('armitages-fate'),
  afterScenario: [extracurricularActivity.id, theHouseAlwaysWins.id],
  // Either version of each opener counts, so Return to The Dunwich Legacy reads it too.
  when: {
    kind: 'allOf',
    conditions: [
      playedEither(extracurricularActivity.id, RETURN_TO_DUNWICH_IDS.extracurricularActivity),
      playedEither(theHouseAlwaysWins.id, RETURN_TO_DUNWICH_IDS.theHouseAlwaysWins),
    ],
  },
  steps: [
    {
      kind: 'when',
      condition: logSays(story.unconsciousForSeveralHours),
      then: [record(story.henryArmitageKidnapped), { kind: 'awardXp', to: 'each', amount: 2 }],
      otherwise: [
        record(story.rescuedHenryArmitage),
        {
          kind: 'earnCard',
          to: 'each',
          card: DUNWICH_STORY_CARD_CODES.drHenryArmitage,
          choose: true,
        },
      ],
    },
  ],
};

/** One of the people Blood on the Altar may sacrifice, as The Survivors reads them. */
interface PossibleSurvivor {
  /** Their card, which any one investigator may add to their deck. */
  code: CardCode;
  /** Their card's name, as Blood on the Altar records it under "Sacrificed to Yog-Sothoth". */
  name: string;
  /** "<name> survived The Dunwich Legacy." */
  survived: string;
  /** Whether their survival also offers the Powder of Ibn-Ghazi (the three from Arkham). */
  bringsThePowder: boolean;
}

const altarCodes = BLOOD_ON_THE_ALTAR_CODES;

/** Everyone The Survivors asks about, in the campaign guide's order. */
const POSSIBLE_SURVIVORS: readonly PossibleSurvivor[] = [
  {
    code: altarCodes.drHenryArmitage,
    name: 'Dr. Henry Armitage',
    survived: story.henryArmitageSurvived,
    bringsThePowder: true,
  },
  {
    code: altarCodes.professorWarrenRice,
    name: 'Professor Warren Rice',
    survived: story.warrenRiceSurvived,
    bringsThePowder: true,
  },
  {
    code: altarCodes.drFrancisMorgan,
    name: 'Dr. Francis Morgan',
    survived: story.francisMorganSurvived,
    bringsThePowder: true,
  },
  {
    code: altarCodes.zebulonWhateley,
    name: 'Zebulon Whateley',
    survived: story.zebulonWhateleySurvived,
    bringsThePowder: false,
  },
  {
    code: altarCodes.earlSawyer,
    name: 'Earl Sawyer',
    survived: story.earlSawyerSurvived,
    bringsThePowder: false,
  },
];

/** "<name> is recorded under 'Sacrificed to Yog-Sothoth'". */
function sacrificed({ name }: PossibleSurvivor): LogCondition {
  return { kind: 'story', story: { kind: 'listsName', key: story.sacrificedToYogSothoth, name } };
}

/** "Any one investigator may choose to add <card> to their deck", unless one already has it. */
function mayEarn(card: CardCode): InterludeStep {
  return {
    kind: 'when',
    condition: { kind: 'earnedCard', card },
    then: [],
    otherwise: [{ kind: 'earnCard', to: 'each', card, choose: true }],
  };
}

/**
 * The Powder of Ibn-Ghazi, offered once if any of Armitage, Rice and Morgan was not sacrificed:
 * the guide offers it with each of them, but only while no investigator has it, so a second offer
 * would only repeat the first. Nested `when`s, as the log conditions have no "any of".
 */
function powderUnlessAllSacrificed(arkham: readonly PossibleSurvivor[]): InterludeStep[] {
  const [first, ...rest] = arkham;
  if (first === undefined) return [];
  return [
    {
      kind: 'when',
      condition: sacrificed(first),
      then: powderUnlessAllSacrificed(rest),
      otherwise: [mayEarn(altarCodes.powderOfIbnGhazi)],
    },
  ];
}

/**
 * Interlude II, The Survivors, after Blood on the Altar unless the ritual was completed (no
 * resolution): each potential sacrifice not recorded under "Sacrificed to Yog-Sothoth" survived,
 * and any one investigator may add their card to their deck unless one already has it; with one of
 * the three from Arkham alive, any one may also add the Powder of Ibn-Ghazi.
 */
export const THE_SURVIVORS: InterludeDefinition = {
  id: interludeId('the-survivors'),
  afterScenario: bloodOnTheAltar.id,
  when: { kind: 'story', story: { kind: 'flag', key: story.ritualWasCompleted, value: false } },
  steps: [
    ...POSSIBLE_SURVIVORS.map((survivor): InterludeStep => ({
      kind: 'when',
      condition: sacrificed(survivor),
      then: [],
      otherwise: [record(survivor.survived), mayEarn(survivor.code)],
    })),
    ...powderUnlessAllSacrificed(
      POSSIBLE_SURVIVORS.filter(({ bringsThePowder }) => bringsThePowder),
    ),
  ],
};

/**
 * The Dunwich Legacy: the prologue, where the players choose which of Extracurricular Activity and
 * The House Always Wins to play first, both scenarios, Interlude I, The Miskatonic Museum, The
 * Essex County Express, Blood on the Altar, Interlude II, Undimensioned and Unseen, Where Doom
 * Awaits and Lost in Time and Space, whose winning resolutions point to the epilogue. The fixed
 * order lists Extracurricular Activity first; the prologue's choice moves The House Always Wins
 * ahead of it. Its bag is the campaign guide's, the same in every scenario. The log shows who was
 * sacrificed to Yog-Sothoth as a list of names and how many brood escaped into the wild as a
 * tally.
 */
export const theDunwichLegacy: CampaignDefinition = {
  id: campaignDefinitionId('the-dunwich-legacy'),
  scenarios: [
    extracurricularActivity.id,
    theHouseAlwaysWins.id,
    theMiskatonicMuseum.id,
    theEssexCountyExpress.id,
    bloodOnTheAltar.id,
    undimensionedAndUnseen.id,
    whereDoomAwaits.id,
    lostInTimeAndSpace.id,
  ],
  chaosBag: extracurricularActivity.chaosBag,
  interludes: [DUNWICH_PROLOGUE, ARMITAGES_FATE, THE_SURVIVORS],
  log: {
    notes: [
      story.warrenRiceKidnapped,
      story.rescuedWarrenRice,
      story.studentsWereRescued,
      story.experimentWasDefeated,
      story.failedToSaveTheStudents,
      story.unconsciousForSeveralHours,
      story.oBannionGangHasABoneToPick,
      story.francisMorganKidnapped,
      story.rescuedFrancisMorgan,
      story.naomiHasTheInvestigatorsBack,
      story.henryArmitageKidnapped,
      story.rescuedHenryArmitage,
      story.failedToRecoverTheNecronomicon,
      story.destroyedTheNecronomicon,
      story.tookCustodyOfTheNecronomicon,
      story.necronomiconWasStolen,
      story.investigatorsWereDelayed,
      story.ritualWasCompleted,
      story.putSilasBishopOutOfHisMisery,
      story.restoredSilasBishop,
      story.banishedSilasBishop,
      story.henryArmitageSurvived,
      story.warrenRiceSurvived,
      story.francisMorganSurvived,
      story.zebulonWhateleySurvived,
      story.earlSawyerSurvived,
      story.calmedTheTownsfolk,
      story.warnedTheTownsfolk,
      story.noBroodEscapedIntoTheWild,
      story.investigatorsEnteredTheGate,
      story.yogSothothBecameOneWithAllReality,
      story.investigatorsClosedTheTear,
      story.yogSothothFled,
    ],
    sheets: [
      { kind: 'nameList', record: story.sacrificedToYogSothoth },
      { kind: 'tally', record: story.broodEscapedIntoTheWild },
    ],
  },
};

/**
 * Return to The Dunwich Legacy: the campaign with each scenario's Return to version, its prologue
 * offering the Return to openers, and its interludes, log and chaos bag unchanged (the Return to
 * box's campaign guide reads the original interludes, Armitage's Fate after both openers and The
 * Survivors after Return to Blood on the Altar).
 */
export const returnToTheDunwichLegacy: CampaignDefinition = returnToCampaign(
  {
    ...theDunwichLegacy,
    interludes: [
      dunwichPrologue(
        RETURN_TO_DUNWICH_IDS.extracurricularActivity,
        RETURN_TO_DUNWICH_IDS.theHouseAlwaysWins,
      ),
      ARMITAGES_FATE,
      THE_SURVIVORS,
    ],
  },
  campaignDefinitionId('return-to-the-dunwich-legacy'),
  new Map([
    [extracurricularActivity.id, RETURN_TO_DUNWICH_IDS.extracurricularActivity],
    [theHouseAlwaysWins.id, RETURN_TO_DUNWICH_IDS.theHouseAlwaysWins],
    [theMiskatonicMuseum.id, returnToTheMiskatonicMuseum.id],
    [theEssexCountyExpress.id, returnToTheEssexCountyExpress.id],
    [bloodOnTheAltar.id, returnToBloodOnTheAltar.id],
    [undimensionedAndUnseen.id, returnToUndimensionedAndUnseen.id],
    [whereDoomAwaits.id, returnToWhereDoomAwaits.id],
    [lostInTimeAndSpace.id, returnToLostInTimeAndSpace.id],
  ]),
);
