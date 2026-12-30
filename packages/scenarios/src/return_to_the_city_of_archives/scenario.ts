import {
  scenarioId,
  type ScenarioDefinition,
  type ScenarioResolutions,
  type SetupStep,
} from '@arkham/engine';
import { returnToSetup } from '../return_to';
import {
  cardCell,
  CITY_OF_ARCHIVES_CODES,
  CITY_OF_ARCHIVES_RESOLUTIONS,
} from '../the_city_of_archives/cards';
import { cityOfArchivesResolutions } from '../the_city_of_archives/resolutions';
import { theCityOfArchives } from '../the_city_of_archives/scenario';
import { RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS } from '../return_to_the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { RETURN_TO_THE_CITY_OF_ARCHIVES_CODES, RETURN_TO_THE_CITY_OF_ARCHIVES_SET } from './cards';

const original = CITY_OF_ARCHIVES_CODES;
const codes = RETURN_TO_THE_CITY_OF_ARCHIVES_CODES;

/** One of The City of Archives' setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      // "Put Halls of Pnakotus (Southern Corridors) into play", below the gap between the Western
      // and Eastern Corridors in the guide's layout, as the Northern Corridors are above it.
      return [
        {
          ...step,
          locations: [...step.locations, { code: codes.southernCorridors, at: cardCell(1, 3) }],
        },
      ];
    case 'setAside':
      return step.codes.includes(original.theCustodian)
        ? [{ ...step, codes: [...step.codes, codes.cyclopeanVaults, codes.alienConservatory] }]
        : [step];
    default:
      return [step];
  }
}

/**
 * The counts of act 2b's tasks a Resolution 1 can follow: the new act 2 lists eight and advances
 * with 3 done.
 */
const possibleTaskCounts = [8, 7, 6, 5, 4, 3];

/**
 * The City of Archives' endings, with Resolution 1 asking for a count of completed tasks up to 8.
 */
export const returnToTheCityOfArchivesResolutions: ScenarioResolutions = {
  ...cityOfArchivesResolutions,
  byId: {
    ...cityOfArchivesResolutions.byId,
    [CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture]: (
      cityOfArchivesResolutions.byId[CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture] ?? []
    ).map((step) =>
      step.kind === 'recordChoice' && step.key === FORGOTTEN_AGE_STORY.tasksCompleted
        ? {
            ...step,
            values: possibleTaskCounts.map((value) => ({ kind: 'count', value }) as const),
          }
        : step,
    ),
  },
};

/**
 * Return to The City of Archives (Return to The Forgotten Age, 2020): The City of Archives with
 * the Return to box's exceptions, as its scenario card lists them. The Southern Corridors join the
 * other three Halls of Pnakotus; Cyclopean Vaults and the Alien Conservatory wait set aside and
 * act 1b puts them into play with the others (`returnToTheCityOfArchivesCards`); the new act 2,
 * Unrestricted Access, replaces Restricted Access, and its eight tasks make Resolution 1 ask for
 * a count up to 8 (Those Held Captive reads "at least 6" as perfected). The Captive Subjects join
 * the encounter deck. Chaos bag, reference card, agendas, the other acts and the rest of the
 * resolutions are The City of Archives'.
 */
export const returnToTheCityOfArchives: ScenarioDefinition = {
  ...theCityOfArchives,
  id: scenarioId('return-to-the-city-of-archives'),
  actDeck: theCityOfArchives.actDeck.map((code) =>
    code === original.restrictedAccess ? codes.unrestrictedAccess : code,
  ),
  setup: returnToSetup(theCityOfArchives.setup, {
    setSwaps: RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
    addedSets: [RETURN_TO_THE_CITY_OF_ARCHIVES_SET],
    change: returnToStep,
  }),
  resolutions: returnToTheCityOfArchivesResolutions,
};
