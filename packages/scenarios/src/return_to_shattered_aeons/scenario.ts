import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS } from '../return_to_the_forgotten_age/encounter_sets';
import { SHATTERED_AEONS_CODES, SHATTERED_LOCATIONS } from '../shattered_aeons/cards';
import { shatteredAeons } from '../shattered_aeons/scenario';
import {
  RETURN_TO_SHATTERED_AEONS_CODES,
  RETURN_TO_SHATTERED_AEONS_SET,
  RETURN_TO_SHATTERED_LOCATIONS,
} from './cards';

const original = SHATTERED_AEONS_CODES;
const codes = RETURN_TO_SHATTERED_AEONS_CODES;

/** One of Shattered Aeons' setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // "When building the exploration deck, use only the 4 single-sided [[Otherworld]] locations.
      // Do not include any of the other encounter cards listed in the original setup
      // instructions": the treacheries and Ancient Evils the original deck took stay in the
      // encounter deck.
      return [
        {
          ...step,
          codes: [
            original.yuggoth,
            original.shoresOfRLyeh,
            original.cityOfTheUnseen,
            codes.greatHallOfCeleano,
          ],
        },
      ];
    case 'setAside':
      // "Set the new [[Shattered]] locations aside, out of play", with the original six.
      return [
        {
          ...step,
          codes: [
            ...step.codes.filter((code) => !SHATTERED_LOCATIONS.includes(code)),
            ...RETURN_TO_SHATTERED_LOCATIONS,
          ],
        },
      ];
    default:
      return [step];
  }
}

/**
 * Return to Shattered Aeons (Return to The Forgotten Age, 2020): Shattered Aeons with the Return
 * to box's exceptions, as its scenario card lists them. The exploration deck is only the four
 * single-sided [[Otherworld]] locations, with the new Great Hall of Celeano, so the treacheries and
 * Ancient Evils the original deck took stay in the encounter deck; Buenos Aires and Ultima Thule
 * wait set aside with the six other [[Shattered]] locations, and act 2b shuffles all eight into
 * the exploration deck. Unknowable Past joins the encounter deck, and Temporal Hunters and the Cult
 * of Pnakotus replace the Flux and the Dark Cult. The scenario card waits next to the agenda deck
 * and shuffles the top encounter card into the exploration deck after each successful exploration.
 * Chaos bags, reference card, agendas, acts and resolutions are Shattered Aeons'.
 */
export const returnToShatteredAeons: ScenarioDefinition = {
  ...shatteredAeons,
  id: scenarioId('return-to-shattered-aeons'),
  setup: [
    ...returnToSetup(shatteredAeons.setup, {
      setSwaps: RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
      addedSets: [RETURN_TO_SHATTERED_AEONS_SET],
      change: returnToStep,
    }),
    { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
  ],
};
