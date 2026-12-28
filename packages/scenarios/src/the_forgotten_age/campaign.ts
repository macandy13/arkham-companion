import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type ChaosToken,
  type Difficulty,
  type CampaignStep,
  type InterludeDefinition,
} from '@arkham/engine';
import { theDoomOfEztli } from '../the_doom_of_eztli/scenario';
import { theBoundaryBeyond } from '../the_boundary_beyond/scenario';
import { theCityOfArchives } from '../the_city_of_archives/scenario';
import { theDepthsOfYoth } from '../the_depths_of_yoth/scenario';
import { shatteredAeons } from '../shattered_aeons/scenario';
import { turnBackTime } from '../turn_back_time/scenario';
import { HEART_OF_THE_ELDERS_RESOLUTIONS } from '../heart_of_the_elders/cards';
import { heartOfTheEldersPartOne } from '../heart_of_the_elders/part_one';
import { heartOfTheEldersPartTwo } from '../heart_of_the_elders/part_two';
import { threadsOfFate } from '../threads_of_fate/scenario';
import { UNTAMED_WILDS_CODES } from '../the_untamed_wilds/cards';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { returnToCampaign } from '../return_to';
import { returnToTheUntamedWilds } from '../return_to_the_untamed_wilds/scenario';
import { returnToTheDoomOfEztli } from '../return_to_the_doom_of_eztli/scenario';
import { returnToThreadsOfFate } from '../return_to_threads_of_fate/scenario';
import { returnToTheBoundaryBeyond } from '../return_to_the_boundary_beyond/scenario';
import { returnToHeartOfTheEldersPartOne } from '../return_to_heart_of_the_elders_part_one/scenario';
import { returnToHeartOfTheEldersPartTwo } from '../return_to_heart_of_the_elders_part_two/scenario';
import { returnToTheCityOfArchives } from '../return_to_the_city_of_archives/scenario';
import { returnToTheDepthsOfYoth } from '../return_to_the_depths_of_yoth/scenario';
import { returnToShatteredAeons } from '../return_to_shattered_aeons/scenario';
import { returnToTurnBackTime } from '../return_to_turn_back_time/scenario';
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
 * Resupply Point, the campaign guide's stop after Threads of Fate: first the visit to St. Mary's Hospital,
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
 * this is an interlude of its own after Resupply Point.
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

/** Steps `then` when the log holds the flag `key`. */
function whenRecorded(
  key: (typeof FORGOTTEN_AGE_STORY)[keyof typeof FORGOTTEN_AGE_STORY],
  then: readonly CampaignStep<'log'>[],
): CampaignStep<'log'> {
  return {
    kind: 'when',
    condition: { kind: 'story', story: { kind: 'flag', key, value: true } },
    then,
  };
}

/**
 * Interlude III, The Jungle Beckons, after The Boundary Beyond: the drive back to the rainforest
 * burns one gasoline or leaves the investigators out of gas; a map means they mapped out the way forward; the group eats one
 * provisions per investigator, each one short reading Low on Rations by hand; medicine and the
 * poison are by hand as in Restless Nights; and with 2 or more cultist tokens in the bag, a bond
 * with Ichtaca and her confidence in the investigators, her faith is restored, which adds 1
 * cultist token for the rest of the campaign. Heart of the Elders' setup reads the rest: a
 * canteen's clue from the supplies and no mulligan when out of gas.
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
    {
      kind: 'when',
      condition: { kind: 'chaosBag', token: 'cultist', atLeast: 2 },
      then: [
        whenRecorded(story.forgedABondWithIchtaca, [
          whenRecorded(story.ichtacaHasConfidence, [
            { kind: 'record', key: story.ichtacasFaithRestored, value: yes },
            { kind: 'addChaosToken', token: 'cultist' },
          ]),
        ]),
      ],
    },
  ],
};

/**
 * Heart of the Elders, Part 1's "If 6 paths are known to you, skip this scenario and proceed
 * immediately to Resolution 1", read after The Jungle Beckons (both follow The Boundary Beyond,
 * and the campaign lists this one later). Part 1 then counts as won with Resolution 1, whose steps
 * come down to nothing, as nothing was played: the victory display is empty, so the jungle
 * watches would name no card and earn no experience, and nobody was poisoned in it. Its "no deck
 * changes between Part 1 and Part 2" isn't read either: the only break left is the usual one after
 * The Boundary Beyond, where the players spend that scenario's experience. The introduction's choice of
 * whom to consult only decides which story asset starts Part 1 in play, so a skipped game doesn't
 * ask it. The Jungle Beckons' effects on "the next scenario" (Low on Rations, a canteen's clue, no
 * mulligan when out of gas) are read in Part 1's setup; whether they carry over to Part 2 when
 * Part 1 is skipped the guide doesn't say, so the players decide (by hand).
 */
export const SIX_PATHS_KNOWN: InterludeDefinition = {
  id: interludeId('six-paths-known'),
  afterScenario: theBoundaryBeyond.id,
  when: { kind: 'story', story: { kind: 'atLeastCount', key: story.pathsKnown, count: 6 } },
  skipsTo: HEART_OF_THE_ELDERS_RESOLUTIONS.enteredKnYan,
  steps: [{ kind: 'byHand', textKey: 'story.theForgottenAge.sixPathsKnown.jungleBeckons' }],
};

const thoseHeldCaptive = 'story.theForgottenAge.thoseHeldCaptive';

/** The process's outcome, recorded with `xp` bonus experience for each investigator. */
function processOutcome(
  key: (typeof FORGOTTEN_AGE_STORY)[keyof typeof FORGOTTEN_AGE_STORY],
  xp: number,
  then: readonly CampaignStep<'log'>[] = [],
): CampaignStep<'log'>[] {
  return [
    { kind: 'record', key, value: yes },
    ...(xp > 0 ? [{ kind: 'awardXp', to: 'each', amount: xp } as const] : []),
    ...then,
  ];
}

/** Steps `then` when The City of Archives recorded at least `count` tasks completed, else `otherwise`. */
function tasksAtLeast(
  count: number,
  then: readonly CampaignStep<'log'>[],
  otherwise: readonly CampaignStep<'log'>[],
): CampaignStep<'log'> {
  return {
    kind: 'when',
    condition: { kind: 'story', story: { kind: 'atLeastCount', key: story.tasksCompleted, count } },
    then,
    otherwise,
  };
}

/**
 * The end of The City of Archives' Resolution 1, read here: the tasks completed decide the
 * process's outcome and its bonus experience (6 perfected, 4 each; 5 successful, 2; 4 backfired,
 * 1; 3 backfired spectacularly). A resolution can't read the count it records itself, and this
 * interlude always follows Resolution 1 before anyone spends experience. A process that backfired
 * then has each investigator reveal 1 chaos token (2 if spectacularly, resolving the worse) and
 * suffer what it brings, by hand: the app keeps no decks.
 */
const processOfTheTasks: CampaignStep<'log'> = tasksAtLeast(
  6,
  processOutcome(story.processWasPerfected, 4),
  [
    tasksAtLeast(5, processOutcome(story.processWasSuccessful, 2), [
      tasksAtLeast(
        4,
        processOutcome(story.processBackfired, 1, [
          { kind: 'byHand', textKey: `${thoseHeldCaptive}.revealOneToken` },
        ]),
        processOutcome(story.processBackfiredSpectacularly, 0, [
          { kind: 'byHand', textKey: `${thoseHeldCaptive}.revealTwoTokens` },
        ]),
      ),
    ]),
  ],
);

/** Forever Lost: Alejandro is set against the investigators and leaves any deck he is in (by hand). */
const foreverLost: readonly CampaignStep<'log'>[] = [
  { kind: 'record', key: story.alejandroIsSetAgainstYou, value: yes },
  { kind: 'byHand', textKey: `${thoseHeldCaptive}.removeAlejandro` },
];

/**
 * A Mind Recovered when there are 2 or more tablet tokens in the bag, the investigators rescued
 * Alejandro and The Custodian was under an investigator's control as The City of Archives ended
 * (asked, as the game doesn't keep it): Alejandro remembers everything and a tablet token joins
 * the bag for the rest of the campaign. Forever Lost otherwise.
 */
const mindRecoveredOrForeverLost: CampaignStep<'log'> = {
  kind: 'when',
  condition: { kind: 'chaosBag', token: 'tablet', atLeast: 2 },
  then: [
    {
      kind: 'when',
      condition: {
        kind: 'story',
        story: { kind: 'flag', key: story.rescuedAlejandro, value: true },
      },
      then: [
        {
          kind: 'decide',
          questionKey: `${thoseHeldCaptive}.custodian.question`,
          options: [
            {
              labelKey: `${thoseHeldCaptive}.custodian.controlled`,
              steps: [
                { kind: 'record', key: story.alejandroRemembersEverything, value: yes },
                { kind: 'addChaosToken', token: 'tablet' },
              ],
            },
            { labelKey: `${thoseHeldCaptive}.custodian.notControlled`, steps: foreverLost },
          ],
        },
      ],
      otherwise: foreverLost,
    },
  ],
  otherwise: foreverLost,
};

/**
 * Interlude IV, Those Held Captive, after The City of Archives' Resolution 1 (its no resolution
 * ends the campaign), in the guide's order:
 * - the process's outcome from the tasks completed, its bonus experience and, when it backfired,
 *   the tokens revealed (`processOfTheTasks`);
 * - A Mind Recovered or Forever Lost (`mindRecoveredOrForeverLost`);
 * - with no chalk among the supplies, the log records that the way is shut, which The Depths of
 *   Yoth's setup will read as no mulligan;
 * - the group crosses off one provisions per investigator, each one short reading Low on Rations
 *   by hand;
 * - medicine and the poison by hand, as in Restless Nights;
 * - each investigator without a blanket suffers 1 physical or 1 mental trauma (Tossing and
 *   Turning).
 */
export const THOSE_HELD_CAPTIVE: InterludeDefinition = {
  id: interludeId('those-held-captive'),
  afterScenario: theCityOfArchives.id,
  steps: [
    processOfTheTasks,
    mindRecoveredOrForeverLost,
    {
      kind: 'when',
      condition: { kind: 'supply', supply: supplies.chalk },
      then: [],
      otherwise: [{ kind: 'record', key: story.theWayIsShut, value: yes }],
    },
    {
      kind: 'useSupplies',
      to: 'each',
      supply: supplies.provisions,
      count: 'perInvestigator',
      short: [{ kind: 'byHand', textKey: 'story.theForgottenAge.lowOnRations' }],
    },
    { kind: 'byHand', textKey: 'story.theForgottenAge.medicineAndPoison' },
    {
      kind: 'addTrauma',
      to: { lacking: supplies.blanket },
      trauma: 'physicalOrMental',
      amount: 1,
    },
  ],
};

const theDarkness = 'story.theForgottenAge.theDarkness';

/** The token Growing Concern adds for the rest of the campaign on each difficulty. */
const growingConcernTokens: readonly { difficulty: Difficulty; token: ChaosToken }[] = [
  { difficulty: 'easy', token: '-3' },
  { difficulty: 'standard', token: '-4' },
  { difficulty: 'hard', token: '-5' },
  { difficulty: 'expert', token: '-7' },
];

/**
 * The relic section: with the missing relic found, Final Dawning when the investigators recovered
 * the Relic of Ages and forge their own path, which swaps the relic in a deck for its Repossess
 * the Past version (by hand: The Boundary Beyond swapped the found one in by hand, so the log
 * doesn't know whose deck holds it); with the relic missing, Growing Concern, a token for the
 * rest of the campaign by difficulty.
 */
const relicSection: CampaignStep<'log'> = {
  kind: 'when',
  condition: {
    kind: 'story',
    story: { kind: 'flag', key: story.foundTheMissingRelic, value: true },
  },
  then: [
    {
      kind: 'when',
      condition: {
        kind: 'allOf',
        conditions: [
          {
            kind: 'story',
            story: { kind: 'flag', key: story.investigatorsRecoveredTheRelic, value: true },
          },
          { kind: 'story', story: { kind: 'flag', key: story.forgingOwnPath, value: true } },
        ],
      },
      then: [{ kind: 'byHand', textKey: `${theDarkness}.swapRelic` }],
    },
  ],
  otherwise: [
    whenRecorded(
      story.relicIsMissing,
      growingConcernTokens.map(({ difficulty, token }) => ({
        kind: 'when',
        condition: { kind: 'difficulty', in: [difficulty] },
        then: [{ kind: 'addChaosToken', token }],
      })),
    ),
  ],
};

/**
 * Interlude V, The Darkness, after The Depths of Yoth (its Resolution 1 at depth 1 ends the
 * campaign; at any other depth or with Resolution 2 the investigators go on). In the guide's order:
 * - the relic section (`relicSection`);
 * - with torches among the supplies, Torchlight: the braziers are lit, and each investigator with
 *   a map earns 2 experience (Reading Signs); without, The Abyss: the braziers remain unlit;
 * - all provisions and medicine are crossed off.
 * The torches and maps stay in the supplies: the guide crosses neither off, though Torchlight's
 * story has the brazier consume the torch (our reading).
 */
export const THE_DARKNESS: InterludeDefinition = {
  id: interludeId('the-darkness'),
  afterScenario: theDepthsOfYoth.id,
  steps: [
    relicSection,
    {
      kind: 'when',
      condition: { kind: 'supply', supply: supplies.torches },
      then: [
        { kind: 'record', key: story.braziersAreLit, value: yes },
        { kind: 'awardXp', to: { carrying: supplies.map }, amount: 2 },
      ],
      otherwise: [{ kind: 'record', key: story.braziersRemainUnlit, value: yes }],
    },
    { kind: 'useSupplies', to: 'each', supply: supplies.provisions, count: 'all' },
    { kind: 'useSupplies', to: 'each', supply: supplies.medicine, count: 'all' },
  ],
};

/**
 * The epilogue, read after Shattered Aeons only when the investigators turned back time
 * (Resolution 5): its story leads on to Turn Back Time. Every other ending of Shattered Aeons ends
 * the campaign, so the epilogue never comes up then. The story itself is the campaign guide's, so
 * the players read it there.
 */
export const FORGOTTEN_AGE_EPILOGUE: InterludeDefinition = {
  id: interludeId('the-forgotten-age-epilogue'),
  afterScenario: shatteredAeons.id,
  when: { kind: 'story', story: { kind: 'flag', key: story.turnedBackTime, value: true } },
  steps: [{ kind: 'byHand', textKey: 'story.theForgottenAge.epilogue' }],
};

/**
 * The Forgotten Age: its prologue, The Untamed Wilds, Restless Nights, The Doom of Eztli,
 * Expedition's End, Threads of Fate, Resupply Point, the drive south, The Boundary Beyond, The
 * Jungle Beckons, both parts of Heart of the Elders (Part 1 skipped with six paths known), The
 * City of Archives, Those Held Captive, The Depths of Yoth, The Darkness and Shattered Aeons, then,
 * after Shattered Aeons' Resolution 5 only, the epilogue and the hidden Turn Back Time. The
 * campaign bag is the one its guide lists, which the scenario plays with too. The log shows each
 * investigator's supplies, Yig's Fury and the paths known as tally marks, and the cards the jungle
 * watches as a list of names.
 */
export const theForgottenAge: CampaignDefinition = {
  id: campaignDefinitionId('the-forgotten-age'),
  scenarios: [
    theUntamedWilds.id,
    theDoomOfEztli.id,
    threadsOfFate.id,
    theBoundaryBeyond.id,
    heartOfTheEldersPartOne.id,
    heartOfTheEldersPartTwo.id,
    theCityOfArchives.id,
    theDepthsOfYoth.id,
    shatteredAeons.id,
    // Only Shattered Aeons' Resolution 5 goes on to this hidden last scenario; the others end the campaign.
    turnBackTime.id,
  ],
  chaosBag: theUntamedWilds.chaosBag,
  interludes: [
    FORGOTTEN_AGE_PROLOGUE,
    RESTLESS_NIGHTS,
    EXPEDITIONS_END,
    RESUPPLY_POINT,
    THE_DRIVE_SOUTH,
    JUNGLE_BECKONS,
    SIX_PATHS_KNOWN,
    THOSE_HELD_CAPTIVE,
    THE_DARKNESS,
    FORGOTTEN_AGE_EPILOGUE,
  ],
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
      story.harbingerIsStillAlive,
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
      story.outOfGas,
      story.ichtacaHasConfidence,
      story.outOfGasInTheJungle,
      story.mappedOutTheWayForward,
      story.ichtacasFaithRestored,
      story.cooperatedWithYithians,
      story.resistedCaptivity,
      story.hadMemoriesExpunged,
      story.processWasPerfected,
      story.processWasSuccessful,
      story.processBackfired,
      story.processBackfiredSpectacularly,
      story.alejandroRemembersEverything,
      story.alejandroIsSetAgainstYou,
      story.theWayIsShut,
      story.ichtacaIsSetAgainstYou,
      story.fellIntoTheDepths,
      story.theNexusIsNear,
      story.braziersAreLit,
      story.braziersRemainUnlit,
      story.mendedTheTearInTime,
      story.savedTheSerpents,
      story.savedTheYithians,
      story.fabricOfTimeUnwoven,
      story.turnedBackTime,
      story.sealedTheRelicOfAgesForever,
    ],
    sheets: [
      { kind: 'tally', record: story.yigsFury },
      { kind: 'tally', record: story.pathsKnown },
      { kind: 'tally', record: story.harbingerDamage },
      { kind: 'nameList', record: story.theJungleWatches },
    ],
    supplies: Object.values(supplies),
  },
};

/**
 * Return to The Forgotten Age: the campaign with each scenario's Return to version, its prologue,
 * interludes, log and chaos bag unchanged (the Return to box's campaign guide reads the original
 * interludes between its scenarios, Those Held Captive after Return to The City of Archives).
 */
export const returnToTheForgottenAge: CampaignDefinition = returnToCampaign(
  {
    ...theForgottenAge,
    // The log shows only the records its notes name, and Return to Threads of Fate's fourth act
    // deck writes one the original campaign never does.
    log: {
      ...theForgottenAge.log,
      notes: [...theForgottenAge.log.notes, story.recruitedHelpOfAnotherExpedition],
    },
  },
  campaignDefinitionId('return-to-the-forgotten-age'),
  new Map([
    [theUntamedWilds.id, returnToTheUntamedWilds.id],
    [theDoomOfEztli.id, returnToTheDoomOfEztli.id],
    [threadsOfFate.id, returnToThreadsOfFate.id],
    [theBoundaryBeyond.id, returnToTheBoundaryBeyond.id],
    [heartOfTheEldersPartOne.id, returnToHeartOfTheEldersPartOne.id],
    [heartOfTheEldersPartTwo.id, returnToHeartOfTheEldersPartTwo.id],
    [theCityOfArchives.id, returnToTheCityOfArchives.id],
    [theDepthsOfYoth.id, returnToTheDepthsOfYoth.id],
    [shatteredAeons.id, returnToShatteredAeons.id],
    [turnBackTime.id, returnToTurnBackTime.id],
  ]),
);
