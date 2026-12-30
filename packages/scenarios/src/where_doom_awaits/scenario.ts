import {
  eachInPlay,
  logSays,
  trait,
  yourLocation,
  type CardCode,
  type CountedToken,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { revealAnother, referenceCard } from '../reference_card';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import {
  ALTERED_PATHS,
  DIVERGING_PATHS,
  SENTINEL_HILL,
  SENTINEL_HILL_CELLS,
  WHERE_DOOM_AWAITS_CODES,
  WHERE_DOOM_AWAITS_ID,
  WHERE_DOOM_AWAITS_SETS,
} from './cards';
import { whereDoomAwaitsResolutions } from './resolutions';

const codes = WHERE_DOOM_AWAITS_CODES;
const sets = WHERE_DOOM_AWAITS_SETS;
const story = DUNWICH_STORY;

/** Translation key prefix for the setup's by-hand steps. */
const setupKey = 'scenario.whereDoomAwaits.setup';

/**
 * "Remove 1 copy of Diverging Path from the game, at random. Set the other 3 copies of Diverging
 * Path aside, out of play" (and the same for the Altered Paths).
 */
function oneRemovedAtRandom(paths: readonly CardCode[]): SetupStep[] {
  return [
    { kind: 'setAside', codes: paths },
    {
      kind: 'oneAtRandom',
      options: paths.map((removed) => [{ kind: 'removeFromGame', codes: [removed] }]),
    },
  ];
}

/**
 * "Naomi has the investigators' back": "The lead investigator gains a clue from the token bank"
 * (2 with 3 or 4 investigators), by hand as setup gives clues only to everyone.
 */
const naomisCrew: SetupStep = {
  kind: 'when',
  condition: logSays(story.naomiHasTheInvestigatorsBack),
  then: [
    {
      kind: 'when',
      condition: { kind: 'players', atLeast: 3 },
      then: [{ kind: 'byHand', textKey: `${setupKey}.naomiTwoClues` }],
      otherwise: [{ kind: 'byHand', textKey: `${setupKey}.naomiOneClue` }],
    },
  ],
};

/**
 * "Depending on the following circumstances, a different version of Act 2 should be used": v. I
 * if the investigators restored Silas Bishop, else v. II if they failed to recover the
 * Necronomicon or it was stolen, else v. III (the act deck's own).
 */
const actTwoByTheLog: SetupStep = {
  kind: 'when',
  condition: logSays(story.restoredSilasBishop),
  then: [
    { kind: 'replaceDeckCard', code: codes.ascendingTheHillV3, with: codes.ascendingTheHillV1 },
  ],
  otherwise: [
    {
      kind: 'when',
      condition: logSays(story.failedToRecoverTheNecronomicon),
      then: [
        { kind: 'replaceDeckCard', code: codes.ascendingTheHillV3, with: codes.ascendingTheHillV2 },
      ],
      otherwise: [
        {
          kind: 'when',
          condition: logSays(story.necronomiconWasStolen),
          then: [
            {
              kind: 'replaceDeckCard',
              code: codes.ascendingTheHillV3,
              with: codes.ascendingTheHillV2,
            },
          ],
        },
      ],
    },
  ],
};

/**
 * "The investigators put Silas Bishop out of his misery" (the guide's "killed Silas Bishop"):
 * "Put 1 Conglomeration of Spheres enemy from the Hideous Abominations encounter set into play at
 * Ascending Path. Shuffle the rest of that set into the encounter deck."
 */
const silasRemnants: SetupStep = {
  kind: 'when',
  condition: logSays(story.putSilasBishopOutOfHisMisery),
  then: [
    { kind: 'spawn', code: codes.conglomerationOfSpheres, at: codes.ascendingPath },
    {
      kind: 'shuffleIntoEncounterDeck',
      codes: [codes.conglomerationOfSpheres, codes.servantOfTheLurker],
    },
  ],
};

/** "-1 (-3 instead if you are at an [[Altered]] location)", or -2 and -5 on Hard and Expert. */
function alteredHere(otherwise: number, atAltered: number): CountedToken {
  return {
    kind: 'when',
    condition: {
      kind: 'countOf',
      of: eachInPlay({ at: yourLocation(), typeCode: 'location', trait: trait('Altered') }),
      min: 1,
    },
    then: atAltered,
    otherwise,
  };
}

/** "-2 (-4 instead if it is Agenda 2)". */
function onAgenda2(otherwise: number, onIt: number): CountedToken {
  return {
    kind: 'when',
    condition: { kind: 'currentStage', deck: 'agenda', stages: [2] },
    then: onIt,
    otherwise,
  };
}

/**
 * Where Doom Awaits, The Dunwich Legacy's Scenario VI, set up as the campaign guide describes:
 * Base of the Hill, Ascending Path and Sentinel Peak in play, everyone at the Base; one Diverging
 * and one Altered Path removed at random, the other three of each and Seth Bishop set aside; a
 * -3, -5, -6 or -7 token by difficulty for the rest of the campaign; act 2's version by the log;
 * 1 doom on agenda 1 for each brood that escaped into the wild; Silas's remnants when he was put
 * out of his misery. Naomi's clues are by hand. The reference card's skull and tablet values are
 * entered; the cultist's cancelled skill cards, the elder thing's discards and Hard/Expert's
 * tablet, which fails automatically on agenda 2, are the players'. The bag is the campaign's.
 */
export const whereDoomAwaits: ScenarioDefinition = {
  id: WHERE_DOOM_AWAITS_ID,
  chaosBag: extracurricularActivity.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('whereDoomAwaits', {
    easyStandard: {
      skull: alteredHere(-1, -3),
      cultist: { value: null, revealsAnother: revealAnother() },
      tablet: onAgenda2(-2, -4),
      elderThing: null,
    },
    hardExpert: {
      skull: alteredHere(-2, -5),
      cultist: { value: null, revealsAnother: revealAnother() },
      // "-3. If it is Agenda 2, you automatically fail instead": no value can say that, so the
      // players read the card (follow-up for a conditional automatic fail).
      tablet: null,
      elderThing: null,
    },
  }),
  agendaDeck: [codes.callingForthTheOldOnes, codes.beckoningForPower],
  actDeck: [codes.thePathToTheHill, codes.ascendingTheHillV3, codes.theGateOpens],
  setup: [
    naomisCrew,
    {
      kind: 'addMap',
      mapId: SENTINEL_HILL,
      name: 'Sentinel Hill',
      locations: [
        { code: codes.baseOfTheHill, at: SENTINEL_HILL_CELLS.baseOfTheHill },
        { code: codes.ascendingPath, at: SENTINEL_HILL_CELLS.ascendingPath },
        { code: codes.sentinelPeak, at: SENTINEL_HILL_CELLS.sentinelPeak },
      ],
    },
    { kind: 'moveInvestigators', to: codes.baseOfTheHill },
    ...oneRemovedAtRandom(DIVERGING_PATHS),
    ...oneRemovedAtRandom(ALTERED_PATHS),
    { kind: 'setAside', codes: [codes.sethBishop] },
    {
      kind: 'addChaosTokens',
      tokens: { easy: ['-3'], standard: ['-5'], hard: ['-6'], expert: ['-7'] },
      lasts: 'campaign',
    },
    actTwoByTheLog,
    {
      kind: 'placeTokens',
      target: codes.callingForthTheOldOnes,
      token: 'doom',
      amount: { loggedCount: story.broodEscapedIntoTheWild },
    },
    silasRemnants,
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.whereDoomAwaits,
        sets.beastThralls,
        sets.sorcery,
        sets.bishopsThralls,
        sets.strikingFear,
        sets.ancientEvils,
        sets.chillingCold,
      ],
    },
  ],
  resolutions: whereDoomAwaitsResolutions,
};
