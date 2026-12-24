import {
  eachEnemy,
  GRID_CELLS_PER_CARD,
  mapId,
  scenarioId,
  tokensOn,
  trait,
  type AddMapStep,
  type CardCode,
  type ChaosToken,
  type CountedToken,
  type Difficulty,
  type SetupCondition,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { MIDNIGHT_MASKS_CODES } from '../the_midnight_masks/cards';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { THREADS_OF_FATE_CODES, THREADS_OF_FATE_SETS } from './cards';
import { threadsOfFateResolutions } from './resolutions';

const codes = THREADS_OF_FATE_CODES;
const arkhamCodes = MIDNIGHT_MASKS_CODES;
const sets = THREADS_OF_FATE_SETS;
const story = FORGOTTEN_AGE_STORY;

/** Arkham, as Threads of Fate lays it out. */
export const THREADS_OF_FATE_MAP = mapId('arkham');

/**
 * The guide lays Arkham out in half-card steps: five locations along the top, Miskatonic
 * University and Rivertown below, each between two of them. A half step is two grid cells, so
 * the top row has a third of a card between its locations.
 */
const halfStep = 2;
const below = GRID_CELLS_PER_CARD;

/**
 * Arkham's seven locations. The Diner and the Shoppe have no symbol of their own, only Easttown's
 * moon and Northside's T at their foot, so the symbols connect them one way, to Easttown and
 * Northside; the way back is their text ("Easttown is connected to Velma's Diner", "Northside is
 * connected to Curiositie Shoppe"), which the map declares.
 */
const arkham: AddMapStep = {
  kind: 'addMap',
  mapId: THREADS_OF_FATE_MAP,
  name: 'Arkham',
  locations: [
    { code: codes.curiositieShoppe, at: { column: 0, row: 0 } },
    { code: arkhamCodes.northside, at: { column: 2 * halfStep, row: 0 } },
    { code: arkhamCodes.downtownFirstBank, at: { column: 4 * halfStep, row: 0 } },
    { code: arkhamCodes.easttown, at: { column: 6 * halfStep, row: 0 } },
    { code: codes.velmasDiner, at: { column: 8 * halfStep, row: 0 } },
    { code: arkhamCodes.miskatonicUniversity, at: { column: 3 * halfStep, row: below } },
    { code: arkhamCodes.rivertown, at: { column: 5 * halfStep, row: below } },
  ],
  connections: [
    { from: arkhamCodes.easttown, to: codes.velmasDiner },
    { from: arkhamCodes.northside, to: codes.curiositieShoppe },
  ],
};

const yes = { kind: 'flag', value: true } as const;
const setupKey = 'scenario.threadsOfFate.setup';

/** Whether the log holds no record `key` yet. */
function lacks(key: string): SetupCondition {
  return { kind: 'story', story: { kind: 'flag', key, value: false } };
}

/**
 * Who has the relic, asked only when the log can't tell (a standalone game: "Either (choose one):
 * The investigators gave custody of the relic to Alejandro / to Harlan Earnstone"). The answer is
 * only for this setup's later steps, as a campaign's log already holds it.
 */
const relicCustody: SetupStep = {
  kind: 'when',
  condition: lacks(story.gaveRelicToHarlan),
  then: [
    {
      kind: 'when',
      condition: lacks(story.gaveRelicToAlejandro),
      then: [
        {
          kind: 'when',
          condition: lacks(story.alejandroRecoveredTheRelic),
          then: [
            {
              kind: 'choose',
              key: `${setupKey}.relic`,
              options: [
                {
                  key: `${setupKey}.relicWithAlejandro`,
                  steps: [
                    {
                      kind: 'record',
                      key: story.gaveRelicToAlejandro,
                      value: yes,
                      lasts: 'scenario',
                    },
                  ],
                },
                {
                  key: `${setupKey}.relicWithHarlan`,
                  steps: [
                    { kind: 'record', key: story.gaveRelicToHarlan, value: yes, lasts: 'scenario' },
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
 * "We should be wary of them" (Intro 6, read when the relic is with Harlan and Ichtaca left):
 * every cultist and tablet token leaves the bag for 1 elder thing, and the log records that the
 * investigators forge their own path. Standalone, the bag stays as it is.
 */
const ownPath: SetupStep = {
  kind: 'when',
  condition: { kind: 'story', story: { kind: 'flag', key: story.gaveRelicToHarlan, value: true } },
  then: [
    {
      kind: 'choose',
      key: `${setupKey}.ownPath`,
      options: [
        {
          key: `${setupKey}.beWary`,
          steps: [
            { kind: 'removeChaosTokens', tokens: ['cultist', 'tablet'], lasts: 'campaign' },
            { kind: 'addChaosTokens', tokens: ['elderThing'], lasts: 'campaign' },
            { kind: 'record', key: story.forgingOwnPath, value: yes },
          ],
        },
        { key: `${setupKey}.listenAfterAll`, steps: [] },
      ],
    },
  ],
};

/**
 * The lead investigator's question to Ichtaca (Intro 1–3): stopping her, they listen to her tale
 * and a cultist token joins the bag for the campaign (Intro 4); letting her go, she leaves
 * without them (Intro 5), which may lead to forging their own path. Both are "remember that"
 * records, read by this setup's "e/f" act deck alone.
 */
const ichtacaQuestion: SetupStep = {
  kind: 'choose',
  key: `${setupKey}.ichtaca`,
  options: [
    {
      key: `${setupKey}.stopHer`,
      steps: [
        { kind: 'record', key: story.listenedToIchtaca, value: yes, lasts: 'scenario' },
        { kind: 'addChaosTokens', tokens: ['cultist'], lasts: 'campaign' },
      ],
    },
    {
      key: `${setupKey}.letHerGo`,
      steps: [
        { kind: 'record', key: story.ichtacaLeftWithoutYou, value: yes, lasts: 'scenario' },
        ownPath,
      ],
    },
  ],
};

/** Puts `replacement` in place of the act `code` in whichever act deck holds it. */
function replace(code: CardCode, replacement: CardCode): SetupStep {
  return { kind: 'replaceDeckCard', code, with: replacement };
}

/**
 * The "a/b" act deck's versions, by whom the investigators gave the relic: with Harlan, Harlan Is
 * in Danger! and one Harlan's Curse at random; otherwise The Relic Is Missing! and one At the
 * Exhibit at random. Each act 2 leads to its own act 3 (its reverse side or Elite version says
 * "Advance to Act 3a – …"), so the deck holds that act 3 only and advances in order. The cards an
 * act's reverse side brings into play wait set aside.
 */
const relicActDeck: SetupStep = {
  kind: 'when',
  condition: { kind: 'story', story: { kind: 'flag', key: story.gaveRelicToHarlan, value: true } },
  then: [
    replace(codes.theRelicIsMissing, codes.harlanIsInDanger),
    { kind: 'setAside', codes: [codes.harlanEarnstone] },
    {
      kind: 'oneAtRandom',
      options: [
        [replace(codes.atTheExhibitTownHall, codes.harlansCurseSafekeeping)],
        [
          replace(codes.atTheExhibitTownHall, codes.harlansCurseCursed),
          replace(codes.findTheRelic, codes.recoverTheRelic),
          { kind: 'setAside', codes: [codes.cursedHarlanEarnstone] },
        ],
      ],
    },
  ],
  otherwise: [
    { kind: 'setAside', codes: [codes.eztliExhibit] },
    {
      kind: 'oneAtRandom',
      options: [
        [],
        [
          replace(codes.atTheExhibitTownHall, codes.atTheExhibitCultist),
          replace(codes.findTheRelic, codes.recoverTheRelic),
        ],
      ],
    },
  ],
};

/**
 * The "c/d" act deck's versions, by the investigators' choice: going to the police (Missing
 * Persons and one At the Station at random) or searching for Alejandro alone (Search for
 * Alejandro and one Friends in High Places at random).
 */
const alejandroActDeck: SetupStep = {
  kind: 'choose',
  key: 'scenario.threadsOfFate.setup.alejandro',
  options: [
    {
      key: 'scenario.threadsOfFate.setup.goToThePolice',
      steps: [
        replace(codes.searchForAlejandro, codes.missingPersons),
        { kind: 'setAside', codes: [codes.arkhamPoliceStation] },
        {
          kind: 'oneAtRandom',
          options: [
            [
              replace(codes.friendsInHighPlacesTownHall, codes.atTheStationNightgaunt),
              replace(codes.alejandrosPrison, codes.alejandrosPlight),
            ],
            [
              replace(codes.friendsInHighPlacesTownHall, codes.atTheStationTrainTracks),
              { kind: 'setAside', codes: [codes.trainTracks] },
            ],
          ],
        },
      ],
    },
    {
      key: 'scenario.threadsOfFate.setup.searchAlone',
      steps: [
        { kind: 'setAside', codes: [codes.henryDeveau] },
        {
          kind: 'oneAtRandom',
          options: [
            [],
            [
              replace(codes.friendsInHighPlacesTownHall, codes.friendsInHighPlacesConspirator),
              replace(codes.alejandrosPrison, codes.alejandrosPlight),
              { kind: 'setAside', codes: [codes.conspiratorHenryDeveau] },
            ],
          ],
        },
      ],
    },
  ],
};

/**
 * The "e/f" act deck's versions, by whether the investigators listened to Ichtaca's tale (The
 * Guardian's Inquiry and one Strange Relics at random) or she left without them (Trial of the
 * Huntress and one The Cave of Darkness at random).
 */
const ichtacaActDeck: SetupStep = {
  kind: 'when',
  condition: {
    kind: 'story',
    story: { kind: 'flag', key: story.listenedToIchtaca, value: true },
  },
  then: [
    replace(codes.trialOfTheHuntress, codes.theGuardiansInquiry),
    { kind: 'setAside', codes: [codes.mariaDeSilva] },
    {
      kind: 'oneAtRandom',
      options: [
        [
          replace(codes.theCaveOfDarknessPrey, codes.strangeRelicsConspirator),
          { kind: 'setAside', codes: [codes.conspiratorMariaDeSilva] },
        ],
        [
          replace(codes.theCaveOfDarknessPrey, codes.strangeRelicsDestinations),
          replace(codes.theBrotherhoodIsRevealed, codes.strangeOccurrences),
        ],
      ],
    },
  ],
  otherwise: [
    { kind: 'setAside', codes: [codes.blackCave] },
    {
      kind: 'oneAtRandom',
      options: [
        [],
        [
          replace(codes.theCaveOfDarknessPrey, codes.theCaveOfDarknessTunnels),
          replace(codes.theBrotherhoodIsRevealed, codes.strangeOccurrences),
        ],
      ],
    },
  ],
};

/** "-X. X is the highest number of doom on a [[Cultist]] enemy" (Easy/Standard). */
const mostDoomOnACultist: CountedToken = {
  kind: 'minusX',
  x: { kind: 'highest', of: tokensOn(eachEnemy({ trait: trait('Cultist') }), 'doom') },
};

/**
 * The standalone chaos bag, The Untamed Wilds' with the cultist and tablet tokens the campaign
 * has added by now: the guide prints the Standard one only ("+1, 0, 0, 0, -1, -2, -2, -3, -5,
 * skull, skull, cultist, tablet, elder thing, auto-fail, elder sign").
 */
const wildsBag = theUntamedWilds.chaosBag;
const standaloneBag: Record<Difficulty, readonly ChaosToken[]> = {
  easy: [...wildsBag.easy, 'cultist', 'tablet'],
  standard: [...wildsBag.standard, 'cultist', 'tablet'],
  hard: [...wildsBag.hard, 'cultist', 'tablet'],
  expert: [...wildsBag.expert, 'cultist', 'tablet'],
};

/**
 * Threads of Fate, The Forgotten Age's third scenario, set up as the campaign guide describes:
 * its introduction's questions first (who has the relic when the log can't tell, Ichtaca, their
 * own path), then Arkham's seven locations, everyone in Rivertown, three act decks played side by side ("Three
 * Acts, Three Threads"), each built from the log or the players' choice (`relicActDeck`,
 * `alejandroActDeck`, `ichtacaActDeck`), the Town Hall, Ichtaca, the Expedition Journal, Alejandro
 * Vela and the Relic of Ages set aside, and an encounter deck of the scenario's sets with The
 * Midnight Masks' False Lead and Hunting Shadow. By hand: taking Alejandro Vela and the Relic of
 * Ages out of the decks they are in, and everything its cards' doc comments list. The tokens'
 * effects beyond their values are played from the reference card.
 */
export const threadsOfFate: ScenarioDefinition = {
  id: scenarioId('threads-of-fate'),
  chaosBag: standaloneBag,
  referenceCode: codes.reference,
  reference: referenceCard('threadsOfFate', {
    easyStandard: { skull: mostDoomOnACultist, cultist: -2, tablet: -2, elderThing: -2 },
    hardExpert: {
      skull: { kind: 'minusX', x: { kind: 'doomInPlay' } },
      cultist: -2,
      tablet: -2,
      elderThing: -3,
    },
  }),
  agendaDeck: [codes.threeFates, codes.behindTheCurtain, codes.hiddenEntanglements],
  actDeck: [codes.theRelicIsMissing, codes.atTheExhibitTownHall, codes.findTheRelic],
  furtherActDecks: [
    [codes.searchForAlejandro, codes.friendsInHighPlacesTownHall, codes.alejandrosPrison],
    [codes.trialOfTheHuntress, codes.theCaveOfDarknessPrey, codes.theBrotherhoodIsRevealed],
  ],
  setup: [
    relicCustody,
    ichtacaQuestion,
    arkham,
    { kind: 'moveInvestigators', to: arkhamCodes.rivertown },
    relicActDeck,
    alejandroActDeck,
    ichtacaActDeck,
    {
      kind: 'setAside',
      codes: [
        codes.townHall,
        codes.ichtaca,
        codes.expeditionJournal,
        codes.alejandroVela,
        codes.relicOfAges,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.threadsOfFate,
        sets.pnakoticBrotherhood,
        sets.theMidnightMasks,
        sets.lockedDoors,
        sets.nightgaunts,
        sets.darkCult,
      ],
      // Of The Midnight Masks' own set only its 5 treacheries: False Lead and Hunting Shadow. The
      // Elite versions of the Bystanders are act cards' reverse sides, never encounter cards.
      exclude: [
        arkhamCodes.theMaskedHunter,
        codes.cursedHarlanEarnstone,
        codes.conspiratorHenryDeveau,
        codes.conspiratorMariaDeSilva,
      ],
    },
    { kind: 'byHand', textKey: 'scenario.threadsOfFate.setup.fromTheDecks' },
  ],
  resolutions: threadsOfFateResolutions,
};
