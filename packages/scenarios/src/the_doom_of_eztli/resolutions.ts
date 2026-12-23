import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { DOOM_OF_EZTLI_CODES, DOOM_OF_EZTLI_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const codes = DOOM_OF_EZTLI_CODES;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theDoomOfEztli.resolution';
const fourOrMoreFury = {
  kind: 'story',
  story: { kind: 'atLeastCount', key: story.yigsFury, count: 4 },
} as const;

/**
 * What R1, R2 and R5 end with: whether the Harbinger of Valusia is still alive and its damage
 * (by hand: the app records no number beside a sentence), the vengeance in the victory display
 * raising Yig's Fury, the victory points as experience, and each Poisoned weakness in play added
 * to its investigator's deck (by hand: the app keeps no decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.harbinger` },
  { kind: 'addVengeance', key: story.yigsFury },
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.poisoned` },
];

/** Resolution 1: the investigators escaped with the Relic of Ages. */
const relicRecovered: readonly ResolutionStep[] = [
  { kind: 'record', key: story.investigatorsRecoveredTheRelic, value: yes },
  { kind: 'earnCard', to: 'each', card: codes.relicOfAges, choose: true },
  ...endOfScenario,
];

/** Resolution 2: nobody made it out, but Alejandro recovered the relic. */
const alejandroRecovered: readonly ResolutionStep[] = [
  { kind: 'record', key: story.alejandroRecoveredTheRelic, value: yes },
  ...endOfScenario,
];

/**
 * Resolution 3: the investigators escaped without the relic, and must decide between going back
 * in (R4, a replay of the scenario) and destroying the temple (R5). A resolution can't ask yet, so
 * the decision and the resolution it leads to are done by hand (follow-up #2103).
 */
const escapedWithoutTheRelic: readonly ResolutionStep[] = [
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.goBackOrDestroy` },
];

/**
 * The Investigator Defeat section, read when anyone was defeated: with three or fewer tally marks
 * under Yig's Fury the serpents retreat and three marks are added; with four or more each
 * defeated investigator is killed. Only those who did not resign were defeated, since the
 * scenario ends once everyone has resigned or been defeated.
 */
const investigatorDefeat: ResolutionStep = {
  kind: 'when',
  condition: { kind: 'left', status: 'defeated' },
  then: [
    {
      kind: 'when',
      condition: fourOrMoreFury,
      then: [{ kind: 'markKilled', to: 'notResigned' }],
      otherwise: [{ kind: 'addToCount', key: story.yigsFury, amount: 3 }],
    },
  ],
};

/**
 * The Doom of Eztli's resolutions. The app always ends the game without one: act 3's objective is
 * that every undefeated investigator has resigned, but the game ends as the last one leaves,
 * before an act can advance (follow-up #2143: the act's own resolution). So "no resolution"
 * reads which resolution act 3b or the guide leads to, after the Investigator Defeat section:
 * - everyone was defeated: Resolution 2 with four or more marks of Yig's Fury, else Resolution 3.
 *   The count is the log's from before the three marks Investigator Defeat adds, since a story
 *   condition reads the game's log, not the steps proposed before it;
 * - someone resigned at act 3 and the Relic of Ages left the game: act 3b's "an investigator
 *   resigned with the Relic of Ages under his or her control" leads to Resolution 1. The relic is
 *   removed from the game with whoever controlled it as they leave (Rules Reference, "Investigator
 *   Elimination"), so that is where it is found. With nobody defeated, its holder resigned:
 *   Resolution 1. Once anyone was defeated, the app can't tell whether the holder resigned or was
 *   defeated, so the players pick Resolution 1 or 3 by hand;
 * - otherwise, everyone left before act 3 or without the relic: Resolution 3. The guide names
 *   only "each investigator resigned before act 3"; a mix of resigned and defeated before act 3
 *   leads there too (our reading: the guide doesn't cover it).
 * R1 to R3 are also offered by id for a game the players end by hand.
 */
export const doomOfEztliResolutions: ScenarioResolutions = {
  none: [
    investigatorDefeat,
    {
      kind: 'when',
      condition: { kind: 'left', status: 'defeated', each: true },
      then: [
        {
          kind: 'when',
          condition: fourOrMoreFury,
          then: alejandroRecovered,
          otherwise: escapedWithoutTheRelic,
        },
      ],
      otherwise: [
        {
          kind: 'when',
          condition: {
            kind: 'allOf',
            conditions: [
              { kind: 'currentCard', deck: 'act', codes: [codes.escapeTheRuins] },
              {
                kind: 'countOf',
                of: { ref: 'eachInZone', zone: { kind: 'outOfGame' }, code: codes.relicOfAges },
                min: 1,
              },
            ],
          },
          then: [
            {
              kind: 'when',
              condition: { kind: 'left', status: 'defeated' },
              then: [{ kind: 'byHand', textKey: `${byHandKeyPrefix}.relicHolder` }],
              otherwise: relicRecovered,
            },
          ],
          otherwise: escapedWithoutTheRelic,
        },
      ],
    },
  ],
  byId: {
    [DOOM_OF_EZTLI_RESOLUTIONS.relicRecovered]: [investigatorDefeat, ...relicRecovered],
    [DOOM_OF_EZTLI_RESOLUTIONS.alejandroRecovered]: [investigatorDefeat, ...alejandroRecovered],
    [DOOM_OF_EZTLI_RESOLUTIONS.escapedWithoutTheRelic]: [
      investigatorDefeat,
      ...escapedWithoutTheRelic,
    ],
  },
};
