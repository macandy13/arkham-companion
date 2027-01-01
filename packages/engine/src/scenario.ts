import { assertNever } from '@arkham/util';
import type { ScenarioResolutions } from './campaign/resolution';
import type { Trait } from './cards';
import type { CardCode, InvestigatorCode, ScenarioId } from './ids';
import type { SetupStep } from './setup_steps';
import type { ChaosToken, Difficulty, ScenarioTokenKind } from './state';
import type { EncounterDeckName, ScenarioDeck } from './zone';
import type { AbilityCondition, AbilityEffect, CountedToken } from './abilities/types';

/**
 * A second encounter deck with its own discard pile, both told apart from the standard ones by a
 * trait (The Wages of Sin: "While an investigator is at a location with the Spectral trait, that
 * investigator should use the spectral encounter deck instead of the standard encounter deck";
 * "Whenever a card with the Spectral trait would be discarded, it is placed in the discard pile for
 * the spectral encounter deck"). The setup builds each encounter card with the trait into it, and
 * an investigator at a location with the trait draws from it (`encounterPilesOf`).
 */
export interface SecondEncounterDeck {
  /** Names the deck's zones (`namedEncounterDeck`). */
  name: EncounterDeckName;
  /** The trait of the cards in the deck and of the locations whose investigators use it. */
  trait: Trait;
}

/**
 * Which out-of-play area beside the act and agenda decks a scenario has (`Zone` `pursuit`); both
 * hold enemies that card effects move there and bring back, and a card there keeps its keys.
 * - `pursuit`: The Depths of Yoth's pursuit area, where an enemy "keeps all tokens and
 *   attachments".
 * - `theDepths`: The Innsmouth Conspiracy's depths (The Pit of Despair's Amalgam): "When The
 *   Amalgam moves from play to the depths, remove all tokens from it except for its key tokens."
 */
export type PursuitArea = 'pursuit' | 'theDepths';

/**
 * Which area the pursuit zone is for a scenario or a board view that may name none: the pursuit
 * area unless it names Innsmouth's depths (`ScenarioDefinition.pursuitArea`,
 * `BoardView.encounter.pursuitArea`).
 */
export function pursuitAreaOf(
  named: { readonly pursuitArea?: PursuitArea } | undefined,
): PursuitArea {
  return named?.pursuitArea ?? 'pursuit';
}

/**
 * Whether an enemy moved into `area` keeps its tokens and attachments (The Depths of Yoth's
 * "keeps all tokens and attachments") or leaves them as any card leaving play does, keeping only
 * its keys (The Innsmouth Conspiracy's depths).
 */
export function keepsTokensIn(area: PursuitArea): boolean {
  switch (area) {
    case 'pursuit':
      return true;
    case 'theDepths':
      return false;
    default:
      return assertNever(area);
  }
}

/**
 * A scenario as data (architecture "Scenarios"): its agendas and acts, chaos bag,
 * reference card and setup steps. `compileSetup` turns it into a
 * `StartScenario`. Campaign variants of the setup join this type with the
 * task that needs them (M1C.5).
 */
export interface ScenarioDefinition {
  /** Stored as `GameMeta.scenarioId`. */
  id: ScenarioId;
  /** Standalone chaos bag per difficulty. */
  chaosBag: Record<Difficulty, readonly ChaosToken[]>;
  /** What the symbol chaos tokens do, as printed on the scenario reference card. */
  reference: ScenarioReference;
  /**
   * The code of the scenario reference card, by which the screen finds its printed texts in the
   * card data (`CardCatalog.references`); the definition holds only numbers and keys.
   */
  referenceCode: CardCode;
  /** Agenda codes, first agenda first. */
  agendaDeck: readonly CardCode[];
  /** Act codes, first act first. */
  actDeck: readonly CardCode[];
  /**
   * The agenda decks a scenario runs beside the first (Black Stars Rise's second one), deck 2's
   * codes first, each first agenda first; their top cards are current too (`StageDeckState`).
   */
  furtherAgendaDecks?: readonly (readonly CardCode[])[];
  /** The act decks a scenario runs beside the first, like `furtherAgendaDecks`. */
  furtherActDecks?: readonly (readonly CardCode[])[];
  /**
   * The decks of the scenario's own beside the encounter deck, in the order the screen shows them
   * (`BoardView.encounter.scenarioDecks`): each stays on the table while empty, since cards can
   * still go into it, unlike a deck no definition declares. Absent for a scenario without one.
   */
  scenarioDecks?: readonly ScenarioDeck[];
  /**
   * The out-of-play area beside the act and agenda decks the scenario has (`Zone` `pursuit`), which
   * the screen then shows while empty too (`BoardView.encounter.pursuit`), under its name
   * (`BoardView.encounter.pursuitArea`). Absent for a scenario without one.
   */
  pursuitArea?: PursuitArea;
  /** A second encounter deck beside the standard one (The Wages of Sin's spectral deck). */
  secondEncounterDeck?: SecondEncounterDeck;
  /**
   * The token kinds of the scenario's own (In the Clutches of Chaos's breaches, on locations and
   * the current act), which the screen offers to place on locations and acts beside their usual
   * tokens (`BoardView.scenarioTokens`). Absent for a scenario without any.
   */
  scenarioTokens?: readonly ScenarioTokenKind[];
  /**
   * Whether the scenario floods locations (The Innsmouth Conspiracy, Rules Reference "Flood
   * Tokens"), so the screen offers a flood level on each location by hand (`BoardView.floods`).
   * Absent for a scenario without flood tokens, where a flooded location still shows its level.
   */
  floods?: true;
  /**
   * Whether barriers stand between the scenario's locations (In Too Deep, `Board.barriers`), so the
   * screen offers to place and remove them by hand on each location (`BoardView.hasBarriers`).
   * Absent elsewhere, where barriers still show while any stand.
   */
  hasBarriers?: true;
  /**
   * "During this scenario, adjacent locations are considered to be connected to one another"
   * (The Pit of Despair, In Too Deep, Devil Reef, Into the Maelstrom): every two locations of a map one card
   * step apart in its layout connect, for the whole scenario, as a card with the `adjacent`
   * connection rule connects them while it is in play (Before the Black Throne's agendas).
   */
  connectsAdjacent?: true;
  /**
   * "During this scenario, each location is connected to each location behind or ahead of it, but
   * not to any other location on its column" (Horror in High Gear's road): every location connects
   * to each location in the nearest layout column left of it and the nearest one right of it on
   * its map, and to none in its own column (`columnConnections`).
   */
  connectsNextColumns?: true;
  /**
   * The guide's Standalone Mode box says "You have no supplies" (The Forgotten Age): a standalone
   * game knows that nobody carries any (`GameMeta.withoutSupplies`). Absent where the guide has no
   * such box, so the players choose what they carry (FAQ 1.34) and the cards ask them.
   */
  standaloneWithoutSupplies?: true;
  setup: readonly SetupStep[];
  /**
   * What each resolution writes to the campaign log, which
   * `campaign.proposeResolution` reads once the game has ended. Absent for a
   * scenario that is only played standalone so far.
   */
  resolutions?: ScenarioResolutions;
  /**
   * The investigators a scenario is played with instead of the players' own (The Circle Undone's
   * prologue: "Each player must choose one of the following neutral investigators"). Each
   * player picks a different one; in a campaign they play for the team, which `compileSetup`
   * then doesn't seat, and the resolution changes nothing on them but the log's records
   * (`campaign.proposeResolution`). Absent for a scenario the players play themselves.
   */
  standIns?: readonly InvestigatorCode[];
  /**
   * The investigator card whose body every investigator plays this scenario in (The City of
   * Archives' Body of a Yithian): its health, sanity and skills replace their own, and its printed
   * abilities and elder sign apply instead of theirs (`Investigator.body`, which the players read off
   * the card), while they keep their own name, picture, deck and trauma ("Any trauma that would
   * normally be placed on your investigator is transferred to your Body of a Yithian investigator
   * card"). The scenario's cards must hold it. Absent when everyone plays their own card.
   */
  investigatorBody?: InvestigatorCode;
}

/** The chaos tokens whose effect each scenario defines on its reference card. */
export type SymbolToken = Extract<ChaosToken, 'skull' | 'cultist' | 'tablet' | 'elderThing'>;

/** The symbol tokens in the order a reference card prints their rows. */
export const SYMBOL_TOKENS = [
  'skull',
  'cultist',
  'tablet',
  'elderThing',
] as const satisfies readonly SymbolToken[];

/** Whether `token` is one of the symbol tokens a reference card defines (`SYMBOL_TOKENS`). */
export function isSymbolToken(token: ChaosToken): token is SymbolToken {
  return (SYMBOL_TOKENS as readonly ChaosToken[]).includes(token);
}

/**
 * Side of the scenario reference card: one side covers Easy and Standard, the
 * other Hard and Expert. `pickReferenceSide` picks it for a difficulty.
 */
export type ReferenceSide = 'easyStandard' | 'hardExpert';

/**
 * The scenario reference card as data: per side, the effect of each symbol
 * token the scenario uses (a token missing from a side has no special effect
 * there). Only numbers and translation keys – no card text – so it can be
 * committed. Skill test suggestions read the `modifier` or `counted` value of a revealed token
 * from here (`skillTestSuggestion`); the rest of the effect stays with the players.
 */
export type ScenarioReference = Record<
  ReferenceSide,
  Partial<Record<SymbolToken, SymbolTokenEffect>>
>;

/** What one symbol token does on one side of a scenario reference card. */
export interface SymbolTokenEffect {
  /**
   * The printed skill test modifier, e.g. -2. Absent when the table decides it (`counted`) or
   * the effect replaces it ("reveal another token"); the effect text then says how.
   */
  readonly modifier?: number;
  /**
   * The value the table decides as the test resolves: a "-X" that counts something in play, or
   * a number that changes with a condition (`CountedToken`, read by `countedTokenValue`).
   */
  readonly counted?: CountedToken;
  /** Translation key of the effect text, e.g. 'scenario.theGathering.skull.easyStandard'. */
  readonly effectKey: string;
  /**
   * What the token does beyond its value, in the order the card prints it ("If you fail, take 1
   * horror", "Place 1 doom on the nearest [[Cultist]] enemy"), resolved once the players answer
   * the test (`tokenEffectCommands`). Absent when the card prints nothing more, or when the app
   * leaves the rest to the players.
   */
  readonly effects?: readonly TokenEffect[];
  /**
   * "Reveal another token": the tester reveals one more token for the test, always or only while
   * `condition` holds as the token comes out ("If there are no [[Cultist]] enemies in play").
   * The draw reads it (`tokensRevealingAnother`). A token with it and no printed number counts as
   * 0, so the test's result rests on the tokens it brings out.
   */
  readonly revealsAnother?: RevealsAnother;
  /**
   * "If you are poisoned, this test automatically fails instead": while it holds, with the tester
   * as "you", revealing the token fails the test and its value doesn't count
   * (`failsTheTest` in `skill_modifiers.ts`). Its `effects` still resolve for the failed test.
   */
  readonly failsWhile?: AbilityCondition;
}

/** When a symbol token makes the tester reveal another (`SymbolTokenEffect.revealsAnother`). */
export interface RevealsAnother {
  /** Checked with the tester as "you" and their location as "your location"; always when absent. */
  readonly condition?: AbilityCondition;
}

/**
 * One sentence of a symbol token's effect: `effects` resolve, with the tester as "you" and their
 * location as "your location", when the token is revealed, only if the test fails, or only if it
 * fails and then after the test ends ("If you fail, after this skill test, search …") (`timing`),
 * and only while `condition` holds as the test is answered ("if there is a [[Ghoul]] enemy at
 * your location"). With `unlessPassedBy`, a `failed` or `afterFailedTest` effect also resolves for
 * a pass by less than that ("If you do not succeed by at least 1", Shattered Aeons' cultist: a
 * pass by 0), so the answer of a pass then needs its margin (`ReferenceRowView.marginMatters`).
 */
export interface TokenEffect {
  readonly timing: 'revealed' | 'failed' | 'afterFailedTest';
  readonly unlessPassedBy?: number;
  readonly condition?: AbilityCondition;
  readonly effects: readonly AbilityEffect[];
}

/** The reference card side that applies at `difficulty`. */
export function pickReferenceSide(difficulty: Difficulty): ReferenceSide {
  return difficulty === 'easy' || difficulty === 'standard' ? 'easyStandard' : 'hardExpert';
}
