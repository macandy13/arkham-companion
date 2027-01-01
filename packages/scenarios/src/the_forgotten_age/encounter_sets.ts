import {
  afterDealingAttackDamage,
  aLocation,
  gainSurge,
  ifThereAre,
  limited,
  move,
  nextToDeck,
  afterYouExploreSuccessfully,
  ifValue,
  eachInPlay,
  enemyValueOf,
  enemyAttacks,
  thisLocation,
  whenEnemiesAttack,
  forEachInvestigator,
  type Ability,
  type AbilityEffect,
  attachTo,
  cardCode,
  damageAsset,
  decisionId,
  direct,
  discardAsset,
  discardSelf,
  atEndOfRound,
  self,
  placeResourcesOnSelf,
  removeResourcesFromSelf,
  drawTopEncounterCards,
  eachInZone,
  eachInvestigator,
  encounterSetCode,
  fixed,
  fromSetAside,
  loseResources,
  placeDoomOn,
  setAside,
  skillTest,
  putIntoThreatArea,
  atEndOfTurn,
  skillTestOfEither,
  takeDamage,
  thereAre,
  threatAreaOf,
  trait,
  whenRevealed,
  you,
  yourLocation,
  youMustEither,
  type CardStats,
  shuffleAssetIntoDeck,
  discardFromHand,
  plusDifficultyPer,
  tokensOn,
  forEachPoint,
  loseActions,
  takeHorror,
  vengeancePoints,
  nearestEnemy,
  onChosen,
  thatCard,
  heal,
  type CardAction,
  type AbilityCondition,
} from '@arkham/engine';
import { picturesOf, prey, setBuilders, spawn } from '../card_builders';
import { FORGOTTEN_AGE_SUPPLIES } from './supplies';
import { mayHave, mayLack } from './supply_checks';

/**
 * ArkhamDB encounter set codes of The Forgotten Age's sets that several of its scenarios shuffle
 * in: the Rainforest's locations and treacheries, the serpents, the expedition's blunders, the
 * Agents of Yig, the Guardians of Time, the poison, the Venom, Deadly Traps, Temporal Flux and
 * Forgotten Ruins sets of the temples, and the Pnakotic Brotherhood.
 */
export const FORGOTTEN_AGE_SETS = {
  rainforest: encounterSetCode('rainforest'),
  serpents: encounterSetCode('serpents'),
  expedition: encounterSetCode('expedition'),
  agentsOfYig: encounterSetCode('agents_of_yig'),
  guardiansOfTime: encounterSetCode('guardians_of_time'),
  poison: encounterSetCode('poison'),
  venom: encounterSetCode('venom'),
  traps: encounterSetCode('traps'),
  flux: encounterSetCode('flux'),
  ruins: encounterSetCode('ruins'),
  pnakoticBrotherhood: encounterSetCode('pnakotic_brotherhood'),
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
  voiceOfTheJungle: cardCode('04077'),
  shadowed: cardCode('04096'),
  snakescourge: cardCode('04099'),
  pitViper: cardCode('04078'),
  snakeBite: cardCode('04080'),
  lostInTheWilds: cardCode('04081'),
  lowOnSupplies: cardCode('04082'),
  broodOfYig: cardCode('04083'),
  serpentFromYoth: cardCode('04084'),
  curseOfYig: cardCode('04085'),
  eztliGuardian: cardCode('04086'),
  arrowsFromTheTrees: cardCode('04087'),
  finalMistake: cardCode('04088'),
  entombed: cardCode('04089'),
  aTearInTime: cardCode('04090'),
  lostInTime: cardCode('04091'),
  illOmen: cardCode('04092'),
  ancestralFear: cardCode('04093'),
  serpentsCall: cardCode('04100'),
  creepingPoison: cardCode('04101'),
  deepDark: cardCode('04094'),
  poisoned: cardCode('04102'),
  brotherhoodCultist: cardCode('04095'),
  wordsOfPower: cardCode('04097'),
} as const;

/** Ids of the choices the shared sets' cards ask: a treachery its drawer, a location's action its taker. */
export const FORGOTTEN_AGE_DECISIONS = {
  lowOnSupplies: decisionId('theForgottenAge.lowOnSupplies'),
  ancestralFear: decisionId('theForgottenAge.ancestralFear'),
  serpentsCall: decisionId('theForgottenAge.serpentsCall'),
  snakeBite: decisionId('theForgottenAge.snakeBite'),
  overgrowth: decisionId('theForgottenAge.overgrowth'),
  entombed: decisionId('theForgottenAge.entombed'),
  arrowsFromTheTrees: decisionId('theForgottenAge.arrowsFromTheTrees'),
  lostInTime: decisionId('theForgottenAge.lostInTime'),
  aTearInTime: decisionId('theForgottenAge.aTearInTime'),
  riverCanyon: decisionId('theForgottenAge.riverCanyon'),
  circuitousTrail: decisionId('theForgottenAge.circuitousTrail'),
} as const;

const choiceKey = 'scenario.theForgottenAge';

/** The investigators at River Canyon with damage to heal. */
const woundedAtTheCanyon = eachInvestigator({ at: self(), holding: { token: 'damage', min: 1 } });

/** Heals `amount` damage from one of them, whom the investigator taking the action picks. */
const healAtTheCanyon = (amount: number): AbilityEffect =>
  onChosen({ ref: 'pick', among: woundedAtTheCanyon, chooser: 'you' }, heal('damage', amount));

/**
 * River Canyon's "[action]: Heal 1 damage from an investigator at River Canyon. Check your supplies.
 * If you have a canteen, heal 2 additional damage. (Limit once per game.)" The canteen is the
 * taker's, so it is checked before `onChosen` makes the healed investigator the "you".
 */
const restAtTheCanyon: CardAction = {
  limit: { per: 'game' },
  condition: thereAre(woundedAtTheCanyon, { min: 1 }),
  effects: [
    youMustEither(FORGOTTEN_AGE_DECISIONS.riverCanyon, `${choiceKey}.riverCanyon.prompt`, [
      {
        id: 'canteen',
        label: `${choiceKey}.riverCanyon.canteen`,
        when: mayHave(FORGOTTEN_AGE_SUPPLIES.canteen, 'you'),
        effects: [healAtTheCanyon(3)],
      },
      {
        id: 'none',
        label: `${choiceKey}.riverCanyon.none`,
        when: mayLack(FORGOTTEN_AGE_SUPPLIES.canteen, 'you'),
        effects: [healAtTheCanyon(1)],
      },
    ]),
  ],
};

/** Every [[Cultist]] enemy in play, for Shadowed's "If there are no [[Cultist]] enemies in play". */
const cultistEnemies = eachInPlay({ typeCode: 'enemy', trait: trait('Cultist') });

/**
 * Arrows from the Trees' "Take 1 damage, plus 1 additional damage for each [[Ally]] asset you
 * control": assets are player cards the app doesn't hold, so the investigator the window names
 * says how many allies they control, from none to three; one with more takes the rest by hand.
 */
function arrowsFromTheTrees(): AbilityEffect {
  return youMustEither(
    FORGOTTEN_AGE_DECISIONS.arrowsFromTheTrees,
    `${choiceKey}.arrowsFromTheTrees.prompt`,
    [0, 1, 2, 3].map((allies) => ({
      id: `allies${allies}`,
      label: `${choiceKey}.arrowsFromTheTrees.allies${allies}`,
      effects: [takeDamage(1 + allies)],
    })),
  );
}

const sets = FORGOTTEN_AGE_SETS;
const codes = FORGOTTEN_AGE_CODES;
const build = setBuilders(sets.rainforest);
const jungle = ['Jungle'];
const ancientRuins = ['Ancient', 'Ruins'];

/**
 * "If you are not poisoned, put a set-aside Poisoned weakness into play in your threat area": a
 * second Poisoned can't enter a threat area that holds one (Limit 1 per investigator), so this
 * changes nothing for a poisoned investigator.
 */
export const becomePoisoned = (): AbilityEffect[] =>
  fromSetAside([codes.poisoned], threatAreaOf(you()));

/** "If there are 3 or more vengeance points in the victory display" (The Doom of Eztli, The Depths of Yoth, Serpent Guardian). */
export const threeVengeancePoints: AbilityCondition = {
  kind: 'valueOf',
  value: vengeancePoints(),
  min: 3,
};

/** "If you are poisoned": a Poisoned weakness is in your threat area. */
export const youArePoisoned = thereAre(eachInZone(threatAreaOf(you()), { code: codes.poisoned }), {
  min: 1,
});

/**
 * "Forced - After [this enemy] deals you damage from its attack: If you are not poisoned, put a
 * set-aside Poisoned weakness into play in your threat area" (Pit Viper, Serpent of Tenochtitlán).
 */
export const poisonsWithItsAttack: Ability = afterDealingAttackDamage(...becomePoisoned());

/**
 * The shared sets' cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures. The Rainforest's locations are single-sided: they wait in the
 * exploration deck and come into play revealed. Rules are printed values, keywords, the
 * revelations of Low on Supplies, Ancestral Fear, Serpent's Call, Snake Bite, Lost in Time and
 * A Tear in Time, whose choices the drawer makes, Final Mistake's test, Words of Power, which keeps its investigator from damaging enemies with doom at their location and discovering clues there until two actions discard it, Creeping Poison's damage to each poisoned investigator, and Overgrowth, which
 * keeps everyone at its location from exploring until a combat or intellect (4) test discards it,
 * and Lost in the Wilds, whose failed test costs 1 horror per point and keeps its drawer from
 * moving or exploring until the end of their turn, Pit Viper's poison (`poisonsWithItsAttack`), Shadowed's doom and test on the nearest Cultist, and the Brotherhood Cultist's +1 fight and evade per doom; River Canyon's action; every other treachery is marked `byHand`; the other locations' forced abilities and costs ("check
 * your supplies"), the Agents of Yig's vengeance-scaled values and
 * the doom the Brotherhood Cultist gains as it is attacked are played from the cards' details (`docs/tasks/README.md`, the recipe's first pass).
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
    actions: [restAtTheCanyon],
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
    costWhileHere: {
      resources: 3,
      owed: mayLack(FORGOTTEN_AGE_SUPPLIES.compass, { at: self() }),
      waived: mayHave(FORGOTTEN_AGE_SUPPLIES.compass, { at: self() }),
      question: {
        id: FORGOTTEN_AGE_DECISIONS.circuitousTrail,
        prompt: 'scenario.theForgottenAge.circuitousTrail.prompt',
        pay: 'scenario.theForgottenAge.circuitousTrail.none',
        cannotPay: 'scenario.theForgottenAge.circuitousTrail.cannotPay',
        waive: 'scenario.theForgottenAge.circuitousTrail.compass',
      },
    },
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
    abilities: [whenRevealed(attachTo(yourLocation()))],
    actions: [
      {
        effects: [
          skillTestOfEither(FORGOTTEN_AGE_DECISIONS.overgrowth, ['combat', 'intellect'], 4, {
            onPass: [discardSelf()],
          }),
        ],
      },
    ],
    restrictions: [{ cannot: 'explore', of: 'host' }],
  }),
  build.treachery({
    code: codes.voiceOfTheJungle,
    name: 'Voice of the Jungle',
    traits: ['Power'],
    quantity: 2,
    // "At the end of your turn, if you did not successfully explore this turn: Take 1 horror." A
    // successful exploration leaves 1 resource on the card; the turn's end deals the horror only
    // without one, then clears them, so the table sees that the turn's exploration counted.
    abilities: [
      whenRevealed(putIntoThreatArea()),
      afterYouExploreSuccessfully(placeResourcesOnSelf(1)),
      ifValue(tokensOn(self(), 'resource'), { max: 0 }, atEndOfTurn(takeHorror(1))),
      atEndOfTurn(removeResourcesFromSelf('all')),
    ],
    actions: [{ effects: [skillTest('willpower', 3, { onPass: [discardSelf()] })] }],
  }),
  build.enemy({
    code: codes.pitViper,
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
    abilities: [poisonsWithItsAttack],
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
    abilities: [
      whenRevealed(
        skillTest('agility', 3, {
          onFail: [
            youMustEither(FORGOTTEN_AGE_DECISIONS.snakeBite, `${choiceKey}.snakeBite.prompt`, [
              // An asset is a player card: the players deal the damage to their ally.
              {
                id: 'ally',
                label: `${choiceKey}.snakeBite.ally`,
                effects: [damageAsset('damage', 5, trait('Ally'))],
              },
              {
                id: 'direct',
                label: `${choiceKey}.snakeBite.direct`,
                // The Poisoned is part of this option, not of the ally one.
                effects: [direct(takeDamage(1)), ...becomePoisoned()],
              },
            ]),
          ],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.lostInTheWilds,
    name: 'Lost in the Wilds',
    set: sets.expedition,
    traits: ['Blunder'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          onFail: [forEachPoint(takeHorror(1)), putIntoThreatArea()],
        }),
      ),
      atEndOfTurn(discardSelf()),
    ],
    restrictions: [{ cannot: ['move', 'explore'], what: 'self', of: 'threatArea' }],
  }),
  build.treachery({
    code: codes.lowOnSupplies,
    name: 'Low on Supplies',
    set: sets.expedition,
    traits: ['Blunder'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(FORGOTTEN_AGE_DECISIONS.lowOnSupplies, `${choiceKey}.lowOnSupplies.prompt`, [
          {
            id: 'resources',
            label: `${choiceKey}.lowOnSupplies.resources`,
            effects: [loseResources(2, eachInvestigator())],
          },
          {
            id: 'damage',
            label: `${choiceKey}.lowOnSupplies.damage`,
            effects: [takeDamage(1, eachInvestigator())],
          },
          {
            id: 'asset',
            label: `${choiceKey}.lowOnSupplies.asset`,
            effects: [discardAsset(eachInvestigator())],
          },
        ]),
      ),
    ],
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
    abilities: [whenRevealed(putIntoThreatArea())],
    // "You get -1 [combat], -1 health, and gain the [[Serpent]] trait." Investigators carry no
    // traits in the engine and no encounter card reads a Serpent investigator, so the trait is left
    // to the players.
    modifiers: [
      { value: 'combat', of: 'threatArea', by: -1 },
      { value: 'health', of: 'threatArea', by: -1 },
    ],
    actions: [
      {
        effects: [
          skillTest('willpower', 2, {
            difficultyChanges: [plusDifficultyPer(vengeancePoints())],
            onPass: [discardSelf()],
          }),
        ],
      },
    ],
  }),
  build.enemy({
    code: codes.eztliGuardian,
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
    abilities: [
      {
        ...whenEnemiesAttack(
          enemyAttacks(self(), eachInvestigator({ connectedTo: thisLocation() })),
        ),
        condition: thereAre(eachInPlay({ itself: true, ready: true, unengaged: true }), { min: 1 }),
      },
    ],
  }),
  build.treachery({
    code: codes.arrowsFromTheTrees,
    name: 'Arrows from the Trees',
    set: sets.guardiansOfTime,
    traits: ['Scheme'],
    quantity: 2,
    abilities: [
      whenRevealed(arrowsFromTheTrees()),
      forEachInvestigator(whenRevealed(arrowsFromTheTrees()), {
        others: true,
        atLocationWith: { trait: trait('Ancient') },
      }),
    ],
  }),
  build.treachery({
    code: codes.creepingPoison,
    name: 'Creeping Poison',
    set: sets.poison,
    traits: ['Poison'],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    abilities: [
      whenRevealed(takeDamage(1, eachInvestigator({ threatenedBy: { code: codes.poisoned } }))),
    ],
  }),
  build.treachery({
    code: codes.finalMistake,
    name: 'Final Mistake',
    set: sets.traps,
    traits: ['Trap'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('agility', 2, {
          difficultyChanges: [plusDifficultyPer(tokensOn(yourLocation(), 'doom'))],
          onFail: [takeDamage(2)],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.entombed,
    name: 'Entombed',
    set: sets.traps,
    traits: ['Trap'],
    quantity: 2,
    // "If you fail, reduce the difficulty of this test by 1 until the end of the round": each
    // fail leaves 1 resource on the card, each takes 1 off the difficulty, and the round's end
    // clears them, so the table sees the reduction as it does with a token in the physical game.
    abilities: [whenRevealed(putIntoThreatArea()), atEndOfRound(removeResourcesFromSelf('all'))],
    actions: [
      {
        effects: [
          skillTestOfEither(FORGOTTEN_AGE_DECISIONS.entombed, ['agility', 'combat'], 4, {
            difficultyChanges: [plusDifficultyPer(tokensOn(self(), 'resource'), -1)],
            onPass: [discardSelf()],
            onFail: [placeResourcesOnSelf(1)],
          }),
        ],
      },
    ],
    restrictions: [{ cannot: ['disengage', 'move'], what: 'self', of: 'threatArea' }],
  }),
  build.treachery({
    code: codes.aTearInTime,
    name: 'A Tear in Time',
    set: sets.flux,
    traits: ['Hex'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          onFail: [
            forEachPoint(
              youMustEither(
                FORGOTTEN_AGE_DECISIONS.aTearInTime,
                `${choiceKey}.aTearInTime.prompt`,
                [
                  {
                    id: 'action',
                    label: `${choiceKey}.aTearInTime.action`,
                    effects: [loseActions(1)],
                  },
                  {
                    id: 'horror',
                    label: `${choiceKey}.aTearInTime.horror`,
                    effects: [takeHorror(1)],
                  },
                ],
              ),
            ),
          ],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.lostInTime,
    name: 'Lost in Time',
    set: sets.flux,
    traits: ['Hex'],
    quantity: 2,
    // "If no asset is shuffled into your deck by this effect": the players know whether they
    // control a non-story asset, the game doesn't, so the drawer answers which way it goes.
    abilities: [
      whenRevealed(
        youMustEither(FORGOTTEN_AGE_DECISIONS.lostInTime, `${choiceKey}.lostInTime.prompt`, [
          {
            id: 'asset',
            label: `${choiceKey}.lostInTime.asset`,
            effects: [shuffleAssetIntoDeck({ movingTokens: true })],
          },
          { id: 'hand', label: `${choiceKey}.lostInTime.hand`, effects: [discardFromHand(3)] },
        ]),
      ),
    ],
  }),
  build.treachery({
    code: codes.illOmen,
    name: 'Ill Omen',
    set: sets.ruins,
    traits: ['Omen', 'Terror'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        onChosen(
          aLocation({ investigators: { min: 1 } }),
          placeDoomOn(thatCard(), 1),
          takeHorror(1, eachInvestigator({ at: thatCard() })),
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.ancestralFear,
    name: 'Ancestral Fear',
    set: sets.ruins,
    traits: ['Terror'],
    quantity: 2,
    vengeance: 1,
    keywords: [{ name: 'peril' }, { name: 'surge' }],
    abilities: [
      whenRevealed(
        youMustEither(FORGOTTEN_AGE_DECISIONS.ancestralFear, `${choiceKey}.ancestralFear.prompt`, [
          {
            id: 'doom',
            label: `${choiceKey}.ancestralFear.doom`,
            // Discarded, it leaves the resolving zone, so it doesn't go to the victory display.
            effects: [placeDoomOn(yourLocation(), 1), discardSelf()],
          },
          { id: 'victory', label: `${choiceKey}.ancestralFear.victory`, effects: [] },
        ]),
      ),
    ],
  }),
  build.treachery({
    code: codes.deepDark,
    name: 'Deep Dark',
    set: sets.ruins,
    traits: ['Hazard'],
    quantity: 3,
    abilities: [
      whenRevealed(move(self(), nextToDeck('agenda'))),
      // "Discard 1 copy of Deep Dark from play. (Max once per round.)": one copy fires for all.
      limited(atEndOfRound(discardSelf()), { per: 'round', max: true }),
    ],
    restrictions: [
      { cannot: 'discoverClues', of: 'eachLocation', matching: {}, cluesEachRound: 1 },
    ],
  }),
  build.enemy({
    code: '04098',
    name: 'Fang of Yig',
    set: sets.venom,
    traits: ['Humanoid', 'Monster', 'Serpent'],
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 1,
    quantity: 2,
    keywords: [prey('Poisoned investigator'), { name: 'retaliate' }],
  }),
  build.treachery({
    code: codes.snakescourge,
    name: 'Snakescourge',
    set: sets.venom,
    traits: ['Curse'],
    quantity: 2,
    // "Treat each of your non-weakness [[Item]] assets as if its text box were blank": assets are
    // player cards, so the players keep to it at the table while the card is in their threat area.
    abilities: [
      // The surge is marked while the card is still the one being drawn, before it moves to the
      // threat area; it resolves after the whole revelation either way (Rules Reference, "Surge").
      ifThereAre(
        eachInZone(threatAreaOf(you()), { code: codes.poisoned }),
        { min: 1 },
        whenRevealed(gainSurge()),
      ),
      whenRevealed(putIntoThreatArea()),
      atEndOfRound(discardSelf()),
    ],
  }),
  build.treachery({
    code: codes.serpentsCall,
    name: "Serpent's Call",
    set: sets.venom,
    traits: ['Power'],
    quantity: 1,
    abilities: [
      whenRevealed(
        youMustEither(FORGOTTEN_AGE_DECISIONS.serpentsCall, `${choiceKey}.serpentsCall.prompt`, [
          {
            id: 'poisoned',
            label: `${choiceKey}.serpentsCall.poisoned`,
            // With every Poisoned in play it would change nothing, so the drawer must draw.
            when: thereAre(eachInZone(setAside, { code: codes.poisoned }), { min: 1 }),
            effects: becomePoisoned(),
          },
          {
            id: 'draw',
            label: `${choiceKey}.serpentsCall.draw`,
            effects: [drawTopEncounterCards(2)],
          },
        ]),
      ),
    ],
  }),
  build.enemy({
    code: codes.brotherhoodCultist,
    name: 'Brotherhood Cultist',
    set: sets.pnakoticBrotherhood,
    traits: ['Humanoid', 'Cultist'],
    fight: 2,
    evade: 2,
    health: fixed(3),
    damage: 0,
    horror: 1,
    quantity: 2,
    keywords: [{ name: 'hunter' }],
    modifiers: [
      { value: 'fight', of: 'self', by: { per: tokensOn(self(), 'doom'), by: 1 } },
      { value: 'evade', of: 'self', by: { per: tokensOn(self(), 'doom'), by: 1 } },
    ],
  }),
  build.treachery({
    code: codes.shadowed,
    name: 'Shadowed',
    set: sets.pnakoticBrotherhood,
    traits: ['Scheme'],
    quantity: 2,
    abilities: [
      ifThereAre(cultistEnemies, { max: 0 }, whenRevealed(takeHorror(1), gainSurge())),
      ifThereAre(
        cultistEnemies,
        { min: 1 },
        whenRevealed(
          onChosen(
            nearestEnemy({ trait: trait('Cultist') }),
            placeDoomOn(thatCard(), 1),
            skillTest('willpower', 0, {
              difficultyChanges: [plusDifficultyPer(enemyValueOf(thatCard(), 'fight'))],
              onFail: [takeHorror(2)],
            }),
          ),
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.wordsOfPower,
    name: 'Words of Power',
    set: sets.pnakoticBrotherhood,
    traits: ['Hex'],
    quantity: 2,
    abilities: [whenRevealed(putIntoThreatArea())],
    restrictions: [
      { cannot: ['damage'], what: 'enemies', of: 'threatArea', whileEnemyHereWith: 'doom' },
      { cannot: ['discover'], what: 'clues', of: 'threatArea', whileEnemyHereWith: 'doom' },
    ],
    actions: [{ actions: 2, effects: [discardSelf()] }],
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
    weakness: true,
    ...picturesOf(codes.poisoned, 'front'),
  },
];
