import type { CardCode, ScenarioDefinition, SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_DUNWICH_IDS } from '../return_to_the_dunwich_legacy/ids';
import {
  RETURN_TO_THE_DUNWICH_LEGACY_CODES,
  RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
} from '../return_to_the_dunwich_legacy/encounter_sets';
import { HOUSE_ALWAYS_WINS_CODES, STRIKING_FEAR_CODES } from '../the_house_always_wins/cards';
import { theHouseAlwaysWins } from '../the_house_always_wins/scenario';
import {
  RETURN_TO_THE_HOUSE_ALWAYS_WINS_CODES,
  RETURN_TO_THE_HOUSE_ALWAYS_WINS_SET,
} from './cards';

const core = HOUSE_ALWAYS_WINS_CODES;
const codes = RETURN_TO_THE_HOUSE_ALWAYS_WINS_CODES;
const shared = RETURN_TO_THE_DUNWICH_LEGACY_CODES;
const strikingFear: ReadonlySet<CardCode> = new Set(Object.values(STRIKING_FEAR_CODES));

/** The Erratic Fear cards set aside in place of Striking Fear's, as many copies as printed. */
const erraticFear = [
  shared.violentCommands,
  shared.violentCommands,
  shared.idleHands,
  shared.idleHands,
  shared.needForKnowledge,
  shared.needForKnowledge,
  shared.needForKnowledge,
];

/** One of The House Always Wins' setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      // "Choose one of the two Clover Club Lounge locations at random … Remove the other version
      // from the game": a second version of the Lounge's place, which setup picks at random.
      return [
        {
          ...step,
          locations: step.locations.map((location) =>
            location.code === core.cloverClubLounge
              ? { ...location, versions: [codes.cloverClubLounge] }
              : location,
          ),
        },
      ];
    case 'setAside':
      // Erratic Fear is set aside in place of Striking Fear, and the Stage waits for the Lounge.
      return [
        {
          ...step,
          codes: [
            ...step.codes.filter((code) => !strikingFear.has(code)),
            ...erraticFear,
            codes.cloverClubStage,
          ],
        },
      ];
    default:
      return [step];
  }
}

/**
 * Return to The House Always Wins (Return to The Dunwich Legacy, 2018): The House Always Wins
 * with the Return to box's exceptions, as its scenario card lists them. One of the two Clover
 * Club Lounges starts in play, chosen at random; the new one, revealed, brings the set-aside
 * Clover Club Stage into play. Erratic Fear is set aside in place of Striking Fear, and the
 * scenario's own set joins the encounter deck. Chaos bag, reference card, agendas, acts and
 * resolutions are The House Always Wins'.
 */
export const returnToTheHouseAlwaysWins: ScenarioDefinition = {
  ...theHouseAlwaysWins,
  id: RETURN_TO_DUNWICH_IDS.theHouseAlwaysWins,
  setup: returnToSetup(theHouseAlwaysWins.setup, {
    setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
    addedSets: [RETURN_TO_THE_HOUSE_ALWAYS_WINS_SET],
    change: returnToStep,
  }),
};
