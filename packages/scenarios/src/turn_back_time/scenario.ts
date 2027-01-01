import {
  explorationDeck,
  placeDoomOn,
  scenarioDeck,
  scenarioId,
  yourLocation,
  type ScenarioDefinition,
  type SetupStep,
  byHand,
} from '@arkham/engine';
import { asRevealed, ifYouFail, referenceCard } from '../reference_card';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import {
  minusDoomOnLocations,
  minusLocationsWithDoom,
  templeExplorationDeck,
  templeRuins,
} from '../the_doom_of_eztli/scenario';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { TURN_BACK_TIME_CODES, TURN_BACK_TIME_SETS } from './cards';
import { turnBackTimeResolutions } from './resolutions';

const codes = { ...TURN_BACK_TIME_CODES, ...FORGOTTEN_AGE_CODES };
const sets = TURN_BACK_TIME_SETS;

const byHandStep = (textKey: string): SetupStep => byHand(`scenario.turnBackTime.setup.${textKey}`);

/**
 * Turn Back Time, The Forgotten Age's hidden last scenario after Shattered Aeons' Resolution 5, set
 * up as the campaign guide describes: The Doom of Eztli's ruins again, everyone at the Entryway, its
 * exploration deck and agendas, but the three new acts; the Chamber of Time, the Harbinger of
 * Valusia, the Relic of Ages (Repossess the Past), Yig and the four Poisoned weaknesses set aside;
 * one elder thing token added to the bag for the rest of the campaign. By hand: crossing off every
 * campaign log entry after the first three (the app's log has no crossing off), taking the relic
 * out of its owner's deck and removing the other Relic of Ages (…A Device, of Some Sort) from the
 * game, and moving a set-aside Poisoned into the threat area of whoever has one in their deck. Yig is
 * searched for in the collection when act 2 flips; setting it aside lets the act spawn it. The
 * game opens with the introduction the log chooses, which is story only. The bag is the
 * campaign's.
 */
export const turnBackTime: ScenarioDefinition = {
  id: scenarioId('turn-back-time'),
  chaosBag: theUntamedWilds.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('turnBackTime', {
    easyStandard: {
      skull: minusLocationsWithDoom,
      elderThing: { value: -4, effects: [ifYouFail(placeDoomOn(yourLocation(), 1))] },
    },
    hardExpert: {
      skull: minusDoomOnLocations,
      elderThing: {
        value: -6,
        effects: [asRevealed([placeDoomOn(yourLocation(), 1)])],
      },
    },
  }),
  agendaDeck: [codes.somethingStirs, codes.theTempleWarden],
  actDeck: [codes.intoTheRuinsOnceAgain, codes.theChamberOfStillRemains, codes.momentOfDoom],
  scenarioDecks: [explorationDeck],
  setup: [
    byHandStep('crossOff'),
    templeRuins,
    { kind: 'moveInvestigators', to: codes.entryway },
    templeExplorationDeck,
    { kind: 'shuffle', zone: scenarioDeck(explorationDeck) },
    {
      kind: 'setAside',
      codes: [
        codes.harbingerOfValusia,
        codes.chamberOfTime,
        codes.relicOfAgesRepossessThePast,
        codes.yig,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
      ],
    },
    byHandStep('relics'),
    byHandStep('poisoned'),
    { kind: 'addChaosTokens', tokens: ['elderThing'], lasts: 'campaign' },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.eztli,
        sets.agentsOfYig,
        sets.venom,
        sets.flux,
        sets.traps,
        sets.ruins,
        sets.poison,
        sets.chillingCold,
      ],
    },
  ],
  resolutions: turnBackTimeResolutions,
};
