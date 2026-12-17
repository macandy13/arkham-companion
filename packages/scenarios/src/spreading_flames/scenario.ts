import {
  cardCode,
  scenarioId,
  type ScenarioDefinition,
  type CountedToken,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { CAMPUS, CAMPUS_CELLS, SPREADING_FLAMES_CODES, SPREADING_FLAMES_SETS } from './cards';
import { spreadingFlamesResolutions } from './resolutions';

const codes = SPREADING_FLAMES_CODES;

/** The skull token's "-X": X is the current act's number, `plus` more. */
function actNumber(plus: number): CountedToken {
  return { kind: 'minusX', x: { kind: 'actNumber' }, plus };
}

/**
 * Spreading Flames (Core Set, 2026, scenario I of Brethren of Ash), set up as the campaign guide
 * describes: Your Friend's Room is the only location in play and every investigator starts there;
 * the other campus locations, Dr. Henry Armitage, the Servant of Flame and all five copies of
 * Fire! are set aside, and the rest of the nine encounter sets is shuffled into the encounter
 * deck. The acts put the campus into play (`spreadingFlamesCardDefs`). Chaos bags and the
 * reference card (12105) are entered by hand from the ArkhamCards campaign guide and ArkhamDB;
 * the tablet's "reveal another token" and damage and the elder thing's Fire! draw are done by
 * hand.
 */
export const spreadingFlames: ScenarioDefinition = {
  id: scenarioId('spreading-flames'),
  // Number tokens, then symbol tokens: easier to check against the guide than one token per line.
  // prettier-ignore
  chaosBag: {
    easy: [
      '+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
    standard: [
      '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
    hard: [
      '0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
    expert: [
      '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
  },
  referenceCode: cardCode('12105'),
  reference: referenceCard('spreadingFlames', {
    easyStandard: { skull: actNumber(0), tablet: -1, elderThing: -3 },
    hardExpert: { skull: actNumber(1), tablet: -2, elderThing: -4 },
  }),
  agendaDeck: [codes.pastCurfew, codes.litUp, codes.wildFlames],
  actDeck: [
    codes.whereTheresSmoke,
    codes.escapeTheDorms,
    codes.searchingForDrArmitage,
    codes.blazeOfGlory,
  ],
  setup: [
    {
      kind: 'addMap',
      mapId: CAMPUS,
      name: 'Campus',
      locations: [{ code: codes.yourFriendsRoom, at: CAMPUS_CELLS.yourFriendsRoom }],
    },
    {
      kind: 'setAside',
      codes: [
        codes.dormitories,
        codes.miskatonicQuad,
        codes.scienceHall,
        codes.warrenObservatory,
        codes.orneLibrary,
        codes.drHenryArmitage,
        codes.servantOfFlame,
        ...Array<typeof codes.fire>(5).fill(codes.fire),
      ],
    },
    { kind: 'moveInvestigators', to: codes.yourFriendsRoom },
    { kind: 'buildEncounterDeck', sets: Object.values(SPREADING_FLAMES_SETS) },
  ],
  resolutions: spreadingFlamesResolutions,
};
