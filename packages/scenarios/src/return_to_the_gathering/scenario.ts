import { scenarioId, type ScenarioDefinition } from '@arkham/engine';
import { GATHERING_CODES } from '../the_gathering/cards';
import { theGathering } from '../the_gathering/scenario';
import {
  RETURN_HOUSE,
  RETURN_HOUSE_CELLS,
  RETURN_TO_THE_GATHERING_CODES,
  RETURN_TO_THE_GATHERING_SETS,
} from './cards';

const codes = RETURN_TO_THE_GATHERING_CODES;
const core = GATHERING_CODES;
const cells = RETURN_HOUSE_CELLS;

/**
 * Return to the Gathering (Return to the Night of the Zealot, 2017): The Gathering with the Return
 * to box's exceptions, as its scenario card lists them. Mysterious Gateway replaces act 1a; the new
 * Study, Guest Hall, Bedroom and Bathroom start in play, the investigators in the Study; one Attic
 * and one Cellar of the Core Set's and the new ones are set aside at random, the others left out;
 * the new Hallway replaces the Core Set's and is set aside with every other location. Chaos bags,
 * reference card, agendas and resolutions are The Gathering's. The card abilities the game doesn't
 * run yet are listed with `returnToTheGatheringCardDefs`.
 */
export const returnToTheGathering: ScenarioDefinition = {
  ...theGathering,
  id: scenarioId('return-to-the-gathering'),
  actDeck: [codes.mysteriousGateway, core.theBarrier, core.whatHaveYouDone],
  setup: [
    {
      kind: 'addMap',
      mapId: RETURN_HOUSE,
      name: 'House',
      locations: [
        { code: codes.study, at: cells.study },
        { code: codes.bedroom, at: cells.bedroom },
        { code: codes.guestHall, at: cells.guestHall },
        { code: codes.bathroom, at: cells.bathroom },
      ],
    },
    {
      kind: 'oneAtRandom',
      options: [
        [{ kind: 'setAside', codes: [core.attic] }],
        [{ kind: 'setAside', codes: [codes.attic] }],
      ],
    },
    {
      kind: 'oneAtRandom',
      options: [
        [{ kind: 'setAside', codes: [core.cellar] }],
        [{ kind: 'setAside', codes: [codes.cellar] }],
      ],
    },
    {
      kind: 'setAside',
      codes: [
        codes.hallway,
        core.parlor,
        codes.fieldOfGraves,
        codes.ghoulPits,
        core.ghoulPriest,
        core.litaChantler,
      ],
    },
    { kind: 'moveInvestigators', to: codes.study },
    { kind: 'buildEncounterDeck', sets: Object.values(RETURN_TO_THE_GATHERING_SETS) },
  ],
};
