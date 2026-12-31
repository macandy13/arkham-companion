import {
  afterDiscoveringClues,
  afterTest,
  cardCode,
  cardDbWith,
  encounterSetCode,
  fixed,
  gainResources,
  resignAction,
  searchAndDraw,
  shuffleEncounterDeck,
  skillTest,
  takeDamage,
  trait,
  whenRevealed,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import {
  BLOOD_ON_THE_ALTAR_CODES,
  bishopsBrook,
  bloodOnTheAltarCards,
  burnedRuins,
  congregationalChurch,
  houseInTheReeds,
  osbornsGeneralStore,
  schoolhouse,
  villageLocation,
} from '../blood_on_the_altar/cards';
import { DUNWICH_CODES } from '../the_dunwich_legacy/encounter_sets';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';

/** ArkhamDB encounter set code of Return to Blood on the Altar's own set. */
export const RETURN_TO_BLOOD_ON_THE_ALTAR_SET = encounterSetCode('return_to_blood_on_the_altar');

/** ArkhamDB card codes of Return to Blood on the Altar's own cards. */
export const RETURN_TO_BLOOD_ON_THE_ALTAR_CODES = {
  villageCommons: cardCode('51033'),
  bishopsBrook: cardCode('51034'),
  burnedRuins: cardCode('51035'),
  osbornsGeneralStore: cardCode('51036'),
  congregationalChurch: cardCode('51037'),
  houseInTheReeds: cardCode('51038'),
  schoolhouse: cardCode('51039'),
  hiredGun: cardCode('51040'),
} as const;

const core = BLOOD_ON_THE_ALTAR_CODES;
const codes = RETURN_TO_BLOOD_ON_THE_ALTAR_CODES;
const build = setBuilders(RETURN_TO_BLOOD_ON_THE_ALTAR_SET);

/** A new version of a village location, printed like the originals but in this scenario's set. */
function newVersion(...args: Parameters<typeof villageLocation>): CardStats {
  return { ...villageLocation(...args), encounterCode: RETURN_TO_BLOOD_ON_THE_ALTAR_SET };
}

/**
 * Return to Blood on the Altar's own cards as printed, entered by hand from ArkhamDB, with the
 * locations' connection symbols read from their pictures: the new Village Commons (Silent Decay)
 * connects to Bishop's Brook, the Congregational Church and the Schoolhouse, and each new village
 * location prints the symbols of its originals. Rules are the new Commons' ban on draw and
 * resource actions and its resign, Bishop's Brook's agility test as it is revealed, the Burned
 * Ruins' damage after a successful investigation, Osborn's resources as it is revealed, the
 * Church's search for Kidnapped! as it is revealed, the Schoolhouse's search for Servant of Many
 * Mouths after a clue is discovered there, and the Hired Gun's hunter for each Criminal enemy and
 * peril and surge for each Hunted Down. By hand: the House in the Reeds' ban on playing assets
 * (stored, not enforced, as the players play their own cards) and the Criminals' Prey (most
 * resources), which a granted keyword can't carry.
 */
export const returnToBloodOnTheAltarCardDefs: readonly CardStats[] = [
  build.location({
    code: codes.villageCommons,
    name: 'Village Commons',
    shroud: 3,
    cluesPerInvestigator: 0,
    traits: ['Dunwich', 'Central'],
    symbol: 'plus',
    connectsTo: ['square', 'diamond', 'moon'],
    restrictions: [{ cannot: ['draw', 'resource'], what: 'actions', of: 'investigatorsHere' }],
    actions: [resignAction()],
  }),
  {
    ...newVersion(bishopsBrook, { code: codes.bishopsBrook, shroud: 3, clues: 2 }),
    abilities: [whenRevealed(skillTest('agility', 4, { onFail: [takeDamage(2)] }))],
  },
  {
    ...newVersion(burnedRuins, { code: codes.burnedRuins, shroud: 2, clues: 3 }),
    abilities: [afterTest('investigate', 'pass', takeDamage(1))],
  },
  {
    ...newVersion(osbornsGeneralStore, {
      code: codes.osbornsGeneralStore,
      shroud: 3,
      clues: 1,
      perInvestigator: true,
    }),
    abilities: [whenRevealed(gainResources(2))],
  },
  {
    ...newVersion(congregationalChurch, {
      code: codes.congregationalChurch,
      shroud: 1,
      clues: 1,
      perInvestigator: true,
    }),
    abilities: [whenRevealed(searchAndDraw({ code: core.kidnapped }), shuffleEncounterDeck())],
  },
  newVersion(houseInTheReeds, {
    code: codes.houseInTheReeds,
    shroud: 2,
    clues: 1,
    perInvestigator: true,
    restrictions: [
      { cannot: ['play'], what: 'cards', cards: { types: ['asset'] }, of: 'investigatorsHere' },
    ],
  }),
  {
    ...newVersion(schoolhouse, { code: codes.schoolhouse, shroud: 4, clues: 1 }),
    abilities: [
      afterDiscoveringClues(
        searchAndDraw({ code: core.servantOfManyMouths }),
        shuffleEncounterDeck(),
      ),
    ],
  },
  build.enemy({
    code: codes.hiredGun,
    name: 'Hired Gun',
    traits: ['Humanoid', 'Criminal', 'Syndicate'],
    quantity: 2,
    fight: 3,
    evade: 1,
    health: fixed(4),
    damage: 1,
    horror: 1,
    keywordGrants: [
      { gains: 'hunter', of: 'eachEnemy', traits: [trait('Criminal')] },
      { gains: 'peril', of: 'eachTreachery', codes: [DUNWICH_CODES.huntedDown] },
      { gains: 'surge', of: 'eachTreachery', codes: [DUNWICH_CODES.huntedDown] },
    ],
  }),
];

/**
 * Card data for Return to Blood on the Altar: Blood on the Altar's cards, the shared Return to sets
 * and the scenario's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToBloodOnTheAltarCards: CardDb = cardDbWith(bloodOnTheAltarCards, [
  ...returnToTheDunwichLegacyEncounterCardDefs,
  ...returnToBloodOnTheAltarCardDefs,
]);
