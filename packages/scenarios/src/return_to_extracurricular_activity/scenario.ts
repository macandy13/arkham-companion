import { type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_DUNWICH_IDS } from '../return_to_the_dunwich_legacy/ids';
import { RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS } from '../return_to_the_dunwich_legacy/encounter_sets';
import { EXTRACURRICULAR_ACTIVITY_CODES } from '../extracurricular_activity/cards';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import {
  RETURN_TO_EXTRACURRICULAR_ACTIVITY_CODES,
  RETURN_TO_EXTRACURRICULAR_ACTIVITY_SET,
} from './cards';

const core = EXTRACURRICULAR_ACTIVITY_CODES;
const codes = RETURN_TO_EXTRACURRICULAR_ACTIVITY_CODES;

/** The scenario's id, which The House Always Wins asks about ("if the players have completed"). */
export const RETURN_TO_EXTRACURRICULAR_ACTIVITY_ID = RETURN_TO_DUNWICH_IDS.extracurricularActivity;

/**
 * "If you have completed Return to The House Always Wins": the Return to campaign plays it in
 * place of the original.
 */
const completedReturnToTheHouseAlwaysWins = {
  kind: 'played',
  scenario: RETURN_TO_DUNWICH_IDS.theHouseAlwaysWins,
} as const;

/** One of Extracurricular Activity's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  if (step.kind !== 'addMap') return [step];
  const orne = step.locations.find(({ code }) => code === core.orneLibrary);
  if (orne === undefined) return [step];
  // "Randomly choose between Orne Library and Warren Observatory. Put the chosen location into
  // play … Remove the other location from the game": the unchosen one is left out of every zone.
  const withLibrary = (code: typeof orne.code): SetupStep => ({
    ...step,
    locations: step.locations.map((location) => (location === orne ? { ...orne, code } : location)),
  });
  return [
    {
      kind: 'oneAtRandom',
      options: [[withLibrary(core.orneLibrary)], [withLibrary(codes.warrenObservatory)]],
    },
  ];
}

/**
 * Return to Extracurricular Activity (Return to The Dunwich Legacy, 2018): Extracurricular
 * Activity with the Return to box's exceptions, as its scenario card lists them. Orne Library or
 * Warren Observatory starts in play, chosen at random; once the campaign has completed Return to
 * The House Always Wins, an Enthralled Security Guard from the gathered sets spawns at the
 * Administration Building. Beyond the Threshold, Resurgent Evils, Secret Doors and Yog-Sothoth's
 * Emissaries replace The Beyond, Ancient Evils, Locked Doors and Agents of Yog-Sothoth, and the
 * scenario's own set joins them. Chaos bags, reference card, agendas, acts and resolutions are
 * Extracurricular Activity's.
 */
export const returnToExtracurricularActivity: ScenarioDefinition = {
  ...extracurricularActivity,
  id: RETURN_TO_EXTRACURRICULAR_ACTIVITY_ID,
  setup: [
    ...returnToSetup(extracurricularActivity.setup, {
      setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
      addedSets: [RETURN_TO_EXTRACURRICULAR_ACTIVITY_SET],
      change: returnToStep,
    }),
    {
      kind: 'when',
      condition: completedReturnToTheHouseAlwaysWins,
      then: [
        { kind: 'spawn', code: codes.enthralledSecurityGuard, at: core.administrationBuilding },
      ],
    },
  ],
};
