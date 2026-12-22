import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
} from '@arkham/engine';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { FORGOTTEN_AGE_STORY } from './story';
import { PROLOGUE_SHOP } from './supplies';

const story = FORGOTTEN_AGE_STORY;

/**
 * The prologue, read before the first scenario: the expedition leader is chosen by hand (it only
 * names who begins Scenarios I and II as lead), then each investigator buys supplies.
 */
export const FORGOTTEN_AGE_PROLOGUE: InterludeDefinition = {
  id: interludeId('the-forgotten-age-prologue'),
  steps: [
    { kind: 'byHand', textKey: 'campaign.theForgottenAge.prologue.expeditionLeader' },
    { kind: 'supplyShop', shop: PROLOGUE_SHOP },
  ],
};

/**
 * The Forgotten Age, so far its prologue and The Untamed Wilds; the next scenarios join as they
 * are entered (MC6). The campaign bag is the one its guide lists, which the scenario plays with
 * too. The log shows each investigator's supplies and Yig's Fury as tally marks.
 */
export const theForgottenAge: CampaignDefinition = {
  id: campaignDefinitionId('the-forgotten-age'),
  scenarios: [theUntamedWilds.id],
  chaosBag: theUntamedWilds.chaosBag,
  interludes: [FORGOTTEN_AGE_PROLOGUE],
  log: {
    notes: [
      story.waitedForAdditionalSupplies,
      story.ichtacaObservedYourProgress,
      story.earnedIchtacasTrust,
      story.ichtacaIsWary,
      story.alejandroFollowedIntoTheRuins,
      story.clearedAPathToTheRuins,
    ],
    sheets: [{ kind: 'tally', record: story.yigsFury }],
    supplies: true,
  },
};
