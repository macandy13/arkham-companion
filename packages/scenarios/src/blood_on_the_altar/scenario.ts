import {
  eachInPlay,
  placeCluesOn,
  placeDoomOnAgenda,
  yourLocation,
  type AddMapStep,
  type MapLocation,
  type ScenarioDefinition,
  logSays,
} from '@arkham/engine';
import { copiesInSet } from '../card_builders';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { asRevealed, ifYouFail, referenceCard, revealAnother } from '../reference_card';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';
import {
  BLOOD_ON_THE_ALTAR_CODES,
  BLOOD_ON_THE_ALTAR_ID,
  BLOOD_ON_THE_ALTAR_SETS,
  KIDNAPPED_ALLIES,
  POTENTIAL_SACRIFICES,
  SACRIFICED,
  VILLAGE,
  VILLAGE_CELLS,
} from './cards';
import { bloodOnTheAltarResolutions } from './resolutions';

const codes = BLOOD_ON_THE_ALTAR_CODES;
const sets = BLOOD_ON_THE_ALTAR_SETS;
const story = DUNWICH_STORY;

/**
 * The six village locations around the Commons, each with its other version: setup removes one
 * version of each at random ("Remove one of the two copies of each other location from the game
 * at random").
 */
const AROUND_THE_COMMONS: readonly MapLocation[] = [
  {
    code: codes.houseInTheReeds,
    versions: [codes.houseInTheReedsNightgaunt],
    at: VILLAGE_CELLS.houseInTheReeds,
  },
  {
    code: codes.schoolhouse,
    versions: [codes.schoolhouseInvestigateOnly],
    at: VILLAGE_CELLS.schoolhouse,
  },
  {
    code: codes.congregationalChurch,
    versions: [codes.congregationalChurchResources],
    at: VILLAGE_CELLS.congregationalChurch,
  },
  {
    code: codes.osbornsGeneralStore,
    versions: [codes.osbornsGeneralStoreItem],
    at: VILLAGE_CELLS.osbornsGeneralStore,
  },
  { code: codes.burnedRuins, versions: [codes.burnedRuinsDoom], at: VILLAGE_CELLS.burnedRuins },
  { code: codes.bishopsBrook, versions: [codes.bishopsBrookAlone], at: VILLAGE_CELLS.bishopsBrook },
];

/**
 * The village without `left`: "Then, choose one of the six remaining locations at random, and
 * remove it from the game as well. Put the remaining five locations into play", with Village
 * Commons.
 */
function villageWithout(left: MapLocation): AddMapStep {
  return {
    kind: 'addMap',
    mapId: VILLAGE,
    name: 'Dunwich',
    locations: [
      { code: codes.villageCommons, at: VILLAGE_CELLS.villageCommons },
      ...AROUND_THE_COMMONS.filter((location) => location !== left),
    ],
  };
}

/** The tablet's "If you are in the Hidden Chamber". */
const inTheHiddenChamber = {
  kind: 'countOf',
  of: eachInPlay({ code: codes.theHiddenChamber, at: yourLocation() }),
  min: 1,
} as const;

/** "-1 for each location in play with no encounter card underneath it." */
const barePlaces = eachInPlay({ typeCode: 'location', beneathIt: { max: 0 } });

/**
 * Blood on the Altar, The Dunwich Legacy's Scenario IV, set up as the campaign guide describes:
 * Village Commons and five of the six other village locations, each in one of its two versions at
 * random, with everyone in the Commons; the potential sacrifices (the kidnapped allies, Zebulon
 * Whateley and Earl Sawyer) in a facedown pile; Silas Bishop and Powder of Ibn-Ghazi set aside; 1
 * doom on agenda 1 when the investigators were delayed; Naomi's Crew in the encounter deck when
 * the O'Bannion gang has a bone to pick; then The Hidden Chamber, Key to the Chamber and 3
 * encounter cards dealt facedown beneath each location but the Commons. Every card the reference
 * card names is entered, the cultist's and elder thing's effects too; Easy and Standard's tablet
 * reveals another token only in The Hidden Chamber. The bag is the campaign's.
 */
export const bloodOnTheAltar: ScenarioDefinition = {
  id: BLOOD_ON_THE_ALTAR_ID,
  chaosBag: extracurricularActivity.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('bloodOnTheAltar', {
    easyStandard: {
      skull: { kind: 'minusX', x: { kind: 'count', of: barePlaces }, max: 4 },
      cultist: { value: -2, effects: [ifYouFail(placeCluesOn(yourLocation(), 1))] },
      tablet: { value: -2, revealsAnother: revealAnother(inTheHiddenChamber) },
      elderThing: { value: -3, effects: [ifYouFail(placeDoomOnAgenda(1))] },
    },
    hardExpert: {
      skull: { kind: 'minusX', x: { kind: 'count', of: barePlaces } },
      cultist: { value: -4, effects: [ifYouFail(placeCluesOn(yourLocation(), 1))] },
      tablet: { value: -3, revealsAnother: revealAnother() },
      elderThing: { value: -3, effects: [asRevealed([placeDoomOnAgenda(1)])] },
    },
  }),
  agendaDeck: [codes.strangeDisappearances, codes.theOldOnesHunger, codes.feedTheBeast],
  actDeck: [codes.searchingForAnswers, codes.theChamberOfTheBeast],
  scenarioDecks: [POTENTIAL_SACRIFICES, SACRIFICED],
  setup: [
    { kind: 'oneAtRandom', options: AROUND_THE_COMMONS.map((left) => [villageWithout(left)]) },
    { kind: 'moveInvestigators', to: codes.villageCommons },
    ...KIDNAPPED_ALLIES.map(({ code, kidnapped }) => ({
      kind: 'when' as const,
      condition: logSays(kidnapped),
      then: [{ kind: 'scenarioDeck' as const, deck: POTENTIAL_SACRIFICES, codes: [code] }],
    })),
    {
      kind: 'scenarioDeck',
      deck: POTENTIAL_SACRIFICES,
      codes: [codes.zebulonWhateley, codes.earlSawyer],
    },
    { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: POTENTIAL_SACRIFICES } },
    { kind: 'setAside', codes: [codes.silasBishop, codes.powderOfIbnGhazi] },
    {
      kind: 'when',
      condition: logSays(story.investigatorsWereDelayed),
      then: [
        { kind: 'placeTokens', target: codes.strangeDisappearances, token: 'doom', amount: 1 },
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.bloodOnTheAltar,
        sets.dunwich,
        sets.whippoorwills,
        sets.nightgaunts,
        sets.ancientEvils,
      ],
    },
    {
      kind: 'when',
      condition: logSays(story.oBannionGangHasABoneToPick),
      then: [
        {
          kind: 'shuffleIntoEncounterDeck',
          codes: copiesInSet(dunwichEncounterCardDefs, sets.naomisCrew),
        },
      ],
    },
    // After Naomi's Crew: the 3 cards come from the deck she has joined.
    {
      kind: 'dealBeneath',
      codes: [codes.theHiddenChamber, codes.keyToTheChamber],
      fromEncounterDeck: 3,
      beneath: { eachLocationExcept: [codes.villageCommons] },
    },
  ],
  resolutions: bloodOnTheAltarResolutions,
};
