import { trait, type CountedToken, type ScenarioDefinition } from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { revealAnother, referenceCard } from '../reference_card';
import {
  BEYOND,
  BEYOND_CELLS,
  LOST_IN_TIME_AND_SPACE_CODES,
  LOST_IN_TIME_AND_SPACE_ID,
  LOST_IN_TIME_AND_SPACE_SETS,
} from './cards';
import { lostInTimeAndSpaceResolutions } from './resolutions';

const codes = LOST_IN_TIME_AND_SPACE_CODES;
const sets = LOST_IN_TIME_AND_SPACE_SETS;

/** "-1 for each [[Extradimensional]] location in play", at most `max` on Easy and Standard. */
function perExtradimensionalLocation(max?: number): CountedToken {
  return {
    kind: 'minusX',
    x: {
      kind: 'count',
      of: { ref: 'eachInPlay', typeCode: 'location', trait: trait('Extradimensional') },
    },
    ...(max === undefined ? {} : { max }),
  };
}

/**
 * Lost in Time and Space, The Dunwich Legacy's Scenario VIII, set up as the campaign guide
 * describes: Another Dimension in play with everyone there; The Edge of the Universe, Tear
 * Through Time and Yog-Sothoth set aside; the rest of the gathered sets, the single-sided
 * locations among them, shuffled into the encounter deck. The reference card's skull is entered;
 * the cultist's location found in the encounter deck, the tablet's attack by Yog-Sothoth and the
 * elder thing's value and discard are the players'. The bag is the campaign's.
 */
export const lostInTimeAndSpace: ScenarioDefinition = {
  id: LOST_IN_TIME_AND_SPACE_ID,
  chaosBag: extracurricularActivity.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('lostInTimeAndSpace', {
    easyStandard: {
      skull: perExtradimensionalLocation(5),
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: -3,
      elderThing: null,
    },
    hardExpert: {
      skull: perExtradimensionalLocation(),
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: -5,
      elderThing: null,
    },
  }),
  agendaDeck: [
    codes.allIsOne,
    codes.pastPresentAndFuture,
    codes.breakingThrough,
    codes.theEndOfAllThings,
  ],
  actDeck: [codes.outOfThisWorld, codes.intoTheBeyond, codes.closeTheRift, codes.findingANewWay],
  setup: [
    {
      kind: 'addMap',
      mapId: BEYOND,
      name: 'Beyond',
      locations: [{ code: codes.anotherDimension, at: BEYOND_CELLS.anotherDimension }],
    },
    { kind: 'moveInvestigators', to: codes.anotherDimension },
    {
      kind: 'setAside',
      codes: [codes.theEdgeOfTheUniverse, codes.tearThroughTime, codes.yogSothoth],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.lostInTimeAndSpace,
        sets.sorcery,
        sets.theBeyond,
        sets.hideousAbominations,
        sets.agentsOfYogSothoth,
      ],
    },
    {
      kind: 'shuffleIntoEncounterDeck',
      codes: [
        codes.tearThroughSpace,
        codes.tearThroughSpace,
        codes.tearThroughSpace,
        codes.tearThroughSpace,
        codes.prismaticCascade,
        codes.prismaticCascade,
        codes.endlessBridge,
        codes.endlessBridge,
        codes.stepsOfYhagharl,
        codes.dimensionalDoorway,
      ],
    },
  ],
  resolutions: lostInTimeAndSpaceResolutions,
};
