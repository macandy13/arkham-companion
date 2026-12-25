import type {
  AbilityCondition,
  CardCode,
  ResolutionStep,
  ScenarioResolutions,
  StoryValue,
} from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { HOUSE_ALWAYS_WINS_CODES, HOUSE_ALWAYS_WINS_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;
const codes = HOUSE_ALWAYS_WINS_CODES;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the questions and the steps the players do by hand. */
const keyPrefix = 'scenario.theHouseAlwaysWins.resolution';

const boneToPick: ResolutionStep = {
  kind: 'record',
  key: story.oBannionGangHasABoneToPick,
  value: yes,
};
const morganKidnapped: ResolutionStep = {
  kind: 'record',
  key: story.francisMorganKidnapped,
  value: yes,
};

/**
 * "Did any player 'cheat'?" (act 1's reaction): if so, add 1 [elder_thing] token to the chaos bag
 * for the rest of the campaign. The app doesn't remember a cheat, so the players answer.
 */
const cheated: ResolutionStep = {
  kind: 'decide',
  questionKey: `${keyPrefix}.cheated.question`,
  options: [
    {
      labelKey: `${keyPrefix}.cheated.yes`,
      steps: [{ kind: 'addChaosToken', token: 'elderThing' }],
    },
    { labelKey: `${keyPrefix}.cheated.no`, steps: [] },
  ],
};

/** "Each investigator earns experience equal to the Victory X value of each card in the victory display", plus `bonus`. */
function victoryXp(bonus = 0): ResolutionStep {
  return { kind: 'awardXp', to: 'each', amount: bonus, victoryDisplay: true };
}

/** Resolution 1: the investigators got out, without Dr. Morgan. */
const leftEmptyHanded: readonly ResolutionStep[] = [
  boneToPick,
  morganKidnapped,
  cheated,
  victoryXp(1),
];

/** Resolution 2: an investigator got out with Dr. Morgan, who may join one of their decks. */
const rescuedMorgan: readonly ResolutionStep[] = [
  boneToPick,
  { kind: 'record', key: story.rescuedFrancisMorgan, value: yes },
  { kind: 'earnCard', to: 'each', card: codes.drFrancisMorgan, choose: true },
  cheated,
  victoryXp(),
];

/** Resolution 3: an investigator got out with Peter Clover, and Naomi owes them. */
const leftWithPeter: readonly ResolutionStep[] = [
  { kind: 'record', key: story.naomiHasTheInvestigatorsBack, value: yes },
  morganKidnapped,
  cheated,
  victoryXp(),
];

/** Resolution 4: the building collapsed on the investigators. */
const buildingCollapsed: readonly ResolutionStep[] = [
  boneToPick,
  morganKidnapped,
  cheated,
  { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 1 },
  { kind: 'record', key: story.unconsciousForSeveralHours, value: yes },
  victoryXp(1),
];

/**
 * During act 3 (`act`), the ally `ally` left the game: an investigator who controlled him
 * resigned, and his card was removed from the game with theirs (Rules Reference, "Investigator
 * Elimination").
 */
function resignedWith(act: CardCode, ally: CardCode): AbilityCondition {
  return {
    kind: 'allOf',
    conditions: [
      { kind: 'currentCard', deck: 'act', codes: [act] },
      {
        kind: 'countOf',
        of: { ref: 'eachInZone', zone: { kind: 'outOfGame' }, code: ally },
        min: 1,
      },
    ],
  };
}

/**
 * When an investigator was defeated, the app can't tell whether the ally's controller resigned
 * with him or was defeated: the players pick the resolution by hand. Otherwise the ally out of the
 * game says that his controller resigned.
 */
function ifNobodyDefeated(then: readonly ResolutionStep[]): ResolutionStep {
  return {
    kind: 'when',
    condition: { kind: 'left', status: 'defeated' },
    then: [{ kind: 'byHand', textKey: `${keyPrefix}.allyHolder` }],
    otherwise: then,
  };
}

/**
 * The House Always Wins' resolutions. Act 3's objective is that every undefeated investigator has
 * resigned, but the game ends as the last one leaves, before an act can advance (as in The Doom
 * of Eztli, follow-up #2143). So "no resolution" reads which resolution act 3b leads to:
 * - at All In, an investigator resigned with Dr. Francis Morgan under their control: Resolution 2;
 * - at Fold, one resigned with Peter Clover: Resolution 3;
 * - otherwise Resolution 1, which is also the guide's "no resolution" (everyone defeated).
 * Agenda 3 ends the game with Resolution 4 itself; R1 to R3 are also offered by id for a game the
 * players end by hand.
 */
export const theHouseAlwaysWinsResolutions: ScenarioResolutions = {
  none: [
    {
      kind: 'when',
      condition: resignedWith(codes.allIn, codes.drFrancisMorgan),
      then: [ifNobodyDefeated(rescuedMorgan)],
      otherwise: [
        {
          kind: 'when',
          condition: resignedWith(codes.fold, codes.peterClover),
          then: [ifNobodyDefeated(leftWithPeter)],
          otherwise: leftEmptyHanded,
        },
      ],
    },
  ],
  byId: {
    [HOUSE_ALWAYS_WINS_RESOLUTIONS.leftEmptyHanded]: leftEmptyHanded,
    [HOUSE_ALWAYS_WINS_RESOLUTIONS.rescuedMorgan]: rescuedMorgan,
    [HOUSE_ALWAYS_WINS_RESOLUTIONS.leftWithPeter]: leftWithPeter,
    [HOUSE_ALWAYS_WINS_RESOLUTIONS.buildingCollapsed]: buildingCollapsed,
  },
};
