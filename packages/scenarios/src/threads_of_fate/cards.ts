import {
  ifCondition,
  actDecksInPlay,
  amountOnceAndForEach,
  anEnemy,
  attachToLocation,
  attachToTheCurrentAgenda,
  discardSelf,
  gainSurge,
  host,
  howMany,
  plusDifficultyPer,
  takeDamageAndHorror,
  tokensOn,
  whenRevealed,
  investigatorNearestTo,
  itsLocation,
  playAreaOf,
  refillEncounterDeck,
  you,
  discardEncounterCardsUntil,
  discardEncounterTop,
  forEachInvestigator,
  forEachCard,
  eachInvestigator,
  cardMark,
  eachInPlay,
  remember,
  thereAre,
  atLocation,
  attachedTo,
  connectedToOneAnother,
  eachEnemy,
  encounterDeck,
  encounterDiscard,
  enemyFarthestFromAllInvestigators,
  healEnemy,
  locationFarthestFromAllInvestigators,
  onChosen,
  placeDoomOn,
  thatCard,
  drawnThisRound,
  yourLocation,
  victoryDisplay,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type Templated,
  type Zone,
  type RelativeCard,
  locationOf,
  outOfGame,
  spawnEnemyAt,
  perInvestigator,
  placeCluesOn,
  setAside,
  GRID_CELLS_PER_CARD,
  mapId,
  move,
  onlyCopy,
  putLocationIntoPlay,
  setAsideCopy,
  cardCode,
  cardDbFrom,
  cardImagePath,
  defeatEachInvestigator,
  encounterSetCode,
  eachInZone,
  endScenario,
  fixed,
  gainClues,
  ifThereAre,
  ifValue,
  placeDoomOnAgenda,
  resignAction,
  resolutionId,
  shuffleEncounterDeck,
  shuffleEncounterDiscard,
  trait,
  whenAdvanced,
  afterEntering,
  discardHandDownTo,
  whenTokensOn,
  removeTokens,
  searchDeck,
  drawCards,
  parleyAction,
  skillTest,
  placeCluesOnSelf,
  type ActionCost,
  type CardAction,
  type SkillName,
  type CardCode,
  type CardDb,
  type CardStats,
  type EncounterSetCode,
  type GridCell,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import {
  MIDNIGHT_MASKS_CODES,
  MIDNIGHT_MASKS_SETS,
  theMidnightMasksCardDefs,
} from '../the_midnight_masks/cards';
import {
  FORGOTTEN_AGE_SETS,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';
import { doomOfEztliCardDefs, DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { untamedWildsCardDefs, UNTAMED_WILDS_CODES } from '../the_untamed_wilds/cards';

/**
 * ArkhamDB encounter set codes of Threads of Fate, The Forgotten Age's third scenario: its own set,
 * the Pnakotic Brotherhood, and the Core Set's sets it gathers in Arkham.
 */
export const THREADS_OF_FATE_SETS = {
  threadsOfFate: encounterSetCode('threads_of_fate'),
  pnakoticBrotherhood: FORGOTTEN_AGE_SETS.pnakoticBrotherhood,
  theMidnightMasks: MIDNIGHT_MASKS_SETS.theMidnightMasks,
  darkCult: MIDNIGHT_MASKS_SETS.darkCult,
  nightgaunts: MIDNIGHT_MASKS_SETS.nightgaunts,
  lockedDoors: MIDNIGHT_MASKS_SETS.lockedDoors,
} as const;

/**
 * ArkhamDB card codes of the scenario's cards that its definition refers to by name. The act
 * cards whose reverse side is another card type (a location, a Bystander or an Elite enemy) end
 * in `a`; their reverse sides end in `b` and are cards of their own, set aside until the act
 * advances (like The Witching Hour's Witches' Circle).
 */
export const THREADS_OF_FATE_CODES = {
  reference: cardCode('04113'),
  theSecretMustBeKept: cardCode('04144'),
  nobodysHome: cardCode('04145'),
  conspiracyOfBlood: cardCode('04146'),
  threeFates: cardCode('04114'),
  behindTheCurtain: cardCode('04115'),
  hiddenEntanglements: cardCode('04116'),
  theRelicIsMissing: cardCode('04117a'),
  eztliExhibit: cardCode('04117b'),
  harlanIsInDanger: cardCode('04118a'),
  harlanEarnstone: cardCode('04118b'),
  atTheExhibitTownHall: cardCode('04119'),
  atTheExhibitCultist: cardCode('04120'),
  harlansCurseSafekeeping: cardCode('04121'),
  harlansCurseCursed: cardCode('04122'),
  cursedHarlanEarnstone: cardCode('04122b'),
  findTheRelic: cardCode('04123'),
  recoverTheRelic: cardCode('04124'),
  searchForAlejandro: cardCode('04125a'),
  henryDeveau: cardCode('04125b'),
  missingPersons: cardCode('04126a'),
  arkhamPoliceStation: cardCode('04126b'),
  atTheStationNightgaunt: cardCode('04127'),
  atTheStationTrainTracks: cardCode('04128a'),
  trainTracks: cardCode('04128b'),
  friendsInHighPlacesTownHall: cardCode('04129'),
  friendsInHighPlacesConspirator: cardCode('04130a'),
  conspiratorHenryDeveau: cardCode('04130b'),
  alejandrosPrison: cardCode('04131'),
  alejandrosPlight: cardCode('04132'),
  trialOfTheHuntress: cardCode('04133a'),
  blackCave: cardCode('04133b'),
  theGuardiansInquiry: cardCode('04134a'),
  mariaDeSilva: cardCode('04134b'),
  theCaveOfDarknessPrey: cardCode('04135'),
  theCaveOfDarknessTunnels: cardCode('04136'),
  strangeRelicsConspirator: cardCode('04137a'),
  conspiratorMariaDeSilva: cardCode('04137b'),
  strangeRelicsDestinations: cardCode('04138'),
  strangeOccurrences: cardCode('04139'),
  theBrotherhoodIsRevealed: cardCode('04140'),
  velmasDiner: cardCode('04141'),
  curiositieShoppe: cardCode('04142'),
  townHall: cardCode('04143'),
  ichtaca: cardCode('04147'),
  expeditionJournal: cardCode('04148'),
  alejandroVela: UNTAMED_WILDS_CODES.alejandroVela,
  relicOfAges: DOOM_OF_EZTLI_CODES.relicOfAges,
} as const;

/** Threads of Fate's one resolution, also read when no resolution was reached. */
export const THREADS_OF_FATE_RESOLUTIONS = {
  backAtYourHouse: resolutionId('R1'),
} as const;

/** Arkham, as Threads of Fate lays it out. */
export const THREADS_OF_FATE_MAP = mapId('arkham');

const cardHeight = GRID_CELLS_PER_CARD;

/**
 * Where the locations the acts put into play go on the map, in the free places around Arkham's
 * seven (scenario.ts lays those out in half-card steps of two cells): the Train Tracks below
 * Northside, the Police Station beside the lower row, the Eztli Exhibit, the Town Hall and the
 * Black Cave in a row below it. The guide places them nowhere in particular; the players can move
 * them (Reposition).
 */
const THREADS_OF_FATE_CELLS = {
  trainTracks: { column: 2, row: cardHeight },
  arkhamPoliceStation: { column: 14, row: cardHeight },
  eztliExhibit: { column: 4, row: 2 * cardHeight },
  townHall: { column: 8, row: 2 * cardHeight },
  blackCave: { column: 12, row: 2 * cardHeight },
} as const;

const sets = THREADS_OF_FATE_SETS;
const codes = THREADS_OF_FATE_CODES;
const cells = THREADS_OF_FATE_CELLS;

/** "Put the <location> into play": the act's reverse side, a set-aside location of its own. */
function putsIntoPlay(
  location: Exclude<
    keyof typeof THREADS_OF_FATE_CELLS & keyof typeof THREADS_OF_FATE_CODES,
    'townHall'
  >,
  connectedTo: readonly CardCode[] = [],
) {
  return putsOntoTheMap(codes[location], cells[location], connectedTo);
}

/**
 * "Put <location> into play": an act whose other side is the location `code`, set aside as a card of
 * its own, puts it on the free place `at` of Arkham's map, also for Return to Threads of Fate's
 * fourth act deck. The location has no unrevealed side, so it enters revealed with its clues.
 */
export function putsOntoTheMap(
  code: CardCode,
  at: GridCell,
  connectedTo: readonly CardCode[] = [],
): Ability {
  return whenAdvanced(
    ...putLocationIntoPlay(code, THREADS_OF_FATE_MAP, { at, connectedTo, withClues: true }),
  );
}

/**
 * "[action] <cost>: Parley. Test <skill> (<difficulty>). If you succeed, place 1 clue on this card
 * (from the token pool)": a Bystander's Parley, whose clues its act 2's objective counts
 * (`cluesOnBystander`).
 */
function parleysForAClue(cost: ActionCost, skill: SkillName, difficulty: number): CardAction {
  return parleyAction({
    cost,
    effects: [skillTest(skill, difficulty, { onPass: [placeCluesOnSelf(1)] })],
  });
}

/** "Put <Bystander> into play in <location>": the act's reverse side, a set-aside story asset. */
export function putsBystanderIn(bystander: CardCode, location: CardCode) {
  return whenAdvanced(move(setAsideCopy(bystander), atLocation(onlyCopy(location))));
}

/**
 * "Switch this card with the [[Bystander]] version of <name>, removing that version from the
 * game", the act's reverse side being the Elite enemy version: it spawns where the Bystander is,
 * which then leaves the game, and the set-aside `asset` (the Relic of Ages or Alejandro Vela), when
 * given, attaches to it.
 */
function switchesWithElite(
  bystander: CardCode,
  elite: CardCode,
  ...then: readonly AbilityEffect[]
) {
  return whenAdvanced(
    spawnEnemyAt(setAsideCopy(elite), locationOf(onlyCopy(bystander))),
    move(onlyCopy(bystander), outOfGame),
    ...then,
  );
}

/** Attaches the set-aside `asset` to the Elite `elite` once it has switched in (`switchesWithElite`). */
function attachedToElite(asset: CardCode, elite: CardCode): AbilityEffect {
  return move(setAsideCopy(asset), attachedTo(onlyCopy(elite)));
}

/**
 * "Ichtaca's prey": what Strange Relics (04137) and The Cave of Darkness (04135) say to remember
 * about the enemies Ichtaca hunts, which The Brotherhood Is Revealed (04140) then reads.
 */
export const ICHTACAS_PREY = cardMark('ichtacasPrey');

/**
 * "Ichtaca's destination(s)": what The Cave of Darkness (04136) and Strange Relics (04138) say to
 * remember about the locations Ichtaca heads for, which Strange Occurrences (04139) then reads.
 */
export const ICHTACAS_DESTINATION = cardMark('ichtacasDestination');

/**
 * "One at a time, in player order, each investigator discards the top card of the encounter deck.
 * Each investigator who discards a treachery card must draw that card": the card just discarded
 * is the top of the discard pile, drawn from there when it is a treachery. A deck emptied on the
 * way is refilled once all have discarded, not between them (FAQ on Smite the Wicked: not while an
 * effect resolves).
 */
const eachDiscardsAndDrawsATreachery: readonly Ability[] = [
  forEachInvestigator(
    whenAdvanced(discardEncounterTop(1), {
      type: 'DrawCard',
      investigatorId: you(),
      from: encounterDiscard,
      pick: { card: eachInZone(encounterDiscard, { top: 1, typeCode: 'treachery' }) },
    }),
  ),
  whenAdvanced(refillEncounterDeck()),
];

/**
 * "Discard cards from the top of the encounter deck until a [[Cultist]] enemy is discarded (2
 * [[Cultist]] enemies instead if there are 2 or fewer act decks remaining). Spawn those enemies in
 * Black Cave. Until the end of the scenario, remember that those enemies are 'Ichtaca's prey'"
 * (The Cave of Darkness), after the encounter discard pile was shuffled into the deck.
 */
function cultistsBecomePrey(count: 1 | 2) {
  const cultist = { trait: trait('Cultist'), typeCode: 'enemy' } as const;
  return whenAdvanced(
    discardEncounterCardsUntil(cultist, count),
    forEachCard(
      eachInZone(encounterDiscard, { ...cultist, first: fixed(count) }),
      spawnEnemyAt(thatCard(), onlyCopy(codes.blackCave)),
      remember(thatCard(), ICHTACAS_PREY),
    ),
    refillEncounterDeck(),
  );
}

/**
 * "If there are 2 or fewer act decks in play, search the encounter deck for 1 Acolyte (2 Acolytes
 * instead if there are 3 or 4 investigators in the game). Spawn each searched-for Acolyte in the
 * Curiositie Shoppe" (Harlan's Curse, safekeeping); the searched deck is shuffled (RR "Search").
 */
function acolytesSearched(count: 1 | 2, investigators: Parameters<typeof thereAre>[1]): Ability {
  return {
    ...whenAdvanced(
      forEachCard(
        eachInZone(encounterDeck, { name: 'Acolyte', typeCode: 'enemy', first: fixed(count) }),
        spawnEnemyAt(thatCard(), onlyCopy(codes.curiositieShoppe)),
      ),
      shuffleEncounterDeck(),
    ),
    condition: {
      kind: 'allOf',
      conditions: [
        { kind: 'valueOf', value: actDecksInPlay(), max: 2 },
        thereAre(eachInvestigator(), investigators),
      ],
    },
  };
}

/** "Advance" on an act of Ichtaca's deck, the third (`furtherActDecks`): it advances its own deck. */
const advanceIchtacasDeck: AbilityEffect = { type: 'Advance', deck: 'act', number: 3 };

/**
 * "If each of 'Ichtaca's prey' is no longer in play, advance" (The Brotherhood Is Revealed): checked
 * as one of the prey is defeated, the way a prey leaves play.
 */
const preyGone: Ability = {
  window: { on: 'defeated', of: 'currentActOrAgenda', filter: { marked: ICHTACAS_PREY } },
  condition: thereAre(eachInPlay({ marked: ICHTACAS_PREY }), { max: 0 }),
  effects: [advanceIchtacasDeck],
};

/**
 * "'Ichtaca's prey' each get +1 fight, +1 [per_investigator] health, and +1 evade while at a
 * location with no clues on it" (The Brotherhood Is Revealed): the condition reads as holding for
 * all three.
 */
const onPreyAtACluelessLocation = {
  of: 'eachEnemy',
  matching: { marked: ICHTACAS_PREY },
  whileAtLocationWithout: 'clue',
} as const;
const preyBonuses: NonNullable<CardStats['modifiers']> = [
  { value: 'fight', by: 1, ...onPreyAtACluelessLocation },
  { value: 'health', by: perInvestigator(1), ...onPreyAtACluelessLocation },
  { value: 'evade', by: 1, ...onPreyAtACluelessLocation },
];

/**
 * "Objective – If there are no clues remaining on each of 'Ichtaca's destinations', advance"
 * (Strange Occurrences): checked as the act turns up, as the destinations may be clear already,
 * and after each clue discovered. Each destination must be revealed and hold no clue: an
 * unrevealed one (Downtown, which nobody may have entered yet) has yet to get its clues, and at least
 * one destination must have been remembered.
 */
const destinationsClear: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    thereAre(eachInPlay({ marked: ICHTACAS_DESTINATION }), { min: 1 }),
    thereAre(eachInPlay({ marked: ICHTACAS_DESTINATION, revealed: false }), { max: 0 }),
    thereAre(eachInPlay({ marked: ICHTACAS_DESTINATION, holding: { token: 'clue', min: 1 } }), {
      max: 0,
    }),
  ],
};
/**
 * "While you are at any of 'Ichtaca's destinations,' the first treachery you draw from the
 * encounter deck each round gains surge" (Strange Occurrences): heard as each treachery is drawn
 * from the encounter deck, it surges when the drawer stands at a destination and drew no other
 * treachery from that deck this round, wherever they stood then.
 */
const surgesAtADestination: Ability = {
  window: { on: 'drawn', of: 'currentActOrAgenda', filter: { typeCode: 'treachery' } },
  condition: {
    kind: 'allOf',
    conditions: [
      thereAre(eachInPlay({ marked: ICHTACAS_DESTINATION, at: yourLocation() }), { min: 1 }),
      { kind: 'valueOf', value: drawnThisRound(you(), { typeCode: 'treachery' }), max: 1 },
    ],
  },
  effects: [{ type: 'GainSurge', cardId: thatCard() }],
};

/**
 * "The investigator nearest to `place` takes control of the set-aside `ally`", a branch of an act
 * 3's reverse side, read only while there are cards `of`, which say that the scenario took that
 * branch. Listed before `lastActOfAll`, so the ally joins before the scenario ends.
 */
export function joinsNearest(
  ally: CardCode,
  of: Parameters<typeof ifThereAre>[0],
  place: RelativeCard,
): Ability {
  return ifThereAre(
    of,
    { min: 1 },
    whenAdvanced(move(setAsideCopy(ally), playAreaOf(investigatorNearestTo(place)))),
  );
}

/**
 * Strange Occurrences' back: Ichtaca goes to the investigator nearest to the Town Hall when it
 * was her destination, else to the one nearest to Rivertown (Downtown and Rivertown).
 */
const ichtacaAtHerDestination: readonly Ability[] = [
  joinsNearest(
    codes.ichtaca,
    eachInPlay({ code: codes.townHall, marked: ICHTACAS_DESTINATION }),
    onlyCopy(codes.townHall),
  ),
  joinsNearest(
    codes.ichtaca,
    eachInPlay({ code: MIDNIGHT_MASKS_CODES.rivertown, marked: ICHTACAS_DESTINATION }),
    onlyCopy(MIDNIGHT_MASKS_CODES.rivertown),
  ),
];

/**
 * The Brotherhood Is Revealed's back, "The investigator nearest to Maria DeSilva takes control of
 * the set-aside Ichtaca", when Maria was the prey: only as she is defeated does the game still know
 * where she was, so Ichtaca is handed over then, just before `preyGone` advances the act.
 */
const ichtacaJoinsWhereMariaFell: Ability = {
  window: {
    on: 'defeated',
    of: 'currentActOrAgenda',
    filter: { code: codes.conspiratorMariaDeSilva, marked: ICHTACAS_PREY },
  },
  effects: [move(setAsideCopy(codes.ichtaca), playAreaOf(investigatorNearestTo(itsLocation())))],
};

/**
 * The Brotherhood Is Revealed's back: Ichtaca goes to the investigator nearest to the Black Cave
 * when the prey were Cultists, else to the one nearest to Maria DeSilva
 * (`ichtacaJoinsWhereMariaFell`). Every prey is out of play by then, so the branch is read off the
 * act 2 that named the prey: Strange Relics (conspirator) for Maria, out of the game once advanced.
 * Maria's branch is for an act the players advance by hand, which finds Ichtaca still set aside.
 */
const ichtacaAfterThePrey: readonly Ability[] = [
  ifCondition(
    thereAre(eachInZone([setAside], { code: codes.ichtaca }), { min: 1 }),
    joinsNearest(
      codes.ichtaca,
      eachInZone([outOfGame], { code: codes.strangeRelicsConspirator }),
      onlyCopy(codes.conspiratorMariaDeSilva),
    ),
  ),
  joinsNearest(
    codes.ichtaca,
    eachInZone([outOfGame], { code: codes.theCaveOfDarknessPrey }),
    onlyCopy(codes.blackCave),
  ),
];

const destinationsCleared: readonly Ability[] = [
  { window: { on: 'becameCurrent' }, condition: destinationsClear, effects: [advanceIchtacasDeck] },
  {
    window: { on: 'cluesDiscovered', of: 'currentActOrAgenda' },
    condition: destinationsClear,
    effects: [advanceIchtacasDeck],
  },
];

/**
 * The act 3s of the Relic's and Alejandro's decks, each about the story asset `held` its act 2
 * attached somewhere. The location version: "While <held> is attached to a location, that location
 * gets +2 shroud. Objective – If <held> is attached to a location with no remaining clues, advance",
 * checked as the act turns up and after each clue discovered. The location must be revealed: an
 * unrevealed one has yet to get its clues, as with Ichtaca's destinations. Its reverse side: "The
 * investigator nearest to <that location> takes control of <held>", read off the location `held`
 * is still attached to as the act turns over, so it needs no branch per location.
 */
function heldAtALocation(held: CardCode, advance: AbilityEffect): Partial<CardStats> {
  const cleared = thereAre(
    eachInPlay({
      typeCode: 'location',
      hosting: held,
      revealed: true,
      holding: { token: 'clue', max: 0 },
    }),
    { min: 1 },
  );
  return {
    modifiers: [{ value: 'shroud', of: 'eachLocation', by: 2, matching: { hosting: held } }],
    abilities: [
      { window: { on: 'becameCurrent' }, condition: cleared, effects: [advance] },
      {
        window: { on: 'cluesDiscovered', of: 'currentActOrAgenda' },
        condition: cleared,
        effects: [advance],
      },
      whenAdvanced(move(onlyCopy(held), playAreaOf(investigatorNearestTo(onlyCopy(held))))),
      lastActOfAll,
    ],
  };
}

/**
 * The enemy version: "While <held> is attached to an enemy, that enemy gets +2 [per_investigator]
 * health. Objective – If the enemy <held> is attached to leaves play, advance." Only its defeat is
 * heard: a defeated enemy keeps its attachments, so the window still finds the one holding it. An
 * enemy taken out of play another way leaves the act to be advanced by hand. Its reverse side's
 * "The investigator nearest to <that enemy> takes control of <held>" is done in the same window,
 * just before the act advances: only then does the game still know where the enemy fell (as
 * `ichtacaJoinsWhereMariaFell`). An act advanced by hand leaves <held> to the players.
 */
function heldByAnEnemy(held: CardCode, advance: AbilityEffect): Partial<CardStats> {
  return {
    modifiers: [
      { value: 'health', of: 'eachEnemy', by: perInvestigator(2), matching: { hosting: held } },
    ],
    abilities: [
      {
        window: { on: 'defeated', of: 'currentActOrAgenda', filter: { hosting: held } },
        effects: [move(onlyCopy(held), playAreaOf(investigatorNearestTo(itsLocation()))), advance],
      },
      lastActOfAll,
    ],
  };
}

/** "There must be no clues remaining on the Black Cave in order to advance this act." */
const noCluesOnTheBlackCave: AbilityCondition = {
  kind: 'valueOf',
  value: { kind: 'tokens', token: 'clue', on: onlyCopy(codes.blackCave) },
  max: 0,
};

/** "Advance" on an act of the Relic's deck, the first one. */
const advanceRelicDeck: AbilityEffect = { type: 'Advance', deck: 'act' };

/** "Advance" on an act of Alejandro's deck, the second one (`furtherActDecks`). */
const advanceAlejandrosDeck: AbilityEffect = { type: 'Advance', deck: 'act', number: 2 };

/**
 * "Objective – If there are 1 [per_investigator] clues on <Bystander>: You must remove them and
 * immediately advance", of the act 2 whose Bystander the investigators Parley with for clues
 * (`parleysForAClue`); `advance` advances the act's own deck.
 */
export function cluesOnBystander(bystander: CardCode, advance: AbilityEffect): Ability {
  return whenTokensOn(
    bystander,
    'clue',
    perInvestigator(1),
    removeTokens(onlyCopy(bystander), 'clue', 'all'),
    advance,
  );
}

/**
 * "Search <zones> for a <name> and spawn it in the location farthest from all investigators. Heal
 * all damage from each <name> in play": the first copy found spawns there, the encounter deck is
 * shuffled as it was searched (RR "Search"), then each copy on the table heals.
 */
function spawnsFarthest(name: string, zones: readonly Templated<Zone>[]) {
  return whenAdvanced(
    spawnEnemyAt(
      eachInZone(zones, { name, typeCode: 'enemy', first: fixed(1) }),
      locationFarthestFromAllInvestigators(),
    ),
    shuffleEncounterDeck(),
    healEnemy(eachEnemy({ name }), 'all'),
  );
}

/**
 * "Attach the set-aside <asset> to the <name> farthest from all investigators", and the `effects`
 * on that enemy too (`thatCard()`).
 */
function attachesToFarthest(asset: CardCode, name: string, ...effects: AbilityEffect[]) {
  return whenAdvanced(
    onChosen(
      enemyFarthestFromAllInvestigators({ name }),
      move(setAsideCopy(asset), attachedTo(thatCard())),
      ...effects,
    ),
  );
}

/** The Town Hall waiting set aside: no act 2 has put it into play yet. */
const townHallSetAside = eachInZone(setAside, { code: codes.townHall });

/**
 * "Put the set-aside Town Hall location into play, if it is not already in play": three act 2s
 * of different decks put it there, so the second and third find it in play and leave it. A
 * location with an unrevealed side, it enters unrevealed.
 */
const townHallIntoPlay = ifThereAre(
  townHallSetAside,
  { min: 1 },
  whenAdvanced(...putLocationIntoPlay(codes.townHall, THREADS_OF_FATE_MAP, { at: cells.townHall })),
);

/** "Add 1 [per_investigator] clues to the Town Hall", which At the Exhibit does twice over. */
const cluesOnTownHall = placeCluesOn(onlyCopy(codes.townHall), perInvestigator(1));

/** "Attach the set-aside <story asset> to <location>": the Relic of Ages or Alejandro Vela. */
function attaches(asset: CardCode, location: CardCode) {
  return whenAdvanced(move(setAsideCopy(asset), attachedTo(onlyCopy(location))));
}
/** A [[Cultist]] enemy at the location of the investigator who parleys (Conspiracy of Blood). */
const cultistHere = { at: yourLocation(), trait: trait('Cultist') };

/**
 * "For each act deck the investigators have completed": its act 3 left the game as it advanced (the
 * version setup didn't choose is no card of the game, `actDeckCompleted`).
 */
const completedActDecks = howMany(eachInZone(outOfGame, { typeCode: 'act', stage: 3 }));

const build = setBuilders(sets.threadsOfFate);
const brotherhoodCultist = 'Brotherhood Cultist';
const huntingNightgaunt = 'Hunting Nightgaunt';
const arkham = ['Arkham'];

/**
 * An act 3's reverse side: "If another act card is in play, continue playing. Otherwise, proceed
 * to (→R1)." As it advances it is the last card of its deck, so it is the only act card left in
 * the act decks when no other deck is in play. Return to Threads of Fate adds a fourth deck,
 * which the count takes in (empty here).
 */
export const lastActOfAll = ifThereAre(
  eachInZone([
    { kind: 'actDeck' },
    { kind: 'actDeck', number: 2 },
    { kind: 'actDeck', number: 3 },
    { kind: 'actDeck', number: 4 },
  ]),
  { max: 1 },
  whenAdvanced(endScenario(THREADS_OF_FATE_RESOLUTIONS.backAtYourHouse)),
);

/**
 * An act whose reverse side is the card `back` of its own: its back picture is that card's, not
 * `<code>b` (`picturesOf`), since its own code already ends in `a`.
 */
function backedBy(act: CardStats, back: string): CardStats {
  return { ...act, backImageSrc: cardImagePath(`/bundles/cards/${back}.png`) };
}

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures. Rules are printed values, keywords, the agendas' Resign, agendas 1 and 2
 * shuffling the encounter discard pile into the deck as they advance, agenda 3 defeating everyone
 * with 1 mental trauma as it advances, agendas 1 and 2 placing 1 doom on the next agenda (2 from
 * agenda 2) when fewer act decks are left in play, the stage 1 and 2 acts' clue spends at their
 * location, the act 1s' reverse sides putting their location onto the map (`THREADS_OF_FATE_CELLS`)
 * or their Bystander into play at its location, the act 2s' reverse sides putting the Town Hall
 * or the Train Tracks onto the map, attaching the Relic of Ages or Alejandro Vela to a location,
 * connecting the Black Cave to the Town Hall, switching a Bystander for its Elite version (with
 * the Relic or Alejandro attached to Harlan or Henry), or spawning a Brotherhood Cultist or a
 * Hunting Nightgaunt farthest from all investigators with the Relic or Alejandro on it,
 * remembering Maria DeSilva, or the Cultists The Cave of Darkness discards from the encounter deck
 * and spawns in the Black Cave, as Ichtaca's prey or the Town Hall, Downtown and Rivertown as her
 * destinations (`ICHTACAS_PREY`, `ICHTACAS_DESTINATION`), The Brotherhood Is Revealed advancing
 * once its last prey is defeated and giving the prey +1 fight, +1 health per
 * investigator and +1 evade at a location with no clues, Strange Occurrences once each destination is revealed and
 * cleared of clues and surging the first treachery each investigator draws in a round at a
 * destination, each investigator discarding the top encounter card and drawing it if a
 * treachery, Harlan's Curse searching for Acolytes with 2 or fewer act decks, the act 3s of the
 * Relic's and Alejandro's decks adding +2 shroud to the location or +2 health per investigator to
 * the enemy holding them, advancing once that location is cleared or that enemy defeated and
 * handing the Relic or Alejandro to the investigator nearest to it, Ichtaca's act 3 backs handing Ichtaca to the investigator nearest to her destination or prey,
 * the last act 3 of all leading to Resolution 1, the Bystanders' Parleys (Harlan Earnstone's, Henry Deveau's and Maria DeSilva's) placing
 * clues on them, the act 2s advancing once 1 clue per investigator is on their Bystander (Harlan,
 * Henry or Maria), the Police Station's search for a Weapon, the Train Tracks' draw, the Town Hall having whoever enters it discard down to 3 cards and The Cave of Darkness
 * advancing only once no clues are left on the Black Cave. The three act decks run side by side
 * (`ScenarioDefinition.furtherActDecks`). By hand, from the cards' details: the rest of the act
 * 2s' reverse sides (a Hunting Nightgaunt already in play moved instead of one spawned), the act 3s' objectives when the enemy
 * holding the Relic or Alejandro leaves play without being defeated, and the cursed Harlan's
 * Forced ability. The Parleys' costs
 * that discard from the investigator's hand or deck are the players' to pay at the table.
 * "Easttown is connected to …" is added as the Police Station comes into play; Northside's and
 * Downtown's, for locations that come into play by hand, the investigators add by hand (#2182).
 */
const threadsOfFateOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.threeFates,
    name: 'Three Fates',
    stage: 1,
    doom: 6,
    actions: [resignAction()],
    onAdvance: { passesOn: ['doom'] },
    abilities: [
      whenAdvanced(shuffleEncounterDiscard()),
      ifValue(actDecksInPlay(), { min: 2, max: 2 }, whenAdvanced(placeDoomOnAgenda(1))),
    ],
  }),
  build.agenda({
    code: codes.behindTheCurtain,
    name: 'Behind the Curtain',
    stage: 2,
    doom: 6,
    actions: [resignAction()],
    onAdvance: { passesOn: ['doom'] },
    abilities: [
      whenAdvanced(shuffleEncounterDiscard()),
      ifValue(actDecksInPlay(), { min: 2, max: 2 }, whenAdvanced(placeDoomOnAgenda(1))),
      ifValue(actDecksInPlay(), { max: 1 }, whenAdvanced(placeDoomOnAgenda(2))),
    ],
  }),
  build.agenda({
    code: codes.hiddenEntanglements,
    name: 'Hidden Entanglements',
    stage: 3,
    doom: 6,
    actions: [resignAction()],
    // "Each surviving investigator is defeated and suffers 1 mental trauma", so the game ends
    // without a resolution.
    abilities: [whenAdvanced(defeatEachInvestigator({ trauma: 'mental' }))],
  }),
  backedBy(
    build.act({
      code: codes.theRelicIsMissing,
      name: 'The Relic Is Missing!',
      stage: 1,
      cluesPerInvestigator: 1,
      spentAt: MIDNIGHT_MASKS_CODES.miskatonicUniversity,
      abilities: [putsIntoPlay('eztliExhibit')],
    }),
    codes.eztliExhibit,
  ),
  backedBy(
    build.act({
      code: codes.harlanIsInDanger,
      name: 'Harlan Is in Danger!',
      stage: 1,
      cluesPerInvestigator: 2,
      spentAt: MIDNIGHT_MASKS_CODES.miskatonicUniversity,
      abilities: [putsBystanderIn(codes.harlanEarnstone, MIDNIGHT_MASKS_CODES.easttown)],
    }),
    codes.harlanEarnstone,
  ),
  build.act({
    code: codes.atTheExhibitTownHall,
    name: 'At the Exhibit',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.eztliExhibit,
    abilities: [
      ifThereAre(townHallSetAside, { max: 0 }, whenAdvanced(cluesOnTownHall)),
      townHallIntoPlay,
      attaches(codes.relicOfAges, codes.townHall),
      ifValue(actDecksInPlay(), { max: 2 }, whenAdvanced(cluesOnTownHall)),
    ],
  }),
  build.act({
    code: codes.atTheExhibitCultist,
    name: 'At the Exhibit',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.eztliExhibit,
    abilities: [
      spawnsFarthest(brotherhoodCultist, [encounterDeck, encounterDiscard, victoryDisplay]),
      ifValue(
        actDecksInPlay(),
        { min: 3 },
        attachesToFarthest(codes.relicOfAges, brotherhoodCultist),
      ),
      ifValue(
        actDecksInPlay(),
        { max: 2 },
        attachesToFarthest(codes.relicOfAges, brotherhoodCultist, placeDoomOn(thatCard(), 1)),
      ),
    ],
  }),
  build.act({
    code: codes.harlansCurseSafekeeping,
    name: "Harlan's Curse",
    stage: 2,
    abilities: [
      cluesOnBystander(codes.harlanEarnstone, advanceRelicDeck),
      attaches(codes.relicOfAges, codes.curiositieShoppe),
      acolytesSearched(1, { max: 2 }),
      acolytesSearched(2, { min: 3 }),
    ],
  }),
  build.act({
    code: codes.harlansCurseCursed,
    name: "Harlan's Curse",
    stage: 2,
    abilities: [
      cluesOnBystander(codes.harlanEarnstone, advanceRelicDeck),
      switchesWithElite(
        codes.harlanEarnstone,
        codes.cursedHarlanEarnstone,
        attachedToElite(codes.relicOfAges, codes.cursedHarlanEarnstone),
      ),
    ],
  }),
  {
    ...build.act({ code: codes.findTheRelic, name: 'Find the Relic', stage: 3 }),
    ...heldAtALocation(codes.relicOfAges, advanceRelicDeck),
  },
  {
    ...build.act({ code: codes.recoverTheRelic, name: 'Recover the Relic', stage: 3 }),
    ...heldByAnEnemy(codes.relicOfAges, advanceRelicDeck),
  },
  backedBy(
    build.act({
      code: codes.searchForAlejandro,
      name: 'Search for Alejandro',
      stage: 1,
      cluesPerInvestigator: 1,
      spentAt: MIDNIGHT_MASKS_CODES.easttown,
      abilities: [putsBystanderIn(codes.henryDeveau, codes.velmasDiner)],
    }),
    codes.henryDeveau,
  ),
  backedBy(
    build.act({
      code: codes.missingPersons,
      name: 'Missing Persons',
      stage: 1,
      cluesPerInvestigator: 1,
      spentAt: MIDNIGHT_MASKS_CODES.easttown,
      abilities: [putsIntoPlay('arkhamPoliceStation', [MIDNIGHT_MASKS_CODES.easttown])],
    }),
    codes.arkhamPoliceStation,
  ),
  build.act({
    code: codes.atTheStationNightgaunt,
    name: 'At the Station',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.arkhamPoliceStation,
    abilities: [
      spawnsFarthest(huntingNightgaunt, [
        encounterDeck,
        encounterDiscard,
        victoryDisplay,
        setAside,
        outOfGame,
      ]),
      attachesToFarthest(codes.alejandroVela, huntingNightgaunt),
    ],
  }),
  backedBy(
    build.act({
      code: codes.atTheStationTrainTracks,
      name: 'At the Station',
      stage: 2,
      cluesPerInvestigator: 2,
      spentAt: codes.arkhamPoliceStation,
      abilities: [
        putsIntoPlay('trainTracks', [MIDNIGHT_MASKS_CODES.northside]),
        attaches(codes.alejandroVela, codes.trainTracks),
      ],
    }),
    codes.trainTracks,
  ),
  build.act({
    code: codes.friendsInHighPlacesTownHall,
    name: 'Friends in High Places',
    stage: 2,
    abilities: [
      cluesOnBystander(codes.henryDeveau, advanceAlejandrosDeck),
      townHallIntoPlay,
      attaches(codes.alejandroVela, codes.townHall),
    ],
  }),
  backedBy(
    build.act({
      code: codes.friendsInHighPlacesConspirator,
      name: 'Friends in High Places',
      stage: 2,
      abilities: [
        cluesOnBystander(codes.henryDeveau, advanceAlejandrosDeck),
        switchesWithElite(
          codes.henryDeveau,
          codes.conspiratorHenryDeveau,
          attachedToElite(codes.alejandroVela, codes.conspiratorHenryDeveau),
        ),
      ],
    }),
    codes.conspiratorHenryDeveau,
  ),
  {
    ...build.act({ code: codes.alejandrosPrison, name: "Alejandro's Prison", stage: 3 }),
    ...heldAtALocation(codes.alejandroVela, advanceAlejandrosDeck),
  },
  {
    ...build.act({ code: codes.alejandrosPlight, name: "Alejandro's Plight", stage: 3 }),
    ...heldByAnEnemy(codes.alejandroVela, advanceAlejandrosDeck),
  },
  backedBy(
    build.act({
      code: codes.trialOfTheHuntress,
      name: 'Trial of the Huntress',
      stage: 1,
      cluesPerInvestigator: 2,
      spentAt: MIDNIGHT_MASKS_CODES.rivertown,
      abilities: [putsIntoPlay('blackCave')],
    }),
    codes.blackCave,
  ),
  backedBy(
    build.act({
      code: codes.theGuardiansInquiry,
      name: "The Guardian's Inquiry",
      stage: 1,
      cluesPerInvestigator: 1,
      spentAt: MIDNIGHT_MASKS_CODES.northside,
      abilities: [putsBystanderIn(codes.mariaDeSilva, codes.curiositieShoppe)],
    }),
    codes.mariaDeSilva,
  ),
  build.act({
    code: codes.theCaveOfDarknessPrey,
    name: 'The Cave of Darkness',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.blackCave,
    onlyIf: noCluesOnTheBlackCave,
    abilities: [
      whenAdvanced(shuffleEncounterDiscard()),
      ifValue(actDecksInPlay(), { min: 3 }, cultistsBecomePrey(1)),
      ifValue(actDecksInPlay(), { max: 2 }, cultistsBecomePrey(2)),
    ],
  }),
  build.act({
    code: codes.theCaveOfDarknessTunnels,
    name: 'The Cave of Darkness',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.blackCave,
    onlyIf: noCluesOnTheBlackCave,
    abilities: [
      townHallIntoPlay,
      whenAdvanced(
        remember(onlyCopy(codes.townHall), ICHTACAS_DESTINATION),
        connectedToOneAnother(THREADS_OF_FATE_MAP, codes.blackCave, codes.townHall),
      ),
      ...eachDiscardsAndDrawsATreachery,
    ],
  }),
  backedBy(
    build.act({
      code: codes.strangeRelicsConspirator,
      name: 'Strange Relics',
      stage: 2,
      abilities: [
        cluesOnBystander(codes.mariaDeSilva, advanceIchtacasDeck),
        switchesWithElite(
          codes.mariaDeSilva,
          codes.conspiratorMariaDeSilva,
          remember(onlyCopy(codes.conspiratorMariaDeSilva), ICHTACAS_PREY),
        ),
      ],
    }),
    codes.conspiratorMariaDeSilva,
  ),
  build.act({
    code: codes.strangeRelicsDestinations,
    name: 'Strange Relics',
    stage: 2,
    abilities: [
      cluesOnBystander(codes.mariaDeSilva, advanceIchtacasDeck),
      whenAdvanced(
        remember(onlyCopy(MIDNIGHT_MASKS_CODES.downtownFirstBank), ICHTACAS_DESTINATION),
        remember(onlyCopy(MIDNIGHT_MASKS_CODES.rivertown), ICHTACAS_DESTINATION),
      ),
      ...eachDiscardsAndDrawsATreachery,
    ],
  }),
  build.act({
    code: codes.strangeOccurrences,
    name: 'Strange Occurrences',
    stage: 3,
    abilities: [
      surgesAtADestination,
      ...destinationsCleared,
      ...ichtacaAtHerDestination,
      lastActOfAll,
    ],
  }),
  {
    ...build.act({
      code: codes.theBrotherhoodIsRevealed,
      name: 'The Brotherhood Is Revealed',
      stage: 3,
      abilities: [ichtacaJoinsWhereMariaFell, preyGone, ...ichtacaAfterThePrey, lastActOfAll],
    }),
    modifiers: preyBonuses,
  },
  build.location({
    code: codes.eztliExhibit,
    name: 'Eztli Exhibit',
    singleSided: true,
    traits: ['Miskatonic', 'Exhibit'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'plus',
    connectsTo: ['diamond'],
  }),
  build.location({
    code: codes.arkhamPoliceStation,
    name: 'Arkham Police Station',
    singleSided: true,
    traits: arkham,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    connectsTo: ['moon'],
    actions: [{ effects: [searchDeck([trait('Weapon')], { top: 6 })] }],
  }),
  build.location({
    code: codes.trainTracks,
    name: 'Train Tracks',
    singleSided: true,
    traits: arkham,
    shroud: 3,
    cluesPerInvestigator: 1,
    connectsTo: ['t'],
    actions: [
      {
        cost: { spend: 'clues', amount: 1 },
        limit: { per: 'game' },
        effects: [drawCards(4)],
      },
    ],
  }),
  build.location({
    code: codes.blackCave,
    name: 'Black Cave',
    singleSided: true,
    traits: ['Cave'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'hourglass',
    connectsTo: ['circle'],
  }),
  build.location({
    code: codes.velmasDiner,
    name: "Velma's Diner",
    traits: arkham,
    shroud: 2,
    cluesPerInvestigator: 0,
    connectsTo: ['moon'],
    actions: [{ actions: 3, limit: { per: 'game' }, effects: [gainClues(2)] }],
  }),
  build.location({
    code: codes.curiositieShoppe,
    name: 'Curiositie Shoppe',
    traits: arkham,
    shroud: 2,
    cluesPerInvestigator: 2,
    victory: 1,
    connectsTo: ['t'],
  }),
  build.location({
    code: codes.townHall,
    name: 'Town Hall',
    traits: arkham,
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    connectsTo: ['triangle'],
    abilities: [afterEntering(discardHandDownTo(3))],
  }),
  {
    ...storyAsset(codes.harlanEarnstone, 'Harlan Earnstone', ['Bystander', 'Miskatonic']),
    actions: [parleysForAClue({ spend: 'deckCards', amount: 3 }, 'willpower', 4)],
  },
  {
    ...storyAsset(codes.henryDeveau, 'Henry Deveau', ['Bystander']),
    actions: [parleysForAClue({ spend: 'handCards', amount: 1 }, 'intellect', 3)],
  },
  {
    ...storyAsset(codes.mariaDeSilva, 'Maria DeSilva', ['Bystander']),
    actions: [parleysForAClue({ spend: 'resources', amount: 1 }, 'intellect', 3)],
  },
  build.enemy({
    code: codes.cursedHarlanEarnstone,
    name: 'Harlan Earnstone',
    traits: ['Humanoid', 'Cursed', 'Elite'],
    unique: true,
    fight: 4,
    evade: 3,
    health: fixed(2),
    damage: 1,
    horror: 1,
    victory: 1,
  }),
  build.enemy({
    code: codes.conspiratorHenryDeveau,
    name: 'Henry Deveau',
    traits: ['Humanoid', 'Conspirator', 'Elite'],
    unique: true,
    fight: 4,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [{ name: 'retaliate' }],
  }),
  build.enemy({
    code: codes.conspiratorMariaDeSilva,
    name: 'Maria DeSilva',
    traits: ['Humanoid', 'Conspirator', 'Elite'],
    unique: true,
    fight: 3,
    evade: 2,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [{ name: 'retaliate' }],
  }),
  build.treachery({
    code: codes.theSecretMustBeKept,
    name: 'The Secret Must Be Kept',
    traits: ['Scheme'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          difficultyChanges: [plusDifficultyPer(completedActDecks)],
          onFail: [
            amountOnceAndForEach(completedActDecks, takeDamageAndHorror({ damage: 1, horror: 1 })),
          ],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.nobodysHome,
    name: "Nobody's Home",
    traits: ['Mystery'],
    quantity: 2,
    abilities: [
      whenRevealed(attachToLocation()),
      ifValue(tokensOn(yourLocation(), 'clue'), { max: 0 }, whenRevealed(gainSurge())),
    ],
    modifiers: [{ value: 'actionCost', of: 'host', actions: ['investigate'], by: 1 }],
    discardedIf: { kind: 'valueOf', value: tokensOn(host(), 'clue'), max: 0 },
  }),
  build.treachery({
    code: codes.conspiracyOfBlood,
    name: 'Conspiracy of Blood',
    traits: ['Hex'],
    quantity: 2,
    abilities: [whenRevealed(attachToTheCurrentAgenda())],
    modifiers: [{ value: 'doomThreshold', of: 'host', by: -1 }],
    // The Parley each Cultist enemy gains is this card's own action beside one: either way a pass
    // discards 1 copy, and with 2 copies in play the enemies have the Parley twice.
    actions: [
      parleyAction({
        condition: thereAre(eachEnemy(cultistHere), { min: 1 }),
        effects: [
          onChosen(
            anEnemy(cultistHere),
            skillTest('willpower', 4, {
              onPass: [discardSelf()],
              onFail: [placeDoomOn(thatCard(), 1)],
            }),
          ),
        ],
      }),
    ],
  }),
  {
    ...storyAsset(codes.ichtaca, 'Ichtaca', ['Ally', 'Eztli', 'Wayfarer']),
    // Her printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(3),
  },
  storyAsset(codes.expeditionJournal, 'Expedition Journal', ['Item', 'Tome']),
];

/** A unique story asset of the scenario's set, which setup sets aside. */
export function storyAsset(
  code: string,
  name: string,
  traits: readonly string[],
  set: EncounterSetCode = sets.threadsOfFate,
): CardStats {
  return {
    code: cardCode(code),
    name,
    typeCode: 'asset',
    unique: true,
    traits: traits.map(trait),
    encounterCode: set,
    quantity: 1,
    ...picturesOf(code, 'front'),
  };
}

/**
 * Every card the scenario plays with: its own, the shared Forgotten Age sets (the Pnakotic
 * Brotherhood), The Midnight Masks' Arkham locations and sets, Alejandro Vela and the Relic of
 * Ages, which setup sets aside.
 */
export const threadsOfFateCardDefs: readonly CardStats[] = [
  ...threadsOfFateOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
  ...theMidnightMasksCardDefs,
  ...untamedWildsCardDefs.filter((card) => card.code === codes.alejandroVela),
  ...doomOfEztliCardDefs.filter((card) => card.code === codes.relicOfAges),
];

/** Card data for Threads of Fate; put it in the `EngineContext` to play it. */
export const threadsOfFateCards: CardDb = cardDbFrom(threadsOfFateCardDefs);
