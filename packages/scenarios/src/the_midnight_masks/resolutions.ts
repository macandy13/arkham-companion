import {
  eachInPlay,
  eachInZone,
  scenarioDeck,
  thereAre,
  victoryDisplay,
  type AbilityCondition,
  type CardCode,
  type ResolutionStep,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
import { ZEALOT_STORY } from '../night_of_the_zealot/story';
import { GATHERING_CODES } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_CODES, MIDNIGHT_MASKS_RESOLUTIONS } from './cards';

const codes = MIDNIGHT_MASKS_CODES;
const yes: StoryValue = { kind: 'flag', value: true };
const no: StoryValue = { kind: 'flag', value: false };

/** The five unique Cultists of the Core Set's Cultist deck. */
const coreSetCultists: readonly CardCode[] = [
  codes.wolfManDrew,
  codes.hermanCollins,
  codes.peterWarren,
  codes.victoriaDevereux,
  codes.ruthTurner,
];

/**
 * The enemy on the reverse side of an agenda 1 version (The Masked Hunter behind the Core Set's
 * Predator or Prey?), which the resolutions count with the Cultists.
 */
interface AgendaOneHunter {
  readonly hunter: CardCode;
  readonly agenda: CardCode;
}

/** The cards a version of The Midnight Masks plays its Cultists with. */
export interface MidnightMasksCultists {
  /** Every unique Cultist that can be in the Cultist deck. */
  readonly cultistDeck: readonly CardCode[];
  /** The enemies behind each version of agenda 1 the setup can pick. */
  readonly hunters: readonly AgendaOneHunter[];
}

/** "Record the names of each unique Cultist enemy in the victory display": the deck's and the hunters. */
function cultistsWeInterrogated({ cultistDeck, hunters }: MidnightMasksCultists): ResolutionStep {
  return {
    kind: 'recordNames',
    key: ZEALOT_STORY.cultistsWeInterrogated,
    names: [...cultistDeck, ...hunters.map(({ hunter }) => hunter)].map((code) => ({
      code,
      when: thereAre(eachInZone(victoryDisplay, { code }), { min: 1 }),
    })),
  };
}

/**
 * "Record the name of each unique enemy still remaining in the Cultist deck
 * or in play". A hunter is set aside only as its agenda 1's reverse side, so it
 * got away when in play or, with `hunterAtAgenda1`, while its agenda 1 is
 * current (R1: "If it is Agenda 1, record The Masked Hunter as well"). Recording
 * Return to's Narôgath that way, behind its own agenda 1, is our reading: the
 * Return to scenario card keeps the Core Set resolutions and no ruling names it.
 */
function cultistsWhoGotAway(
  { cultistDeck, hunters }: MidnightMasksCultists,
  { hunterAtAgenda1 }: { hunterAtAgenda1: boolean },
): ResolutionStep {
  return {
    kind: 'recordNames',
    key: ZEALOT_STORY.cultistsWhoGotAway,
    names: [
      ...cultistDeck.map((code) => ({
        code,
        when: {
          kind: 'anyOf',
          conditions: [
            thereAre(eachInPlay({ code }), { min: 1 }),
            thereAre(eachInZone(scenarioDeck('cultist'), { code }), { min: 1 }),
          ],
        } satisfies AbilityCondition,
      })),
      ...hunters.map(({ hunter, agenda }) => {
        const hunterInPlay = thereAre(eachInPlay({ code: hunter }), { min: 1 });
        return {
          code: hunter,
          when: hunterAtAgenda1
            ? ({
                kind: 'anyOf',
                conditions: [
                  hunterInPlay,
                  { kind: 'currentCard', deck: 'agenda', codes: [agenda] },
                ],
              } satisfies AbilityCondition)
            : hunterInPlay,
        };
      }),
    ],
  };
}

/** "If the Ghoul Priest is in the victory display, cross out 'the Ghoul Priest is still alive'." */
const ghoulPriestDefeated: ResolutionStep = {
  kind: 'when',
  condition: thereAre(eachInZone(victoryDisplay, { code: GATHERING_CODES.ghoulPriest }), {
    min: 1,
  }),
  then: [{ kind: 'record', key: ZEALOT_STORY.ghoulPriestStillAlive, value: no }],
};

const victoryXp: ResolutionStep = { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true };
const upgradeDecks: ResolutionStep = {
  kind: 'byHand',
  textKey: 'scenario.theMidnightMasks.resolution.upgradeDecks',
};

/**
 * The Midnight Masks' resolutions for a version that plays with `cultists`, in the campaign guide's
 * order of steps. "No resolution" reads R1. Crossing out "the Ghoul Priest is still alive" records
 * the flag as false.
 */
export function midnightMasksResolutions(cultists: MidnightMasksCultists): ScenarioResolutions {
  const conspiracyUncovered: readonly ResolutionStep[] = [
    cultistsWeInterrogated(cultists),
    cultistsWhoGotAway(cultists, { hunterAtAgenda1: true }),
    ghoulPriestDefeated,
    victoryXp,
    upgradeDecks,
  ];
  return {
    none: conspiracyUncovered,
    byId: {
      [MIDNIGHT_MASKS_RESOLUTIONS.conspiracyUncovered]: conspiracyUncovered,
      [MIDNIGHT_MASKS_RESOLUTIONS.pastMidnight]: [
        cultistsWeInterrogated(cultists),
        cultistsWhoGotAway(cultists, { hunterAtAgenda1: false }),
        { kind: 'record', key: ZEALOT_STORY.itIsPastMidnight, value: yes },
        ghoulPriestDefeated,
        victoryXp,
        upgradeDecks,
      ],
    },
  };
}

/** The Midnight Masks' resolutions: the Core Set's five Cultists and The Masked Hunter. */
export const theMidnightMasksResolutions: ScenarioResolutions = midnightMasksResolutions({
  cultistDeck: coreSetCultists,
  hunters: [{ hunter: codes.theMaskedHunter, agenda: codes.predatorOrPrey }],
});
