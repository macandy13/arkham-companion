import {
  thereAre,
  takeDamageAndHorror,
  takeDamage,
  takeHorror,
  eachEnemy,
  mapId,
  cardCode,
  scenarioId,
  trait,
  yourLocation,
  type CountedToken,
  type ScenarioDefinition,
} from '@arkham/engine';
import {
  asRevealed,
  ifYouFail,
  ifYouFailAfterTheTest,
  referenceCard,
  revealAnother,
  searchForEnemyAndDraw,
} from '../reference_card';
import { GATHERING_CODES, GATHERING_SETS } from './cards';
import { theGatheringResolutions } from './resolutions';

const codes = GATHERING_CODES;
const sets = GATHERING_SETS;

/**
 * The skull token on Easy/Standard: -X, where X is the number of Ghoul enemies at the testing
 * investigator's location (engaged ones included, since they are at that location too).
 */
const ghoulsAtYourLocation: CountedToken = {
  kind: 'minusX',
  x: { kind: 'count', of: eachEnemy({ trait: trait('Ghoul'), at: yourLocation() }) },
};

/** The tablet token's "If there is a [[Ghoul]] enemy at your location". */
const aGhoulAtYourLocation = thereAre(eachEnemy({ trait: trait('Ghoul'), at: yourLocation() }), {
  min: 1,
});

/**
 * The Gathering (Core Set, 2016, scenario I of Night of the Zealot), set up as
 * the campaign guide describes: the Study is the only location in play, the
 * other locations, the Ghoul Priest and Lita Chantler are set aside, and the
 * rest of the six encounter sets is shuffled into the encounter deck. Card
 * data is hand-entered (`theGatheringCardDefs`, checked against ArkhamDB by
 * `arkhamdb_check.test.ts`); it is also the shared test scenario for the
 * generic rules. Every reverse side and act 3's objective are abilities on
 * their card data; agenda 1's is the lead's choice (`leadDecides`). Pass the whole
 * definition as `EngineContext.scenario`, so the engine gets `reference` and
 * `modifiers` (the skull's "-X") for skill test suggestions. The reference
 * card's modifiers are hand-entered from the 2016 Core Set card as known
 * (Easy/Standard: skull -X, cultist -1, tablet -2; Hard/Expert: skull -2,
 * cultist reveals another token, tablet -4), not checked against a source.
 */
export const theGathering: ScenarioDefinition = {
  id: scenarioId('the-gathering'),
  // Number tokens, then symbol tokens: easier to check against the guide than one token per line.
  // prettier-ignore
  chaosBag: {
    easy: [
      '+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2',
      'skull', 'skull', 'cultist', 'tablet', 'autoFail', 'elderSign',
    ],
    standard: [
      '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
      'skull', 'skull', 'cultist', 'tablet', 'autoFail', 'elderSign',
    ],
    hard: [
      '0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
      'skull', 'skull', 'cultist', 'tablet', 'autoFail', 'elderSign',
    ],
    expert: [
      '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8',
      'skull', 'skull', 'cultist', 'tablet', 'autoFail', 'elderSign',
    ],
  },
  referenceCode: cardCode('01104'),
  reference: referenceCard('theGathering', {
    easyStandard: {
      skull: ghoulsAtYourLocation,
      cultist: { value: -1, effects: [ifYouFail(takeHorror(1))] },
      tablet: { value: -2, effects: [asRevealed([takeDamage(1)], aGhoulAtYourLocation)] },
    },
    hardExpert: {
      skull: {
        value: -2,
        effects: [ifYouFailAfterTheTest(...searchForEnemyAndDraw(trait('Ghoul')))],
      },
      cultist: {
        value: null,
        effects: [ifYouFail(takeHorror(2))],
        revealsAnother: revealAnother(),
      },
      tablet: {
        value: -4,
        effects: [
          asRevealed([takeDamageAndHorror({ damage: 1, horror: 1 })], aGhoulAtYourLocation),
        ],
      },
    },
  }),
  agendaDeck: [codes.whatsGoingOn, codes.riseOfTheGhouls, codes.theyreGettingOut],
  actDeck: [codes.trapped, codes.theBarrier, codes.whatHaveYouDone],
  setup: [
    {
      kind: 'addMap',
      mapId: mapId('study'),
      name: 'Study',
      locations: [{ code: codes.study, at: { column: 0, row: 0 } }],
    },
    {
      kind: 'setAside',
      codes: [
        codes.hallway,
        codes.attic,
        codes.cellar,
        codes.parlor,
        codes.ghoulPriest,
        codes.litaChantler,
      ],
    },
    { kind: 'moveInvestigators', to: codes.study },
    { kind: 'buildEncounterDeck', sets: Object.values(sets) },
  ],
  resolutions: theGatheringResolutions,
};
