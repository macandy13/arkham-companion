import { scenarioId, type ScenarioDefinition } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { returnToTheDoomOfEztliStep } from '../return_to_the_doom_of_eztli/scenario';
import { RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS } from '../return_to_the_forgotten_age/encounter_sets';
import { turnBackTime } from '../turn_back_time/scenario';
import { RETURN_TO_TURN_BACK_TIME_CODES } from './cards';

/**
 * Return to Turn Back Time (Return to The Forgotten Age, 2020): Turn Back Time with the Return to
 * box's exceptions, as its scenario card lists them. They are Return to The Doom of Eztli's for the
 * same ruins: the new Entryway, Ancient Hall, Grand Chamber, Chamber of Time and Harbinger of
 * Valusia (The Sleeper Returns) replace the original ones; Burial Pit, Underground Ruins and Secret
 * Passage leave the game; the exploration deck is the seven new [[Ancient]] locations, without
 * treacheries; the 3 Pit Vipers wait set aside; Venomous Hate and the Temporal Hunters replace
 * Yig's Venom and Temporal Flux. Turn Back Time's acts name the new Chamber of Time in the card data.
 * The scenario card waits next to the agenda deck and shuffles the top encounter card into the
 * exploration deck after each successful exploration. Chaos bags, reference card, agendas, acts,
 * the by-hand lines and the resolution are Turn Back Time's.
 */
export const returnToTurnBackTime: ScenarioDefinition = {
  ...turnBackTime,
  id: scenarioId('return-to-turn-back-time'),
  setup: [
    ...returnToSetup(turnBackTime.setup, {
      setSwaps: RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
      change: returnToTheDoomOfEztliStep,
    }),
    { kind: 'nextToDeck', code: RETURN_TO_TURN_BACK_TIME_CODES.scenarioCard, deck: 'agenda' },
  ],
};
