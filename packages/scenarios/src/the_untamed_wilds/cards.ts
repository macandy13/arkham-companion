import {
  cardCode,
  cardDbFrom,
  decisionId,
  encounterSetCode,
  endScenario,
  exploreAction,
  fixed,
  perInvestigator,
  resignAction,
  resolutionId,
  trait,
  whenAdvanced,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  FORGOTTEN_AGE_SETS,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';

/**
 * ArkhamDB encounter set codes of The Untamed Wilds, The Forgotten Age's first scenario: its own
 * set and the sets its setup gathers.
 */
export const UNTAMED_WILDS_SETS = {
  wilds: encounterSetCode('wilds'),
  ...FORGOTTEN_AGE_SETS,
  ancientEvils: GATHERING_SETS.ancientEvils,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const UNTAMED_WILDS_CODES = {
  reference: cardCode('04043'),
  expeditionIntoTheWild: cardCode('04044'),
  intruders: cardCode('04045'),
  exploringTheRainforest: cardCode('04046'),
  huntressOfTheEztli: cardCode('04047'),
  searchForTheRuins: cardCode('04048'),
  theGuardedRuins: cardCode('04049'),
  expeditionCamp: cardCode('04050'),
  alejandroVela: cardCode('04051'),
  ichtaca: cardCode('04052'),
  ruinsOfEztli: cardCode('04053'),
} as const;

/**
 * The Untamed Wilds' resolutions: R1 the investigators found the ruins with Ichtaca leading the
 * way (act 3a, Search for the Ruins), R2 after fighting her (act 3a, The Guarded Ruins).
 */
export const UNTAMED_WILDS_RESOLUTIONS = {
  ledByIchtaca: resolutionId('R1'),
  foughtIchtaca: resolutionId('R2'),
} as const;

/** Id of act 1's question as the round ends: spend the clues to advance? */
export const EXPLORING_THE_RAINFOREST_DECISION = decisionId(
  'theUntamedWilds.exploringTheRainforest',
);

const sets = UNTAMED_WILDS_SETS;
const codes = UNTAMED_WILDS_CODES;
const build = setBuilders(sets.wilds);

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols
 * read from the card pictures. Rules are printed values, keywords, the agendas' Explore action,
 * the Expedition Camp's Resign and the acts' advancing: act 1's clues at the end of the round,
 * acts 3a's at the Ruins of Eztli, each act 3a ending the scenario with its resolution. Act 1's
 * "at any non-Campsite locations" is not held yet: the round-end spend counts and takes the clues
 * of an investigator at the camp too, so the players answer "spend" only once the others hold
 * enough (follow-up MC6.6c, #2085). By hand: act 2's objectives and its reverse side, which advances to one of the two acts 3a with "Advance
 * to…" (The Guarded Ruins waits set aside), the agendas' reverse sides, the camp's map check,
 * the Ruins of Eztli's forced draw, Ichtaca's Parley and Alejandro Vela's abilities.
 */
const untamedWildsOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.expeditionIntoTheWild,
    name: 'Expedition into the Wild',
    stage: 1,
    doom: 6,
    actions: [exploreAction()],
  }),
  build.agenda({
    code: codes.intruders,
    name: 'Intruders',
    stage: 2,
    doom: 9,
    actions: [exploreAction()],
  }),
  build.act({
    code: codes.exploringTheRainforest,
    name: 'Exploring the Rainforest',
    stage: 1,
    advance: {
      kind: 'spendCluesAtRoundEnd',
      decision: EXPLORING_THE_RAINFOREST_DECISION,
      clues: perInvestigator(3),
    },
  }),
  build.act({ code: codes.huntressOfTheEztli, name: 'Huntress of the Eztli', stage: 2 }),
  build.act({
    code: codes.searchForTheRuins,
    name: 'Search for the Ruins',
    stage: 3,
    cluesPerInvestigator: 3,
    spentAt: codes.ruinsOfEztli,
    abilities: [whenAdvanced(endScenario(UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca))],
  }),
  build.act({
    code: codes.theGuardedRuins,
    name: 'The Guarded Ruins',
    stage: 3,
    cluesPerInvestigator: 2,
    spentAt: codes.ruinsOfEztli,
    abilities: [whenAdvanced(endScenario(UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca))],
  }),
  build.location({
    code: codes.expeditionCamp,
    name: 'Expedition Camp',
    traits: ['Campsite', 'Jungle'],
    shroud: 1,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['square', 'diamond', 'moon'],
    actions: [resignAction()],
  }),
  {
    code: codes.alejandroVela,
    name: 'Alejandro Vela',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Wayfarer')],
    // His printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(2),
    encounterCode: sets.wilds,
    quantity: 1,
    ...picturesOf(codes.alejandroVela, 'front'),
  },
  build.enemy({
    code: codes.ichtaca,
    name: 'Ichtaca',
    traits: ['Humanoid', 'Eztli', 'Elite'],
    unique: true,
    fight: 5,
    evade: 4,
    health: fixed(4),
    damage: 2,
    horror: 0,
    victory: 1,
    keywords: [{ name: 'alert' }, { name: 'retaliate' }],
  }),
  build.location({
    code: codes.ruinsOfEztli,
    name: 'Ruins of Eztli',
    singleSided: true,
    traits: ['Ancient', 'Ruins'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 2,
    symbol: 'hourglass',
    connectsTo: ['triangle', 'heart'],
  }),
];

/** Every card the scenario plays with: its own, the shared Forgotten Age sets and Ancient Evils. */
export const untamedWildsCardDefs: readonly CardStats[] = [
  ...untamedWildsOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
  // Ancient Evils is the Core Set's set, as The Gathering plays it.
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.ancientEvils),
];

/** Card data for The Untamed Wilds; put it in the `EngineContext` to play it. */
export const untamedWildsCards: CardDb = cardDbFrom(untamedWildsCardDefs);
