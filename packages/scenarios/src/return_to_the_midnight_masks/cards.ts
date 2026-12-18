import {
  afterEnemyDefeatedHere,
  anEnemy,
  atEndOfPhase,
  attachTo,
  atStage,
  cardCode,
  cardDbWith,
  cardImagePath,
  checkDoomThreshold,
  encounterSetCode,
  ifThereAre,
  eachEnemy,
  eachInvestigator,
  farthestEnemy,
  fixed,
  forEachPoint,
  gainClues,
  host,
  decisionId,
  eachInPlay,
  ifCondition,
  locationWith,
  move,
  moveEnemyTowards,
  moveTo,
  nearestEnemy,
  moveTokens,
  nearestToIt,
  not,
  parleyAction,
  placeDoomOn,
  placeDoomOnAgenda,
  placeDoomOnSelf,
  removeDoomFrom,
  placeYourClues,
  resignAction,
  searchAndDraw,
  self,
  shuffleEncounterDeck,
  skillTest,
  statOf,
  takeHorror,
  thisLocation,
  trait,
  victoryDisplay,
  whenEntersPlay,
  whenRevealed,
  you,
  youMustEither,
  type AbilityCondition,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { decisionTextKey, prey, setBuilders, spawn } from '../card_builders';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCards } from '../the_midnight_masks/cards';

/**
 * ArkhamDB encounter set codes of Return to the Midnight Masks (Return to the Night of the Zealot,
 * 2017): the scenario's own set, the three new Cultists, and the Devourer's Cult, which replaces the
 * Core Set's Dark Cult, with the Core Set's sets it keeps.
 */
export const RETURN_TO_THE_MIDNIGHT_MASKS_SETS = {
  theMidnightMasks: MIDNIGHT_MASKS_SETS.theMidnightMasks,
  returnToTheMidnightMasks: encounterSetCode('return_to_the_midnight_masks'),
  returnCult: encounterSetCode('return_cult'),
  theDevourersCult: encounterSetCode('the_devourers_cult'),
  nightgaunts: MIDNIGHT_MASKS_SETS.nightgaunts,
  lockedDoors: MIDNIGHT_MASKS_SETS.lockedDoors,
} as const;

/** ArkhamDB card codes of the Return to cards the scenario definition refers to by name. */
export const RETURN_TO_THE_MIDNIGHT_MASKS_CODES = {
  predatorOrPrey: cardCode('50026a'),
  narogath: cardCode('50026b'),
  easttown: cardCode('50027'),
  northside: cardCode('50028'),
  miskatonicUniversity: cardCode('50029'),
  rivertown: cardCode('50030'),
  jeremiahPierce: cardCode('50044'),
  billyCooper: cardCode('50045'),
  almaHill: cardCode('50046'),
  discipleOfTheDevourer: cardCode('50041'),
} as const;

/**
 * Id of the Disciple of the Devourer's "you must either place 1 doom on it or place 1 of your clues
 * on its location" while the current agenda is agenda 1.
 */
const DISCIPLE_DECISION = decisionId('returnToTheMidnightMasks.discipleOfTheDevourer');
const disciple = decisionTextKey(DISCIPLE_DECISION);
/** Id of Rivertown's question: how many [willpower] icons the discarded card has. */
const RIVERTOWN_DECISION = decisionId('returnToTheMidnightMasks.rivertown');
const rivertownText = decisionTextKey(RIVERTOWN_DECISION);
/**
 * The [willpower] icons a player card can have (4 on Say Your Prayers, the most); the players
 * say how many the card they discarded has, as the game doesn't know their hands.
 */
const WILLPOWER_ICON_COUNTS = [1, 2, 3, 4] as const;
/** "Place 1 of your clues on its location": from the spawner onto the Disciple's location. */
const placeYourCluesHere = placeYourClues(1, you(), thisLocation());
/** The spawner has a clue to place: "either" offers only what they can do (RR "Must"). */
const ifYouHaveAClue: AbilityCondition = { kind: 'valueOf', value: statOf(you(), 'clue'), min: 1 };

const sets = RETURN_TO_THE_MIDNIGHT_MASKS_SETS;
const build = setBuilders(sets.returnToTheMidnightMasks);
const arkham = ['Arkham'];
const cultist = ['Humanoid', 'Cultist'];
/** Where the Corpse-Taker heads at the end of each enemy phase. */
const rivertownOrMainPath = ['Rivertown', 'Main Path'];
/** "If Corpse-Taker is already at Rivertown or Main Path": that location is where it is. */
const atRivertownOrMainPath = eachInPlay({
  typeCode: 'location',
  name: rivertownOrMainPath,
  at: thisLocation(),
});
/** "Each investigator with 2 or more clues" (Masked Horrors). */
const withTwoClues = { token: 'clue', min: 2 } as const;

/**
 * Hand-entered card data for Return to the Midnight Masks' own cards and the Devourer's Cult, keyed
 * by the real ArkhamDB codes: names, traits, keywords, connection symbols (read from the cards'
 * pictures, the same as the Core Set's versions) and values, no card text.
 *
 * Left to the players for now (#583): Easttown's tokens on an asset, and Alma Hill's 3 encounter
 * draws (drawn at once, RR "Drawing Cards").
 */
export const returnToTheMidnightMasksCardDefs: readonly CardStats[] = [
  {
    ...build.agenda({
      code: '50026a',
      name: 'Predator or Prey?',
      stage: 1,
      doom: 6,
      actions: [resignAction()],
    }),
    // Agenda 1's reverse side is Narôgath (50026b), not an agenda back of its own.
    backImageSrc: cardImagePath('/bundles/cards/50026b.png'),
  },
  build.enemy({
    code: '50026b',
    name: 'Narôgath',
    traits: ['Humanoid', 'Monster', 'Cultist', 'Elite'],
    fight: 3,
    evade: 3,
    // "+3 health per investigator" on a printed 4.
    health: { fixed: 4, perInvestigator: 3 },
    damage: 1,
    horror: 2,
    victory: 2,
    unique: true,
    keywords: [
      spawn('Engaged with prey'),
      prey('Nearest to another Cultist enemy'),
      { name: 'hunter' },
    ],
    restrictions: [
      {
        cannot: ['parley'],
        what: 'actions',
        with: { typeCode: 'enemy', trait: trait('Cultist') },
        of: 'investigatorsHereOrConnecting',
        whileReady: true,
      },
    ],
  }),
  build.location({
    code: '50027',
    name: 'Easttown',
    symbol: 'moon',
    connectsTo: ['circle', 'triangle'],
    shroud: 4,
    cluesPerInvestigator: 2,
    traits: arkham,
    victory: 1,
  }),
  build.location({
    code: '50028',
    name: 'Northside',
    symbol: 't',
    connectsTo: ['diamond', 'triangle'],
    shroud: 2,
    cluesPerInvestigator: 1,
    traits: arkham,
    actions: [
      {
        effects: [moveTo(locationWith({ trait: trait('Arkham') }))],
        limit: { per: 'game' },
      },
    ],
  }),
  build.location({
    code: '50029',
    name: 'Miskatonic University',
    symbol: 'diamond',
    connectsTo: ['t', 'plus', 'circle', 'square'],
    shroud: 3,
    cluesPerInvestigator: 1,
    traits: arkham,
    actions: [
      {
        // "Take 2 horror:" is the cost; nothing can stop it, so it resolves first like one.
        effects: [takeHorror(2), gainClues(1)],
        limit: { per: 'game' },
      },
    ],
  }),
  build.location({
    code: '50030',
    name: 'Rivertown',
    symbol: 'circle',
    connectsTo: ['moon', 'diamond', 'square', 'tilde', 'hourglass'],
    shroud: 4,
    cluesPerInvestigator: 1,
    traits: [...arkham, 'Central'],
    actions: [
      {
        cost: { spend: 'handCards', amount: 1 },
        effects: [
          youMustEither(
            RIVERTOWN_DECISION,
            `${rivertownText}.prompt`,
            WILLPOWER_ICON_COUNTS.map((icons) => ({
              id: `icons${icons}`,
              label: `${rivertownText}.icons${icons}`,
              effects: [removeDoomFrom(anEnemy({ trait: trait('Cultist') }), icons)],
            })),
          ),
        ],
        limit: { per: 'game', group: true },
      },
    ],
  }),
  build.treachery({
    code: '50031',
    name: 'Masked Horrors',
    traits: ['Power', 'Scheme'],
    quantity: 2,
    abilities: [
      whenRevealed(takeHorror(2, eachInvestigator({ holding: withTwoClues }))),
      // Soaked horror is still dealt; horror player cards prevent entirely is the players' to undo.
      ifThereAre(
        eachInvestigator({ holding: withTwoClues }),
        { max: 0 },
        whenRevealed(placeDoomOnAgenda(1), checkDoomThreshold()),
      ),
    ],
  }),
  build.enemy({
    code: '50041',
    name: 'Disciple of the Devourer',
    set: sets.theDevourersCult,
    traits: cultist,
    fight: 3,
    evade: 1,
    health: fixed(1),
    damage: 1,
    horror: 0,
    quantity: 3,
    keywords: [spawn('Farthest empty location')],
    abilities: [
      ifCondition(
        atStage('agenda', [1]),
        whenEntersPlay(
          youMustEither(DISCIPLE_DECISION, `${disciple}.prompt`, [
            { id: 'doom', label: `${disciple}.doom`, effects: [placeDoomOnSelf(1)] },
            {
              id: 'clue',
              label: `${disciple}.clue`,
              when: ifYouHaveAClue,
              effects: [placeYourCluesHere],
            },
          ]),
        ),
      ),
      ifCondition(
        not(atStage('agenda', [1])),
        whenEntersPlay(placeDoomOnSelf(1), placeYourCluesHere),
      ),
    ],
  }),
  build.enemy({
    code: '50042',
    name: 'Corpse-Taker',
    set: sets.theDevourersCult,
    traits: ['Monster', 'Servitor', 'Cultist'],
    fight: 4,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 2,
    keywords: [spawn('Farthest empty location')],
    abilities: [
      atEndOfPhase('mythos', placeDoomOnSelf(1)),
      // Only one of the two is in play in any scenario (Rivertown in the Midnight Masks, Main
      // Path in the Devourer Below); with neither, it stays where it is.
      ifThereAre(
        atRivertownOrMainPath,
        { max: 0 },
        atEndOfPhase(
          'enemy',
          moveEnemyTowards(self(), nearestToIt({ name: rivertownOrMainPath }), { forced: true }),
        ),
      ),
      ifThereAre(
        atRivertownOrMainPath,
        { min: 1 },
        atEndOfPhase('enemy', moveTokens('doom', 'all', self())),
      ),
    ],
  }),
  build.treachery({
    code: '50043',
    name: 'Mask of Umôrdhoth',
    set: sets.theDevourersCult,
    traits: ['Item', 'Mask'],
    quantity: 2,
    abilities: [
      whenRevealed(attachTo(farthestEnemy({ trait: trait('Cultist') })), placeDoomOn(host(), 1)),
      // Read as the card is revealed: with no Cultist in play the attach above found nobody, and
      // the Cultist drawn here is then the only one in play.
      ifThereAre(
        eachEnemy({ trait: trait('Cultist') }),
        { max: 0 },
        whenRevealed(
          searchAndDraw({ trait: trait('Cultist'), typeCode: 'enemy' }),
          attachTo(nearestEnemy({ trait: trait('Cultist') })),
        ),
      ),
      whenRevealed(shuffleEncounterDeck()),
    ],
    modifiers: [{ value: 'health', of: 'host', by: 2 }],
    keywordGrants: [
      { gains: 'aloof', of: 'host', unique: false },
      { gains: 'retaliate', of: 'host', unique: true },
    ],
  }),
  build.enemy({
    code: '50044',
    name: 'Jeremiah Pierce',
    set: sets.returnCult,
    traits: cultist,
    fight: 4,
    evade: 4,
    health: fixed(3),
    damage: 1,
    horror: 1,
    victory: 1,
    unique: true,
    keywords: [spawn('Your House. Otherwise, Rivertown')],
    actions: [
      parleyAction({
        effects: [
          move(self(), victoryDisplay),
          skillTest('willpower', 4, {
            // "This can cause the current agenda to advance."
            onFail: [forEachPoint(placeDoomOnAgenda(1)), checkDoomThreshold()],
          }),
        ],
      }),
    ],
  }),
  build.enemy({
    code: '50045',
    name: 'Billy Cooper',
    set: sets.returnCult,
    traits: cultist,
    fight: 5,
    evade: 2,
    health: fixed(4),
    damage: 2,
    horror: 0,
    victory: 1,
    unique: true,
    keywords: [spawn('Easttown')],
    abilities: [afterEnemyDefeatedHere({ trait: trait('Monster') }, move(self(), victoryDisplay))],
  }),
  build.enemy({
    code: '50046',
    name: 'Alma Hill',
    set: sets.returnCult,
    traits: cultist,
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 0,
    horror: 2,
    victory: 1,
    unique: true,
    keywords: [spawn('Southside')],
    actions: [
      parleyAction({
        // Her 3 encounter cards are drawn at once (RR "Drawing Cards"), which the engine can't do
        // yet: the players draw them at the table.
        effects: [move(self(), victoryDisplay)],
      }),
    ],
  }),
];

/**
 * Card data for Return to the Midnight Masks: The Midnight Masks' (and through it The Gathering's)
 * and the Return to cards. Put it in the `EngineContext` to play it.
 */
export const returnToTheMidnightMasksCards: CardDb = cardDbWith(
  theMidnightMasksCards,
  returnToTheMidnightMasksCardDefs,
);
