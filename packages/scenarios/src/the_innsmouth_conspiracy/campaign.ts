import {
  campaignDefinitionId,
  interludeId,
  type CampaignDefinition,
  type InterludeDefinition,
  type InterludeStep,
  type LogCondition,
} from '@arkham/engine';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import type { SuspectName } from '../the_vanishing_of_elina_harper/cards';
import { theVanishingOfElinaHarper } from '../the_vanishing_of_elina_harper/scenario';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY, outForBlood, type InnsmouthMemory } from './story';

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
 * Pieces, and The Vanishing of Elina Harper. Its bag is the campaign guide's, the same in every
 * scenario. The log lists the memories the flashbacks recovered ("Memories Recovered"), which
 * later scenarios count and read by name, and notes the mission's outcome and each Suspect out for
 * blood.
 */
export const theInnsmouthConspiracy: CampaignDefinition = {
  id: campaignDefinitionId('the-innsmouth-conspiracy'),
  scenarios: [thePitOfDespair.id, theVanishingOfElinaHarper.id],
  chaosBag: thePitOfDespair.chaosBag,
  interludes: [PUZZLE_PIECES],
  log: {
    notes: [
      INNSMOUTH_STORY.theMissionFailed,
      INNSMOUTH_STORY.theMissionWasSuccessful,
      ...OUT_FOR_BLOOD,
    ],
    sheets: [{ kind: 'nameList', record: INNSMOUTH_STORY.memoriesRecovered }],
  },
};
