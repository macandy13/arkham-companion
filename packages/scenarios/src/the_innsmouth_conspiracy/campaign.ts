import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
  type InterludeStep,
  type LogCondition,
  logSays,
} from '@arkham/engine';
import { inTooDeep } from '../in_too_deep/scenario';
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
  underlinedHideout,
  type InnsmouthMemory,
} from './story';

/** "If <memory> is listed under 'Memories Recovered'". */
function recovered(memory: InnsmouthMemory): LogCondition {
  return {
    kind: 'story',
    story: { kind: 'listsName', key: INNSMOUTH_STORY.memoriesRecovered, name: memory },
  };
}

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
 * The Innsmouth Conspiracy, as far as it is imported: The Pit of Despair, Interlude I, Puzzle
 * Pieces, The Vanishing of Elina Harper, Interlude II, The Syzygy, and In Too Deep. Its bag is the
 * campaign guide's, the same in every scenario. The log lists the memories the flashbacks recovered ("Memories Recovered"), which
 * later scenarios count and read by name, and notes the mission's outcome, each Suspect out for
 * blood, the Hideout underlined under "Possible Hideouts", and how In Too Deep ended.
 */
export const theInnsmouthConspiracy: CampaignDefinition = {
  id: campaignDefinitionId('the-innsmouth-conspiracy'),
  scenarios: [thePitOfDespair.id, theVanishingOfElinaHarper.id, inTooDeep.id],
  chaosBag: thePitOfDespair.chaosBag,
  interludes: [PUZZLE_PIECES, THE_SYZYGY],
  log: {
    notes: [
      INNSMOUTH_STORY.theMissionFailed,
      INNSMOUTH_STORY.theMissionWasSuccessful,
      ...OUT_FOR_BLOOD,
      ...HIDEOUTS.map(({ name }) => underlinedHideout(name)),
      INNSMOUTH_STORY.madeItSafelyToTheirVehicles,
      INNSMOUTH_STORY.innsmouthWasConsumedByTheRisingTide,
    ],
    sheets: [{ kind: 'nameList', record: INNSMOUTH_STORY.memoriesRecovered }],
  },
};
