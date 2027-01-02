import {
  changeFloodLevel,
  logSays,
  scenarioId,
  takeDamage,
  yourLocation,
  yourLocationIsFlooded,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { ifYouFailAfterTheTest, referenceCard, revealAnother } from '../reference_card';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import {
  FALCON_POINT,
  LIGHT_IN_THE_FOG_CODES,
  LIGHT_IN_THE_FOG_ENCOUNTER_SETS,
  LIGHTHOUSE_CELLS,
  TIDAL_TUNNELS,
} from './cards';
import { lightInTheFogResolutions } from './resolutions';

const codes = LIGHT_IN_THE_FOG_CODES;
const story = INNSMOUTH_STORY;

/** The translation keys of the scenario's by-hand setup steps. */
const setupTexts = 'scenario.aLightInTheFog.setup';

/**
 * "If the idol was brought to the lighthouse: Search the collection for the Waveworn Idol and set
 * it aside, out of play", and the same for the mantle and the headdress: player cards, which the
 * players set aside for the Stairwell's [fast] ability.
 */
const relics: readonly SetupStep[] = (
  [
    ['idol', story.theIdolWasBroughtToTheLighthouse],
    ['mantle', story.theMantleWasBroughtToTheLighthouse],
    ['headdress', story.theHeaddressWasBroughtToTheLighthouse],
  ] as const
).map(([relic, key]) => ({
  kind: 'when',
  condition: logSays(key),
  then: [{ kind: 'byHand', textKey: `${setupTexts}.${relic}` }],
}));

/**
 * "If the investigators reached Falcon Point after sunrise: Place 1 doom on Agenda 1", and 1 more
 * "if the tide has grown stronger".
 */
const doomOnAgendaOne: readonly SetupStep[] = [
  story.reachedFalconPointAfterSunrise,
  story.theTideHasGrownStronger,
].map((key) => ({
  kind: 'when',
  condition: logSays(key),
  then: [{ kind: 'placeTokens', target: codes.fogOnTheBay, token: 'doom', amount: 1 }],
}));

/** The tablet's "If you fail this test and your location is flooded, take `damage` damage." */
const tabletDamage = (damage: number) => ({
  value: -3,
  effects: [
    {
      timing: 'failed' as const,
      condition: yourLocationIsFlooded('any'),
      effects: [takeDamage(damage)],
    },
  ],
});

/**
 * A Light in the Fog, The Innsmouth Conspiracy's sixth scenario, set up as the campaign guide
 * describes: the white, black, blue, yellow and red keys set aside face up, the purple and green
 * face down; the Gatehouse, Cliffside, Stairwell and Cottage on one row with the Lantern Room
 * above the Stairwell (`LIGHTHOUSE_CELLS`), everyone at the Gatehouse; the Lighthouse Basement,
 * the two lower Grottos, the nine Tidal Tunnels left once the Underground Rivers are removed,
 * Holding Cells, Oceiros Marsh, Worth His Salt and Taken Captive set aside; the Relics the
 * investigators brought, the doom for a late arrival or a stronger tide, and the encounter deck.
 * Locations flood (`floods`). The campaign's chaos bag is the Pit of Despair's. The elder thing's
 * movement and the Hard/Expert cultist's horror when the location can't rise are by hand.
 */
export const aLightInTheFog: ScenarioDefinition = {
  id: scenarioId('a-light-in-the-fog'),
  chaosBag: thePitOfDespair.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('aLightInTheFog', {
    easyStandard: {
      skull: { value: -1, revealsAnother: revealAnother(yourLocationIsFlooded('any')) },
      cultist: {
        value: -2,
        effects: [ifYouFailAfterTheTest(changeFloodLevel('increase', yourLocation()))],
      },
      tablet: tabletDamage(1),
      elderThing: -4,
    },
    hardExpert: {
      skull: { value: -2, revealsAnother: revealAnother(yourLocationIsFlooded('any')) },
      cultist: {
        value: -2,
        effects: [ifYouFailAfterTheTest(changeFloodLevel('increase', yourLocation()))],
      },
      tablet: tabletDamage(2),
      elderThing: -4,
    },
  }),
  agendaDeck: [
    codes.fogOnTheBay,
    codes.unchangingAsTheSea,
    codes.theTideRises,
    codes.terrorAtFalconPoint,
  ],
  actDeck: [codes.theLighthouse, codes.findingThePath, codes.worshippersOfTheDeep],
  floods: true,
  setup: [
    { kind: 'setAsideKeys', keys: ['white', 'black', 'blue', 'yellow', 'red'] },
    { kind: 'setAsideKeys', keys: ['purple', 'green'], faceDown: true },
    {
      kind: 'addMap',
      mapId: FALCON_POINT,
      name: 'Falcon Point',
      locations: [
        { code: codes.lanternRoom, at: LIGHTHOUSE_CELLS.lanternRoom },
        { code: codes.falconPointGatehouse, at: LIGHTHOUSE_CELLS.gatehouse },
        { code: codes.falconPointCliffside, at: LIGHTHOUSE_CELLS.cliffside },
        { code: codes.lighthouseStairwell, at: LIGHTHOUSE_CELLS.stairwell },
        { code: codes.lighthouseKeepersCottage, at: LIGHTHOUSE_CELLS.cottage },
      ],
    },
    { kind: 'moveInvestigators', to: codes.falconPointGatehouse },
    {
      kind: 'setAside',
      codes: [
        codes.upperDepths,
        codes.lowerDepths,
        codes.finalDepths,
        ...TIDAL_TUNNELS,
        codes.holdingCells,
        codes.oceirosMarsh,
        codes.worthHisSalt,
        codes.worthHisSalt,
        codes.takenCaptive,
        codes.takenCaptive,
      ],
    },
    ...relics,
    ...doomOnAgendaOne,
    { kind: 'buildEncounterDeck', sets: [...LIGHT_IN_THE_FOG_ENCOUNTER_SETS] },
  ],
  resolutions: lightInTheFogResolutions,
};
