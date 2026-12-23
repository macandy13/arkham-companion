import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
} from '@arkham/engine';
import { theDoomOfEztli } from '../the_doom_of_eztli/scenario';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { FORGOTTEN_AGE_STORY } from './story';
import { FORGOTTEN_AGE_SUPPLIES, PROLOGUE_SHOP } from './supplies';

const story = FORGOTTEN_AGE_STORY;
const supplies = FORGOTTEN_AGE_SUPPLIES;

/**
 * The prologue, read before the first scenario: the expedition leader is chosen by hand (it only
 * names who begins Scenarios I and II as lead), then each investigator buys supplies.
 */
export const FORGOTTEN_AGE_PROLOGUE: InterludeDefinition = {
  id: interludeId('the-forgotten-age-prologue'),
  steps: [
    { kind: 'byHand', textKey: 'story.theForgottenAge.expeditionLeader' },
    { kind: 'supplyShop', shop: PROLOGUE_SHOP },
  ],
};

/**
 * Interlude I, Restless Nights, after The Untamed Wilds, in the guide's order:
 * - each investigator without a blanket suffers 1 physical or 1 mental trauma (Tossing and
 *   Turning);
 * - the group crosses off one provisions per investigator, and each one missing has an
 *   investigator begin the next scenario with 3 fewer resources (Low on Rations), by hand;
 * - the lookout earns 2 experience with binoculars, or suffers 1 mental trauma without (Eyes in
 *   the Dark);
 * - medicine and The Poison Spreads by hand: the app doesn't track the Poisoned weaknesses in the
 *   decks, and crossing off medicine is each carrier's own pick (#2081).
 */
export const RESTLESS_NIGHTS: InterludeDefinition = {
  id: interludeId('restless-nights'),
  afterScenario: theUntamedWilds.id,
  steps: [
    {
      kind: 'addTrauma',
      to: { lacking: supplies.blanket },
      trauma: 'physicalOrMental',
      amount: 1,
    },
    {
      kind: 'useSupplies',
      to: 'each',
      supply: supplies.provisions,
      count: 'perInvestigator',
      short: [{ kind: 'byHand', textKey: 'story.theForgottenAge.lowOnRations' }],
    },
    {
      kind: 'pickBySupply',
      supply: supplies.binoculars,
      carrying: { kind: 'awardXp', amount: 2 },
      lacking: { kind: 'addTrauma', trauma: 'mental', amount: 1 },
    },
    { kind: 'byHand', textKey: 'story.theForgottenAge.medicineAndPoison' },
  ],
};

/**
 * The Forgotten Age, so far its prologue, The Untamed Wilds, Restless Nights and The Doom of
 * Eztli; the next scenarios join as they are entered (MC6). The campaign bag is the one its
 * guide lists, which the scenario plays with too. The log shows each investigator's supplies and
 * Yig's Fury as tally marks.
 */
export const theForgottenAge: CampaignDefinition = {
  id: campaignDefinitionId('the-forgotten-age'),
  scenarios: [theUntamedWilds.id, theDoomOfEztli.id],
  chaosBag: theUntamedWilds.chaosBag,
  interludes: [FORGOTTEN_AGE_PROLOGUE, RESTLESS_NIGHTS],
  log: {
    notes: [
      story.waitedForAdditionalSupplies,
      story.ichtacaObservedYourProgress,
      story.earnedIchtacasTrust,
      story.ichtacaIsWary,
      story.alejandroFollowedIntoTheRuins,
      story.clearedAPathToTheRuins,
      story.investigatorsRecoveredTheRelic,
      story.alejandroRecoveredTheRelic,
    ],
    sheets: [{ kind: 'tally', record: story.yigsFury }],
    supplies: true,
  },
};
