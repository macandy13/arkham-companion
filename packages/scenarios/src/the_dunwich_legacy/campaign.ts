import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
} from '@arkham/engine';
import { bloodOnTheAltar } from '../blood_on_the_altar/scenario';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { theHouseAlwaysWins } from '../the_house_always_wins/scenario';
import { theMiskatonicMuseum } from '../the_miskatonic_museum/scenario';
import { theEssexCountyExpress } from '../the_essex_county_express/scenario';
import { DUNWICH_STORY } from './story';
import { DUNWICH_STORY_CARD_CODES } from './story_cards';

const story = DUNWICH_STORY;
const yes = { kind: 'flag', value: true } as const;

/** The translation keys of the campaign's interludes, below its story key. */
const textKey = 'story.theDunwichLegacy';

/**
 * The prologue: the players choose which of the two missing professors to look for first, that
 * scenario is played first and the other one follows ("Proceed to either Scenario I-A or I-B").
 */
export const DUNWICH_PROLOGUE: InterludeDefinition = {
  id: interludeId('dunwich-prologue'),
  steps: [
    {
      kind: 'decide',
      questionKey: `${textKey}.prologue.question`,
      options: [
        {
          labelKey: `${textKey}.prologue.rice`,
          steps: [{ kind: 'playNext', scenario: extracurricularActivity.id }],
        },
        {
          labelKey: `${textKey}.prologue.morgan`,
          steps: [{ kind: 'playNext', scenario: theHouseAlwaysWins.id }],
        },
      ],
    },
  ],
};

/**
 * Interlude I, Armitage's Fate, read once both opening scenarios are played, after whichever came
 * second. Investigators who were "unconscious for several hours" (an R4 of either) find Armitage
 * kidnapped and each earn 2 bonus experience from Wilbur Whateley's journal; otherwise they find
 * him at home, and any one of them may add him to their deck.
 */
export const ARMITAGES_FATE: InterludeDefinition = {
  id: interludeId('armitages-fate'),
  afterScenario: [extracurricularActivity.id, theHouseAlwaysWins.id],
  when: {
    kind: 'allOf',
    conditions: [
      { kind: 'played', scenario: extracurricularActivity.id },
      { kind: 'played', scenario: theHouseAlwaysWins.id },
    ],
  },
  steps: [
    {
      kind: 'when',
      condition: {
        kind: 'story',
        story: { kind: 'flag', key: story.unconsciousForSeveralHours, value: true },
      },
      then: [
        { kind: 'record', key: story.henryArmitageKidnapped, value: yes },
        { kind: 'awardXp', to: 'each', amount: 2 },
      ],
      otherwise: [
        { kind: 'record', key: story.rescuedHenryArmitage, value: yes },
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

/**
 * The Dunwich Legacy, as far as it is imported: the prologue, where the players choose which of
 * Extracurricular Activity and The House Always Wins to play first, both scenarios, Interlude I,
 * The Miskatonic Museum, The Essex County Express and Blood on the Altar. The fixed order lists Extracurricular
 * Activity first; the prologue's choice moves The House Always Wins ahead of it. Its bag is the
 * campaign guide's, the same in every scenario.
 */
export const theDunwichLegacy: CampaignDefinition = {
  id: campaignDefinitionId('the-dunwich-legacy'),
  scenarios: [
    extracurricularActivity.id,
    theHouseAlwaysWins.id,
    theMiskatonicMuseum.id,
    theEssexCountyExpress.id,
    bloodOnTheAltar.id,
  ],
  chaosBag: extracurricularActivity.chaosBag,
  interludes: [DUNWICH_PROLOGUE, ARMITAGES_FATE],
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
    ],
    // "Sacrificed to Yog-Sothoth" joins as a name list with Interlude II, which reads it back.
    sheets: [{ kind: 'nameList', record: story.sacrificedToYogSothoth }],
  },
};
