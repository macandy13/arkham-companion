import {
  eachInZone,
  scenarioDeck,
  thereAre,
  type CardCode,
  type ResolutionStep,
  type ScenarioDeck,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import {
  BLOOD_ON_THE_ALTAR_CODES,
  BLOOD_ON_THE_ALTAR_RESOLUTIONS,
  KIDNAPPED_ALLIES,
  POTENTIAL_SACRIFICES,
  SACRIFICED,
} from './cards';

const codes = BLOOD_ON_THE_ALTAR_CODES;
const story = DUNWICH_STORY;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the questions and by-hand steps the resolutions ask. */
const keyPrefix = 'scenario.bloodOnTheAltar.resolution';

/** The cards that may end up underneath the agenda deck: every potential sacrifice. */
const SACRIFICE_CANDIDATE_CODES: readonly CardCode[] = [
  ...KIDNAPPED_ALLIES.map(({ code }) => code),
  codes.zebulonWhateley,
  codes.earlSawyer,
];

/**
 * "In your Campaign Log, under 'Sacrificed to Yog-Sothoth,' record the names of each unique card
 * that is underneath the agenda deck. Each of these cards are removed from all players' decks":
 * the potential sacrifices in `piles`. An ally of the players' own that Kidnapped! put there the
 * game doesn't hold, so the players record it and take the cards out of the decks by hand.
 */
function recordTheSacrificed(piles: readonly ScenarioDeck[]): readonly ResolutionStep[] {
  const zones = piles.map((pile) => scenarioDeck(pile));
  return [
    {
      kind: 'recordNames',
      key: story.sacrificedToYogSothoth,
      names: SACRIFICE_CANDIDATE_CODES.map((code) => ({
        code,
        when: thereAre(eachInZone(zones, { code }), { min: 1 }),
      })),
    },
    { kind: 'byHand', textKey: `${keyPrefix}.removeTheSacrificed` },
  ];
}

/**
 * "If a defeated investigator has The Necronomicon (Olaus Wormius Translation) in their deck,
 * record that the Necronomicon was stolen. It must be removed from that investigator's deck." The
 * app doesn't know whose deck holds the card, so the players answer.
 */
const loseTheNecronomicon: ResolutionStep = {
  kind: 'when',
  condition: { kind: 'left', status: 'defeated' },
  then: [
    {
      kind: 'decide',
      questionKey: `${keyPrefix}.necronomicon.question`,
      options: [
        {
          labelKey: `${keyPrefix}.necronomicon.yes`,
          steps: [
            { kind: 'record', key: story.necronomiconWasStolen, value: yes },
            { kind: 'byHand', textKey: `${keyPrefix}.necronomicon.removeFromDeck` },
          ],
        },
        { labelKey: `${keyPrefix}.necronomicon.no`, steps: [] },
      ],
    },
  ],
};

/**
 * "Each investigator earns experience equal to the Victory X value of each card in the victory
 * display. Each investigator earns 2 bonus experience."
 */
const experience: ResolutionStep = {
  kind: 'awardXp',
  to: 'each',
  amount: 2,
  victoryDisplay: true,
};

/**
 * No resolution: the ritual was completed. The potential sacrifices left go underneath the agenda
 * deck too, so both piles are sacrificed; Dr. Henry Armitage survived only if he is in neither
 * (the campaign then skips The Survivors, which reads `ritualWasCompleted`).
 */
const ritualCompleted: readonly ResolutionStep[] = [
  { kind: 'record', key: story.ritualWasCompleted, value: yes },
  ...recordTheSacrificed([SACRIFICED, POTENTIAL_SACRIFICES]),
  {
    kind: 'when',
    condition: thereAre(
      eachInZone([scenarioDeck(SACRIFICED), scenarioDeck(POTENTIAL_SACRIFICES)], {
        code: codes.drHenryArmitage,
      }),
      { max: 0 },
    ),
    then: [{ kind: 'record', key: story.henryArmitageSurvived, value: yes }],
  },
  loseTheNecronomicon,
  experience,
];

/** Resolution 1: Silas Bishop was defeated. */
const killedSilas: readonly ResolutionStep[] = [
  { kind: 'record', key: story.putSilasBishopOutOfHisMisery, value: yes },
  ...recordTheSacrificed([SACRIFICED]),
  loseTheNecronomicon,
  experience,
];

/** Resolution 2: the Necronomicon restored Silas Bishop. */
const restoredSilas: readonly ResolutionStep[] = [
  { kind: 'record', key: story.restoredSilasBishop, value: yes },
  ...recordTheSacrificed([SACRIFICED]),
  experience,
];

/** Resolution 3: Silas Bishop was banished without the Necronomicon. */
const banishedSilas: readonly ResolutionStep[] = [
  { kind: 'record', key: story.banishedSilasBishop, value: yes },
  ...recordTheSacrificed([SACRIFICED]),
  loseTheNecronomicon,
  experience,
];

/**
 * Blood on the Altar's resolutions. Act 2 ends the game with R1 once Silas Bishop is defeated, or
 * with R2 or R3 by the Necronomicon once The Hidden Chamber's last clue is gone; agenda 3 makes
 * everyone resign, which, like everyone defeated, is "no resolution".
 */
export const bloodOnTheAltarResolutions: ScenarioResolutions = {
  none: ritualCompleted,
  byId: {
    [BLOOD_ON_THE_ALTAR_RESOLUTIONS.killedSilas]: killedSilas,
    [BLOOD_ON_THE_ALTAR_RESOLUTIONS.restoredSilas]: restoredSilas,
    [BLOOD_ON_THE_ALTAR_RESOLUTIONS.banishedSilas]: banishedSilas,
  },
};
