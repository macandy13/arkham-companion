import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type CampaignStep,
  type InterludeDefinition,
} from '@arkham/engine';
import { theDoomOfEztli } from '../the_doom_of_eztli/scenario';
import { theBoundaryBeyond } from '../the_boundary_beyond/scenario';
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
 * Interlude II, Expedition's End, after The Doom of Eztli, played only when the investigators
 * recovered the relic (when Alejandro did, there is nothing to decide). The lead investigator
 * decides where it goes: to Alejandro and the museum (unless he is already in a deck, any one
 * investigator may add Alejandro Vela to theirs, and the bag gains a tablet token) or hidden with
 * Harlan Earnstone (Alejandro leaves the deck he is in, by hand, when someone earned him). Threads of Fate's introduction,
 * Ichtaca's questions, is its setup's.
 */
export const EXPEDITIONS_END: InterludeDefinition = {
  id: interludeId('expeditions-end'),
  afterScenario: theDoomOfEztli.id,
  when: {
    kind: 'story',
    story: { kind: 'flag', key: story.investigatorsRecoveredTheRelic, value: true },
  },
  steps: [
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
          ],
        },
        {
          labelKey: `${expeditionsEnd}.hide`,
          steps: [
            { kind: 'record', key: story.gaveRelicToHarlan, value: yes },
            { kind: 'record', key: story.alejandroOnHisOwn, value: yes },
            {
              kind: 'when',
              condition: { kind: 'earnedCard', card: UNTAMED_WILDS_CODES.alejandroVela },
              then: [{ kind: 'byHand', textKey: `${expeditionsEnd}.removeAlejandro` }],
              otherwise: [],
            },
          ],
        },
      ],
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
 * The drive south, The Boundary Beyond's setup read before the scenario: "Check your supplies. Any
 * one investigator must cross off one gasoline from their supplies. If no gasoline was crossed
 * off, read Out of Gas", which the scenario's setup reads to forbid mulligans. Setup can't cross
 * off supplies, and Resupply Point's shop sells the gasoline only as its changes are applied, so
 * this is an interlude of its own after Resupply Point. The campaign lists it together with The
 * Boundary Beyond, once the app plays the scenario.
 */
export const THE_DRIVE_SOUTH: InterludeDefinition = {
  id: interludeId('the-drive-south'),
  afterScenario: threadsOfFate.id,
  steps: [
    {
      kind: 'when',
      condition: { kind: 'supply', supply: supplies.gasoline },
      then: [
        { kind: 'useSupplies', to: 'each', supply: supplies.gasoline, count: 'one', choose: true },
      ],
      otherwise: [{ kind: 'record', key: story.outOfGas, value: yes }],
    },
  ],
};

/** "There are 2 or more [cultist] tokens in the chaos bag", as rungs of exact counts. */
function twoOrMoreCultists(then: readonly CampaignStep<'log'>[]): CampaignStep<'log'> {
  const exactly = (count: number) => ({ kind: 'chaosBag', token: 'cultist', count }) as const;
  return {
    kind: 'when',
    condition: exactly(0),
    then: [],
    otherwise: [{ kind: 'when', condition: exactly(1), then: [], otherwise: then }],
  };
}

/** Steps `then` when the log holds the flag `key`. */
function whenRecorded(key: string, then: readonly CampaignStep<'log'>[]): CampaignStep<'log'> {
  return {
    kind: 'when',
    condition: { kind: 'story', story: { kind: 'flag', key, value: true } },
    then,
  };
}

/**
 * Interlude III, The Jungle Beckons, after The Boundary Beyond: the drive back to the rainforest
 * burns one gasoline or leaves the investigators out of gas (no mulligan in Heart of the Elders,
 * which its setup reads); a map means they mapped out the way forward; the group eats one
 * provisions per investigator, each one short reading Low on Rations by hand; medicine and the
 * poison are by hand as in Restless Nights; and with 2 or more cultist tokens in the bag, a bond
 * with Ichtaca and her confidence in the investigators, her faith is restored, which adds 1
 * cultist token for the rest of the campaign. A canteen's clue in Heart of the Elders is that
 * scenario's setup's to read from the supplies.
 */
export const JUNGLE_BECKONS: InterludeDefinition = {
  id: interludeId('the-jungle-beckons'),
  afterScenario: theBoundaryBeyond.id,
  steps: [
    {
      kind: 'when',
      condition: { kind: 'supply', supply: supplies.gasoline },
      then: [
        { kind: 'useSupplies', to: 'each', supply: supplies.gasoline, count: 'one', choose: true },
      ],
      otherwise: [{ kind: 'record', key: story.outOfGasInTheJungle, value: yes }],
    },
    {
      kind: 'when',
      condition: { kind: 'supply', supply: supplies.map },
      then: [{ kind: 'record', key: story.mappedOutTheWayForward, value: yes }],
    },
    {
      kind: 'useSupplies',
      to: 'each',
      supply: supplies.provisions,
      count: 'perInvestigator',
      short: [{ kind: 'byHand', textKey: 'story.theForgottenAge.lowOnRations' }],
    },
    { kind: 'byHand', textKey: 'story.theForgottenAge.medicineAndPoison' },
    twoOrMoreCultists([
      whenRecorded(story.forgedABondWithIchtaca, [
        whenRecorded(story.ichtacaHasConfidence, [
          { kind: 'record', key: story.ichtacasFaithRestored, value: yes },
          { kind: 'addChaosToken', token: 'cultist' },
        ]),
      ]),
    ]),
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
