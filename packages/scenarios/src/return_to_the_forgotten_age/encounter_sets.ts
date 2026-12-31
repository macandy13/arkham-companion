import {
  afterAttacking,
  afterDrawingThis,
  atEndOfPhase,
  discardSelf,
  drawEachCopyFrom,
  eachEnemy,
  eachInPlay,
  thisLocation,
  placeDoomOn,
  placeDoomOnSelf,
  placeDoomEvenly,
  forEachPoint,
  ifThereAre,
  searchForChosenAndDraw,
  shuffleEncounterDeck,
  shuffleAssetIntoDeck,
  tokensOn,
  trait,
  whenEntersPlay,
  afterASuccessfulExplorationFromItsLocation,
  attachTo,
  eachInZone,
  loseActions,
  move,
  nearestLocation,
  not,
  plusDifficultyPer,
  setAside,
  skillTest,
  statOf,
  takeDamage,
  thereAre,
  vengeancePoints,
  victoryDisplay,
  whenRevealed,
  you,
  type AbilityCondition,
  afterDiscoveringClues,
  afterTest,
  cardCode,
  decisionId,
  discardAtRandom,
  encounterSetCode,
  explorationDeck,
  fixed,
  self,
  shuffleEncounterTopInto,
  youMustEither,
  type CardStats,
  type EncounterSetCode,
  afterTestEnds,
  afterExploringFromHere,
  takeHorror,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import {
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_SETS,
  becomePoisoned,
  youArePoisoned,
} from '../the_forgotten_age/encounter_sets';
import { mayHave, mayLack, notCarried } from '../the_forgotten_age/supply_checks';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { MIDNIGHT_MASKS_SETS } from '../the_midnight_masks/cards';

/**
 * ArkhamDB encounter set codes of the Return to The Forgotten Age box's sets that several of its
 * scenarios gather: the Return to the Rainforest's four [[Jungle]] locations, and the Doomed
 * Expedition, the Temporal Hunters, Venomous Hate and the Cult of Pnakotus, which replace the
 * Expedition, Temporal Flux, Yig's Venom and the Core Set's Dark Cult.
 */
export const RETURN_TO_THE_FORGOTTEN_AGE_SETS = {
  returnToTheRainforest: encounterSetCode('return_to_the_rainforest'),
  doomedExpedition: encounterSetCode('doomed_expedition'),
  temporalHunters: encounterSetCode('temporal_hunters'),
  venomousHate: encounterSetCode('venomous_hate'),
  cultOfPnakotus: encounterSetCode('cult_of_pnakotus'),
} as const;

/** ArkhamDB card codes of the shared Return to cards that setups name. */
export const RETURN_TO_THE_FORGOTTEN_AGE_CODES = {
  riversideTemple: cardCode('53067'),
  waterfall: cardCode('53068'),
  trailOfTheDead: cardCode('53069'),
  cloudForest: cardCode('53070'),
  brotherhoodAcolyte: cardCode('53071'),
  stolenMind: cardCode('53072'),
  fromAnotherTime: cardCode('53073'),
  resentfulWilds: cardCode('53074'),
  bestLaidPlans: cardCode('53075'),
  mergingTimelines: cardCode('53076'),
  tindalosAlpha: cardCode('53077'),
  vengefulSerpent: cardCode('53078'),
  serpentGuardian: cardCode('53079'),
  wrathOfYig: cardCode('53080'),
} as const;

/** Ids of the choices the shared Return to cards ask. */
export const RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS = {
  riversideTemple: decisionId('theForgottenAge.riversideTemple'),
  waterfall: decisionId('theForgottenAge.waterfall'),
  trailOfTheDead: decisionId('theForgottenAge.trailOfTheDead'),
  bestLaidPlans: decisionId('theForgottenAge.bestLaidPlans'),
  mergingTimelines: decisionId('theForgottenAge.mergingTimelines'),
  wrathOfYig: decisionId('theForgottenAge.wrathOfYig'),
} as const;

/**
 * The Forgotten Age's sets each Return to scenario gathers a new set for instead, as the Return
 * to scenario cards and the ArkhamCards guides list them: the Doomed Expedition for the Expedition,
 * the Temporal Hunters for Temporal Flux, Venomous Hate for Yig's Venom and the Cult of Pnakotus for
 * the Dark Cult.
 */
export const RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS: ReadonlyMap<
  EncounterSetCode,
  EncounterSetCode
> = new Map([
  [FORGOTTEN_AGE_SETS.expedition, RETURN_TO_THE_FORGOTTEN_AGE_SETS.doomedExpedition],
  [FORGOTTEN_AGE_SETS.flux, RETURN_TO_THE_FORGOTTEN_AGE_SETS.temporalHunters],
  [FORGOTTEN_AGE_SETS.venom, RETURN_TO_THE_FORGOTTEN_AGE_SETS.venomousHate],
  [MIDNIGHT_MASKS_SETS.darkCult, RETURN_TO_THE_FORGOTTEN_AGE_SETS.cultOfPnakotus],
]);

const sets = RETURN_TO_THE_FORGOTTEN_AGE_SETS;
/**
 * The Rainforest's [[Jungle]] locations that the new ones pair with in a Return to exploration
 * deck, each with the new one of the same symbol, of which the setup takes 1 at random: moon,
 * triangle, square and heart (Return to The Untamed Wilds and Heart of the Elders, Part 1).
 */
export const RAINFOREST_PAIRS = [
  [FORGOTTEN_AGE_CODES.ropeBridge, RETURN_TO_THE_FORGOTTEN_AGE_CODES.waterfall],
  [FORGOTTEN_AGE_CODES.serpentsHaven, RETURN_TO_THE_FORGOTTEN_AGE_CODES.trailOfTheDead],
  [FORGOTTEN_AGE_CODES.pathOfThorns, RETURN_TO_THE_FORGOTTEN_AGE_CODES.riversideTemple],
  [FORGOTTEN_AGE_CODES.circuitousTrail, RETURN_TO_THE_FORGOTTEN_AGE_CODES.cloudForest],
] as const;

const codes = RETURN_TO_THE_FORGOTTEN_AGE_CODES;
const build = setBuilders(sets.returnToTheRainforest);
const jungle = ['Jungle'];
const riversideTempleKey = 'scenario.theForgottenAge.riversideTemple';

/**
 * Riverside Temple's "After any number of clues are discovered from Riverside Temple: Check your
 * supplies. If no investigator at Riverside Temple has chalk, shuffle an equal number of cards from
 * the top of the encounter deck into the exploration deck."
 */
const shufflesACardPerClue = afterDiscoveringClues(
  youMustEither(
    RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.riversideTemple,
    `${riversideTempleKey}.prompt`,
    [
      {
        id: 'chalk',
        label: `${riversideTempleKey}.chalk`,
        when: mayHave(FORGOTTEN_AGE_SUPPLIES.chalk, { at: self() }),
        effects: [],
      },
      {
        id: 'none',
        label: `${riversideTempleKey}.none`,
        when: mayLack(FORGOTTEN_AGE_SUPPLIES.chalk, { at: self() }),
        effects: shuffleEncounterTopInto(explorationDeck, 'cluesDiscovered'),
      },
    ],
  ),
);

const trailOfTheDeadKey = 'scenario.theForgottenAge.trailOfTheDead';

/**
 * Trail of the Dead's "Check your supplies. If no investigator at Trail of the Dead has binoculars,
 * take 1 horror.", read at the Trail also once an exploration took its explorer away from it.
 */
const horrorWithoutBinoculars = youMustEither(
  RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.trailOfTheDead,
  `${trailOfTheDeadKey}.prompt`,
  [
    {
      id: 'binoculars',
      label: `${trailOfTheDeadKey}.binoculars`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES.binoculars, { at: self() }),
      effects: [],
    },
    {
      id: 'none',
      label: `${trailOfTheDeadKey}.none`,
      when: mayLack(FORGOTTEN_AGE_SUPPLIES.binoculars, { at: self() }),
      effects: [takeHorror(1)],
    },
  ],
);

const bestLaidPlansKey = 'scenario.theForgottenAge.bestLaidPlans';
const wrathOfYigKey = 'scenario.theForgottenAge.wrathOfYig';
const mergingTimelinesKey = 'scenario.theForgottenAge.mergingTimelines';

/** From Another Time's "[[Cultist]] enemies in play". */
const cultist = { trait: trait('Cultist') };

/**
 * Merging Timelines: "Discard the top 5 cards of your deck. For each card in your hand that matches
 * one of the cards (by title), discard that card from your hand and lose 1 action. Shuffle each
 * weakness discarded by this effect into your deck." The app holds no player cards, so the question
 * names those steps and asks how many cards left the hand, for the actions.
 */
const discardMatchingCards = youMustEither(
  RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.mergingTimelines,
  `${mergingTimelinesKey}.prompt`,
  [
    { id: 'none', label: `${mergingTimelinesKey}.none`, effects: [] },
    ...([1, 2, 3, 4, 5] as const).map((matching) => ({
      id: `matching${matching}`,
      label: `${mergingTimelinesKey}.matching${matching}`,
      effects: [loseActions(matching)],
    })),
  ],
);

/** "While there are 3 or more vengeance points in the victory display" (Serpent Guardian). */
const threeVengeancePoints: AbilityCondition = {
  kind: 'valueOf',
  value: vengeancePoints(),
  min: 3,
};

/** A Poisoned can enter the drawer's threat area: one is set aside and they are not poisoned yet. */
const canBePoisoned: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    not(youArePoisoned),
    thereAre(eachInZone(setAside, { code: FORGOTTEN_AGE_CODES.poisoned }), { min: 1 }),
  ],
};

/**
 * The shared Return to sets' cards as printed, entered by hand from ArkhamDB, the connection
 * symbols read from the card pictures: each new [[Jungle]] location has the symbol and connections
 * of the Rainforest location it pairs with in the exploration deck (Riverside Temple with Path of
 * Thorns, Waterfall with Rope Bridge, Trail of the Dead with Serpent's Haven, Cloud Forest with
 * Circuitous Trail). Merging Timelines' steps with the drawer's own deck and hand are theirs to do.
 */
export const returnToTheForgottenAgeEncounterCardDefs: readonly CardStats[] = [
  build.location({
    code: codes.riversideTemple,
    name: 'Riverside Temple',
    singleSided: true,
    traits: ['Ancient', 'Jungle'],
    shroud: 1,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['circle', 'diamond', 'triangle', 'tilde'],
    abilities: [shufflesACardPerClue],
  }),
  build.location({
    code: codes.waterfall,
    name: 'Waterfall',
    singleSided: true,
    traits: jungle,
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'moon',
    connectsTo: ['circle', 'diamond', 'heart', 't'],
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        whileInvestigating: true,
        by: -3,
        while: mayHave(FORGOTTEN_AGE_SUPPLIES.rope, { at: self() }),
        optional: {
          id: RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.waterfall,
          prompt: 'scenario.theForgottenAge.waterfall.prompt',
          use: 'scenario.theForgottenAge.waterfall.rope',
          decline: 'scenario.theForgottenAge.waterfall.none',
        },
      },
    ],
    abilities: [afterTest('investigate', 'fail', discardAtRandom(1))],
  }),
  build.location({
    code: codes.trailOfTheDead,
    name: 'Trail of the Dead',
    singleSided: true,
    traits: jungle,
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['tilde', 'square', 'diamond', 'hourglass'],
    // "After you investigate or explore while at Trail of the Dead", whatever the outcome.
    abilities: [
      afterTestEnds('investigate', 'pass', horrorWithoutBinoculars),
      afterTestEnds('investigate', 'fail', horrorWithoutBinoculars),
      afterExploringFromHere(horrorWithoutBinoculars),
    ],
  }),
  build.location({
    code: codes.cloudForest,
    name: 'Cloud Forest',
    singleSided: true,
    traits: jungle,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'heart',
    connectsTo: ['hourglass', 'diamond', 'moon', 't'],
    restrictions: [
      {
        cannot: 'dealtDamage',
        of: 'enemiesHere',
        while: notCarried(FORGOTTEN_AGE_SUPPLIES.torches, { at: self() }),
      },
    ],
  }),
  build.treachery({
    code: codes.resentfulWilds,
    name: 'Resentful Wilds',
    set: sets.doomedExpedition,
    traits: ['Hazard'],
    quantity: 2,
    vengeance: 1,
    // "without a copy of Resentful Wilds attached" is the limit of one per location.
    limit: 'onePerLocation',
    abilities: [
      whenRevealed(takeHorror(1), attachTo(nearestLocation())),
      afterASuccessfulExplorationFromItsLocation(move(self(), victoryDisplay)),
    ],
  }),
  build.treachery({
    code: codes.bestLaidPlans,
    name: 'Best-Laid Plans',
    set: sets.doomedExpedition,
    traits: ['Blunder'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(
          RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.bestLaidPlans,
          `${bestLaidPlansKey}.prompt`,
          [
            {
              id: 'actions',
              label: `${bestLaidPlansKey}.actions`,
              // With no action left it would change nothing, so the drawer must shuffle.
              when: { kind: 'valueOf', value: statOf(you(), 'remainingActions'), min: 1 },
              effects: [loseActions(2)],
            },
            {
              id: 'shuffle',
              label: `${bestLaidPlansKey}.shuffle`,
              effects: shuffleEncounterTopInto(explorationDeck, 1),
            },
          ],
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.mergingTimelines,
    name: 'Merging Timelines',
    set: sets.temporalHunters,
    traits: ['Hex'],
    quantity: 3,
    abilities: [whenRevealed(discardMatchingCards)],
  }),
  build.enemy({
    code: codes.tindalosAlpha,
    name: 'Tindalos Alpha',
    set: sets.temporalHunters,
    traits: ['Monster', 'Extradimensional', 'Tindalos'],
    fight: 4,
    evade: 4,
    health: fixed(3),
    damage: 1,
    horror: 1,
    quantity: 2,
    keywords: [{ name: 'alert' }, { name: 'retaliate' }],
    abilities: [
      afterAttacking(shuffleAssetIntoDeck({ movingTokens: true }), discardSelf()),
      atEndOfPhase('enemy', discardSelf()),
    ],
  }),
  build.enemy({
    code: codes.vengefulSerpent,
    name: 'Vengeful Serpent',
    set: sets.venomousHate,
    traits: ['Humanoid', 'Monster', 'Serpent'],
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 1,
    // Vengeance 0 sends a defeated copy to the victory display without adding to Yig's Fury.
    vengeance: 0,
    quantity: 3,
    keywords: [{ name: 'hunter' }],
    abilities: [afterDrawingThis(drawEachCopyFrom(victoryDisplay, codes.vengefulSerpent))],
  }),
  build.enemy({
    code: codes.serpentGuardian,
    name: 'Serpent Guardian',
    set: sets.venomousHate,
    traits: ['Construct', 'Serpent'],
    fight: 4,
    evade: 1,
    health: fixed(5),
    damage: 2,
    horror: 0,
    keywords: [spawn('Nearest location with at least 1 clue'), { name: 'aloof' }],
    modifiers: [
      {
        value: 'shroud',
        of: 'itsLocation',
        by: 2,
        while: thereAre(eachInPlay({ itself: true, unengaged: true }), { min: 1 }),
      },
    ],
    keywordGrants: [
      { loses: 'aloof', of: 'self', while: threeVengeancePoints },
      { gains: 'hunter', of: 'self', while: threeVengeancePoints },
    ],
  }),
  build.treachery({
    code: codes.wrathOfYig,
    name: 'Wrath of Yig',
    set: sets.venomousHate,
    traits: ['Power'],
    quantity: 1,
    abilities: [
      whenRevealed(
        skillTest('willpower', 2, {
          difficultyChanges: [plusDifficultyPer(vengeancePoints())],
          onFail: [
            // Exactly one of the two can happen, so nobody is asked.
            youMustEither(
              RETURN_TO_THE_FORGOTTEN_AGE_DECISIONS.wrathOfYig,
              `${wrathOfYigKey}.prompt`,
              [
                {
                  id: 'poisoned',
                  label: `${wrathOfYigKey}.poisoned`,
                  when: canBePoisoned,
                  effects: becomePoisoned(),
                },
                {
                  id: 'damage',
                  label: `${wrathOfYigKey}.damage`,
                  when: not(canBePoisoned),
                  effects: [takeDamage(2)],
                },
              ],
            ),
          ],
        }),
      ),
    ],
  }),
  build.enemy({
    code: codes.brotherhoodAcolyte,
    name: 'Brotherhood Acolyte',
    set: sets.cultOfPnakotus,
    traits: ['Humanoid', 'Cultist'],
    fight: 3,
    evade: 1,
    health: fixed(1),
    damage: 0,
    horror: 1,
    quantity: 3,
    keywords: [spawn('Location with the most Cultist enemies'), { name: 'aloof' }],
    abilities: [
      whenEntersPlay(
        placeDoomOn(eachEnemy({ trait: trait('Cultist'), at: thisLocation(), except: self() }), 1),
      ),
    ],
  }),
  build.enemy({
    code: codes.stolenMind,
    name: 'Stolen Mind',
    set: sets.cultOfPnakotus,
    traits: ['Humanoid', 'Cultist'],
    fight: 1,
    evade: 3,
    health: fixed(4),
    damage: 2,
    horror: 0,
    keywords: [spawn('Any empty location'), { name: 'retaliate' }],
    modifiers: [{ value: 'fight', of: 'self', by: { per: tokensOn(self(), 'doom'), by: 1 } }],
    abilities: [atEndOfPhase('mythos', placeDoomOnSelf(1))],
  }),
  build.treachery({
    code: codes.fromAnotherTime,
    name: 'From Another Time',
    set: sets.cultOfPnakotus,
    traits: ['Scheme'],
    quantity: 2,
    abilities: [
      ifThereAre(
        eachEnemy(cultist),
        { min: 1 },
        whenRevealed(
          skillTest('intellect', 4, { onFail: [forEachPoint(placeDoomEvenly(1, cultist))] }),
        ),
      ),
      ifThereAre(
        eachEnemy(cultist),
        { max: 0 },
        whenRevealed(
          skillTest('intellect', 4, {
            onFail: [
              searchForChosenAndDraw({ ...cultist, typeCode: 'enemy' }),
              shuffleEncounterDeck(),
            ],
          }),
        ),
      ),
    ],
  }),
];
