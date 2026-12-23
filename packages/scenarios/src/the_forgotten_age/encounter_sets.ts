import { cardCode, encounterSetCode, fixed, trait, type CardStats } from '@arkham/engine';
import { picturesOf, setBuilders, spawn } from '../card_builders';

/**
 * ArkhamDB encounter set codes of The Forgotten Age's sets that several of its scenarios shuffle
 * in: the Rainforest's locations and treacheries, the serpents, the expedition's blunders, the
 * Agents of Yig, the Guardians of Time and the poison.
 */
export const FORGOTTEN_AGE_SETS = {
  rainforest: encounterSetCode('rainforest'),
  serpents: encounterSetCode('serpents'),
  expedition: encounterSetCode('expedition'),
  agentsOfYig: encounterSetCode('agents_of_yig'),
  guardiansOfTime: encounterSetCode('guardians_of_time'),
  poison: encounterSetCode('poison'),
} as const;

/** ArkhamDB card codes of the shared sets' cards that setups and decks name. */
export const FORGOTTEN_AGE_CODES = {
  pathOfThorns: cardCode('04069'),
  riverCanyon: cardCode('04070'),
  ropeBridge: cardCode('04071'),
  serpentsHaven: cardCode('04072'),
  circuitousTrail: cardCode('04073'),
  templeOfTheFang: cardCode('04074'),
  overgrownRuins: cardCode('04075'),
  overgrowth: cardCode('04076'),
  snakeBite: cardCode('04080'),
  lostInTheWilds: cardCode('04081'),
  lowOnSupplies: cardCode('04082'),
  broodOfYig: cardCode('04083'),
  serpentFromYoth: cardCode('04084'),
  curseOfYig: cardCode('04085'),
  arrowsFromTheTrees: cardCode('04087'),
  poisoned: cardCode('04102'),
} as const;

const sets = FORGOTTEN_AGE_SETS;
const codes = FORGOTTEN_AGE_CODES;
const build = setBuilders(sets.rainforest);
const jungle = ['Jungle'];
const ancientRuins = ['Ancient', 'Ruins'];

/**
 * The shared sets' cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures. The Rainforest's locations are single-sided: they wait in the
 * exploration deck and come into play revealed. Only printed values and keywords are rules:
 * every treachery is marked `byHand`; the locations' forced abilities and costs ("check your
 * supplies"), the serpents' poison and the Agents of Yig's vengeance-scaled values are played
 * from the cards' details (`docs/tasks/README.md`, the recipe's first pass).
 */
export const forgottenAgeEncounterCardDefs: readonly CardStats[] = [
  build.location({
    code: codes.pathOfThorns,
    name: 'Path of Thorns',
    singleSided: true,
    traits: jungle,
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['circle', 'diamond', 'triangle', 'tilde'],
  }),
  build.location({
    code: codes.riverCanyon,
    name: 'River Canyon',
    singleSided: true,
    traits: jungle,
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'diamond',
    connectsTo: ['circle', 'moon', 'heart', 'triangle', 'square'],
  }),
  build.location({
    code: codes.ropeBridge,
    name: 'Rope Bridge',
    singleSided: true,
    traits: jungle,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'moon',
    connectsTo: ['circle', 'diamond', 'heart', 't'],
  }),
  build.location({
    code: codes.serpentsHaven,
    name: "Serpent's Haven",
    singleSided: true,
    traits: jungle,
    shroud: 2,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['tilde', 'square', 'diamond', 'hourglass'],
  }),
  build.location({
    code: codes.circuitousTrail,
    name: 'Circuitous Trail',
    singleSided: true,
    traits: jungle,
    shroud: 1,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'heart',
    connectsTo: ['hourglass', 'diamond', 'moon', 't'],
  }),
  build.location({
    code: codes.templeOfTheFang,
    name: 'Temple of the Fang',
    singleSided: true,
    traits: ancientRuins,
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 2,
    symbol: 'tilde',
    connectsTo: ['square', 'triangle', 'double_slash'],
  }),
  build.location({
    code: codes.overgrownRuins,
    name: 'Overgrown Ruins',
    singleSided: true,
    traits: ancientRuins,
    shroud: 5,
    cluesPerInvestigator: 1,
    victory: 2,
    symbol: 't',
    connectsTo: ['moon', 'heart', 'double_slash'],
  }),
  build.treachery({
    code: codes.overgrowth,
    name: 'Overgrowth',
    traits: ['Obstacle'],
    quantity: 2,
    limit: 'onePerLocation',
    byHand: true,
  }),
  build.treachery({
    code: '04077',
    name: 'Voice of the Jungle',
    traits: ['Power'],
    quantity: 2,
    byHand: true,
  }),
  build.enemy({
    code: '04078',
    name: 'Pit Viper',
    set: sets.serpents,
    traits: ['Creature', 'Serpent'],
    fight: 3,
    evade: 3,
    health: fixed(1),
    damage: 1,
    horror: 0,
    vengeance: 1,
    quantity: 3,
  }),
  build.enemy({
    code: '04079',
    name: 'Boa Constrictor',
    set: sets.serpents,
    traits: ['Creature', 'Serpent'],
    fight: 4,
    evade: 2,
    health: fixed(4),
    damage: 1,
    horror: 1,
    vengeance: 2,
    keywords: [{ name: 'hunter' }],
  }),
  build.treachery({
    code: codes.snakeBite,
    name: 'Snake Bite',
    set: sets.serpents,
    traits: ['Hazard', 'Poison'],
    quantity: 3,
    byHand: true,
  }),
  build.treachery({
    code: codes.lostInTheWilds,
    name: 'Lost in the Wilds',
    set: sets.expedition,
    traits: ['Blunder'],
    quantity: 3,
    byHand: true,
  }),
  build.treachery({
    code: codes.lowOnSupplies,
    name: 'Low on Supplies',
    set: sets.expedition,
    traits: ['Blunder'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    byHand: true,
  }),
  build.enemy({
    code: codes.broodOfYig,
    name: 'Brood of Yig',
    set: sets.agentsOfYig,
    traits: ['Humanoid', 'Monster', 'Serpent'],
    fight: 2,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 1,
    quantity: 3,
    keywords: [{ name: 'hunter' }],
  }),
  build.enemy({
    code: codes.serpentFromYoth,
    name: 'Serpent from Yoth',
    set: sets.agentsOfYig,
    traits: ['Humanoid', 'Monster', 'Serpent'],
    fight: 3,
    evade: 3,
    health: fixed(5),
    damage: 1,
    horror: 2,
    victory: 1,
  }),
  build.treachery({
    code: codes.curseOfYig,
    name: 'Curse of Yig',
    set: sets.agentsOfYig,
    traits: ['Curse'],
    quantity: 2,
    byHand: true,
  }),
  build.enemy({
    code: '04086',
    name: 'Eztli Guardian',
    set: sets.guardiansOfTime,
    traits: ['Humanoid', 'Eztli'],
    fight: 4,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 0,
    quantity: 2,
    keywords: [
      spawn('Any empty location (Ancient, if able)'),
      { name: 'alert' },
      { name: 'aloof' },
    ],
  }),
  build.treachery({
    code: codes.arrowsFromTheTrees,
    name: 'Arrows from the Trees',
    set: sets.guardiansOfTime,
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
  }),
  build.treachery({
    code: '04101',
    name: 'Creeping Poison',
    set: sets.poison,
    traits: ['Poison'],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    byHand: true,
  }),
  // A weakness the scenarios put into a threat area from set aside, never drawn as an encounter
  // card: "You are poisoned" has no effect of its own, and other cards read it.
  {
    code: codes.poisoned,
    name: 'Poisoned',
    typeCode: 'treachery',
    traits: [trait('Poison')],
    encounterCode: sets.poison,
    quantity: 4,
    limit: 'onePerInvestigator',
    ...picturesOf(codes.poisoned, 'front'),
  },
];
