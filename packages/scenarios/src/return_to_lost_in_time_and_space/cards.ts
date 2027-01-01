import {
  advanceAct,
  afterYouFail,
  atEndOfTurn,
  cardCode,
  cardDbWith,
  decisionId,
  discardTopOfDeck,
  drawTopEncounterCards,
  eachInPlay,
  encounterSetCode,
  flipCluesToDoom,
  ifThereAre,
  onChosen,
  onlyCopy,
  outOfGame,
  perInvestigator,
  placeTokens,
  self,
  setAsideCopy,
  spawnEnemyAt,
  takeDamage,
  thatCard,
  whenAdvanced,
  whenAnInvestigatorEnters,
  youMustEither,
  type AbilityEffect,
  type CardDb,
  type CardStats,
  type GridCell,
  type SkillName,
} from '@arkham/engine';
import { decisionTextKey, setBuilders } from '../card_builders';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';
import {
  LOST_IN_TIME_AND_SPACE_CODES,
  anotherDimension,
  discardLocation,
  lostInTimeAndSpaceCards,
  riftLocation,
  throughTheRift,
  type RiftLocation,
} from '../lost_in_time_and_space/cards';

/** ArkhamDB encounter set code of Return to Lost in Time and Space's own set. */
export const RETURN_TO_LOST_IN_TIME_AND_SPACE_SET = encounterSetCode(
  'return_to_lost_in_time_and_space',
);

/** ArkhamDB card codes of Return to Lost in Time and Space's own cards. */
export const RETURN_TO_LOST_IN_TIME_AND_SPACE_CODES = {
  breakingThroughV2: cardCode('51054'),
  intoTheBeyondV2: cardCode('51055'),
  sethBishop: cardCode('51056'),
  realmsBeyond: cardCode('51057'),
  indecipherableStairs: cardCode('51058'),
  toweringLuminosity: cardCode('51059'),
  unstableVortex: cardCode('51060'),
} as const;

/** "Towering Luminosity: either place 1 doom on it or take 2 damage", and after a failed test there. */
export const TOWERING_LUMINOSITY_DECISION = decisionId(
  'returnToLostInTimeAndSpace.toweringLuminosity',
);

/** "At the end of your turn, if you are at Unstable Vortex: draw … or shuffle Unstable Vortex in." */
export const UNSTABLE_VORTEX_DECISION = decisionId('returnToLostInTimeAndSpace.unstableVortex');

/**
 * Where Realms Beyond goes on the Beyond map: in Another Dimension's row, whose circle its comma
 * connects to, on the side away from The Edge of the Universe.
 */
export const REALMS_BEYOND_CELL = { column: 0, row: 4 } as const satisfies GridCell;

const codes = RETURN_TO_LOST_IN_TIME_AND_SPACE_CODES;
const core = LOST_IN_TIME_AND_SPACE_CODES;
const build = setBuilders(RETURN_TO_LOST_IN_TIME_AND_SPACE_SET);
const toweringLuminosity = decisionTextKey(TOWERING_LUMINOSITY_DECISION);
const unstableVortex = decisionTextKey(UNSTABLE_VORTEX_DECISION);
const skills: readonly SkillName[] = ['willpower', 'intellect', 'combat', 'agility'];

/** A location of this set from the encounter deck, built like Lost in Time and Space's own. */
function newRiftLocation(card: RiftLocation): CardStats {
  return { ...riftLocation(card), encounterCode: RETURN_TO_LOST_IN_TIME_AND_SPACE_SET };
}

/** "You must either flip 1 clue on Towering Luminosity to its doom side, or discard Towering Luminosity." */
const clueToDoomOrDiscard: AbilityEffect = youMustEither(
  TOWERING_LUMINOSITY_DECISION,
  `${toweringLuminosity}.afterFailing`,
  [
    {
      id: 'flip',
      label: `${toweringLuminosity}.flip`,
      when: { kind: 'valueOf', value: { kind: 'tokens', token: 'clue', on: self() }, min: 1 },
      effects: [flipCluesToDoom(self(), 1)],
    },
    { id: 'discard', label: `${toweringLuminosity}.discard`, effects: [discardLocation(self())] },
  ],
);

/**
 * Return to Lost in Time and Space's own cards as printed, entered by hand from ArkhamDB, symbols
 * read from the cards' pictures: Breaking Through (v. II), Into the Beyond (v. II), Seth Bishop
 * (Thrall of Yog-Sothoth), Realms Beyond and three new locations from the encounter deck.
 *
 * Wired: agenda 3 (v. II)'s reverse side moving Yog-Sothoth to The Edge of the Universe, or to
 * Another Dimension without it, and removing Realms Beyond (whoever stood there goes to Another
 * Dimension); act 2 (v. II) advancing as an investigator enters The Edge of the Universe and
 * spawning Seth Bishop there; Realms Beyond keeping Yog-Sothoth from moving or taking damage there
 * and taking in whoever a removed location would send to Another Dimension (`takesMovesInto`);
 * Indecipherable Stairs' discards, Towering Luminosity's doom or damage and its clue flipped or
 * discard after a failed test there, Unstable Vortex discarding a Tear Through Space and its draw
 * or shuffle at the end of your turn there.
 *
 * Agenda 3 (v. II) removes Realms Beyond before it moves Yog-Sothoth on to The Edge, as Realms
 * Beyond keeps Yog-Sothoth from moving while in play, a text the card says to ignore: the removal
 * takes Yog-Sothoth along to Another Dimension, so both orders end the same, but Yog-Sothoth passes
 * through Another Dimension on its way.
 *
 * By hand, from the cards' details: agenda 3 (v. II)'s horror after an encounter card moves you,
 * Seth Bishop's two Forced abilities (his move to Another Dimension lands at Realms Beyond while
 * it is in play), Realms Beyond's test to leave, Yog-Sothoth's immunity to player cards, and Indecipherable Stairs' horror
 * or discard after you leave it.
 */
export const returnToLostInTimeAndSpaceCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.breakingThroughV2,
    name: 'Breaking Through (v. II)',
    stage: 3,
    doom: 6,
    abilities: [
      whenAdvanced({
        type: 'RemoveLocation',
        locationId: onlyCopy(codes.realmsBeyond),
        moveTo: anotherDimension,
        to: outOfGame,
      }),
      ifThereAre(
        eachInPlay({ typeCode: 'location', name: 'The Edge of the Universe' }),
        { min: 1 },
        whenAdvanced({
          type: 'MoveEnemy',
          enemyId: onlyCopy(core.yogSothoth),
          to: onlyCopy(core.theEdgeOfTheUniverse),
        }),
      ),
    ],
  }),
  build.act({
    code: codes.intoTheBeyondV2,
    name: 'Into the Beyond (v. II)',
    stage: 2,
    actions: [throughTheRift],
    abilities: [
      whenAnInvestigatorEnters(core.theEdgeOfTheUniverse, advanceAct()),
      whenAdvanced(
        spawnEnemyAt(setAsideCopy(codes.sethBishop), onlyCopy(core.theEdgeOfTheUniverse)),
      ),
    ],
  }),
  build.enemy({
    code: codes.sethBishop,
    name: 'Seth Bishop',
    unique: true,
    traits: ['Humanoid', 'Monster', 'Abomination', 'Elite'],
    fight: 5,
    evade: 5,
    health: perInvestigator(4),
    damage: 1,
    horror: 1,
    victory: 2,
    keywords: [{ name: 'retaliate' }],
  }),
  {
    ...build.location({
      code: codes.realmsBeyond,
      name: 'Realms Beyond',
      singleSided: true,
      shroud: 9,
      cluesPerInvestigator: 0,
      traits: ['Otherworld'],
      symbol: 'comma',
      connectsTo: ['circle'],
      restrictions: [
        { cannot: 'move', of: 'enemiesHere', matching: { name: 'Yog-Sothoth' } },
        { cannot: 'damaged', of: 'enemiesHere', matching: { name: 'Yog-Sothoth' } },
      ],
    }),
    // "When a forced effect would move an investigator or enemy to Another Dimension: Move them
    // here instead", which the location builder has no option for.
    takesMovesInto: core.anotherDimension,
  },
  newRiftLocation({
    code: codes.indecipherableStairs,
    name: 'Indecipherable Stairs',
    shroud: 3,
    clues: { fixed: 1 },
    symbol: 'triangle',
    connectsTo: ['square', 'double_slash'],
    revelation: [discardTopOfDeck(3)],
  }),
  newRiftLocation({
    code: codes.toweringLuminosity,
    name: 'Towering Luminosity',
    shroud: 3,
    clues: { fixed: 4 },
    symbol: 'diamond',
    connectsTo: ['square', 'double_slash'],
    revelation: [
      youMustEither(TOWERING_LUMINOSITY_DECISION, `${toweringLuminosity}.prompt`, [
        {
          id: 'doom',
          label: `${toweringLuminosity}.doom`,
          effects: [placeTokens(self(), 'doom', 1)],
        },
        { id: 'damage', label: `${toweringLuminosity}.damage`, effects: [takeDamage(2)] },
      ]),
    ],
    abilities: skills.map((skill) => afterYouFail(skill, clueToDoomOrDiscard)),
  }),
  newRiftLocation({
    code: codes.unstableVortex,
    name: 'Unstable Vortex',
    shroud: 3,
    clues: 1,
    symbol: 'double_slash',
    connectsTo: ['square', 'moon', 'plus', 'tilde'],
    revelation: [
      onChosen(
        {
          ref: 'pick',
          among: eachInPlay({ typeCode: 'location', code: core.tearThroughSpace }),
          chooser: 'you',
        },
        discardLocation(thatCard()),
      ),
    ],
    abilities: [
      atEndOfTurn(
        youMustEither(UNSTABLE_VORTEX_DECISION, `${unstableVortex}.prompt`, [
          { id: 'draw', label: `${unstableVortex}.draw`, effects: [drawTopEncounterCards(1)] },
          {
            id: 'shuffle',
            label: `${unstableVortex}.shuffle`,
            effects: [discardLocation(self(), { shuffled: true })],
          },
        ]),
      ),
    ],
  }),
];

/**
 * Card data for Return to Lost in Time and Space: Lost in Time and Space's cards, the shared Return
 * to sets and the scenario's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToLostInTimeAndSpaceCards: CardDb = cardDbWith(lostInTimeAndSpaceCards, [
  ...returnToTheDunwichLegacyEncounterCardDefs,
  ...returnToLostInTimeAndSpaceCardDefs,
]);
