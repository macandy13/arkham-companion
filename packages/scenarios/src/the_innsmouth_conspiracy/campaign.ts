import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
  type InterludeStep,
  logSays,
  record,
} from '@arkham/engine';
import { aLightInTheFog } from '../a_light_in_the_fog/scenario';
import { DEVIL_REEF_MEMORIES } from '../devil_reef/cards';
import { devilReef } from '../devil_reef/scenario';
import { horrorInHighGear } from '../horror_in_high_gear/scenario';
import { inTooDeep } from '../in_too_deep/scenario';
import { intoTheMaelstrom } from '../into_the_maelstrom/scenario';
import { theLairOfDagon } from '../the_lair_of_dagon/scenario';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import {
  HIDEOUTS,
  VANISHING_OF_ELINA_HARPER_CODES,
  type SuspectName,
} from '../the_vanishing_of_elina_harper/cards';
import { theVanishingOfElinaHarper } from '../the_vanishing_of_elina_harper/scenario';
import {
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  outForBlood,
  recovered,
  underlinedHideout,
  type InnsmouthMemory,
} from './story';

/** "The conspiracy deepens. Every investigator records 1 additional experience" for `memory`. */
function deepensFor(memory: InnsmouthMemory): InterludeStep {
  return {
    kind: 'when',
    condition: recovered(memory),
    then: [{ kind: 'awardXp', to: 'each', amount: 1 }],
  };
}

/**
 * Interlude I, Puzzle Pieces, after The Pit of Despair: each memory the flashbacks recovered gives
 * every investigator 1 more experience. The guide records it under "Unspent Experience" like the
 * scenario's own, which the players keep unspent until The Vanishing of Elina Harper's setup, so
 * the interlude ends with that reminder once any memory gave some.
 */
export const PUZZLE_PIECES: InterludeDefinition = {
  id: interludeId('puzzle-pieces'),
  afterScenario: thePitOfDespair.id,
  steps: [
    deepensFor(INNSMOUTH_MEMORIES.aMeetingWithThomasDawson),
    deepensFor(INNSMOUTH_MEMORIES.aBattleWithAHorrifyingDevil),
    deepensFor(INNSMOUTH_MEMORIES.aDecisionToStickTogether),
    deepensFor(INNSMOUTH_MEMORIES.anEncounterWithASecretCult),
    {
      kind: 'when',
      condition: {
        kind: 'story',
        story: { kind: 'atLeastNames', key: INNSMOUTH_STORY.memoriesRecovered, count: 1 },
      },
      then: [{ kind: 'byHand', textKey: 'story.theInnsmouthConspiracy.puzzlePieces.doNotSpend' }],
    },
  ],
};

/** The translation keys of The Syzygy's texts, below the campaign's story key. */
const syzygyTexts = 'story.theInnsmouthConspiracy.theSyzygy';

/**
 * Interlude II, The Syzygy, after The Vanishing of Elina Harper. After "the mission was
 * successful", "any one investigator may add the Elina Harper story asset to their deck", so the
 * players may also leave her out. Then "each investigator may now spend the experience recorded
 * under 'Unspent Experience'", a by-hand reminder as the log keeps no separate unspent amount.
 */
export const THE_SYZYGY: InterludeDefinition = {
  id: interludeId('the-syzygy'),
  afterScenario: theVanishingOfElinaHarper.id,
  steps: [
    {
      kind: 'when',
      condition: logSays(INNSMOUTH_STORY.theMissionWasSuccessful),
      then: [
        {
          kind: 'decide',
          questionKey: `${syzygyTexts}.elinaHarper.question`,
          options: [
            {
              labelKey: `${syzygyTexts}.elinaHarper.take`,
              steps: [
                {
                  kind: 'earnCard',
                  to: 'each',
                  choose: true,
                  card: VANISHING_OF_ELINA_HARPER_CODES.elinaHarper,
                },
              ],
            },
            { labelKey: `${syzygyTexts}.elinaHarper.nobody`, steps: [] },
          ],
        },
      ],
    },
    { kind: 'byHand', textKey: `${syzygyTexts}.spendExperience` },
  ],
};

/** The translation keys of Beneath the Waves' texts, below the campaign's story key. */
const beneathTheWavesTexts = 'story.theInnsmouthConspiracy.beneathTheWaves';

/**
 * One of Beneath the Waves' sections: "Was the [`key`] key on the current act or controlled by an
 * investigator when the scenario ended?" The game doesn't carry where the keys ended into the
 * campaign, so the players answer (Devil Reef's resolution tells them to leave the keys where they
 * are until now). Yes: "The conspiracy deepens. Every investigator records 2 additional experience
 * under 'Unspent Experience'", its chaos token joins the bag for the rest of the campaign, and the
 * log records that its story asset was brought to the lighthouse.
 */
function keySection(
  key: 'purple' | 'white' | 'black',
  token: 'cultist' | 'tablet' | 'elderThing',
  brought: string,
): InterludeStep {
  return {
    kind: 'decide',
    questionKey: `${beneathTheWavesTexts}.${key}Key.question`,
    options: [
      {
        labelKey: `${beneathTheWavesTexts}.${key}Key.yes`,
        steps: [
          { kind: 'awardXp', to: 'each', amount: 2 },
          { kind: 'addChaosToken', token },
          record(brought),
        ],
      },
      { labelKey: `${beneathTheWavesTexts}.${key}Key.no`, steps: [] },
    ],
  };
}

/**
 * Interlude III, Beneath the Waves, after Devil Reef: a section for each of the purple, white and
 * black keys, then "Return Thomas Dawson to the collection. If an investigator earned Elina Harper
 * … they may add her back to their deck", and "each investigator may now spend the experience
 * recorded under 'Unspent Experience'": both by hand, as the app keeps no player decks and the log
 * no separate unspent amount. The section for no keys is story only.
 */
export const BENEATH_THE_WAVES: InterludeDefinition = {
  id: interludeId('beneath-the-waves'),
  afterScenario: devilReef.id,
  steps: [
    keySection('purple', 'cultist', INNSMOUTH_STORY.theIdolWasBroughtToTheLighthouse),
    keySection('white', 'tablet', INNSMOUTH_STORY.theMantleWasBroughtToTheLighthouse),
    keySection('black', 'elderThing', INNSMOUTH_STORY.theHeaddressWasBroughtToTheLighthouse),
    { kind: 'byHand', textKey: `${beneathTheWavesTexts}.returnThomasDawson` },
    { kind: 'byHand', textKey: `${beneathTheWavesTexts}.spendExperience` },
  ],
};

/** The translation keys of Hidden Truths' texts, below the campaign's story key. */
const hiddenTruthsTexts = 'story.theInnsmouthConspiracy.hiddenTruths';

/**
 * Interlude IV, Hidden Truths, after The Lair of Dagon. "If the Terror of Devil Reef is dead and
 * the lifecycle of a 'Deep One' is listed under 'Memories Recovered'": record the guardian of
 * Y'ha-nthlei is dispatched. "If the gatekeeper has been defeated and an investigator's deck
 * contains at least 1 of the following story assets (Waveworn Idol, Awakened Mantle, or Headdress
 * of Y'ha-nthlei)": record the gateway recognizes you as its rightful keeper; the app keeps no
 * decks, so the players say whether one does. Then Thomas Dawson goes back to the collection,
 * Elina Harper may go back into a deck, and each investigator may spend the unspent experience,
 * all by hand.
 */
export const HIDDEN_TRUTHS: InterludeDefinition = {
  id: interludeId('hidden-truths'),
  afterScenario: theLairOfDagon.id,
  steps: [
    {
      kind: 'when',
      condition: {
        kind: 'allOf',
        conditions: [
          logSays(INNSMOUTH_STORY.theTerrorOfDevilReefIsDead),
          recovered(INNSMOUTH_MEMORIES.theLifecycleOfADeepOne),
        ],
      },
      then: [record(INNSMOUTH_STORY.theGuardianOfYhanthleiIsDispatched)],
    },
    {
      kind: 'when',
      condition: logSays(INNSMOUTH_STORY.theGatekeeperHasBeenDefeated),
      then: [
        {
          kind: 'decide',
          questionKey: `${hiddenTruthsTexts}.relic.question`,
          options: [
            {
              labelKey: `${hiddenTruthsTexts}.relic.yes`,
              steps: [record(INNSMOUTH_STORY.theGatewayRecognizesYouAsItsRightfulKeeper)],
            },
            { labelKey: `${hiddenTruthsTexts}.relic.no`, steps: [] },
          ],
        },
      ],
    },
    { kind: 'byHand', textKey: `${hiddenTruthsTexts}.returnThomasDawson` },
    { kind: 'byHand', textKey: `${hiddenTruthsTexts}.spendExperience` },
  ],
};

/** The translation keys of the epilogue's texts, below the campaign's story key. */
const epilogueTexts = 'story.theInnsmouthConspiracy.epilogue';

/** The fourteen memories the flashbacks of the campaign's scenarios can recover. */
const ALL_FOURTEEN_MEMORIES = [
  ...Object.values(INNSMOUTH_MEMORIES),
  ...Object.values(DEVIL_REEF_MEMORIES),
];

/**
 * The Innsmouth Conspiracy's epilogue, after Into the Maelstrom's R2, R4 or R5 (R3's endings, R6
 * and R7, and R8 end the campaign, so it never comes up then): Epilogue 1, then "if all 14 of the
 * following entries are noted under 'Recovered Memories', read Flashback XV" and record "the
 * horrible truth" among them, else Epilogue 2. The investigators win the campaign either way. The
 * story itself is the campaign guide's, so the players read it there.
 */
export const INNSMOUTH_EPILOGUE: InterludeDefinition = {
  id: interludeId('the-innsmouth-conspiracy-epilogue'),
  afterScenario: intoTheMaelstrom.id,
  steps: [
    { kind: 'byHand', textKey: `${epilogueTexts}.one` },
    {
      kind: 'when',
      condition: {
        kind: 'allOf',
        conditions: ALL_FOURTEEN_MEMORIES.map((name) => ({
          kind: 'story',
          story: { kind: 'listsName', key: INNSMOUTH_STORY.memoriesRecovered, name },
        })),
      },
      then: [
        { kind: 'byHand', textKey: `${epilogueTexts}.flashbackFifteen` },
        {
          kind: 'addToList',
          key: INNSMOUTH_STORY.memoriesRecovered,
          names: ['the horrible truth'],
        },
      ],
      otherwise: [{ kind: 'byHand', textKey: `${epilogueTexts}.two` }],
    },
    { kind: 'endCampaign', result: 'won' },
  ],
};

/** The Suspects of The Vanishing of Elina Harper whom the log can note as "out for blood". */
const OUT_FOR_BLOOD = (
  [
    'brianBurnham',
    'otheraGilman',
    'joyceLittle',
    'barnabasMarsh',
    'zadokAllen',
    'robertFriendly',
  ] satisfies SuspectName[]
).map(outForBlood);

/**
 * The Innsmouth Conspiracy: The Pit of Despair, Interlude I, Puzzle Pieces, The Vanishing of Elina
 * Harper, Interlude II, The Syzygy, In Too Deep, Devil Reef, Interlude III, Beneath the Waves,
 * Horror in High Gear, A Light in the Fog, The Lair of Dagon, Interlude IV, Hidden Truths, Into the
 * Maelstrom and the epilogue. Its bag is the campaign guide's, the same in every scenario. The log
 * lists the memories the flashbacks recovered ("Memories Recovered"), which later scenarios count
 * and read by name, and notes the mission's outcome, each Suspect out for blood, the Hideout
 * underlined under "Possible Hideouts", how In Too Deep ended, the tide and The Terror of Devil
 * Reef's fate, which story assets were brought to the lighthouse, whether the investigators
 * reached Falcon Point before sunrise, whether they possess the map of and the key to
 * Y'ha-nthlei, how The Lair of Dagon ended for the Order's ritual, Dagon and the gatekeeper, what
 * Hidden Truths recorded, and how Into the Maelstrom ended.
 */
export const theInnsmouthConspiracy: CampaignDefinition = {
  id: campaignDefinitionId('the-innsmouth-conspiracy'),
  scenarios: [
    thePitOfDespair.id,
    theVanishingOfElinaHarper.id,
    inTooDeep.id,
    devilReef.id,
    horrorInHighGear.id,
    aLightInTheFog.id,
    theLairOfDagon.id,
    intoTheMaelstrom.id,
  ],
  chaosBag: thePitOfDespair.chaosBag,
  interludes: [PUZZLE_PIECES, THE_SYZYGY, BENEATH_THE_WAVES, HIDDEN_TRUTHS, INNSMOUTH_EPILOGUE],
  log: {
    notes: [
      INNSMOUTH_STORY.theMissionFailed,
      INNSMOUTH_STORY.theMissionWasSuccessful,
      ...OUT_FOR_BLOOD,
      ...HIDEOUTS.map(({ name }) => underlinedHideout(name)),
      INNSMOUTH_STORY.madeItSafelyToTheirVehicles,
      INNSMOUTH_STORY.innsmouthWasConsumedByTheRisingTide,
      INNSMOUTH_STORY.theTideHasGrownStronger,
      INNSMOUTH_STORY.theTerrorOfDevilReefIsStillAlive,
      INNSMOUTH_STORY.theTerrorOfDevilReefIsDead,
      INNSMOUTH_STORY.theIdolWasBroughtToTheLighthouse,
      INNSMOUTH_STORY.theMantleWasBroughtToTheLighthouse,
      INNSMOUTH_STORY.theHeaddressWasBroughtToTheLighthouse,
      INNSMOUTH_STORY.reachedFalconPointBeforeSunrise,
      INNSMOUTH_STORY.reachedFalconPointAfterSunrise,
      INNSMOUTH_STORY.possessAMapOfYhanthlei,
      INNSMOUTH_STORY.possessTheKeyToYhanthlei,
      INNSMOUTH_STORY.theOrdersRitualWasDisrupted,
      INNSMOUTH_STORY.dagonStillSlumbers,
      INNSMOUTH_STORY.dagonHasAwakened,
      INNSMOUTH_STORY.theGatekeeperHasBeenDefeated,
      INNSMOUTH_STORY.theGuardianOfYhanthleiIsDispatched,
      INNSMOUTH_STORY.theGatewayRecognizesYouAsItsRightfulKeeper,
      INNSMOUTH_STORY.escapedYhanthlei,
      INNSMOUTH_STORY.thePlotOfTheDeepOnesWasThwarted,
      INNSMOUTH_STORY.theFloodHasBegun,
      INNSMOUTH_STORY.agentHarpersMissionIsComplete,
      INNSMOUTH_STORY.theRichesOfTheDeepAreLostForever,
      INNSMOUTH_STORY.agentHarpersMissionIsCompleteAtWhatCost,
      INNSMOUTH_STORY.theRichesOfTheDeepAreDestroyedAtWhatCost,
      INNSMOUTH_STORY.theDeepOnesHaveFloodedTheEarth,
    ],
    sheets: [{ kind: 'nameList', record: INNSMOUTH_STORY.memoriesRecovered }],
  },
};
