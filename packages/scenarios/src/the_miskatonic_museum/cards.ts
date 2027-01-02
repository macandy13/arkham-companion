import {
  perInvestigator,
  putLocationIntoPlay,
  scenarioDeck,
  type CardAction,
  readyCard,
  engagesYou,
  enemyAttacks,
  eachInvestigator,
  yourLocation,
  not,
  gainSurge,
  plusDifficultyIf,
  youMustEither,
  discardTopOfDeck,
  direct,
  takeDamage,
  damageEachAsset,
  forEachCard,
  eachInZone,
  encounterDeck,
  encounterDiscard,
  setAside,
  spawnEnemyEngagedWith,
  thatCard,
  shuffleEncounterDeck,
  whenRevealed,
  skillTest,
  forEachPoint,
  loseActions,
  advanceAct,
  afterDiscoveringClues,
  atStage,
  cardCode,
  cardDbFrom,
  decisionId,
  defeatEachInvestigator,
  eachInPlay,
  encounterSetCode,
  endScenario,
  fixed,
  GRID_CELLS_PER_CARD,
  ifCondition,
  leadDecides,
  mapId,
  onlyCopy,
  placeDoomOn,
  resignAction,
  self,
  statOf,
  you,
  resolutionId,
  revealLocation,
  scenarioDeckName,
  scenarioId,
  thereAre,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  type CardDb,
  type CardStats,
  type GridCell,
} from '@arkham/engine';
import { decisionTextKey, picturesOf, setBuilders, type LocationOptions } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import { DUNWICH_SETS, dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';

/**
 * ArkhamDB encounter set codes of The Miskatonic Museum, The Dunwich Legacy's Scenario II: its own
 * set and the sets its setup gathers (Bad Luck, Sorcery, The Beyond, Chilling Cold from the Core
 * Set, Locked Doors from The Midnight Masks).
 */
export const MISKATONIC_MUSEUM_SETS = {
  theMiskatonicMuseum: encounterSetCode('the_miskatonic_museum'),
  badLuck: DUNWICH_SETS.badLuck,
  sorcery: DUNWICH_SETS.sorcery,
  theBeyond: DUNWICH_SETS.theBeyond,
  chillingCold: GATHERING_SETS.chillingCold,
  lockedDoors: MIDNIGHT_MASKS_SETS.lockedDoors,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const MISKATONIC_MUSEUM_CODES = {
  reference: cardCode('02118'),
  restrictedAccess: cardCode('02119'),
  shadowsDeepen: cardCode('02120'),
  inEveryShadow: cardCode('02121'),
  findingAWayInside: cardCode('02122'),
  /** Act 2a after the investigators spent clues to get in: Adam Lynch let them in. */
  nightAtTheMuseum: cardCode('02123'),
  /** Act 2a after they broke down the door to the Museum Halls. */
  breakingAndEntering: cardCode('02124'),
  searchingForTheTome: cardCode('02125'),
  museumEntrance: cardCode('02126'),
  museumHalls: cardCode('02127'),
  securityOffice: cardCode('02128'),
  /** The other version of the Security Office; setup picks one at random. */
  securityOfficeLookingAtExhibits: cardCode('02129'),
  administrationOffice: cardCode('02130'),
  /** The other version of the Administration Office; setup picks one at random. */
  administrationOfficeCardsInHand: cardCode('02131'),
  athabaskanExhibit: cardCode('02132'),
  medusaExhibit: cardCode('02133'),
  natureExhibit: cardCode('02134'),
  egyptianExhibit: cardCode('02135'),
  hallOfTheDead: cardCode('02136'),
  restrictedHall: cardCode('02137'),
  haroldWalsted: cardCode('02138'),
  adamLynch: cardCode('02139'),
  theNecronomicon: cardCode('02140'),
  huntingHorror: cardCode('02141'),
  shadowSpawned: cardCode('02142'),
  stalkedInTheDark: cardCode('02143'),
  passageIntoTheVeil: cardCode('02144'),
  ephemeralExhibits: cardCode('02145'),
  slitheringBehindYou: cardCode('02146'),
} as const;

/**
 * The Miskatonic Museum's resolutions as the campaign guide numbers them: R1 the investigators
 * destroyed the Necronomicon, R2 they kept it.
 */
export const MISKATONIC_MUSEUM_RESOLUTIONS = {
  destroyedTheNecronomicon: resolutionId('R1'),
  tookTheNecronomicon: resolutionId('R2'),
} as const;

/** The scenario's id. */
export const MISKATONIC_MUSEUM_ID = scenarioId('the-miskatonic-museum');

/** The museum, the scenario's map, which the Exhibit Halls join as they come into play. */
export const MUSEUM = mapId('museum');

/** The Exhibit deck, the six Exhibit Halls the Museum Halls put into play one at a time. */
export const EXHIBIT_DECK = scenarioDeckName('exhibits');

/** "The investigators must decide (choose one)" on act 3's reverse side. */
const THE_NECRONOMICON_DECISION = decisionId('theMiskatonicMuseum.theNecronomicon');

const codes = MISKATONIC_MUSEUM_CODES;
const sets = MISKATONIC_MUSEUM_SETS;
const resolutions = MISKATONIC_MUSEUM_RESOLUTIONS;
const build = setBuilders(sets.theMiskatonicMuseum);
const necronomicon = decisionTextKey(THE_NECRONOMICON_DECISION);

/** Id of Passage into the Veil's choice: discard 5 cards, or direct damage and damage to allies. */
export const PASSAGE_INTO_THE_VEIL_DECISION = decisionId('theMiskatonicMuseum.passageIntoTheVeil');
const passage = decisionTextKey(PASSAGE_INTO_THE_VEIL_DECISION);

/** Hunting Horror, the scenario's only copy. */
const huntingHorror = onlyCopy(codes.huntingHorror);
/** "If Hunting Horror is in play": at a location or engaged, not set aside in the void. */
const huntingHorrorInPlay = thereAre(eachInPlay({ code: codes.huntingHorror }), { min: 1 });
/** "If Hunting Horror is at your location", engaged with someone there or not. */
const huntingHorrorHere = thereAre(eachInPlay({ code: codes.huntingHorror, at: yourLocation() }), {
  min: 1,
});
const miskatonic = ['Miskatonic'];

const oneCard = GRID_CELLS_PER_CARD;

/**
 * Where each location stands, as the guide gives no layout: the Museum Entrance left of the Museum
 * Halls, the Security Office above them and the Administration Office below, so the players can
 * lay the Exhibit Halls out on the right.
 */
export const MUSEUM_CELLS = {
  museumEntrance: { column: 0, row: oneCard },
  museumHalls: { column: oneCard, row: oneCard },
  securityOffice: { column: oneCard, row: 0 },
  administrationOffice: { column: oneCard, row: 2 * oneCard },
} as const satisfies Readonly<Record<string, GridCell>>;

/** The Exhibit Halls, which the Museum Halls are connected to by their text. */
export const EXHIBIT_HALLS = [
  codes.athabaskanExhibit,
  codes.medusaExhibit,
  codes.natureExhibit,
  codes.egyptianExhibit,
  codes.hallOfTheDead,
  codes.restrictedHall,
] as const;

/**
 * An Exhibit Hall: its unrevealed side, the same on all six so the players can't tell which is the
 * Restricted Hall, prints an empty disc and the Museum Halls' square.
 */
function exhibitHall(
  options: Omit<
    LocationOptions,
    'set' | 'name' | 'traits' | 'unrevealedSymbol' | 'unrevealedConnectsTo'
  >,
): CardStats {
  return build.location({
    ...options,
    name: 'Exhibit Hall',
    traits: ['Miskatonic', 'Exhibit'],
    unrevealedSymbol: 'blank',
    unrevealedConnectsTo: ['square'],
  });
}

/**
 * Agenda 1's and 2's reverse side, first sentence: "If Hunting Horror is in play, add 1 doom to it."
 * The other sentence (search for it and spawn it in the Museum Halls) is by hand.
 */
const doomOnTheHuntingHorror = ifCondition(
  huntingHorrorInPlay,
  whenAdvanced(placeDoomOn(huntingHorror, 1)),
);

/**
 * The Museum Halls' "[action] Investigators in the Museum Halls spend 1 [per_investigator] clues, as
 * a group: Put the top card of the Exhibit deck into play, unrevealed." The players place it on the
 * map, as they lay the museum out; the Museum Halls connect to it by their text
 * (`ScenarioDefinition.connections`).
 */
const openTheNextExhibit: CardAction = {
  cost: { spend: 'groupClues', amount: perInvestigator(1), at: codes.museumHalls },
  effects: [
    forEachCard(
      eachInZone(scenarioDeck(EXHIBIT_DECK), { top: 1 }),
      ...putLocationIntoPlay(thatCard(), MUSEUM),
    ),
  ],
};

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures. Rules are printed values, keywords, the Museum Entrance's Resign and its
 * ban on gaining resources, the first Administration Office's and the Restricted Hall's bans on
 * investigating, the Museum Halls' barrier while unrevealed, agenda 1's and 2's doom on Hunting
 * Horror in play, the Museum Halls' clue spend that puts the next Exhibit Hall into play, agenda 3 defeating each investigator still in play with 1 physical trauma, act
 * 1's clues revealing the Museum Halls, the acts 2 advancing as an investigator enters the
 * Restricted Hall, act 3 advancing as its last clue is discovered and its reverse side's choice of
 * resolution. By hand, from the cards' details:
 * - the void: Hunting Horror leaving play waits set aside ("place it in the void"), and every
 *   search for it (the cultist token, agenda 1's and 2's reverse sides when it is not in play, the
 *   acts 2's reverse sides); the agendas' Shadow-spawned on it;
 * - act 1's door: the Museum Entrance's [action] that the unrevealed Museum Halls give, which, on a
 *   success, advances act 1 to Breaking and Entering (Advance to, from act 1's details) instead of
 *   Night at the Museum; Adam Lynch (act 1, clues spent) or Harold Walsted (Breaking and Entering)
 *   taken into an investigator's control;
 * - act 3's objective when the Restricted Hall's clues leave it another way than by an
 *   investigator discovering them;
 * - the locations' other texts, the second Administration Office's "while you have 4 or fewer
 *   cards in your hand" among them (the game holds no hands), Hunting Horror's forced abilities, Shadow-spawned, Harold's and Adam's
 *   texts.
 * The scenario's other treacheries run; Slithering Behind You searches the void, which is the
 * set-aside zone here.
 */
const theMiskatonicMuseumOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.restrictedAccess,
    name: 'Restricted Access',
    stage: 1,
    doom: 5,
    abilities: [doomOnTheHuntingHorror],
  }),
  build.agenda({
    code: codes.shadowsDeepen,
    name: 'Shadows Deepen',
    stage: 2,
    doom: 7,
    abilities: [doomOnTheHuntingHorror],
  }),
  build.agenda({
    code: codes.inEveryShadow,
    name: 'In Every Shadow',
    stage: 3,
    doom: 7,
    abilities: [whenAdvanced(defeatEachInvestigator({ trauma: 'physical' }))],
  }),
  build.act({
    code: codes.findingAWayInside,
    name: 'Finding A Way Inside',
    stage: 1,
    clues: 2,
    // Both of its reverse side's paths reveal the Museum Halls.
    abilities: [whenAdvanced(revealLocation(onlyCopy(codes.museumHalls)))],
  }),
  build.act({
    code: codes.nightAtTheMuseum,
    name: 'Night at the Museum',
    stage: 2,
    abilities: [whenAnInvestigatorEnters(codes.restrictedHall, advanceAct())],
  }),
  build.act({
    code: codes.breakingAndEntering,
    name: 'Breaking and Entering',
    stage: 2,
    abilities: [whenAnInvestigatorEnters(codes.restrictedHall, advanceAct())],
  }),
  build.act({
    code: codes.searchingForTheTome,
    name: 'Searching for the Tome',
    stage: 3,
    abilities: [
      whenAdvanced(
        leadDecides(THE_NECRONOMICON_DECISION, `${necronomicon}.prompt`, [
          {
            id: 'destroy',
            label: `${necronomicon}.destroy`,
            effects: [endScenario(resolutions.destroyedTheNecronomicon)],
          },
          {
            id: 'keep',
            label: `${necronomicon}.keep`,
            effects: [endScenario(resolutions.tookTheNecronomicon)],
          },
        ]),
      ),
    ],
  }),
  {
    ...build.location({
      code: codes.museumEntrance,
      name: 'Museum Entrance',
      traits: miskatonic,
      shroud: 3,
      cluesPerInvestigator: 0,
      symbol: 'circle',
      connectsTo: ['square'],
      actions: [resignAction()],
      restrictions: [{ cannot: ['gain'], what: 'resources', of: 'investigatorsHere' }],
    }),
    clues: fixed(2),
  },
  build.location({
    code: codes.museumHalls,
    name: 'Museum Halls',
    traits: miskatonic,
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'square',
    connectsTo: ['circle', 'diamond', 'triangle'],
    unrevealedConnectsTo: ['circle'],
    // The locked entrance on its unrevealed side: act 1 reveals it.
    restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }],
    actions: [openTheNextExhibit],
  }),
  build.location({
    code: codes.securityOffice,
    name: 'Security Office',
    traits: miskatonic,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'diamond',
    connectsTo: ['square'],
  }),
  build.location({
    code: codes.securityOfficeLookingAtExhibits,
    name: 'Security Office',
    traits: miskatonic,
    shroud: 3,
    cluesPerInvestigator: 2,
    symbol: 'diamond',
    connectsTo: ['square'],
  }),
  build.location({
    code: codes.administrationOffice,
    name: 'Administration Office',
    traits: miskatonic,
    shroud: 1,
    cluesPerInvestigator: 1,
    symbol: 'triangle',
    connectsTo: ['square'],
    restrictions: [
      {
        cannot: 'investigate',
        of: 'self',
        while: { kind: 'valueOf', value: statOf(you(), 'resource'), max: 4 },
      },
    ],
  }),
  build.location({
    code: codes.administrationOfficeCardsInHand,
    name: 'Administration Office',
    traits: miskatonic,
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 'triangle',
    connectsTo: ['square'],
  }),
  exhibitHall({
    code: codes.athabaskanExhibit,
    shroud: 1,
    cluesPerInvestigator: 0,
    symbol: 'plus',
    connectsTo: ['square'],
  }),
  exhibitHall({
    code: codes.medusaExhibit,
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 't',
    connectsTo: ['square', 'moon'],
  }),
  exhibitHall({
    code: codes.natureExhibit,
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'hourglass',
    connectsTo: ['square', 'tilde'],
  }),
  exhibitHall({
    code: codes.egyptianExhibit,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'moon',
    connectsTo: ['square', 't'],
  }),
  exhibitHall({
    code: codes.hallOfTheDead,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'tilde',
    connectsTo: ['square', 'hourglass'],
  }),
  exhibitHall({
    code: codes.restrictedHall,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'double_slash',
    connectsTo: ['square'],
    restrictions: [
      {
        cannot: 'investigate',
        of: 'self',
        while: thereAre(eachInPlay({ code: codes.huntingHorror, at: self() }), { min: 1 }),
      },
    ],
    // Act 3's objective, "If there are no clues remaining in the Exhibit Hall (Restricted Hall),
    // advance", as an investigator discovers its last clue.
    abilities: [
      ifCondition(
        {
          kind: 'allOf',
          conditions: [
            atStage('act', [3]),
            thereAre(
              eachInPlay({ code: codes.restrictedHall, holding: { token: 'clue', max: 0 } }),
              { min: 1 },
            ),
          ],
        },
        afterDiscoveringClues(advanceAct()),
      ),
    ],
  }),
  {
    code: codes.haroldWalsted,
    name: 'Harold Walsted',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Miskatonic')],
    // His printed sanity (1) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(1),
    encounterCode: sets.theMiskatonicMuseum,
    quantity: 1,
    ...picturesOf(codes.haroldWalsted, 'front'),
  },
  {
    code: codes.adamLynch,
    name: 'Adam Lynch',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Miskatonic')],
    // His printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(1),
    encounterCode: sets.theMiskatonicMuseum,
    quantity: 1,
    ...picturesOf(codes.adamLynch, 'front'),
  },
  {
    code: codes.theNecronomicon,
    name: 'The Necronomicon',
    typeCode: 'asset',
    traits: [trait('Item'), trait('Tome')],
    encounterCode: sets.theMiskatonicMuseum,
    quantity: 1,
    ...picturesOf(codes.theNecronomicon, 'front'),
  },
  build.enemy({
    code: codes.huntingHorror,
    name: 'Hunting Horror',
    traits: ['Monster', 'Elite'],
    fight: 2,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
  }),
  build.treachery({
    code: codes.shadowSpawned,
    name: 'Shadow-spawned',
    traits: ['Power'],
    quantity: 1,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.stalkedInTheDark,
    name: 'Stalked in the Dark',
    traits: ['Tactic'],
    quantity: 2,
    abilities: [
      ifCondition(
        huntingHorrorInPlay,
        whenRevealed(
          readyCard(huntingHorror),
          engagesYou(huntingHorror),
          enemyAttacks(huntingHorror, eachInvestigator({ at: yourLocation() })),
        ),
      ),
      ifCondition(not(huntingHorrorInPlay), whenRevealed(gainSurge())),
    ],
  }),
  build.treachery({
    code: codes.passageIntoTheVeil,
    name: 'Passage into the Veil',
    traits: ['Power'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          difficultyChanges: [plusDifficultyIf(huntingHorrorHere, 2)],
          onFail: [
            youMustEither(PASSAGE_INTO_THE_VEIL_DECISION, `${passage}.prompt`, [
              { id: 'discard', label: `${passage}.discard`, effects: [discardTopOfDeck(5)] },
              {
                id: 'damage',
                label: `${passage}.damage`,
                // Allies are player cards: the players deal their damage.
                effects: [direct(takeDamage(1)), damageEachAsset('damage', 1, trait('Ally'))],
              },
            ]),
          ],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.ephemeralExhibits,
    name: 'Ephemeral Exhibits',
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(skillTest('intellect', 3, { onFail: [forEachPoint(loseActions(1))] })),
    ],
  }),
  build.treachery({
    code: codes.slitheringBehindYou,
    name: 'Slithering Behind You',
    traits: [],
    quantity: 2,
    abilities: [
      ifCondition(huntingHorrorInPlay, whenRevealed(placeDoomOn(huntingHorror, 1))),
      ifCondition(
        not(huntingHorrorInPlay),
        whenRevealed(
          forEachCard(
            eachInZone([encounterDeck, encounterDiscard, setAside], {
              code: codes.huntingHorror,
              first: fixed(1),
            }),
            spawnEnemyEngagedWith(thatCard()),
          ),
        ),
      ),
      // "Shuffle the encounter deck" is its own sentence, so it shuffles with Hunting Horror in play
      // too, as Mask of Umôrdhoth's does.
      whenRevealed(shuffleEncounterDeck()),
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Dunwich sets, Chilling Cold as the Core
 * Set's scenarios play it and Locked Doors as The Midnight Masks does.
 */
export const theMiskatonicMuseumCardDefs: readonly CardStats[] = [
  ...theMiskatonicMuseumOwnCardDefs,
  ...dunwichEncounterCardDefs,
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.chillingCold),
  ...theMidnightMasksCardDefs.filter((card) => card.encounterCode === sets.lockedDoors),
];

/** Card data for The Miskatonic Museum; put it in the `EngineContext` to play it. */
export const theMiskatonicMuseumCards: CardDb = cardDbFrom(theMiskatonicMuseumCardDefs);
