import {
  eachEnemy,
  eachInPlay,
  eachInZone,
  encounterDiscard,
  explorationDeck,
  fixed,
  move,
  nearestEnemy,
  placeDoomOn,
  trait,
  GRID_CELLS_PER_CARD,
  scenarioDeck,
  scenarioId,
  yourLocation,
  type CountedToken,
  type EncounterSetCode,
  type ScenarioDefinition,
  type SetupStep,
  logSays,
  byHand,
} from '@arkham/engine';
import { asRevealed, ifYouFail, referenceCard, unlessYouPassBy } from '../reference_card';
import {
  becomePoisoned,
  FORGOTTEN_AGE_CODES,
  youArePoisoned,
} from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { NKAI, SHATTERED_AEONS_CODES, SHATTERED_AEONS_SETS, SHATTERED_LOCATIONS } from './cards';
import { shatteredAeonsResolutions } from './resolutions';

const codes = SHATTERED_AEONS_CODES;
const sets = SHATTERED_AEONS_SETS;
const story = FORGOTTEN_AGE_STORY;
const setupKey = 'scenario.shatteredAeons.setup';

const byHandStep = (textKey: string): SetupStep => byHand(`${setupKey}.${textKey}`);

const gather = (...extra: EncounterSetCode[]): SetupStep => ({
  kind: 'buildEncounterDeck',
  sets: [sets.shatteredAeons, sets.pnakoticBrotherhood, sets.flux, sets.ancientEvils, ...extra],
});

/**
 * The sets the chaos bag adds: with more cultist tokens than tablet tokens the Dark Cult, with more
 * tablet tokens Agents of Yig, with as many of each both.
 */
const encounterDeck: SetupStep = {
  kind: 'when',
  condition: { kind: 'chaosBag', token: 'cultist', moreThan: 'tablet' },
  then: [gather(sets.darkCult)],
  otherwise: [
    {
      kind: 'when',
      condition: { kind: 'chaosBag', token: 'tablet', moreThan: 'cultist' },
      then: [gather(sets.agentsOfYig)],
      otherwise: [gather(sets.darkCult, sets.agentsOfYig)],
    },
  ],
};

/**
 * "For every 10 tally marks under 'Yig's Fury,' place the top card of the lead investigator's deck
 * in the victory display, facedown", each with Vengeance 1: by hand, as the app keeps no decks.
 */
const vengeanceFromTheLeadsDeck: SetupStep = {
  kind: 'when',
  condition: { kind: 'story', story: { kind: 'atLeastCount', key: story.yigsFury, count: 10 } },
  then: [byHandStep('vengeance')],
};

/**
 * "-2 (-4 instead if the Relic of Ages is at your location)", or -3 and -5 on Hard and Expert. The
 * app sees the encounter copy, Unleash the Timestream, wherever it is in play: attached to your
 * location or controlled by an investigator there. A relic from a player's deck, which the
 * investigators found or swapped in for Repossess the Past, it can't see: the players read -4 (or
 * -5) for it by hand, as the token's text says, when they confirm the test.
 */
function relicHere(otherwise: number, withRelic: number): CountedToken {
  return {
    kind: 'when',
    condition: {
      kind: 'countOf',
      of: eachInPlay({ at: yourLocation(), name: 'Relic of Ages' }),
      min: 1,
    },
    then: withRelic,
    otherwise,
  };
}

/**
 * "Shuffle the topmost [[Hex]] treachery in the encounter discard pile into the exploration deck"
 * of the elder thing.
 */
const topmostHexExplored = move(
  eachInZone(encounterDiscard, { typeCode: 'treachery', trait: trait('Hex'), first: fixed(1) }),
  scenarioDeck(explorationDeck),
  'shuffled',
);

const cultist = { trait: trait('Cultist') };

/**
 * Shattered Aeons, The Forgotten Age's finale, set up as the campaign guide describes: the Nexus
 * of N'kai in the middle of an empty map with everyone there; Ichtaca (Scion of Yig), Alejandro
 * Vela (Or, Is He?), Formless Spawn, the Relic of Ages (Unleash the Timestream), A Pocket in Time,
 * the two other act 4 cards and the six [[Shattered]] locations set aside; the exploration deck of
 * the three [[Otherworld]] locations, Wracked by Time, Between Worlds and Ancient Evils; the
 * encounter deck by the bag (`encounterDeck`). By hand: 2 fewer cards in each opening hand when
 * the braziers remain unlit, and the lead's cards with vengeance from Yig's Fury
 * (`vengeanceFromTheLeadsDeck`). Standalone the bag is The Forgotten Age's campaign setup bag, as
 * no standalone setup is printed for this scenario (FAQ 1.34). The guide's setup names no Poisoned
 * weakness, but the reference card's tablet reads who is poisoned and its Hard and Expert side
 * puts "a set-aside Poisoned weakness" into play, so the four of them wait set aside too (our
 * reading), and whoever brings one in their deck, which the app doesn't track, moves a copy into
 * their threat area by hand.
 */
export const shatteredAeons: ScenarioDefinition = {
  id: scenarioId('shattered-aeons'),
  chaosBag: theUntamedWilds.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('shatteredAeons', {
    easyStandard: {
      skull: relicHere(-2, -4),
      cultist: { value: -2, effects: [unlessYouPassBy(1, placeDoomOn(nearestEnemy(cultist), 1))] },
      tablet: { value: -2, failsWhile: youArePoisoned },
      elderThing: { value: -2, effects: [ifYouFail(topmostHexExplored)] },
    },
    hardExpert: {
      skull: relicHere(-3, -5),
      cultist: { value: -3, effects: [unlessYouPassBy(1, placeDoomOn(eachEnemy(cultist), 1))] },
      tablet: {
        value: -3,
        failsWhile: youArePoisoned,
        effects: [ifYouFail(...becomePoisoned())],
      },
      elderThing: { value: -3, effects: [asRevealed([topmostHexExplored])] },
    },
  }),
  agendaDeck: [codes.threadsOfTime, codes.pendulousThreads, codes.snappedThreads],
  actDeck: [
    codes.worldsBeyond,
    codes.searchForTheBrotherhood,
    codes.theYithianRelic,
    codes.mendTheShatter,
  ],
  scenarioDecks: [explorationDeck],
  setup: [
    {
      kind: 'when',
      condition: logSays(story.braziersRemainUnlit),
      then: [byHandStep('twoFewerCards')],
    },
    {
      kind: 'addMap',
      mapId: NKAI,
      name: "N'kai",
      locations: [
        {
          code: codes.nexusOfNKai,
          at: { column: 2 * GRID_CELLS_PER_CARD, row: 2 * GRID_CELLS_PER_CARD },
        },
      ],
    },
    { kind: 'moveInvestigators', to: codes.nexusOfNKai },
    {
      kind: 'setAside',
      codes: [
        codes.ichtaca,
        codes.alejandroVela,
        codes.formlessSpawn,
        codes.relicOfAgesUnleashTheTimestream,
        codes.aPocketInTime,
        codes.paradiseLost,
        codes.timelock,
        ...SHATTERED_LOCATIONS,
        FORGOTTEN_AGE_CODES.poisoned,
        FORGOTTEN_AGE_CODES.poisoned,
        FORGOTTEN_AGE_CODES.poisoned,
        FORGOTTEN_AGE_CODES.poisoned,
      ],
    },
    {
      kind: 'scenarioDeck',
      deck: explorationDeck,
      codes: [
        codes.yuggoth,
        codes.shoresOfRLyeh,
        codes.cityOfTheUnseen,
        codes.wrackedByTime,
        codes.betweenWorlds,
        codes.ancientEvils,
      ],
    },
    { kind: 'shuffle', zone: scenarioDeck(explorationDeck) },
    vengeanceFromTheLeadsDeck,
    byHandStep('poisoned'),
    encounterDeck,
  ],
  resolutions: shatteredAeonsResolutions,
};
