import { cardCode, encounterSetCode, fixed, type CardCode, type CardStats } from '@arkham/engine';
import { prey, setBuilders } from '../card_builders';

/**
 * ArkhamDB encounter set codes of the Children of Blood sets that several of its scenarios
 * gather; each scenario's own set lives with that scenario. Later scenarios add theirs
 * (Bloodthirst, Sanguine Secrets, Stalked) as they are entered.
 */
export const CHILDREN_OF_BLOOD_SETS = {
  afflicted: encounterSetCode('afflicted'),
  agentsOfZburamoarte: encounterSetCode('agents_of_zburamoarte'),
  bloodBlight: encounterSetCode('blood_blight'),
  bloodMoon: encounterSetCode('blood_moon'),
  childrenOfBlood: encounterSetCode('children_of_blood'),
  hunted: encounterSetCode('hunted'),
  infected: encounterSetCode('infected'),
  misinformation: encounterSetCode('misinformation'),
  mongrels: encounterSetCode('mongrels'),
  preyedUpon: encounterSetCode('preyed_upon'),
  vermin: encounterSetCode('vermin'),
} as const;

/** ArkhamDB card codes of the shared cards that setups and resolutions refer to by name. */
export const CHILDREN_OF_BLOOD_CODES = {
  spawnOfZburamoarte: cardCode('13097'),
  nightFeeder: cardCode('13110'),
  /** The weakness a resolution makes investigators the bearer of. */
  theBloodBlight: cardCode('13118'),
  /** The story asset Friends in Low Places may give one investigator. */
  charlieKane: cardCode('13105'),
} as const;

const sets = CHILDREN_OF_BLOOD_SETS;
const codes = CHILDREN_OF_BLOOD_CODES;
const afflicted = setBuilders(sets.afflicted);
const agents = setBuilders(sets.agentsOfZburamoarte);
const bloodBlight = setBuilders(sets.bloodBlight);
const childrenOfBlood = setBuilders(sets.childrenOfBlood);
const hunted = setBuilders(sets.hunted);
const preyedUpon = setBuilders(sets.preyedUpon);

/** "Prey (most sealed [blood] tokens)": the players pick, as the engine counts no sealed tokens per prey yet. */
const mostSealedBlood = prey('most sealed [blood] tokens');

/**
 * The shared Children of Blood encounter cards as printed, entered by hand from ArkhamDB. Only
 * printed values and keywords are rules; every treachery is marked `byHand` and the enemies'
 * forced abilities and Predator are played from their details: the recipe's first pass
 * (`docs/tasks/README.md`), automated later (MC3.1, MC3.2).
 */
export const childrenOfBloodCardDefs: readonly CardStats[] = [
  afflicted.treachery({
    code: '13094',
    name: 'Frenzied Hunger',
    traits: ['Curse'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  afflicted.treachery({
    code: '13095',
    name: 'Torturous Transformation',
    traits: ['Power', 'Blight'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [{ damage: 1, horror: 1 }],
    revelationDoom: [],
  }),
  afflicted.treachery({
    code: '13096',
    name: 'Rotting Remains',
    traits: ['Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [{ damage: 0, horror: 1 }],
    revelationDoom: [],
  }),
  agents.enemy({
    code: codes.spawnOfZburamoarte,
    name: 'Spawn of Zburamoarte',
    traits: ['Humanoid', 'Monster'],
    fight: 4,
    evade: 3,
    health: fixed(5),
    damage: 2,
    horror: 1,
    victory: 1,
    quantity: 3,
    keywords: [{ name: 'hunter' }, { name: 'predator' }, mostSealedBlood],
  }),
  agents.treachery({
    code: '13098',
    name: 'Unnatural Strength',
    traits: ['Power'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  bloodBlight.treachery({
    code: '13099',
    name: 'Blighted Blood',
    traits: ['Curse', 'Blight'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  bloodBlight.treachery({
    code: '13100',
    name: 'Grisly Compulsion',
    traits: ['Power'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 2 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  setBuilders(sets.bloodMoon).treachery({
    code: '13101',
    name: 'Blood Moon',
    traits: ['Omen'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [{ damage: 0, horror: 2 }],
    revelationDoom: [],
  }),
  childrenOfBlood.enemy({
    code: '13103',
    name: 'Child of Blood',
    traits: ['Humanoid', 'Monster'],
    fight: 3,
    evade: 3,
    health: fixed(2),
    damage: 1,
    horror: 1,
    quantity: 3,
    keywords: [{ name: 'hunter' }, mostSealedBlood],
  }),
  childrenOfBlood.treachery({
    code: '13104',
    name: 'Grasping Hands',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 3 }],
    revelationWounds: [{ damage: 1, horror: 0 }],
    revelationDoom: [],
  }),
  hunted.treachery({
    code: '13106',
    name: 'Of the Night',
    traits: ['Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 4 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  hunted.treachery({
    code: '13107',
    name: 'Nowhere to Hide',
    traits: ['Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 4 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  setBuilders(sets.misinformation).treachery({
    code: '13108',
    name: 'Misinformation',
    traits: ['Scheme'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'intellect', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  setBuilders(sets.mongrels).enemy({
    code: '13109',
    name: 'Blood-Crazed Mongrel',
    traits: ['Creature', 'Monster'],
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 2,
    horror: 0,
    quantity: 3,
    keywords: [{ name: 'hunter' }, mostSealedBlood],
  }),
  preyedUpon.enemy({
    code: codes.nightFeeder,
    name: 'Night Feeder',
    traits: ['Humanoid', 'Monster'],
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 1,
    quantity: 3,
    keywords: [{ name: 'elusive' }, { name: 'hunter' }],
  }),
  preyedUpon.treachery({
    code: '13111',
    name: 'Feeding Grounds',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [{ damage: 0, horror: 2 }],
    revelationDoom: [],
  }),
  setBuilders(sets.vermin).enemy({
    code: '13117',
    name: 'Blood-Crazed Vermin',
    traits: ['Creature', 'Blight'],
    fight: 2,
    evade: 3,
    health: fixed(1),
    damage: 1,
    horror: 0,
    quantity: 3,
    keywords: [{ name: 'hunter' }, mostSealedBlood],
  }),
  setBuilders(sets.infected).treachery({
    code: codes.theBloodBlight,
    name: 'The Blood Blight',
    traits: ['Curse', 'Blight'],
    quantity: 4,
    weakness: true,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/**
 * Every copy of the Afflicted set's cards, which River of Blood shuffles into its encounter deck
 * with 3 or 4 investigators (`shuffleIntoEncounterDeck` takes one code per copy).
 */
export const AFFLICTED_COPIES: readonly CardCode[] = childrenOfBloodCardDefs
  .filter((card) => card.encounterCode === sets.afflicted)
  .flatMap((card) => Array<CardCode>(card.quantity ?? 1).fill(card.code));
