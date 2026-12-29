import {
  byHand,
  no,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { ZEALOT_STORY } from '../night_of_the_zealot/story';
import { GATHERING_CODES, GATHERING_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theGathering.resolution';

/** "The lead investigator earns the Lita Chantler card", so The Devourer Below trusts them to hold her. */
const leadEarnsLita: ResolutionStep = {
  kind: 'earnCard',
  to: 'lead',
  card: GATHERING_CODES.litaChantler,
};
const litaJoinsTheLead: ResolutionStep = byHand(`${byHandKeyPrefix}.earnLita`);
const upgradeDecks: ResolutionStep = byHand(`${byHandKeyPrefix}.upgradeDecks`);
/** Victory points plus 2 "as they gain insight into the hidden world of the Mythos". */
const victoryPlusInsight: ResolutionStep = victoryXp(2);

/**
 * The Gathering's resolutions, in the campaign guide's order of steps.
 * R3 gives no experience because everyone left in the house is killed. Its
 * last step, "if the lead investigator was killed, choose an investigator to
 * earn Lita", always applies: a lead who resigns or is defeated hands the role
 * to someone still in the house, so the lead is among those R3 kills. The
 * players choose among those who resigned; with nobody left, a replacement
 * investigator earns her by hand. Putting Lita into a deck stays a by-hand
 * step, since the app doesn't hold decks. Only R2 leaves her unearned.
 */
export const theGatheringResolutions: ScenarioResolutions = {
  none: [
    record(ZEALOT_STORY.houseStillStanding),
    record(ZEALOT_STORY.ghoulPriestStillAlive),
    leadEarnsLita,
    litaJoinsTheLead,
    victoryPlusInsight,
    upgradeDecks,
  ],
  byId: {
    [GATHERING_RESOLUTIONS.burnedDown]: [
      record(ZEALOT_STORY.houseStillStanding, no),
      leadEarnsLita,
      litaJoinsTheLead,
      { kind: 'addTrauma', to: 'lead', trauma: 'mental', amount: 1 },
      victoryPlusInsight,
      upgradeDecks,
    ],
    [GATHERING_RESOLUTIONS.leftStanding]: [
      record(ZEALOT_STORY.houseStillStanding),
      { kind: 'awardXp', to: 'lead', amount: 1 },
      victoryPlusInsight,
      upgradeDecks,
    ],
    [GATHERING_RESOLUTIONS.trapped]: [
      record(ZEALOT_STORY.litaForcedToFindOthers),
      record(ZEALOT_STORY.houseStillStanding),
      record(ZEALOT_STORY.ghoulPriestStillAlive),
      { kind: 'markKilled', to: 'notResigned' },
      byHand(`${byHandKeyPrefix}.replaceKilled`),
      { kind: 'earnCard', to: 'resigned', card: GATHERING_CODES.litaChantler, choose: true },
      byHand(`${byHandKeyPrefix}.earnLitaIfLeadKilled`),
      upgradeDecks,
    ],
  },
};
