import {
  logSays,
  record,
  victoryXp,
  byHand,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { BLOOD_STORY } from '../children_of_blood/story';
import { BLOOD_MONEY_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.bloodMoney.resolution';

function byHandStep(key: string): ResolutionStep {
  return byHand(`${byHandKeyPrefix}.${key}`);
}

/** "Investigator Defeat: Each defeated investigator is killed", read before any resolution. */
const defeatedAreKilled: ResolutionStep = { kind: 'markKilled', to: 'defeated' };

/** "Each investigator suffers 1 physical trauma and 1 mental trauma" (R2, no resolution). */
const physicalAndMentalTrauma: readonly ResolutionStep[] = [
  { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 1 },
  { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 1 },
];

/**
 * Experience for the victory display. R1 and R2 add 1 bonus experience for each Civilian enemy
 * beneath the scenario reference card, which Foyer (Bloody Night) puts there: the app keeps no
 * cards beneath the reference card, so the players add it by hand.
 */
const victoryDisplayXp: ResolutionStep = victoryXp();

/**
 * The Blood Blight goes to each investigator who ended with 2 sealed blood tokens and doesn't
 * carry it yet, which the log doesn't keep; the Chosen of Zburamoarte reward follows from it
 * (R1, R2). Both by hand.
 */
const sealedBlood = byHandStep('sealedBlood');

/**
 * The epilogue the campaign guide reads after Blood Money, by what the log says once this
 * resolution is written: R1 stopped the children of blood, so Epilogue 2 if the investigators
 * also defeated Zburamoarte (with Epilogue 4 if they spared Julia Stern), else Epilogue 3.
 */
const epilogueAfterStopping: ResolutionStep = {
  kind: 'when',
  condition: logSays(BLOOD_STORY.defeatedZburamoarte),
  then: [
    {
      kind: 'when',
      condition: logSays(BLOOD_STORY.sparedJuliaStern),
      then: [byHandStep('epilogueTwoAndFour')],
      otherwise: [byHandStep('epilogueTwo')],
    },
  ],
  otherwise: [byHandStep('epilogueThree')],
};

/**
 * Blood Money's resolutions, in the campaign guide's order of steps (pp. 25–26), each ending the
 * campaign: won (R1, R2) or lost (no resolution). The cultist token setup adds "for the remainder
 * of the campaign" needs no step, as the campaign ends here.
 */
export const bloodMoneyResolutions: ScenarioResolutions = {
  none: [
    defeatedAreKilled,
    record(BLOOD_STORY.failedToStopTheChildrenOfBlood),
    ...physicalAndMentalTrauma,
    victoryDisplayXp,
    // Without a resolution the guide hands out The Blood Blight but no Chosen of Zburamoarte.
    byHandStep('sealedBloodOnly'),
    byHandStep('epilogueOne'),
    { kind: 'endCampaign', result: 'lost' },
  ],
  byId: {
    [BLOOD_MONEY_RESOLUTIONS.wilkesDefeated]: [
      defeatedAreKilled,
      record(BLOOD_STORY.stoppedTheChildrenOfBlood),
      victoryDisplayXp,
      byHandStep('civilianXp'),
      sealedBlood,
      epilogueAfterStopping,
      { kind: 'endCampaign', result: 'won' },
    ],
    [BLOOD_MONEY_RESOLUTIONS.escapedTheParty]: [
      defeatedAreKilled,
      record(BLOOD_STORY.failedToStopTheChildrenOfBlood),
      ...physicalAndMentalTrauma,
      victoryDisplayXp,
      byHandStep('civilianXp'),
      sealedBlood,
      byHandStep('epilogueOne'),
      { kind: 'endCampaign', result: 'won' },
    ],
  },
};
