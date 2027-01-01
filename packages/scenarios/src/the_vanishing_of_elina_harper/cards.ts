import {
  advanceAct,
  afterTest,
  anyInvestigator,
  atEndOfRound,
  beneath,
  cardCode,
  cardDbFrom,
  decisionId,
  drawCards,
  eachInPlay,
  eachInvestigator,
  eachInZone,
  encounterDeck,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  ifCondition,
  gainClues,
  gainResources,
  ifValue,
  leadDecides,
  objective,
  mapId,
  move,
  not,
  onChosen,
  onlyCopy,
  outOfGame,
  perInvestigator,
  placeCluesOn,
  placeCluesOnSelf,
  placeDoomOnSelf,
  playAreaOf,
  putLocationIntoPlay,
  recordStory,
  rememberedOf,
  rememberThat,
  removeDoomFrom,
  replaceStageDeck,
  resignAction,
  resolutionId,
  revealLocation,
  scenarioDeck,
  scenarioDeckName,
  searchDeck,
  self,
  setAside,
  setAsideCopy,
  shuffleEncounterDiscard,
  shuffleEncounterTopInto,
  shuffleScenarioDeck,
  skillTest,
  spawnEnemyAt,
  takeCluesFrom,
  takeDamage,
  takeHorror,
  thatCard,
  thereAre,
  tokensOn,
  timesValueOf,
  tokensItCarried,
  trait,
  turnOver,
  victoryDisplay,
  whenAdvanced,
  whenRevealed,
  yes,
  youMustEither,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardCode,
  type CardDb,
  type CardStats,
  type ChoiceOption,
  type GridCell,
  type KeywordGrant,
  type LocationSymbol,
  type Modifier,
  cardSteps,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  innsmouthEncounterCardDefs,
  INNSMOUTH_CODES,
} from '../the_innsmouth_conspiracy/encounter_sets';
import {
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  outForBlood,
  underlinedHideout,
} from '../the_innsmouth_conspiracy/story';
import {
  MIDNIGHT_MASKS_CODES,
  MIDNIGHT_MASKS_SETS,
  theMidnightMasksCardDefs,
} from '../the_midnight_masks/cards';

/** ArkhamDB encounter set code of The Vanishing of Elina Harper, The Innsmouth Conspiracy's second scenario. */
export const VANISHING_OF_ELINA_HARPER_SET = encounterSetCode('the_vanishing_of_elina_harper');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const VANISHING_OF_ELINA_HARPER_CODES = {
  reference: cardCode('07056'),
  decrepitDecay: cardCode('07057'),
  growingSuspicion: cardCode('07058'),
  franticPursuit: cardCode('07059'),
  theSearchForAgentHarper: cardCode('07060'),
  theRescue: cardCode('07061'),
  findingAgentHarper: cardCode('07062a'),
  angryMob: cardCode('07062b'),
  marshRefinery: cardCode('07063'),
  gilmanHouse: cardCode('07064'),
  innsmouthSquare: cardCode('07065'),
  innsmouthHarbour: cardCode('07066'),
  firstNationalGrocery: cardCode('07067'),
  fishStreetBridge: cardCode('07068'),
  theLittleBookshop: cardCode('07069'),
  esotericOrderOfDagon: cardCode('07070'),
  sawboneAlley: cardCode('07071'),
  shorewardSlums: cardCode('07072'),
  theHouseOnWaterStreet: cardCode('07073'),
  innsmouthJail: cardCode('07074'),
  newChurchGreen: cardCode('07075'),
  robertFriendly: cardCode('07076'),
  zadokAllen: cardCode('07077'),
  brianBurnham: cardCode('07078'),
  barnabasMarsh: cardCode('07079'),
  joyceLittle: cardCode('07080'),
  otheraGilman: cardCode('07081'),
  thomasDawson: cardCode('07082'),
  elinaHarper: cardCode('07083'),
} as const;

const codes = VANISHING_OF_ELINA_HARPER_CODES;

/** The [[Hideout]] trait. */
const HIDEOUT = trait('Hideout');

/**
 * The scenario's resolutions: R1 the mission failed (agenda 2 or 3 ran out, or an accusation
 * with nothing right), R2–R7 by the kidnapper once act 2 advances.
 */
export const VANISHING_OF_ELINA_HARPER_RESOLUTIONS = {
  missionFailed: resolutionId('R1'),
  brianBurnham: resolutionId('R2'),
  otheraGilman: resolutionId('R3'),
  joyceLittle: resolutionId('R4'),
  barnabasMarsh: resolutionId('R5'),
  zadokAllen: resolutionId('R6'),
  robertFriendly: resolutionId('R7'),
} as const;

/** The six Suspects, by the name the scenario's texts use for each. */
export type SuspectName = Exclude<
  keyof typeof VANISHING_OF_ELINA_HARPER_RESOLUTIONS,
  'missionFailed'
>;

/** The six Hideouts, by the name the scenario's texts use for each. */
export type HideoutName =
  | 'esotericOrderOfDagon'
  | 'sawboneAlley'
  | 'shorewardSlums'
  | 'theHouseOnWaterStreet'
  | 'innsmouthJail'
  | 'newChurchGreen';

/** The Leads deck: the Suspects and Hideouts not hidden beneath Finding Agent Harper. */
export const leadsDeck = scenarioDeckName('leads');

/**
 * The Suspect and the Hideout facedown beneath Finding Agent Harper: a scenario deck of their
 * own, which nothing draws from, so the players don't see them until the accusation.
 */
export const beneathFindingAgentHarper = scenarioDeckName('beneathFindingAgentHarper');

/** The streets of Innsmouth, the scenario's one map. */
export const INNSMOUTH_STREETS = mapId('innsmouth');

/**
 * The guide's layout: five columns a card apart, rows half a card apart. Locations sit at
 * (column, row) of that grid; the six free places of its corners and middles of top and bottom
 * rows are where Hideouts come into play.
 */
export const streetCell = (column: number, row: number): GridCell => cardSteps(column, row / 2);

/** The Hideouts' places: the guide's six dotted places, each the one nearest the streets it connects to. */
export const HIDEOUT_CELLS: Readonly<Record<HideoutName, GridCell>> = {
  esotericOrderOfDagon: streetCell(0, 0),
  newChurchGreen: streetCell(2, 0),
  theHouseOnWaterStreet: streetCell(4, 0),
  sawboneAlley: streetCell(0, 4),
  innsmouthJail: streetCell(2, 4),
  shorewardSlums: streetCell(4, 4),
};

/** One Suspect: its card, where its revelation puts it, and its resolution as the kidnapper. */
interface Suspect {
  name: SuspectName;
  code: CardCode;
  /** The location its revelation puts it into play at. */
  at: string;
}

/** The Suspects in the order Finding Agent Harper lists them. */
export const SUSPECTS: readonly Suspect[] = [
  { name: 'brianBurnham', code: codes.brianBurnham, at: 'First National Grocery' },
  { name: 'otheraGilman', code: codes.otheraGilman, at: 'Gilman House' },
  { name: 'joyceLittle', code: codes.joyceLittle, at: 'The Little Bookshop' },
  { name: 'barnabasMarsh', code: codes.barnabasMarsh, at: 'Marsh Refinery' },
  { name: 'zadokAllen', code: codes.zadokAllen, at: 'Fish Street Bridge' },
  { name: 'robertFriendly', code: codes.robertFriendly, at: 'Innsmouth Harbour' },
];

/** The Hideouts in the order Finding Agent Harper lists them, with their codes. */
export const HIDEOUTS: readonly { name: HideoutName; code: CardCode }[] = [
  { name: 'innsmouthJail', code: codes.innsmouthJail },
  { name: 'shorewardSlums', code: codes.shorewardSlums },
  { name: 'sawboneAlley', code: codes.sawboneAlley },
  { name: 'theHouseOnWaterStreet', code: codes.theHouseOnWaterStreet },
  { name: 'esotericOrderOfDagon', code: codes.esotericOrderOfDagon },
  { name: 'newChurchGreen', code: codes.newChurchGreen },
];

/** The translation key prefix of the scenario's own texts. */
const texts = 'scenario.theVanishingOfElinaHarper';

/**
 * "For the remainder of the scenario, this enemy is referred to as 'the kidnapper'": the table
 * remembers which Suspect it is from the accusation on, as the act and agendas read it.
 */
export const kidnapperIs = (suspect: SuspectName): string => `${texts}.kidnapper.${suspect}`;

/** The kidnapper is `suspect`. */
const kidnapperWas = (suspect: SuspectName): AbilityCondition => ({
  kind: 'valueOf',
  value: rememberedOf(kidnapperIs(suspect)),
  min: 1,
});

/** No Suspect is known as the kidnapper yet, or `suspect` isn't it. */
const notTheKidnapper = (suspect: SuspectName): AbilityCondition => not(kidnapperWas(suspect));

/** The card beneath Finding Agent Harper with `code`, if that is the one hidden there. */
const hiddenCopy = (code: CardCode) =>
  eachInZone(scenarioDeck(beneathFindingAgentHarper), { code });

/** `code` is the card hidden beneath Finding Agent Harper. */
const isHidden = (code: CardCode): AbilityCondition => thereAre(hiddenCopy(code), { min: 1 });

const build = setBuilders(VANISHING_OF_ELINA_HARPER_SET);
const innsmouth = ['Innsmouth'];

/**
 * A street of Innsmouth: unrevealed at first, with the same symbol and connections on both sides
 * as the guide's layout shows.
 */
function street(
  options: Omit<Parameters<typeof build.location>[0], 'traits' | 'unrevealedConnectsTo'> & {
    symbol: LocationSymbol;
    connectsTo: readonly LocationSymbol[];
    central?: true;
  },
): CardStats {
  const { central, ...rest } = options;
  return build.location({
    ...rest,
    traits: central ? [...innsmouth, 'Central'] : innsmouth,
    unrevealedSymbol: options.symbol,
    unrevealedConnectsTo: options.connectsTo,
  });
}

/** A Hideout: "Revelation – Put [it] into play" at its place on the map, revealed. */
function hideout(
  name: HideoutName,
  options: Omit<Parameters<typeof build.location>[0], 'traits' | 'victory'>,
): CardStats {
  return build.location({
    ...options,
    traits: [...innsmouth, 'Hideout'],
    victory: 1,
    abilities: [
      // Drawn, it enters play face up with its printed clues, as Tear Through Space does. Only
      // as it is drawn: turning face up in play, as the hidden one does at the accusation, opens
      // the same window.
      {
        ...whenRevealed({
          type: 'PutLocationIntoPlay',
          locationId: self(),
          mapId: INNSMOUTH_STREETS,
          at: HIDEOUT_CELLS[name],
          withClues: true,
        }),
        condition: thereAre(eachInPlay({ itself: true }), { max: 0 }),
      },
      ...(options.abilities ?? []),
    ],
  });
}

/**
 * The Suspects' "[action]: Parley. … take control of 1 of the clues on [it]. Then, if there are no
 * clues on [it], add [it] to the victory display", given what they ask first (`before`, a test
 * whose pass leads to it) and what their cost is. Act 2's "the kidnapper … cannot be parleyed
 * with" keeps the kidnapper's back.
 */
function suspectParley(
  suspect: SuspectName,
  { test, cost }: { test?: (onPass: AbilityEffect[]) => AbilityEffect; cost?: CardAction['cost'] },
): CardAction {
  const takeOne = [
    takeCluesFrom(self(), 1),
    forEachCard(
      eachInPlay({ itself: true, holding: { token: 'clue', max: 0 } }),
      move(thatCard(), victoryDisplay),
    ),
  ];
  return {
    designator: 'parley',
    condition: notTheKidnapper(suspect),
    ...(cost && { cost }),
    effects: test ? [test(takeOne)] : takeOne,
  };
}

/**
 * A Suspect: "Revelation – Put [it] into play at [its location], with 1 [per_investigator] clues
 * on [it]", aloof, Victory 0 (so it goes to the victory display as it is defeated), and its parley.
 * Aloof, it engages no one as its revelation puts it into play.
 */
function suspect(
  { name, code, at }: Suspect,
  stats: Pick<
    Parameters<typeof build.enemy>[0],
    'fight' | 'evade' | 'health' | 'damage' | 'horror'
  >,
  parley: CardAction,
): CardStats {
  return {
    ...build.enemy({
      code,
      name: SUSPECT_NAMES[name],
      unique: true,
      traits: ['Humanoid', 'Suspect', 'Elite'],
      ...stats,
      victory: 0,
      keywords: [{ name: 'aloof' }],
      abilities: [
        // The revelation puts it into play itself, so the clues land on it at its place: a
        // drawn enemy's own spawn would only come after the revelation.
        whenRevealed(
          spawnEnemyAt(self(), {
            ref: 'pick',
            among: { ref: 'eachInPlay', typeCode: 'location', name: at },
            chooser: 'you',
          }),
          placeCluesOnSelf(perInvestigator(1)),
        ),
      ],
      actions: [parley],
    }),
  };
}

/** The Suspects' printed names. */
const SUSPECT_NAMES: Readonly<Record<SuspectName, string>> = {
  brianBurnham: 'Brian Burnham',
  otheraGilman: 'Othera Gilman',
  joyceLittle: 'Joyce Little',
  barnabasMarsh: 'Barnabas Marsh',
  zadokAllen: 'Zadok Allen',
  robertFriendly: 'Robert Friendly',
};

const suspectsByName = Object.fromEntries(SUSPECTS.map((each) => [each.name, each])) as Record<
  SuspectName,
  Suspect
>;

/**
 * Each agenda's "Forced – If you defeat a [[Suspect]] enemy other than the kidnapper: Take control
 * of each clue on that enemy. Record in your Campaign Log (name of enemy) is out for blood.": one
 * ability for each Suspect, as each records its own name. The clues are the ones it carried as it
 * left play, and they go to the investigator who defeated it in a fight.
 */
const takeTheSuspectsClues: readonly Ability[] = SUSPECTS.map(({ name, code }) => ({
  window: { on: 'defeated', of: 'currentActOrAgenda', filter: { code } },
  condition: notTheKidnapper(name),
  effects: [
    timesValueOf(tokensItCarried('clue'), gainClues(1)),
    recordStory(outForBlood(name), yes),
  ],
}));

/**
 * Agenda 1b: "Shuffle the set-aside Winged One and both Hunting Nightgaunts into the encounter
 * deck, along with the encounter discard pile. If a decision to stick together is listed under
 * 'Memories Recovered': Choose an investigator to take control of the set-aside Thomas Dawson
 * story asset." The group chooses, the lead deciding.
 */
const theTownGrowsHostile: readonly Ability[] = [
  whenAdvanced(
    move(eachInZone(setAside, { code: INNSMOUTH_CODES.wingedOne }), encounterDeck, 'shuffled'),
    move(
      eachInZone(setAside, { code: MIDNIGHT_MASKS_CODES.huntingNightgaunt }),
      encounterDeck,
      'shuffled',
    ),
    shuffleEncounterDiscard(),
  ),
  ifCondition(
    {
      kind: 'story',
      story: {
        kind: 'listsName',
        key: INNSMOUTH_STORY.memoriesRecovered,
        name: INNSMOUTH_MEMORIES.aDecisionToStickTogether,
      },
    },
    whenAdvanced(move(setAsideCopy(codes.thomasDawson), playAreaOf(anyInvestigator()))),
  ),
];

/**
 * Act 1's "[fast] The investigators spend X [per_investigator] clues, as a group: Parley. Reveal the
 * top X cards of the Leads deck (to a maximum of 3) and draw 1 of them. Shuffle the rest back into
 * the Leads deck, along with the top card of the encounter deck. (Group limit once per round.)":
 * one free action whose taker picks X, each X offered while the group holds its clues and the
 * Leads deck as many cards. The drawn card resolves as an encounter card does, its revelation
 * putting a Suspect or a Hideout into play.
 */
const followALead: CardAction = {
  designator: 'parley',
  free: true,
  limit: { per: 'round', group: true },
  effects: [
    youMustEither(
      decisionId('theVanishingOfElinaHarper.leads'),
      `${texts}.leads.prompt`,
      ([1, 2, 3] as const).map((x): ChoiceOption => ({
        id: `top${x}`,
        label: `${texts}.leads.top${x}`,
        splitsClues: true,
        when: {
          kind: 'allOf',
          conditions: [
            { kind: 'valueOf', value: { kind: 'groupClues' }, min: perInvestigator(x) },
            thereAre(eachInZone(scenarioDeck(leadsDeck)), { min: x }),
          ],
        },
        effects: [
          { type: 'SpendCluesAsGroup', amount: perInvestigator(x) },
          onChosen(
            {
              ref: 'pick',
              among: eachInZone(scenarioDeck(leadsDeck), { top: x }),
              chooser: 'you',
            },
            {
              type: 'DrawCard',
              investigatorId: { ref: 'windowInvestigator' },
              from: scenarioDeck(leadsDeck),
              pick: { card: thatCard() },
            },
          ),
          shuffleScenarioDeck(leadsDeck),
          ...shuffleEncounterTopInto(leadsDeck, 1),
        ],
      })),
    ),
  ],
};

/**
 * The Accusation's setup of the final act and agenda, once at least one part was right: agenda 3
 * replaces the current agenda ("advance the agenda directly"; the act has already advanced to
 * act 2); the Hideout beneath Finding Agent Harper comes into play at its place with 1
 * [per_investigator] clues more and Elina Harper beneath it; the Suspect beneath it spawns there,
 * ignoring its revelation, and the table remembers it as the kidnapper; the Leads deck leaves the
 * game.
 */
const theRescueBegins: readonly AbilityEffect[] = [
  // "Advance the agenda directly": an agenda advancing removes all doom from each card in play
  // (Rules Reference, "Act Deck and Agenda Deck", step 1); the replaced agenda's own goes with it.
  // Our reading of "directly" (no ruling found): the replaced agenda's back is not resolved, so
  // agenda 1b's shuffle and Thomas Dawson are skipped when the Accusation comes before it.
  forEachCard(
    eachInPlay({ holding: { token: 'doom', min: 1 } }),
    removeDoomFrom(thatCard(), 'all'),
  ),
  replaceStageDeck('agenda', setAsideCopy(codes.franticPursuit)),
  // The kidnapper spawns inside the loop over the Hideouts, where the place is known by its code:
  // a location picked among those with Elina beneath would be picked before she is there.
  ...HIDEOUTS.flatMap(({ name, code }) =>
    forEachCard(
      hiddenCopy(code),
      ...hideoutRevealed(name, code),
      ...SUSPECTS.map((suspect) =>
        forEachCard(
          hiddenCopy(suspect.code),
          rememberThat(kidnapperIs(suspect.name)),
          spawnEnemyAt(thatCard(), onlyCopy(code)),
        ),
      ),
    ),
  ),
  // Card by card: a plain "each" here would repeat the whole accusation question once per card.
  forEachCard(eachInZone(scenarioDeck(leadsDeck)), move(thatCard(), outOfGame)),
];

/** The hidden Hideout `code` put into play at its place, with its clues and Elina Harper beneath. */
function hideoutRevealed(name: HideoutName, code: CardCode): AbilityEffect[] {
  return [
    ...putLocationIntoPlay(thatCard(), INNSMOUTH_STREETS, { at: HIDEOUT_CELLS[name] }),
    revealLocation(onlyCopy(code)),
    placeCluesOn(onlyCopy(code), perInvestigator(1)),
    move(setAsideCopy(codes.elinaHarper), beneath(onlyCopy(code))),
  ];
}

/**
 * "Because your accusation is partially correct: … Flip over the Finding Agent Harper reference
 * card and spawn the enemy on its other side at the Innsmouth Square."
 */
const angryMobSpawns: readonly AbilityEffect[] = [
  turnOver(setAsideCopy(codes.findingAgentHarper)),
  // The same card, read as the set-aside story card before it turns: no set-aside card prints
  // the Angry Mob until then.
  spawnEnemyAt(setAsideCopy(codes.findingAgentHarper), onlyCopy(codes.innsmouthSquare)),
];

/**
 * The Hideout question, asked once the Suspect is accused (`suspectRight` tells how that went):
 * neither part right, the investigators must resign, which ends the game with R1 as no resolution
 * does; one right, the Angry Mob, then the rescue; both, the rescue. Each Hideout offers the
 * version of its answer that fits whether it is the hidden one.
 */
function accuseHideout(suspectRight: boolean): AbilityEffect {
  const oneRight = [...angryMobSpawns, ...theRescueBegins];
  return leadDecides(
    decisionId('theVanishingOfElinaHarper.accuseHideout'),
    `${texts}.accuseHideout`,
    HIDEOUTS.flatMap(({ name, code }): ChoiceOption[] => [
      {
        id: `${name}.right`,
        label: `${texts}.hideout.${name}`,
        when: isHidden(code),
        effects: suspectRight ? [...theRescueBegins] : oneRight,
      },
      {
        id: `${name}.wrong`,
        label: `${texts}.hideout.${name}`,
        // "Nor can the hideout be a location that is currently in play."
        when: {
          kind: 'allOf',
          conditions: [not(isHidden(code)), thereAre(eachInPlay({ code }), { max: 0 })],
        },
        effects: suspectRight
          ? oneRight
          : [endScenario(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed)],
      },
    ]),
  );
}

/**
 * Act 1b: "Read Scenario Interlude: The Accusation": the lead accuses one Suspect, then one
 * Hideout (the guide's "choose the suspect you believe is guilty" and "the location you believe
 * the suspect is hiding at"). The Hideout question is part of the Suspect's answer, so its
 * options are weighed once the Suspect is known; each Suspect offers the version of its answer
 * that fits whether it is the hidden one. Whatever the outcome, the accusation reveals the hidden
 * Hideout, which the log underlines under "Possible Hideouts" for In Too Deep's black key; it is
 * recorded first, as a wrong accusation ends the game.
 */
const theAccusation = whenAdvanced(
  ...HIDEOUTS.map(({ name, code }) =>
    forEachCard(hiddenCopy(code), recordStory(underlinedHideout(name), yes)),
  ),
  leadDecides(
    decisionId('theVanishingOfElinaHarper.accuseSuspect'),
    `${texts}.accuseSuspect`,
    SUSPECTS.flatMap(({ name, code }): ChoiceOption[] => [
      {
        id: `${name}.right`,
        label: `${texts}.suspect.${name}`,
        when: isHidden(code),
        effects: [accuseHideout(true)],
      },
      {
        id: `${name}.wrong`,
        label: `${texts}.suspect.${name}`,
        // "The suspect cannot be an enemy who is currently in play or in the victory display."
        when: {
          kind: 'allOf',
          conditions: [
            not(isHidden(code)),
            thereAre(eachInPlay({ code }), { max: 0 }),
            thereAre(eachInZone(victoryDisplay, { code }), { max: 0 }),
          ],
        },
        effects: [accuseHideout(false)],
      },
    ]),
  ),
);

/**
 * Act 1's objective, "You may advance at the end of any round": the lead decides at each round's
 * end.
 */
const advanceWhenReady = objective(
  atEndOfRound(
    leadDecides(decisionId('theVanishingOfElinaHarper.accuse'), `${texts}.accuse.prompt`, [
      { id: 'accuse', label: `${texts}.accuse.now`, effects: [advanceAct()] },
      { id: 'wait', label: `${texts}.accuse.wait`, effects: [] },
    ]),
  ),
);

/** "The kidnapper is in the victory display." */
const kidnapperInTheVictoryDisplay: AbilityCondition = {
  kind: 'anyOf',
  conditions: SUSPECTS.map(({ name, code }) => ({
    kind: 'allOf',
    conditions: [kidnapperWas(name), thereAre(eachInZone(victoryDisplay, { code }), { min: 1 })],
  })),
};

/** "There are no clues on Elina Harper's location": the Hideout she is beneath. */
const elinasLocationCleared: AbilityCondition = thereAre(
  eachInPlay({
    typeCode: 'location',
    trait: HIDEOUT,
    beneathIt: { min: 1 },
    holding: { token: 'clue', max: 0 },
  }),
  { min: 1 },
);

/**
 * Act 2's objective: "If either the kidnapper is in the victory display, or there are no clues on
 * Elina Harper's location, advance (if there are 2 or more investigators in the game, both
 * conditions must be fulfilled, instead)." Checked as an enemy is defeated and as clues are
 * discovered, the two ways either changes.
 */
const rescueObjective: AbilityCondition = {
  kind: 'anyOf',
  conditions: [
    {
      kind: 'allOf',
      conditions: [
        thereAre(eachInvestigator(), { max: 1 }),
        { kind: 'anyOf', conditions: [kidnapperInTheVictoryDisplay, elinasLocationCleared] },
      ],
    },
    { kind: 'allOf', conditions: [kidnapperInTheVictoryDisplay, elinasLocationCleared] },
  ],
};

const rescueAbilities: readonly Ability[] = [
  {
    window: { on: 'defeated', of: 'currentActOrAgenda' },
    condition: rescueObjective,
    effects: [advanceAct()],
  },
  {
    window: { on: 'cluesDiscovered', of: 'currentActOrAgenda' },
    condition: rescueObjective,
    effects: [advanceAct()],
  },
  ...SUSPECTS.map(({ name }) =>
    ifValue(
      rememberedOf(kidnapperIs(name)),
      { min: 1 },
      whenAdvanced(endScenario(VANISHING_OF_ELINA_HARPER_RESOLUTIONS[name])),
    ),
  ),
];

/** Act 2's "The kidnapper loses aloof, gets +1 [per_investigator] health": for whichever Suspect it is. */
const kidnapperLosesAloof: readonly KeywordGrant[] = SUSPECTS.map(({ name, code }) => ({
  loses: 'aloof',
  of: 'eachEnemy',
  codes: [code],
  while: kidnapperWas(name),
}));

const kidnapperIsTougher: readonly Modifier[] = SUSPECTS.map(({ name, code }) => ({
  value: 'health',
  of: 'eachEnemy',
  matching: { code },
  by: perInvestigator(1),
  while: kidnapperWas(name),
}));

/**
 * The Vanishing of Elina Harper's own cards as printed, entered by hand from ArkhamDB, with the
 * connection symbols read from the card pictures. Rules are printed values, keywords and:
 * - each agenda's Forced on a defeated Suspect other than the kidnapper (`takeTheSuspectsClues`), agenda
 *   1b's shuffle and Thomas Dawson (`theTownGrowsHostile`), agendas 2b and 3b ending with R1;
 * - act 1's fast Parley on the Leads deck (`followALead`), its objective at each round's end
 *   (`advanceWhenReady`), the Accusation on its back (`theAccusation`);
 * - act 2's kidnapper losing aloof with +1 [per_investigator] health and no parley, its objective
 *   and its back's resolution by kidnapper (`rescueAbilities`);
 * - the Suspects' revelations at their locations with their clues, and their parleys
 *   (`suspectParley`); the Hideouts' revelations at their places with their clues;
 * - Marsh Refinery's, First National Grocery's and Fish Street Bridge's once-per-game actions,
 *   Innsmouth Square's resign, The Little Bookshop's Forced, Shoreward Slums' shroud and Forced.
 * By hand: Brian Burnham's discard cost, Gilman House's heal, Innsmouth Square's paid move, the
 * looks at the Leads deck (Innsmouth Harbour, New Church Green), the Esoteric Order of Dagon's,
 * The House on Water Street's and Innsmouth Jail's Forced, Sawbone Alley's Humanoid enemies,
 * the Angry Mob's "cannot make attacks of opportunity", Thomas Dawson's and Elina Harper's text
 * (Thomas Dawson taking up no ally slot included).
 */
export const vanishingOfElinaHarperOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.decrepitDecay,
    name: 'Decrepit Decay',
    stage: 1,
    doom: 6,
    abilities: [...takeTheSuspectsClues, ...theTownGrowsHostile],
  }),
  build.agenda({
    code: codes.growingSuspicion,
    name: 'Growing Suspicion',
    stage: 2,
    doom: 7,
    abilities: [
      ...takeTheSuspectsClues,
      whenAdvanced(endScenario(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed)),
    ],
  }),
  build.agenda({
    code: codes.franticPursuit,
    name: 'Frantic Pursuit',
    stage: 3,
    doom: 7,
    abilities: [
      ...takeTheSuspectsClues,
      whenAdvanced(endScenario(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed)),
    ],
  }),
  build.act({
    code: codes.theSearchForAgentHarper,
    name: 'The Search for Agent Harper',
    stage: 1,
    abilities: [advanceWhenReady, theAccusation],
    actions: [followALead],
  }),
  {
    ...build.act({
      code: codes.theRescue,
      name: 'The Rescue',
      stage: 2,
      abilities: [...rescueAbilities],
    }),
    modifiers: kidnapperIsTougher,
    keywordGrants: kidnapperLosesAloof,
  },
  {
    code: codes.findingAgentHarper,
    name: 'Finding Agent Harper',
    typeCode: 'story',
    traits: [],
    encounterCode: VANISHING_OF_ELINA_HARPER_SET,
    quantity: 1,
    back: codes.angryMob,
    ...picturesOf(codes.findingAgentHarper, 'front'),
  },
  build.enemy({
    code: codes.angryMob,
    name: 'Angry Mob',
    traits: ['Humanoid', 'Elite'],
    fight: 3,
    evade: 3,
    health: { fixed: 4, perInvestigator: 4 },
    damage: 1,
    horror: 1,
    victory: 0,
    keywords: [{ name: 'hunter' }, { name: 'massive' }, { name: 'retaliate' }],
  }),
  street({
    code: codes.marshRefinery,
    name: 'Marsh Refinery',
    symbol: 'circle',
    connectsTo: ['triangle', 'hourglass', 'moon', 'square', 'heart'],
    shroud: 1,
    cluesPerInvestigator: 1,
    actions: [{ actions: 2, effects: [drawCards(4)], limit: { per: 'game' } }],
  }),
  street({
    code: codes.gilmanHouse,
    name: 'Gilman House',
    symbol: 'diamond',
    connectsTo: ['triangle', 'comma', 'star', 'tilde', 't'],
    shroud: 2,
    cluesPerInvestigator: 1,
  }),
  street({
    code: codes.innsmouthSquare,
    name: 'Innsmouth Square',
    symbol: 'triangle',
    connectsTo: ['circle', 'diamond', 'star', 'hourglass', 'square', 't'],
    shroud: 4,
    cluesPerInvestigator: 1,
    central: true,
    actions: [resignAction()],
  }),
  street({
    code: codes.innsmouthHarbour,
    name: 'Innsmouth Harbour',
    symbol: 'moon',
    connectsTo: ['circle', 'hourglass', 'double_slash', 'heart'],
    shroud: 3,
    cluesPerInvestigator: 2,
  }),
  street({
    code: codes.firstNationalGrocery,
    name: 'First National Grocery',
    symbol: 'star',
    connectsTo: ['triangle', 'diamond', 'comma', 'square', 'plus'],
    shroud: 3,
    cluesPerInvestigator: 1,
    actions: [{ effects: [searchDeck([trait('Item')], { top: 6 })], limit: { per: 'game' } }],
  }),
  street({
    code: codes.fishStreetBridge,
    name: 'Fish Street Bridge',
    symbol: 'hourglass',
    connectsTo: ['triangle', 'circle', 'moon', 'double_slash', 't'],
    shroud: 2,
    cluesPerInvestigator: 1,
    actions: [{ actions: 2, effects: [gainResources(4)], limit: { per: 'game' } }],
  }),
  street({
    code: codes.theLittleBookshop,
    name: 'The Little Bookshop',
    symbol: 'comma',
    connectsTo: ['diamond', 'star', 'tilde', 'plus'],
    shroud: 2,
    cluesPerInvestigator: 2,
    abilities: [afterTest('investigate', 'fail', ...shuffleEncounterTopInto(leadsDeck, 1))],
  }),
  hideout('esotericOrderOfDagon', {
    code: codes.esotericOrderOfDagon,
    name: 'Esoteric Order of Dagon',
    symbol: 'plus',
    connectsTo: ['comma', 'star'],
    shroud: 3,
    cluesPerInvestigator: 1,
  }),
  hideout('sawboneAlley', {
    code: codes.sawboneAlley,
    name: 'Sawbone Alley',
    symbol: 'tilde',
    connectsTo: ['comma', 'diamond'],
    shroud: 2,
    cluesPerInvestigator: 2,
  }),
  hideout('shorewardSlums', {
    code: codes.shorewardSlums,
    name: 'Shoreward Slums',
    symbol: 'double_slash',
    connectsTo: ['hourglass', 'moon'],
    shroud: 5,
    cluesPerInvestigator: 1,
    modifiers: [{ value: 'shroud', of: 'self', by: { per: tokensOn(self(), 'doom'), by: -2 } }],
    abilities: [afterTest('investigate', 'fail', placeDoomOnSelf(1))],
  }),
  hideout('theHouseOnWaterStreet', {
    code: codes.theHouseOnWaterStreet,
    name: 'The House on Water Street',
    symbol: 'heart',
    connectsTo: ['circle', 'moon'],
    shroud: 1,
    cluesPerInvestigator: 2,
  }),
  hideout('innsmouthJail', {
    code: codes.innsmouthJail,
    name: 'Innsmouth Jail',
    symbol: 't',
    connectsTo: ['diamond', 'triangle', 'hourglass'],
    shroud: 4,
    cluesPerInvestigator: 1,
  }),
  hideout('newChurchGreen', {
    code: codes.newChurchGreen,
    name: 'New Church Green',
    symbol: 'square',
    connectsTo: ['circle', 'triangle', 'star'],
    shroud: 3,
    cluesPerInvestigator: 2,
  }),
  suspect(
    suspectsByName.robertFriendly,
    { fight: 4, evade: 1, health: fixed(4), damage: 2, horror: 1 },
    suspectParley('robertFriendly', {
      test: (onPass) => skillTest('agility', 2, { onPass, onFail: [takeDamage(1)] }),
    }),
  ),
  suspect(
    suspectsByName.zadokAllen,
    { fight: 4, evade: 2, health: fixed(5), damage: 2, horror: 0 },
    suspectParley('zadokAllen', {
      test: (onPass) => skillTest('agility', 3, { onPass }),
    }),
  ),
  // His cost, discarding cards with 3 skill icons among them, is the players' to pay.
  suspect(
    suspectsByName.brianBurnham,
    { fight: 3, evade: 5, health: fixed(3), damage: 1, horror: 0 },
    suspectParley('brianBurnham', {}),
  ),
  suspect(
    suspectsByName.barnabasMarsh,
    { fight: 3, evade: 2, health: fixed(4), damage: 1, horror: 2 },
    suspectParley('barnabasMarsh', {
      test: (onPass) => skillTest('willpower', 2, { onPass, onFail: [takeHorror(1)] }),
    }),
  ),
  suspect(
    suspectsByName.joyceLittle,
    { fight: 5, evade: 3, health: fixed(3), damage: 0, horror: 1 },
    suspectParley('joyceLittle', {
      test: (onPass) => skillTest('willpower', 3, { onPass }),
    }),
  ),
  suspect(
    suspectsByName.otheraGilman,
    { fight: 3, evade: 3, health: fixed(5), damage: 0, horror: 2 },
    suspectParley('otheraGilman', { cost: { spend: 'resources', amount: 3 } }),
  ),
  storyAsset(codes.thomasDawson, 'Thomas Dawson', ['Ally', 'Agency', 'Veteran'], 2),
  storyAsset(codes.elinaHarper, 'Elina Harper', ['Ally', 'Agency', 'Detective'], 3),
];

/** A story asset an investigator takes control of; its text is the players'. */
function storyAsset(
  code: CardCode,
  name: string,
  traits: readonly string[],
  health: number,
): CardStats {
  return {
    code,
    name,
    typeCode: 'asset',
    unique: true,
    traits: traits.map(trait),
    health: fixed(health),
    encounterCode: VANISHING_OF_ELINA_HARPER_SET,
    quantity: 1,
    ...picturesOf(code, 'front'),
  };
}

/**
 * Every card the scenario plays with: its own, the shared Innsmouth sets, The Midnight Masks'
 * treacheries, Nightgaunts and Locked Doors, and The Gathering's Chilling Cold.
 */
export const vanishingOfElinaHarperCardDefs: readonly CardStats[] = [
  ...vanishingOfElinaHarperOwnCardDefs,
  ...innsmouthEncounterCardDefs,
  ...theMidnightMasksCardDefs.filter(
    (card) =>
      card.encounterCode === MIDNIGHT_MASKS_SETS.theMidnightMasks ||
      card.encounterCode === MIDNIGHT_MASKS_SETS.nightgaunts ||
      card.encounterCode === MIDNIGHT_MASKS_SETS.lockedDoors,
  ),
  ...theGatheringCardDefs.filter((card) => card.encounterCode === GATHERING_SETS.chillingCold),
];

/** Card data for The Vanishing of Elina Harper; put it in the `EngineContext` to play it. */
export const vanishingOfElinaHarperCards: CardDb = cardDbFrom(vanishingOfElinaHarperCardDefs);

/** The Midnight Masks cards its setup leaves out of the encounter deck: the Masked Hunter. */
export const LEFT_OUT_OF_THE_MIDNIGHT_MASKS: readonly CardCode[] = [
  MIDNIGHT_MASKS_CODES.theMaskedHunter,
];
