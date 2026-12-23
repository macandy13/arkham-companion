import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
  type InterludeStep,
} from '@arkham/engine';
import { theDoomOfEztli } from '../the_doom_of_eztli/scenario';
import { threadsOfFate } from '../threads_of_fate/scenario';
import { UNTAMED_WILDS_CODES } from '../the_untamed_wilds/cards';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { FORGOTTEN_AGE_STORY } from './story';
import { FORGOTTEN_AGE_SUPPLIES, PROLOGUE_SHOP, RESUPPLY_SHOP } from './supplies';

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

const yes = { kind: 'flag', value: true } as const;
const expeditionsEnd = 'story.theForgottenAge.expeditionsEnd';

/**
 * Threads of Fate's introduction, where the lead investigator decides whether to make Ichtaca tell
 * her story. Letting her leave offers the investigators who hid the relic with Harlan Earnstone
 * (`offerOwnPath`) to forge their own path: the bag then loses every cultist and tablet token and
 * gains an elder thing. The removal is by hand: a step takes one token out, and how many tablets
 * the bag holds depends on how The Untamed Wilds went.
 */
function talkToIchtaca(offerOwnPath: boolean): InterludeStep {
  const ownPath: InterludeStep = {
    kind: 'decide',
    questionKey: `${expeditionsEnd}.ownPath`,
    options: [
      {
        labelKey: `${expeditionsEnd}.beWary`,
        steps: [
          { kind: 'record', key: story.forgingOwnPath, value: yes },
          { kind: 'byHand', textKey: `${expeditionsEnd}.removeCultistAndTablet` },
          { kind: 'addChaosToken', token: 'elderThing' },
        ],
      },
      { labelKey: `${expeditionsEnd}.listen`, steps: [] },
    ],
  };
  return {
    kind: 'decide',
    questionKey: `${expeditionsEnd}.ichtaca`,
    options: [
      {
        labelKey: `${expeditionsEnd}.stopHer`,
        steps: [
          { kind: 'record', key: story.listenedToIchtaca, value: yes },
          { kind: 'addChaosToken', token: 'cultist' },
        ],
      },
      {
        labelKey: `${expeditionsEnd}.letHerLeave`,
        steps: [
          { kind: 'record', key: story.ichtacaLeftWithoutYou, value: yes },
          ...(offerOwnPath ? [ownPath] : []),
        ],
      },
    ],
  };
}

/**
 * Interlude II, Expedition's End, after The Doom of Eztli. When the investigators recovered the
 * relic, the lead investigator decides where it goes: to Alejandro and the museum (unless he is
 * already in a deck, any one investigator may add Alejandro Vela to theirs, and the bag gains a
 * tablet token) or hidden with Harlan Earnstone (Alejandro
 * leaves any deck he is in, by hand). When Alejandro recovered it, there is nothing to decide.
 *
 * Threads of Fate's introduction follows here, as it writes only to the log and the bag, before
 * the scenario's setup, which reads what it wrote. Each path asks the Ichtaca question itself,
 * since a `when` reads the log as it was before this interlude and would miss the relic's
 * custody decided just now.
 */
export const EXPEDITIONS_END: InterludeDefinition = {
  id: interludeId('expeditions-end'),
  afterScenario: theDoomOfEztli.id,
  steps: [
    {
      kind: 'when',
      condition: {
        kind: 'story',
        story: { kind: 'flag', key: story.investigatorsRecoveredTheRelic, value: true },
      },
      then: [
        {
          kind: 'decide',
          questionKey: `${expeditionsEnd}.relic`,
          options: [
            {
              labelKey: `${expeditionsEnd}.museum`,
              steps: [
                { kind: 'record', key: story.gaveRelicToAlejandro, value: yes },
                { kind: 'record', key: story.earnedAlejandrosTrust, value: yes },
                {
                  kind: 'when',
                  condition: { kind: 'earnedCard', card: UNTAMED_WILDS_CODES.alejandroVela },
                  then: [],
                  otherwise: [
                    {
                      kind: 'earnCard',
                      to: 'each',
                      card: UNTAMED_WILDS_CODES.alejandroVela,
                      choose: true,
                    },
                  ],
                },
                { kind: 'addChaosToken', token: 'tablet' },
                talkToIchtaca(false),
              ],
            },
            {
              labelKey: `${expeditionsEnd}.hide`,
              steps: [
                { kind: 'record', key: story.gaveRelicToHarlan, value: yes },
                { kind: 'record', key: story.alejandroOnHisOwn, value: yes },
                { kind: 'byHand', textKey: `${expeditionsEnd}.removeAlejandro` },
                talkToIchtaca(true),
              ],
            },
          ],
        },
      ],
      otherwise: [talkToIchtaca(false)],
    },
  ],
};

/**
 * Interlude III, Resupply Point, after Threads of Fate: first the visit to St. Mary's Hospital,
 * where experience buys off a Poisoned weakness or a trauma (by hand: the app doesn't track
 * Poisoned weaknesses, and each investigator picks what to spend on), then each investigator buys
 * more supplies.
 */
export const RESUPPLY_POINT: InterludeDefinition = {
  id: interludeId('resupply-point'),
  afterScenario: threadsOfFate.id,
  steps: [
    { kind: 'byHand', textKey: 'story.theForgottenAge.resupplyPoint.hospital' },
    { kind: 'supplyShop', shop: RESUPPLY_SHOP },
  ],
};

/**
 * The Forgotten Age, so far its prologue, The Untamed Wilds, Restless Nights, The Doom of
 * Eztli, Expedition's End, Threads of Fate and Resupply Point; the next scenarios join as they are entered (MC6). The campaign bag is the one its
 * guide lists, which the scenario plays with too. The log shows each investigator's supplies and
 * Yig's Fury as tally marks.
 */
export const theForgottenAge: CampaignDefinition = {
  id: campaignDefinitionId('the-forgotten-age'),
  scenarios: [theUntamedWilds.id, theDoomOfEztli.id, threadsOfFate.id],
  chaosBag: theUntamedWilds.chaosBag,
  interludes: [FORGOTTEN_AGE_PROLOGUE, RESTLESS_NIGHTS, EXPEDITIONS_END, RESUPPLY_POINT],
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
      story.gaveRelicToAlejandro,
      story.gaveRelicToHarlan,
      story.earnedAlejandrosTrust,
      story.alejandroOnHisOwn,
      story.forgingOwnPath,
      story.foundTheMissingRelic,
      story.relicIsMissing,
      story.rescuedAlejandro,
      story.alejandroIsMissing,
      story.forgedABondWithIchtaca,
      story.ichtacaIsInTheDark,
    ],
    sheets: [{ kind: 'tally', record: story.yigsFury }],
    supplies: true,
  },
};
