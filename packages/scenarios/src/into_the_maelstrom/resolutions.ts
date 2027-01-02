import {
  eachInZone,
  record,
  thereAre,
  victoryDisplay,
  victoryXp,
  type CardCode,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { INTO_THE_MAELSTROM_CODES, INTO_THE_MAELSTROM_RESOLUTIONS } from './cards';

const story = INNSMOUTH_STORY;
const codes = INTO_THE_MAELSTROM_CODES;

/** Whether the act `code` is in the victory display, where each act 2b puts itself. */
const inTheVictoryDisplay = (code: CardCode) =>
  thereAre(eachInZone(victoryDisplay, { code }), { min: 1 });

/** "Each investigator earns 3 bonus experience." */
const threeBonusXp: ResolutionStep = { kind: 'awardXp', to: 'each', amount: 3 };

/**
 * R4 / R5, after R2: Agent Harper's mission complete (Conspiracy Fulfilled, v. II) or the riches
 * lost (Conspiracy Dismantled, v. III), 3 bonus experience, and the epilogue still to come. With
 * neither act in the victory display R2 goes straight on to the epilogue.
 */
const afterThePlotWasThwarted: ResolutionStep = {
  kind: 'when',
  condition: inTheVictoryDisplay(codes.cityOfTheDeepTwo),
  then: [record(story.agentHarpersMissionIsComplete), threeBonusXp],
  otherwise: [
    {
      kind: 'when',
      condition: inTheVictoryDisplay(codes.cityOfTheDeepThree),
      then: [record(story.theRichesOfTheDeepAreLostForever), threeBonusXp],
    },
  ],
};

/**
 * R6 / R7, after R3: the same two acts, now "… but at what cost?", with 2 mental trauma each. The
 * campaign ends here, won, without the epilogue. R3 is reached only through a City of the Deep
 * other than v. I, so one of the two is always in the victory display.
 */
const atWhatCost: ResolutionStep = {
  kind: 'when',
  condition: inTheVictoryDisplay(codes.cityOfTheDeepTwo),
  then: [record(story.agentHarpersMissionIsCompleteAtWhatCost)],
  otherwise: [record(story.theRichesOfTheDeepAreDestroyedAtWhatCost)],
};

/**
 * R1, from any act 2b: "the investigators escaped Y'ha-nthlei", experience for the victory display
 * (the guide adds Dagon and Hydra to it, who print no Victory), 2 physical trauma each, then R2
 * when Shattering the Alignment (v. I) is in the victory display, else R3. The game's victory
 * display answers the guide's questions, so nobody is asked.
 */
const escaped: readonly ResolutionStep[] = [
  record(story.escapedYhanthlei),
  victoryXp(),
  { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 2 },
  {
    kind: 'when',
    condition: inTheVictoryDisplay(codes.cityOfTheDeepOne),
    then: [record(story.thePlotOfTheDeepOnesWasThwarted), afterThePlotWasThwarted],
    otherwise: [
      record(story.theFloodHasBegun),
      atWhatCost,
      { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 2 },
      { kind: 'endCampaign', result: 'won' },
    ],
  },
];

/**
 * R8, from agenda 3b and when no resolution was reached: "the Deep Ones have flooded the Earth",
 * every investigator is killed and the campaign is lost.
 */
const floodedTheEarth: readonly ResolutionStep[] = [
  record(story.theDeepOnesHaveFloodedTheEarth),
  { kind: 'markKilled', to: 'each' },
  { kind: 'endCampaign', result: 'lost' },
];

/** Into the Maelstrom's endings: R1 from every act 2b, R8 from agenda 3b and no resolution. */
export const intoTheMaelstromResolutions: ScenarioResolutions = {
  none: floodedTheEarth,
  byId: {
    [INTO_THE_MAELSTROM_RESOLUTIONS.escaped]: escaped,
    [INTO_THE_MAELSTROM_RESOLUTIONS.floodedTheEarth]: floodedTheEarth,
  },
};
