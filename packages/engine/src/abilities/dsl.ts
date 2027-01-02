import type { ScaledValue, TokenAmount, Trait } from '../cards';
import { NEVER_FLOODED, type FloodChange, type FloodedFilter } from '../flood';
import type {
  Advance,
  ChangeChaosBag,
  CommandSource,
  DefeatEnemy,
  DiscardHandDownTo,
  DiscardHandWorth,
  DisengageEnemy,
  EndScenario,
  ExhaustCard,
  MoveCard,
  ReadyCard,
  RevealLocation,
  FlipCard,
  SwapCard,
  StageDeck,
  DeckNumber,
  SpawnEnemy,
  ShuffleEncounterDeck,
  ShuffleEncounterDiscard,
  RequestDecision,
  MoveTokens,
  TokenHolder,
  TokenMoveAmount,
  TakeDamageAndHorror,
} from '../commands';
import type { TraumaKind } from '../campaign/campaign_log';
import {
  codexEntry,
  flashbackNumber,
  type CardCode,
  type CardMark,
  type CounterName,
  type DecisionId,
  type InstanceId,
  type InvestigatorId,
  type MapId,
  type ResolutionId,
  optionId,
  type SupplyId,
} from '../ids';
import type { GridCell, LastingConnection, MapSide } from '../map';
import type { Key } from '../keys';
import type { UsageLimit } from '../usage_limits';
import type { ModifierDuration } from '../lasting_modifiers';
import { isSkillName } from '../state';
import type { CardValue, PointsValue } from '../modifiers';
import type { EnemyFilter } from '../enemies';
import type { CardFilter } from '../lookup';
import type { InvestigatorRestriction, PlayerCardType } from '../restrictions';
import type { KeywordAttackKind } from '../forced_attacks';
import type { AddMapStep } from '../setup_steps';
import type {
  AnsweredAmount,
  ChaosBagChangeLasts,
  ChaosToken,
  DecisionOption,
  Phase,
  SkillTestOutcome,
  SkillName,
  TokenKind,
  WoundKind,
  TestedAction,
} from '../state';
import {
  attachedTo,
  encounterDeck,
  encounterDiscard,
  playAreaOf,
  scenarioDeck,
  setAside,
  threatAreaOf,
  type EncounterDeckName,
  type ScenarioDeck,
  type Zone,
} from '../zone';
import type {
  MultipliedEffect,
  Ability,
  AbilityChoice,
  AbilityCondition,
  AbilityEffect,
  AskedCount,
  DifficultyChange,
  EachEnemyFilter,
  EachInPlayRef,
  InvestigatorMeasure,
  EachInvestigatorRef,
  EndingPhase,
  LocationFilter,
  PickedRef,
  Quantity,
  RelativeCard,
  RelativeInvestigator,
  RepeatedRef,
  StatRange,
  Templated,
  TokenX,
  LeftCondition,
} from './types';

/**
 * "[reaction] After you discover 1 or more clues at this location: Draw 1 card. (Limit once per
 * round.)": `ability`, whose window names the investigator it offers itself to, as a reaction
 * they may use or pass (`Ability.reaction`), written
 * `reaction(afterDiscoveringClues(drawCards(1)), { per: 'round' })`.
 */
export function reaction(ability: Ability, limit?: UsageLimit): Ability {
  return { ...limited(ability, limit), reaction: true };
}

/**
 * "Objective - At the end of the round, investigators may …": `ability` as an objective the
 * players use or pass (`Ability.objective`), so its question waits for the forced abilities of its
 * window. What the objective needs belongs in its option's `when`, which is read as it is asked; a
 * condition of the ability is read before those forced abilities resolve.
 */
export function objective(ability: Ability): Ability {
  return { ...ability, objective: true };
}

/**
 * `ability` with a limit on how often it fires (`Ability.limit`): "Forced – The first time an
 * investigator enters this location each round: …" is
 * `limited(afterEntering(takeHorror(1)), { per: 'round', group: true })`. No limit leaves it as it is.
 */
export function limited(ability: Ability, limit: UsageLimit | undefined): Ability {
  return limit === undefined ? ability : { ...ability, limit };
}
/**
 * A forced ability that fires when the card is revealed: its revelation for
 * an encounter card. The most common ability, written `whenRevealed(takeHorror(1))`.
 */
export function whenRevealed(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'revealed' }, effects };
}

/**
 * A forced ability of a card in play "after a location is revealed", any location, which
 * `itsLocation()` names: The Pit of Despair's act 2 (The Escape),
 * `afterALocationIsRevealed(putTopLocationsBeside(tidalTunnelDeck, itsLocation(), sides))`.
 */
export function afterALocationIsRevealed(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'revealed', of: 'inPlay', filter: { typeCode: 'location' } }, effects };
}

/**
 * A forced ability "when [this card] enters play", also heard by the cards attached to it, which
 * enter play with it: Vault of Earthly Demise's "When Umôrdhoth enters play", on the card attached
 * to the set-aside Umôrdhoth.
 */
export function whenEntersPlay(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'enteredPlay' }, effects };
}

/**
 * A forced ability on a location "after an enemy in [this location] leaves play", written
 * `afterAnEnemyHereLeavesPlay(placeDoomOnSelf(1))` (Underground Ruins): defeated, discarded or
 * set aside, from the location or engaged with an investigator there.
 */
export function afterAnEnemyHereLeavesPlay(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'leftPlay', filter: { typeCode: 'enemy' } }, effects };
}

/**
 * A forced ability "after [this card] enters a location" (`enteredLocation`): Witness of Chaos's
 * `whenEntersLocation(placeBreachesOn(thisLocation(), 1))`, where `thisLocation()` is the location
 * it entered.
 */
export function whenEntersLocation(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'enteredLocation' }, effects };
}

/**
 * A location's forced ability "after you move from [this location] to a [[trait]] location, or
 * vice versa" (`movedBetween`), where `thatCard()` is that other location, written
 * `afterYouMoveBetweenThisAnd({ trait: trait('Otherworld') }, amountForEach(tokensOn(thatCard(),
 * 'clue'), takeHorror(1)))` (Nexus of N'kai). An Explore's move onto the location it found does
 * not count ("do not take horror … when moving via this effect").
 */
export function afterYouMoveBetweenThisAnd(
  other: CardFilter,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'movedBetween', filter: other }, effects };
}

/**
 * "… for each act remaining in the act deck": `effects` once for each card `of` names, counted as
 * the ability resolves (`AbilityRepeat`), written
 * `forEachCard(eachInZone({ kind: 'actDeck' }), placeResourcesOnSelf(1))`; each repetition names
 * its card as `thatCard()` ("spawn each discarded enemy at the Ritual Site").
 */
export function forEachCard(of: RepeatedRef, ...effects: AbilityEffect[]): AbilityEffect {
  return { type: 'Repeat', repeatCount: { kind: 'count', of }, commands: effects };
}

/**
 * "… equal to the current depth level": `effects` once for each point of `quantity`, counted as
 * the ability resolves (`AbilityRepeat`), written
 * `timesValueOf(counterOf(CURRENT_DEPTH), placeCluesOn(self(), 1))` (Caverns of Yoth).
 */
export function timesValueOf(quantity: Quantity, ...effects: AbilityEffect[]): AbilityEffect {
  return { type: 'Repeat', repeatCount: { kind: 'sum', of: quantity }, commands: effects };
}

/**
 * `effects` once for each point of the smallest of `quantities`, counted as the ability resolves:
 * an effect that does as much as it can ("spend those clues" when a card has already taken some of
 * them) is `timesTheLeastOf([cluesJustDiscovered(), statOf(you(), 'clue')], spendClues(1))`.
 */
export function timesTheLeastOf(
  quantities: readonly Quantity[],
  ...effects: AbilityEffect[]
): AbilityEffect {
  return {
    type: 'Repeat',
    repeatCount: { kind: 'least', of: quantities.map((of) => ({ kind: 'sum', of })) },
    commands: effects,
  };
}

/**
 * A forced ability "at the end of your turn" of a card in a threat area,
 * written `atEndOfTurn(skillTest('willpower', 3, { onPass: [discardSelf()] }))`, or "when you end
 * your turn at this location" of a location, for the investigator ending it there:
 * `atEndOfTurn(takeHorror(1))` (Flooded Crypt).
 */
export function atEndOfTurn(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'turnEnds' }, effects };
}

/**
 * A forced ability "after you enter" a location, for the investigator who
 * entered, written `afterEntering(takeHorror(1))` (the Attic).
 */
export function afterEntering(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'entered' }, effects };
}

/**
 * A forced ability "after you move" of a card in a threat area, for the investigator whose threat
 * area holds it (`moved`), written `afterYouMove(takeDamageAndHorror(…), discardSelf())`
 * (Undertow). A swap with an enemy and being placed on the map are no move, so neither opens it.
 */
export function afterYouMove(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'moved' }, effects };
}

/**
 * A forced ability "after you enter a location" of a card in a threat area, for the investigator
 * whose threat area holds it: the `entered` window heard as theirs (`of: 'yours'`). "After you
 * enter a flooded location" (Totality) adds the condition `yourLocationIsFlooded('any')`, read at
 * the location entered. A swap with an enemy enters too, unlike `afterYouMove`.
 */
export function afterYouEnter(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'entered', of: 'yours' }, effects };
}

/**
 * A forced ability "at the end of each investigator's turn" of a card in play,
 * written `atEndOfEachTurn(readyCard(self()))` (Umôrdhoth).
 */
export function atEndOfEachTurn(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'turnEnds', of: 'inPlay' }, effects };
}

/** A forced ability "when your turn begins" of a card in a threat area. */
export function whenTurnBegins(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'turnBegins' }, effects };
}

/**
 * A forced ability "at the end of the mythos phase" (or the investigation or
 * enemy phase), written `atEndOfPhase('mythos', placeDoomOnSelf(1))` (Wizard of the Order).
 */
export function atEndOfPhase(phase: EndingPhase, ...effects: AbilityEffect[]): Ability {
  return { window: { on: 'phaseEnds', phase }, effects };
}

/**
 * An ability "when the investigation phase begins" (or the mythos or enemy phase), written
 * `whenPhaseBegins('investigation', drawCards(1))`.
 */
export function whenPhaseBegins(phase: EndingPhase, ...effects: AbilityEffect[]): Ability {
  return { window: { on: 'phaseBegins', phase }, effects };
}

/**
 * "If you control [this card]: …" on a card's reaction: `ability` for the investigator who
 * controls it, and for nobody while no investigator does, written
 * `forItsController(reaction(whenPhaseBegins('investigation', …)))` (The Custodian). A reaction
 * asked of several investigators at once would need theirs in its question's id (`reaction:<card>`).
 */
export function forItsController(ability: Ability): Ability {
  return forEachInvestigator(ability, { controlling: self() });
}

/**
 * A forced ability after a basic action's test against the card or its
 * host: "After attached location is successfully investigated: Discard
 * Obscuring Fog" is `afterTest('investigate', 'pass', discardSelf())`.
 */
export function afterTest(
  action: TestedAction,
  outcome: SkillTestOutcome,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'tested', action, outcome }, effects };
}

/**
 * A forced ability once a basic action's test against the card has ended, its results applied:
 * "After a successful attack … against this enemy ends" is `afterTestEnds('fight', 'pass', …)`
 * (Harbinger of Valusia, The Sleeper Returns), after the attack's damage, where `afterTest` comes
 * before it. A card that left play by then, as an enemy the attack defeated, no longer has it.
 */
export function afterTestEnds(
  action: TestedAction,
  outcome: SkillTestOutcome,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'testEnded', action, outcome }, effects };
}

/**
 * A forced ability "after you reveal one of `tokens` while [taking `action`] [against this card]",
 * whatever the test's outcome: "Forced – After you reveal a [skull] … symbol while investigating
 * the Bathroom: Lose all remaining actions and end your turn" is
 * `afterRevealing('investigate', ['skull', 'cultist', 'tablet', 'autoFail'], loseActions('all'),
 * endYourTurn())`. One ability per outcome, as the `tested` window opens for one. It hears only
 * tokens the app drew (`revealedToken`).
 */
export function afterRevealing(
  action: TestedAction,
  tokens: readonly ChaosToken[],
  ...effects: AbilityEffect[]
): Ability[] {
  const condition: AbilityCondition = { kind: 'revealedToken', tokens };
  return (['pass', 'fail'] as const).map((outcome) => ({
    window: { on: 'tested', action, outcome },
    condition,
    effects,
  }));
}

/**
 * A forced ability "if you reveal one of `tokens` during a skill test at [this location]" (Plateau
 * of Leng), whatever the test is of and however it ends, or with `anywhere` "after one of `tokens`
 * is revealed during a skill test at any location" (Atlantis): the `tokenRevealed` window with a
 * `revealedToken` condition, written `afterRevealingAt('here', ['elderThing'], takeHorror(1))`.
 * It hears only tokens the app drew.
 */
export function afterRevealingAt(
  where: 'here' | 'anywhere',
  tokens: readonly ChaosToken[],
  ...effects: AbilityEffect[]
): Ability {
  return {
    window: { on: 'tokenRevealed', ...(where === 'anywhere' ? { of: 'inPlay' as const } : {}) },
    condition: { kind: 'revealedToken', tokens },
    effects,
  };
}

/** A forced ability "after [this enemy] engages you", written `afterEngaging(takeHorror(1))`. */
export function afterEngaging(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'engaged' }, effects };
}

/** A forced ability "when [this enemy] is defeated", written `whenDefeated(takeHorror(1, eachInvestigator({ at: itsLocation() })))`. */
export function whenDefeated(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'defeated' }, effects };
}

/**
 * A location's "Haunted – …" ability, resolved by the investigator who fails to investigate it or
 * whom a card tells to ("resolve each haunted ability on your location"), written
 * `haunted(loseResources(3))` (Moldy Halls).
 */
export function haunted(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'haunted' }, effects };
}

/**
 * "Resolve each haunted ability on your location" (`ResolveHauntedAbilities`), for the window's
 * investigator unless `who` names another, at `location` (default: their location).
 */
export function resolveHauntedAbilities(
  location: RelativeCard = { ref: 'windowLocation' },
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'ResolveHauntedAbilities', locationId: location, investigatorId: who };
}

/** A forced ability "when [this enemy] attacks you", before the damage, written `whenAttacking(discardTopOfDeck(2))`. */
export function whenAttacking(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'attacks' }, effects };
}

/** A forced ability "after [this enemy] attacks you", written `afterAttacking(takeHorror(1))`. */
export function afterAttacking(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'attacked' }, effects };
}

/**
 * A forced ability "after [this enemy] deals you damage from its attack", written
 * `afterDealingAttackDamage(…)`: not after an attack that dealt none, and also when assets took
 * the damage for you.
 */
export function afterDealingAttackDamage(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'attacked', damaged: true }, effects };
}

/**
 * A forced ability "after [this enemy] makes an attack of opportunity against you", written
 * `afterAttackOfOpportunity(…)`. The action that provoked the attack has yet to take effect then,
 * and still does after an `endYourTurn()` here.
 */
export function afterAttackOfOpportunity(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'attacked', opportunity: true }, effects };
}

/** A forced ability "after [this enemy] is evaded", written `afterEvaded(move(self(), victoryDisplay))`. */
export function afterEvaded(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'evaded' }, effects };
}

/**
 * "After you successfully evade [this enemy]", written
 * `reaction(afterEvadingSuccessfully(readyCard(self()), codex(2)))` (Cornelia Akely): only after a passed
 * evasion test, not an automatic evade.
 */
export function afterEvadingSuccessfully(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'evaded', successful: true }, effects };
}

/**
 * "After you fail a [willpower] test while at [this location]" (Chapultepec Park,
 * `afterYouFail('willpower', takeHorror(1))`): the `failed` window of any test of `skill`, a
 * card's or a basic action's, before the test's own results.
 */
export function afterYouFail(skill: SkillName, ...effects: AbilityEffect[]): Ability {
  return { window: { on: 'failed', skill }, effects };
}

/**
 * "After you succeed at a skill test [by N or more] at [this card]'s location" (Margaret Liu,
 * `afterSucceedingHere({ by: 2 }, …)`), or "after you successfully investigate [its] location"
 * (David Renfield, `afterSucceedingHere({ action: 'investigate' }, …)`): the `succeeded` window,
 * with a `margin` condition for `by`.
 */
export function afterSucceedingHere(
  { action, by }: { action?: TestedAction; by?: number },
  ...effects: AbilityEffect[]
): Ability {
  return {
    window: action === undefined ? { on: 'succeeded' } : { on: 'succeeded', action },
    effects,
    ...(by === undefined ? {} : { condition: { kind: 'margin', min: by } }),
  };
}

/**
 * "After you succeed at a skill test by N or more" on a card in your threat area (Cursed Luck,
 * `afterYouSucceed({ by: 1 }, discardSelf())`): the `succeeded` window heard by the tester's own
 * cards (`of: 'yours'`), so only the investigator whose threat area holds it triggers it.
 */
export function afterYouSucceed({ by }: { by?: number }, ...effects: AbilityEffect[]): Ability {
  return {
    window: { on: 'succeeded', of: 'yours' },
    effects,
    ...(by === undefined ? {} : { condition: { kind: 'margin', min: by } }),
  };
}

/**
 * "When you investigate [this location] and do not succeed by at least N: before resolving any
 * other effects from this skill test, …" (Grand Chamber): the investigate test of the card
 * failed, or passed by less than `by`, at ST.6 before its results (`tested`). Two abilities, one
 * per outcome; the pass one asks how much the test passed by (`passMarginMatters`). Written
 * `...whenInvestigatedWithoutSucceedingBy(2, flipCluesToDoom(self(), 1))`.
 */
export function whenInvestigatedWithoutSucceedingBy(
  by: number,
  ...effects: AbilityEffect[]
): Ability[] {
  return [
    { window: { on: 'tested', action: 'investigate', outcome: 'fail' }, effects },
    {
      window: { on: 'tested', action: 'investigate', outcome: 'pass' },
      condition: { kind: 'margin', max: by - 1 },
      effects,
    },
  ];
}

/** A forced ability "after you discover clues at [this location]", written `afterDiscoveringClues(placeDoomOnSelf(1))`. */
export function afterDiscoveringClues(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'cluesDiscovered' }, effects };
}

/**
 * "Forced – After the last clue is discovered from an [[Ancient]] location: …", on any card in play
 * (Hand of the Brotherhood): the discovery that leaves a location `from` matches without a clue,
 * wherever it is. Clues a card effect moves or removes are not discovered, so they don't count.
 */
export function afterTheLastClueIsDiscovered(
  from: CardFilter,
  ...effects: AbilityEffect[]
): Ability {
  return {
    window: { on: 'cluesDiscovered', of: 'inPlay', filter: { typeCode: 'location', ...from } },
    condition: { kind: 'valueOf', value: tokensOn(itsLocation(), 'clue'), max: 0 },
    effects,
  };
}

/** "If [this card] is ready", for `ifCondition`: false while it is exhausted. */
export function thisIsReady(): AbilityCondition {
  return thereAre(eachInPlay({ itself: true, ready: true }), { min: 1 });
}

/**
 * A forced ability "after a successful exploration ends" (`ExplorationEnded`), written
 * `afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))` on a Return to The
 * Forgotten Age scenario card.
 */
export function afterSuccessfulExploration(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'explored' }, effects };
}

/**
 * A forced ability after the investigator whose threat area holds the card (or who stands at the
 * location) ends a successful exploration: the `explored` window heard as theirs (`of: 'yours'`).
 * Voice of the Jungle marks "you successfully explored this turn" with
 * `afterYouExploreSuccessfully(placeResourcesOnSelf(1))`.
 */
export function afterYouExploreSuccessfully(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'explored', of: 'yours' }, effects };
}

/**
 * A forced ability "after you successfully explore at attached location", on a card at the location
 * the exploration began at, which its explorer has left by then (`of: 'here'`):
 * `afterASuccessfulExplorationFromItsLocation(move(self(), victoryDisplay))` (Resentful Wilds).
 */
export function afterASuccessfulExplorationFromItsLocation(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'explored', of: 'here' }, effects };
}

/**
 * A forced ability "when you explore while at" the location it is on, before the first card is
 * drawn, written `whenExploringFromHere(…)` (Broken Passage).
 */
export function whenExploringFromHere(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'explores' }, effects };
}

/**
 * A forced ability "after you explore while at" the location it is on, whether or not a location
 * was found: `afterExploringFromHere(…)` (Trail of the Dead). An explorer who found one has moved
 * there by then.
 */
export function afterExploringFromHere(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'exploredFrom' }, effects };
}

/**
 * A forced ability "when enemies attack during the enemy phase" (`enemiesAttack`), before the
 * engaged enemies' attacks are asked.
 */
export function whenEnemiesAttack(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'enemiesAttack' }, effects };
}

/**
 * A forced ability "when the round ends" (Flash Flood), which resolves before every
 * `atEndOfRound`: `whenRoundEnds(discardSelf())`.
 */
export function whenRoundEnds(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'whenRoundEnds' }, effects };
}

/** A forced ability "at the end of the round", written `atEndOfRound(discardSelf())`. */
export function atEndOfRound(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'roundEnds' }, effects };
}

/**
 * "After a [[Monster]] enemy is defeated at [this card]'s location" (Billy Cooper): the `defeated`
 * window heard by the cards at the location the enemy was defeated at (`here`), for an enemy
 * `filter` matches, written `afterEnemyDefeatedHere({ trait: trait('Monster') }, move(self(),
 * victoryDisplay))`.
 */
export function afterEnemyDefeatedHere(filter: CardFilter, ...effects: AbilityEffect[]): Ability {
  return { window: { on: 'defeated', of: 'here', filter }, effects };
}

/**
 * "After you draw a [[Hex]] card" (Chapultepec Hill), for a drawn encounter card or weakness
 * `filter` matches, once its whole draw is over (`drawResolved`), written
 * `reaction(afterYouDraw({ trait: trait('Hex') }, discoverClues(1, self())), { per: 'phase',
 * group: true })`. It hears only cards the app draws, not player cards the players draw from their decks.
 */
export function afterYouDraw(filter: CardFilter, ...effects: AbilityEffect[]): Ability {
  return { window: { on: 'drawResolved', filter }, effects };
}

/**
 * A forced ability "after you draw [this card]", once its whole draw is over (`drawResolved`), so an
 * enemy has spawned by then: `afterDrawingThis(drawEachCopyFrom(victoryDisplay, code))` (Vengeful
 * Serpent).
 */
export function afterDrawingThis(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'drawResolved', of: 'self' }, effects };
}

/**
 * "After you defeat or evade a [[Serpent]] enemy at this location" (Templo Mayor), for an enemy
 * `filter` matches, written `reaction(afterYouDefeatOrEvadeHere({ trait: trait('Serpent') },
 * discoverClues(1, self())), { per: 'phase', group: true })`. An evasion asks the evader and a
 * won fight the fighter; any other defeat asks each investigator there, as the app doesn't know
 * whose damage it was (`defeatedOrEvaded`).
 */
export function afterYouDefeatOrEvadeHere(
  filter: CardFilter,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'defeatedOrEvaded', filter }, effects };
}

/**
 * An objective of an agenda or act that its current card fulfils when an
 * enemy of code `enemy` is defeated: "If the Ghoul Priest is defeated,
 * advance", written `whenEnemyDefeated(codes.ghoulPriest, advanceAct())`.
 * A `CardFilter` in place of the code matches any such enemy, such as every
 * version of a card found by its title.
 */
export function whenEnemyDefeated(
  enemy: CardCode | CardFilter,
  ...effects: AbilityEffect[]
): Ability {
  const filter = typeof enemy === 'string' ? { code: enemy } : enemy;
  return { window: { on: 'defeated', of: 'currentActOrAgenda', filter }, effects };
}

/**
 * An objective of an agenda or act that its current card fulfils when an investigator enters a
 * location of code `location`: "If an investigator enters the Ritual Site, advance", written
 * `whenAnInvestigatorEnters(codes.ritualSite, advanceAct())`.
 */
export function whenAnInvestigatorEnters(location: CardCode, ...effects: AbilityEffect[]): Ability {
  return {
    window: { on: 'entered', of: 'currentActOrAgenda', filter: { code: location } },
    effects,
  };
}

/**
 * "Each undefeated investigator is at Miskatonic Quad": someone is still in the scenario and nobody
 * still in it is anywhere but the only copy of `location`. The condition of an objective that asks
 * for it as soon as it is true (`whenEachInvestigatorIsAt`), or of a free action where the players
 * "may advance" (Descent into Dark, Heart of the Elders, Part 2).
 */
export function eachInvestigatorIsAt(location: CardCode): AbilityCondition {
  return {
    kind: 'allOf',
    conditions: [
      // With nobody left the scenario ends with no resolution instead, even when one effect
      // eliminates everyone (Wild Flames), so someone must still be in the scenario.
      thereAre(eachInvestigator(), { min: 1 }),
      thereAre(eachInvestigator({ notAt: onlyCopy(location) }), { max: 0 }),
    ],
  };
}

/**
 * "Objective – If each undefeated investigator is at Miskatonic Quad, advance": `effects` resolve
 * once someone is still in the scenario and nobody is elsewhere, checked as one enters the only copy
 * of `location` and as one is eliminated (`eliminated`), since the last one away from it may be
 * defeated or resign instead. Written `...whenEachInvestigatorIsAt(codes.miskatonicQuad,
 * advanceAct())`.
 */
export function whenEachInvestigatorIsAt(
  location: CardCode,
  ...effects: AbilityEffect[]
): Ability[] {
  const condition = eachInvestigatorIsAt(location);
  return [
    { ...whenAnInvestigatorEnters(location, ...effects), condition },
    { window: { on: 'eliminated' }, condition, effects },
  ];
}

/**
 * "Objective – If each undefeated investigator has resigned, advance": `effects` resolve as the
 * last investigator still in leaves, once at least one of them resigned (the others were
 * defeated). The scenario then goes on to what the objective does, its act advancing with its
 * back's resolution, instead of ending with no resolution as nobody is left
 * (`investigatorLeavesEvents`). Written `whenEachUndefeatedInvestigatorResigned(advanceAct())`.
 */
export function whenEachUndefeatedInvestigatorResigned(...effects: AbilityEffect[]): Ability {
  return {
    window: { on: 'eliminated' },
    condition: {
      kind: 'allOf',
      conditions: [thereAre(eachInvestigator(), { max: 0 }), left('resigned')],
    },
    effects,
  };
}

/**
 * An objective of an agenda or act on the victory display: `effects` resolve once a card entering
 * it (or beneath the act) brings the cards `cards` names to `atLeast`, which may grow with the
 * investigators who started the game. "If there are 6 unique
 * [[Cultist]] enemies in the victory display, advance" is
 * `whenVictoryDisplayHolds(eachInZone(victoryDisplay, { trait: trait('Cultist'), unique: true }), 6, advanceAct())`.
 */
export function whenVictoryDisplayHolds(
  cards: Extract<RelativeCard, { ref: 'eachInZone' }>,
  atLeast: TokenAmount,
  ...effects: AbilityEffect[]
): Ability {
  return {
    window: { on: 'addedToVictoryDisplay' },
    condition: { kind: 'countOf', of: cards, min: atLeast },
    effects,
  };
}

/**
 * A forced ability "after [tokens] are placed on [this card]", written
 * `afterTokensPlaced('doom', drawCard(encounterDiscard, { match: { name: 'Fire!' }, who: lead() }))` (Wild Flames:
 * "after doom is placed on the agenda"). Opened by each placement (`tokensPlaced`), not by
 * corrections made by hand.
 */
export function afterTokensPlaced(token: TokenKind, ...effects: AbilityEffect[]): Ability {
  return { window: { on: 'tokensPlaced', token }, effects };
}

/**
 * A location's forced ability "after 1 or more [tokens] is placed on a [card] at [this location]",
 * written `afterTokensPlacedHere('doom', { typeCode: 'enemy', trait: trait('Cultist') },
 * placeAdditionalDoomOn(thatCard(), 1))` (City of the Unseen): `thatCard()` is the card the tokens
 * went on. It hears each placement by the game once, not the tokens an ability placed in addition.
 */
export function afterTokensPlacedHere(
  token: TokenKind,
  on: CardFilter,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'tokensPlaced', token, of: 'here', filter: on }, effects };
}

/**
 * A forced ability "after the third [token] is placed on [this card]", written
 * `afterNthTokenPlaced('doom', 3, …)` (Fury That Shakes the Earth): for the placement that puts
 * the `nth` token on the card (`placedNth`), not for the ones after it.
 */
export function afterNthTokenPlaced(
  token: TokenKind,
  nth: number,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'tokensPlaced', token }, condition: { kind: 'placedNth', nth }, effects };
}

/**
 * A forced ability of a card in play "after a [token] is placed on [another card]", which is
 * `on`, written `afterTokensPlacedOn(codes.mouthOfKnYan, 'resource', exhaustThroughUpkeep(self()))`
 * (The Winged Serpent, for the pillar tokens), wherever the two cards are. It hears each placement
 * by the game once, not corrections made by hand.
 */
export function afterTokensPlacedOn(
  on: CardCode,
  token: TokenKind,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'tokensPlaced', token, of: 'inPlay', filter: { code: on } }, effects };
}

/**
 * "Objective – If there are 2 clues per investigator on this Act, advance": `effects` resolve
 * once tokens placed on the card bring it to `atLeast` tokens of `token`, written
 * `whenTokensOnSelf('clue', perInvestigator(2), advanceAct())`. Checked as tokens arrive
 * (`tokensPlaced`), so it fires on the placement that reaches the count; once, as advancing
 * clears the act's tokens and every token-placing command emits one `TokensChanged` per card.
 */
export function whenTokensOnSelf(
  token: TokenKind,
  atLeast: ScaledValue,
  ...effects: AbilityEffect[]
): Ability {
  return {
    window: { on: 'tokensPlaced', token },
    condition: {
      kind: 'valueOf',
      value: { kind: 'tokens', token, on: { ref: 'self' } },
      min: atLeast,
    },
    effects,
  };
}

/**
 * An objective of the current agenda or act on the tokens of another card ("If there are 1
 * [per_investigator] clues on Henry Deveau: You must remove them and immediately advance"):
 * `effects` resolve once tokens placed on the only copy of `card` bring it to `atLeast` tokens of
 * `token`, written `whenTokensOn(codes.henryDeveau, 'clue', perInvestigator(1), removeTokens(
 * onlyCopy(codes.henryDeveau), 'clue', 'all'), advanceAct())`. Checked as tokens arrive on that
 * card, which the current agenda and act hear (`tokensPlaced`), like `whenTokensOnSelf`.
 */
export function whenTokensOn(
  card: CardCode,
  token: TokenKind,
  atLeast: ScaledValue,
  ...effects: AbilityEffect[]
): Ability {
  return {
    window: { on: 'tokensPlaced', token, of: 'currentActOrAgenda', filter: { code: card } },
    condition: {
      kind: 'valueOf',
      value: { kind: 'tokens', token, on: onlyCopy(card) },
      min: atLeast,
    },
    effects,
  };
}

/**
 * The reverse side of an agenda or act, written
 * `whenAdvanced(revealLocation(onlyCopy(codes.parlor)))`.
 */
export function whenAdvanced(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'advanced' }, effects };
}

/**
 * A forced ability of a card in play "when the agenda advances", heard as the current agenda
 * advances (its `advanced` window, opened for every card in play), written
 * `whenTheAgendaAdvances(discardSelf())` (Sordid and Silent).
 */
export function whenTheAgendaAdvances(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'advanced', of: 'inPlay', filter: { typeCode: 'agenda' } }, effects };
}

/**
 * "Test [skill] (difficulty)" for the investigator the window names, about
 * the card with the ability; `onPass` and `onFail` follow the answer. An
 * outcome that depends on how much the test passed or failed by holds a
 * `forEachPoint` or `byMargin` entry: "for each point you fail by, take 1
 * damage" is `{ onFail: [forEachPoint(takeDamage(1))] }`.
 */
export function skillTest(
  skill: SkillName,
  difficulty: number,
  outcomes: TestOutcomes = {},
): AbilityEffect {
  return testOf(skill, difficulty, outcomes);
}

/** What a `skillTest` does once answered, and what the table adds to its difficulty. */
export interface TestOutcomes {
  onPass?: AbilityEffect[];
  onFail?: AbilityEffect[];
  difficultyChanges?: DifficultyChange[];
  /** "If a [token] symbol is revealed during this test, you automatically succeed" (`SkillTest.succeedsOn`). */
  succeedsOn?: readonly ChaosToken[];
  /** "If you reveal a [cultist] token during this test, you automatically fail" (`SkillTest.failsOn`). */
  failsOn?: readonly ChaosToken[];
}

function testOf(
  skill: SkillName,
  difficulty: number | AnsweredAmount,
  outcomes: TestOutcomes,
): AbilityEffect {
  return {
    type: 'TestSkill',
    investigatorId: { ref: 'windowInvestigator' },
    cardId: { ref: 'self' },
    test: {
      skill,
      difficulty,
      ...(outcomes.succeedsOn === undefined ? {} : { succeedsOn: outcomes.succeedsOn }),
      ...(outcomes.failsOn === undefined ? {} : { failsOn: outcomes.failsOn }),
    },
    ...(outcomes.difficultyChanges === undefined
      ? {}
      : { difficultyChanges: outcomes.difficultyChanges }),
    onPass: outcomes.onPass ?? [],
    onFail: outcomes.onFail ?? [],
  };
}

/**
 * A location's "[action]: Investigate. If you succeed, instead of discovering clues, …" (Where Doom
 * Awaits' Base of the Hill): the investigator who takes the action investigates their location,
 * and a pass resolves `effects`, after the answer, instead of discovering clues. A card action's
 * effect, so the action is paid by `UseCardAction` and the investigation itself is no second one.
 */
export function investigateInstead(...effects: AbilityEffect[]): AbilityEffect {
  return { type: 'Investigate', investigatorId: { ref: 'windowInvestigator' }, instead: effects };
}

/**
 * "+1 difficulty for each damage on you" (`DifficultyChange.per`), a change of a `skillTest`'s
 * difficulty: `by` for each point of `quantity`.
 */
export function plusDifficultyPer(quantity: Quantity, by = 1): DifficultyChange {
  return { per: quantity, by };
}

/**
 * "+2 difficulty if there is an enemy at your location" (`DifficultyChange.when`), a change of a
 * `skillTest`'s difficulty: `by` if `condition` holds as the test is asked for (see
 * `withDifficultyChanges` on when the table is read).
 */
export function plusDifficultyIf(condition: AbilityCondition, by: number): DifficultyChange {
  return { when: condition, by };
}

/**
 * "For each point you succeed / fail by, …" (`ForEachPoint`), an entry of a
 * test's `onPass` or `onFail`: `effects` once per point, an amount multiplied
 * by it.
 */
export function forEachPoint(...effects: AbilityEffect[]): AbilityEffect {
  return { type: 'ForEachPoint', commands: effects };
}

/**
 * "…. If you fail by 2 or more, … instead" (`ByMargin`), an entry of a test's
 * `onPass` or `onFail`: by the least margin each tier needs, its effects, of
 * which the highest tier reached runs. Blood and Rust's fail is
 * `byMargin({ 0: [takeDamage(1)], 2: [takeDamage(2)] })`.
 */
export function byMargin(tiers: Readonly<Record<number, AbilityEffect[]>>): AbilityEffect {
  return {
    type: 'ByMargin',
    tiers: Object.entries(tiers).map(([atLeast, commands]) => ({
      atLeast: Number(atLeast),
      commands,
    })),
  };
}

/**
 * "Test [willpower] (3) or [agility] (3)": the investigator the window names picks one of
 * `skills` (decision `id`), then tests it like `skillTest`, with the same outcomes either way.
 * A difficulty the app cannot read ("X, where X is the number of cards in your hand",
 * `cardsInYourHand`) is an `AskedCount`: the investigator enters it as they pick the skill.
 */
export function skillTestOfEither(
  id: DecisionId,
  skills: readonly [SkillName, SkillName],
  difficulty: number,
  outcomes?: TestOutcomes,
): AbilityEffect;
/** No card changes a count the decider enters, so such a test lists no `difficultyChanges`. */
export function skillTestOfEither(
  id: DecisionId,
  skills: readonly [SkillName, SkillName],
  difficulty: AskedCount,
  outcomes?: Omit<TestOutcomes, 'difficultyChanges'>,
): AbilityEffect;
export function skillTestOfEither(
  id: DecisionId,
  skills: readonly [SkillName, SkillName],
  difficulty: number | AskedCount,
  outcomes: TestOutcomes = {},
): AbilityEffect {
  const asked = typeof difficulty === 'number' ? undefined : difficulty;
  const tested = typeof difficulty === 'number' ? difficulty : { answer: difficulty.ask };
  return youMustEither(
    id,
    'decision.chooseSkill',
    skills.map((skill) => ({
      id: skill,
      label: `skill.${skill}`,
      ...(asked ? { amounts: { [asked.ask]: asked.range } } : {}),
      effects: [testOf(skill, tested, outcomes)],
    })),
  );
}

/**
 * "Put it into play in your threat area": the card with the ability moves to
 * the threat area of the investigator the window names (the drawer).
 */
export function putIntoThreatArea(): AbilityEffect {
  return move(self(), threatAreaOf(you()));
}

/**
 * "Add it to any investigator's threat area": the card with the ability moves to the threat area
 * of an investigator the one the window names picks (the drawer, who resolves the revelation:
 * with peril nobody else can confer), Psychopomp's Song.
 */
export function addToAnyThreatArea(): AbilityEffect {
  return move(self(), threatAreaOf(anInvestigator()));
}

/**
 * "Take control of Lita Chantler": the card with the ability moves to the play area of the
 * investigator the window names (the one who took the action), out of reach of everyone else's
 * actions (`offersActionsTo`). Player cards aren't modelled, so this is for story assets.
 */
export function takeControl(): AbilityEffect {
  return move(self(), playAreaOf(you()));
}

/**
 * "Attach it to the location with the most clues": the card with the ability attaches to
 * `location`, written `attachTo(locationWithMost('clue'))` (Locked Door).
 */
export function attachTo(location: RelativeCard): AbilityEffect {
  return move(self(), attachedTo(location));
}

/**
 * "Attach to a random location": the card with the ability attaches to one of the locations in
 * play it may attach to (`Selector` `attachable`), picked with the seeded RNG; nothing without
 * one (Primordial Gateway).
 */
export function attachAtRandom(): AbilityEffect {
  return attachTo({
    ref: 'pick',
    among: eachInPlay({ typeCode: 'location' }),
    attachable: true,
    chooser: 'random',
  });
}

/**
 * "Attach to your location or a connecting location. Limit 1 per location.": the investigator who
 * draws the card with the ability picks among those it may attach to (`Selector` `attachable`),
 * nothing without one (No Turning Back).
 */
export function attachHereOrNextDoor(): AbilityEffect {
  return attachTo({
    ref: 'pick',
    among: eachInPlay({ typeCode: 'location', connectedTo: yourLocation(), orThere: true }),
    attachable: true,
    chooser: 'you',
  });
}

/** A card a `Selector` picks, as card effects name one. */
type PickedCard = Extract<RelativeCard, { ref: 'pick' }>;

/** An investigator a `Selector` picks, as card effects name one. */
type PickedInvestigator = Extract<RelativeInvestigator, { ref: 'pick' }>;

/** The candidates nearest to the investigator the window names (`PickMeasure`). */
const NEAREST = { measure: { kind: 'distance' }, extreme: 'fewest' } as const;

/**
 * "Toward Rivertown or Main Path" on an enemy: of the locations in play `filter` matches, the one
 * nearest to the card with the ability (`PickMeasure` `distance` from `self`), the lead
 * investigator picking between equally near ones; none when none is in play, so a move toward it
 * is left out. Written `moveEnemyTowards(self(), nearestToIt({ name: ['Rivertown', 'Main Path']
 * }), { forced: true })` (Corpse-Taker).
 */
export function nearestToIt(filter: CardFilter): PickedCard {
  return {
    ref: 'pick',
    among: eachInPlay({ ...filter, typeCode: 'location' }),
    best: { measure: { kind: 'distance', from: 'self' }, extreme: 'fewest' },
    chooser: 'lead',
  };
}

/**
 * "The leftmost location" (`PickMeasure` `column`): of the locations in play, the one farthest
 * left in its map's book layout; the lead investigator picks between locations in one column.
 * Written `removeLocationOutright(leftmostLocation())` (The Essex County Express agendas).
 */
export function leftmostLocation(): PickedCard {
  return {
    ref: 'pick',
    among: eachInPlay({ typeCode: 'location' }),
    best: { measure: { kind: 'column' }, extreme: 'fewest' },
    chooser: 'lead',
  };
}

/**
 * "The location with the most clues and without a copy of [this card] attached": the lead
 * investigator picks among those with as many (`Selector`).
 */
export function locationWithMost(token: TokenKind): PickedCard {
  return {
    ref: 'pick',
    among: eachInPlay({ typeCode: 'location' }),
    attachable: true,
    best: { measure: { kind: 'tokens', token }, extreme: 'most' },
    chooser: 'lead',
  };
}

/**
 * "The [[Cultist]] enemy in play with the most doom on it": of the enemies `filter` matches, those
 * holding the most `token`, the lead investigator picking among equally many (`Selector`). Only
 * enemies holding any count, so with none an effect on it is left out and `ifNoCandidate` holds.
 */
export function enemyWithMost(token: TokenKind, filter: EnemyFilter = {}): PickedCard {
  return {
    ref: 'pick',
    among: eachEnemy({ ...filter, withToken: token }),
    best: { measure: { kind: 'tokens', token }, extreme: 'most' },
    chooser: 'lead',
  };
}

/**
 * "Any [[Sanctum]] location": the lead investigator picks one of the locations in play `filter`
 * matches (`Selector`), none when none is in play, so the effect is left out. Written
 * `spawnEnemyAt(setAsideCopy(codes.summonedBeast), anyLocation({ trait: trait('Sanctum') }))`.
 * A filter only one location can match asks nobody: `anyLocation({ onCell })`, the location on
 * one place of a map.
 */
export function anyLocation(filter: Omit<EachInPlayRef, 'ref'> = {}): PickedCard {
  return { ref: 'pick', among: eachInPlay({ ...filter, typeCode: 'location' }), chooser: 'lead' };
}

/**
 * "Choose a location where there is at least 1 investigator": one of the locations in play
 * `filter` matches, picked by the investigator the window names (`Selector` `you`), as a
 * treachery's drawer chooses; none when none matches, so the effect is left out. Written
 * `onChosen(aLocation({ investigators: { min: 1 } }), …)` (Ill Omen).
 */
export function aLocation(filter: Omit<EachInPlayRef, 'ref' | 'typeCode'> = {}): PickedCard {
  return { ref: 'pick', among: eachInPlay({ ...filter, typeCode: 'location' }), chooser: 'you' };
}

/**
 * "A connecting [[Road]] location of the driver's choice": one of the locations in play `filter`
 * matches, picked by the driver of the vehicle the effect is for (`Selector` `driver`), as Pedal to
 * the Metal moves "each vehicle that is running" (`forEachCard`, the vehicle as `thatCard`).
 */
export function aLocationOfTheDriversChoice(
  filter: Omit<EachInPlayRef, 'ref' | 'typeCode'> = {},
): PickedCard {
  return { ref: 'pick', among: eachInPlay({ ...filter, typeCode: 'location' }), chooser: 'driver' };
}

/**
 * "You must attach [it] to either the current agenda or the current act. Limit 1 per agenda/act.":
 * the card with the ability attaches to the current agenda or act the investigator the window
 * names picks (`Selector` `you`), only among those it may attach to (`attachable`, its
 * `CardStats.limit`); nowhere when neither may take it, so it is discarded (Light of Aforgomon).
 */
export function attachToTheCurrentAgendaOrAct(): AbilityEffect {
  return attachTo({
    ref: 'pick',
    among: eachInPlay({ typeCode: ['agenda', 'act'] }),
    attachable: true,
    chooser: 'you',
  });
}

/** "Attach [it] to the current agenda" (Conspiracy of Blood); the lead picks when several are current. */
export function attachToTheCurrentAgenda(): AbilityEffect {
  return attachTo({
    ref: 'pick',
    among: eachInPlay({ typeCode: 'agenda' }),
    attachable: true,
    chooser: 'lead',
  });
}

/**
 * "Choose a location … Place 1 doom on that location. Each investigator at the chosen location
 * takes 1 horror.": the card `pick` names, chosen once, then `effects` for it, each naming it as
 * `thatCard()`, in turn (`AbilityOnChosen`). Written `onChosen(aLocation(…), placeDoomOn(thatCard(),
 * 1), takeHorror(1, eachInvestigator({ at: thatCard() })))` (Ill Omen). An investigator `pick`
 * names is the "you" of `effects` instead: `onChosen(whoeverResolvesIt(), skillTest('willpower',
 * 4))`.
 */
export function onChosen(
  pick: PickedCard | PickedInvestigator,
  ...effects: AbilityEffect[]
): AbilityEffect {
  return { type: 'OnChosen', pick, commands: effects };
}

/**
 * "Choose one of them at random": one of the cards `among` names, picked by the game with its
 * seeded RNG, so nobody chooses (`Selector` `random`, `ResolveAtRandom`); none when `among` names
 * none, so the effect is left out. Written `moveCard(randomCard(eachInZone(…)), …)` (Blood on the
 * Altar's agendas, a random potential sacrifice beneath the agenda deck).
 */
export function randomCard(among: PickedCard['among']): PickedCard {
  return { ref: 'pick', among, chooser: 'random' };
}

/**
 * `count` different cards of `among` picked at random, one at a time with the effect that names
 * them (`OnChosen`): "put that many random set-aside Diverging Path locations into play" is
 * `onChosen(randomCards(setAsidePaths, cluesJustDiscovered()), …)`.
 */
export function randomCards(among: PickedCard['among'], count: TokenAmount | Quantity): PickedCard {
  return { ref: 'pick', among, chooser: 'random', count };
}

/**
 * "The nearest location without a copy of [this card] attached": the lead investigator picks
 * among those equally near (`Selector`), written `attachTo(nearestLocation())` (Fire!).
 */
export function nearestLocation(): PickedCard {
  return {
    ref: 'pick',
    among: eachInPlay({ typeCode: 'location' }),
    attachable: true,
    best: NEAREST,
    chooser: 'lead',
  };
}

/**
 * "The nearest location that can have its flood level increased" (Rising Tides): of the locations
 * in play `filter` matches, the nearest to the investigator the window names, the lead
 * investigator picking among equally near ones (`Selector`); none when no location matches.
 */
export function nearestLocationWhere(filter: Omit<EachInPlayRef, 'ref' | 'typeCode'>): PickedCard {
  return {
    ref: 'pick',
    among: eachInPlay({ ...filter, typeCode: 'location' }),
    best: NEAREST,
    chooser: 'lead',
  };
}

/**
 * "This location" on a card attached to a location, or "her location" on an enemy (`selfLocation`):
 * "each investigator at this location", written `takeDamage(1, eachInvestigator({ at:
 * thisLocation() }))` (Fire!), or "the clues on Abigail Foreman's location".
 */
export function thisLocation(): RelativeCard {
  return { ref: 'selfLocation' };
}

/**
 * "If there is no such location, …": `ability` fires only while `ref` stands for
 * nothing as its window opens, written
 * `ifNoCandidate(locationWithMost('clue'), whenRevealed(gainSurge()))` (Locked Door).
 */
export function ifNoCandidate(ref: PickedRef, ability: Ability): Ability {
  return ifCondition({ kind: 'countOf', of: ref, max: 0 }, ability);
}

/**
 * "Attach it to your location": the card with the ability attaches to the
 * location of the investigator the window names, within its limit per
 * location (`{ ref: 'windowLocation' }`).
 */
export function attachToLocation(): AbilityEffect {
  return move(self(), attachedTo(yourLocation()));
}

/** "Discard it": the card with the ability, onto the top of the encounter discard (`discard`). */
export function discardSelf(): AbilityEffect {
  return discard({ ref: 'self' });
}

/**
 * "Discard [card]": a `MoveCard` onto the top of the encounter discard, where "topmost" effects
 * look for it. A card leaving play leaves its tokens and attachments behind, and a player card
 * goes back to its owner instead (`handleMoveCard`).
 */
export function discard(card: RelativeCard): AbilityEffect {
  return move(card, encounterDiscard, 'top');
}

/**
 * "Place X doom on [[Cultist]] enemies in play, divided as evenly as possible" (`PlaceDoomEvenly`):
 * `forEachPoint(placeDoomEvenly(1, { trait: trait('Cultist') }))` where X is the amount you failed
 * by (From Another Time).
 */
export function placeDoomEvenly(amount: number, match: CardFilter): AbilityEffect {
  return { type: 'PlaceDoomEvenly', amount, match };
}

/**
 * "Take N damage": the investigator the window names takes `amount` damage,
 * or `who` does ("each investigator at its location takes 1 damage"). A `TakeDamageAndHorror`
 * with no horror; for an investigator's ID it is a plain command (`takeDamage(2, alice)`).
 */
export function takeDamage(amount: number, who: InvestigatorId): TakeDamageAndHorror;
export function takeDamage(amount: number, who?: RelativeInvestigator): WoundEffect;
export function takeDamage(
  amount: number,
  who: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
): Wounds {
  return wounds({ damage: amount, horror: 0 }, who);
}

/**
 * "You must take X damage or horror, divided as you wish" (`TakeDividedWounds`): X a number or
 * read from the table as the ability resolves (`TokenX`), written `takeDividedWounds({ kind:
 * 'total', of: [{ kind: 'sum', of: tokensOn(yourLocation(), 'doom') }, { kind: 'sum', of:
 * tokensOn(yourLocation(), 'breach') }] })` (Terror Unleashed).
 */
export function takeDividedWounds(
  total: number | TokenX,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'TakeDividedWounds', investigatorId: who, total };
}

/**
 * "Place N of your clues on your location" (False Lead), or `'all'` of them: a `MoveTokens` from
 * the investigator to the location they are at, as many as they have; none without a location.
 * With `on`, onto that card instead: "place 1 of your clues on its location" is
 * `placeYourClues(1, you(), thisLocation())` (Disciple of the Devourer).
 */
export function placeYourClues(amount: number | 'all', who: InvestigatorId): MoveTokens;
export function placeYourClues(
  amount: number | 'all',
  who?: RelativeInvestigator,
  on?: RelativeCard,
): AbilityEffect;
export function placeYourClues(
  amount: number | 'all',
  who: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
  on?: RelativeCard,
): TokenMove {
  return tokenMove(
    'clue',
    amount,
    { investigator: who },
    on === undefined ? { locationOf: who } : { card: on },
  );
}

/**
 * Stamps `source` on `command` and, for a choice, on each command of its options, so the notice of
 * a deferred command names the card that asked, and a command the players also send does what it
 * can instead of refusing (`AskedByCard`).
 */
export function withSource<C extends { readonly type: string }>(
  command: C,
  source: CommandSource,
): C {
  if (command.type !== 'RequestDecision') return { ...command, source };
  // Narrowing on `type` doesn't reach a generic `C`; the type says it is a `RequestDecision`.
  const { decision } = command as unknown as RequestDecision;
  const options = decision.options.map((option) => ({
    ...option,
    commands: option.commands.map((inner) => withSource(inner, source)),
  }));
  return { ...command, source, decision: { ...decision, options } };
}

/**
 * "Take 1 horror and 1 damage": both at once (`TakeDamageAndHorror`), so a
 * defeat by one does not lose the other, written
 * `takeDamageAndHorror({ damage: 1, horror: 1 })` (On Wings of Darkness); for an
 * investigator's ID it is a plain command.
 */
export function takeDamageAndHorror(
  amounts: WoundAmounts,
  who: InvestigatorId,
): TakeDamageAndHorror;
export function takeDamageAndHorror(amounts: WoundAmounts, who?: RelativeInvestigator): WoundEffect;
export function takeDamageAndHorror(
  amounts: WoundAmounts,
  who: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
): Wounds {
  return wounds(amounts, who);
}

/** The damage and horror one effect deals: `TakeDamageAndHorror`'s amounts. */
type WoundAmounts = Pick<TakeDamageAndHorror, 'damage' | 'horror'>;

/**
 * What the wound factories return: a `TakeDamageAndHorror` for an investigator's ID, an
 * `AbilityEffect` for a reference; their overloads give callers the one they asked for.
 */
type Wounds = TakeDamageAndHorror & AbilityEffect;

/** A wound factory's effect for an investigator a card's ability names (`you()`, `eachInvestigator(…)`). */
type WoundEffect = Extract<AbilityEffect, { readonly type: 'TakeDamageAndHorror' }>;

/** The one command for an investigator's wounds (ME.9d): plain damage or horror is the other at 0. */
function wounds(amounts: WoundAmounts, who: InvestigatorId | RelativeInvestigator): Wounds {
  // One literal for both shapes, as in `tokenMove`.
  return { type: 'TakeDamageAndHorror', investigatorId: who, ...amounts } as Wounds;
}

/**
 * "Take 1 horror for each clue on that location" (`AbilityAmountPer`): the amount of each effect
 * multiplied by `quantity`, counted once as the ability resolves, written
 * `amountForEach(tokensOn(thatCard(), 'clue'), takeHorror(1))`; nothing when it counts 0.
 * "Discover all of the clues on Pnakotus and draw that many cards" is
 * `amountForEach(tokensOn(self(), 'clue'), discoverClues(1, self()), drawCards(1))`.
 */
export function amountForEach(quantity: Quantity, ...effects: MultipliedEffect[]): AbilityEffect {
  return { type: 'AmountPer', per: { kind: 'sum', of: quantity }, effects };
}

/**
 * "Take 1 damage and 1 horror. For each act deck the investigators have completed, … +1 damage and
 * +1 horror" (The Secret Must Be Kept): each effect's amount once, and once more for each point of
 * `quantity`, all dealt at once (`AbilityAmountPer.plus`), written
 * `amountOnceAndForEach(howMany(…), takeDamageAndHorror({ damage: 1, horror: 1 }))`.
 */
export function amountOnceAndForEach(
  quantity: Quantity,
  ...effects: MultipliedEffect[]
): AbilityEffect {
  return { type: 'AmountPer', per: { kind: 'sum', of: quantity }, plus: 1, effects };
}

/**
 * "Take 1 direct damage": damage or horror that can't be assigned to assets, so it goes on the
 * investigator without asking them (`TakeDamageAndHorror.direct`), written
 * `direct(takeDamage(1))` (Fire!, Cosmic Evils).
 */
export function direct<W extends TakeDamageAndHorror | WoundEffect>(wound: W): W {
  return { ...wound, direct: true };
}

/**
 * "Heal N damage" or "heal N horror" (St. Mary's Hospital, Arkham Asylum): up to `amount` of the
 * investigator's wounds back to the pool (`MoveTokens`), as much as there is (an ID gives a plain
 * command).
 */
export function heal(stat: WoundKind, amount: number, who: InvestigatorId): MoveTokens;
export function heal(stat: WoundKind, amount: number, who?: RelativeInvestigator): AbilityEffect;
export function heal(
  stat: WoundKind,
  amount: number,
  who: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
): TokenMove {
  return tokenMove(stat, amount, { investigator: who }, 'pool');
}

/**
 * "Draw the top card of" a pile other than the encounter deck (`DrawCard`), by the investigator
 * the window names or `who`: the Cultist deck (Uncovering the Conspiracy,
 * `drawCard(scenarioDeck(CULTIST_DECK))`), the facedown card beneath your location (Augurs of
 * Flame, `drawCard(beneath(yourLocation()))`; Smoke and Mirrors deals only facedown cards there,
 * so the top one is the facedown card). With `match`, the first card of the pile, top down, that
 * fits it, and nothing when none does: "the lead investigator draws the topmost copy of Fire! in
 * the encounter discard pile" (Wild Flames) is
 * `drawCard(encounterDiscard, { match: { name: 'Fire!' }, who: lead() })`.
 */
export function drawCard(
  from: Extract<AbilityEffect, { readonly type: 'DrawCard' }>['from'],
  {
    match,
    who = { ref: 'windowInvestigator' },
  }: { match?: CardFilter; who?: RelativeInvestigator } = {},
): AbilityEffect {
  return {
    type: 'DrawCard',
    investigatorId: who,
    from,
    ...(match !== undefined && { pick: { match } }),
  };
}

/** "Draw N cards" (Your House, Southside's Historical Society). */
export function drawCards(
  amount: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): Extract<AbilityEffect, { readonly type: 'DrawCards' }> {
  return { type: 'DrawCards', investigatorId: who, amount };
}

/**
 * "Discard N cards at random from your hand", of `who` ("each investigator discards 1 card at
 * random", What's Going On?!).
 */
export function discardAtRandom(
  amount: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardFromHand', investigatorId: who, amount, atRandom: true };
}

/**
 * "Choose and discard N cards from your hand", of `who` (Science Hall): the player picks which, so
 * it is left to the players like `DrawCards`.
 */
export function discardFromHand(
  amount: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardFromHand', investigatorId: who, amount };
}

/**
 * "Discard each card in your hand that is of the chosen cardtype", of `who`: each investigator
 * with `eachInvestigator()` (Terror from Beyond), left to the players (`DiscardEachCardOfType`).
 */
export function discardEachCardOfType(
  types: readonly PlayerCardType[],
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardEachCardOfType', investigatorId: who, types };
}

/**
 * "Choose and discard cards from your hand until you have N cards in your hand", of `who` (Town
 * Hall), left to the players (`DiscardHandDownTo`), who also check whether they hold more. In a
 * test's outcomes, `discardHandDownTo('testedSkillValue')` is "choose and discard all but X cards
 * from your hand. X is your modified skill value for this test" (Captive Mind).
 */
export function discardHandDownTo(
  keep: DiscardHandDownTo['keep'],
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardHandDownTo', investigatorId: who, keep };
}

/**
 * "Discard cards with a total combined cost of at least 5 from your hand", of `who`: written
 * `payWith(discardHandWorth(5, 'cost'))` as an action's cost (Zócalo), with `'skillIcons'` for "a
 * combined total of at least 4 skill icons" (its Return version). Left to the players
 * (`DiscardHandWorth`).
 */
export function discardHandWorth(
  atLeast: number,
  of: DiscardHandWorth['of'],
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardHandWorth', investigatorId: who, atLeast, of };
}

/** "Discard each non-weakness card in your hand" (Cyclopean Vaults), left to the players (`DiscardEachNonWeakness`). */
export function discardEachNonWeakness(): AbilityEffect {
  return { type: 'DiscardEachNonWeakness', investigatorId: { ref: 'windowInvestigator' } };
}

/**
 * "Discard any number of cards from your hand. Shuffle your discard pile into your deck and draw
 * cards equal to `extra` more than the number of cards you discarded" (Towers of Pnakotus, 1 more),
 * left to the players (`DiscardAndRedraw`).
 */
export function discardAndRedraw({ extra }: { extra: number }): AbilityEffect {
  return { type: 'DiscardAndRedraw', investigatorId: { ref: 'windowInvestigator' }, extra };
}

/**
 * "If you have fewer than N cards in your hand: Draw cards until you have exactly N cards in your
 * hand" (Cyclopean Vaults), left to the players (`DrawHandUpTo`), who also check whether they hold
 * fewer.
 */
export function drawHandUpTo(cards: number): AbilityEffect {
  return { type: 'DrawHandUpTo', investigatorId: { ref: 'windowInvestigator' }, cards };
}

/**
 * "Discard the top N cards of your deck", of `who` (Visions of Futures Past, once per point failed
 * by): the game holds no player deck, so it is left to the players (`DiscardFromDeck`).
 */
export function discardTopOfDeck(
  amount: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardFromDeck', investigatorId: who, amount };
}

/**
 * "Shuffle your discard pile into your deck. Discard cards from the top of your deck until a
 * weakness is discarded. Draw that weakness", of `who` (Templo Mayor), left to the players
 * (`DigForWeakness`).
 */
export function digForWeakness(
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DigForWeakness', investigatorId: who };
}

/**
 * "Shuffle a weakness from your discard pile into your deck" (Templo Mayor), left to the players
 * (`ShuffleWeaknessIntoDeck`).
 */
export function shuffleWeaknessIntoDeck(): AbilityEffect {
  return { type: 'ShuffleWeaknessIntoDeck', investigatorId: { ref: 'windowInvestigator' } };
}

/**
 * "Remove the top N cards of your deck from the game", of `who` (Lost Humanity, once per point
 * failed by), left to the players like `discardTopOfDeck` (`DiscardFromDeck.removedFromGame`).
 */
export function removeTopOfDeckFromGame(
  amount: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardFromDeck', investigatorId: who, amount, removedFromGame: true };
}

/**
 * "Choose and shuffle a non-story asset you control into your deck" (Pushed into the Beyond), of
 * `who`, left to the players (`ShuffleAssetIntoDeck`); with `movingTokens`, "moving all damage and
 * horror from that asset to your investigator" (Lost in Time). With `damagedNow`, the assets the
 * damage just before it was assigned to instead: "each asset assigned damage by this effect that
 * is not defeated is shuffled into its owner's deck" (Wracked by Time,
 * `shuffleAssetIntoDeck({ damagedNow: true })`).
 */
export function shuffleAssetIntoDeck({
  damagedNow = false,
  movingTokens = false,
  who = { ref: 'windowInvestigator' },
}: {
  damagedNow?: boolean;
  movingTokens?: boolean;
  who?: RelativeInvestigator;
} = {}): AbilityEffect {
  return {
    type: 'ShuffleAssetIntoDeck',
    investigatorId: who,
    ...(damagedNow && { damagedNow }),
    ...(movingTokens && { movingTokens }),
  };
}

/**
 * "Remember that you have 'collected a strange liquid'" (Horrific Descent): a fact of this game a
 * later card or the resolution asks about, never written to the campaign log (Rules Reference,
 * "Remember that…"). It goes on the table as a reminder that lasts the scenario, its words the
 * i18n key `textKey` (`AddReminder.textIsKey`), so the players see what the game remembers. A
 * card that asks about the fact reads it back with `rememberedOf`; the players can remove the
 * reminder, which takes the fact back. A resolution asks the players.
 */
export function rememberThat(textKey: string): AbilityEffect {
  return { type: 'AddReminder', on: 'table', text: textKey, textIsKey: true, ends: 'scenario' };
}

/** "Choose and discard 1 asset you control" (Crypt Chill). */
export function discardAsset(
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DiscardAsset', investigatorId: who };
}

/**
 * A search of the investigator's deck for a card with one of `traits`, taken into hand before the
 * deck is shuffled (Ma's Boarding House, Miskatonic University), of only the `top` cards when the
 * card says so.
 */
export function searchDeck(
  traits: readonly Trait[],
  { top, play }: { top?: number; play?: true } = {},
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return {
    type: 'SearchDeck',
    investigatorId: who,
    traits,
    ...(top === undefined ? {} : { top }),
    ...(play === undefined ? {} : { play }),
  };
}

/**
 * "Search the top 9 cards of your deck for up to 2 [[Item]] assets and draw them. Shuffle your
 * deck" (City of the Great Race's reverse side): `searchTopForAssets(9, { upTo: 2, traits })`.
 */
export function searchTopForAssets(
  top: number,
  { upTo, traits }: { upTo: number; traits: readonly Trait[] },
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'SearchDeck', investigatorId: who, traits, top, upToAssets: upTo };
}

/**
 * "Search the collection for a random basic [[Madness]] weakness and add it to your hand": the
 * investigator the window names takes one (`TakeRandomBasicWeakness`), left to the players.
 */
export function takeRandomBasicWeakness(
  trait: Trait,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'TakeRandomBasicWeakness', investigatorId: who, trait };
}

/**
 * "Search the collection for a random basic [[Madness]] or [[Injury]] weakness and shuffle it into
 * your deck" (Crossing the Threshold): `takeRandomBasicWeakness`, into the deck instead.
 */
export function shuffleRandomBasicWeaknessIntoDeck(trait: Trait, orTrait: Trait): AbilityEffect {
  return {
    type: 'TakeRandomBasicWeakness',
    investigatorId: { ref: 'windowInvestigator' },
    trait,
    orTrait,
    into: 'deck',
  };
}

/**
 * "([codex] N)": the investigator the window names reads entry `entry` of the scenario's codex in
 * the campaign guide (`ReadCodexEntry`), left to the players.
 */
export function codex(
  entry: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'ReadCodexEntry', investigatorId: who, entry: codexEntry(entry) };
}

/**
 * "Read Flashback II in the Campaign Guide": the investigator the window names reads that flashback
 * (`ReadFlashback`), left to the players; written `readFlashback(2)` beside the flashback's own
 * effects, `addToStoryList(…)` and `removeChaosToken(…, 'campaign')`.
 */
export function readFlashback(
  flashback: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'ReadFlashback', investigatorId: who, flashback: flashbackNumber(flashback) };
}

/**
 * "Heal N horror from an [[Ally]] asset at this location" (`HealAsset`), left to the players:
 * `healAsset('horror', 1, trait('Ally'))`.
 */
export function healAsset(
  stat: WoundKind,
  amount: number,
  assetTrait: Trait,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'HealAsset', investigatorId: who, stat, amount, trait: assetTrait };
}

/**
 * "Deal 5 damage to an [[Ally]] asset you control" (`DamageAsset`), left to the players:
 * `damageAsset('damage', 5, trait('Ally'))` (Snake Bite).
 */
export function damageAsset(
  stat: WoundKind,
  amount: number,
  assetTrait: Trait,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DamageAsset', investigatorId: who, stat, amount, trait: assetTrait };
}

/**
 * "Deal 1 damage to each of your [[Ally]] assets" (`DamageAsset` with `each`), left to the
 * players like `damageAsset`: `damageEachAsset('damage', 1, trait('Ally'))` (Passage into the
 * Veil).
 */
export function damageEachAsset(stat: WoundKind, amount: number, assetTrait: Trait): AbilityEffect {
  return {
    type: 'DamageAsset',
    investigatorId: { ref: 'windowInvestigator' },
    stat,
    amount,
    trait: assetTrait,
    each: true,
  };
}

/** "Gain N clues from the token pool" (Northside): a `MoveTokens` from the pool. */
export function gainClues(amount: number, who: InvestigatorId): MoveTokens;
export function gainClues(amount: number, who?: RelativeInvestigator): AbilityEffect;
export function gainClues(
  amount: number,
  who: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
): TokenMove {
  return tokenMove('clue', amount, 'pool', { investigator: who });
}

/**
 * "Discover 1 clue at your location" (`DiscoverClues`: the window's location, else the location of
 * the investigator it names), or at another location ("discover 1 clue
 * at a [[Central]] location", `discoverClues(1, locationWith({ trait: trait('Central') }))`): as many as the
 * location has, none for an investigator who may not discover clues, unlike `gainClues`, which
 * takes them from the token pool.
 */
export function discoverClues(
  amount: number,
  location: RelativeCard = { ref: 'windowLocation' },
): Extract<AbilityEffect, { readonly type: 'DiscoverClues' }> {
  return {
    type: 'DiscoverClues',
    investigatorId: { ref: 'windowInvestigator' },
    locationId: location,
    amount,
  };
}

/**
 * "Lose 1 action" or "lose all remaining actions" (`AdjustActions`): no more than remain, none
 * once they are gone; outside the turn they come off this round's actions.
 */
export function loseActions(amount: number | 'all'): AbilityEffect {
  return {
    type: 'AdjustActions',
    investigatorId: { ref: 'windowInvestigator' },
    delta: amount === 'all' ? 'allRemaining' : -amount,
  };
}

/**
 * "You cannot … this round" (`RestrictInvestigator`) for the investigator the window names:
 * `youCannotThisRound({ cannot: ['play', 'commit'], what: 'cards', cards: { types: ['skill'] } })`
 * is Languor's once the discarded card was a skill.
 */
export function youCannotThisRound(restriction: InvestigatorRestriction): AbilityEffect {
  return {
    type: 'RestrictInvestigator',
    investigatorId: { ref: 'windowInvestigator' },
    restriction,
    until: 'round',
  };
}

/**
 * "It gets -2 fight until the end of the round", "you get +2 [willpower] for this test"
 * (`Modify`): a value of a card in play, or a skill of an investigator, changed by `by` until
 * `until` ends. Written `modify(thatCard(), 'fight', -2, 'round')` or
 * `modify(you(), 'willpower', 2, 'test')`; a skill names an investigator, any other value a card.
 */
export function modify(
  card: RelativeCard,
  value: CardValue | PointsValue,
  by: number,
  until: ModifierDuration,
): AbilityEffect;
export function modify(
  who: RelativeInvestigator,
  value: SkillName,
  by: number,
  until: ModifierDuration,
): AbilityEffect;
export function modify(
  target: RelativeCard | RelativeInvestigator,
  value: CardValue | PointsValue | SkillName,
  by: number,
  until: ModifierDuration,
): AbilityEffect {
  // The overloads pair a skill with an investigator and any other value with a card.
  return isSkillName(value)
    ? { type: 'Modify', investigatorId: target as RelativeInvestigator, value, by, until }
    : { type: 'Modify', cardId: target as RelativeCard, value, by, until };
}

/**
 * "Set Valusia's shroud to 0 for the remainder of the game" (`Modify.setTo`), written
 * `setForTheGame(self(), 'shroud', 0)`.
 */
export function setForTheGame(card: RelativeCard, value: CardValue, setTo: number): AbilityEffect {
  return { type: 'Modify', cardId: card, value, setTo, until: 'game' };
}

/**
 * "Until the end of the round, [this] is considered to be connected to that location, and vice
 * versa" (`ConnectUntil`): `connectUntil(self(), thatCard(), 'round')` (Tomb of the Ancients), or
 * with 'act' "for the remainder of this act" (Sealed Passage).
 */
export function connectUntil(
  from: RelativeCard,
  to: RelativeCard,
  until: LastingConnection['until'],
): AbilityEffect {
  return { type: 'ConnectUntil', from, to, until };
}

/**
 * "End your turn" (`EndTurn`): does nothing outside the turn of the investigator the window names.
 * What is still resolving goes on after it, as does the action that provoked an attack of opportunity.
 */
export function endYourTurn(): AbilityEffect {
  return { type: 'EndTurn', investigatorId: { ref: 'windowInvestigator' } };
}

/**
 * "Gain N resources" (First Bank of Arkham): a `MoveTokens` from the pool. The basic resource
 * action is `GainResources`, which provokes attacks of opportunity.
 */
export function gainResources(amount: number, who: InvestigatorId): MoveTokens;
export function gainResources(amount: number, who?: RelativeInvestigator): AbilityEffect;
export function gainResources(
  amount: number,
  who: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
): TokenMove {
  return tokenMove('resource', amount, 'pool', { investigator: who });
}

/** "Take N horror", like `takeDamage` (no damage; an ID gives a plain command): Goat Spawn is `whenDefeated(takeHorror(1, eachInvestigator({ at: itsLocation() })))`. */
export function takeHorror(amount: number, who: InvestigatorId): TakeDamageAndHorror;
export function takeHorror(amount: number, who?: RelativeInvestigator): WoundEffect;
export function takeHorror(
  amount: number,
  who: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
): Wounds {
  return wounds({ damage: 0, horror: amount }, who);
}

/**
 * "Each [unengaged] [[trait]] enemy [at a location] [engaged with you]" (`eachEnemy`), which
 * repeats the effect for each, written `eachEnemy({ trait: trait('Ghoul'), unengaged: true })`,
 * `eachEnemy({ at: itsLocation() })` or `eachEnemy({ engagedWith: you() })`.
 */
export function eachEnemy(
  filter: EachEnemyFilter = {},
): Extract<RelativeCard, { ref: 'eachEnemy' }> {
  return { ref: 'eachEnemy', ...filter };
}

/** "The lead investigator" (`lead`). */
export function lead(): RelativeInvestigator {
  return { ref: 'lead' };
}

/** "This card", "it": the card that has the ability (`self`). */
export function self(): RelativeCard {
  return { ref: 'self' };
}

/**
 * "It", "that enemy": the card this repetition of a `forEach` ability is for (`thatCard`), written
 * `forEachEnemy({}, atEndOfRound(placeDoomOn(thatCard(), 1)))` for "for each enemy, place 1 doom on it".
 */
export function thatCard(): RelativeCard {
  return { ref: 'thatCard' };
}

/**
 * Each card in play `filter` matches (`eachInPlay`), only those at the locations `at` names when
 * given: `eachInPlay({ code: codes.litaChantler, at: yourLocation() })`.
 */
export function eachInPlay(filter: Omit<EachInPlayRef, 'ref'> = {}): EachInPlayRef {
  return { ref: 'eachInPlay', ...filter };
}

/** "You": the investigator the window names (`windowInvestigator`), such as the drawer. */
export function you(): RelativeInvestigator {
  return { ref: 'windowInvestigator' };
}

/** "Your location": the location the window names, or the one of the investigator it names (`windowLocation`). */
export function yourLocation(): RelativeCard {
  return { ref: 'windowLocation' };
}

/**
 * "Disengage from each non-[[Nightgaunt]] enemy engaged with you": each enemy
 * `filter` matches that is engaged with the investigator the window names
 * disengages (`DisengageEnemy`), written
 * `disengageFromEachEnemy({ withoutTrait: trait('Nightgaunt') })`.
 */
export function disengageFromEachEnemy(filter: EnemyFilter = {}): AbilityEffect {
  return { type: 'DisengageEnemy', enemyId: eachEnemy({ ...filter, engagedWith: you() }) };
}

/**
 * The rule that a ready, unengaged enemy at an investigator's location engages
 * them (`EngageReadyEnemies`), checked once the effects before it are done:
 * an enemy On Wings of Darkness disengages engages whoever is still there
 * after the drawer moved away.
 */
export function engageReadyEnemies(): AbilityEffect {
  return { type: 'EngageReadyEnemies' };
}

/**
 * "A [[Central]] location" other than your location, as moving there would be no move: the
 * investigator the window names picks one (`Selector`), written
 * `moveTo(locationWith({ trait: trait('Central') }))`.
 */
export function locationWith({ connected, ...filter }: LocationFilter = {}): PickedCard {
  const connecting = connected === undefined ? {} : { connectedTo: yourLocation() };
  return {
    ref: 'pick',
    among: eachInPlay({ ...filter, typeCode: 'location', ...connecting }),
    except: yourLocation(),
    chooser: 'you',
  };
}

/**
 * "An enemy at your location", "a [[Cultist]] enemy with no doom on it" (`anEnemy`), picked by
 * the investigator the window names when several match:
 * `dealDamageTo(anEnemy({ at: yourLocation() }), perInvestigator(1))` (Blaze of Glory),
 * `placeDoomOn(anEnemy({ trait: trait('Cultist'), withoutToken: 'doom' }), 1)` (Blasphemous
 * Invocation).
 */
export function anEnemy(filter: { at?: RelativeCard } & EnemyFilter = {}): PickedCard {
  return { ref: 'pick', among: eachEnemy(filter), chooser: 'you' };
}

/**
 * "You automatically evade the serpent" (`EvadeEnemy`), for the investigator the window names: no
 * test, so no "successful" evade.
 */
export function evadeAutomatically(enemy: RelativeCard): AbilityEffect {
  return { type: 'EvadeEnemy', enemyId: enemy, investigatorId: you() };
}

/**
 * "[Enemy] moves 1 location towards [location]" (`MoveEnemy` with `toward`), written
 * `moveEnemyTowards(eachEnemy({ trait: trait('Ghoul'), unengaged: true }), onlyCopy(codes.parlor))`.
 * With `forced`, an engaged enemy disengages and moves too ("Forced – When the round ends: each
 * [[Cultist]] enemy moves once toward Underground Cistern"); with `attacksIfItEngages`, an enemy
 * that engages an investigator where it arrives attacks them (Aerial Pursuit), or with
 * `attacksIfItEngages: you()` only when it engages you (Hunted Down).
 */
export function moveEnemyTowards(
  enemy: RelativeCard,
  location: RelativeCard,
  options: { forced?: true; attacksIfItEngages?: true | RelativeInvestigator } = {},
): AbilityEffect {
  return {
    type: 'MoveEnemy',
    enemyId: enemy,
    toward: location,
    ...(options.forced === true ? { forced: true } : {}),
    ...(options.attacksIfItEngages === undefined
      ? {}
      : { attacksIfItEngages: options.attacksIfItEngages }),
  };
}

/** "Lose N resources": a `MoveTokens` back to the pool (Rogue Gangster). */
export function loseResources(
  amount: number,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return tokenMove('resource', amount, { investigator: who }, 'pool');
}

/**
 * "Each surviving investigator loses each of his or her clues": `amount` of `who`'s clues, or
 * `'all'` of them, back to the token pool (`MoveTokens`), not onto their location.
 */
export function loseClues(
  amount: number | 'all',
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return tokenMove('clue', amount, { investigator: who }, 'pool');
}

/**
 * "Each investigator [at a location]" (`eachInvestigator`), which repeats the effect for each, in
 * player order: `takeHorror(1, eachInvestigator({ at: itsLocation() }))`; with `notAt`, each one
 * elsewhere; with `connectedTo`, each one at a location connecting to that one; with `holding`, each one with that many tokens: `takeHorror(2, eachInvestigator({
 * holding: { token: 'clue', min: 2 } }))` (Masked Horrors); with `maySpendClues`, only those who may pay a
 * group clue spend; with `threatenedBy`, each one with such a card in their threat area: `takeDamage(1,
 * eachInvestigator({ threatenedBy: { code: codes.poisoned } }))` (Creeping Poison); with
 * `carrying`, each one with that supply in the campaign log; with `withEnemy`,
 * each one at the same location as such an enemy (Ruin and Destruction).
 */
export function eachInvestigator(
  filter: Pick<
    EachInvestigatorRef,
    | 'at'
    | 'notAt'
    | 'connectedTo'
    | 'holding'
    | 'engagedWith'
    | 'measuring'
    | 'controlling'
    | 'threatenedBy'
    | 'carrying'
    | 'maySpendClues'
    | 'atLocationWith'
    | 'withEnemy'
    | 'others'
    | 'inVehicle'
    | 'captured'
  > = {},
): Extract<RelativeInvestigator, { ref: 'eachInvestigator' }> {
  return { ref: 'eachInvestigator', ...filter };
}

/**
 * "Any investigator" in an effect that names nobody to choose (an act's reverse side: "put Dr.
 * Henry Armitage into play under any investigator's control"): the group picks, and the lead
 * investigator decides when it can't agree (Rules Reference, "Choices"), so the lead is asked.
 */
export function anyInvestigator(): PickedInvestigator {
  return { ref: 'pick', among: eachInvestigator(), chooser: 'lead' };
}

/**
 * The "you" of an ability that may have nobody to name: the investigator the window names (who
 * explored Templo Mayor), or, in a window that names none (an act or agenda placed it), the one
 * the group picks, the lead investigator being asked: "whenever it is unclear who is resolving an
 * ability, the investigators may choose who is resolving it" (FAQ on Templo Mayor). The same FAQ
 * has the investigator who advanced the act resolve it; unless the act's objective names them
 * (`advanceActByYou`), the game doesn't know who that was, so the players pick them.
 */
export function whoeverResolvesIt(): PickedInvestigator {
  return { ref: 'pick', among: { ref: 'eachInvestigator', resolving: true }, chooser: 'lead' };
}

/**
 * "The investigator nearest to the Town Hall": the investigators with the fewest connections to
 * the location of the card `card` names (`distanceTo`); the lead investigator picks between
 * equally near ones (Rules Reference, "Choices"), and among all of them when that card is out of
 * play (Maria DeSilva, gone without a defeat, as Threads of Fate's act 3 hands over Ichtaca).
 */
export function investigatorNearestTo(card: RelativeCard): PickedInvestigator {
  return {
    ref: 'pick',
    among: eachInvestigator(),
    best: { measure: { kind: 'distanceTo', card }, extreme: 'fewest' },
    chooser: 'lead',
  };
}

/**
 * "An investigator [at a location]" (`anInvestigator`), picked by the investigator the window
 * names when several stand there: `heal('horror', 1, anInvestigator({ at: thisLocation() }))`.
 */
export function anInvestigator(filter: { at?: RelativeCard } = {}): PickedInvestigator {
  return { ref: 'pick', among: eachInvestigator(filter), chooser: 'you' };
}

/** "Its location": the location the window names (`windowLocation`), such as where a defeated enemy was. */
export function itsLocation(): RelativeCard {
  return { ref: 'windowLocation' };
}

/** "Spend N clues": the investigator the window names returns `amount` clues to the token bank. */
export function spendClues(amount: number): AbilityEffect {
  return {
    type: 'AdjustInvestigator',
    investigatorId: { ref: 'windowInvestigator' },
    token: 'clue',
    delta: -amount,
  };
}

/**
 * "Move to Rivertown": the investigator the window names, or `who`, goes straight there, ignoring
 * connections as card effects move. "Each investigator moves to the Hallway" (Trapped)
 * is `moveTo(onlyCopy(codes.hallway), eachInvestigator())`.
 */
export function moveTo(
  location: RelativeCard,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return {
    type: 'MoveInvestigator',
    investigatorId: who,
    to: location,
    ignoreConnections: true,
  };
}

/**
 * "Each investigator begins play in the Fishing Vessel": `who` (the investigator the window names
 * by default) gets into `vehicle` at their location as a card effect (`EnterVehicle`), not by the
 * once-a-round ability of the Vehicles rule.
 */
export function enterVehicle(
  vehicle: RelativeCard,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'EnterVehicle', investigatorId: who, vehicleId: vehicle };
}

/**
 * "You are captured" (A Light in the Fog): `who` (the investigator the window names by default)
 * is placed at `at` (Holding Cells), captured (`CaptureInvestigator`).
 */
export function capture(
  at: RelativeCard,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'CaptureInvestigator', investigatorId: who, locationId: at };
}

/**
 * "Forced – When an investigator is captured: …" on an agenda or act (A Light in the Fog's agenda
 * 2): `effects` run each time `CaptureInvestigator` captures someone, the investigator the window
 * names being the one captured.
 */
export function whenAnInvestigatorIsCaptured(...effects: AbilityEffect[]): Ability {
  return { window: { on: 'captured' }, effects };
}

/** "Free an investigator who is captured here" (Holding Cells): `who` is captured no longer (`FreeInvestigator`). */
export function freeInvestigator(who: RelativeInvestigator): AbilityEffect {
  return { type: 'FreeInvestigator', investigatorId: who };
}

/**
 * "If you are in a vehicle, leave it" (Dragged Under, Hunting Deep One): `who` (the investigator the
 * window names by default) gets out of their vehicle, and nothing happens to one in none.
 */
export function leaveYourVehicle(
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'LeaveVehicle', investigatorId: who };
}

/**
 * "Move to the connecting location to the east, ignoring all barriers" (In Too Deep's cultist
 * token, Pulled Back): `moveTo` past any barrier between the two (`MoveInvestigator.ignoreBarriers`),
 * written `moveIgnoringBarriers(aLocation({ connectedTo: yourLocation(), beside: { of:
 * yourLocation(), side: 'right' } }))`.
 */
export function moveIgnoringBarriers(
  location: RelativeCard,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return {
    type: 'MoveInvestigator',
    investigatorId: who,
    to: location,
    ignoreConnections: true,
    ignoreBarriers: true,
  };
}

/**
 * "Add 1 [token] token to the chaos bag": until the end of the scenario, or for the rest of the
 * campaign ("permanently", `lasts: 'campaign'`).
 */
export function addChaosToken(
  token: ChaosToken,
  lasts: ChaosBagChangeLasts,
): ChangeChaosBag & AbilityEffect {
  return { type: 'ChangeChaosBag', token, change: 'add', lasts };
}

/** "Remove 1 [token] token from the chaos bag", for the scenario or for the rest of the campaign. */
export function removeChaosToken(
  token: ChaosToken,
  lasts: ChaosBagChangeLasts,
): ChangeChaosBag & AbilityEffect {
  return { type: 'ChangeChaosBag', token, change: 'remove', lasts };
}

/**
 * "Investigators in the Hallway may, as a group, spend the requisite number of clues" (The
 * Barrier): those at `location` pay `amount` together, written
 * `spendCluesAsGroup(perInvestigator(3), codes.hallway)`, or those at any location a filter
 * matches; without a location, the investigators anywhere do.
 */
function spendCluesAsGroup(amount: ScaledValue, at?: CardCode | CardFilter): AbilityEffect {
  const spend = { type: 'SpendCluesAsGroup', amount } as const;
  if (at === undefined) return spend;
  return typeof at === 'string'
    ? { ...spend, locationId: onlyCopy(at) }
    : { ...spend, locationWith: at };
}

/**
 * "When the round ends, investigators in the Hallway may, as a group, spend the requisite number
 * of clues to advance" (The Barrier): in the window `on` names, if those at `at` hold `clues` once
 * its forced abilities have resolved (`objective`), the lead decides for the group (`decision`)
 * whether they spend them and advance the act.
 * Holding more than that, they choose who pays how many (`splitsClues`).
 * `at` is a location or a filter ("investigators at any non-[[Campsite]] locations", Exploring the
 * Rainforest); without it ("Where There's Smoke…") every investigator's clues count. `on` tells
 * "when the round ends" from "at the end of the round", which comes after it.
 */
export function advanceBySpendingCluesAtRoundEnd(
  decision: DecisionId,
  clues: ScaledValue,
  on: 'whenRoundEnds' | 'roundEnds',
  at?: CardCode | CardFilter,
): Ability {
  const held: Quantity =
    typeof at === 'object'
      ? { kind: 'groupClues', locationWith: at }
      : { kind: 'groupClues', ...(at === undefined ? {} : { location: at }) };
  return objective({
    window: { on },
    effects: [
      leadDecides(decision, 'decision.spendCluesAtRoundEnd', [
        {
          id: 'spend',
          label: 'decision.spendClues',
          // Not the ability's condition, which is read before the forced abilities resolve.
          when: { kind: 'valueOf', value: held, min: clues },
          splitsClues: true,
          effects: [spendCluesAsGroup(clues, at), advanceAct()],
        },
        { id: 'keep', label: 'decision.keepClues', effects: [] },
      ]),
    ],
  });
}

/**
 * A token move that is a plain command and card data at once: the token factories below build
 * both, a plain `MoveTokens` from instances (the UI, tests) and an `AbilityEffect` from
 * references (card data), and their overloads say which comes back for which arguments.
 */
type TokenMove = MoveTokens & AbilityEffect;

/** A `TokenHolder` as a plain command or card data names it: by instance or by reference. */
type AnyTokenHolder =
  | Exclude<TokenHolder, object>
  | { card: InstanceId | RelativeCard }
  | { investigator: InvestigatorId | RelativeInvestigator }
  | { locationOf: InvestigatorId | RelativeInvestigator };

function tokenMove(
  token: TokenKind,
  amount: TokenMoveAmount | Templated<TokenMoveAmount>,
  from: AnyTokenHolder,
  to: AnyTokenHolder,
): TokenMove {
  // One literal for both shapes; each factory's overloads give the caller its precise type.
  return { type: 'MoveTokens', token, amount, from, to } as TokenMove;
}

/**
 * A card that holds tokens as `placeTokens` and `removeTokens` name it: by instance (a player's
 * step), by reference (card data), or the current agenda or act, which are holders of their own
 * rather than picks ("place 1 doom on the current agenda").
 */
type TokenCard = InstanceId | RelativeCard | 'currentAgenda' | 'currentAct';

/** `card` as the `TokenHolder` a `MoveTokens` names. */
function heldBy(card: TokenCard): AnyTokenHolder {
  if (card === 'currentAgenda') return 'currentAgenda';
  if (card === 'currentAct') return 'currentAct';
  return { card };
}

/**
 * The one verb for placing tokens on a card: `amount` `token`s from the token pool on `onto`
 * (`MoveTokens`), any kind on any card in play, or as many as bring it up to a count (`{ upTo }`).
 * Card data writes `placeTokens(self(), 'doom', 1)`, a player's step `placeTokens(card.id, 'horror',
 * 1)` (Curtain Call's horror on a location, Fanatic's clues on an enemy); doom placed so counts
 * towards the agenda's threshold. A shorthand stays beside it only where three or more cards say
 * the same (`placeDoomOnSelf`).
 */
export function placeTokens(onto: InstanceId, token: TokenKind, amount: number): MoveTokens;
export function placeTokens(
  onto: 'currentAgenda' | 'currentAct',
  token: TokenKind,
  amount: TokenAmount,
): TokenMove;
export function placeTokens(
  onto: RelativeCard,
  token: TokenKind,
  amount: TokenAmount | { upTo: TokenAmount },
): AbilityEffect;
export function placeTokens(
  onto: TokenCard,
  token: TokenKind,
  amount: TokenAmount | { upTo: TokenAmount },
): TokenMove {
  return tokenMove(token, amount, 'pool', heldBy(onto));
}

/**
 * The one verb for removing tokens from a card: `amount` `token`s, or `'all'`, from `from` back to
 * the token pool (`MoveTokens`), as many as it holds. "Remove all doom from the current agenda" is
 * `removeTokens('currentAgenda', 'doom', 'all')`.
 */
export function removeTokens(
  from: InstanceId,
  token: TokenKind,
  amount: number | 'all',
): MoveTokens;
export function removeTokens(
  from: 'currentAgenda' | 'currentAct',
  token: TokenKind,
  amount: TokenAmount | 'all',
): TokenMove;
export function removeTokens(
  from: RelativeCard,
  token: TokenKind,
  amount: TokenAmount | 'all',
): AbilityEffect;
export function removeTokens(
  from: TokenCard,
  token: TokenKind,
  amount: TokenAmount | 'all',
): TokenMove {
  return tokenMove(token, amount, heldBy(from), 'pool');
}

/** "Place N resources on this card": resources from the token pool on the card with the ability. */
export function placeResourcesOnSelf(amount: number): AbilityEffect {
  return tokenMove('resource', amount, 'pool', { card: { ref: 'self' } });
}

/**
 * Resources back from the card with the ability to the token pool (`MoveTokens`), as many as it
 * holds: `removeResourcesFromSelf('all')`. A card that counts its own uses with resources clears
 * them this way (Entombed, "until the end of the round").
 */
export function removeResourcesFromSelf(amount: number | 'all'): AbilityEffect {
  return tokenMove('resource', amount, { card: { ref: 'self' } }, 'pool');
}

/**
 * "Flip 1 of the clues on Ancient Hall to its doom side": `amount` clues on `card` turn into
 * doom on the same card (`MoveTokens` `as`), as many as it holds, written
 * `flipCluesToDoom(self(), 1)`.
 */
export function flipCluesToDoom(card: RelativeCard, amount: number): AbilityEffect {
  return { ...tokenMove('clue', amount, { card }, { card }), as: 'doom' };
}

/**
 * "Flip 1 doom on Ancient Hall to its clue side" (Return to The Doom of Eztli): `amount` doom on
 * `card` turns into clues on the same card, as `flipCluesToDoom` turns them the other way.
 */
export function flipDoomToClues(card: RelativeCard, amount: number): AbilityEffect {
  return { ...tokenMove('doom', amount, { card }, { card }), as: 'clue' };
}

/**
 * "Flip N of your clues to its doom side" (Padma Amrita): clues of the window's investigator turn
 * into doom they hold, which counts as doom in play like the doom on their player cards.
 */
export function flipYourCluesToDoom(amount: number): AbilityEffect {
  const you = { investigator: { ref: 'windowInvestigator' } } as const;
  return { ...tokenMove('clue', amount, you, you), as: 'doom' };
}

/** "Place N doom on the current agenda": doom from the token pool (`MoveTokens`). */
export function placeDoomOnAgenda(amount: number): TokenMove {
  return tokenMove('doom', amount, 'pool', 'currentAgenda');
}

/**
 * "This effect can cause the current agenda to advance" (Ancient Evils): checks the doom
 * threshold right away, as the mythos phase does in step 1.3, after the doom an effect placed.
 */
export function checkDoomThreshold(): AbilityEffect {
  return { type: 'CheckDoomThreshold' };
}

/** "Place N doom on [card]", such as `placeDoomOn(nearestEnemy({ trait: trait('Cultist') }), 2)`. */
export function placeDoomOn(card: InstanceId, amount: TokenAmount): MoveTokens;
export function placeDoomOn(card: RelativeCard, amount: TokenAmount): AbilityEffect;
export function placeDoomOn(card: InstanceId | RelativeCard, amount: TokenAmount): TokenMove {
  return tokenMove('doom', amount, 'pool', { card });
}

/**
 * "Place N additional doom on that [card]" (`MoveTokens.additional`): doom an ability adds to a
 * placement it heard, which the cards at the location do not hear as a placement again.
 */
export function placeAdditionalDoomOn(card: RelativeCard, amount: number): AbilityEffect {
  return { ...tokenMove('doom', amount, 'pool', { card }), additional: true };
}

/**
 * "The nearest [[trait]] enemy": the lead investigator picks among those equally near
 * (`Selector`), written `nearestEnemy({ trait: trait('Cultist') })`.
 */
export function nearestEnemy(filter: EnemyFilter = {}): PickedCard {
  return { ref: 'pick', among: eachEnemy(filter), best: NEAREST, chooser: 'lead' };
}

/**
 * "The farthest [[Cultist]] enemy" (`Selector`): the enemies `filter` matches with the most
 * connections from the location of the investigator the window names, one with no path there only
 * when no other has one. The lead investigator picks between equally far ones (Mask of Umôrdhoth),
 * and between one with no path and one at that location itself, as no rule decides.
 */
export function farthestEnemy(filter: EnemyFilter = {}): PickedCard {
  return {
    ref: 'pick',
    among: eachEnemy(filter),
    best: { measure: { kind: 'distance' }, extreme: 'most' },
    chooser: 'lead',
  };
}

/** RR "Farthest from all investigators": the most connections to the nearest investigator. */
const FARTHEST_FROM_ALL = {
  measure: { kind: 'distance', from: 'investigators' },
  extreme: 'most',
} as const;

/**
 * "The location farthest from all investigators" (`Selector`): of the locations in play, the one
 * whose shortest distance to any active investigator is the highest; the lead investigator picks
 * between equally far ones (RR "Farthest from all investigators"). Written
 * `spawnEnemyAt(…, locationFarthestFromAllInvestigators())` (Threads of Fate, At the Exhibit).
 */
export function locationFarthestFromAllInvestigators(): PickedCard {
  return {
    ref: 'pick',
    among: eachInPlay({ typeCode: 'location' }),
    best: FARTHEST_FROM_ALL,
    chooser: 'lead',
  };
}

/**
 * "The [[Brotherhood Cultist]] farthest from all investigators" (`Selector`): of the enemies
 * `filter` matches, the one at the location whose shortest distance to any active investigator is
 * the highest; the lead investigator picks between equally far ones.
 */
export function enemyFarthestFromAllInvestigators(filter: EnemyFilter = {}): PickedCard {
  return { ref: 'pick', among: eachEnemy(filter), best: FARTHEST_FROM_ALL, chooser: 'lead' };
}

/**
 * "The enemy that is in pursuit with the highest evade value" (`Selector`): of the enemies
 * `among` names, the one whose `value` (`PickMeasure` `enemyValue`) is the highest; the lead investigator
 * picks between equal ones. `enemyWithHighest('evade', eachInZone(pursuit, { typeCode: 'enemy' }))`.
 */
export function enemyWithHighest(
  value: 'fight' | 'evade',
  among: Extract<RelativeCard, { ref: 'eachInZone' | 'eachInPlay' | 'eachEnemy' }>,
): PickedCard {
  return {
    ref: 'pick',
    among,
    best: { measure: { kind: 'enemyValue', value }, extreme: 'most' },
    chooser: 'lead',
  };
}

/**
 * "That enemy" a card was just attached to, or "attached enemy" (`host`): the card the card with
 * the ability is attached to as the effect resolves. `attachTo(farthestEnemy(cultist)),
 * placeDoomOn(host(), 1)` (Mask of Umôrdhoth).
 */
export function host(): RelativeCard {
  return { ref: 'host' };
}

/**
 * Each card in `zone` (or in each of a list of zones) that `filter` matches (`eachInZone`), which
 * repeats the effect for each: `eachInZone(setAside, { trait, typeCode: 'enemy' })` for
 * "each set-aside [[trait]] enemy", `eachInZone(encounterDeck, { top: 3 })` for "the top 3 cards
 * of the encounter deck".
 */
export function eachInZone(
  zone: Templated<Zone> | readonly Templated<Zone>[],
  filter: CardFilter & Pick<Extract<RelativeCard, { ref: 'eachInZone' }>, 'top' | 'first'> = {},
): Extract<RelativeCard, { ref: 'eachInZone' }> {
  return { ref: 'eachInZone', zone, ...filter };
}

/**
 * "Place N doom on an asset you control" (Unnatural Decay): the game holds no player cards, so the
 * doom goes on the investigator the window names as doom on their player cards
 * (their `doom` tokens), which counts toward the doom threshold; which asset holds it is theirs.
 */
export function placeDoomOnYourAsset(amount: number): AbilityEffect {
  return {
    type: 'AdjustInvestigator',
    investigatorId: { ref: 'windowInvestigator' },
    token: 'doom',
    delta: amount,
  };
}

/** "Place N doom on it": doom on the card with the ability. */
export function placeDoomOnSelf(amount: TokenAmount): AbilityEffect {
  return placeDoomOn({ ref: 'self' }, amount);
}

/**
 * "Remove all doom from it" or "remove 1 doom from each [[Cultist]] enemy" (`MoveTokens`
 * to the pool): `removeDoomFrom(eachEnemy({ trait: trait('Cultist') }), 1)`, as much as each card
 * holds.
 */
export function removeDoomFrom(card: InstanceId, amount: number | 'all'): MoveTokens;
export function removeDoomFrom(card: RelativeCard, amount: number | 'all'): AbilityEffect;
export function removeDoomFrom(card: InstanceId | RelativeCard, amount: number | 'all'): TokenMove {
  return tokenMove('doom', amount, { card }, 'pool');
}

/**
 * "Move all doom from each [[Cultist]] enemy to the current agenda" or "move all damage on that
 * enemy to Mother" (`MoveTokens`): `amount` tokens, or `'all'`, from `from` to `to` (the order `removeTokens` takes), by default
 * the current agenda, as many as each card holds:
 * `moveTokens(eachEnemy({ trait: trait('Cultist') }), 'doom', 'all')`. `to` may be the current act
 * too: "move 1 breach from this location to the current act" (In the Clutches of Chaos) is
 * `moveTokens(self(), 'breach', 1, 'currentAct')`.
 */
export function moveTokens(
  from: InstanceId,
  token: TokenKind,
  amount: number | 'all',
  to?: InstanceId | 'currentAgenda' | 'currentAct',
): MoveTokens;
export function moveTokens(
  from: RelativeCard,
  token: TokenKind,
  amount: number | 'all',
  to?: RelativeCard | 'currentAgenda' | 'currentAct',
): AbilityEffect;
export function moveTokens(
  from: InstanceId | RelativeCard,
  token: TokenKind,
  amount: number | 'all',
  to: TokenCard = 'currentAgenda',
): TokenMove {
  return tokenMove(token, amount, { card: from }, heldBy(to));
}

/**
 * "Take control of 1 of the clues on Constance Dumaine" (`MoveTokens`): clues from `from` to
 * `investigator`, by default the one the window names; as many as the card holds.
 */
export function takeCluesFrom(
  from: InstanceId,
  amount: number | 'all',
  investigator: InvestigatorId,
): MoveTokens;
export function takeCluesFrom(
  from: RelativeCard,
  amount: number | 'all',
  investigator?: RelativeInvestigator,
): AbilityEffect;
export function takeCluesFrom(
  from: InstanceId | RelativeCard,
  amount: number | 'all',
  investigator: InvestigatorId | RelativeInvestigator = { ref: 'windowInvestigator' },
): TokenMove {
  return tokenMove('clue', amount, { card: from }, { investigator });
}

/** "Place N clues on this act": clues from the token pool on the card with the ability. */
export function placeCluesOnSelf(amount: TokenAmount): AbilityEffect {
  return placeCluesOn({ ref: 'self' }, amount);
}

/**
 * "Add clues to it until it has 2 clues per investigator on it": clues from the token pool on the
 * card with the ability, up to `upTo`, written `placeCluesOnSelfUpTo(perInvestigator(2))` (Ritual
 * Site); none when it has as many already, which is also its "if there are fewer than".
 */
export function placeCluesOnSelfUpTo(upTo: TokenAmount): AbilityEffect {
  return placeCluesOn({ ref: 'self' }, { upTo });
}

/**
 * "Place 3 [per_investigator] clues on Miskatonic Quad": clues from the token pool on `card`, or
 * as many as bring it up to a count (`{ upTo }`).
 */
export function placeCluesOn(
  card: InstanceId,
  amount: TokenAmount | { upTo: TokenAmount },
): MoveTokens;
export function placeCluesOn(
  card: RelativeCard,
  amount: TokenAmount | { upTo: TokenAmount },
): AbilityEffect;
export function placeCluesOn(
  card: InstanceId | RelativeCard,
  amount: TokenAmount | { upTo: TokenAmount },
): TokenMove {
  return tokenMove('clue', amount, 'pool', { card });
}

/**
 * "Deal 1 damage to it / to each [[Monster]] enemy": damage from the pool (`MoveTokens`). An enemy
 * the damage brings to its health is defeated in the same step, so its `defeated` abilities fire,
 * and one a card keeps from being damaged takes none. Written
 * `dealDamageTo(eachEnemy({ trait: trait('Monster') }), 1)`.
 */
export function dealDamageTo(enemy: InstanceId, amount: TokenAmount): MoveTokens;
export function dealDamageTo(enemy: RelativeCard, amount: TokenAmount): AbilityEffect;
export function dealDamageTo(enemy: InstanceId | RelativeCard, amount: TokenAmount): TokenMove {
  return tokenMove('damage', amount, 'pool', { card: enemy });
}

/**
 * "Heal N damage from it", or `'all'` ("heal all damage from each …"): up to `amount` of the enemy's
 * damage back to the pool (`MoveTokens`), as much as it holds. The enemy with the ability heals
 * itself as `healEnemy(self(), 2)` (Relentless Dark Young's end of round).
 */
export function healEnemy(enemy: InstanceId, amount: number | 'all'): MoveTokens;
export function healEnemy(enemy: RelativeCard, amount: number | 'all'): AbilityEffect;
export function healEnemy(enemy: InstanceId | RelativeCard, amount: number | 'all'): TokenMove {
  return tokenMove('damage', amount, { card: enemy }, 'pool');
}

/**
 * "Until the end of the scenario, remember that those enemies are 'Ichtaca's prey'" (`MarkCard`):
 * each card `card` names carries `mark`, found again by `CardFilter.marked`.
 */
export function remember(card: RelativeCard, mark: CardMark): AbilityEffect {
  return { type: 'MarkCard', cardId: card, mark };
}

/**
 * "For the remainder of the game, this location cannot be flooded" (Into the Maelstrom's
 * Sanctums): marks `card` (`NEVER_FLOODED`), so no flood change raises it from then on. It changes
 * no level itself; the Sanctums unflood first (`changeFloodLevel('unflooded', …)`).
 */
export function cannotBeFloodedForTheRestOfTheGame(card: RelativeCard): AbilityEffect {
  return remember(card, NEVER_FLOODED);
}

/** "Ready it" (`ReadyCard`), an enemy or an asset; a card that is ready already stays as it is. */
export function readyCard(card: InstanceId): ReadyCard;
export function readyCard(card: RelativeCard): AbilityEffect;
export function readyCard(card: InstanceId | RelativeCard): ReadyCard & AbilityEffect {
  return { type: 'ReadyCard', cardId: card } as ReadyCard & AbilityEffect;
}

/** "Disengage it" (`DisengageEnemy`): it stays where it is, unengaged. */
export function disengageEnemy(enemy: InstanceId): DisengageEnemy;
export function disengageEnemy(enemy: RelativeCard): AbilityEffect;
export function disengageEnemy(enemy: InstanceId | RelativeCard): DisengageEnemy & AbilityEffect {
  return { type: 'DisengageEnemy', enemyId: enemy } as DisengageEnemy & AbilityEffect;
}

/**
 * The elusive retreat (`RetreatEnemy`): disengage, move to a connecting location (one without
 * investigators if able) and exhaust.
 */
export function retreatEnemy(enemy: RelativeCard): AbilityEffect {
  return { type: 'RetreatEnemy', enemyId: enemy };
}

/**
 * "Find the 4 bottommost locations that can have their flood levels increased. Increase each of
 * their flood levels" (`RaiseBottommostFloods`, A Light in the Fog's agendas 3 and 4): the lead
 * picks within the row where the count runs out.
 */
export function raiseBottommostFloods(count: number): AbilityEffect {
  return { type: 'RaiseBottommostFloods', count };
}

/**
 * A location's flood level changing (`ChangeFloodLevel`, Rules Reference "Flood Tokens"): "increase
 * its flood level" (`'increase'`), "decrease" (`'decrease'`), or "becomes fully flooded" (`'full'`)
 * and the other levels; the ability's own card by default. A fully flooded location increased and
 * an unflooded one decreased stay as they are.
 */
export function changeFloodLevel(
  change: FloodChange,
  location: RelativeCard = self(),
): AbilityEffect {
  return { type: 'ChangeFloodLevel', locationId: location, change };
}

/**
 * Barriers between the locations `a` and `b` name change by `delta` (`ChangeBarriers`, In Too
 * Deep): one placed (`1`) or removed (`-1`). The effects below write the cards' wordings with it.
 */
export function changeBarriers(a: RelativeCard, b: RelativeCard, delta: number): AbilityEffect {
  return { type: 'ChangeBarriers', between: [a, b], delta };
}

/**
 * "Remove 1 barrier between this location and a connecting location": the investigator the window
 * names picks one of the connecting locations with a barrier toward `from` (the ability's own
 * location by default; `yourLocation()` for act 1a's "your location"), and nothing happens while
 * none has one.
 */
export function removeBarrier(from: RelativeCard = self()): AbilityEffect {
  return changeBarriers(
    from,
    aLocation({ connectedTo: from, barriersToward: { location: from, min: 1 } }),
    -1,
  );
}

/**
 * "Place 1 barrier between your location and …": one barrier between `from` (your location by
 * default) and the location `toward` names, such as "a connecting location with no barriers
 * between it and your location" (the tablet token), `aLocation({ connectedTo: yourLocation(),
 * barriersToward: { location: yourLocation(), max: 0 }, takesBarriers: true })`. Next to a
 * location that refuses barriers it places none (`CardStats.refusesBarriers`).
 */
export function placeBarrier(
  toward: RelativeCard,
  from: RelativeCard = yourLocation(),
): AbilityEffect {
  return changeBarriers(from, toward, 1);
}

/**
 * "Move 1 barrier between this location and a connecting location so it is between this location
 * and a different connecting location" (Innsmouth Square): the investigator the window names picks
 * a connecting location with a barrier, which loses one, then another connecting location that
 * may take one, which gets it. Nothing moves while no path holds a barrier. It assumes another
 * connecting location can take it, as every In Too Deep layout gives the Square: with none, the
 * barrier would only be removed.
 */
export function moveBarrier(from: RelativeCard = self()): AbilityEffect {
  return onChosen(
    aLocation({ connectedTo: from, barriersToward: { location: from, min: 1 } }),
    changeBarriers(from, thatCard(), -1),
    placeBarrier(
      { ...aLocation({ connectedTo: from, takesBarriers: true }), except: thatCard() },
      from,
    ),
  );
}

/**
 * "Exhaust it / each enemy at your location" (`ExhaustCard`), an enemy or an asset; a card that
 * is exhausted already stays as it is.
 */
export function exhaustCard(card: InstanceId): ExhaustCard;
export function exhaustCard(card: RelativeCard): AbilityEffect;
export function exhaustCard(card: InstanceId | RelativeCard): ExhaustCard & AbilityEffect {
  return { type: 'ExhaustCard', cardId: card } as ExhaustCard & AbilityEffect;
}

/**
 * "Exhaust [it]. It does not ready during the upkeep phase this round." (`ExhaustCard`), written
 * `exhaustThroughUpkeep(self())` (The Winged Serpent). A card effect can still ready it.
 */
export function exhaustThroughUpkeep(card: InstanceId): ExhaustCard;
export function exhaustThroughUpkeep(card: RelativeCard): AbilityEffect;
export function exhaustThroughUpkeep(card: InstanceId | RelativeCard): ExhaustCard & AbilityEffect {
  return { type: 'ExhaustCard', cardId: card, throughUpkeep: true } as ExhaustCard & AbilityEffect;
}

/**
 * "Defeat it" or "it is automatically defeated" (`DefeatEnemy`): defeated
 * without damage, to the victory display or the encounter discard as usual.
 */
export function defeatEnemy(enemy: InstanceId): DefeatEnemy;
export function defeatEnemy(enemy: RelativeCard): AbilityEffect;
export function defeatEnemy(enemy: InstanceId | RelativeCard): DefeatEnemy & AbilityEffect {
  return { type: 'DefeatEnemy', enemyId: enemy } as DefeatEnemy & AbilityEffect;
}

/**
 * "It engages you" (`EngageEnemy`): from any location, into the investigator's threat area; a
 * massive enemy, one that cannot be engaged or one engaged with them already stays as it is.
 */
export function engagesYou(
  enemy: RelativeCard = { ref: 'self' },
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'EngageEnemy', enemyId: enemy, investigatorId: who };
}

/**
 * "It attacks you" (`EnemyAttacks`): the players confirm the printed damage and horror, less what
 * their assets soak, or cancel the attack. "Readies and attacks each investigator at its location"
 * is `readyCard(self())` followed by `enemyAttacks({ ref: 'self' }, eachInvestigator({ at: itsLocation() }))`.
 */
export function enemyAttacks(
  enemy: RelativeCard = { ref: 'self' },
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
  kind?: KeywordAttackKind,
): AbilityEffect {
  return { type: 'EnemyAttacks', enemyId: enemy, investigatorId: who, ...(kind && { kind }) };
}

/** The one copy of `code` in the game, for a scenario's unique cards (`{ ref: 'onlyCopy' }`). */
export function onlyCopy(code: CardCode): RelativeCard {
  return { ref: 'onlyCopy', code };
}

/**
 * "Put the house into play": the map `step` declares, as setup would, with
 * each of its locations the only copy of its code (typically set aside),
 * then a reveal for each face-up one, since revealing places its clues.
 * Spread it into the ability: `whenAdvanced(...putMapIntoPlay(house), …)`.
 */
export function putMapIntoPlay(step: AddMapStep): AbilityEffect[] {
  const addMap: AbilityEffect = {
    type: 'AddMap',
    mapId: step.mapId,
    map: {
      name: step.name,
      visible: step.visible ?? true,
      connections: (step.connections ?? []).map(({ from, to, oneWay }) => ({
        from: onlyCopy(from),
        to: onlyCopy(to),
        oneWay: oneWay ?? false,
      })),
    },
    locations: step.locations.map(({ code, at }) => ({ id: onlyCopy(code), at })),
  };
  const reveals = step.locations
    .filter(({ faceUp }) => faceUp === true)
    .map(({ code }) => revealLocation(onlyCopy(code)));
  return [addMap, ...reveals];
}

/**
 * "Discard each enemy in play", engaged ones included (`discard` each), or each one `filter`
 * matches: `discardEachEnemy({ ready: true, trait: trait('Cultist'), at: thisLocation() })`.
 */
export function discardEachEnemy(filter: EachEnemyFilter = {}): AbilityEffect {
  return discard(eachEnemy(filter));
}

/** "Advance": the current act advances without spending clues, as an objective does. */
export function advanceAct(): Advance & AbilityEffect {
  return { type: 'Advance', deck: 'act' };
}

/**
 * "Advance", for an act whose reverse side speaks of the investigator who fulfilled its objective:
 * the one the window names, whom the `whenAdvanced` effects then name as `you()` (`Advance.by`).
 */
export function advanceActByYou(): AbilityEffect {
  return { type: 'Advance', deck: 'act', by: { ref: 'windowInvestigator' } };
}

/**
 * "Advance the current agenda" (`Advance`), as its doom threshold would: its doom and all
 * other doom in play are removed and its reverse side resolves.
 */
export function advanceAgenda(): AbilityEffect {
  return { type: 'Advance', deck: 'agenda' };
}

/**
 * "Remove the leftmost location from the game (or place it in the victory display if it has
 * Victory X and no clues on it). Each investigator at that location is defeated. Each enemy and
 * asset at that location is discarded." (`RemoveLocation` without a location to move to): written
 * `removeLocationOutright(leftmostLocation(), { victory: true })` (The Essex County Express).
 */
export function removeLocationOutright(
  location: RelativeCard,
  options: { victory?: true } = {},
): AbilityEffect {
  return { type: 'RemoveLocation', locationId: location, ...options };
}

/**
 * "[Location] is no longer connected to [location]" (`RemoveConnection`): removes the connection
 * the map declares or cuts the one the cards print, written
 * `removeConnection(onlyCopy(codes.hallway), onlyCopy(codes.parlor))`.
 */
export function removeConnection(from: RelativeCard, to: RelativeCard): AbilityEffect {
  return { type: 'RemoveConnection', from, to };
}

/** "Replace the current act and agenda with this card", on an agenda's reverse side (Vengeance Awaits). */
export function becomeActAndAgenda(): AbilityEffect {
  return { type: 'BecomeActAndAgenda' };
}

/**
 * "Put the set-aside City of the Deep (v.II) into play next to the current act" (`OpenStageDeck`):
 * `card` becomes the current card of the further deck `number`, beside the current one, written
 * `putIntoPlayNextToCurrent('act', 2, setAsideCopy(codes.cityOfTheDeepTwo))`.
 */
export function putIntoPlayNextToCurrent(
  deck: StageDeck,
  number: DeckNumber,
  card: RelativeCard,
): AbilityEffect {
  return { type: 'OpenStageDeck', deck, number, with: card };
}

/**
 * "Remove the current act deck from the game. Put the set-aside act 3a into play as the current
 * act" (`ReplaceStageDeck`), written `replaceStageDeck('act', onlyCopy(codes.theReturnTrip))`.
 */
export function replaceStageDeck(deck: StageDeck, card: RelativeCard): AbilityEffect {
  return { type: 'ReplaceStageDeck', deck, with: card };
}

/**
 * "If it is act 1a, skip directly to act 2a" (`SkipToStage`), written `skipToStage('act', 2)`: no
 * reverse side resolves, and nothing happens from act 2 on. A skipped agenda still removes the doom
 * in play and hands on the doom it keeps, as on any agenda advance.
 */
export function skipToStage(deck: StageDeck, stage: number): AbilityEffect {
  return { type: 'SkipToStage', deck, stage };
}

/**
 * "Reset the act deck to act 3a" (`ResetDeck`): `card`, the current card or one that left the game,
 * is current again with the later ones behind it, written
 * `resetStageDeck('act', onlyCopy(codes.theYithianRelic))`.
 */
export function resetStageDeck(deck: StageDeck, card: RelativeCard): AbilityEffect {
  return { type: 'ResetDeck', deck, to: card };
}

/**
 * "Flip this act back over" on an agenda's or act's reverse side (`FlipBackOver`): the card stays
 * current as it advances.
 */
export function flipBackOver(): AbilityEffect {
  return { type: 'FlipBackOver', cardId: { ref: 'self' } };
}

/**
 * "The next agenda replaces the current act and agenda", on an agenda's reverse side (Queen of
 * Ash, agenda 2): the agenda that follows becomes the act as well.
 */
export function nextAgendaBecomesActAndAgenda(): AbilityEffect {
  return { type: 'BecomeActAndAgenda', next: true };
}

/**
 * "Discard the top `count` cards of the encounter deck" (Out of This World): each is discarded
 * like any encounter card (`discard`), fewer when the deck holds fewer. The deck is not
 * refilled while the effect resolves (Smite the Wicked ruling): once its card is placed
 * (`placeDrawnCard`), or at the next draw, the empty deck takes the discard back.
 */
export function discardEncounterTop(count: number): AbilityEffect {
  return discard(eachInZone(encounterDeck, { top: count }));
}

/**
 * "Shuffle the top `count` cards of the encounter deck into the exploration deck": each moves into
 * the scenario deck `deck` and that deck is shuffled, fewer when the encounter deck holds fewer.
 * An empty exploration deck takes the card too: the rule against shuffling a single card into an
 * empty deck names only the player and encounter decks (`MoveCard.shuffled`). After a discovery,
 * `'cluesDiscovered'` is "an equal number of cards" (Riverside Temple). An encounter deck it emptied
 * takes its discard back as the last step (`refillEncounterDeck`).
 */
export function shuffleEncounterTopInto(
  deck: ScenarioDeck,
  count: number | 'cluesDiscovered',
): AbilityEffect[] {
  return [
    forEachCard(
      eachInZone(encounterDeck, { top: count }),
      move(thatCard(), scenarioDeck(deck), 'shuffled'),
    ),
    refillEncounterDeck(),
  ];
}

/**
 * "Shuffle the encounter discard pile into the encounter deck": the standard pair, or with `deck`
 * a scenario's second encounter deck and its own discard pile. The players also do it by hand from
 * the discard pile's dialog, for a card effect the engine leaves to them.
 */
export function shuffleEncounterDiscard(
  deck?: EncounterDeckName,
): ShuffleEncounterDiscard & AbilityEffect {
  return deck === undefined
    ? { type: 'ShuffleEncounterDiscard' }
    : { type: 'ShuffleEncounterDiscard', deck };
}

/**
 * The refill an effect that emptied the encounter deck owes once it is over (FAQ on Smite the
 * Wicked): its last step, which shuffles the discard back only if the deck is empty.
 */
export function refillEncounterDeck(): AbilityEffect {
  return { type: 'ShuffleEncounterDiscard', ifDeckEmpty: true };
}

/**
 * "Discard cards from the top of the encounter deck until 1 enemy is discarded": discards until
 * `count` cards that fit `match` are discarded (`DiscardEncounterCardsUntil`); the matches are then
 * the topmost ones of that kind in the discard, for `forEachCard(eachInZone(encounterDiscard, …))`.
 */
export function discardEncounterCardsUntil(match: CardFilter, count = 1): AbilityEffect {
  return { type: 'DiscardEncounterCardsUntil', match, count };
}

/**
 * "Discard cards from the top of the encounter deck until an enemy is discarded and draw it",
 * drawn by the investigator the window names (Infested Pipes: the investigator who entered), or
 * `who`: Rise of the Ghouls' lead investigator, `drawDiscardingUntil(match, lead())`. Nothing
 * happens when no card in the deck fits, which is what the table ends with when the discard was
 * just shuffled into the deck, as every such card does first.
 */
export function drawDiscardingUntil(
  match: CardFilter,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return {
    type: 'DrawCard',
    investigatorId: who,
    from: encounterDeck,
    pick: { match, discardSkipped: true },
  };
}

/**
 * "If it is act 3, …": `ability` fires only while the current act is one of
 * `acts`, written `duringAct([codes.whatHaveYouDone], whenAdvanced(…))`.
 */
export function duringAct(acts: readonly CardCode[], ability: Ability): Ability {
  return ifCondition({ kind: 'currentCard', deck: 'act', codes: acts }, ability);
}

/** "If it is agenda 2, …": `ability` fires only while the current agenda is one of `agendas`, like `duringAct`. */
export function duringAgenda(agendas: readonly CardCode[], ability: Ability): Ability {
  return ifCondition({ kind: 'currentCard', deck: 'agenda', codes: agendas }, ability);
}

/**
 * "If …, …": `ability` fires only while `condition` holds, for a condition the other wrappers
 * don't name (`ifValue`, `duringAgenda`), written `ifCondition(not(atStage('agenda', [1])), …)`.
 * They all go through here, so they nest: a condition `ability` already has (its own, as
 * `afterNthTokenPlaced` brings one, or another wrapper's) must hold as well.
 */
export function ifCondition(condition: AbilityCondition, ability: Ability): Ability {
  if (ability.condition === undefined) return { ...ability, condition };
  return { ...ability, condition: { kind: 'allOf', conditions: [condition, ability.condition] } };
}

/**
 * "An investigator resigned" or "was defeated": at least one, or with `each` all of them, left the
 * game that way (`LeftCondition`), written `left('defeated')`.
 */
export function left(
  status: LeftCondition['status'],
  { each }: { each?: true } = {},
): AbilityCondition {
  return { kind: 'left', status, ...(each ? { each } : {}) };
}

/** "Not …": holds while `condition` does not. */
export function not(condition: AbilityCondition): AbilityCondition {
  return { kind: 'not', condition };
}

/**
 * "If the current agenda is agenda 1": the current act or agenda (`deck`) is at one of `stages`,
 * whichever version of the stage it is; `not(atStage('agenda', [1]))` for "is not agenda 1"
 * (Disciple of the Devourer), for `ifCondition` or a choice option's `when`.
 */
export function atStage(deck: 'act' | 'agenda', stages: readonly number[]): AbilityCondition {
  return { kind: 'currentStage', deck, stages };
}

/**
 * "… during the enemy phase": `ability` fires only while the game is in `phase`, written
 * `duringPhase('enemy', afterAttacking(discardAsset()))` (Hellhound).
 */
export function duringPhase(phase: Phase, ability: Ability): Ability {
  return ifCondition({ kind: 'phase', phase }, ability);
}

/**
 * "If you have no clues, …": `ability` fires only while the investigator its
 * window names has `stat` within `range`, written
 * `ifYouHave('clue', { max: 0 }, whenRevealed(gainSurge()))` (False Lead).
 */
export function ifYouHave(stat: TokenKind, range: StatRange, ability: Ability): Ability {
  return ifValue(statOf(you(), stat), range, ability);
}

/**
 * "If the lead investigator has no clues, …", "if there are no clues on it, …": `ability` fires
 * only while `value` is within `range`, written `ifValue(statOf(lead(), 'clue'), { max: 0 }, …)`
 * or `ifValue(tokensOn(self(), 'clue'), { max: 0 }, …)`. A stat of several investigators
 * (`eachInvestigator()`) holds only when each of them is in range; "any investigator" is a
 * `countOf` over `eachInvestigator` instead.
 */
export function ifValue(value: Quantity, range: StatRange, ability: Ability): Ability {
  return ifCondition({ kind: 'valueOf', value, ...range }, ability);
}

/**
 * "Whichever you have more of": `value` is at least `than`, written
 * `atLeast(statOf(you(), 'damage'), statOf(you(), 'horror'))` for a choice option's `when`
 * (Ashen Rebirth), so a tie offers both.
 */
export function atLeast(value: Quantity, than: Quantity): AbilityCondition {
  return { kind: 'atLeast', value, than };
}

/** A stat of the investigator or investigators `who` names, for `ifValue`. */
export function statOf(who: RelativeInvestigator, stat: InvestigatorMeasure): Quantity {
  return { kind: 'stat', stat, who };
}

/** The `token`s on the card or cards `on` names, for `ifValue`. */
export function tokensOn(on: RelativeCard, token: TokenKind): Quantity {
  return { kind: 'tokens', token, on };
}

/**
 * The clues the investigator who takes an action can discover at `location`, for the condition of
 * one whose effect discovers them: at least 1, as an ability that would change nothing can't be
 * initiated, and its cost isn't paid for nothing (Temples of Tenochtitlán).
 */
export function cluesToDiscoverAt(location: RelativeCard): Quantity {
  return { kind: 'discoverableClues', at: location };
}

/**
 * There are clues on the location with the ability that its action's taker can discover: an ability
 * that would change nothing can't be initiated (Rules Reference, "Triggered Abilities"), so its
 * cost isn't paid for nothing.
 */
export function cluesHere(): AbilityCondition {
  return { kind: 'valueOf', value: cluesToDiscoverAt(self()), min: 1 };
}

/** "If there are no clues on [this location]", the location with the ability. */
export function noCluesHere(): AbilityCondition {
  return { kind: 'valueOf', value: tokensOn(self(), 'clue'), max: 0 };
}

/**
 * The keys `who` controls (`Quantity` `keys`), for `ifValue`, an action's condition and a test's
 * difficulty: "if you control the yellow key" is
 * `{ kind: 'valueOf', value: keysControlled(you(), { key: 'yellow' }), min: 1 }`; with
 * `together`, the keys of all the investigators `who` names counted as one ("if investigators at
 * Altar to Dagon control … three or more other keys"). Such a count takes in every key: "the blue
 * key or three or more other keys" is the `anyOf` of the blue key and three or more of any, since
 * without the blue key all of them are other keys.
 */
export function keysControlled(
  who: RelativeInvestigator,
  { key, together }: { key?: Key; together?: true } = {},
): Quantity {
  return {
    kind: 'keys',
    who,
    ...(key === undefined ? {} : { key }),
    ...(together ? { together } : {}),
  };
}

/**
 * How many of `facts` the table remembers (`rememberThat`), for `ifValue`, a modifier's or a
 * keyword grant's `while` and a test's difficulty: "If an investigator has 'found the process' or
 * 'realized what year it is'" is `{ kind: 'valueOf', value: rememberedOf(foundTheProcess,
 * realizedWhatYearItIs), min: 1 }` (Keeper of the Great Library).
 */
export function rememberedOf(...facts: string[]): Quantity {
  return { kind: 'remembered', facts };
}

/**
 * The vengeance points in the victory display, for `ifValue`, a modifier's X and a test's
 * difficulty: `plusDifficultyPer(vengeancePoints())` (Curse of Yig).
 */
export function vengeancePoints(): Quantity {
  return { kind: 'vengeance' };
}

/**
 * The clues the discovery a `cluesDiscovered` window is about took (`Quantity` `discovered`):
 * "After you discover 1 or more clues from Base of the Hill: Spend those clues and put that many
 * random set-aside Diverging Path locations into play" repeats its effects
 * `timesValueOf(cluesJustDiscovered(), spendClues(1), …)`.
 */
export function cluesJustDiscovered(): Quantity {
  return { kind: 'discovered' };
}

/**
 * The `token`s the enemy a `defeated` window is about carried as it left play (`Quantity`
 * `carried`): "If you defeat a [[Suspect]] enemy …: Take control of each clue on that enemy" is
 * `timesValueOf(tokensItCarried('clue'), gainClues(1))`, the clues going to the investigator who
 * defeated it.
 */
export function tokensItCarried(token: TokenKind): Quantity {
  return { kind: 'carried', token };
}

/**
 * The barriers between the location `around` names and all its connecting locations (`Quantity`
 * `barriers`): In Too Deep's elder thing, "-X. X is the number of barriers between your location
 * and all connecting locations", is `minusX({ kind: 'sum', of: barriersAround(yourLocation()) })`.
 */
export function barriersAround(around: RelativeCard): Quantity {
  return { kind: 'barriers', around };
}

/**
 * How flooded the location of `who` is as it counts for them (`Quantity` `floodLevel`): 0
 * unflooded, 1 partially, 2 fully flooded, and 0 while they sit in a vehicle that keeps them dry
 * (`floodLevelFor`). Devil Reef's Shapes in the Water, "This test gets +1 difficulty if your
 * location is flooded (+2 difficulty instead if it is fully flooded)", is
 * `plusDifficultyPer(yourFloodLevel())`; `yourLocationIsFlooded` reads it as a condition.
 */
export function yourFloodLevel(who: RelativeInvestigator = you()): Quantity {
  return { kind: 'floodLevel', who };
}

/**
 * "If your location is flooded" (`'any'`), "partially flooded" or "fully flooded", as it counts for
 * `who` (`yourFloodLevel`): not while they sit in the Fishing Vessel.
 */
export function yourLocationIsFlooded(
  level: FloodedFilter,
  who: RelativeInvestigator = you(),
): AbilityCondition {
  const range = {
    any: { min: 1 },
    partial: { min: 1, max: 1 },
    full: { min: 2 },
    unflooded: { max: 0 },
  }[level];
  return { kind: 'valueOf', value: yourFloodLevel(who), ...range };
}

/**
 * The act decks still in play, for `ifValue`: "if there are only 2 act decks in play, place 1 doom
 * on agenda 2a as it is revealed" (Threads of Fate's Three Fates) is
 * `ifValue(actDecksInPlay(), { min: 2, max: 2 }, whenAdvanced(placeDoomOnAgenda(1)))`.
 */
export function actDecksInPlay(): Quantity {
  return { kind: 'actDecks' };
}

/**
 * How many cards `of` names, as a quantity: "+1 difficulty for each act deck the investigators have
 * completed" is `plusDifficultyPer(howMany(eachInZone(outOfGame, { typeCode: 'act', stage: 3 })))`.
 */
export function howMany(of: Extract<Quantity, { kind: 'cards' }>['of']): Quantity {
  return { kind: 'cards', of };
}

/**
 * The cards `filter` matches that `who` drew from the encounter deck this round, for `ifValue`:
 * "the first treachery you draw from the encounter deck each round" is
 * `{ kind: 'valueOf', value: drawnThisRound(you(), { typeCode: 'treachery' }), max: 1 }` in the
 * `drawn` window of that treachery.
 */
export function drawnThisRound(who: RelativeInvestigator, filter: CardFilter): Quantity {
  return { kind: 'drawnThisRound', who, filter };
}

/**
 * The cards `filter` matches that anyone drew from the encounter deck in the current phase, for
 * `ifValue`: "if this is not the first copy of Terror from Beyond drawn this phase" is
 * `{ kind: 'valueOf', value: drawnThisPhase({ name: 'Terror from Beyond' }), min: 2 }`, as the copy
 * just drawn counts.
 */
export function drawnThisPhase(filter: CardFilter): Quantity {
  return { kind: 'drawnThisPhase', filter };
}

/**
 * The fight, evade or damage of the enemy `of` names, modifiers included, for a test's difficulty: "test
 * [willpower] (X), where X is that enemy's fight value" is a test of 0 with
 * `plusDifficultyPer(enemyValueOf(thatCard(), 'fight'))` (Shadowed).
 */
export function enemyValueOf(of: RelativeCard, value: 'fight' | 'evade' | 'damage'): Quantity {
  return { kind: 'enemyValue', value, of };
}

/** The count of the scenario card's counter `name`, for `ifValue` and a modifier's X. */
export function counterOf(name: CounterName): Quantity {
  return { kind: 'counter', name };
}

/**
 * The copies of `token` "in the chaos bag or sealed on cards in play", for a condition: "if there
 * are at least 3 [tablet] tokens …" is
 * `{ kind: 'valueOf', value: chaosTokensInBagOrSealed('tablet'), min: 3 }` (Pnakotus).
 */
export function chaosTokensInBagOrSealed(token: ChaosToken): Quantity {
  return { kind: 'chaosTokens', token };
}

/**
 * "Add 1 resource to the current depth level" (The Depths of Yoth, act 1b): the scenario card's
 * counter `name` moves `by`.
 */
export function changeCounter(name: CounterName, by: number): AbilityEffect {
  return { type: 'ChangeScenarioCounter', name, by };
}

/**
 * "If there is an enemy at your location, …", "if no enemy is engaged with you, …": `ability`
 * fires only while the number of cards or investigators the `each…` reference `of` names is
 * within `range`, written `ifThereAre(eachEnemy({ at: yourLocation() }), { min: 1 }, …)` or
 * `ifThereAre(eachEnemy({ engagedWith: you() }), { max: 0 }, …)`.
 */
export function ifThereAre(of: RepeatedRef, range: StatRange, ability: Ability): Ability {
  return ifCondition(thereAre(of, range), ability);
}

/**
 * "If you are playing in Campaign Mode": the game keeps a campaign log, which a standalone game
 * does not (`campaignMode`), for a choice option's `when` (Journey to the Nexus).
 */
export function playingInCampaignMode(): AbilityCondition {
  return { kind: 'campaignMode' };
}

/**
 * "Cross medicine off from your supplies" (`CrossOffSupply`), or off those of the investigator
 * `who` names; nothing for one who carries none, as in a standalone game. A card that pays with it
 * (`cost: payWith(crossOffSupply(…))`, The Hastings Estate) asks for the supply in its condition, as
 * the cost is not checked here.
 */
export function crossOffSupply(supply: SupplyId, who: RelativeInvestigator = you()): AbilityEffect {
  return { type: 'CrossOffSupply', investigatorId: who, supply };
}

/** "…, he or she … suffers 1 physical trauma" without a defeat (`SufferTrauma`), nothing in a standalone game. */
export function sufferTrauma(trauma: TraumaKind): AbilityEffect {
  return { type: 'SufferTrauma', investigatorId: you(), trauma };
}

/** "Record 'sticky goop' in your supplies" (`RecordSupply`), nothing in a standalone game. */
export function recordInYourSupplies(supply: SupplyId): AbilityEffect {
  return { type: 'RecordSupply', investigatorId: you(), supply };
}

/**
 * "Check your supplies. If you have a [`supply`]": the investigator the window names carries it by
 * the game's campaign log, for a choice option's `when` or an action's condition. Never holds in a
 * standalone game, so a card whose guide leaves the supplies to the players asks them while
 * `suppliesUnknown`.
 */
export function youCarry(supply: SupplyId): AbilityCondition {
  return thereAre({ ref: 'eachInvestigator', resolving: true, carrying: supply }, { min: 1 });
}

/**
 * The game can't tell who carries what: a standalone game of a scenario whose guide has no
 * Standalone Mode box, where the players choose their supplies (FAQ 1.34).
 */
export function suppliesUnknown(): AbilityCondition {
  return { kind: 'suppliesUnknown' };
}

/**
 * "There are N of these": the number of things `of` names is within `range` (`countOf`), as
 * `ifThereAre` puts it on an ability, or on its own for a resolution's question about the ended
 * game: `thereAre(eachInZone(victoryDisplay, { code }), { min: 1 })` for "if Herman Collins is in
 * the victory display".
 */
export function thereAre(of: RepeatedRef, range: StatRange): AbilityCondition {
  return { kind: 'countOf', of, ...range };
}

/** "1 … (2 instead if there are 3 or 4 investigators in the game)", or "3 or more players": the smaller count. */
export const oneOrTwoInvestigators = thereAre(eachInvestigator(), { max: 2 });

/** The larger count of the same sentence (`oneOrTwoInvestigators`). */
export const threeOrFourInvestigators = thereAre(eachInvestigator(), { min: 3 });

/**
 * "For each [[Ghoul]] enemy in the Hallway or Parlor, …": `ability`'s effects
 * resolve once per enemy `filter` matches as its window opens, written
 * `forEachEnemy({ trait: trait('Ghoul'), at: [codes.hallway, codes.parlor] }, atEndOfRound(placeDoomOnSelf(1)))`
 * (They're Getting Out!).
 */
export function forEachEnemy(filter: EachEnemyFilter, ability: Ability): Ability {
  return { ...ability, forEach: eachEnemy(filter) };
}

/**
 * "Each investigator must test [willpower] (4). Each investigator who fails takes 1 direct
 * horror": `ability`'s effects resolve once for each active investigator, naming them, written
 * `forEachInvestigator(whenAdvanced(skillTest('willpower', 4, { onFail: [takeHorror(1)] })))`.
 * With `filter`, only for the investigators it names (`eachInvestigator`): `{ others: true,
 * atLocationWith: { trait: ancient } }` is "each other investigator at an [[Ancient]] location".
 */
export function forEachInvestigator(
  ability: Ability,
  filter: Parameters<typeof eachInvestigator>[0] = {},
): Ability {
  return { ...ability, forEach: eachInvestigator(filter) };
}

/**
 * "Resolve the revelation ability on [card]" for a card nobody is drawing
 * (`ResolveRevelationOf`), as if the investigator the window names had drawn it. "The topmost
 * [[Power]] treachery in the encounter discard pile" (Toil and Trouble) is
 * `forEachCard(eachInZone(encounterDiscard, { typeCode: 'treachery', trait: trait('Power'),
 * first: fixed(1) }), resolveRevelationOf(thatCard()))`.
 */
export function resolveRevelationOf(card: RelativeCard): AbilityEffect {
  return {
    type: 'ResolveRevelationOf',
    cardId: card,
    investigatorId: { ref: 'windowInvestigator' },
  };
}

/**
 * "Draw each Vengeful Serpent in the victory display": the investigator the window names draws
 * every copy of `code` in `zone`, one after the other.
 */
export function drawEachCopyFrom(zone: Templated<Zone>, code: CardCode): AbilityEffect {
  return {
    type: 'DrawCard',
    investigatorId: { ref: 'windowInvestigator' },
    from: zone,
    pick: { card: eachInZone(zone, { code }) },
  };
}

/**
 * "The lead investigator must search the encounter deck and discard pile for 1 [per_investigator]
 * copies of Fire! and draw them" (Searching for Dr. Armitage): one search finds up to `copies`
 * cards with `code`, deck first, and `who` draws each of them in turn (`DrawCard` with a `card`
 * pick), so a copy found once is drawn once even if its revelation sends it back to the
 * discard. "Shuffle the encounter deck" afterwards is a `shuffleEncounterDeck()` of its own,
 * which runs after the draws: the same as the rules' shuffle "upon completion of the search" while
 * the drawn cards draw nothing more from the deck (no surge). The lead would pick the copies; the
 * engine takes the first ones, deck first (#346).
 */
export function searchAndDrawCopies(
  code: CardCode,
  copies: ScaledValue,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return {
    type: 'DrawCard',
    investigatorId: who,
    from: [encounterDeck, encounterDiscard],
    pick: { card: eachInZone([encounterDeck, encounterDiscard], { code, first: copies }) },
  };
}

/**
 * "Draw the top 3 cards of the encounter deck" (`DrawEncounterCards`): drawn together, then
 * resolved one at a time in the order the drawer picks. `then` is what follows ("Then, add Alma
 * Hill to the victory display"), resolved only after every drawn card and only while the drawer
 * is still in the scenario; `who` draws, the investigator the window names by default.
 */
export function drawTopEncounterCards(
  count: number,
  {
    then,
    who = { ref: 'windowInvestigator' },
  }: { then?: readonly AbilityEffect[]; who?: RelativeInvestigator } = {},
): AbilityEffect {
  return {
    type: 'DrawEncounterCards',
    investigatorId: who,
    count,
    ...(then !== undefined && { then }),
  };
}

/**
 * "Search the encounter deck and discard pile for a [[Cultist]] enemy and
 * draw it": the investigator the window names draws the first card that
 * matches, deck first (`DrawCard` with `match`); nothing when none does.
 * The players would pick among the matches; the engine does not ask yet (#346), unless the card uses
 * `searchForChosenAndDraw`.
 */
export function searchAndDraw(match: CardFilter): AbilityEffect {
  return {
    type: 'DrawCard',
    investigatorId: you(),
    from: [encounterDeck, encounterDiscard],
    pick: { match },
  };
}

/**
 * The same search with the players' choice: the investigator the window names picks among the
 * matches in the encounter deck and discard pile and draws that one (From Another Time); a single
 * match is drawn without a question. Each copy of a card is an option of its own, so a search for
 * copies of one named card stays with `searchAndDraw`.
 */
export function searchForChosenAndDraw(match: CardFilter): AbilityEffect {
  const piles = [encounterDeck, encounterDiscard];
  return onChosen(
    { ref: 'pick', among: eachInZone(piles, match), chooser: 'you' },
    { type: 'DrawCard', investigatorId: you(), from: piles, pick: { card: thatCard() } },
  );
}

/**
 * "Shuffle the set-aside [card] into the encounter deck": one set-aside copy of each code, a code
 * listed twice taking two, then the deck is shuffled once. Several codes: the shuffle is a step of
 * its own, so the deck is shuffled even when no copy was left to add. One code is shuffled in with
 * its move, which leaves the card set aside when the deck is empty (RR "Discard Piles": no single
 * card into an empty deck) and shuffles nothing when no copy is left, like an empty discard pile.
 * Several codes of which one copy is left still put that one into an empty deck: the codes are
 * counted, not the copies found (`docs/rules/encounter-draws.md`).
 */
export function shuffleSetAsideIntoEncounterDeck(codes: readonly CardCode[]): AbilityEffect[] {
  const [only, ...more] = codes;
  if (only !== undefined && more.length === 0)
    return [move(setAsideCopy(only), encounterDeck, 'shuffled')];
  return [...fromSetAside(codes, encounterDeck), shuffleEncounterDeck()];
}

/**
 * "Place 1 random set-aside key on it" (For the Greater Good's Lobby, Vault, Lodge Jailor): on
 * `card`, the ability's own card by default (`MoveKey` of a `RandomKey`); nothing once no key is
 * set aside.
 */
export function placeRandomKey(card: RelativeCard = self()): AbilityEffect {
  return { type: 'MoveKey', key: { random: 'setAside' }, to: { kind: 'card', cardId: card } };
}

/**
 * "Randomly choose 1 of the set-aside facedown keys and place it on [card] without looking at it"
 * (The Innsmouth Conspiracy's Unfamiliar Chamber, Tidal Pool): like `placeRandomKey`, among the
 * face-down set-aside keys only, and the key stays face down on `card`.
 */
export function placeRandomFaceDownKey(card: RelativeCard = self()): AbilityEffect {
  return {
    type: 'MoveKey',
    key: { random: 'setAside', faceDown: true },
    to: { kind: 'card', cardId: card },
  };
}

/**
 * "Place each of your keys on [card]" (A Light in the Fog's Oceiros Marsh and Taken Captive): each
 * key `who` controls, the investigator the window names by default, goes onto `card` (`MoveKey` of
 * `HeldKeys`); with `only`, just those keys: "If you control the black or red keys, place each one
 * you control on the current act".
 */
export function placeYourKeysOn(
  card: RelativeCard,
  {
    who = { ref: 'windowInvestigator' },
    only,
  }: { who?: RelativeInvestigator; only?: readonly Key[] } = {},
): AbilityEffect {
  return {
    type: 'MoveKey',
    key: { heldBy: who, ...(only && { only }) },
    to: { kind: 'card', cardId: card },
  };
}

/**
 * "Spend the purple key" (The Lair of Dagon): the key goes from whoever controls it onto the
 * scenario reference card ("Only an investigator in control of a key may spend it. Spent keys are
 * placed on the scenario reference card"). The ability's `condition` says who must control it:
 * `youControlOneOf(['red'])` for "Spend the red key:", the investigators at a location for
 * "Investigators at the Grand Entryway spend the purple key … as a group".
 */
export function spendKey(key: Key): AbilityEffect {
  return { type: 'MoveKey', key, to: { kind: 'spent' } };
}

/**
 * "Spend the blue, red, white, or yellow key" or "Spend 1 key" (The Lair of Dagon): the
 * investigator the window names spends one of `keys` they control, choosing under `id` when they
 * control several (`spendKey`); one they control alone is spent without asking. Pair it with
 * `youControlOneOf(keys)` as the ability's condition, so it is offered only to someone who can pay.
 */
export function spendOneOf(id: DecisionId, keys: readonly Key[]): AbilityEffect {
  return youMustEither(
    id,
    'decision.spendKey',
    keys.map((key) => ({
      id: key,
      label: `keys.spend.${key}`,
      when: youControlOneOf([key]),
      effects: [spendKey(key)],
    })),
  );
}

/** "If you control the red key", or any one of several keys: what spending one of them needs. */
export function youControlOneOf(keys: readonly Key[]): AbilityCondition {
  return {
    kind: 'anyOf',
    conditions: keys.map((key) => ({
      kind: 'valueOf' as const,
      value: keysControlled(you(), { key }),
      min: 1,
    })),
  };
}

/**
 * The keys spent onto the scenario reference card, for a token's modifier and `ifValue`: "[skull]:
 * -1 for each key on this card" (The Lair of Dagon).
 */
export function keysSpent(): Quantity {
  return { kind: 'spentKeys' };
}

/**
 * "Place N breaches on [location]": breaches from the token pool, one at a time, an incursion
 * instead of any 4th (`MoveTokens`, `breaches.ts`); with `{ upTo }`, as many as bring it to that
 * count ("place breaches on attached location until there are exactly 3", Primordial Gateway).
 */
export function placeBreachesOn(
  location: InstanceId,
  amount: TokenAmount | { upTo: TokenAmount },
): MoveTokens;
export function placeBreachesOn(
  location: RelativeCard,
  amount: TokenAmount | { upTo: TokenAmount },
): AbilityEffect;
export function placeBreachesOn(
  location: InstanceId | RelativeCard,
  amount: TokenAmount | { upTo: TokenAmount },
): TokenMove {
  return tokenMove('breach', amount, 'pool', { card: location });
}

/**
 * "For each doom on that enemy, place 1 breach on that enemy's location": as many breaches from
 * the token pool as there are `token`s on `card`, on its location, placed as `placeBreachesOn`
 * places them. A picked `card` is picked once for both (Secrets of the Beyond).
 */
export function placeBreachesForEach(token: TokenKind, card: RelativeCard): AbilityEffect {
  return tokenMove('breach', { countOf: token, on: card }, 'pool', { card: locationOf(card) });
}

/**
 * "Place 1 breach on N different random locations": `count` different locations in play, picked
 * with the seeded RNG (`Selector` `random` with a `count`, `ResolveAtRandom`), all of them when
 * fewer are in play, 1 breach on each in turn, placed as `placeBreachesOn` places them.
 */
export function placeBreachesAtRandom(count: TokenAmount): AbilityEffect {
  return placeBreachesOn(
    { ref: 'pick', among: eachInPlay({ typeCode: 'location' }), chooser: 'random', count },
    1,
  );
}

/** "Resolve an incursion at [location]" (`ResolveIncursion`), such as `resolveIncursion(yourLocation())`. */
export function resolveIncursion(location: RelativeCard): AbilityEffect {
  return { type: 'ResolveIncursion', locationId: location };
}

/**
 * "Shuffle the encounter deck.": the standard one, or with `deck` a scenario's second encounter
 * deck by its name (The Wages of Sin's spectral deck, after a search of it).
 */
export function shuffleEncounterDeck(
  deck?: EncounterDeckName,
): ShuffleEncounterDeck & AbilityEffect {
  return deck === undefined
    ? { type: 'ShuffleEncounterDeck' }
    : { type: 'ShuffleEncounterDeck', deck };
}

/** "[This card] gains surge": the drawn card with the ability draws again once placed. */
export function gainSurge(): AbilityEffect {
  return { type: 'GainSurge', cardId: { ref: 'self' } };
}

/** "(→R3)": the scenario ends with that resolution. */
export function endScenario(resolution: ResolutionId): EndScenario & AbilityEffect {
  return { type: 'EndScenario', resolution };
}

/**
 * "Each investigator who has not resigned is defeated": all at once, so a
 * new lead is asked for only if somebody is left (`newLeadInvestigator`).
 * With `trauma`, "… and suffers 1 physical trauma": the campaign log gets it
 * with the resolution (`campaign.proposeResolution`). With `notAt`, "each investigator who is not
 * at Steps of Yoth is left behind and is defeated": only those elsewhere.
 */
export function defeatEachInvestigator({
  trauma,
  notAt,
}: { trauma?: TraumaKind; notAt?: RelativeCard } = {}): AbilityEffect {
  return {
    type: 'DefeatInvestigator',
    investigatorId: eachInvestigator(notAt === undefined ? {} : { notAt }),
    ...(trauma === undefined ? {} : { trauma }),
  };
}

/**
 * "… is killed" (Umôrdhoth's Hunger), of `who`: defeated now, and killed in the campaign by the
 * resolution (`DefeatInvestigator.killed`).
 */
export function killInvestigator(
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'DefeatInvestigator', investigatorId: who, killed: true };
}

/** "Each investigator immediately resigns" (Emergent Evils' reverse side), in any phase. */
export function eachInvestigatorResigns(): AbilityEffect {
  return { type: 'Resign', investigatorId: { ref: 'eachInvestigator' }, immediately: true };
}

/** One answer of a choice in card data: its label and what it does once picked. */
export interface ChoiceOption {
  /** Card data's name for the answer, unique within its choice; it becomes the option's `OptionId`. */
  id: string;
  /** i18n key. A part the engine does not track (player cards) is in the label only, for the players. */
  label: string;
  /** The counts the decider enters as they pick it, which its effects read (`AskedCount`). */
  amounts?: DecisionOption['amounts'];
  /**
   * "Whichever you have more of": the option is offered only while this holds, read as the choice
   * is raised (after the test it follows). An option left alone applies without asking.
   */
  when?: AbilityCondition;
  /** The players split its group clue spend (`DecisionOption.splitsClues`), so it is asked even alone. */
  splitsClues?: true;
  effects: AbilityEffect[];
}

/**
 * "The lead investigator must decide (choose one)": a choice for the lead
 * with one option per answer, each running its effects once picked, written
 * `leadDecides(id, prompt, [{ id: 'burn', label, effects: [endScenario('R1')] }, …])`.
 */
export function leadDecides(
  id: DecisionId,
  prompt: string,
  options: readonly ChoiceOption[],
): AbilityEffect & { type: 'RequestDecision' } {
  return choice(id, prompt, { kind: 'lead' }, options);
}

/**
 * `choice` not asked again while it is still open, for a question whose words cover each time its
 * window opened: "Did an investigator who was just eliminated have the Relic of Ages …?" is about
 * a second investigator eliminated before the lead has answered, too. Any other choice asked again
 * while open waits for the open one's answer and is then asked in turn, so neither is lost.
 */
export function askedOnce(choice: AbilityEffect & { type: 'RequestDecision' }): AbilityEffect {
  return { ...choice, unlessOpen: true };
}

/**
 * "You must either …": the same choice for the investigator the window names
 * (the drawer of a revelation), written
 * `youMustEither(id, prompt, [{ id: 'horror', label, effects: [takeHorror(2)] }, …])`.
 * A command on player cards in an option ("discard an asset", `discardAsset`) is
 * deferred to the players (`CommandDeferred`) once the option is picked.
 */
export function youMustEither(
  id: DecisionId,
  prompt: string,
  options: readonly ChoiceOption[],
): AbilityEffect {
  return choice(
    id,
    prompt,
    { kind: 'investigator', investigatorId: { ref: 'windowInvestigator' } },
    options,
  );
}

function choice(
  id: DecisionId,
  prompt: string,
  decider: Templated<AbilityChoice['decision']['decider']>,
  options: readonly ChoiceOption[],
): AbilityEffect & { type: 'RequestDecision' } {
  return {
    type: 'RequestDecision',
    decision: {
      id,
      kind: 'chooseOption',
      prompt,
      decider,
      options: options.map((option) => ({
        id: optionId(option.id),
        label: option.label,
        ...(option.amounts ? { amounts: option.amounts } : {}),
        ...(option.when ? { when: option.when } : {}),
        ...(option.splitsClues ? { splitsClues: true } : {}),
        commands: option.effects,
      })),
    },
  };
}

/** "Reveal the Parlor". */
export function revealLocation(location: InstanceId): RevealLocation;
export function revealLocation(location: RelativeCard): AbilityEffect;
export function revealLocation(
  location: InstanceId | RelativeCard,
): RevealLocation & AbilityEffect {
  return { type: 'RevealLocation', locationId: location } as RevealLocation & AbilityEffect;
}

/**
 * "Flip it to its story side": turns the card over (`FlipCard`). Card data passes a relative card:
 * "flip each location to its Spectral side" is `forEachCard(eachInPlay({ typeCode: 'location',
 * withoutTrait: trait('Spectral') }), turnOver(thatCard()))`, since a flip goes either way and a
 * location already Spectral must stay so.
 */
export function turnOver(card: InstanceId): FlipCard;
export function turnOver(card: RelativeCard): AbilityEffect;
export function turnOver(card: InstanceId | RelativeCard): FlipCard & AbilityEffect {
  return { type: 'FlipCard', cardId: card } as FlipCard & AbilityEffect;
}

/**
 * "Replace it with its Spectral version": `version`, out of play, takes the card's place
 * (`SwapCard`), the card's tokens leaving with it unless `tokens` moves them. On a card the two
 * are references: "find the set-aside Spectral version of the Entry Hall and swap them" is
 * `swapFor(onlyCopy(entryHall), setAsideCopy(spectralEntryHall), 'move')`.
 */
export function swapFor(
  card: InstanceId,
  version: InstanceId,
  tokens?: NonNullable<SwapCard['tokens']>,
): SwapCard;
export function swapFor(
  card: RelativeCard,
  version: RelativeCard,
  tokens?: NonNullable<SwapCard['tokens']>,
): AbilityEffect;
export function swapFor(
  card: InstanceId | RelativeCard,
  version: InstanceId | RelativeCard,
  tokens: NonNullable<SwapCard['tokens']> = 'leave',
): SwapCard & AbilityEffect {
  return { type: 'SwapCard', cardId: card, versionId: version, tokens } as SwapCard & AbilityEffect;
}

/**
 * "Put the set-aside Ritual Site into play": the only copy of `code` joins the
 * map `mapId` already on the board, in layout cell `at`, connected to the only
 * copy of each of `connectedTo` (only for a connection no card prints; the
 * printed ones follow from the symbols). Spread it into the ability:
 * `whenAdvanced(...putLocationIntoPlay(ritualSite, woods, { at }))`. A location the effect finds
 * rather than names is passed as a reference: "draw a random set-aside location, put it into
 * play" is `onChosen(randomCard(…), ...putLocationIntoPlay(thatCard(), yoth, { at }))`. A
 * single-sided location, which has no unrevealed side, enters revealed `withClues`.
 */
export function putLocationIntoPlay(
  card: CardCode | RelativeCard,
  mapId: MapId,
  {
    at,
    connectedTo = [],
    withClues,
  }: { at?: GridCell; connectedTo?: readonly CardCode[]; withClues?: true } = {},
): AbilityEffect[] {
  const location = typeof card === 'string' ? onlyCopy(card) : card;
  return [
    {
      type: 'PutLocationIntoPlay',
      locationId: location,
      mapId,
      ...(at && { at }),
      ...(withClues && { withClues }),
    },
    ...connectedTo.map((other): AbilityEffect => ({
      type: 'AddConnection',
      mapId,
      from: onlyCopy(other),
      to: location,
    })),
  ];
}

/**
 * "For the remainder of the game, Black Cave and Town Hall are connected to one another": an edge
 * between the only copies of `one` and `other`, stored on map `mapId` (`AddConnection`), for two
 * locations no printed symbol connects.
 */
export function connectedToOneAnother(mapId: MapId, one: CardCode, other: CardCode): AbilityEffect {
  return { type: 'AddConnection', mapId, from: onlyCopy(one), to: onlyCopy(other) };
}

/**
 * "Revelation – Put The Hidden Chamber into play. The Hidden Chamber and the location from which
 * it was drawn are connected to one another" (Blood on the Altar): the drawn location joins map
 * `mapId` face up, as it was drawn, connected both ways to the drawer's location. That is the
 * location it was drawn from beneath, as only a location's own ability draws the card beneath it,
 * and that only for an investigator there. Spread it into the ability:
 * `whenRevealed(...putIntoPlayConnectedToYourLocation(village))`.
 */
export function putIntoPlayConnectedToYourLocation(mapId: MapId): AbilityEffect[] {
  return [
    { type: 'PutLocationIntoPlay', locationId: self(), mapId },
    { type: 'AddConnection', mapId, from: yourLocation(), to: self() },
  ];
}

/**
 * "Revelation – Put Tear Through Space into play" for a single-sided location shuffled into the
 * encounter deck: the drawn card joins map `mapId` as it was drawn, face up, with its printed clues
 * (`PutLocationIntoPlay.withClues`); its printed symbols connect it. Spread it into the ability:
 * `whenRevealed(...putIntoPlayAsDrawn(anotherDimension), …)`.
 */
export function putIntoPlayAsDrawn(mapId: MapId): AbilityEffect[] {
  return [{ type: 'PutLocationIntoPlay', locationId: self(), mapId, withClues: true }];
}

/**
 * The explorer who put the location with the ability into play moves to it, or stays where they are
 * ("you may choose not to move"), and the exploration ends (`FinishExploration`): the last effect of
 * a location whose explorer waits for it (`CardStats.explorerMovesLater`, Snake Pit).
 */
export function finishExploration({ stays }: { stays?: true } = {}): AbilityEffect {
  return {
    type: 'FinishExploration',
    locationId: self(),
    investigatorId: you(),
    ...(stays && { stays }),
  };
}

/**
 * "Road X" (Horror in High Gear's road locations, as they are revealed): with no location ahead of
 * `location`, a new column of `count` locations in front of it, the top card of `deck` and
 * set-aside copies of `fillWith` in random places (`PutColumnAhead`), written
 * `whenRevealed(putColumnAhead(self(), 2, roadDeck, longWayAround))`.
 */
export function putColumnAhead(
  location: RelativeCard,
  count: number,
  deck: ScenarioDeck,
  fillWith: CardCode,
): AbilityEffect {
  return {
    type: 'PutColumnAhead',
    locationId: location,
    count,
    first: scenarioDeck(deck),
    fillWith,
  };
}

/**
 * "Move the placement of each location to form a straight line, with <left> on the left and
 * <right> on the right", the others between them from the fewest `fewestFirst` tokens to the most
 * (`LayLocationsInLine`, The Doom of Eztli's act 2), written
 * `layLocationsInLine({ left: onlyCopy(chamberOfTime), right: onlyCopy(entryway), fewestFirst: 'doom' })`.
 */
export function layLocationsInLine(line: {
  left: RelativeCard;
  right: RelativeCard;
  fewestFirst: TokenKind;
}): AbilityEffect {
  return { type: 'LayLocationsInLine', ...line };
}

/**
 * "Starting with the rearmost location, set each location with no vehicles, enemies, or
 * investigators aside …" (Horror in High Gear's agendas): the empty road behind the investigators
 * leaves play (`SetAsideRoadBehind`), written `atEndOfRound(setAsideRoadBehind())`.
 */
export function setAsideRoadBehind(): AbilityEffect {
  return { type: 'SetAsideRoadBehind' };
}

/**
 * "Put locations from the top of the Tidal Tunnel deck into play below, to the left, and to the
 * right of that location" (The Pit of Despair's act 2): one top card of `deck` for each free
 * place on those `sides` of `location` (`PutLocationsBeside`), written
 * `putTopLocationsBeside(tidalTunnelDeck, itsLocation(), ['below', 'left', 'right'])`. With
 * `awayFrom`, the sides turn away from that location first (`PutLocationsBeside.awayFrom`).
 */
export function putTopLocationsBeside(
  deck: ScenarioDeck,
  location: RelativeCard,
  sides: readonly MapSide[],
  { awayFrom }: { awayFrom?: RelativeCard } = {},
): AbilityEffect {
  return {
    type: 'PutLocationsBeside',
    from: scenarioDeck(deck),
    locationId: location,
    sides,
    ...(awayFrom !== undefined && { awayFrom }),
  };
}

/**
 * "Attach 1 set-aside copy of Fire! to Your Friend's Room": one set-aside copy of each of `codes`
 * (a code listed twice takes two) moves to `to`, written
 * `...fromSetAside([codes.fire], attachedTo(onlyCopy(codes.yourFriendsRoom)))`.
 * One `MoveCard` per code, each resolving after the one before, so each takes a copy still set
 * aside; a code with none left moves nothing.
 */
export function fromSetAside(codes: readonly CardCode[], to: Templated<Zone>): AbilityEffect[] {
  return codes.map((code) => ({ type: 'MoveCard', cardId: setAsideCopy(code), to }));
}

/**
 * "The Puzzle Box's location": the location `card` is at, attached to or is itself (`RelativeCard`
 * `locationOf`), none while it is nowhere on the map. Written
 * `spawnEnemyAt(setAsideCopy(codes.summonedBeast), locationOf(onlyCopy(codes.puzzleBox)))`; for
 * an investigator the location they are at, `locationOf(lead())` ("the lead investigator's
 * location").
 */
export function locationOf(
  card: RelativeCard | RelativeInvestigator,
): Extract<RelativeCard, { ref: 'locationOf' }> {
  return { ref: 'locationOf', card };
}

/** A set-aside copy of `code` (`RelativeCard` `setAsideCopy`). */
export function setAsideCopy(code: CardCode): Extract<RelativeCard, { ref: 'setAsideCopy' }> {
  return { ref: 'setAsideCopy', code };
}

/**
 * "Spawn the Ghoul Priest in the Hallway": the enemy spawns at the location
 * named, engaging like any spawn (`SpawnEnemy`). "Spawn each set-aside [[Cultist]] enemy at the
 * Main Path" (The Devourer Below) is
 * `spawnEnemyAt(eachInZone(setAside, { trait: trait('Cultist'), typeCode: 'enemy' }), mainPath)`;
 * nothing spawns when none is set aside.
 */
export function spawnEnemyAt(enemy: InstanceId, location: InstanceId): SpawnEnemy;
export function spawnEnemyAt(enemy: RelativeCard, location: RelativeCard): AbilityEffect;
export function spawnEnemyAt(
  enemy: InstanceId | RelativeCard,
  location: InstanceId | RelativeCard,
): SpawnEnemy & AbilityEffect {
  return { type: 'SpawnEnemy', enemyId: enemy, at: location } as SpawnEnemy & AbilityEffect;
}

/**
 * "Spawn it there. It enters play exhausted" (Innsmouth Square's Innsmouth Shoggoth):
 * `spawnEnemyAt` for an enemy that engages nobody as it arrives, being exhausted already.
 */
export function spawnEnemyExhaustedAt(enemy: RelativeCard, location: RelativeCard): AbilityEffect {
  return { type: 'SpawnEnemy', enemyId: enemy, at: location, exhausted: true };
}

/**
 * "Spawn it engaged with you": the enemy spawns at `who`'s location engaged with them, whatever
 * its spawn instruction and prey say and whoever else is there (`SpawnEnemy` `engagedWith`).
 */
export function spawnEnemyEngagedWith(
  enemy: RelativeCard,
  who: RelativeInvestigator = { ref: 'windowInvestigator' },
): AbilityEffect {
  return { type: 'SpawnEnemy', enemyId: enemy, engagedWith: who };
}

/** "If you are this vehicle's driver": holds for the driver of the card with the ability. */
export function youDriveIt(): AbilityCondition {
  return { kind: 'youDrive' };
}

/** "The set-aside [key] key": holds while `key` is still set aside (Altar to Dagon). */
export function keyIsSetAside(key: Key): AbilityCondition {
  return { kind: 'keySetAside', key };
}

/**
 * Moves `card` (`MoveCard`) to the bottom of `to` or, with `'top'`, onto its top. Card data names
 * the zone with the zone helpers: "Remove the Study from the game" is
 * `move(onlyCopy(codes.study), outOfGame)`, "Add it to the victory display"
 * `move(self(), victoryDisplay)`, "Put the set-aside Lita Chantler into play at the Parlor"
 * `move(setAsideCopy(codes.litaChantler), atLocation(onlyCopy(codes.parlor)))`, "on top of the
 * encounter deck" `move(self(), encounterDeck, 'top')`. Only moves a rule gives a meaning of its
 * own keep a factory (`discard`, `putIntoThreatArea`, `attachTo`, `takeControl`, `fromSetAside`).
 */
export function move(card: InstanceId, to: Zone, end?: DeckEnd): MoveCard;
export function move(card: RelativeCard, to: Templated<Zone>, end?: DeckEnd): AbilityEffect;
export function move(
  card: InstanceId | RelativeCard,
  to: Zone | Templated<Zone>,
  end: DeckEnd = 'bottom',
): MoveCard & AbilityEffect {
  return {
    type: 'MoveCard',
    cardId: card,
    to,
    ...(end === 'top' && { index: 0 }),
    ...(end === 'shuffled' && { shuffled: true }),
  } as MoveCard & AbilityEffect;
}

/**
 * "It vanishes (Set it aside, out of play. It keeps all damage tokens)": moves `card` to the
 * set-aside zone (`MoveCard`) keeping the `keeps` tokens, which leaving play otherwise clears,
 * written `setAsideKeeping(self(), ['damage'])` (Harbinger of Valusia).
 */
export function setAsideKeeping(card: RelativeCard, keeps: readonly TokenKind[]): AbilityEffect {
  return { ...move(card, setAside), keeps } as MoveCard & AbilityEffect;
}

/** Where `move` puts a card in a deck or pile: on top, at the bottom, or shuffled in. */
export type DeckEnd = 'top' | 'bottom' | 'shuffled';
