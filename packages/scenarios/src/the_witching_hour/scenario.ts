import { cardCode, mapId, scenarioId, type ScenarioDefinition } from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import {
  ARKHAM_WOODS,
  WITCH_HAUNTED_WOODS,
  WITCHING_HOUR_CODES,
  WITCHING_HOUR_SETS,
} from './cards';
import { witchingHourResolutions } from './resolutions';

const codes = WITCHING_HOUR_CODES;
const sets = WITCHING_HOUR_SETS;

/**
 * The woods south of Arkham, the scenario's only map. It starts empty: setup deals the
 * Witch-Haunted Woods in front of the investigators (`dealInFront`), which the screen draws in
 * each one's lane, and the Witches' Circle comes into play in the middle, in front of no one.
 */
export const WITCHING_HOUR_WOODS = mapId('witching_hour_woods');

/** The Agents of Azathoth and of Shub-Niggurath, set aside for act 1's back, one entry per copy. */
const agents = [
  codes.piperOfAzathoth,
  codes.daemonicPiping,
  codes.daemonicPiping,
  codes.daemonicPiping,
  cardCode('01179'),
  cardCode('01180'),
  cardCode('01180'),
  cardCode('01180'),
];

/**
 * The Witching Hour, The Circle Undone's first scenario, set up as the campaign guide describes:
 * five of the seven Witch-Haunted Woods dealt in front of the investigators in player order, each
 * investigator at a random one of their own ("Lost and Separated"), the Arkham Woods, Anette
 * Mason, the Witches' Circle and both Agents sets aside, and an encounter deck of the scenario's
 * own sets with Ancient Evils and Striking Fear. The lead investigator's choice of fate before it
 * is the campaign's interlude after the prologue (`chooseYourFate`). The acts' backs (more Woods
 * and Agents, the Witches' Circle and Anette Mason) are played by hand with Put into play, in
 * front of an investigator or in the middle; the bag is the campaign's.
 */
export const theWitchingHour: ScenarioDefinition = {
  id: scenarioId('the-witching-hour'),
  // The campaign's bag, which the prologue plays with too.
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('theWitchingHour', {
    easyStandard: { skull: -1, tablet: -1, elderThing: -3 },
    hardExpert: { skull: -2, tablet: -2, elderThing: -4 },
  }),
  agendaDeck: [codes.temperance, codes.theNightHowls],
  actDeck: [
    codes.lostInTheWoods,
    codes.witchHauntings,
    codes.pathsIntoTwilight,
    codes.aCircleUnbroken,
  ],
  setup: [
    { kind: 'addMap', mapId: WITCHING_HOUR_WOODS, name: 'The Woods', locations: [] },
    { kind: 'dealInFront', mapId: WITCHING_HOUR_WOODS, codes: WITCH_HAUNTED_WOODS, count: 5 },
    {
      kind: 'setAside',
      codes: [...ARKHAM_WOODS, codes.anetteMason, codes.witchesCircle, ...agents],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.theWitchingHour,
        sets.anettesCoven,
        sets.cityOfSins,
        sets.witchcraft,
        sets.ancientEvils,
        sets.strikingFear,
      ],
    },
  ],
  resolutions: witchingHourResolutions,
};
