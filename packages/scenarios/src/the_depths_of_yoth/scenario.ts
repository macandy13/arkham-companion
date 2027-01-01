import {
  counterOf,
  eachInPlay,
  explorationDeck,
  healEnemy,
  placeCluesOn,
  scenarioDeck,
  scenarioId,
  takeHorror,
  trait,
  vengeancePoints,
  yourLocation,
  type AbilityCondition,
  type CardCode,
  type ScenarioDefinition,
  type SetupCondition,
  type SetupStep,
  no,
  record,
  byHand,
} from '@arkham/engine';
import { ifYouFail, referenceCard, revealAnother } from '../reference_card';
import { FORGOTTEN_AGE_CODES, FORGOTTEN_AGE_SETS } from '../the_forgotten_age/encounter_sets';
import { STANDALONE_BAGS } from '../the_forgotten_age/standalone_bags';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { THREADS_OF_FATE_CODES } from '../threads_of_fate/cards';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { harbingerInTheDepths } from '../the_forgotten_age/harbinger';
import {
  CURRENT_DEPTH,
  DEPTHS_OF_YOTH_CODES,
  DEPTHS_OF_YOTH_SET,
  LEVEL_START,
  YOTH,
} from './cards';
import { depthsOfYothResolutions } from './resolutions';

const codes = DEPTHS_OF_YOTH_CODES;
const sets = FORGOTTEN_AGE_SETS;
const story = FORGOTTEN_AGE_STORY;
const setupKey = 'scenario.theDepthsOfYoth.setup';

const logged = (key: string, value = true): SetupCondition => ({
  kind: 'story',
  story: { kind: 'flag', key, value },
});
const furyAtLeast = (count: number): SetupCondition => ({
  kind: 'story',
  story: { kind: 'atLeastCount', key: story.yigsFury, count },
});
const byHandStep = (textKey: string): SetupStep => byHand(`${setupKey}.${textKey}`);

/**
 * The cultist, on both sides of the reference card: "Reveal another token. If you fail, each
 * [[Serpent]] enemy at your location or a connecting location heals 2 damage."
 */
const serpentsHeal = {
  value: null,
  revealsAnother: revealAnother(),
  effects: [
    ifYouFail(
      healEnemy(
        eachInPlay({
          typeCode: 'enemy',
          trait: trait('Serpent'),
          connectedTo: yourLocation(),
          orThere: true,
        }),
        2,
      ),
    ),
  ],
};

/**
 * Intro 2 to 8: forging their own path, the investigators turn on Ichtaca (Ichtaca is set against
 * you, and an elder thing token for the campaign); otherwise, unless her faith was restored, she
 * turns on them, leaves their decks, and takes the relic they found, unless someone carries a
 * pocketknife (the log then crosses off the found relic and records it missing again, and the
 * relic leaves their decks, by hand: The Boundary Beyond swapped it in by hand, so the log doesn't
 * know whose deck holds it). The log's "the relic is missing" already says she has it (Intro 5).
 */
const ichtacasChoice: SetupStep = {
  kind: 'when',
  condition: logged(story.forgingOwnPath),
  then: [
    record(story.ichtacaIsSetAgainstYou),
    { kind: 'addChaosTokens', tokens: ['elderThing'], lasts: 'campaign' },
  ],
  otherwise: [
    {
      kind: 'when',
      condition: logged(story.ichtacasFaithRestored),
      then: [],
      otherwise: [
        record(story.ichtacaIsSetAgainstYou),
        {
          kind: 'when',
          condition: { kind: 'earnedCard', card: THREADS_OF_FATE_CODES.ichtaca },
          then: [byHandStep('removeIchtaca')],
        },
        {
          kind: 'when',
          condition: logged(story.foundTheMissingRelic),
          then: [
            {
              kind: 'when',
              condition: { kind: 'supply', supply: FORGOTTEN_AGE_SUPPLIES.pocketknife },
              then: [],
              otherwise: [
                record(story.foundTheMissingRelic, no),
                record(story.relicIsMissing),
                byHandStep('removeRelic'),
              ],
            },
          ],
        },
      ],
    },
  ],
};

/** The game begins at the agenda after each agenda in `removed`, which leave the game. */
const startAfter = (removed: readonly CardCode[]): SetupStep[] => [
  { kind: 'removeFromGame', codes: removed },
];

/** Yig's Fury's agenda to begin at: from 6 marks on, agendas 1a and more leave the game. */
const agendaToBeginAt: SetupStep = {
  kind: 'when',
  condition: furyAtLeast(21),
  then: [
    ...startAfter([
      codes.theDescentBegins,
      codes.horrificDescent,
      codes.endlessCaverns,
      codes.cityOfBlood,
      codes.furyThatShakesTheEarth,
    ]),
  ],
  otherwise: [
    {
      kind: 'when',
      condition: furyAtLeast(18),
      then: startAfter([
        codes.theDescentBegins,
        codes.horrificDescent,
        codes.endlessCaverns,
        codes.cityOfBlood,
      ]),
      otherwise: [
        {
          kind: 'when',
          condition: furyAtLeast(15),
          then: startAfter([codes.theDescentBegins, codes.horrificDescent, codes.endlessCaverns]),
          otherwise: [
            {
              kind: 'when',
              condition: furyAtLeast(11),
              then: startAfter([codes.theDescentBegins, codes.horrificDescent]),
              otherwise: [
                {
                  kind: 'when',
                  condition: furyAtLeast(6),
                  then: startAfter([codes.theDescentBegins]),
                  otherwise: [
                    {
                      kind: 'when',
                      condition: furyAtLeast(1),
                      then: [],
                      otherwise: [{ kind: 'removeFromGame', codes: [codes.pitWarden] }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

/**
 * "Check Campaign Log to see how many marks are under Yig's Fury": at 0 Yig and each Pit Warden
 * leave the game, otherwise Yig is set aside; from 6 on, agendas 1a and more, so the game begins
 * at a later agenda; at 21 or more Yig starts in the pursuit area instead.
 */
const yigsFury: SetupStep[] = [
  {
    kind: 'when',
    condition: furyAtLeast(21),
    then: [{ kind: 'setAside', codes: [codes.yig], inPursuit: true }],
    otherwise: [
      {
        kind: 'when',
        condition: furyAtLeast(1),
        then: [{ kind: 'setAside', codes: [codes.yig] }],
      },
    ],
  },
  agendaToBeginAt,
];

/**
 * Standalone, "The investigators may choose how many tally marks are under 'Yig's Fury.' The lower
 * the number chosen, the safer and easier the scenario will be": the guide's seven choices,
 * remembered for `yigsFury` to read (a campaign reads its log instead).
 */
const standaloneYigsFury: SetupStep = {
  kind: 'when',
  condition: { kind: 'standalone' },
  then: [
    {
      kind: 'choose',
      key: `${setupKey}.yigsFury`,
      options: [0, 5, 10, 14, 17, 20, 21].map((count) => ({
        key: `${setupKey}.yigsFury${count}`,
        steps: [
          {
            kind: 'record',
            key: story.yigsFury,
            value: { kind: 'count', value: count },
            lasts: 'scenario',
          },
        ],
      })),
    },
  ],
};

/** The nine locations other than Steps of Yoth, any of which may begin the game. */
const otherLocations = [
  codes.cityOfTheSerpents,
  codes.hallOfHeresy,
  codes.crumblingPrecipice,
  codes.cavernsOfYoth,
  codes.forkedPath,
  codes.bridgeOverNKai,
  codes.brokenPassage,
  codes.abandonedSite,
  codes.brightCanyon,
] as const;

/** "If there are 3 or more vengeance points in the victory display", on the reference card. */
const atLeastThreeVengeance: AbilityCondition = {
  kind: 'valueOf',
  value: vengeancePoints(),
  min: 3,
};

/**
 * The Depths of Yoth, The Forgotten Age's seventh scenario, set up as the campaign guide
 * describes: Ichtaca's choice from the introduction (`ichtacasChoice`); one of the nine locations
 * other than Steps of Yoth in play at random, everyone there, in the middle of an empty map for the
 * locations explored; the exploration deck of Steps of Yoth and 4 random others, the last 4 set
 * aside; the Relic of Ages (Repossess the Past) and the Poisoned weaknesses set aside; the
 * encounter deck; Yig's Fury setting Yig aside (in the pursuit area at 21) or removing the Pit
 * Wardens, and removing the first agendas (`yigsFury`); the Harbinger of Valusia while the log
 * says it is alive, with its logged damage, set aside or in the pursuit area from agenda 5 on
 * (`harbingerInTheDepths`); the current depth level at 1. By hand: the relic and Ichtaca leaving
 * the decks, moving a set-aside Poisoned into the threat area of whoever has one in their deck,
 * and no mulligan when the way is shut. Standalone the bag
 * is the guide's (`STANDALONE_BAGS`), and the players choose Yig's Fury (`standaloneYigsFury`). The reference card's skull reads the depth.
 */
export const theDepthsOfYoth: ScenarioDefinition = {
  id: scenarioId('the-depths-of-yoth'),
  chaosBag: STANDALONE_BAGS.fromThreadsOfFate,
  standaloneWithoutSupplies: true,
  referenceCode: codes.reference,
  reference: referenceCard('theDepthsOfYoth', {
    easyStandard: {
      skull: { kind: 'minusX', x: { kind: 'sum', of: counterOf(CURRENT_DEPTH) } },
      cultist: serpentsHeal,
      tablet: {
        value: null,
        revealsAnother: revealAnother(),
        effects: [ifYouFail(placeCluesOn(yourLocation(), 1))],
      },
      elderThing: { value: -2, failsWhile: atLeastThreeVengeance },
    },
    hardExpert: {
      skull: {
        value: { kind: 'minusX', x: { kind: 'sum', of: counterOf(CURRENT_DEPTH) } },
        effects: [ifYouFail(takeHorror(1))],
      },
      cultist: serpentsHeal,
      tablet: {
        value: null,
        revealsAnother: revealAnother(),
        effects: [ifYouFail(placeCluesOn(yourLocation(), 1))],
      },
      elderThing: { value: -4, failsWhile: atLeastThreeVengeance },
    },
  }),
  agendaDeck: [
    codes.theDescentBegins,
    codes.horrificDescent,
    codes.endlessCaverns,
    codes.cityOfBlood,
    codes.furyThatShakesTheEarth,
    codes.theRedDepths,
    codes.vengeance,
  ],
  actDeck: [codes.journeyToTheNexus],
  scenarioDecks: [explorationDeck],
  pursuitArea: 'pursuit',
  setup: [
    standaloneYigsFury,
    ichtacasChoice,
    {
      kind: 'addMap',
      mapId: YOTH,
      name: 'Yoth',
      locations: [
        {
          code: otherLocations[0],
          versions: otherLocations.slice(1),
          at: LEVEL_START,
        },
      ],
    },
    { kind: 'moveInvestigators', to: otherLocations[0] },
    { kind: 'scenarioDeck', deck: explorationDeck, codes: otherLocations, skipPlaced: true },
    // Caverns of Yoth's "after it enters play" clues, at depth 1, when it is the start.
    {
      kind: 'placeTokens',
      target: codes.cavernsOfYoth,
      token: 'clue',
      amount: 1,
      onlyOnTheMap: true,
    },
    { kind: 'shuffle', zone: scenarioDeck(explorationDeck), keep: 4, rest: 'setAside' },
    { kind: 'scenarioDeck', deck: explorationDeck, codes: [codes.stepsOfYoth] },
    { kind: 'shuffle', zone: scenarioDeck(explorationDeck) },
    {
      kind: 'setAside',
      codes: [
        codes.relicOfAgesRepossessThePast,
        FORGOTTEN_AGE_CODES.poisoned,
        FORGOTTEN_AGE_CODES.poisoned,
        FORGOTTEN_AGE_CODES.poisoned,
        FORGOTTEN_AGE_CODES.poisoned,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        DEPTHS_OF_YOTH_SET,
        sets.agentsOfYig,
        sets.venom,
        sets.expedition,
        sets.ruins,
        sets.poison,
      ],
      exclude: [codes.yig],
    },
    ...yigsFury,
    { kind: 'startCounter', name: CURRENT_DEPTH, value: 1 },
    harbingerInTheDepths(DOOM_OF_EZTLI_CODES.harbingerOfValusia, furyAtLeast(18)),
    byHandStep('poisoned'),
    { kind: 'when', condition: logged(story.theWayIsShut), then: [byHandStep('noMulligan')] },
  ],
  resolutions: depthsOfYothResolutions,
};
