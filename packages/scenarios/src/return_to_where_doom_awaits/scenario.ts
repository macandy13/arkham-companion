import { logSays, scenarioId, type ScenarioDefinition } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS } from '../return_to_the_dunwich_legacy/encounter_sets';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { ALTERED_PATHS, DIVERGING_PATHS } from '../where_doom_awaits/cards';
import { whereDoomAwaits, whereDoomAwaitsSetup } from '../where_doom_awaits/scenario';
import { RETURN_TO_WHERE_DOOM_AWAITS_CODES, RETURN_TO_WHERE_DOOM_AWAITS_SET } from './cards';

const codes = RETURN_TO_WHERE_DOOM_AWAITS_CODES;

/**
 * Return to Where Doom Awaits (Return to The Dunwich Legacy, 2018): Where Doom Awaits with the
 * Return to box's exceptions, as its scenario card lists them. The new Base of the Hill and
 * Ascending Path take the originals' places; the new Diverging and Altered Path join the four of
 * their kind, and 2 of the 5 of each kind leave the game at random (the card's one and the guide's
 * one). Naomi O'Bannion is set aside, and when Naomi has the investigators' back the lead may add
 * her to an investigator's deck instead of gaining the original's clues, by hand as the game holds
 * no decks. Erratic Fear, Resurgent Evils and Creeping Cold replace Striking Fear, Ancient Evils
 * and Chilling Cold, and the scenario's own set joins them. Chaos bag, reference card, agendas,
 * acts and resolutions are Where Doom Awaits'.
 */
export const returnToWhereDoomAwaits: ScenarioDefinition = {
  ...whereDoomAwaits,
  id: scenarioId('return-to-where-doom-awaits'),
  setup: returnToSetup(
    whereDoomAwaitsSetup({
      baseOfTheHill: codes.baseOfTheHill,
      ascendingPath: codes.ascendingPath,
      divergingPaths: [...DIVERGING_PATHS, codes.abandonedCamp],
      alteredPaths: [...ALTERED_PATHS, codes.fathomlessLake],
      removedOfEach: 2,
      naomi: [
        { kind: 'setAside', codes: [codes.naomiOBannion] },
        {
          kind: 'when',
          condition: logSays(DUNWICH_STORY.naomiHasTheInvestigatorsBack),
          then: [{ kind: 'byHand', textKey: 'scenario.returnToWhereDoomAwaits.setup.naomi' }],
        },
      ],
    }),
    {
      setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
      addedSets: [RETURN_TO_WHERE_DOOM_AWAITS_SET],
    },
  ),
};
