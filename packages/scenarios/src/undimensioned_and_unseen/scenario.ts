import {
  yes,
  eachInPlay,
  takeDamageAndHorror,
  takeHorror,
  type CardCode,
  type SetupCondition,
  type MapLocation,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { ifYouFail, referenceCard, revealAnother } from '../reference_card';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import {
  BROOD,
  COUNTRYSIDE,
  COUNTRYSIDE_CELLS,
  UNDIMENSIONED_AND_UNSEEN_CODES,
  UNDIMENSIONED_AND_UNSEEN_ID,
  UNDIMENSIONED_AND_UNSEEN_SETS,
} from './cards';
import { undimensionedAndUnseenResolutions } from './resolutions';

const codes = UNDIMENSIONED_AND_UNSEEN_CODES;
const sets = UNDIMENSIONED_AND_UNSEEN_SETS;
const story = DUNWICH_STORY;
const brood = codes.broodOfYogSothoth;

/** Translation key prefix for the setup's question and by-hand steps. */
const setupKey = 'scenario.undimensionedAndUnseen.setup';

/**
 * "Put one of the two versions of the following locations into play at random: Dunwich Village,
 * Cold Spring Glen, Blasted Heath, Ten-Acre Meadow, Devil's Hop Yard, and Whateley Ruins. Remove
 * the other versions of each of those locations from the game."
 */
const COUNTRYSIDE_LOCATIONS: readonly MapLocation[] = [
  {
    code: codes.blastedHeath,
    versions: [codes.blastedHeathOther],
    at: COUNTRYSIDE_CELLS.blastedHeath,
  },
  {
    code: codes.devilsHopYard,
    versions: [codes.devilsHopYardOther],
    at: COUNTRYSIDE_CELLS.devilsHopYard,
  },
  {
    code: codes.dunwichVillage,
    versions: [codes.dunwichVillageOther],
    at: COUNTRYSIDE_CELLS.dunwichVillage,
  },
  {
    code: codes.tenAcreMeadow,
    versions: [codes.tenAcreMeadowOther],
    at: COUNTRYSIDE_CELLS.tenAcreMeadow,
  },
  {
    code: codes.whateleyRuins,
    versions: [codes.whateleyRuinsOther],
    at: COUNTRYSIDE_CELLS.whateleyRuins,
  },
  {
    code: codes.coldSpringGlen,
    versions: [codes.coldSpringGlenOther],
    at: COUNTRYSIDE_CELLS.coldSpringGlen,
  },
];

/** "At least `count` names are recorded under 'Sacrificed to Yog-Sothoth'". */
function sacrificedAtLeast(count: number): SetupCondition {
  return {
    kind: 'story',
    story: { kind: 'atLeastNames', key: story.sacrificedToYogSothoth, count },
  };
}

/** Where setup puts the copies of Brood of Yog-Sothoth it deals: in play at a location, or aside. */
type BroodPlace = CardCode | 'setAside';

/**
 * Every way to deal `places` from the copies of Brood of Yog-Sothoth in `pool`, one copy each, as
 * a random pick among them ("Put 1 random copy … into play in Cold Spring Glen"); the copies left
 * over stay out of the game. Deals that come to the same cards in the same places count once, so
 * the original's five alike copies make a single deal.
 */
function dealBroods(pool: readonly CardCode[], places: readonly BroodPlace[]): SetupStep {
  const deals = new Map<string, SetupStep[]>();
  const deal = (left: readonly CardCode[], placed: readonly CardCode[]): void => {
    if (placed.length === places.length) {
      const aside = places.flatMap((place, at) => (place === 'setAside' ? [placed[at]!] : []));
      const steps: SetupStep[] = [
        ...places.flatMap((place, at): SetupStep[] =>
          place === 'setAside' ? [] : [{ kind: 'spawn', code: placed[at]!, at: place }],
        ),
        ...(aside.length > 0 ? [{ kind: 'setAside' as const, codes: [...aside].sort() }] : []),
      ];
      deals.set(JSON.stringify(steps), steps);
      return;
    }
    left.forEach((code, at) =>
      deal([...left.slice(0, at), ...left.slice(at + 1)], [...placed, code]),
    );
  };
  deal(pool, []);
  return { kind: 'oneAtRandom', options: [...deals.values()] };
}

/**
 * "Check the number of names recorded under 'Sacrificed to Yog-Sothoth'": 0–1 puts a Brood in
 * Cold Spring Glen and one in Blasted Heath and sets 3 aside; 2 one in the Glen and 3 aside; 3 one
 * in the Glen and 2 aside; 4 or more only 2 aside. The copies left over stay out of the game, as
 * the encounter deck leaves every Brood out. `pool` holds the five copies setup deals from: Return
 * to Undimensioned and Unseen deals from five different versions.
 */
export function broodBySacrificed(pool: readonly CardCode[]): SetupStep {
  const aside = (count: number): BroodPlace[] => Array.from({ length: count }, () => 'setAside');
  return {
    kind: 'when',
    condition: sacrificedAtLeast(4),
    then: [dealBroods(pool, aside(2))],
    otherwise: [
      {
        kind: 'when',
        condition: sacrificedAtLeast(3),
        then: [dealBroods(pool, [codes.coldSpringGlen, ...aside(2)])],
        otherwise: [
          {
            kind: 'when',
            condition: sacrificedAtLeast(2),
            then: [dealBroods(pool, [codes.coldSpringGlen, ...aside(3)])],
            otherwise: [dealBroods(pool, [codes.coldSpringGlen, codes.blastedHeath, ...aside(3)])],
          },
        ],
      },
    ],
  };
}

/** The original's setup step for the Brood, dealing its five alike copies. */
export const BROOD_BY_SACRIFICED: SetupStep = broodBySacrificed(
  Array.from({ length: 5 }, () => brood),
);

/**
 * The intro's choice: "You try to calm down the townsfolk in order to learn more" or "You try to
 * warn the townsfolk and convince them to evacuate", recorded in the campaign log for Scenario VI.
 */
const townsfolkQuestion: SetupStep = {
  kind: 'choose',
  key: `${setupKey}.townsfolk`,
  options: [
    {
      key: `${setupKey}.calm`,
      steps: [{ kind: 'record', key: story.calmedTheTownsfolk, value: yes }],
    },
    {
      key: `${setupKey}.warn`,
      steps: [{ kind: 'record', key: story.warnedTheTownsfolk, value: yes }],
    },
  ],
};

/** "-1 for each Brood of Yog-Sothoth in play." */
const broodInPlay = eachInPlay(BROOD);

/**
 * Undimensioned and Unseen, The Dunwich Legacy's Scenario V, set up as the campaign guide
 * describes: the townsfolk question; the six countryside locations, each in one of its two
 * versions at random, with everyone in Dunwich Village; Brood of Yog-Sothoth in play and set aside
 * by the number of names sacrificed to Yog-Sothoth; every Esoteric Formula set aside; the Powder of
 * Ibn-Ghazi and a random basic weakness by hand. The reference card's skull and cultist are
 * entered; the tablet's choice and the elder thing's attack are the players', who read its text.
 * The bag is the campaign's.
 */
export const undimensionedAndUnseen: ScenarioDefinition = {
  id: UNDIMENSIONED_AND_UNSEEN_ID,
  chaosBag: extracurricularActivity.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('undimensionedAndUnseen', {
    easyStandard: {
      skull: { kind: 'minusX', x: { kind: 'count', of: broodInPlay } },
      cultist: {
        value: null,
        revealsAnother: revealAnother(),
        effects: [ifYouFail(takeHorror(1))],
      },
      tablet: null,
      elderThing: -3,
    },
    hardExpert: {
      skull: { kind: 'minusX', x: { kind: 'count', of: broodInPlay }, times: 2 },
      cultist: {
        value: null,
        revealsAnother: revealAnother(),
        effects: [ifYouFail(takeDamageAndHorror({ damage: 1, horror: 1 }))],
      },
      tablet: null,
      elderThing: -5,
    },
  }),
  agendaDeck: [codes.rampagingCreatures, codes.bidingItsTime, codes.horrorsUnleashed],
  actDeck: [codes.saracenicScript, codes.theyMustBeDestroyed],
  setup: [
    townsfolkQuestion,
    { kind: 'addMap', mapId: COUNTRYSIDE, name: 'Dunwich', locations: COUNTRYSIDE_LOCATIONS },
    { kind: 'moveInvestigators', to: codes.dunwichVillage },
    BROOD_BY_SACRIFICED,
    {
      kind: 'setAside',
      codes: Array.from({ length: 4 }, () => codes.esotericFormula),
    },
    { kind: 'byHand', textKey: `${setupKey}.powder` },
    { kind: 'byHand', textKey: `${setupKey}.weakness` },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.undimensionedAndUnseen,
        sets.whippoorwills,
        sets.beastThralls,
        sets.dunwich,
        sets.strikingFear,
      ],
      exclude: [brood, codes.esotericFormula],
    },
  ],
  resolutions: undimensionedAndUnseenResolutions,
};
