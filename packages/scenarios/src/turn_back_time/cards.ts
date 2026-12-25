import {
  advanceAct,
  cardCode,
  cardDbFrom,
  eachInvestigator,
  encounterSetCode,
  endScenario,
  explorationDeck,
  exploreAction,
  move,
  onlyCopy,
  playAreaOf,
  resolutionId,
  scenarioDeck,
  self,
  setAsideCopy,
  spawnEnemyAt,
  victoryDisplay,
  whenAdvanced,
  whenEnemyDefeated,
  type CardCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { DEPTHS_OF_YOTH_CODES, depthsOfYothOwnCardDefs } from '../the_depths_of_yoth/cards';
import {
  DOOM_OF_EZTLI_CODES,
  DOOM_OF_EZTLI_SETS,
  doomOfEztliCardDefs,
} from '../the_doom_of_eztli/cards';

/**
 * ArkhamDB encounter set codes of Turn Back Time, The Forgotten Age's hidden last scenario: its own
 * set of four cards and The Doom of Eztli's sets, whose ruins the investigators enter again.
 */
export const TURN_BACK_TIME_SETS = {
  turnBackTime: encounterSetCode('turn_back_time'),
  ...DOOM_OF_EZTLI_SETS,
} as const;

/**
 * ArkhamDB card codes the scenario refers to by name: its reference card and three acts, the
 * Relic of Ages (Repossess the Past) and Yig from The Depths of Yoth, and the ruins of The Doom of
 * Eztli.
 */
export const TURN_BACK_TIME_CODES = {
  ...DOOM_OF_EZTLI_CODES,
  reference: cardCode('04344'),
  intoTheRuinsOnceAgain: cardCode('04345'),
  theChamberOfStillRemains: cardCode('04346'),
  momentOfDoom: cardCode('04347'),
  relicOfAgesRepossessThePast: DEPTHS_OF_YOTH_CODES.relicOfAgesRepossessThePast,
  yig: DEPTHS_OF_YOTH_CODES.yig,
} as const;

/**
 * Turn Back Time's one resolution: R1 the investigators defeat Yig and seal the Relic of Ages
 * forever. Without a resolution the fabric of time is unwoven.
 */
export const TURN_BACK_TIME_RESOLUTIONS = {
  sealedTheRelicOfAgesForever: resolutionId('R1'),
} as const;

const codes = TURN_BACK_TIME_CODES;
const build = setBuilders(TURN_BACK_TIME_SETS.turnBackTime);

/** "Place this act in the victory display. It gains Vengeance 2" (the reverse of acts 1 and 2). */
const toTheVictoryDisplay = move(self(), victoryDisplay);

/**
 * The three acts that replace The Doom of Eztli's, as printed, entered by hand from ArkhamDB.
 * Rules: the Explore action of acts 1 and 2; act 1b shuffling the set-aside Chamber of Time into the
 * exploration deck; act 2's clues spent only in the Chamber of Time; act 2b giving the set-aside
 * relic to an investigator in the Chamber (the lead picks among them) and spawning the set-aside
 * Yig there; both acts going to the victory display with Vengeance 2; act 3's objective, Yig
 * defeated, and its reverse side, Resolution 1. By hand: the action act 3 gives the relic (a test,
 * then a clue flipped to doom and 3 damage to Yig), which the players resolve at the table and mark
 * on Yig. Return to Turn Back Time plays the same acts with the new Chamber of Time of Return to
 * The Doom of Eztli, which `chamberOfTime` names.
 */
export function turnBackTimeActs(chamberOfTime: CardCode): CardStats[] {
  return [
    build.act({
      code: codes.intoTheRuinsOnceAgain,
      name: 'Into the Ruins Once Again',
      stage: 1,
      cluesPerInvestigator: 3,
      vengeance: 2,
      actions: [exploreAction()],
      abilities: [
        whenAdvanced(
          move(setAsideCopy(chamberOfTime), scenarioDeck(explorationDeck), 'shuffled'),
          toTheVictoryDisplay,
        ),
      ],
    }),
    build.act({
      code: codes.theChamberOfStillRemains,
      name: 'The Chamber of Still Remains',
      stage: 2,
      cluesPerInvestigator: 2,
      spentAt: chamberOfTime,
      vengeance: 2,
      actions: [exploreAction()],
      abilities: [
        whenAdvanced(
          move(
            onlyCopy(codes.relicOfAgesRepossessThePast),
            playAreaOf({
              ref: 'pick',
              among: eachInvestigator({ at: onlyCopy(chamberOfTime) }),
              chooser: 'lead',
            }),
          ),
          spawnEnemyAt(setAsideCopy(codes.yig), onlyCopy(chamberOfTime)),
          toTheVictoryDisplay,
        ),
      ],
    }),
    build.act({
      code: codes.momentOfDoom,
      name: 'Moment of Doom',
      stage: 3,
      abilities: [
        whenEnemyDefeated(codes.yig, advanceAct()),
        whenAdvanced(endScenario(TURN_BACK_TIME_RESOLUTIONS.sealedTheRelicOfAgesForever)),
      ],
    }),
  ];
}

/** Turn Back Time's own cards: its three acts, naming The Doom of Eztli's Chamber of Time. */
export const turnBackTimeOwnCardDefs: readonly CardStats[] = turnBackTimeActs(codes.chamberOfTime);

/**
 * Every card the scenario plays with: its own acts, The Doom of Eztli's cards and sets, and Yig and
 * the Relic of Ages (Repossess the Past) from The Depths of Yoth.
 */
export const turnBackTimeCardDefs: readonly CardStats[] = [
  ...turnBackTimeOwnCardDefs,
  ...doomOfEztliCardDefs,
  ...depthsOfYothOwnCardDefs.filter(
    (card) => card.code === codes.yig || card.code === codes.relicOfAgesRepossessThePast,
  ),
];

/** Card data for Turn Back Time; put it in the `EngineContext` to play it. */
export const turnBackTimeCards: CardDb = cardDbFrom(turnBackTimeCardDefs);
