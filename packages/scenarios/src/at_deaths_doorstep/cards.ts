import {
  advanceAct,
  atEndOfPhase,
  atEndOfRound,
  forEachCard,
  move,
  moveEnemyTowards,
  moveTo,
  onlyCopy,
  revealLocation,
  setAsideCopy,
  shuffleEncounterDiscard,
  shuffleSetAsideIntoEncounterDeck,
  spawnEnemyAt,
  swapFor,
  thatCard,
  whenEachUndefeatedInvestigatorResigned,
  type Ability,
  cardCode,
  cardDbFrom,
  decisionId,
  defeatEachInvestigator,
  eachEnemy,
  eachInvestigator,
  encounterSetCode,
  fixed,
  gainClues,
  gainResources,
  ifThereAre,
  loseResources,
  parleyAction,
  placeDoomOn,
  placeDoomOnSelf,
  removeDoomFrom,
  resignAction,
  resolutionId,
  self,
  skillTest,
  statOf,
  trait,
  you,
  youMustEither,
  type CardCode,
  type CardDb,
  type CardStats,
  type LocationSymbol,
  whenAdvanced,
  whenEntersPlay,
  whenRoundEnds,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import {
  TWILIGHT_ESTATE_CODES,
  TWILIGHT_ESTATE_SETS,
  twilightEstateCardDefs,
} from '../disappearance_at_the_twilight_estate/cards';

/**
 * ArkhamDB encounter set codes of At Death's Doorstep, The Circle Undone's second scenario: its
 * own set, the Silver Twilight Lodge it adds, and the spectral sets the prologue already plays
 * (`TWILIGHT_ESTATE_SETS`), two of which it sets aside for act 1's back.
 */
export const DEATHS_DOORSTEP_SETS = {
  atDeathsDoorstep: TWILIGHT_ESTATE_SETS.atDeathsDoorstep,
  silverTwilightLodge: encounterSetCode('silver_twilight_lodge'),
  spectralPredators: TWILIGHT_ESTATE_SETS.spectralPredators,
  trappedSpirits: TWILIGHT_ESTATE_SETS.trappedSpirits,
  inexorableFate: TWILIGHT_ESTATE_SETS.inexorableFate,
  chillingCold: TWILIGHT_ESTATE_SETS.chillingCold,
  realmOfDeath: TWILIGHT_ESTATE_SETS.realmOfDeath,
  theWatcher: TWILIGHT_ESTATE_SETS.theWatcher,
} as const;

/** ArkhamDB card codes of the cards At Death's Doorstep's definition refers to by name. */
export const DEATHS_DOORSTEP_CODES = {
  reference: cardCode('05065'),
  justice: cardCode('05066'),
  overTheThreshold: cardCode('05067'),
  hiddenAgendas: cardCode('05068'),
  theSpectralRealm: cardCode('05069'),
  escapeTheCage: cardCode('05070'),
  entryHall: cardCode('05071'),
  victorianHalls: cardCode('05072'),
  trophyRoom: cardCode('05073'),
  billiardsRoom: cardCode('05074'),
  masterBedroom: cardCode('05075'),
  balcony: cardCode('05076'),
  office: cardCode('05077'),
  josefMeiger: cardCode('05085'),
  lodgeNeophyte: cardCode('05095'),
  keeperOfSecrets: cardCode('05096'),
  theSpectralWatcher: TWILIGHT_ESTATE_CODES.theSpectralWatcher,
  watchersGrasp: cardCode('05087'),
  realmOfTorment: cardCode('05105'),
  shapesInTheMist: cardCode('05106'),
} as const;

/**
 * The seven rooms of Josef Meiger's manor, each with the Spectral version act 1's back swaps it
 * for (the prologue's rooms, `TWILIGHT_ESTATE_CODES`), in the campaign guide's order of setup.
 */
export const MANOR_ROOMS = [
  { room: DEATHS_DOORSTEP_CODES.entryHall, spectral: TWILIGHT_ESTATE_CODES.entryHall },
  { room: DEATHS_DOORSTEP_CODES.victorianHalls, spectral: TWILIGHT_ESTATE_CODES.victorianHalls },
  { room: DEATHS_DOORSTEP_CODES.trophyRoom, spectral: TWILIGHT_ESTATE_CODES.trophyRoom },
  { room: DEATHS_DOORSTEP_CODES.billiardsRoom, spectral: TWILIGHT_ESTATE_CODES.billiardsRoom },
  { room: DEATHS_DOORSTEP_CODES.masterBedroom, spectral: TWILIGHT_ESTATE_CODES.masterBedroom },
  { room: DEATHS_DOORSTEP_CODES.balcony, spectral: TWILIGHT_ESTATE_CODES.balcony },
  { room: DEATHS_DOORSTEP_CODES.office, spectral: TWILIGHT_ESTATE_CODES.office },
] as const;

/**
 * At Death's Doorstep's resolutions as the campaign guide numbers them: R1 the investigators
 * escaped the spectral realm, R2 they left before it took them and learned nothing, R3 they were
 * trapped in it. Without a resolution the act in play picks one (`deathsDoorstepResolutions`).
 */
export const DEATHS_DOORSTEP_RESOLUTIONS = {
  escaped: resolutionId('R1'),
  learnedNothing: resolutionId('R2'),
  trapped: resolutionId('R3'),
} as const;

const sets = DEATHS_DOORSTEP_SETS;
const codes = DEATHS_DOORSTEP_CODES;
const build = setBuilders(sets.atDeathsDoorstep);
const lodge = setBuilders(sets.silverTwilightLodge);
const silverTwilight = ['Humanoid', 'Cultist', 'Silver Twilight'];

const silverTwilightTrait = trait('Silver Twilight');
/** The Entry Hall once act 1's back has swapped it for its Spectral version. */
const spectralEntryHall = onlyCopy(TWILIGHT_ESTATE_CODES.entryHall);

/** One room of the manor with the set-aside Spectral version act 1's back swaps it for. */
export interface ManorRoom {
  readonly room: CardCode;
  readonly spectral: CardCode;
}

/**
 * Act 1's back, as far as the app runs it: "Move each investigator and each enemy currently in the
 * Entry Hall to the Victorian Halls. For each location in play, find the set-aside [[Spectral]]
 * version of that location and swap them (all tokens and cards at the former location are now
 * considered to be at the new location). If there is an investigator at that location, reveal
 * it. … Spawn the set-aside The Spectral Watcher enemy in the Entry Hall. Shuffle the remainder of
 * the set-aside The Watcher encounter set and the set-aside Realm of Death encounter set into the
 * encounter deck, along with the encounter discard pile." The rooms in play are `rooms`, the set-aside
 * cards to shuffle in `shuffledIn`, so Return to At Death's Doorstep adds its Wine Cellar and
 * shuffles the Unstable Realm instead. Each investigator spawning one of the Monsters JUSTICE set
 * aside, in player order, is done by hand, as is agenda 1's back that advances this act
 * (Interlude I is read from the campaign guide).
 */
export function hiddenAgendasBack(
  rooms: readonly ManorRoom[],
  shuffledIn: readonly CardCode[],
): Ability {
  return whenAdvanced(
    moveTo(onlyCopy(codes.victorianHalls), eachInvestigator({ at: onlyCopy(codes.entryHall) })),
    forEachCard(
      eachEnemy({ at: onlyCopy(codes.entryHall) }),
      moveEnemyTowards(thatCard(), onlyCopy(codes.victorianHalls), { forced: true }),
    ),
    // One ability, so each step reads the table the steps before it left: the reveal finds the
    // investigators the move put there, in the Spectral room the swap put in place. A reveal for
    // each investigator there reveals once; a card's reveal of a revealed location does nothing.
    ...rooms.flatMap(({ room, spectral }) => [
      swapFor(onlyCopy(room), setAsideCopy(spectral), 'move'),
      forEachCard(eachInvestigator({ at: onlyCopy(spectral) }), revealLocation(onlyCopy(spectral))),
    ]),
    spawnEnemyAt(setAsideCopy(codes.theSpectralWatcher), spectralEntryHall),
    ...shuffleSetAsideIntoEncounterDeck(shuffledIn),
    shuffleEncounterDiscard(),
  );
}

/** The Watcher's and Realm of Death's set-aside cards act 1's back shuffles in, one per copy. */
export const REALM_OF_DEATH_SHUFFLED_IN: readonly CardCode[] = [
  codes.watchersGrasp,
  codes.watchersGrasp,
  codes.realmOfTorment,
  codes.realmOfTorment,
  codes.shapesInTheMist,
  codes.shapesInTheMist,
];

/** The Trophy Room's action: gain 2 resources, or spend 2 resources to gain 1 clue. */
export const TROPHY_ROOM_DECISION = decisionId('atDeathsDoorstep.trophyRoom');
const trophyRoomKey = 'scenario.atDeathsDoorstep.trophyRoom';

/** A room of the manor before the spectral realm takes it: no clues printed unless `clues`. */
const room = (
  code: string,
  name: string,
  shroud: number,
  symbol: LocationSymbol,
  connectsTo: readonly LocationSymbol[],
  clues = 0,
): CardStats =>
  build.location({
    code,
    name,
    traits: [],
    shroud,
    cluesPerInvestigator: clues,
    symbol,
    connectsTo,
  });

/**
 * At Death's Doorstep's own cards as printed, entered by hand from ArkhamDB; its Spectral rooms,
 * The Spectral Watcher and the spectral sets are the prologue's (`twilightEstateCardDefs`). The
 * rooms keep the Spectral rooms' symbols, so a swap leaves the map's connections as they were.
 * Rules are the printed values, keywords, the Entry Hall's resign action, Over the Threshold's
 * back, which ends the game, the Trophy Room's and Billiards Room's actions, the Master Bedroom's
 * doom when the round ends and the Lodge Neophyte's and Keeper of Secrets' doom and Parleys.
 * The other rooms' actions, the agendas' and acts' other forced abilities and backs and Josef
 * Meiger's Parley are played from the cards' details, and Mysteries of the Lodge is done by hand.
 */
export const deathsDoorstepOwnCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.justice, name: 'JUSTICE • XI', stage: 1, doom: 8 }),
  build.agenda({
    code: codes.overTheThreshold,
    name: 'Over the Threshold',
    stage: 2,
    doom: 11,
    // Its back ends the game on act 2 (R3) or defeats each investigator who has not resigned on
    // act 3, so either way the game ends without a resolution and the act in play picks R3 or
    // R1. Defeating them on act 2 too changes nothing: the defeat carries no trauma, and R3 kills
    // whoever did not resign. The physical trauma on act 3 is a by-hand line of the
    // no-resolution steps.
    abilities: [whenAdvanced(defeatEachInvestigator())],
  }),
  build.act({
    code: codes.hiddenAgendas,
    name: 'Hidden Agendas',
    stage: 1,
    abilities: [hiddenAgendasBack(MANOR_ROOMS, REALM_OF_DEATH_SHUFFLED_IN)],
  }),
  build.act({
    code: codes.theSpectralRealm,
    name: 'The Spectral Realm',
    stage: 2,
    cluesPerInvestigator: 4,
    // "Reveal the Entry Hall. Shuffle the encounter discard pile into the encounter deck."
    abilities: [
      whenAdvanced(
        revealLocation(onlyCopy(TWILIGHT_ESTATE_CODES.entryHall)),
        shuffleEncounterDiscard(),
      ),
    ],
  }),
  build.act({
    code: codes.escapeTheCage,
    name: 'Escape the Cage',
    stage: 3,
    abilities: [
      // "Forced – At the end of the round: Each [[Silver Twilight]] enemy in the Entry Hall
      // escapes; place them beneath the Entry Hall, out of play. Move each ready [[Silver
      // Twilight]] enemy with the aloof keyword once toward the Entry Hall."
      atEndOfRound(
        forEachCard(
          eachEnemy({ trait: silverTwilightTrait, at: spectralEntryHall }),
          move(thatCard(), { kind: 'beneath', hostId: spectralEntryHall }),
        ),
        forEachCard(
          eachEnemy({ trait: silverTwilightTrait, ready: true, keyword: 'aloof' }),
          moveEnemyTowards(thatCard(), spectralEntryHall, { forced: true }),
        ),
      ),
      // "Objective – If each undefeated investigator has resigned, advance." Its back is R1.
      whenEachUndefeatedInvestigatorResigned({
        ...advanceAct(),
        resolution: DEATHS_DOORSTEP_RESOLUTIONS.escaped,
      }),
    ],
  }),
  {
    ...room(codes.entryHall, 'Entry Hall', 3, 'square', ['t']),
    actions: [resignAction()],
  },
  room(codes.victorianHalls, 'Victorian Halls', 4, 't', ['square', 'star', 'triangle', 'heart']),
  {
    ...room(codes.trophyRoom, 'Trophy Room', 2, 'triangle', ['t', 'diamond']),
    actions: [
      {
        effects: [
          youMustEither(TROPHY_ROOM_DECISION, `${trophyRoomKey}.prompt`, [
            { id: 'resources', label: `${trophyRoomKey}.resources`, effects: [gainResources(2)] },
            {
              id: 'clue',
              label: `${trophyRoomKey}.clue`,
              when: { kind: 'valueOf', value: statOf(you(), 'resource'), min: 2 },
              effects: [loseResources(2), gainClues(1)],
            },
          ]),
        ],
        limit: { per: 'round' },
      },
    ],
  },
  {
    ...room(codes.billiardsRoom, 'Billiards Room', 3, 'diamond', ['triangle']),
    actions: [
      { effects: [skillTest('agility', 3, { onPass: [gainClues(1)] })], limit: { per: 'round' } },
    ],
  },
  {
    ...room(codes.masterBedroom, 'Master Bedroom', 3, 'heart', ['t', 'moon'], 1),
    abilities: [
      ifThereAre(
        eachInvestigator({ at: self() }),
        { min: 1 },
        whenRoundEnds(
          placeDoomOn(
            {
              ref: 'pick',
              among: eachEnemy({ trait: trait('Silver Twilight') }),
              best: { measure: { kind: 'distance', from: 'self' }, extreme: 'fewest' },
              chooser: 'lead',
            },
            1,
          ),
        ),
      ),
    ],
  },
  room(codes.balcony, 'Balcony', 1, 'moon', ['heart']),
  room(codes.office, 'Office', 4, 'star', ['t'], 1),
  build.enemy({
    code: codes.josefMeiger,
    name: 'Josef Meiger',
    traits: [...silverTwilight, 'Elite'],
    unique: true,
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 1,
    victory: 2,
    keywords: [{ name: 'retaliate' }],
  }),
  lodge.enemy({
    code: codes.lodgeNeophyte,
    name: 'Lodge Neophyte',
    traits: silverTwilight,
    fight: 3,
    evade: 2,
    health: fixed(1),
    damage: 0,
    horror: 1,
    quantity: 3,
    keywords: [spawn('Any empty location'), { name: 'aloof' }],
    abilities: [whenEntersPlay(placeDoomOnSelf(1))],
    actions: [
      parleyAction({
        effects: [skillTest('willpower', 2, { onPass: [removeDoomFrom(self(), 'all')] })],
      }),
    ],
  }),
  lodge.enemy({
    code: codes.keeperOfSecrets,
    name: 'Keeper of Secrets',
    traits: silverTwilight,
    fight: 4,
    evade: 3,
    health: fixed(2),
    damage: 1,
    horror: 1,
    keywords: [spawn('Any empty location'), { name: 'aloof' }, { name: 'retaliate' }],
    abilities: [atEndOfPhase('mythos', placeDoomOnSelf(1))],
    actions: [
      parleyAction({
        effects: [skillTest('intellect', 3, { onPass: [removeDoomFrom(self(), 'all')] })],
      }),
    ],
  }),
  lodge.treachery({
    code: '05097',
    name: 'Mysteries of the Lodge',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/**
 * Every card At Death's Doorstep plays: its own and the prologue's spectral ones, without the
 * prologue's own agenda and act.
 */
export const deathsDoorstepCardDefs: readonly CardStats[] = [
  ...deathsDoorstepOwnCardDefs,
  ...twilightEstateCardDefs.filter(
    (card) =>
      card.code !== TWILIGHT_ESTATE_CODES.judgement &&
      card.code !== TWILIGHT_ESTATE_CODES.theDisappearance,
  ),
];

/** Card data for At Death's Doorstep; put it in the `EngineContext` to play it. */
export const deathsDoorstepCards: CardDb = cardDbFrom(deathsDoorstepCardDefs);
