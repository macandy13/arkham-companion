import {
  GRID_CELLS_PER_CARD,
  scenarioId,
  type CardCode,
  type ScenarioDefinition,
  type SetupCondition,
  type SetupStep,
  type WhenStep,
} from '@arkham/engine';
import { copiesInSet } from '../card_builders';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { referenceCard } from '../reference_card';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import {
  FATE_GEISTS,
  MISSING_PERSONS_CARDS,
  UNION_AND_DISILLUSION_CODES,
  UNION_AND_DISILLUSION_SETS,
  UNVISITED_ISLE_MAP,
  UNVISITED_ISLES,
  unionAndDisillusionCardDefs,
} from './cards';
import { unionAndDisillusionResolutions } from './resolutions';

const codes = UNION_AND_DISILLUSION_CODES;
const sets = UNION_AND_DISILLUSION_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** "If the investigators [sentence]": a flag of the campaign log the setup reads. */
function logSays(key: string): SetupCondition {
  return { kind: 'story', story: { kind: 'flag', key, value: true } };
}

/** A setup `when` step with only a `then`, for the guide's nested "if … and …". */
function when(condition: SetupCondition, ...then: SetupStep[]): SetupStep {
  return { kind: 'when', condition, then };
}

/**
 * "Use Act 3 — 'Beyond the Mist (v. …)' and Act 4 — '…'": the version in place of v. IV and The
 * Broken Rite, the act deck's default for the coven.
 */
export function useActs(act3: CardCode, act4?: CardCode): SetupStep[] {
  return [
    { kind: 'replaceDeckCard', code: codes.beyondTheMistFour, with: act3 },
    ...(act4 ? [{ kind: 'replaceDeckCard', code: codes.theBrokenRite, with: act4 } as const] : []),
  ];
}

const deceiving = logSays(CIRCLE_STORY.deceivingTheLodge);
const hidTheirKnowledge = logSays(CIRCLE_STORY.hidTheirKnowledgeOfTheCoven);
const keptMementosHidden = logSays(CIRCLE_STORY.keptTheirMementosHidden);

/**
 * The guide's choice of acts 3 and 4, read in its order:
 * - sided with the Lodge: v. I and The Binding Rite;
 * - else deceiving the Lodge and inducted into the Inner Circle: v. II;
 * - else at least two of deceiving the Lodge, hid their knowledge of the coven and kept their
 *   mementos hidden: v. III;
 * - else (sided with the coven) v. IV, the deck's default, as for a standalone game.
 * Setup has no "and" (`SetupCondition`), so each "and" is a nested `when`.
 */
export const chooseActs: WhenStep = {
  kind: 'when',
  condition: logSays(CIRCLE_STORY.sidedWithTheLodge),
  then: useActs(codes.beyondTheMistOne, codes.theBindingRite),
  otherwise: [
    {
      kind: 'when',
      condition: deceiving,
      then: [
        {
          kind: 'when',
          condition: logSays(CIRCLE_STORY.inductedIntoTheInnerCircle),
          then: useActs(codes.beyondTheMistTwo),
          // Deceiving already holds, so one more of the other two makes two.
          otherwise: [
            {
              kind: 'when',
              condition: hidTheirKnowledge,
              then: useActs(codes.beyondTheMistThree),
              otherwise: [when(keptMementosHidden, ...useActs(codes.beyondTheMistThree))],
            },
          ],
        },
      ],
      otherwise: [
        when(hidTheirKnowledge, when(keptMementosHidden, ...useActs(codes.beyondTheMistThree))),
      ],
    },
  ],
};

/**
 * "If the investigators sided with the coven, the braziers at Forbidding Shore and both Unvisited
 * Isle locations are already lit. Place a resource token on each": also on the set-aside isles and
 * The Geist-Trap, which act 1's and act 2's backs light the same way when they come into play.
 */
const lightTheBraziers: SetupStep = when(
  logSays(CIRCLE_STORY.sidedWithTheCoven),
  ...[codes.forbiddingShore, ...UNVISITED_ISLES, codes.theGeistTrap].map((target): SetupStep => ({
    kind: 'placeTokens',
    target,
    token: 'resource',
    amount: 1,
  })),
);

/**
 * "Place 1 doom on agenda 1a for each heretic unleashed unto Arkham (to a maximum of 4)": one doom
 * for each of the counts 1 to 4 the log's tally reaches.
 */
const hereticsDoom: readonly SetupStep[] = [1, 2, 3, 4].map((count) =>
  when(
    { kind: 'story', story: { kind: 'atLeastCount', key: CIRCLE_STORY.hereticsUnleashed, count } },
    { kind: 'placeTokens', target: codes.theLovers, token: 'doom', amount: 1 },
  ),
);

/**
 * Union and Disillusion, The Circle Undone's sixth scenario, set up as the campaign guide
 * describes: the Miskatonic River and the Forbidding Shore with 2 of the 6 Unvisited Isles at
 * random, the rest set aside; The Geist-Trap, Watcher's Gaze, Anette Mason, Josef Meiger, The
 * Watcher, Anette's Coven, the Silver Twilight Lodge and the missing persons' cards set aside;
 * the braziers lit for investigators who sided with the coven; acts 3 and 4 by the log; 1 doom on
 * agenda 1 for each heretic unleashed (up to 4); each investigator at the Miskatonic River. The
 * players remove the cards of the missing persons not in the Campaign Log by hand. The bag is the
 * campaign's.
 */
export const unionAndDisillusion: ScenarioDefinition = {
  id: scenarioId('union-and-disillusion'),
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  referenceCode: codes.reference,
  // The skull's and elder thing's circle actions, the cultist's wounds and the tablet's attack
  // are done by hand from the card's text.
  reference: referenceCard('unionAndDisillusion', {
    easyStandard: { skull: -2, cultist: -3, tablet: -3, elderThing: -3 },
    hardExpert: { skull: -3, cultist: -4, tablet: -4, elderThing: -4 },
  }),
  agendaDeck: [codes.theLovers, codes.crossroadsOfFate],
  actDeck: [codes.theUnvisitedIsle, codes.fatedSouls, codes.beyondTheMistFour, codes.theBrokenRite],
  setup: [
    {
      kind: 'addMap',
      mapId: UNVISITED_ISLE_MAP,
      name: 'Unvisited Isle',
      locations: [
        { code: codes.miskatonicRiver, at: { column: oneCard, row: 0 } },
        { code: codes.forbiddingShore, at: { column: oneCard, row: oneCard } },
      ],
      atRandom: {
        codes: UNVISITED_ISLES,
        cells: [
          { column: 0, row: 2 * oneCard },
          { column: 2 * oneCard, row: 2 * oneCard },
        ],
        rest: 'setAside',
      },
    },
    {
      kind: 'setAside',
      codes: [
        codes.theGeistTrap,
        codes.watchersGaze,
        codes.anetteMason,
        codes.josefMeiger,
        ...copiesInSet(unionAndDisillusionCardDefs, sets.theWatcher),
        ...copiesInSet(unionAndDisillusionCardDefs, sets.anettesCoven),
        ...copiesInSet(unionAndDisillusionCardDefs, sets.silverTwilightLodge),
        ...MISSING_PERSONS_CARDS,
      ],
    },
    { kind: 'byHand', textKey: 'scenario.unionAndDisillusion.setup.missingPersons' },
    lightTheBraziers,
    chooseActs,
    ...hereticsDoom,
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.unionAndDisillusion,
        sets.inexorableFate,
        sets.realmOfDeath,
        sets.spectralPredators,
        sets.ancientEvils,
        sets.chillingCold,
      ],
      exclude: FATE_GEISTS,
    },
    { kind: 'moveInvestigators', to: codes.miskatonicRiver },
  ],
  resolutions: unionAndDisillusionResolutions,
};
