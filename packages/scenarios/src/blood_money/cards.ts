import {
  advanceAct,
  advanceAgenda,
  atEndOfRound,
  cardCode,
  cardDbFrom,
  defeatEachInvestigator,
  eachInPlay,
  eachInZone,
  encounterSetCode,
  fixed,
  mapId,
  onlyCopy,
  putLocationIntoPlay,
  resignAction,
  resolutionId,
  setAside,
  setAsideCopy,
  shuffleSetAsideIntoEncounterDeck,
  spawnEnemyAt,
  thereAre,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  whenEachUndefeatedInvestigatorResigned,
  whenEnemyDefeated,
  type Ability,
  type CardCode,
  type CardStats,
  cardSteps,
} from '@arkham/engine';
import { prey, setBuilders, spawn } from '../card_builders';
import { CHILDREN_OF_BLOOD_SETS, childrenOfBloodCardDefs } from '../children_of_blood/cards';
import { NEW_HORIZONS_SETS, newHorizonsCardDefs } from '../new_horizons/cards';
import { SMOKE_AND_MIRRORS_SETS, smokeAndMirrorsCardDefs } from '../smoke_and_mirrors/cards';

/** ArkhamDB encounter set codes of Blood Money: its own set and the sets its setup gathers. */
export const BLOOD_MONEY_SETS = {
  bloodMoney: encounterSetCode('blood_money'),
  ...CHILDREN_OF_BLOOD_SETS,
  bloodthirst: NEW_HORIZONS_SETS.bloodthirst,
  sanguineSecrets: NEW_HORIZONS_SETS.sanguineSecrets,
  arcaneLock: SMOKE_AND_MIRRORS_SETS.arcaneLock,
} as const;

/** ArkhamDB card codes of the cards Blood Money's definition refers to by name. */
export const BLOOD_MONEY_CODES = {
  reference: cardCode('13068'),
  partyWithoutAHost: cardCode('13069'),
  /** Feeding Frenzy (v. I), agenda 2 while Zburamoarte lives on. */
  feedingFrenzyAlive: cardCode('13070'),
  /** Feeding Frenzy (v. II), agenda 2 once the investigators defeated Zburamoarte. */
  feedingFrenzyDefeated: cardCode('13071'),
  underABloodMoon: cardCode('13072'),
  dealOrNoDeal: cardCode('13073'),
  whereIsWilkes: cardCode('13074'),
  bloodbath: cardCode('13075'),
  foyer: cardCode('13076'),
  diningHall: cardCode('13077'),
  study: cardCode('13078'),
  masterBedroom: cardCode('13079'),
  kitchen: cardCode('13080'),
  office: cardCode('13081'),
  balcony: cardCode('13082'),
  priscillaThomas: cardCode('13083'),
  /** Howard Wilkes (First Child of Zburamoarte), set aside on Easy. */
  howardWilkesFirstChild: cardCode('13084'),
  /** Howard Wilkes (Too Far Gone), set aside on Standard. */
  howardWilkesTooFarGone: cardCode('13085'),
  /** Howard Wilkes (Ultimate Predator), set aside on Hard or Expert. */
  howardWilkesUltimatePredator: cardCode('13086'),
  /** Julia Stern (First Victim of New Horizons), set aside on Easy. */
  juliaSternFirstVictim: cardCode('13087'),
  /** Julia Stern (Out for Blood), set aside on Standard. */
  juliaSternOutForBlood: cardCode('13088'),
  /** Julia Stern (Child of Vengeance), set aside on Hard or Expert. */
  juliaSternChildOfVengeance: cardCode('13089'),
  suspiciousGuest: cardCode('13090'),
  childOfBlood: cardCode('13091'),
  sanguineRebirth: cardCode('13092'),
  chosenOfZburamoarte: cardCode('13093a'),
  /** The Children of Blood set's own Child of Blood, set aside with Blood Money's copies. */
  childOfBloodShared: cardCode('13103'),
  sanguineCultist: cardCode('13112'),
  bloodCrazedZealot: cardCode('13113'),
} as const;

/**
 * Blood Money's resolutions, both printed on act 3, Bloodbath: R1 once Howard Wilkes is defeated,
 * R2 once each surviving investigator has resigned. Each objective advances the act with its own
 * resolution (`Advance.resolution`).
 */
export const BLOOD_MONEY_RESOLUTIONS = {
  wilkesDefeated: resolutionId('R1'),
  escapedTheParty: resolutionId('R2'),
} as const;

/**
 * Where each starting location goes, as the campaign guide's placement page draws it (p. 24):
 * Office, Study, Dining Hall and Kitchen in a row with a gap in the middle, the Foyer in that gap
 * one row lower. The guide doesn't place the set-aside Master Bedroom and Balcony; the players put
 * them above the gap when act 1 advances (`PutLocationIntoPlay`).
 */
export const PENTHOUSE_CELLS = {
  office: cardSteps(0, 0),
  study: cardSteps(1, 0),
  diningHall: cardSteps(3, 0),
  kitchen: cardSteps(4, 0),
  foyer: cardSteps(2, 1),
} as const;

/** Howard Wilkes's penthouse at the top of a rebuilt building in Northside. */
export const PENTHOUSE = mapId('penthouse');

const sets = BLOOD_MONEY_SETS;
const codes = BLOOD_MONEY_CODES;
const build = setBuilders(sets.bloodMoney);

const howards = [
  codes.howardWilkesFirstChild,
  codes.howardWilkesTooFarGone,
  codes.howardWilkesUltimatePredator,
];

/** Whether a copy of `code` is set aside. */
const isSetAside = (code: CardCode) => thereAre(eachInZone(setAside, { code }), { min: 1 });

/**
 * Act 1's back, as far as the app runs it: "Put the set-aside Master Bedroom into play. If the
 * Balcony is set aside, also put it into play. … Shuffle each set-aside [[Cultist]] enemy and each
 * copy of the Sanguine Rebirth treachery into the encounter deck." The clues it places and the
 * chaos tokens it releases are done by hand; the Balcony's connections, which no card prints, are
 * the players' too (`AddConnection`).
 */
const dealOrNoDealBack: readonly Ability[] = [
  whenAdvanced(
    ...putLocationIntoPlay(codes.masterBedroom, PENTHOUSE),
    ...shuffleSetAsideIntoEncounterDeck([
      codes.sanguineCultist,
      codes.sanguineCultist,
      codes.sanguineCultist,
      codes.bloodCrazedZealot,
      codes.sanguineRebirth,
      codes.sanguineRebirth,
    ]),
  ),
  {
    ...whenAdvanced(...putLocationIntoPlay(codes.balcony, PENTHOUSE)),
    condition: isSetAside(codes.balcony),
  },
];

/**
 * Act 2's back, as far as the app runs it: "Spawn the set-aside Howard Wilkes enemy at the Master
 * Bedroom. … If agenda 1a is in play, advance it immediately." Only the Howard Wilkes the
 * difficulty picked is set aside. Whether he attacks or is exhausted (by the campaign log), the
 * clues it places and the Foyer's flip to its Bloody Night side are done by hand.
 */
const whereIsWilkesBack: readonly Ability[] = [
  ...howards.map((howard): Ability => ({
    ...whenAdvanced(spawnEnemyAt(setAsideCopy(howard), onlyCopy(codes.masterBedroom))),
    condition: isSetAside(howard),
  })),
  {
    ...whenAdvanced(advanceAgenda()),
    condition: { kind: 'currentCard', deck: 'agenda', codes: [codes.partyWithoutAHost] },
  },
];

/**
 * Blood Money's cards as printed, entered by hand from ArkhamDB (whose shared sets come from
 * `childrenOfBloodCardDefs`, New Horizons' Bloodthirst and Sanguine Secrets and the Core Set
 * (2026)'s Arcane Lock). Only what a round needs is rules: printed values, keywords, the resign
 * actions, the last agenda's defeat, the acts' objectives and the parts of their backs that move
 * cards (`dealOrNoDealBack`, `whereIsWilkesBack`), and act 3's two resolutions.
 * Sanguine Rebirth is marked `byHand`; the "gains victory 0" of the first two agendas, the
 * agendas' and acts' other reverse sides, act 1's parley (Codex A) and Priscilla Thomas's (Codex
 * B), the locations' abilities, the bosses' forced abilities and Predator are played from the
 * cards' details: the recipe's first pass (`docs/tasks/README.md`), automated later.
 *
 * Symbols and connections of the starting locations are read from the campaign guide
 * (`docs/location-symbols.md`, "Children of Blood"). The set-aside Master Bedroom has none in the
 * guide: Study and Dining Hall connect to a triangle no starting location has, so it is the
 * triangle, connecting back to both (our reading). The Balcony's connections are unknown and left
 * to the board edits (`AddConnection`).
 */
export const bloodMoneyCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.partyWithoutAHost, name: 'Party Without a Host', stage: 1, doom: 5 }),
  build.agenda({
    code: codes.feedingFrenzyAlive,
    name: 'Feeding Frenzy (v. I)',
    stage: 2,
    doom: 2,
  }),
  build.agenda({
    code: codes.feedingFrenzyDefeated,
    name: 'Feeding Frenzy (v. II)',
    stage: 2,
    doom: 3,
  }),
  build.agenda({
    code: codes.underABloodMoon,
    name: 'Under a Blood Moon',
    stage: 3,
    doom: 8,
    abilities: [whenAdvanced(defeatEachInvestigator())],
  }),
  build.act({
    code: codes.dealOrNoDeal,
    name: 'Deal or No Deal',
    stage: 1,
    abilities: [
      // "Objective – At the end of the round, if Priscilla Thomas is not in play, advance."
      {
        ...atEndOfRound(advanceAct()),
        condition: thereAre(eachInPlay({ code: codes.priscillaThomas }), { max: 0 }),
      },
      ...dealOrNoDealBack,
    ],
  }),
  build.act({
    code: codes.whereIsWilkes,
    name: 'Where Is Wilkes?',
    stage: 2,
    abilities: [
      // "Objective – After an investigator enters the Master Bedroom, immediately advance."
      whenAnInvestigatorEnters(codes.masterBedroom, advanceAct()),
      ...whereIsWilkesBack,
    ],
  }),
  build.act({
    code: codes.bloodbath,
    name: 'Bloodbath',
    stage: 3,
    abilities: [
      // Objective: only one Howard Wilkes is in the game, the one the difficulty picked.
      ...howards.map((howard) =>
        whenEnemyDefeated(howard, {
          ...advanceAct(),
          resolution: BLOOD_MONEY_RESOLUTIONS.wilkesDefeated,
        }),
      ),
      whenEachUndefeatedInvestigatorResigned({
        ...advanceAct(),
        resolution: BLOOD_MONEY_RESOLUTIONS.escapedTheParty,
      }),
    ],
  }),
  build.location({
    code: codes.foyer,
    name: 'Foyer',
    traits: ['Hall'],
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['square', 't'],
    actions: [resignAction()],
  }),
  build.location({
    code: codes.diningHall,
    name: 'Dining Hall',
    traits: ['Hall'],
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['circle', 't', 'triangle', 'diamond'],
  }),
  build.location({
    code: codes.study,
    name: 'Study',
    traits: [],
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 't',
    connectsTo: ['circle', 'square', 'triangle', 'hourglass'],
  }),
  build.location({
    code: codes.masterBedroom,
    name: 'Master Bedroom',
    traits: ['Lair'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['t', 'square'],
  }),
  build.location({
    code: codes.kitchen,
    name: 'Kitchen',
    traits: [],
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'diamond',
    connectsTo: ['square'],
  }),
  build.location({
    code: codes.office,
    name: 'Office',
    traits: [],
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'hourglass',
    connectsTo: ['t'],
  }),
  build.location({
    code: codes.balcony,
    name: 'Balcony',
    traits: [],
    shroud: 1,
    cluesPerInvestigator: 0,
    victory: 1,
  }),
  build.enemy({
    code: codes.priscillaThomas,
    name: 'Priscilla Thomas',
    traits: ['Humanoid', 'Civilian', 'Elite'],
    unique: true,
    fight: 1,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 0,
    keywords: [{ name: 'aloof' }, { name: 'doomed' }, { name: 'elusive' }],
  }),
  ...(
    [
      [codes.howardWilkesFirstChild, 4, 3, 1, []],
      [codes.howardWilkesTooFarGone, 6, 3, 2, [{ name: 'retaliate' }]],
      [codes.howardWilkesUltimatePredator, 6, 4, 2, [{ name: 'retaliate' }]],
    ] as const
  ).map(([code, health, evade, horror, more]) =>
    build.enemy({
      code,
      name: 'Howard Wilkes',
      traits: ['Humanoid', 'Monster', 'Elite'],
      unique: true,
      fight: 4,
      evade,
      // "Howard Wilkes gets +2 [per_investigator] health."
      health: { fixed: health, perInvestigator: 2 },
      damage: 2,
      horror,
      victory: 2,
      keywords: [{ name: 'hunter' }, { name: 'predator' }, ...more],
    }),
  ),
  ...(
    [
      [codes.juliaSternFirstVictim, 4, 1, []],
      [codes.juliaSternOutForBlood, 6, 2, [{ name: 'alert' }]],
      [codes.juliaSternChildOfVengeance, 6, 2, [{ name: 'alert' }, { name: 'predator' }]],
    ] as const
  ).map(([code, health, damage, more]) =>
    build.enemy({
      code,
      name: 'Julia Stern',
      traits: ['Humanoid', 'Monster', 'Elite'],
      unique: true,
      fight: 4,
      evade: 4,
      // "Julia Stern gets +1 [per_investigator] health."
      health: { fixed: health, perInvestigator: 1 },
      damage,
      horror: 1,
      victory: 2,
      keywords: [{ name: 'elusive' }, { name: 'hunter' }, ...more],
    }),
  ),
  build.enemy({
    code: codes.suspiciousGuest,
    name: 'Suspicious Guest',
    traits: ['Humanoid', 'Civilian'],
    fight: 1,
    evade: 1,
    health: fixed(1),
    damage: 1,
    horror: 0,
    quantity: 6,
    keywords: [{ name: 'aloof' }, { name: 'doomed' }, spawn('Any empty location')],
  }),
  build.enemy({
    code: codes.childOfBlood,
    name: 'Child of Blood',
    traits: ['Humanoid', 'Monster'],
    fight: 3,
    evade: 3,
    health: fixed(2),
    damage: 1,
    horror: 1,
    quantity: 3,
    keywords: [{ name: 'hunter' }, prey('most sealed [blood] tokens')],
  }),
  build.treachery({
    code: codes.sanguineRebirth,
    name: 'Sanguine Rebirth',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  // The campaign reward Resolutions 1 and 2 may unlock, so the proposal and the log name it;
  // nothing puts it into play.
  {
    code: codes.chosenOfZburamoarte,
    name: 'Chosen of Zburamoarte',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Condition'), trait('Blight')],
    encounterCode: sets.bloodMoney,
    quantity: 1,
  },
  ...childrenOfBloodCardDefs,
  ...newHorizonsCardDefs.filter(
    (card) =>
      card.encounterCode === sets.bloodthirst || card.encounterCode === sets.sanguineSecrets,
  ),
  ...smokeAndMirrorsCardDefs.filter((card) => card.encounterCode === sets.arcaneLock),
];

/** Card data for Blood Money; put it in the `EngineContext` to play it. */
export const bloodMoneyCards = cardDbFrom(bloodMoneyCardDefs);
