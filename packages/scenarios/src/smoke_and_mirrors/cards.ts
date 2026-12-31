import {
  direct,
  anInvestigator,
  advanceAct,
  afterDiscoveringClues,
  afterEngaging,
  afterEvadingSuccessfully,
  afterSucceedingHere,
  atEndOfPhase,
  beneath,
  attachToLocation,
  cardCode,
  type CardDb,
  cardDbFrom,
  type CardStats,
  codex,
  decisionId,
  discardSelf,
  drawCard,
  eachInvestigator,
  eachInvestigatorResigns,
  eachInZone,
  encounterSetCode,
  endScenario,
  enemyAttacks,
  fixed,
  youMustEither,
  loseActions,
  forEachPoint,
  fromSetAside,
  gainResources,
  gainSurge,
  heal,
  healAsset,
  ifNoCandidate,
  ifValue,
  ifYouHave,
  itsLocation,
  loseResources,
  moveEnemyTowards,
  nearestEnemy,
  perInvestigator,
  placeDoomOn,
  placeYourClues,
  plusDifficultyIf,
  plusDifficultyPer,
  putIntoThreatArea,
  reaction,
  readyCard,
  resignAction,
  resolutionId,
  moveTo,
  locationWith,
  parleyAction,
  placeCluesOn,
  searchDeck,
  self,
  SKILL_NAMES,
  skillTest,
  skillTestOfEither,
  statOf,
  takeDamage,
  takeHorror,
  thisLocation,
  tokensOn,
  trait,
  whenAdvanced,
  whenRevealed,
  victoryDisplay,
  whenVictoryDisplayHolds,
  you,
  yourLocation,
  whenRoundEnds,
} from '@arkham/engine';
import { decisionTextKey, prey, setBuilders } from '../card_builders';

/**
 * ArkhamDB encounter set codes of Smoke and Mirrors, the second scenario of the Core Set (2026)
 * campaign, Brethren of Ash: the scenario's own set plus the sets its setup gathers.
 */
export const SMOKE_AND_MIRRORS_SETS = {
  smokeAndMirrors: encounterSetCode('smoke_and_mirrors'),
  peopleOfArkham: encounterSetCode('people_of_arkham'),
  arkham: encounterSetCode('arkham_ch2'),
  arcaneLock: encounterSetCode('arcane_lock'),
  badWeather: encounterSetCode('bad_weather'),
  deadEnds: encounterSetCode('dead_ends'),
  flyingTerrors: encounterSetCode('flying_terrors'),
  gangsOfArkham: encounterSetCode('gangs_of_arkham'),
  whippoorwills: encounterSetCode('whippoorwills_ch2'),
} as const;

/** ArkhamDB card codes of the cards the scenario definition refers to by name. */
export const SMOKE_AND_MIRRORS_CODES = {
  arkhamAlive: cardCode('12134'),
  emergentEvils: cardCode('12135'),
  augursOfFlame: cardCode('12136'),
  markOfElokoss: cardCode('12137'),
  servantOfFlame: cardCode('12138'),
  davidRenfield: cardCode('12139'),
  corneliaAkely: cardCode('12140'),
  naomiOBannion: cardCode('12141'),
  sgtEarlMonroe: cardCode('12142'),
  abigailForeman: cardCode('12143'),
  margaretLiu: cardCode('12144'),
  downtownFirstBank: cardCode('12145'),
  downtownSanatorium: cardCode('12146'),
  uptownHospital: cardCode('12147'),
  uptownMagickShoppe: cardCode('12148'),
  northside: cardCode('12149'),
  easttown: cardCode('12150'),
  merchantDistrict: cardCode('12151'),
  waterfrontDistrict: cardCode('12152'),
  southside: cardCode('12153'),
  frenchHill: cardCode('12154'),
  miskatonicUniversityInFlames: cardCode('12155'),
  miskatonicUniversityQuietCampus: cardCode('12156'),
} as const;

/**
 * Smoke and Mirrors' resolutions as the campaign guide numbers them: Augurs of Flame's reverse
 * side leads to Resolution 1. Resolution 2 only follows another one, so no game ends with it
 * (`smokeAndMirrorsResolutions`).
 */
export const SMOKE_AND_MIRRORS_RESOLUTIONS = {
  culpritFound: resolutionId('R1'),
} as const;

/**
 * Id of the question a failed Downpour asks its drawer for each point failed: lose 1 action, or
 * place 1 of their clues on their location.
 */
export const DOWNPOUR_DECISION = decisionId('smokeAndMirrors.downpour');

/** Id of Arcane Lock's question to the investigator who tests to discard it: willpower or intellect? */
export const ARCANE_LOCK_DECISION = decisionId('smokeAndMirrors.arcaneLock');

/**
 * Id of Arkham Sanatorium's question to the investigator who uses its reaction: heal 1 horror
 * from an investigator at the Sanatorium, or from an [[Ally]] asset there?
 */
export const SANATORIUM_DECISION = decisionId('smokeAndMirrors.sanatorium');

const downpour = decisionTextKey(DOWNPOUR_DECISION);
const sanatorium = decisionTextKey(SANATORIUM_DECISION);

const codes = SMOKE_AND_MIRRORS_CODES;
const sets = SMOKE_AND_MIRRORS_SETS;
/** Builders for this scenario's own cards; ArkhamDB has the Core Set (2026)'s pictures as JPEGs. */
const build = setBuilders(sets.smokeAndMirrors, 'jpg');
const suspects = sets.peopleOfArkham;

/**
 * Hand-entered card data for Smoke and Mirrors, keyed by the real ArkhamDB codes; like Spreading
 * Flames', only names, codes, numbers, traits, keywords and abilities (test skills and
 * difficulties checked against ArkhamDB's Core Set (2026) data), no card text, JSON or images.
 * `arkhamdb_check.test.ts` holds the stats to ArkhamDB's data. The scenario reference card comes
 * with the scenario definition (`smokeAndMirrors`).
 *
 * The Arkham locations print the same symbol on both sides; the connections are read from the
 * revealed sides: ArkhamDB has no pictures of the unrevealed ones yet, so their tiles fall back to
 * the plain back until it does. The two Downtowns, the
 * two Uptowns and the two Miskatonic Universities share their names: setup puts one of each into
 * play and removes the other from the game.
 *
 * Effects the engine has no rule for yet are left out, so the players resolve them from the card
 * and the campaign guide:
 *
 * - the codex entries (each suspect's and the Servant of Flame's), read from the campaign guide:
 *   the suspects' reactions and Parley actions show theirs as a by-hand notice
 * - the Mark of Elokoss each investigator draws as Arkham Alive advances goes into their deck
 * - Mark of Elokoss' damage as its holder's turn ends (assigned to an asset if able)
 * - the Arkham locations' reactions and actions other than First Bank of Arkham's resource,
 *   Arkham Sanatorium's healing and Easttown's ally search (St. Mary's healing, a deck search, a
 *   clue for 5 resources, cards drawn, a charge or secret, a Tome or Spell played
 *   from the discard pile: MC2.3, MC2.4), and the damage Miskatonic
 *   University (In Flames) deals to allies
 */
export const smokeAndMirrorsCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.arkhamAlive,
    name: 'Arkham Alive',
    stage: 1,
    doom: 10,
    actions: [resignAction()],
    // "Each investigator draws 1 copy of the set-aside Mark of Elokoss": its revelation puts it
    // into their threat area, which makes them its bearer (Grimoire, "Weakness"); adding it to
    // their deck for the rest of the campaign is done by hand.
    abilities: [
      whenAdvanced(
        ...fromSetAside([codes.markOfElokoss], {
          kind: 'threatArea',
          investigatorId: { ref: 'eachInvestigator' },
        }),
      ),
    ],
  }),
  build.agenda({
    code: codes.emergentEvils,
    name: 'Emergent Evils',
    stage: 2,
    doom: 8,
    actions: [resignAction()],
    abilities: [whenAdvanced(eachInvestigatorResigns())],
  }),
  build.act({
    code: codes.augursOfFlame,
    name: 'Augurs of Flame',
    stage: 1,
    actions: [
      {
        cost: { spend: 'groupClues', amount: perInvestigator(2) },
        effects: [drawCard(beneath(yourLocation()))],
      },
    ],
    abilities: [
      whenVictoryDisplayHolds(
        eachInZone([victoryDisplay, beneath(self())], {
          trait: trait('Elite'),
        }),
        6,
        advanceAct(),
      ),
      whenAdvanced(endScenario(SMOKE_AND_MIRRORS_RESOLUTIONS.culpritFound)),
    ],
  }),
  build.treachery({
    code: codes.markOfElokoss,
    name: 'Mark of Elokoss',
    traits: ['Curse'],
    quantity: 4,
    weakness: true,
    abilities: [whenRevealed(putIntoThreatArea())],
    actions: [{ actions: 2, effects: [discardSelf()] }],
  }),
  build.enemy({
    code: codes.servantOfFlame,
    name: 'Servant of Flame',
    traits: ['Humanoid', 'Cultist', 'Elite'],
    fight: 4,
    evade: 4,
    health: perInvestigator(5),
    damage: 2,
    horror: 2,
    victory: 1,
    unique: true,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }, { name: 'elusive' }],
  }),
  build.enemy({
    code: codes.davidRenfield,
    name: 'David Renfield',
    set: suspects,
    traits: ['Humanoid', 'Silver Twilight', 'Elite'],
    fight: 1,
    evade: 4,
    health: fixed(5),
    damage: 0,
    horror: 1,
    victory: 1,
    unique: true,
    keywords: [{ name: 'aloof' }],
    abilities: [reaction(afterSucceedingHere({ action: 'investigate' }, codex(1)))],
  }),
  build.enemy({
    code: codes.corneliaAkely,
    name: 'Cornelia Akely',
    set: suspects,
    traits: ['Humanoid', 'Worker', 'Elite'],
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 0,
    victory: 1,
    unique: true,
    keywords: [{ name: 'alert' }],
    abilities: [reaction(afterEvadingSuccessfully(readyCard(self()), codex(2)))],
  }),
  build.enemy({
    code: codes.naomiOBannion,
    name: "Naomi O'Bannion",
    set: suspects,
    traits: ['Humanoid', 'Syndicate', 'Elite'],
    fight: 4,
    evade: 2,
    health: fixed(5),
    damage: 1,
    horror: 1,
    victory: 1,
    unique: true,
    keywords: [{ name: 'retaliate' }],
    actions: [
      parleyAction({
        cost: { spend: 'resources', amount: perInvestigator(1) },
        effects: [codex(3)],
      }),
    ],
  }),
  build.enemy({
    code: codes.sgtEarlMonroe,
    name: 'Sgt. Earl Monroe',
    set: suspects,
    traits: ['Humanoid', 'Police', 'Elite'],
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    unique: true,
    keywords: [{ name: 'elusive' }],
    actions: [
      parleyAction({
        effects: [
          skillTest('combat', 4, {
            difficultyChanges: [plusDifficultyPer(tokensOn(self(), 'damage'), -1)],
            onPass: [codex(4)],
          }),
        ],
      }),
    ],
  }),
  build.enemy({
    code: codes.abigailForeman,
    name: 'Abigail Foreman',
    set: suspects,
    traits: ['Humanoid', 'Miskatonic', 'Elite'],
    fight: 2,
    evade: 4,
    health: fixed(4),
    damage: 0,
    horror: 1,
    victory: 1,
    unique: true,
    keywords: [{ name: 'aloof' }],
    actions: [
      parleyAction({
        effects: [
          skillTest('intellect', 0, {
            difficultyChanges: [plusDifficultyPer(tokensOn(thisLocation(), 'clue'))],
            onPass: [placeCluesOn(thisLocation(), 1), codex(5)],
          }),
        ],
      }),
    ],
  }),
  build.enemy({
    code: codes.margaretLiu,
    name: 'Margaret Liu',
    set: suspects,
    traits: ['Humanoid', 'Socialite', 'Elite'],
    fight: 1,
    evade: 5,
    health: fixed(3),
    damage: 0,
    horror: 1,
    victory: 1,
    unique: true,
    keywords: [{ name: 'aloof' }],
    abilities: [reaction(afterSucceedingHere({ by: 2 }, codex(6)))],
  }),
  build.location({
    code: codes.downtownFirstBank,
    name: 'Downtown',
    set: sets.arkham,
    symbol: 'triangle',
    connectsTo: ['moon', 't'],
    traits: ['Arkham'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    abilities: [reaction(afterDiscoveringClues(gainResources(1)))],
  }),
  build.location({
    code: codes.downtownSanatorium,
    name: 'Downtown',
    set: sets.arkham,
    symbol: 'triangle',
    connectsTo: ['moon', 't'],
    traits: ['Arkham'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    abilities: [
      reaction(
        afterDiscoveringClues(
          youMustEither(SANATORIUM_DECISION, `${sanatorium}.prompt`, [
            {
              id: 'investigator',
              label: `${sanatorium}.investigator`,
              effects: [heal('horror', 1, anInvestigator({ at: thisLocation() }))],
            },
            {
              id: 'ally',
              label: `${sanatorium}.ally`,
              effects: [healAsset('horror', 1, trait('Ally'))],
            },
          ]),
        ),
      ),
    ],
  }),
  build.location({
    code: codes.uptownHospital,
    name: 'Uptown',
    set: sets.arkham,
    symbol: 'plus',
    connectsTo: ['diamond', 'square'],
    traits: ['Arkham'],
    shroud: 2,
    cluesPerInvestigator: 2,
  }),
  build.location({
    code: codes.uptownMagickShoppe,
    name: 'Uptown',
    set: sets.arkham,
    symbol: 'plus',
    connectsTo: ['diamond', 'square'],
    traits: ['Arkham'],
    shroud: 3,
    cluesPerInvestigator: 2,
  }),
  build.location({
    code: codes.northside,
    name: 'Northside',
    set: sets.arkham,
    symbol: 't',
    connectsTo: ['diamond', 'triangle'],
    traits: ['Arkham'],
    shroud: 3,
    cluesPerInvestigator: 2,
  }),
  build.location({
    code: codes.easttown,
    name: 'Easttown',
    set: sets.arkham,
    symbol: 'moon',
    connectsTo: ['circle', 'triangle', 'spade'],
    traits: ['Arkham'],
    shroud: 2,
    cluesPerInvestigator: 1,
    abilities: [
      reaction(
        ifValue(
          tokensOn(self(), 'clue'),
          { max: 0 },
          afterDiscoveringClues(searchDeck([trait('Ally')], { play: true })),
        ),
        { per: 'game' },
      ),
    ],
  }),
  build.location({
    code: codes.merchantDistrict,
    name: 'Merchant District',
    set: sets.arkham,
    symbol: 'circle',
    connectsTo: ['moon', 'diamond', 'square', 'spade'],
    traits: ['Arkham', 'Central'],
    shroud: 3,
    cluesPerInvestigator: 1,
    actions: [
      {
        free: true,
        limit: { per: 'round' },
        condition: {
          kind: 'allOf',
          conditions: [
            { kind: 'turn', of: you() },
            { kind: 'countOf', of: eachInvestigator(), min: 1, max: 2 },
          ],
        },
        effects: [moveTo(locationWith({ connected: true }))],
      },
    ],
  }),
  build.location({
    code: codes.waterfrontDistrict,
    name: 'Waterfront District',
    set: sets.arkham,
    symbol: 'spade',
    connectsTo: ['circle', 'moon'],
    traits: ['Arkham'],
    shroud: 1,
    cluesPerInvestigator: 1,
    victory: 1,
    modifiers: [{ value: 'actionCost', of: 'self', actions: ['investigate'], by: 1 }],
  }),
  build.location({
    code: codes.southside,
    name: 'Southside',
    set: sets.arkham,
    symbol: 'square',
    connectsTo: ['plus', 'hourglass', 'circle'],
    traits: ['Arkham'],
    shroud: 2,
    cluesPerInvestigator: 2,
  }),
  build.location({
    code: codes.frenchHill,
    name: 'French Hill',
    set: sets.arkham,
    symbol: 'hourglass',
    connectsTo: ['square'],
    traits: ['Arkham'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
  }),
  build.location({
    code: codes.miskatonicUniversityInFlames,
    name: 'Miskatonic University',
    set: sets.arkham,
    symbol: 'diamond',
    connectsTo: ['t', 'plus', 'circle'],
    traits: ['Arkham'],
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    // Direct damage, which the engine puts on the investigators; the players deal it to allies.
    abilities: [
      atEndOfPhase(
        'investigation',
        direct(takeDamage(1, eachInvestigator({ at: { ref: 'self' } }))),
      ),
    ],
  }),
  build.location({
    code: codes.miskatonicUniversityQuietCampus,
    name: 'Miskatonic University',
    set: sets.arkham,
    symbol: 'diamond',
    connectsTo: ['t', 'plus', 'circle'],
    traits: ['Arkham'],
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
  }),
  build.treachery({
    code: '12157',
    name: 'Arcane Lock',
    set: sets.arcaneLock,
    traits: ['Hex', 'Obstacle'],
    quantity: 2,
    limit: 'onePerLocation',
    abilities: [whenRevealed(attachToLocation())],
    modifiers: [{ value: 'actionCost', of: 'host', actions: ['enter', 'leave'], by: 1 }],
    actions: [
      {
        effects: [
          skillTestOfEither(ARCANE_LOCK_DECISION, ['willpower', 'intellect'], 4, {
            onPass: [discardSelf()],
          }),
        ],
      },
    ],
  }),
  build.treachery({
    code: '12158',
    name: 'Downpour',
    set: sets.badWeather,
    traits: ['Hazard'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('agility', 3, {
          onFail: [
            forEachPoint(
              youMustEither(DOWNPOUR_DECISION, `${downpour}.prompt`, [
                { id: 'action', label: `${downpour}.action`, effects: [loseActions(1)] },
                { id: 'clue', label: `${downpour}.clue`, effects: [placeYourClues(1)] },
              ]),
            ),
          ],
        }),
      ),
    ],
  }),
  build.treachery({
    code: '12159',
    name: 'Flash Flood',
    set: sets.badWeather,
    traits: ['Hazard'],
    quantity: 2,
    modifiers: [{ value: 'shroud', of: 'host', by: 4 }],
    abilities: [whenRevealed(attachToLocation()), whenRoundEnds(discardSelf())],
  }),
  build.treachery({
    code: '12160',
    name: 'Raising Suspicions',
    set: sets.deadEnds,
    traits: ['Blunder'],
    quantity: 2,
    // "If no doom was placed by this effect" happens exactly when no enemy is without doom.
    abilities: [
      whenRevealed(placeDoomOn(nearestEnemy({ withoutToken: 'doom' }), 1)),
      ifNoCandidate(nearestEnemy({ withoutToken: 'doom' }), whenRevealed(gainSurge())),
    ],
  }),
  build.treachery({
    code: '12161',
    name: 'Red Herring',
    set: sets.deadEnds,
    traits: ['Scheme'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('intellect', 2, {
          difficultyChanges: [
            plusDifficultyIf({ kind: 'valueOf', value: statOf(you(), 'clue'), min: 2 }, 2),
          ],
          onFail: [takeHorror(1), placeYourClues(1)],
        }),
      ),
    ],
  }),
  build.enemy({
    code: '12162',
    name: 'Bat Horror',
    set: sets.flyingTerrors,
    traits: ['Monster'],
    fight: 3,
    evade: 4,
    health: fixed(4),
    damage: 1,
    horror: 1,
    quantity: 2,
    keywords: [{ name: 'hunter' }, { name: 'elusive' }],
  }),
  build.treachery({
    code: '12163',
    name: 'Aerial Pursuit',
    set: sets.flyingTerrors,
    traits: ['Scheme'],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    // "Moves once toward" is followed whatever the engagement, as Stop the Rite's.
    abilities: [
      whenRevealed(
        moveEnemyTowards(nearestEnemy({ withoutTrait: trait('Elite') }), yourLocation(), {
          forced: true,
          attacksIfItEngages: true,
        }),
      ),
    ],
  }),
  build.enemy({
    code: '12164',
    name: 'Rogue Gangster',
    set: sets.gangsOfArkham,
    traits: ['Humanoid', 'Syndicate'],
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 0,
    quantity: 2,
    keywords: [{ name: 'hunter' }, prey('Most resources'), { name: 'retaliate' }],
    // Both conditions are read as the engagement's window opens, so losing the last resource does
    // not also attack. Two Gangsters engaging at once with 1 resource left both take it instead of
    // the second attacking; the players resolve that rare case by hand.
    abilities: [
      ifYouHave('resource', { min: 1 }, afterEngaging(loseResources(1))),
      ifYouHave('resource', { max: 0 }, afterEngaging(enemyAttacks())),
    ],
  }),
  build.treachery({
    code: '12165',
    name: 'Crossfire',
    set: sets.gangsOfArkham,
    traits: ['Hazard'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('agility', 3, {
          onFail: [takeDamage(1, eachInvestigator({ at: itsLocation() }))],
        }),
      ),
    ],
  }),
  build.enemy({
    code: '12166',
    name: 'Whippoorwill',
    set: sets.whippoorwills,
    traits: ['Creature'],
    fight: 2,
    evade: 4,
    health: fixed(1),
    damage: 0,
    horror: 1,
    quantity: 3,
    keywords: [{ name: 'aloof' }, { name: 'hunter' }],
    modifiers: SKILL_NAMES.map((skill) => ({ value: skill, of: 'investigatorsHere', by: -1 })),
  }),
  build.treachery({
    code: '12167',
    name: 'Eager for Death',
    set: sets.whippoorwills,
    traits: ['Omen'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 2, {
          difficultyChanges: [plusDifficultyPer(statOf(you(), 'damage'))],
          onFail: [takeHorror(2)],
        }),
      ),
    ],
  }),
];

/** Card data for Smoke and Mirrors; put it in the `EngineContext` to play it. */
export const smokeAndMirrorsCards: CardDb = cardDbFrom(smokeAndMirrorsCardDefs);
