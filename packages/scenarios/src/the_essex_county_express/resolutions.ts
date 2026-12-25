import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { ESSEX_COUNTY_EXPRESS_CODES, ESSEX_COUNTY_EXPRESS_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the questions the resolutions ask. */
const keyPrefix = 'scenario.theEssexCountyExpress.resolution';

/**
 * "If a defeated investigator has [story card] in their deck, record [sentence]. [The card] must
 * be removed from that investigator's deck." The app doesn't know whose deck holds the card, so
 * the players answer; taking it out of the deck is by hand.
 */
function lostWithTheDefeated(card: string, key: string): ResolutionStep {
  return {
    kind: 'decide',
    questionKey: `${keyPrefix}.${card}.question`,
    options: [
      {
        labelKey: `${keyPrefix}.${card}.yes`,
        steps: [
          { kind: 'record', key, value: yes },
          { kind: 'byHand', textKey: `${keyPrefix}.${card}.removeFromDeck` },
        ],
      },
      { labelKey: `${keyPrefix}.${card}.no`, steps: [] },
    ],
  };
}

/** The story cards a defeated investigator loses, each with what the log then records. */
const LOST_STORY_CARDS: readonly { card: string; key: string }[] = [
  { card: 'necronomicon', key: story.necronomiconWasStolen },
  { card: 'henryArmitage', key: story.henryArmitageKidnapped },
  { card: 'francisMorgan', key: story.francisMorganKidnapped },
  { card: 'warrenRice', key: story.warrenRiceKidnapped },
];

/**
 * The guide's Investigator Defeat section, read when anyone was defeated: each defeated
 * investigator earns the Across Space and Time weakness and 1 bonus experience, and loses the
 * story allies and the Necronomicon in their deck.
 */
const investigatorDefeat: ResolutionStep = {
  kind: 'when',
  condition: { kind: 'left', status: 'defeated' },
  then: [
    { kind: 'earnCard', to: 'defeated', card: ESSEX_COUNTY_EXPRESS_CODES.acrossSpaceAndTime },
    { kind: 'awardXp', to: 'defeated', amount: 1 },
    ...LOST_STORY_CARDS.map(({ card, key }) => lostWithTheDefeated(card, key)),
  ],
};

/** "Each investigator earns experience equal to the Victory X value of each card in the victory display." */
const victoryXp: ResolutionStep = { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true };

/** Resolution 1: the gate collapsed behind the train. */
const forwardMotion: readonly ResolutionStep[] = [investigatorDefeat, victoryXp];

/** Resolution 2, also "no resolution": the investigators walk on to Dunwich, late. */
const suckedIn: readonly ResolutionStep[] = [
  investigatorDefeat,
  { kind: 'record', key: story.investigatorsWereDelayed, value: yes },
  victoryXp,
];

/**
 * The Essex County Express's resolutions. Act 2's objective ends the game with R1, agenda 5 with
 * R2; every other end (everyone defeated) is "no resolution", which the guide sends to R2.
 */
export const theEssexCountyExpressResolutions: ScenarioResolutions = {
  none: suckedIn,
  byId: {
    [ESSEX_COUNTY_EXPRESS_RESOLUTIONS.forwardMotion]: forwardMotion,
    [ESSEX_COUNTY_EXPRESS_RESOLUTIONS.suckedIn]: suckedIn,
  },
};
