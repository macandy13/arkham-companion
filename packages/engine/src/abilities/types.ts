import { resolveAmount, type ScaledValue, type TokenAmount } from '../cards';
import type {
  Advance,
  ByMargin,
  Command,
  ForEachPoint,
  Investigate,
  MarginTier,
  PlayCard,
  PlayerCardCommand,
  TakeDividedWounds,
  TestSkill,
} from '../commands';
import type { CardCode, CounterName, InstanceId, InvestigatorId, MapId, SupplyId } from '../ids';
import type { GridCell, MapSide } from '../map';
import type { Key } from '../keys';
import type { UsageLimit } from '../usage_limits';
import type { EnemyFilter } from '../enemies';
import type { CardFilter } from '../lookup';
import type {
  AmountRange,
  AnsweredAmount,
  ChaosToken,
  Decision,
  DecisionOption,
  NamedAmount,
  Phase,
  SkillTest,
  TestedAction,
  SkillName,
  SkillTestOutcome,
  TokenKind,
  InvestigatorStatus,
} from '../state';
import type { ScenarioDeck, Zone } from '../zone';
import type { LogCondition } from '../campaign/campaign_log';
import type { FloodedFilter } from '../flood';

/**
 * The moment a card ability fires (architecture "Triggers and card effects"): the event it waits
 * for (`on`, `WindowEvent`), whose cards hear it (`of`, by default the event's usual listeners,
 * `defaultScope`) and, with `filter`, which card the event must be about ("if the Ghoul Priest is
 * defeated" is `{ on: 'defeated', of: 'currentActOrAgenda', filter: { code } }`). A new window
 * on a known event is a scope or a filter; a new event is a case of `WindowEvent` and of
 * `windowsOpenedBy`, the one place that turns events into windows.
 */
export type TimingWindow = WindowEvent & { of?: ListenerScope; filter?: CardFilter };

/**
 * The events an ability can wait for, with what else the event must match (the phase that ended,
 * the test's action and outcome, the token placed). Who hears each is `ListenerScope`.
 */
export type WindowEvent =
  /**
   * The card is turned face up: a location revealed, or a drawn encounter card (its revelation).
   * A revealed location is heard by every card in play too (`of: 'inPlay'`), naming it as the
   * window's location: "After a location is revealed" (`afterALocationIsRevealed`).
   */
  | { on: 'revealed' }
  /**
   * The end of an investigator's turn (`EndTurn`), naming them: "at the end of your turn" for a
   * card in their threat area and "when you end your turn at this location" for their location
   * (`yours`), "at the end of each investigator's turn" for a card in play (`inPlay`, Umôrdhoth).
   * A turn cut short by resignation or defeat opens nothing, as the investigator has left with
   * the card's reason to fire.
   */
  | { on: 'turnEnds' }
  /**
   * "When your turn begins" for a card in an investigator's threat area, and "when your turn
   * begins at this location" for their location (`yours`, as for `turnEnds`): the start of that
   * investigator's turn (`StartTurn`), naming them.
   */
  | { on: 'turnBegins' }
  /**
   * "At the end of the [mythos / investigation / enemy] phase", for every card
   * in play, naming no investigator: opened by the `PhaseChanged` that leaves
   * the phase. The upkeep phase ends with the round, so its end is `roundEnds`.
   */
  | { on: 'phaseEnds'; phase: EndingPhase }
  /**
   * "When the [mythos / investigation / enemy] phase begins" (The Custodian), for every card in
   * play, naming no investigator: opened by the `PhaseChanged` that enters the phase, after the
   * `phaseEnds` of the one before and ahead of the phase's own steps.
   */
  | { on: 'phaseBegins'; phase: EndingPhase }
  /**
   * "When enemies attack during the enemy phase" (Eztli Guardian): step 3.3 is reached, before its
   * attacks are listed and whether any enemy is engaged (FAQ on Eztli Guardian), for every card in
   * play; names no investigator.
   */
  | { on: 'enemiesAttack' }
  /**
   * "After [this location / attached location] is successfully
   * investigated", "after you fail to evade [this enemy]": the investigator
   * passed or failed a test about the card (`SkillTestResolved.subject`), any test, or with
   * `action` the basic action's (`SkillTestResolved.action`) against the location or enemy.
   * Opened for that card and each card attached to it, naming the tester, at ST.6: before the
   * test's results (the clue discovered), as the Rules Reference times "after you successfully
   * investigate". Without `action` it is any test about the card: its own test ("After you fail
   * this test", a revelation's test about the treachery) and a basic action against it alike, so
   * a card with both reads "this test" as any of them until one needs it narrower; a player card's "Investigate." is an `Investigate`
   * command, so it opens it like the basic action.
   */
  | { on: 'tested'; action?: TestedAction; outcome: SkillTestOutcome }
  /**
   * "After applying all results of that skill test" (retaliate, alert) and "after it is attacked"
   * (elusive): a skill test about the card ended (`SkillTestEnded`, ST.8), its results applied;
   * with `action`, the test of that basic action against the location or enemy. Opened for the
   * card tested, naming the tester.
   */
  | { on: 'testEnded'; action?: TestedAction; outcome: SkillTestOutcome }
  /**
   * "After you succeed at a skill test at [this card]'s location" (Margaret Liu), or "after you
   * successfully investigate [its] location" with `action` (David Renfield): an investigator
   * passed a test (`SkillTestResolved`), any test, or with `action` the basic action's. Opened at
   * ST.6, like `tested`, for the cards at the test's location (`here`), naming the tester and
   * carrying the margin when the answer gave one (`OpenedWindow.margin`). With `of: 'yours'`, the
   * tester's own cards hear it instead: "After you succeed at a skill test by 1 or more" on a card
   * in their threat area (Cursed Luck, `afterYouSucceed`).
   */
  | { on: 'succeeded'; action?: TestedAction }
  /**
   * "After you fail a [willpower] test while at [this location]" (Chapultepec Park): an
   * investigator failed any test of `skill` (`SkillTestResolved`), at ST.6 like `succeeded`.
   * Heard by the tester's own cards (`yours`), wherever the card the test is about lies.
   */
  | { on: 'failed'; skill: SkillName }
  /**
   * "If you reveal an [elder_thing] symbol during a skill test at [this location]" (Plateau of
   * Leng), or with `of: 'inPlay'` "after an [auto_fail] symbol is revealed during a skill test at
   * any location" (Atlantis): a skill test whose chaos tokens the app drew was resolved
   * (`SkillTestResolved.revealed`), whatever it tested and however it ended. Opened at ST.6, like
   * `tested`, for the cards at the test's location (`here`) and then for every card in play,
   * naming the tester and carrying the tokens (`OpenedWindow.revealed`, read by the
   * `revealedToken` condition). Tokens drawn from a real bag are the players' to act on.
   */
  | { on: 'tokenRevealed' }
  /**
   * "After [this enemy] engages you": the enemy became engaged with an
   * investigator (`EnemyEngaged`), whether it engaged them or they engaged
   * it, as the rules treat both alike. Opened for the enemy, naming the
   * investigator.
   */
  | { on: 'engaged' }
  /**
   * "After [this enemy] attacks you": opened by `EnemyAttacked` for the enemy,
   * naming the investigator, after the attack's damage and horror. An attack
   * of opportunity opens it too, being an attack; an investigator the attack
   * defeated is nobody by then. With `damaged`, "after [this enemy] deals you damage from its
   * attack" (Pit Viper): opened once more only when the attack dealt damage (`EnemyAttacked.damaged`).
   * With `opportunity`, "after [this enemy] makes an attack of opportunity against you" (Apex
   * Strangleweed): opened once more only for such an attack (`EnemyAttacked.opportunity`).
   */
  | { on: 'attacked'; damaged?: true; opportunity?: true }
  /**
   * "When [this enemy] attacks you": opened by `EnemyAttackBegan` for the enemy, naming the
   * investigator, before the attack's damage and horror (Servant of the Lurker). The attack
   * question deals the attack only after its abilities (`BeginEnemyAttack`, `attackDecision`).
   */
  | { on: 'attacks' }
  /**
   * "Haunted – …": a location's haunted abilities, opened by `HauntedResolved` for the location,
   * naming the investigator who resolves them ("you"). A failed investigation of the location
   * resolves them after the test's results (the haunted keyword, `keywordAbilities`), and so does
   * a card that says "resolve each haunted ability on your location" (`resolveHauntedAbilities`).
   */
  | { on: 'haunted' }
  /**
   * "After [this enemy] is evaded": opened by `EnemyEvaded` for the enemy, naming the evader,
   * once it is exhausted and disengaged; unlike `tested` for an evasion, which opens before.
   * With `successful`, "after you successfully evade [this enemy]" (Cornelia Akely): opened once
   * more only after a passed evasion test (`EnemyEvaded.successful`), never after an automatic
   * evade.
   */
  | { on: 'evaded'; successful?: true }
  /**
   * "After you discover clues at [this location]": opened by
   * `CluesDiscovered` for the location, naming the investigator. The current agenda and act hear it
   * too (`of: 'currentActOrAgenda'`), for an objective on the clues left on locations, and so does
   * every card in play (`of: 'inPlay'`, Hand of the Brotherhood).
   */
  | { on: 'cluesDiscovered' }
  /**
   * An agenda or act became the current card of its deck (`CurrentCardChanged`), opened for that
   * card: an "If …, advance" objective that may hold already as its card turns up (Strange
   * Occurrences: "If there are no clues remaining on each of 'Ichtaca's destinations', advance").
   */
  | { on: 'becameCurrent' }
  /**
   * The table came to remember a fact (`ReminderAdded` of a card effect's reminder on the table,
   * `rememberThat`), heard by the current agenda and act: an objective that counts what the
   * investigators have done ("If three of the following are true, you must advance", The City of
   * Archives' Restricted Access). Names no card and no investigator.
   */
  | { on: 'remembered' }
  /**
   * An investigator took control of a card: it moved into their play area (`CardMoved`), heard
   * by the current agenda and act, naming the card and that investigator: "An investigator controls The Custodian" as one of an objective's
   * conditions.
   */
  | { on: 'controlTaken' }
  /**
   * An investigator was captured (`InvestigatorCaptured`), heard by the current agenda and act,
   * naming that investigator: "Forced – When an investigator is captured: Advance this agenda" (A
   * Light in the Fog's agenda 2).
   */
  | { on: 'captured' }
  /**
   * An investigator drew a card from an encounter deck (its top, or a card searched out of it) (`EncounterCardDrawn` with
   * `fromEncounterDeck`), heard by the current agenda and act, naming the drawer and the card
   * (`thatCard()`, which a `filter` narrows): "the first treachery you draw from the encounter deck
   * each round gains surge" (Strange Occurrences). It opens as the card is drawn, while it is still
   * resolving, so a `GainSurge` on it lands before its revelation is done.
   */
  | { on: 'drawn' }
  /**
   * "After you draw a [[Hex]] card" (Chapultepec Hill): the draw is over, the card's revelation
   * resolved, the card placed, spawned or discarded, and its surge, the cards drawn together with
   * it and any "Then" of the draw resolved (Rules Reference, "After", "Effects" and "Then").
   * Heard by the drawn card itself (`self`, "After you draw Vengeful Serpent") and by the drawer's own
   * cards (`yours`, as when no scope is named), naming the drawer and the card. No event marks that
   * moment: the queued step of the same name opens it (`afterDrawSteps`).
   */
  | { on: 'drawResolved' }
  /**
   * "After you enter [this location]": an investigator moved into the
   * location (`InvestigatorMoved`), naming them. When the move turned it
   * face up, it fires before the reveal's abilities: a fixed stand-in, as
   * the rules let the lead order simultaneous forced effects (M1V). Being
   * placed there, at setup or on the map by an investigator without a
   * location, is no move, so it opens nothing. Then the current agenda and act hear it, for an
   * objective on the location (`currentActOrAgenda`, "If an investigator enters the Ritual
   * Site, advance"). The cards in the mover's threat area hear it as theirs (`of: 'yours'`,
   * "After you enter a flooded location", Totality).
   */
  | { on: 'entered' }
  /**
   * "After you move": the investigator left one location for another (`InvestigatorMoved` with a
   * `from`), heard by the cards in their threat area (Undertow). A swap with an enemy enters without
   * moving (`InvestigatorMoved.swapped`), and being placed on the map is no move, so neither opens it.
   */
  | { on: 'moved' }
  /**
   * "When the round ends", for every card in play; names no investigator. Upkeep step 4.6 opens it
   * before the round is over and `roundEnds` opens, as "at" abilities "trigger in between any
   * "when..." abilities and any "after..." abilities" (Rules Reference, "At").
   */
  | { on: 'whenRoundEnds' }
  /** "At the end of the round", upkeep step 4.6, for every card in play; names no investigator. */
  | { on: 'roundEnds' }
  /**
   * "After a successful exploration ends" (`ExplorationEnded`): the location an Explore found is in
   * play and its explorer, whom the window names, has moved to it. Every card in play hears it, as
   * the Return to The Forgotten Age scenario cards next to the agenda deck do, and with `of:
   * 'yours'` the explorer's own cards (their threat area, then their location): Voice of the
   * Jungle's "if you did not successfully explore this turn". With `of: 'here'` the cards at the
   * location the exploration began at: Resentful Wilds' "after you successfully explore at attached
   * location".
   */
  | { on: 'explored' }
  /**
   * "When you explore while at [this location]" (`ExplorationBegan`): before the first card of the
   * exploration deck is drawn, for the explorer's location.
   */
  | { on: 'explores' }
  /**
   * "After you explore while at [this location]", whether or not a location was found: opened for
   * the location the exploration began at, by `ExplorationEnded` once the explorer has moved to
   * what they found, or by the queued step `explorationOver` once a treachery drawn instead has
   * resolved or the deck has run out.
   */
  | { on: 'exploredFrom' }
  /**
   * The agenda or act advanced: its reverse side, opened by `AgendaAdvanced`
   * or `ActAdvanced` for that card while it is still current (`completeAdvance`
   * replaces it afterwards); names no investigator. Every card in play hears it too
   * (`of: 'inPlay'`, filtered on the advancing card): "when the agenda advances" on a treachery
   * (Sordid and Silent, `whenTheAgendaAdvances`).
   */
  | { on: 'advanced' }
  /**
   * A card entered the victory display (`CardMoved`, or `EnemyDefeated` for an enemy with
   * victory) or was placed beneath the current act: an objective of the current agenda or act
   * on what the display holds ("If there are 6 unique [[Cultist]] enemies in the victory display,
   * advance"), opened for both, naming no investigator; a `countOf` condition over an `eachInZone`
   * reference counts, the cards beneath the act too when it names that zone.
   */
  | { on: 'addedToVictoryDisplay' }
  /**
   * The card entered play from out of play (`CardMoved` from a zone out of play into one in
   * play, such as a set-aside enemy spawning), heard by it and by each card attached to it, which
   * enters play with it: "When Umôrdhoth enters play" on the Vault of Earthly Demise attached to
   * him. A move within play opens nothing.
   */
  | { on: 'enteredPlay' }
  /**
   * A card left play (`CardMoved` from in play to out of play: discarded, set aside,
   * shuffled away, into the victory display; or `EnemyDefeated`), heard by the cards at the
   * location it was at, the location card included (`here`), naming it, and by the current agenda
   * and act that ask for it (`currentActOrAgenda`: "if the Relic of Ages leaves play", Shattered
   * Aeons' act 4), which hear the location too: "Forced – After an enemy in
   * Underground Ruins leaves play: Place 1 doom on Underground Ruins", with `filter` for the
   * enemy. An engaged enemy leaves from its investigator's location.
   */
  | { on: 'leftPlay' }
  /**
   * The card, not itself a location, came to a location it was not at before, heard by the card
   * and naming that location: it moved there (`CardMoved`, a hunter's step), was put into play
   * there (a spawn, which the Core Set Rulebook counts as entering), or was engaged with an
   * investigator who moved there (`InvestigatorMoved`), as an engaged enemy moves with its
   * investigator. "Forced – After
   * Witness of Chaos enters a location: Place 1 breach on that location."
   */
  | { on: 'enteredLocation' }
  /**
   * An investigator moved from the location to another one or from another one to it
   * (`InvestigatorMoved` with a `from`), heard by the location, with the other location as the
   * card the window is about (its `filter`) and as `thatCard`: "After you move from Nexus of N'kai
   * to an [[Otherworld]] location, or vice versa". Not opened for the move an Explore makes onto
   * the location it found (`InvestigatorMoved.explored`), which such cards except.
   */
  | { on: 'movedBetween' }
  /**
   * Tokens of `token` were placed on the card (`TokensChanged` with a positive delta): for an
   * objective on the card's own tokens ("If there are 2 clues per investigator on this Act,
   * advance", `whenTokensOnSelf`), which checks the count with a `valueOf` condition on the card's `tokens`. Names
   * no investigator. The current agenda and act hear it too (`currentActOrAgenda`), with the card as
   * its subject, for an objective on another card's tokens (`whenTokensOn`), and every card in play
   * does for a forced ability about it (`inPlay`, `afterTokensPlacedOn`). Clues placed on an investigator open it for the current agenda and act,
   * naming the investigator (`currentActOrAgenda`: "When the investigators have collected the
   * requisite number of clues, they must immediately spend them and advance"). Corrections (`ManualAdjust`) fire no triggers, so tokens put on by hand
   * open nothing.
   */
  | { on: 'tokensPlaced'; token: TokenKind }
  /**
   * A location's flood level went up (`raised`) or down (`lowered`) (`FloodLevelChanged`), naming
   * the location as the window's location and subject. Heard by every card in play ("Forced – After
   * any location's flood value is increased: Each investigator at this location takes 1 horror",
   * Syzygy Chamber) and by the current agenda and act, for an objective only a lower flood level
   * can fulfil ("If each location in play is unflooded, advance", City of the Deep v. I).
   */
  | { on: 'floodChanged'; change: 'raised' | 'lowered' }
  /**
   * "When [this enemy] is defeated": opened by `EnemyDefeated` for the enemy,
   * naming the location it was at, the investigator who defeated it in a fight when the app knows
   * (`EnemyDefeated.by`, else nobody) and the tokens it carried (the `carried` quantity). It resolves once the
   * enemy has left play, a stand-in for "when" (before the defeat) that
   * changes nothing while the effect only needs "its location", which the
   * event records, for every card that hears it. The cards at that location hear it next
   * (`here`, "after a [[Monster]] enemy is defeated at Billy Cooper's location",
   * `afterEnemyDefeatedHere`). Then the current agenda and act hear it, for an objective on the enemy
   * (`currentActOrAgenda`, "if the Ghoul Priest is defeated, advance"); only the current ones,
   * so a used-up act or agenda never fires again.
   */
  | { on: 'defeated' }
  /**
   * "After you defeat or evade a [[Serpent]] enemy at this location" (Templo Mayor): opened by
   * `EnemyEvaded` for the cards at the enemy's location, naming the evader, and by `EnemyDefeated`
   * for the cards where it was, naming who defeated it in a fight (`EnemyDefeated.by`). When the
   * app doesn't know who did, it opens once for each investigator there: each is asked in player
   * order, and only the one who did uses it. One window for both, so the ability has one limit.
   */
  | { on: 'defeatedOrEvaded' }
  /**
   * "When an enemy attempts to spawn at a location that is not in play" (the Study of Return to
   * the Gathering): opened by `EnemySpawnBlocked` for every card in play, about the set-aside
   * location (`filter` matches it, `windowLocation` names it), with the enemy as `thatCard` and
   * naming the drawer, if any. It resolves once the enemy is discarded, a stand-in for "when"
   * that changes nothing while the effect spawns the enemy anyway: `SpawnEnemy` takes it from the
   * discard pile.
   */
  | { on: 'spawnBlocked' }
  /**
   * "When an enemy would spawn at an empty location and there are no empty locations in play"
   * (Shattered Aeons' Worlds Beyond): opened by `EnemySpawnBlocked` for every card in play, with the
   * enemy as `thatCard` and naming the drawer, if any. Like `spawnBlocked` it resolves once the
   * enemy is discarded.
   */
  | { on: 'noEmptyLocation' }
  /**
   * An investigator was eliminated (`InvestigatorDefeated` or `InvestigatorResigned`), naming
   * them: the current agenda and act hear it for an objective the investigators still in the
   * scenario may now meet ("If each undefeated investigator is at Miskatonic Quad, advance",
   * `whenEachInvestigatorIsAt`), or for a loss the elimination brings (Shattered Aeons' agendas, once
   * the Relic of Ages left with its holder).
   */
  | { on: 'eliminated' }
  /**
   * An action ability of the card (`CardStats.actions`), taken with `UseCardAction`, naming the
   * investigator who took it and, as every window, the card. No event opens it: the command
   * queues the action's effects itself, so an `Ability` listing this window never fires.
   */
  | { on: 'action' };

/**
 * Whose abilities hear an opened window, relative to what it names (`windowsOpenedBy` opens each
 * event for the scopes its listeners can have, in a fixed order, as the rules let the lead order
 * simultaneous forced effects, M1V):
 * - `self`: the card the event is about, such as the revealed card, the attacking enemy or the
 *   location entered; for a test, cards attached to the tested card too ("after attached location
 *   is successfully investigated").
 * - `yours`: the cards of the investigator the window names, their threat area and then their
 *   location ("at the end of your turn", "when you end your turn at this location").
 * - `inPlay`: every card in play with active abilities ("at the end of the round").
 * - `currentActOrAgenda`: the current agenda, then the current act, for their objectives.
 * - `here`: every card at the location the window names (`locationOfCard`), engaged enemies and
 *   attachments too ("after you succeed at a skill test at Margaret Liu's location").
 */
export type ListenerScope = 'self' | 'yours' | 'inPlay' | 'currentActOrAgenda' | 'here';

/** Who hears a window that names no scope (`TimingWindow.of`): what each event's cards usually mean. */
export function defaultScope(on: WindowEvent['on']): ListenerScope {
  switch (on) {
    case 'turnEnds':
    case 'turnBegins':
    case 'drawResolved':
    case 'failed':
    case 'moved':
      return 'yours';
    case 'phaseEnds':
    case 'phaseBegins':
    case 'enemiesAttack':
    case 'whenRoundEnds':
    case 'roundEnds':
    case 'explored':
    case 'spawnBlocked':
    case 'noEmptyLocation':
    case 'floodChanged':
      return 'inPlay';
    case 'addedToVictoryDisplay':
    case 'eliminated':
    case 'remembered':
    case 'controlTaken':
    case 'captured':
      return 'currentActOrAgenda';
    case 'succeeded':
    case 'tokenRevealed':
    case 'leftPlay':
    case 'defeatedOrEvaded':
      return 'here';
    default:
      return 'self';
  }
}

/** The phases whose end opens `phaseEnds` and whose start `phaseBegins`: all but setup and upkeep. */
export type EndingPhase = Exclude<Phase, 'setup' | 'upkeep'>;

/** Whether `phase` opens a `phaseEnds` and a `phaseBegins` window (`EndingPhase`). */
export function isEndingPhase(phase: Phase): phase is EndingPhase {
  return phase !== 'setup' && phase !== 'upkeep';
}

/**
 * A card an ability names without an instance ID: the card that has the
 * ability, one its window names, or a scenario's unique card by code.
 */
export type RelativeCard =
  | { ref: 'self' }
  /**
   * The location the window names (where a defeated enemy was), or else the
   * location of the investigator the window names (the drawer's location).
   * For the drawer's location only: none once the card's limit of one per
   * location is reached there (`CardStats.limit`), so a
   * revelation that would attach it there does nothing.
   */
  | { ref: 'windowLocation' }
  /**
   * The location the card with the ability is at, attached to or is itself (`locationOfCard`):
   * "this location" on a card attached to one ("each investigator at this location", Fire!); none
   * while the card is nowhere on the map.
   */
  | { ref: 'selfLocation' }
  /**
   * The location `card` is at, attached to or is itself (`locationOfCard`), as `selfLocation` is
   * for the card with the ability: "the Puzzle Box's location" (`locationOf`), or the location an
   * investigator is at: "the lead investigator's location". None while `card` names nothing or is
   * nowhere on the map, so the effect is left out.
   */
  | { ref: 'locationOf'; card: RelativeCard | RelativeInvestigator }
  /** The card this repetition of a `forEach` ability is for (`thatCard()`); none outside one. */
  | { ref: 'thatCard' }
  /**
   * The card the card with the ability is attached to (`host()`), read as each effect resolves, so
   * an effect after an attach names the new host: "attach to the farthest [[Cultist]] enemy and
   * place 1 doom on that enemy" (Mask of Umôrdhoth). None while it is attached to nothing.
   */
  | { ref: 'host' }
  /**
   * The one copy of `code` in the game, in whatever zone: for a scenario's
   * unique cards ("the Parlor", "the Ghoul Priest"); none while the game holds
   * no copy or several, and the effect is skipped with `AbilityEffectSkipped`.
   */
  | { ref: 'onlyCopy'; code: CardCode }
  | EachEnemyRef
  | EachInZoneRef
  | EachInPlayRef
  /**
   * A set-aside copy of `code` (`setAsideCopy`): "the set-aside Lita Chantler", "1 set-aside copy
   * of Fire!". In an effect repeated for each investigator or card, each repetition takes the next
   * copy ("each investigator draws 1 set-aside copy of Mark of Elokoss"), as the repetitions
   * resolve together. None when no copy is left, so the command is left out: the card does as
   * much as it can.
   */
  | { ref: 'setAsideCopy'; code: CardCode }
  /**
   * One of the enemies or cards `among` names, which someone may have to pick (`Selector`): "the
   * nearest [[Cultist]] enemy", "a [[Central]] location", "the location with the most clues".
   */
  | Selector<EachEnemyRef | EachInZoneRef | EachInPlayRef>;

/**
 * Each enemy on the table its filter matches (`EachEnemyFilter`: "each unengaged [[Ghoul]]
 * enemy", "each enemy at your location", "each enemy engaged with you"): the command repeats
 * once per enemy, in card order. Unlike hunters, nobody picks the order: one enemy's step
 * towards a fixed location changes no other enemy's path.
 */
type EachEnemyRef = { ref: 'eachEnemy' } & EachEnemyFilter;

/**
 * Each card in the zone `zone` names, or in each of a list of zones, that its filter matches
 * (`CardFilter`): "each set-aside [[Cultist]] enemy", "6 unique [[Cultist]] enemies in the
 * victory display", "[[Elite]] enemies in the victory display and beneath this act"
 * (`cardsInZones`). The command repeats once per card, zone by zone in zone order, and none
 * when no card matches. With `top`, only the top `top` cards of each zone count: "the top 3
 * cards of the encounter deck", fewer when the zone holds fewer; `'cluesDiscovered'` is as many as
 * the discovery a `cluesDiscovered` window is about took ("an equal number of cards", Riverside
 * Temple), none in any other window.
 */
type EachInZoneRef = {
  ref: 'eachInZone';
  zone: Templated<Zone> | readonly Templated<Zone>[];
  top?: number | 'cluesDiscovered';
  /** At most this many in all, the first ones in zone order ("1 [per_investigator] copies"). */
  first?: ScaledValue;
} & CardFilter;

/**
 * Each card in play (`isInPlay`) its filter matches (`CardFilter`), in card order: "if the
 * Masked Hunter is in play". With `at`, only those at one of the locations it names
 * (`locationOfCard`: the location itself, a card placed there, and what an investigator there
 * is engaged with, controls or has in their threat area): "if Lita Chantler is at your location".
 * With `connectedTo`, only those at a location connecting to the one it names (`neighbours`):
 * "a connecting location"; none while it names none. With `orThere` too, the location it names
 * counts as well: "your location or a connecting location". With `empty`, only those at a location with
 * no investigators and no enemies (`isEmptyLocation`): "any empty location". With `investigators`,
 * only those at a location with that many investigators. With `holding`, only
 * those holding a number of tokens in range: "the number of locations with doom on them" (The
 * Doom of Eztli). With `beneathIt`, only those with a number of cards beneath them in range: "each
 * location in play with no encounter card underneath it" (Blood on the Altar's skull). With
 * `onCell`, only the location on that place of a map. With `controlled`, only those an investigator
 * controls, in a play area ("an investigator controls The Custodian"), or with `false` only those
 * no investigator controls ("if The Custodian is in play and not controlled by an investigator").
 * With `flooded`, only locations at a flood level (The Innsmouth Conspiracy).
 */
export type EachInPlayRef = {
  ref: 'eachInPlay';
  /**
   * Only the card that has the ability, and only while it fits the rest of the filter: "if there
   * are no investigators in this location" is `eachInPlay({ itself: true, investigators: { max: 0 } })`,
   * which names the card or nothing. A second copy in play is not named, as a filter by code would.
   */
  itself?: true;
  controlled?: boolean;
  at?: RelativeCard | readonly RelativeCard[];
  connectedTo?: RelativeCard;
  orThere?: true;
  empty?: true;
  /** Only those at a location with a number of investigators in range ("where there is at least 1 investigator"). */
  investigators?: StatRange;
  holding?: { token: TokenKind } & StatRange;
  beneathIt?: StatRange;
  /**
   * Meant for locations: only revealed (face-up) ones, or with `false` only unrevealed ones: "no clues remaining on each
   * of 'Ichtaca's destinations'" isn't met by an unrevealed one, which has yet to get its clues.
   */
  revealed?: boolean;
  /** Only ready ones: with `itself`, "if [this enemy] is ready" (`thisIsReady`). */
  ready?: true;
  /** Only those engaged with nobody: with `itself`, "if [this enemy] is unengaged". */
  unengaged?: true;
  /**
   * Only the location lying on this place of a map: "the location where the investigators began
   * at this depth level" (The Depths of Yoth, whose levels each start in the middle of the map).
   * None while the place is free, so a location the players moved away is no longer found there.
   */
  onCell?: { mapId: MapId; cell: GridCell };
  /**
   * Only locations at this flood level (`FloodedFilter`): "each flooded location" (`'any'`), "a
   * fully flooded location" (`'full'`). A card that isn't a location counts as unflooded. A level
   * exists only while the location is in play, so this belongs to the table, not to `CardFilter`.
   */
  flooded?: FloodedFilter;
  /**
   * Only cards with a number of keys on them in range (`keysOnCard`), with `key` only that key:
   * "each [[Sanctum]] location with a key on it" is `{ min: 1 }`, "the Vault of Riches with the
   * purple key" `{ key: 'purple', min: 1 }` (Into the Maelstrom). Keys an investigator controls are
   * on no card. A face-down key counts too, even for `key`: no card names a key that only ever lies
   * face down, and the Vault's purple key is placed by whoever controls it, so face up.
   */
  keys?: { key?: Key } & StatRange;
  /**
   * Only locations whose flood level "can be increased" (`canFloodHigher`): neither fully flooded
   * nor at their own highest (`CardStats.floodsAtMost`): the set A Light in the Fog's last agenda
   * checks for "If you cannot, proceed to (→R3)". `false` keeps only the locations whose flood
   * level can't be increased: "if the chosen location's flood level is not increased by this
   * effect" (Tidal Alignment) is that location counted before it rises.
   */
  floodable?: boolean;
  /**
   * Only locations with a number of barriers in range between them and the location `location`
   * names (`barriersBetween`, In Too Deep): "a connecting location with no barriers between it and
   * your location" is `{ location: yourLocation(), max: 0 }` with `connectedTo`. None while it
   * names none.
   */
  barriersToward?: { location: RelativeCard } & StatRange;
  /**
   * Only locations a number of connections in range away from the location `location` names
   * (`distance`): "a location up to 3 connections away" is `{ location: self(), min: 1, max: 3 }`
   * (Tomb of the Ancients). None while it names none.
   */
  connectionsFrom?: { location: RelativeCard } & StatRange;
  /**
   * Only the location one card step to `side` of the location `of` names on its map
   * (`cellBeside`): "the connecting location to the east" is `{ of: yourLocation(), side: 'right' }`
   * with `connectedTo`. With `awayFrom`, `side` is first turned away from that location
   * (`sideAwayFrom`), as `PutLocationsBeside.awayFrom` put it. None while it names none or has no
   * place on a map.
   */
  beside?: { of: RelativeCard; side: MapSide; awayFrom?: RelativeCard };
  /**
   * Only locations further to `side` of the location `of` names, in its row (left, right) or
   * column (above, below), at any distance (`locationsBeyond`): "each location to the east of
   * your location (on the same row)" is `{ of: yourLocation(), side: 'right' }`. None while it
   * names none or has no place on a map.
   */
  beyond?: { of: RelativeCard; side: MapSide };
  /**
   * Only locations card effects may place barriers next to, not Desolate Coastline
   * (`CardStats.refusesBarriers`); none at all when the `barriersToward` location refuses them,
   * as a barrier between the two would touch it.
   */
  takesBarriers?: true;
} & CardFilter;

/**
 * Each investigator still in the scenario, in player order; only those at `at` when given, at a
 * location `atLocationWith` matches ("Investigator at a [[Woods]] location"), named `name`
 * ("Daisy Walker", compared ignoring case with `Investigator.name`, a plain string too), the bearer of the weakness `bearerOf` names (its
 * `CardInstance.owner`; nobody for a card nobody owns), or holding a number of tokens (`holding`).
 */
export type EachInvestigatorRef = {
  ref: 'eachInvestigator';
  at?: RelativeCard;
  /** Only those at a location connecting to this one ("each investigator in each connecting location"). */
  connectedTo?: RelativeCard;
  /** Only those not at this location ("each investigator not at Miskatonic Quad"). */
  notAt?: RelativeCard;
  atLocationWith?: CardFilter;
  name?: string;
  bearerOf?: RelativeCard;
  /** Only those holding a number of `token`s in range ("each investigator with 2 or more clues"). */
  holding?: { token: TokenKind } & StatRange;
  /** Only the one the enemy it names is engaged with ("while engaged with an investigator …"). */
  engagedWith?: RelativeCard;
  /**
   * Only those whose `stat` (`investigatorMeasure`) is in range ("an investigator with remaining
   * sanity 4 or fewer", Screeching Byakhee).
   */
  measuring?: { stat: InvestigatorMeasure } & StatRange;
  /** Only the one in whose play area the card it names is ("while you control Lita Chantler"). */
  controlling?: RelativeCard;
  /**
   * Only those with a card in their threat area that the filter matches: "each investigator who
   * is poisoned" is one with a Poisoned weakness there (The Forgotten Age, Creeping Poison).
   */
  threatenedBy?: CardFilter;
  /** Only those no card forbids to spend clues (`clueSpenders`), who pay a group clue spend. */
  maySpendClues?: true;
  /**
   * Only those who carry this supply in the game's campaign log ("if an investigator at this
   * location has rope", The Forgotten Age); nobody in a standalone game (`suppliesUnknown`).
   */
  carrying?: SupplyId;
  /**
   * Only those at the same location as an enemy the filter matches, engaged with them or not:
   * "each investigator at the same location as a Brood of Yog-Sothoth" (Ruin and Destruction).
   */
  withEnemy?: CardFilter;
  /**
   * Only those in a vehicle (`true`) or in none (`false`), by The Innsmouth Conspiracy's Vehicles
   * rule (`Investigator.vehicle`): "each investigator in a vehicle" (Stowaway), "if you are not in
   * a vehicle" (Devil Reef's tablet).
   */
  inVehicle?: boolean;
  /**
   * Only those captured (`true`) or free (`false`, `Investigator.captured`): "an investigator who
   * is captured here" (Holding Cells).
   */
  captured?: boolean;
  /**
   * "Each other investigator": all but the one the window names (the drawer), as Arrows from the
   * Trees' "Each other investigator at an [[Ancient]] location must also resolve that effect".
   */
  others?: true;
  /**
   * Only the investigator the window names, or each of them in a window that names nobody: who
   * may resolve a "you" of an ability nobody set off, such as a location an act places
   * (`whoeverResolvesIt`). Nobody once the one it names has left the scenario.
   */
  resolving?: true;
};

/**
 * An investigator an ability names relative to its window: the one the
 * window names (the drawer), the lead investigator, or each investigator
 * still in the scenario, in player order (the lead first), which repeats the
 * command once per investigator.
 */
export type RelativeInvestigator =
  | { ref: 'windowInvestigator' }
  | { ref: 'lead' }
  | EachInvestigatorRef
  /** One of the investigators `among` names (`Selector`): "an investigator at this location". */
  | Selector<EachInvestigatorRef>;

/**
 * A reference that stands for one of several candidates: those `among` names, without the one
 * `except` names ("other than your location") and, with `attachable`, only the locations the card
 * with the ability may attach to (its `CardStats.limit`: "without a copy of Locked Door attached").
 * With `best`, only those that measure the most or the fewest (`PickMeasure`). With `openFor`,
 * for an effect that must move everyone at that location to one of these, those a card keeps
 * investigators out of (No Turning Back) are left out while another remains, then those a card
 * keeps an enemy there out of (Barricade) in the same way. The only candidate
 * is taken; of several, `chooser` picks one: the lead investigator for a tie the card leaves open
 * (Rules Reference, "Choices"), the investigator the window names (`you`) for a choice the card
 * gives them, or the driver of the vehicle the effect is for (`driver`: `thatCard` in a repetition,
 * else the card with the ability; `driverOf`) for "a connecting [[Road]] location of the driver's
 * choice" (Pedal to the Metal), the lead while the vehicle has none. The effect then becomes a decision with an option per candidate; none when there is
 * no candidate. With `random`, nobody chooses ("choose one of them at random"): the game picks with
 * its seeded RNG (`ResolveAtRandom`), `count` different ones when given ("place 1 breach on 3
 * different random locations"), each in turn.
 */
interface Selector<Among> {
  ref: 'pick';
  among: Among;
  except?: RelativeCard;
  attachable?: true;
  best?: { measure: PickMeasure; extreme: 'most' | 'fewest' };
  openFor?: RelativeCard;
  chooser: 'lead' | 'you' | 'random' | 'driver';
  /**
   * How many different candidates a `random` chooser picks; one when absent. A `Quantity` is
   * counted as the effect resolves: "put that many random set-aside Diverging Path locations into
   * play" (Return to Where Doom Awaits), none at 0.
   */
  count?: TokenAmount | Quantity;
}

/**
 * What a `Selector` ranks its candidates by:
 *
 * - `tokens`: the `token`s on each card.
 * - `distance`: the connections from the location of the investigator the window names to the
 *   candidate's location, the drawer's own location at 0, one with no path there an infinite
 *   number away, so it is the nearest or farthest only when no candidate has a path; between that
 *   and one at 0, "farthest" keeps both. Without that location every candidate is as near as any
 *   other, so the players choose among them all. With `from: 'self'` it counts from the location
 *   of the card with the ability instead (`selfLocation`): "toward Rivertown or Main Path" on an
 *   enemy heads for the one nearer to it. With `from: 'investigators'` it counts to the nearest
 *   active investigator (RR "Farthest from all investigators": the candidate whose shortest
 *   distance to any investigator is the highest is farthest from them all).
 * - `enemies`: the enemies `of` matches at a location, engaged ones at their investigator's: "the
 *   location with the most [[Cultist]] enemies".
 * - `stat`: an investigator's counter, remaining health or sanity, or skill with its lasting
 *   boosts (`InvestigatorMeasure`): "Highest [combat]", "Most clues".
 * - `distanceToOther`: the connections from an investigator's location to the nearest enemy `of`
 *   names other than the card with the ability, infinite with none or no path: "Nearest to
 *   another [[Cultist]] enemy".
 * - `distanceTo`: the connections from the candidate's location (an investigator's, or a card's)
 *   to the location of the card `card` names, infinite when either has none or there is no path:
 *   "the investigator nearest to the Town Hall". The card itself may be out of play, as a defeated
 *   Maria DeSilva is, which leaves every candidate as near as any other.
 * - `column`: the column of the candidate location's cell in its map's book layout
 *   (`GridCell`), for a card that goes by where a location lies on the table: "the leftmost
 *   location" is the one with the fewest (The Essex County Express). One without a cell counts as
 *   farthest right (our reading: no rule covers a location off the table's layout).
 * - `enemyValue`: an enemy's fight or evade (`effectiveValue`), wherever the enemy is: "the enemy
 *   that is in pursuit with the highest evade value" (The Depths of Yoth). Only cards in play
 *   modify it (RR "Ability"), so an enemy out of play counts its printed value.
 */
export type PickMeasure =
  | { kind: 'tokens'; token: TokenKind }
  | { kind: 'enemyValue'; value: 'fight' | 'evade' }
  | { kind: 'enemies'; of: EnemyFilter }
  | { kind: 'column' }
  | { kind: 'distance'; from?: 'self' | 'investigators' }
  | { kind: 'stat'; stat: InvestigatorMeasure }
  | { kind: 'distanceToOther'; of: EachEnemyRef }
  | { kind: 'distanceTo'; card: RelativeCard };

/** What a `stat` measure reads from an investigator. */
export type InvestigatorMeasure =
  TokenKind | 'remainingHealth' | 'remainingSanity' | 'remainingActions' | SkillName;

/**
 * Which locations in play `locationWith` picks among: those its print matches (`CardFilter`, "a
 * [[Central]] location"), and with `connected` only those connecting to your location ("move to a
 * connecting location").
 */
export interface LocationFilter extends CardFilter {
  connected?: true;
}

/**
 * Which enemies an `eachEnemy` reference names: those with `trait` and without `withoutTrait`,
 * only the unengaged ones with `unengaged`, only those at one of the locations `at` names
 * (engaged ones are at their investigator's location), and only those engaged with `engagedWith`
 * (none when it names nobody). A single `at` location out of play skips the effect, as any
 * missing `onlyCopy` does; one of a list does not, so "each [[Ghoul]] enemy in the Hallway or
 * Parlor" still finds the ghouls in the one that is there. With `except`, not that one: "each other
 * [[Cultist]] enemy at its location" is `{ at: thisLocation(), except: self() }`. With `itself`, only
 * the enemy with the ability: "if Scholar from Yith is ready and engaged with you" is
 * `{ itself: true, ready: true, engagedWith: you() }`.
 */
export interface EachEnemyFilter extends EnemyFilter {
  at?: RelativeCard | readonly RelativeCard[];
  engagedWith?: RelativeInvestigator;
  except?: RelativeCard;
  itself?: true;
}

/**
 * `T` with every instance and investigator ID replaced by a relative
 * reference, recursively. Card data is shared by every copy of a card, so it
 * can name no instance; `resolveEffect` fills the IDs in when the ability
 * fires. Every other string, such as a map ID or a scenario deck's name, stays as it is: a
 * scenario's maps and decks are fixed by its setup, so card data may name one. Lists are templated item by item (the
 * outcomes of a `skillTest`). A command's `source` stays as it is: `resolveEffect` stamps it with
 * the card whose ability resolves, so the card data never names it, and an `AbilityRepeat`'s
 * `repeatCount` and an `AbilityDividedWounds`' `total` are read as they are when the ability
 * resolves.
 */
export type Templated<T> = T extends InstanceId
  ? RelativeCard
  : T extends InvestigatorId
    ? RelativeInvestigator
    : T extends string
      ? T
      : T extends object
        ? { [K in keyof T]: K extends 'source' | 'repeatCount' | 'total' ? T[K] : Templated<T[K]> }
        : T;

/**
 * The commands card data may use: every command of the engine that encounter
 * cards print, whether or not a scenario uses it yet, so card data of a new
 * campaign starts from one vocabulary (ME.1). Setup, corrections and phase
 * flow (`StartScenario`, `ManualAdjust`, `NextPhase`, …) never join, as no
 * card performs them.
 */
export type AbilityCommand =
  | Exclude<PlayerCardCommand, PlayCard>
  | Extract<
      Command,
      {
        type:
          | 'AdjustInvestigator'
          | 'AdjustActions'
          | 'RestrictInvestigator'
          | 'Modify'
          | 'EndTurn'
          | 'DiscoverClues'
          | 'GainResources'
          | 'RecordCampaignStory'
          | 'RecordSupply'
          | 'CrossOffSupply'
          | 'SufferTrauma'
          | 'TakeDamageAndHorror'
          | 'CheckDoomThreshold'
          | 'MoveTokens'
          | 'SpendCluesAsGroup'
          | 'ChangeChaosBag'
          | 'MoveCard'
          | 'RevealLocation'
          | 'FlipCard'
          | 'SwapCard'
          | 'SpawnEnemy'
          | 'DefeatEnemy'
          | 'MoveEnemy'
          | 'DisengageEnemy'
          | 'EnemyAttacks'
          | 'EvadeEnemy'
          | 'EngageEnemy'
          | 'EngageReadyEnemies'
          | 'ReadyCard'
          | 'ExhaustCard'
          | 'ChangeFloodLevel'
          | 'RaiseBottommostFloods'
          | 'ChangeBarriers'
          | 'EnterVehicle'
          | 'LeaveVehicle'
          | 'CaptureInvestigator'
          | 'FreeInvestigator'
          | 'MarkCard'
          | 'AddReminder'
          | 'ResolveHauntedAbilities'
          | 'RetreatEnemy'
          | 'GainSurge'
          | 'UseAbility'
          | 'MoveInvestigator'
          | 'AddMap'
          | 'PutLocationIntoPlay'
          | 'FinishExploration'
          | 'PutLocationsBeside'
          | 'PutColumnAhead'
          | 'SetAsideRoadBehind'
          | 'LayLocationsInLine'
          | 'AddConnection'
          | 'ConnectUntil'
          | 'RemoveConnection'
          | 'RemoveLocation'
          | 'BecomeActAndAgenda'
          | 'ReplaceStageDeck'
          | 'OpenStageDeck'
          | 'SkipToStage'
          | 'ResetDeck'
          | 'FlipBackOver'
          | 'ShuffleEncounterDiscard'
          | 'ShuffleEncounterDeck'
          | 'ShuffleScenarioDeck'
          | 'DiscardEncounterCardsUntil'
          | 'MoveKey'
          | 'ResolveIncursion'
          | 'ResolveRevelationOf'
          | 'ChangeScenarioCounter'
          | 'DrawCard'
          | 'Explore'
          | 'PlaceDoomEvenly'
          | 'DrawFromCosmos'
          | 'CoverLocation'
          | 'UncoverLocation'
          | 'DefeatInvestigator'
          | 'Resign'
          | 'EndScenario';
      }
    >
  | AbilityAdvance
  | AbilityInvestigate
  | AbilityTest
  | AbilityDrawTogether
  | AbilityForEachPoint
  | AbilityByMargin
  | AbilityChoice
  | AbilityRepeat
  | AbilityAmountPer
  | AbilityOnChosen
  | AbilityDividedWounds;

/**
 * `Advance` as card data writes it: `by` can only be the investigator the window names
 * (`advanceActByYou`), whom the advance keeps even once they have left the scenario.
 */
type AbilityAdvance = Omit<Advance, 'by'> & {
  by?: Extract<RelativeInvestigator, { ref: 'windowInvestigator' }>;
};

/**
 * `Investigate` as card data writes it (`investigateInstead`): what a pass does instead of
 * discovering clues are ability commands too, each resolving after the answer like a test's
 * outcomes.
 */
type AbilityInvestigate = Omit<Investigate, 'instead'> & {
  instead?: readonly AbilityCommand[];
};

/**
 * `TakeDividedWounds` as card data writes it (`takeDividedWounds`): its total may be an X read
 * from the table as the ability resolves ("X is the total amount of doom and breaches on your
 * location"), after the effects before it, as an `AbilityRepeat`'s count is.
 */
type AbilityDividedWounds = Omit<TakeDividedWounds, 'total'> & { total: number | TokenX };

/**
 * "Place 1 resource on this card for each act remaining in the act deck" (Vault of Earthly
 * Demise): `commands` once for each of `repeatCount`, counted as the ability resolves (`forEachCard`).
 * Only card data has it: the ability expands it into that many copies of its commands.
 */
interface AbilityRepeat {
  type: 'Repeat';
  repeatCount: TokenX;
  commands: readonly AbilityCommand[];
}

/**
 * "Take 1 horror for each clue on that location" (Nexus of N'kai), "discover all of the clues on
 * Pnakotus and draw that many cards": `effects`, each with its amount multiplied by `per`
 * (`amountForEach`). `per` is counted once as the ability resolves, before any of the effects
 * changes it; nothing happens at a count of 0. An `AbilityRepeat` would deal, discover and draw
 * each point by itself. `plus` is what the count starts at instead of 0, for an amount the card
 * raises: "take 1 damage and 1 horror …, +1 damage and +1 horror for each act deck completed"
 * (`amountOnceAndForEach`). Only card data has it.
 */
interface AbilityAmountPer {
  type: 'AmountPer';
  per: TokenX;
  plus?: number;
  effects: readonly Extract<AbilityCommand, { readonly type: MultipliedType }>[];
}

/** The commands with an amount an `AbilityAmountPer` can multiply. */
type MultipliedType = 'TakeDamageAndHorror' | 'DiscoverClues' | 'DrawCards';

/** One of an `AbilityAmountPer`'s effects as card data writes it, its references still templated. */
export type MultipliedEffect = Extract<AbilityEffect, { readonly type: MultipliedType }>;

/**
 * "Choose a location where there is at least 1 investigator. Place 1 doom on that location. Each
 * investigator at the chosen location takes 1 horror." (Ill Omen): one card `pick` names, chosen
 * once, then `commands` for it, each naming it as `thatCard()` (`onChosen`). A `pick` in a single
 * effect would ask again for every effect; this asks once. An investigator `pick` names becomes
 * the "you" of `commands` instead, so a `skillTest` is theirs (Crossing the Threshold). Only card data has it: each option of
 * the choice resolves the commands in turn, after the answer.
 */
interface AbilityOnChosen {
  type: 'OnChosen';
  pick: PickedRef;
  commands: readonly AbilityEffect[];
}

/**
 * `TestSkill` with outcomes that are ability commands too, so a test in card
 * data can only lead to what card data may do. The outcomes stay templated
 * until the answer: each resolves in its own turn then (`ResolveEffect`), so
 * it sees what the effects before it did, an `each…` reference in one
 * repeats only that effect, and one that names nobody is dropped alone.
 */
export type AbilityTest = Omit<TestSkill, 'test' | 'onPass' | 'onFail'> & {
  test: AbilitySkillTest;
  onPass: readonly AbilityCommand[];
  onFail: readonly AbilityCommand[];
};

/**
 * `SkillTest` as card data writes it: its difficulty may be a count the decider enters as they
 * pick the test in a choice (`skillTestOfEither` with an `AskedCount`), which their answer fills
 * in (`AnsweredAmount`) before the test is asked.
 */
export type AbilitySkillTest = Omit<SkillTest, 'difficulty'> & {
  difficulty: number | AnsweredAmount;
};

/**
 * A count the app does not track, entered by the decider of a choice as they pick an option
 * (`DecisionOption.amounts`), within `range`: "X is the number of cards in your hand"
 * (`cardsInYourHand`).
 */
export interface AskedCount {
  ask: NamedAmount;
  range: AmountRange;
}

/**
 * "X, where X is the number of cards in your hand": the players' hands are not modelled, so the
 * drawer says how many cards they hold, after committing to the test: committed cards leave the
 * hand before the difficulty is checked (ST.6). Five is the opening hand, a default the stepper
 * starts from.
 */
export const cardsInYourHand: AskedCount = { ask: 'cardsInHand', range: { default: 5, min: 0 } };

/**
 * `DrawEncounterCards` as card data writes it (`drawTopEncounterCards`): a count from the top of
 * the deck, and its "Then" effects ability commands too.
 */
type AbilityDrawTogether = {
  type: 'DrawEncounterCards';
  investigatorId: InvestigatorId;
  count: number;
  then?: readonly AbilityCommand[];
};

/** `ForEachPoint` as card data writes it (`forEachPoint`), its commands ability commands too. */
export type AbilityForEachPoint = Omit<ForEachPoint, 'commands'> & {
  commands: readonly AbilityCommand[];
};

/** `ByMargin` as card data writes it (`byMargin`), its tiers' commands ability commands too. */
export type AbilityByMargin = Omit<ByMargin, 'tiers'> & {
  tiers: readonly (Omit<MarginTier, 'commands'> & { commands: readonly AbilityCommand[] })[];
};

/**
 * `RequestDecision` as card data writes it: a choice ("the lead investigator
 * must decide") whose options lead only to what card data may do. It has no
 * `subject`: a decision about an agenda or act would be dropped as the card
 * advances, which is exactly when its reverse side asks. Its lists stay
 * mutable so that it is a `RequestDecision`. Unlike a test's outcomes, its
 * options resolve as the choice is raised, so they can be dry-run
 * (`withResolvableOptions`); the whole choice is dropped when a reference in
 * one option names nobody (`resolveRefs`).
 */
export interface AbilityChoice {
  type: 'RequestDecision';
  decision: Pick<Decision, 'id' | 'prompt' | 'decider' | 'subject'> & {
    kind: 'chooseOption';
    options: AbilityOption[];
  };
  /** An open copy of the question covers this ask too (`askedOnce`). */
  unlessOpen?: true;
}

/**
 * One answer of an `AbilityChoice`: an option whose commands are ability commands, with the counts
 * the decider enters as they pick it (`AskedCount`).
 */
export type AbilityOption = Pick<DecisionOption, 'id' | 'label' | 'amounts' | 'splitsClues'> & {
  commands: AbilityCommand[];
  /** The option is offered only while this holds as the choice is raised (`ChoiceOption.when`). */
  when?: AbilityCondition;
};

/**
 * One step of what an ability does: an allowed command written with
 * relative references instead of IDs ("Revelation – Take 1 horror" is
 * `TakeDamageAndHorror` on `{ ref: 'windowInvestigator' }`). Reusing the
 * command types keeps one vocabulary: a new kind of effect is a command
 * added to `AbilityCommand`, not a new effect type.
 */
export type AbilityEffect = Templated<AbilityCommand>;

/**
 * How the investigators left the game, as an objective or a resolution asks it: at least one of
 * them `resigned` or was `defeated`, or with `each` all of them ("if each investigator was
 * defeated"). The Doom of Eztli reads its Investigator Defeat section when anyone was defeated.
 */
export interface LeftCondition {
  readonly kind: 'left';
  readonly status: Exclude<InvestigatorStatus, 'active'>;
  readonly each?: true;
}

/**
 * What must hold when the window opens for an ability to fire ("If it is act 3, …"), for a card
 * action to be offered and taken ("During your turn:", `CardAction.condition`, read in the
 * action's window), or for a resolution step to apply (`ResolutionStep` `when`, read on the
 * ended game outside any window: "if the Ghoul Priest is in the victory display"). An ability
 * checks it once, as its window opens; the effects then resolve whatever they change. Three
 * shapes cover most conditions cards print, each over the references effects use: which card is
 * current, how many things a reference names, and a value on the table; then the phase or turn
 * the game is in, and `allOf`/`anyOf`/`not` to combine them. A new condition is usually a new
 * reference or `Quantity`, not a new kind.
 */
export type AbilityCondition =
  /** The current act or agenda (`deck`) is one of `codes` ("If it is act 3", "if it is agenda 2"). */
  | { kind: 'currentCard'; deck: 'act' | 'agenda'; codes: readonly CardCode[] }
  /**
   * The current act or agenda (`deck`) is at one of `stages` (`CardStage.number`), whichever of a
   * stage's versions it is ("if the current agenda is not agenda 1", with `not`).
   */
  | { kind: 'currentStage'; deck: 'act' | 'agenda'; stages: readonly number[] }
  /**
   * The number of things `of` names as the window opens is within the range: the cards or
   * investigators of an `each…` reference, counted as an effect on each of them would repeat
   * ("if there are no [[Cultist]] enemies in play", "if no enemy is engaged with you", "6 unique
   * [[Cultist]] enemies in the victory display"), or the candidates of a picked reference ("if
   * there is no such location", Locked Door). A reference that names nothing, such as
   * `windowLocation` in a window without one, counts none.
   */
  | ({ kind: 'countOf'; of: RepeatedRef | PickedRef } & StatRange)
  /** `value` is within the range ("if you have no clues", "2 clues per investigator on this act"). */
  | ({ kind: 'valueOf'; value: Quantity } & StatRange)
  /**
   * `value` is at least `than`, each summed over what it names ("whichever you have more of",
   * Ashen Rebirth); fails when either names nothing.
   */
  | { kind: 'atLeast'; value: Quantity; than: Quantity }
  /** The game is in `phase` ("after Hellhound attacks you during the enemy phase"). */
  | { kind: 'phase'; phase: Phase }
  /**
   * The game is played in Campaign Mode, so it keeps a campaign log; a standalone game is not
   * ("If the current depth level is 5+ and you are playing in Campaign Mode", Journey to the Nexus).
   */
  | { kind: 'campaignMode' }
  /**
   * The game can't tell what the investigators carry: a standalone game whose guide leaves their
   * supplies to them (`GameMeta.withoutSupplies` unset), so a card that checks them asks.
   */
  | { kind: 'suppliesUnknown' }
  /**
   * The test that opened the window (`succeeded`, or `tested` with a pass) succeeded by at least
   * `min` ("by 2 or more", Margaret Liu) and at most `max` ("do not succeed by at least 2", Grand
   * Chamber). It counts only with a margin the players confirm, which the test then asks for
   * (`passMarginMatters`).
   */
  | { kind: 'margin'; min?: number; max?: number }
  /**
   * The placement that opened the window (`tokensPlaced` on the card itself) put the `nth` token
   * of its kind on the card: "after the third doom is placed on this agenda" (Fury That Shakes
   * the Earth). It holds when the card held fewer than `nth` before and holds `nth` or more now,
   * so 2 tokens placed at once on 2 place the third, a fourth placed later does not, and tokens
   * removed and placed again place it again.
   */
  | { kind: 'placedNth'; nth: number }
  /**
   * The test that opened the window (`tested`) revealed at least one of `tokens` ("after you
   * reveal a [skull], [cultist], [tablet] or [auto_fail] symbol", Bathroom). Holds only for
   * tokens the app drew (`SkillTestResolved.revealed`): tokens drawn from a real bag are left to
   * the players.
   */
  | { kind: 'revealedToken'; tokens: readonly ChaosToken[] }
  /**
   * `key` is still set aside, out of play ("Take control of the set-aside green key", Altar to
   * Dagon): once anyone holds it or it lies on a card, the effect has nothing to take.
   */
  | { kind: 'keySetAside'; key: Key }
  /**
   * The card with the ability was drawn from the scenario deck `deck` and is still resolving
   * (`CardInstance.drawnFrom`): "you cannot choose this option if Unknowable Past was drawn from the
   * exploration deck", with `not`.
   */
  | { kind: 'drawnFrom'; deck: ScenarioDeck }
  /**
   * The investigator the window names ("you") drives the card with the ability, a vehicle
   * (`driverOf`): "If you are this vehicle's driver" (Horror in High Gear's cars).
   */
  | { kind: 'youDrive' }
  /**
   * An investigator's turn is in progress: anyone's ("during any investigator's turn", the act's
   * group clue spend), or with `of` that of the investigator it names ("during your turn").
   */
  | { kind: 'turn'; of?: RelativeInvestigator }
  /** Each of `conditions` holds ("during your turn, if there are exactly 1 or 2 investigators"). */
  | { kind: 'allOf'; conditions: readonly AbilityCondition[] }
  /** At least one of `conditions` holds. */
  | { kind: 'anyOf'; conditions: readonly AbilityCondition[] }
  /**
   * At least `count` of `conditions` hold: "If three of the following are true, you must advance"
   * (Restricted Access).
   */
  | { kind: 'atLeastOf'; count: number; conditions: readonly AbilityCondition[] }
  /** `condition` does not hold. */
  | { kind: 'not'; condition: AbilityCondition }
  /**
   * How the investigators who left the scenario left it (`LeftCondition`): at least one, or with
   * `each` all of them, resigned or were defeated ("each undefeated investigator has resigned",
   * with no one still in; "if each investigator was defeated", in a resolution).
   */
  | LeftCondition
  /**
   * What the game's copy of the campaign log answers, as setup and interludes ask it ("if the
   * Ghoul Priest is still alive"); a standalone game answers as an empty log. Or the game's
   * difficulty ("2 instead if playing on Hard or Expert difficulty"), or whether a team member
   * has earned a story card (`earnedCard`: "if Alejandro Vela is not already part of an
   * investigator's deck", Threads of Fate's resolution) or carries a supply (`supply`: "if any
   * investigator has sticky goop", Return to The Depths of Yoth's resolution, whether or not they
   * are still in the game: a check during play names who checks, `EachInvestigatorRef.carrying`), or whether the campaign has completed a
   * scenario (`played`: "If the players have completed The House Always Wins, advance directly to
   * agenda 2b", Extracurricular Activity). The other `LogCondition`, `players`,
   * stays out: during play eliminated investigators no longer count (Rules Reference,
   * "Elimination"), which `countOf(eachInvestigator())` already answers.
   */
  | Extract<LogCondition, { kind: 'story' | 'difficulty' | 'earnedCard' | 'supply' | 'played' }>;

/**
 * A symbol chaos token's value the scenario reference card has the table decide
 * (`SymbolTokenEffect.counted`), read as the test resolves (`countedTokenValue`):
 * - `minusX`: "-X", X being `x` (`TokenX`) `times` over, plus `plus` ("X is twice the number of
 *   clues you control", "X is 1 more than the current act's number"), then held within `min` and
 *   `max` ("X is the number of locations in play (max 5)", "(min 3)");
 * - `when`: `then` while `condition` holds, else `otherwise` ("-2. -4 instead if you are at a
 *   [[Ritual Site]]").
 */
export type CountedToken =
  | { kind: 'minusX'; x: TokenX; times?: number; plus?: number; min?: number; max?: number }
  | { kind: 'when'; condition: AbilityCondition; then: number; otherwise: number };

/**
 * The X of a "-X" token:
 * - `count`: how many things `of` names ("the number of [[Ghoul]] enemies at your location");
 * - `sum` / `highest`: the total or the largest of the values `of` reads ("the number of clues
 *   you control", "the highest number of doom on a [[Cultist]] enemy");
 * - `doomInPlay`: the total doom in play, as the agenda counts it;
 * - `actNumber` / `agendaNumber`: the current act's or agenda's number;
 * - `sealedOnYou`: how many `token`s are sealed on the investigator taking the test ("X is 1
 *   more than the number of [blood] tokens sealed on your investigator", Blood Money);
 * - `vengeance`: the vengeance points in the victory display (The Forgotten Age);
 * - `total`: the Xs of `of` added up, for an X that counts things of different kinds ("X is the
 *   total amount of doom and breaches on your location", In the Clutches of Chaos);
 * - `least`: the smallest of the Xs of `of`, for an effect that does as much as it can ("spend
 *   those clues" once a card took some of them, Return to Where Doom Awaits' Base of the Hill).
 */
export type TokenX =
  | { kind: 'count'; of: RepeatedRef }
  | { kind: 'sum' | 'highest'; of: Quantity }
  | { kind: 'doomInPlay' }
  | { kind: 'actNumber' | 'agendaNumber' }
  | { kind: 'sealedOnYou'; token: ChaosToken }
  | { kind: 'vengeance' }
  | { kind: 'total'; of: readonly TokenX[] }
  | { kind: 'least'; of: readonly TokenX[] };

/**
 * A number on the table a `valueOf` condition reads:
 * - `stat`: what each investigator `who` names has of `stat` (`investigatorMeasure`: a counter,
 *   remaining health, sanity or actions, or a skill); every one of them must be within
 *   the range, and none named (a window without an investigator) fails.
 * - `tokens`: the tokens of `token` on each card `on` names, likewise.
 * - `discoverableClues`: the clues a card effect can have the investigator the window names
 *   discover at each location `at` names (`discoverableClues`), 0 without one: "[action] Place 1
 *   doom on an enemy: Discover 2 clues at this location" can't be initiated where it is 0.
 * - `groupClues`: the clues the investigators at the only copy of `location` who may spend them
 *   (`clueSpendersAt`) hold between them, so they can pay a `spendCluesAsGroup` there (The
 *   Barrier), or at the locations `locationWith` matches (Exploring the Rainforest); without
 *   either, all of them anywhere ("Where There's Smoke…").
 * - `counter`: the count of the scenario card's counter `name` (`GameState.counters`), 0 while
 *   the game keeps none ("X is the current depth level", The Depths of Yoth).
 * - `vengeance`: the vengeance points in the victory display (`vengeanceInDisplay`): "+1
 *   difficulty for each vengeance point in the victory display" (Curse of Yig).
 * - `enemyValue`: the fight, evade or damage of each enemy `of` names, with its modifiers
 *   (`effectiveValue`): "test [willpower] (X), where X is that enemy's fight value" (Shadowed).
 * - `actDecks`: the act decks still in play, those holding a card (`actDecksInPlay`): "if there
 *   are only 2 act decks in play" (Threads of Fate, whose acts run in three decks side by side).
 * - `cards`: how many cards `of` names ("for each act deck the investigators have completed", whose
 *   act 3 has left the game).
 * - `drawnThisRound`: the cards `filter` matches that each investigator `who` names drew from an
 *   encounter deck this round (its top, or a card searched out of it) (`GameMeta.encounterDraws`), the one just drawn included:
 *   "the first treachery you draw from the encounter deck each round" is at most 1.
 * - `drawnThisPhase`: the cards `filter` matches that anyone drew from an encounter deck in the
 *   current phase (`EncounterDraw.phase`), the one just drawn included: "if this is not the first
 *   copy of Terror from Beyond drawn this phase" is at least 2.
 * - `remembered`: how many of `facts`, the i18n keys of "Remember that …" effects, the table
 *   remembers (`isRemembered`): "If an investigator has 'interviewed a subject'" is at least 1
 *   (Cruel Interrogations).
 * - `keys`: the keys each investigator `who` names controls (`keysControlledBy`), only `key` when
 *   given: "if you control the yellow key" is at least 1 (Bone-Ridden Pit), "if you do not
 *   control a key" at most 0 (Fish Graveyard). With `together`, one number for all of them:
 *   "if investigators at Altar to Dagon control the blue key" (The Pit of Despair).
 * - `spentKeys`: the keys spent onto the scenario reference card (`spentKeys`): "[skull]: -1 for
 *   each key on this card" (The Lair of Dagon).
 * - `chaosTokens`: the copies of `token` in the chaos bag or sealed on cards
 *   (`copiesInBagOrSealed`): "if there are at least 3 [tablet] tokens in the chaos bag or sealed on
 *   cards in play" (Pnakotus).
 * - `carried`: the `token`s the enemy the window is about carried as it was defeated
 *   (`EnemyDefeated.carried`), which went back to the pool as it left play: "If you defeat a
 *   [[Suspect]] enemy …: Take control of each clue on that enemy" (The Vanishing of Elina
 *   Harper's agendas); 0 in any other window.
 * - `discovered`: the clues the discovery a `cluesDiscovered` window is about took
 *   (`CluesDiscovered.amount`): "After you discover 1 or more clues from Base of the Hill: Spend
 *   those clues and put that many random set-aside Diverging Path locations into play" (Return to
 *   Where Doom Awaits); 0 in any other window.
 * - `barriers`: the barriers between each location `around` names and all its connecting
 *   locations (`barrierCountAround`): "X is the number of barriers between your location and all
 *   connecting locations" (In Too Deep's elder thing).
 */
export type Quantity =
  | { kind: 'stat'; stat: InvestigatorMeasure; who: RelativeInvestigator }
  | { kind: 'tokens'; token: TokenKind; on: RelativeCard }
  | { kind: 'discoverableClues'; at: RelativeCard }
  | { kind: 'groupClues'; location?: CardCode; locationWith?: never }
  | { kind: 'groupClues'; location?: never; locationWith: CardFilter }
  | { kind: 'counter'; name: CounterName }
  | { kind: 'vengeance' }
  | { kind: 'enemyValue'; value: 'fight' | 'evade' | 'damage'; of: RelativeCard }
  | { kind: 'actDecks' }
  | { kind: 'cards'; of: Extract<RepeatedRef, RelativeCard> }
  | { kind: 'drawnThisRound'; who: RelativeInvestigator; filter: CardFilter }
  | { kind: 'drawnThisPhase'; filter: CardFilter }
  | { kind: 'remembered'; facts: readonly string[] }
  | { kind: 'keys'; who: RelativeInvestigator; key?: Key; together?: true }
  | { kind: 'spentKeys' }
  | { kind: 'chaosTokens'; token: ChaosToken }
  | { kind: 'carried'; token: TokenKind }
  | { kind: 'discovered' }
  | { kind: 'barriers'; around: RelativeCard }
  | { kind: 'floodLevel'; who: RelativeInvestigator };

/**
 * What the table adds to a card's skill test difficulty (`TestSkill.difficultyChanges`):
 * - `per`: `by` for each point of `quantity`, summed over everyone it names ("+1 difficulty for
 *   each damage on you", Eager for Death);
 * - `when`: `by` if `condition` holds ("+2 difficulty if you control 2 or more clues", Red
 *   Herring).
 */
export type DifficultyChange =
  { per: Quantity; by: number } | { when: AbilityCondition; by: number };

/**
 * Bounds on a value, both included, each a number or one per investigator ("2 clues per
 * investigator"); at least one is given, so the range always says something.
 */
export type StatRange =
  { min: TokenAmount; max?: TokenAmount } | { min?: TokenAmount; max: TokenAmount };

/** Whether `value` lies within `range`, its bounds scaled for `playerCount` investigators. */
export function inRange(value: number, range: StatRange, playerCount: number): boolean {
  const min = range.min === undefined ? 0 : resolveAmount(range.min, playerCount);
  const max = range.max === undefined ? Infinity : resolveAmount(range.max, playerCount);
  return value >= min && value <= max;
}

/**
 * A forced card ability: what it does when its window opens, if its
 * `condition` holds. Card data holds a list of them (`CardStats.abilities`);
 * several abilities of one card in one window resolve in the order they are
 * listed, so two abilities with conditions that exclude each other read as
 * the "If … Otherwise …" of a card.
 */
export interface Ability {
  window: TimingWindow;
  condition?: AbilityCondition;
  /**
   * The effects resolve once for each investigator or card the reference names as the window
   * opens, like the condition, and not at all when it names none (`repetitionsOf`). Each
   * repetition binds what it is for: an investigator becomes the window's (`windowInvestigator`),
   * so `skillTest` and `you()` refer to them ("Each investigator must test [willpower] (4)",
   * `forEachInvestigator`); a card becomes `thatCard()` ("For each [[Ghoul]] enemy in the Hallway or
   * Parlor", `forEachEnemy`; "for each enemy, place 1 doom on it").
   */
  forEach?: RepeatedRef;
  /**
   * "[reaction] After you discover 1 or more clues at this location: Gain 1 resource." The players
   * choose to trigger it (`reaction`): as its window opens, the investigator it names is asked to
   * use it or pass. Without this and `objective`, the ability is forced.
   */
  reaction?: true;
  /**
   * "Objective - At the end of the round, investigators may …": an objective the players may use
   * (`objective`). Its question waits for the forced abilities of the same window, as a reaction's
   * does.
   */
  objective?: true;
  /**
   * "(Limit once per round.)", "Forced – The first time … each round": how often the ability may
   * fire, checked as its window opens (`abilityWithinLimit`). A use up to the limit is neither
   * offered nor fired; a fired one is recorded by `UseAbility`. A limit without `group` counts the
   * uses of each investigator the window names apart, so a card's "the first time an investigator
   * … each round" is a group limit.
   */
  limit?: UsageLimit;
  effects: readonly AbilityEffect[];
}

/** A reference that stands for one of several candidates, which someone may have to pick (`Selector`). */
export type PickedRef = Extract<RelativeCard | RelativeInvestigator, { ref: 'pick' }>;

/** A reference that repeats the command, as `eachInvestigator` does. */
export type RepeatedRef = Extract<RelativeCard | RelativeInvestigator, { ref: `each${string}` }>;
