import {
  byHand,
  eachInZone,
  record,
  thereAre,
  trait,
  victoryDisplay,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { INNSMOUTH_MEMORIES, INNSMOUTH_STORY, recovered } from '../the_innsmouth_conspiracy/story';
import { LAIR_OF_DAGON_RESOLUTIONS } from './cards';

const story = INNSMOUTH_STORY;

/** Translation key prefix of the resolutions' questions and by-hand steps. */
const keyPrefix = 'scenario.theLairOfDagon.resolution';

/**
 * "If a jailbreak is listed under 'Memories Recovered'" and "a [[Suspect]] enemy is in the victory
 * display": "record the gatekeeper has been defeated".
 */
const theGatekeeper: ResolutionStep = {
  kind: 'when',
  condition: {
    kind: 'allOf',
    conditions: [
      recovered(INNSMOUTH_MEMORIES.aJailbreak),
      thereAre(eachInZone(victoryDisplay, { trait: trait('Suspect') }), { min: 1 }),
    ],
  },
  then: [record(story.theGatekeeperHasBeenDefeated)],
};

/**
 * "The lead investigator must decide": telling Oceiros nothing (R2) adds an [elder_thing] token,
 * lying (R3) a [tablet], everything (R4) a [cultist], each for the rest of the campaign.
 */
const askOceiros: ResolutionStep = {
  kind: 'decide',
  questionKey: `${keyPrefix}.oceiros.question`,
  options: (
    [
      ['nothing', 'elderThing'],
      ['lie', 'tablet'],
      ['everything', 'cultist'],
    ] as const
  ).map(([answer, token]) => ({
    labelKey: `${keyPrefix}.oceiros.${answer}`,
    steps: [{ kind: 'addChaosToken', token }],
  })),
};

/**
 * R1, which act 3b and agenda 3b reach with their records already made on the card: "Each
 * investigator earns experience equal to the Victory X value of each card in the victory display
 * … but do not spend any of it yet", the gatekeeper, and Oceiros' interrogation.
 */
const captured: readonly ResolutionStep[] = [
  victoryXp(),
  byHand(`${keyPrefix}.doNotSpend`),
  theGatekeeper,
  askOceiros,
];

/** No resolution: "In your Campaign Log, record Dagon has awakened. Proceed to Resolution 1." */
const noResolution: readonly ResolutionStep[] = [record(story.dagonHasAwakened), ...captured];

/** The Lair of Dagon's endings: R1 from act 3b, agenda 3b and no resolution alike. */
export const lairOfDagonResolutions: ScenarioResolutions = {
  none: noResolution,
  byId: { [LAIR_OF_DAGON_RESOLUTIONS.captured]: captured },
};
