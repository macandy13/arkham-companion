import {
  logSays,
  scenarioId,
  type ScenarioDefinition,
  type AddMapStep,
  type CardCode,
  type SetupStep,
} from '@arkham/engine';
import { BLOOD_ON_THE_ALTAR_CODES } from '../blood_on_the_altar/cards';
import { bloodOnTheAltar } from '../blood_on_the_altar/scenario';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS } from '../return_to_the_dunwich_legacy/encounter_sets';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { RETURN_TO_BLOOD_ON_THE_ALTAR_CODES, RETURN_TO_BLOOD_ON_THE_ALTAR_SET } from './cards';

const core = BLOOD_ON_THE_ALTAR_CODES;
const codes = RETURN_TO_BLOOD_ON_THE_ALTAR_CODES;

/** Each village location's new version, a third to pick from beside its two originals. */
const NEW_VERSION: Readonly<Partial<Record<CardCode, CardCode>>> = {
  [core.bishopsBrook]: codes.bishopsBrook,
  [core.burnedRuins]: codes.burnedRuins,
  [core.osbornsGeneralStore]: codes.osbornsGeneralStore,
  [core.congregationalChurch]: codes.congregationalChurch,
  [core.houseInTheReeds]: codes.houseInTheReeds,
  [core.schoolhouse]: codes.schoolhouse,
};

/** "If the O'Bannion gang has a bone to pick with the investigators". */
const boneToPick = logSays(DUNWICH_STORY.oBannionGangHasABoneToPick);

/**
 * The village of `step`, one of Blood on the Altar's six random villages, as the Return to scenario
 * card lays it out: the new Village Commons in the original's place, and each other location
 * picked from its three copies ("Remove 1 of the 3 copies of each of these locations from the game
 * at random. Then, choose 1 of the 6 remaining locations at random"; the guide removes two of the
 * three, which leaves the six the next sentence counts).
 */
function returnToVillage(step: AddMapStep): AddMapStep {
  return {
    ...step,
    locations: step.locations.map((location) => {
      if (location.code === core.villageCommons) return { ...location, code: codes.villageCommons };
      const added = NEW_VERSION[location.code];
      return added ? { ...location, versions: [...(location.versions ?? []), added] } : location;
    }),
  };
}

/**
 * What the gang's bone to pick does after the cards beneath the locations are dealt: "Spawn one
 * set-aside Hired Gun at one of the locations not connected to Village Commons" (the players pick
 * it, by hand), and the other Hired Gun joins Naomi's Crew in the encounter deck; without one, the
 * other Hired Gun stays set aside too.
 */
function theGangsBoneToPick(naomisCrew: readonly SetupStep[]): SetupStep {
  return {
    kind: 'when',
    condition: boneToPick,
    then: [
      ...naomisCrew,
      { kind: 'byHand', textKey: 'scenario.returnToBloodOnTheAltar.setup.hiredGun' },
      { kind: 'shuffleIntoEncounterDeck', codes: [codes.hiredGun] },
    ],
    otherwise: [{ kind: 'setAside', codes: [codes.hiredGun] }],
  };
}

/** Blood on the Altar's own Naomi's Crew shuffle, its only `shuffleIntoEncounterDeck`. */
const naomisCrewSteps = bloodOnTheAltar.setup.flatMap((step) =>
  step.kind === 'when' ? step.then.filter((then) => then.kind === 'shuffleIntoEncounterDeck') : [],
);

/** One of Blood on the Altar's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'moveInvestigators':
      return [{ ...step, to: codes.villageCommons }];
    case 'setAside':
      // "Set each copy of Hired Gun aside, out of play": one here, the other as the gang decides.
      return [{ ...step, codes: [...step.codes, codes.hiredGun] }];
    case 'addMap':
      return [returnToVillage(step)];
    case 'shuffleIntoEncounterDeck':
      // "When placing encounter cards underneath locations, do not include the 6 cards from the
      // Naomi's Crew encounter set": it joins the deck after the deal.
      return [];
    case 'dealBeneath':
      return [
        { ...step, beneath: { eachLocationExcept: [codes.villageCommons] } },
        theGangsBoneToPick(naomisCrewSteps),
      ];
    default:
      return [step];
  }
}

/**
 * Return to Blood on the Altar (Return to The Dunwich Legacy, 2018): Blood on the Altar with the
 * Return to box's exceptions, as its scenario card lists them. The new Village Commons (Silent
 * Decay) takes the original's place, and each other village location comes from three copies, the
 * new one among them, before one of the six is left out as before. Both Hired Guns are set aside;
 * Naomi's Crew joins the encounter deck only after the cards beneath the locations are dealt, and
 * with it one Hired Gun, while the players spawn the other by hand at a location not connected to
 * the Commons. Resurgent Evils replaces Ancient Evils, and the scenario's own set joins the
 * encounter deck. Chaos bag, reference card, acts, agendas and resolutions are Blood on the
 * Altar's.
 */
export const returnToBloodOnTheAltar: ScenarioDefinition = {
  ...bloodOnTheAltar,
  id: scenarioId('return-to-blood-on-the-altar'),
  setup: returnToSetup(bloodOnTheAltar.setup, {
    setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
    addedSets: [RETURN_TO_BLOOD_ON_THE_ALTAR_SET],
    change: returnToStep,
  }),
};
