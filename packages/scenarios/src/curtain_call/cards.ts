import {
  addChaosToken,
  advanceAct,
  cardCode,
  cardDbFrom,
  decisionId,
  direct,
  eachInPlay,
  eachInZone,
  eachInvestigator,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  leadDecides,
  mapId,
  onChosen,
  onlyCopy,
  placeTokens,
  putLocationIntoPlay,
  randomCard,
  randomCards,
  removeDoomFrom,
  removeTokens,
  resetStageDeck,
  resignAction,
  resolutionId,
  setAside,
  setAsideCopy,
  spawnEnemyAt,
  takeHorror,
  thatCard,
  trait,
  whenAdvanced,
  whenEachUndefeatedInvestigatorResigned,
  whenEnemyDefeated,
  whenRevealed,
  whenVictoryDisplayHolds,
  victoryDisplay,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardStats,
  type ChaosToken,
  type LocationSymbol,
} from '@arkham/engine';
import { prey, setBuilders, spawn } from '../card_builders';
import { CARCOSA_SETS, carcosaEncounterCardDefs } from '../the_path_to_carcosa/encounter_sets';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';

/** ArkhamDB encounter set code of Curtain Call, The Path to Carcosa's first scenario. */
export const CURTAIN_CALL_SET = encounterSetCode('curtain_call');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const CURTAIN_CALL_CODES = {
  reference: cardCode('03043'),
  theThirdAct: cardCode('03044'),
  encore: cardCode('03045'),
  awakening: cardCode('03046'),
  /** The three versions of act 2, The Stranger: their backs differ (A City Aflame, …). */
  theStrangerACityAflame: cardCode('03047a'),
  theStrangerThePathIsMine: cardCode('03047b'),
  theStrangerTheShoresOfHali: cardCode('03047c'),
  curtainCall: cardCode('03048'),
  theatre: cardCode('03049'),
  lobby: cardCode('03050'),
  balcony: cardCode('03051'),
  backstage: cardCode('03052'),
  lightingBox: cardCode('03053'),
  boxOffice: cardCode('03054'),
  greenRoom: cardCode('03055'),
  dressingRoom: cardCode('03056'),
  rehearsalRoom: cardCode('03057'),
  trapRoom: cardCode('03058'),
  theManInThePallidMask: cardCode('03059'),
  royalEmissary: cardCode('03060'),
} as const;

/**
 * Curtain Call's two resolutions: R1, the investigators went to warn the police, and R2, they
 * didn't (act 3's reverse side, the investigators' choice).
 */
export const CURTAIN_CALL_RESOLUTIONS = {
  warnedThePolice: resolutionId('R1'),
  notToThePolice: resolutionId('R2'),
} as const;

/** Act 3b's question: warn the police (R1) or solve the mystery alone (R2). */
export const CURTAIN_CALL_DECISIONS = {
  warnThePolice: decisionId('curtainCall.warnThePolice'),
} as const;

/** The Ward Theatre, the scenario's one map. */
export const THE_WARD_THEATRE = mapId('wardTheatre');

const codes = CURTAIN_CALL_CODES;
const build = setBuilders(CURTAIN_CALL_SET);

/** The revealed names of the Lobby Doorways, the Private rooms off the Lobby. */
const LOBBY_DOORWAYS = ['Lighting Box', 'Box Office', 'Green Room'];
/** The revealed names of the Backstage Doorways, the Private rooms off Backstage. */
const BACKSTAGE_DOORWAYS = ['Dressing Room', 'Rehearsal Room', 'Trap Room'];

/**
 * "Put 2 of the set-aside [doorway] locations into play, at random" (the Lobby and Backstage as
 * they are revealed). The guide gives them no place, so the map puts each beside a location it
 * connects to; their symbols connect them to the hall they open from.
 */
const twoDoorwaysAtRandom = (doorways: readonly string[]): AbilityEffect =>
  onChosen(
    randomCards(eachInZone(setAside, { name: doorways }), 2),
    ...putLocationIntoPlay(thatCard(), THE_WARD_THEATRE),
  );

/**
 * A Private room behind a doorway: its unrevealed side reads `doorway`, its symbol connects it to
 * the hall it opens from only.
 */
const doorway = (
  doorwayName: 'Lobby Doorway' | 'Backstage Doorway',
  symbol: LocationSymbol,
  connectsTo: LocationSymbol,
) => ({
  unrevealedName: doorwayName,
  traits: ['Private'],
  symbol,
  connectsTo: [connectsTo],
});

/**
 * Act 1b: "Choose one of the set-aside locations, at random. Put that location into play, and
 * spawn the set-aside The Man in the Pallid Mask enemy at that location (instead of his normal
 * spawn location)." Advancing "to one of the 3 copies of act 2a, at random" is the setup's: it
 * builds the act deck with one version picked at random and leaves the other two out, unseen.
 */
const hisFinalBow = whenAdvanced(
  onChosen(
    randomCard(eachInZone(setAside, { typeCode: 'location' })),
    ...putLocationIntoPlay(thatCard(), THE_WARD_THEATRE),
    spawnEnemyAt(setAsideCopy(codes.theManInThePallidMask), thatCard()),
  ),
);

/**
 * The part of act 2b every version shares: "Instead of discarding The Man in the Pallid Mask, move
 * him to the Lobby. Add 2 [token] tokens to the chaos bag." The game defeats him before the
 * objective advances the act, so he comes back from the discard pile to the Lobby. The tokens stay
 * for the rest of the campaign, as the guide's resolution adds them to the campaign's bag. What the
 * horror on locations stands for afterwards ("each location with horror gains …") is played by
 * hand from the card.
 */
const backToTheLobby = (token: ChaosToken): AbilityEffect[] => [
  spawnEnemyAt(onlyCopy(codes.theManInThePallidMask), onlyCopy(codes.lobby)),
  addChaosToken(token, 'campaign'),
  addChaosToken(token, 'campaign'),
];

/** Act 2a, the same front on all three versions: "When The Man in the Pallid Mask would be discarded from play, advance." */
const strangerDefeated = whenEnemyDefeated(codes.theManInThePallidMask, advanceAct());

/**
 * Agenda 2a's "Forced – After Royal Emissary is added to the victory display: Remove all doom from
 * play and reset the agenda deck to agenda 1a. Then, place 3 doom on that agenda."
 */
const encore = whenVictoryDisplayHolds(
  eachInZone(victoryDisplay, { code: codes.royalEmissary }),
  1,
  removeTokens('currentAgenda', 'doom', 'all'),
  forEachCard(eachInPlay(), removeDoomFrom(thatCard(), 'all')),
  resetStageDeck('agenda', onlyCopy(codes.theThirdAct)),
  placeTokens('currentAgenda', 'doom', 3),
);

/**
 * Act 3's grant to the Lobby: "While The Man in the Pallid Mask is not in play, the Lobby gains:
 * '[action]: Resign.'"
 */
const resignFromTheLobby: CardAction = {
  ...resignAction(),
  condition: {
    kind: 'allOf',
    conditions: [
      { kind: 'currentCard', deck: 'act', codes: [codes.curtainCall] },
      { kind: 'countOf', of: eachInPlay({ code: codes.theManInThePallidMask }), max: 0 },
    ],
  },
};

/** The translation keys of act 3b's question. */
const warnThePoliceTexts = `scenario.${CURTAIN_CALL_DECISIONS.warnThePolice}`;

/**
 * Act 3b: "The investigators must decide (choose one): We have to warn the police about what's
 * going on! (→R1) – The police won't believe us. We have to solve this mystery on our own. (→R2)"
 */
const escapingTheTheatre = whenAdvanced(
  leadDecides(CURTAIN_CALL_DECISIONS.warnThePolice, `${warnThePoliceTexts}.prompt`, [
    {
      id: 'police',
      label: `${warnThePoliceTexts}.police`,
      effects: [endScenario(CURTAIN_CALL_RESOLUTIONS.warnedThePolice)],
    },
    {
      id: 'onOurOwn',
      label: `${warnThePoliceTexts}.onOurOwn`,
      effects: [endScenario(CURTAIN_CALL_RESOLUTIONS.notToThePolice)],
    },
  ]),
);

/**
 * Curtain Call's own cards as printed, entered by hand from ArkhamDB, with their connection
 * symbols read from the pictures. Rules are printed values, keywords and:
 * - agenda 1b spawning the Royal Emissary in the Theatre, from the set-aside cards or the victory
 *   display; agenda 2a's Encore (`encore`); agenda 2b's 100 horror that cannot be prevented;
 * - act 1b's random location with The Man in the Pallid Mask (`hisFinalBow`); act 2 advancing as
 *   he is defeated, each version moving him to the Lobby with its two chaos tokens for the rest of
 *   the campaign (`backToTheLobby`) and its horror: on the Theatre (A City Aflame), on each Private
 *   location (The Shores of Hali); act 3's resign at the Lobby while he is not in play, advancing
 *   once each investigator still in the game resigned, and its choice of resolution;
 * - the Lobby and Backstage putting two of their doorways into play at random as they are revealed.
 * By hand: The Path is Mine's horror on the location he was moved from (the game doesn't keep it),
 * what horror on locations does after act 2, act 3's spreading horror at round end, The Man in the
 * Pallid Mask's investigate to defeat him and the Royal Emissary's horror, and the locations'
 * other texts.
 */
export const curtainCallOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theThirdAct,
    name: 'The Third Act',
    stage: 1,
    doom: 6,
    abilities: [whenAdvanced(spawnEnemyAt(onlyCopy(codes.royalEmissary), onlyCopy(codes.theatre)))],
  }),
  build.agenda({
    code: codes.encore,
    name: 'Encore',
    stage: 2,
    doom: 6,
    abilities: [encore, whenAdvanced(direct(takeHorror(100, eachInvestigator())))],
  }),
  build.act({
    code: codes.awakening,
    name: 'Awakening',
    stage: 1,
    cluesPerInvestigator: 3,
    abilities: [hisFinalBow],
  }),
  build.act({
    code: codes.theStrangerACityAflame,
    name: 'The Stranger',
    stage: 2,
    abilities: [
      strangerDefeated,
      whenAdvanced(...backToTheLobby('cultist'), placeTokens(onlyCopy(codes.theatre), 'horror', 1)),
    ],
  }),
  build.act({
    code: codes.theStrangerThePathIsMine,
    name: 'The Stranger',
    stage: 2,
    abilities: [strangerDefeated, whenAdvanced(...backToTheLobby('tablet'))],
  }),
  build.act({
    code: codes.theStrangerTheShoresOfHali,
    name: 'The Stranger',
    stage: 2,
    abilities: [
      strangerDefeated,
      whenAdvanced(
        ...backToTheLobby('elderThing'),
        forEachCard(
          eachInPlay({ typeCode: 'location', trait: trait('Private') }),
          placeTokens(thatCard(), 'horror', 1),
        ),
      ),
    ],
  }),
  build.act({
    code: codes.curtainCall,
    name: 'Curtain Call',
    stage: 3,
    abilities: [whenEachUndefeatedInvestigatorResigned(advanceAct()), escapingTheTheatre],
  }),
  build.location({
    code: codes.theatre,
    name: 'Theatre',
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['diamond', 'triangle'],
  }),
  {
    ...build.location({
      code: codes.lobby,
      name: 'Lobby',
      shroud: 4,
      cluesPerInvestigator: 1,
      symbol: 'triangle',
      connectsTo: ['circle', 'square', 'plus'],
      abilities: [whenRevealed(twoDoorwaysAtRandom(LOBBY_DOORWAYS))],
      actions: [resignFromTheLobby],
    }),
    clues: fixed(1),
  },
  build.location({
    code: codes.balcony,
    name: 'Balcony',
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'square',
    connectsTo: ['circle', 'triangle'],
  }),
  {
    ...build.location({
      code: codes.backstage,
      name: 'Backstage',
      shroud: 3,
      cluesPerInvestigator: 1,
      symbol: 'diamond',
      connectsTo: ['circle', 'moon'],
      abilities: [whenRevealed(twoDoorwaysAtRandom(BACKSTAGE_DOORWAYS))],
    }),
    clues: fixed(1),
  },
  build.location({
    code: codes.lightingBox,
    name: 'Lighting Box',
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    ...doorway('Lobby Doorway', 'plus', 'triangle'),
  }),
  build.location({
    code: codes.boxOffice,
    name: 'Box Office',
    shroud: 2,
    cluesPerInvestigator: 0,
    ...doorway('Lobby Doorway', 'plus', 'triangle'),
  }),
  build.location({
    code: codes.greenRoom,
    name: 'Green Room',
    shroud: 5,
    cluesPerInvestigator: 1,
    victory: 1,
    ...doorway('Lobby Doorway', 'plus', 'triangle'),
  }),
  build.location({
    code: codes.dressingRoom,
    name: 'Dressing Room',
    shroud: 4,
    cluesPerInvestigator: 0,
    ...doorway('Backstage Doorway', 'moon', 'diamond'),
  }),
  build.location({
    code: codes.rehearsalRoom,
    name: 'Rehearsal Room',
    shroud: 1,
    cluesPerInvestigator: 1,
    victory: 1,
    ...doorway('Backstage Doorway', 'moon', 'diamond'),
  }),
  build.location({
    code: codes.trapRoom,
    name: 'Trap Room',
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    ...doorway('Backstage Doorway', 'moon', 'diamond'),
  }),
  build.enemy({
    code: codes.theManInThePallidMask,
    name: 'The Man in the Pallid Mask',
    traits: ['Humanoid', 'Elite'],
    unique: true,
    fight: 4,
    evade: 4,
    health: fixed(3),
    damage: 0,
    horror: 1,
    keywords: [spawn('Location farthest from all investigators'), { name: 'aloof' }],
  }),
  build.enemy({
    code: codes.royalEmissary,
    name: 'Royal Emissary',
    traits: ['Monster', 'Elite'],
    unique: true,
    fight: 4,
    evade: 2,
    health: fixed(4),
    damage: 2,
    horror: 0,
    victory: 2,
    keywords: [
      prey('Lowest [willpower]'),
      { name: 'massive' },
      { name: 'hunter' },
      { name: 'retaliate' },
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Carcosa sets it shuffles in (Evil
 * Portents, Delusions, Hauntings, Cult of the Yellow Sign) and Striking Fear and Rats (The
 * Gathering).
 */
export const curtainCallCardDefs: readonly CardStats[] = [
  ...curtainCallOwnCardDefs,
  ...carcosaEncounterCardDefs.filter(
    (card) =>
      card.encounterCode === CARCOSA_SETS.evilPortents ||
      card.encounterCode === CARCOSA_SETS.delusions ||
      card.encounterCode === CARCOSA_SETS.hauntings ||
      card.encounterCode === CARCOSA_SETS.cultOfTheYellowSign,
  ),
  ...theGatheringCardDefs.filter(
    (card) =>
      card.encounterCode === GATHERING_SETS.strikingFear ||
      card.encounterCode === GATHERING_SETS.rats,
  ),
];

/** Card data for Curtain Call; put it in the `EngineContext` to play it. */
export const curtainCallCards: CardDb = cardDbFrom(curtainCallCardDefs);
