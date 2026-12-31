import { logSays, scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS } from '../return_to_the_dunwich_legacy/encounter_sets';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { LOST_IN_TIME_AND_SPACE_CODES } from '../lost_in_time_and_space/cards';
import { lostInTimeAndSpace } from '../lost_in_time_and_space/scenario';
import {
  REALMS_BEYOND_CELL,
  RETURN_TO_LOST_IN_TIME_AND_SPACE_CODES,
  RETURN_TO_LOST_IN_TIME_AND_SPACE_SET,
} from './cards';

const codes = RETURN_TO_LOST_IN_TIME_AND_SPACE_CODES;
const core = LOST_IN_TIME_AND_SPACE_CODES;

/**
 * The scenario card's exceptions, step by step: Realms Beyond goes on the Beyond map beside
 * Another Dimension, face up as it is single-sided; Seth Bishop is set aside in Yog-Sothoth's place, which spawns at Realms
 * Beyond; act 2 (v. II) replaces Into the Beyond once the ritual was completed, agenda 3 (v. II)
 * always replaces Breaking Through; the three new locations join the original's in the encounter
 * deck.
 */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      return [
        {
          ...step,
          locations: [
            ...step.locations,
            { code: codes.realmsBeyond, faceUp: true, at: REALMS_BEYOND_CELL },
          ],
        },
      ];
    case 'setAside':
      return [
        {
          ...step,
          codes: [...step.codes.filter((code) => code !== core.yogSothoth), codes.sethBishop],
        },
        {
          kind: 'when',
          condition: logSays(DUNWICH_STORY.ritualWasCompleted),
          then: [
            { kind: 'replaceDeckCard', code: core.intoTheBeyond, with: codes.intoTheBeyondV2 },
          ],
        },
        { kind: 'replaceDeckCard', code: core.breakingThrough, with: codes.breakingThroughV2 },
        { kind: 'spawn', code: core.yogSothoth, at: codes.realmsBeyond },
      ];
    case 'shuffleIntoEncounterDeck':
      return [
        {
          ...step,
          codes: [
            ...step.codes,
            codes.indecipherableStairs,
            codes.toweringLuminosity,
            codes.unstableVortex,
          ],
        },
      ];
    default:
      return [step];
  }
}

/**
 * Return to Lost in Time and Space (Return to The Dunwich Legacy, 2018): Lost in Time and Space
 * with the Return to box's exceptions, as its scenario card lists them. Realms Beyond is in play
 * from the start with Yog-Sothoth spawned there, and Seth Bishop is set aside instead; agenda 3
 * (v. II) takes Breaking Through's place, and act 2 (v. II) Into the Beyond's when the ritual was
 * completed. Indecipherable Stairs, Towering Luminosity and Unstable Vortex join the single-sided
 * locations shuffled into the encounter deck. Beyond the Threshold and Yog-Sothoth's Emissaries
 * replace The Beyond and Agents of Yog-Sothoth, and the scenario's own set joins them. Chaos bag,
 * reference card, the other agendas and acts and the resolutions are Lost in Time and Space's.
 */
export const returnToLostInTimeAndSpace: ScenarioDefinition = {
  ...lostInTimeAndSpace,
  id: scenarioId('return-to-lost-in-time-and-space'),
  setup: returnToSetup(lostInTimeAndSpace.setup, {
    setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
    addedSets: [RETURN_TO_LOST_IN_TIME_AND_SPACE_SET],
    change: returnToStep,
  }),
};
