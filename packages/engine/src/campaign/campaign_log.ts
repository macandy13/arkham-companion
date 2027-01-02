import { assertNever, shallowEqual } from '@arkham/util';
import {
  type CardCode,
  campaignDefinitionId,
  campaignId,
  type CampaignDefinitionId,
  type CampaignId,
  type InterludeId,
  type InvestigatorCode,
  type ResolutionId,
  type ScenarioId,
  type SupplyId,
} from '../ids';
import { CommandRejected } from '../rejection';
import type { ChaosToken, Difficulty } from '../state';
import type { VictoryPointCard } from '../victory';
import type { RecordStory } from './campaign_commands';
import type { LogSheet } from './campaign_definition';

/**
 * What became of an investigator over the campaign. A single field rather
 * than separate killed/insane flags, so an investigator can never be both.
 * `killed`, `insane` and `devoured` (the 2026 Core Set's third way out) are permanent in play
 * (only an `AdjustCampaign` correction undoes them): such an investigator cannot gain XP or
 * trauma and must be replaced (`ReplaceInvestigator`) before the next scenario, or their player
 * leaves (`LeaveCampaign`).
 */
export type InvestigatorFate = 'alive' | 'killed' | 'insane' | 'devoured';

/** The two kinds of trauma (Rules Reference, "Trauma"). */
export type TraumaKind = 'physical' | 'mental';

/** The two XP totals the campaign log keeps per investigator. */
export type XpAccount = 'earned' | 'spent';

/**
 * Where the experience a resolution awarded came from (`AwardXp.from`, kept on `XpChanged`), so the
 * log's history can show how the victory display became experience: the resolution's printed
 * amount ("2 bonus experience"), each card of the victory display with its victory points, and the
 * cards a step counts one each for ("1 bonus experience for each enemy beneath the act",
 * `perCardIn`). Kept whenever the step counts the table, even when it found nothing there, so the
 * resolution dialog can show the sum; left out where the step awards a printed amount only.
 */
export interface XpEarnedFrom {
  readonly printed: number;
  /** Absent when the step doesn't count the victory display, empty when it found nothing there. */
  readonly victory?: readonly VictoryPointCard[];
  readonly perCard: number;
}

/**
 * One investigator's line in the campaign log, identified by the ArkhamDB
 * code of the investigator card (a campaign never has two copies of one
 * investigator). Unlike the game's `Investigator`, it survives every
 * scenario. `name`, `health` and `sanity` are the printed values, copied in
 * so the log reads and checks itself without a `CardDb`: trauma reaching
 * health or sanity kills the investigator or drives them insane.
 */
export interface CampaignInvestigator {
  /** ArkhamDB code of the investigator card. */
  readonly code: InvestigatorCode;
  /** Printed name, as written on the paper campaign log. */
  readonly name: string;
  readonly health: number;
  readonly sanity: number;
  readonly physicalTrauma: number;
  readonly mentalTrauma: number;
  /** All XP earned so far; spending never lowers it, so the log shows both totals like the paper log. */
  readonly xpEarned: number;
  readonly xpSpent: number;
  readonly fate: InvestigatorFate;
  /**
   * The story cards they earned (`EarnCard`), such as Lita Chantler in The Gathering, which they
   * may include in their deck.
   */
  readonly earnedCards: readonly CardCode[];
  /**
   * The supplies they carry and how many of each (The Forgotten Age: "Provisions" written twice
   * is 2), bought in a supply shop and crossed off when used (`GainSupplies`, `UseSupplies`).
   * Absent for none, as in every log stored before supplies existed.
   */
  readonly supplies?: Readonly<Partial<Record<SupplyId, number>>>;
}

/** The number a count record holds; 0 for no record or one of another kind. */
export function countRecord(value: StoryValue | undefined): number {
  return value?.kind === 'count' ? value.value : 0;
}

/**
 * The names a `list` record holds; none for no record. A record of another kind holds none
 * either, and writing a list over it is refused (`storyRecordProblem`).
 */
export function listRecord(value: StoryValue | undefined): readonly string[] {
  return value?.kind === 'list' ? value.entries : [];
}

/** How many of `supply` `investigator` carries; 0 for one they never had or used up. */
export function suppliesOf(investigator: CampaignInvestigator, supply: SupplyId): number {
  return investigator.supplies?.[supply] ?? 0;
}

/** An entry of a `crossableList` story record, e.g. a cultist who got away. */
export interface CrossableEntry {
  readonly name: string;
  /** Crossed out in the log, e.g. once the cultist who got away is defeated after all. */
  readonly crossedOut: boolean;
}

/**
 * The value of a story record in the campaign log ("The investigators
 * burned the house", "cultists who got away"). Typed instead of a loose
 * `unknown`, so setup steps (`when`) and resolutions (M1C.3/M1C.4) can read it
 * safely and the UI knows how to show it.
 */
export type StoryValue =
  /** A yes/no record, e.g. "the Ghoul Priest is still alive". */
  | { readonly kind: 'flag'; readonly value: boolean }
  /** A non-negative count, e.g. "doubt" marks. */
  | { readonly kind: 'count'; readonly value: number }
  /** Names written under a heading; one card may be named once per copy (the jungle watches). */
  | { readonly kind: 'list'; readonly entries: readonly string[] }
  /** Names written under a heading that later scenarios may cross out again. */
  | { readonly kind: 'crossableList'; readonly entries: readonly CrossableEntry[] };

/**
 * A question about the story records of the campaign log, asked by a
 * `LogCondition` (`story`), e.g. "if the Ghoul Priest is still
 * alive". A record never written answers as if empty: a flag reads false and
 * a list has no names, which is also how a standalone game (no log) answers.
 */
export type StoryCondition =
  /** The flag record `key` is `value`. */
  | { readonly kind: 'flag'; readonly key: string; readonly value: boolean }
  /** The list record `key` holds at least `count` names that are not crossed out. */
  | { readonly kind: 'atLeastNames'; readonly key: string; readonly count: number }
  /** The count record `key` is at least `count` ("four or more tally marks under Yig's Fury"). */
  | { readonly kind: 'atLeastCount'; readonly key: string; readonly count: number }
  /** The list record `key` holds `name`, not crossed out ("if Ruth Turner got away"). */
  | { readonly kind: 'listsName'; readonly key: string; readonly name: string };

/**
 * A condition answered by the campaign log, the team's size and the difficulty alone
 * (`LogFacts`), so setup and interludes, which have no table to look at, can ask it; a
 * resolution or an ability can ask `story` and `difficulty` too (`AbilityCondition`):
 * - `story`: the log's story answers `story` with yes (`storyHolds`);
 * - `players`: at least `atLeast` investigators play ("if there are 3 or more investigators");
 * - `difficulty`: the game is played on one of `in` ("if you are playing on Hard or Expert
 *   difficulty");
 * - `chaosBag`: the campaign's chaos bag holds exactly `count` `token`s ("if there are exactly
 *   12 [blood] tokens in the chaos bag", Friends in Low Places), or at least `atLeast` of them
 *   ("if there are 2 or more [cultist] tokens in the chaos bag", The Jungle Beckons), or more
 *   `token`s than `moreThan`s ("Because there are more [cultist] tokens in the chaos bag than
 *   [tablet] tokens", Shattered Aeons: neither way round holds when the two are equal);
 * - `standalone`: the game is played outside a campaign (a standalone setup's own question);
 * - `played`: the campaign has completed a scenario (a campaign whose scenarios may come in
 *   either order);
 * - `allOf`: each of `conditions` holds ("if the investigators rescued Josef and the investigators
 *   told the Lodge about the coven", The Inner Circle); also an interlude's `when` that needs
 *   two records;
 * - `anyOf`: one of `conditions` holds; `atLeastOf`: at least `count` of them hold.
 */
export type LogCondition =
  | { readonly kind: 'story'; readonly story: StoryCondition }
  | { readonly kind: 'players'; readonly atLeast: number }
  | { readonly kind: 'difficulty'; readonly in: readonly Difficulty[] }
  | { readonly kind: 'chaosBag'; readonly token: ChaosToken; readonly count: number }
  | { readonly kind: 'chaosBag'; readonly token: ChaosToken; readonly atLeast: number }
  | { readonly kind: 'chaosBag'; readonly token: ChaosToken; readonly moreThan: ChaosToken }
  /** A living team member carries `supply` ("if any investigator has a map"). */
  | { readonly kind: 'supply'; readonly supply: SupplyId }
  /**
   * A living team member has earned the story card `card` (`EarnCard`), so it is in their deck
   * ("if it is not already in an investigator's deck, any one investigator may choose to add
   * Alejandro Vela", Expedition's End): a unique story asset is earned once for the team.
   */
  | { readonly kind: 'earnedCard'; readonly card: CardCode }
  /**
   * The game is played standalone, outside a campaign, so it has no team (`LogFacts.investigators`
   * is empty): a standalone setup's own question ("The investigators may choose how many tally
   * marks are under 'Yig's Fury'", The Depths of Yoth), which a campaign reads from its log.
   * The new-game screen asks a campaign's first scenario's questions before the team is in a
   * log, so it would read that scenario as standalone: only a later scenario can ask it.
   */
  | { readonly kind: 'standalone' }
  /**
   * The campaign has completed `scenario`: it is among the played scenarios and wasn't ended by
   * "replay this scenario" ("If the players have completed The House Always Wins", Extracurricular
   * Activity, which The Dunwich Legacy lets the players play in either order). A standalone game
   * has completed nothing.
   */
  | { readonly kind: 'played'; readonly scenario: ScenarioId }
  | { readonly kind: 'allOf'; readonly conditions: readonly LogCondition[] }
  /**
   * One of `conditions` holds: "if you have completed The House Always Wins" in a campaign that
   * plays either it or its Return to version.
   */
  | { readonly kind: 'anyOf'; readonly conditions: readonly LogCondition[] }
  /**
   * At least `count` of `conditions` hold: Into the Maelstrom's setup counts how many of the four
   * Campaign Log entries that give the investigators a key hold (four or three, exactly two,
   * exactly one), one `when` step for each threshold.
   */
  | {
      readonly kind: 'atLeastOf';
      readonly count: number;
      readonly conditions: readonly LogCondition[];
    };

/**
 * What a `LogCondition` is answered from: the log's story (empty for a standalone game), the
 * number of investigators, the difficulty the game is played on and the chaos bag: the
 * campaign's, or a standalone setup's scenario bag for its difficulty, either as it was before
 * the setup's own `addChaosTokens` steps. During play (`AbilityCondition`, which never asks
 * `chaosBag`) it is the game's bag, without sealed tokens.
 */
export interface LogFacts {
  readonly story: CampaignLog['story'];
  readonly playerCount: number;
  readonly difficulty: Difficulty;
  readonly chaosBag: readonly ChaosToken[];
  /** The campaign's team, whose supplies and earned cards `supply` and `earnedCard` read; none for a standalone game. */
  readonly investigators: CampaignLog['investigators'];
  /** The scenarios the campaign has played so far, which `played` reads; none for a standalone game. */
  readonly playedScenarios: CampaignLog['playedScenarios'];
}

/**
 * How the whole campaign ended, as its last resolution says: "The investigators win!", "The
 * investigators lose." or "The investigators have survived" (Night of the Zealot's R3).
 */
export type CampaignResult = 'won' | 'lost' | 'survived';

/** How a scenario ended, as `ScenarioEnded` recorded it. */
export type ScenarioOutcome =
  | { readonly kind: 'resolution'; readonly id: ResolutionId }
  /** Every investigator resigned or was defeated. */
  | { readonly kind: 'noResolution' };

/** Whether `a` and `b` are the same outcome: both "no resolution", or the same resolution id. */
export function sameOutcome(a: ScenarioOutcome, b: ScenarioOutcome): boolean {
  if (a.kind === 'noResolution' || b.kind === 'noResolution') return a.kind === b.kind;
  return a.id === b.id;
}

/**
 * A scenario the campaign has played and how it ended, written when its
 * resolution is confirmed (`AdvanceScenario`). Later scenarios and
 * campaigns whose order depends on earlier results read it.
 */
export interface PlayedScenario {
  readonly scenarioId: ScenarioId;
  readonly outcome: ScenarioOutcome;
  /**
   * The game ended in "replay this scenario" (`ReplayScenario`): the scenario is still the one to
   * play next, and no interlude follows it yet.
   */
  readonly replayed?: true;
}

/**
 * What starts the key of a story record the players wrote themselves (MH.7e): a card's "record in
 * your campaign log" or a tally such as Doubt, for a campaign whose own records the app doesn't know yet. The
 * prefix keeps such a record apart from the campaign's own keys, which setup and resolutions read.
 */
const HAND_WRITTEN = 'byHand:';

/** The story record key of the players' own line or tally `text` (trimmed). */
export function handWrittenRecord(text: string): string {
  return `${HAND_WRITTEN}${text.trim()}`;
}

/**
 * The campaign's `RecordStory` that writes `value` under the record `key`, for the screens that
 * send one (the log page's hand-written notes), so they never build the command as a literal. A
 * game writes into its copy of the log with the root `recordStory` (`RecordCampaignStory`) instead.
 */
export function writeStory(key: string, value: StoryValue): RecordStory {
  return { type: 'RecordStory', key, value };
}

/** The players' words of a hand-written record `key`, or undefined for the campaign's own records. */
export function handWrittenText(key: string): string | undefined {
  return key.startsWith(HAND_WRITTEN) ? key.slice(HAND_WRITTEN.length) : undefined;
}

/**
 * A record the players wrote themselves (`handWrittenRecord`): its key, their words and its value,
 * a line while its flag is set, struck out once it is cleared, or a tally.
 */
export interface HandWrittenRecord {
  readonly key: string;
  readonly text: string;
  readonly value: StoryValue;
}

/** The hand-written records of `log`, in the order first written. */
export function handWrittenRecords(log: CampaignLog): HandWrittenRecord[] {
  return Object.entries(log.story).flatMap(([key, value]) => {
    const text = handWrittenText(key);
    return text === undefined ? [] : [{ key, text, value }];
  });
}

/**
 * Where in the campaign log the players write an entry of their own: the campaign notes, or one of
 * the campaign's own sheets (`CampaignLogLayout.sheets`), so a name they add to "Cultists Who Got
 * Away" is read like the ones a resolution wrote.
 */
export type LogSection = { readonly kind: 'notes' } | LogSheet;

/** A story record to write: its key and its new value (`RecordStory`, `RecordCampaignStory`). */
export interface StoryWrite {
  readonly key: string;
  readonly value: StoryValue;
}

/**
 * What writing `words` into `section` of `log` writes, or undefined when it writes nothing. The
 * notes get the words as a hand-written line (`handWrittenRecord`), and a line struck out comes
 * back; a name list gets them as one more name (kept crossable on a crossable list); a tally
 * counts one more, whatever the words. Blank words and a line or name the log already holds
 * write nothing. The log page sends it as a `RecordStory`; a game's log is to send it as a
 * `RecordCampaignStory`.
 */
export function sectionEntry(
  log: CampaignLog,
  section: LogSection,
  words: string,
): StoryWrite | undefined {
  const name = words.trim();
  switch (section.kind) {
    case 'notes': {
      if (name === '') return undefined;
      const key = handWrittenRecord(name);
      const held = log.story[key];
      if (held !== undefined && !(held.kind === 'flag' && !held.value)) return undefined;
      return { key, value: { kind: 'flag', value: true } };
    }
    case 'nameList': {
      const held = log.story[section.record];
      if (name === '') return undefined;
      if (held?.kind === 'crossableList') {
        if (held.entries.some((entry) => entry.name === name)) return undefined;
        return {
          key: section.record,
          value: { kind: 'crossableList', entries: [...held.entries, { name, crossedOut: false }] },
        };
      }
      const names = listRecord(held);
      if (names.includes(name)) return undefined;
      return { key: section.record, value: { kind: 'list', entries: [...names, name] } };
    }
    case 'tally':
      return {
        key: section.record,
        value: { kind: 'count', value: countRecord(log.story[section.record]) + 1 },
      };
    default:
      return assertNever(section);
  }
}

/**
 * A part of the log page the players can stick a table note on (`tableNoteRecord`): the campaign
 * notes, one of the campaign's sheets, or the killed and insane investigators.
 */
export type NotedSection = LogSection | { readonly kind: 'fallen' };

const TABLE_NOTE = 'tableNote:';

/**
 * The story record key of the table note stuck on `section`: a list of the players' own lines
 * that no scenario, resolution or card ever reads, unlike a hand-written record
 * (`handWrittenRecord`), which a card's "record in your campaign log" writes. Keeping the note in
 * the story lets the log's own `RecordStory` write it, undo it and export it, with no event of
 * its own.
 */
export function tableNoteRecord(section: NotedSection): string {
  switch (section.kind) {
    case 'notes':
    case 'fallen':
      return `${TABLE_NOTE}${section.kind}`;
    case 'nameList':
    case 'tally':
      return `${TABLE_NOTE}${section.record}`;
    default:
      return assertNever(section);
  }
}

/**
 * Where the table note record `key` is stuck: `notes`, `fallen` or the record of the campaign's
 * sheet (`tableNoteRecord`), or undefined for any other record, so the history and resolution
 * dialogs can name the note by its sheet's heading.
 */
export function tableNotePlace(key: string): string | undefined {
  return key.startsWith(TABLE_NOTE) ? key.slice(TABLE_NOTE.length) : undefined;
}

/** The lines of the table note stuck on `section`, none while nothing is written on it. */
export function tableNoteLines(log: CampaignLog, section: NotedSection): readonly string[] {
  return listRecord(log.story[tableNoteRecord(section)]);
}

/**
 * What writing `words` on the table note of `section` writes: one more line, or undefined for
 * blank words or a line the note already holds (a list holds each entry once).
 */
export function tableNoteEntry(
  log: CampaignLog,
  section: NotedSection,
  words: string,
): StoryWrite | undefined {
  const line = words.trim();
  const lines = tableNoteLines(log, section);
  if (line === '' || lines.includes(line)) return undefined;
  return { key: tableNoteRecord(section), value: { kind: 'list', entries: [...lines, line] } };
}

/** What taking `line` off the table note of `section` writes: the note without it. */
export function tableNoteRemoval(
  log: CampaignLog,
  section: NotedSection,
  line: string,
): StoryWrite {
  return {
    key: tableNoteRecord(section),
    value: {
      kind: 'list',
      entries: tableNoteLines(log, section).filter((held) => held !== line),
    },
  };
}

/** Whether `a` and `b` say the same, entry by entry for a list. */
export function sameStoryValue(a: StoryValue | undefined, b: StoryValue): boolean {
  if (a === undefined) return false;
  if ((a.kind === 'flag' && b.kind === 'flag') || (a.kind === 'count' && b.kind === 'count'))
    return a.value === b.value;
  if (a.kind === 'list' && b.kind === 'list') return shallowEqual(a.entries, b.entries);
  if (a.kind === 'crossableList' && b.kind === 'crossableList')
    return (
      a.entries.length === b.entries.length &&
      a.entries.every((entry, index) => shallowEqual(entry, b.entries[index]!))
    );
  return false;
}

/** The kinds of `StoryValue`; a record keeps its kind once written. */
export type StoryKind = StoryValue['kind'];

/**
 * The campaign log (architecture §5, §8): everything that carries over from
 * one scenario to the next. The state of the campaign aggregate, only ever
 * produced by `applyEvent`/`replayEvents` from campaign events; a
 * game's `GameState.campaign` holds a copy of it at scenario start.
 */
export interface CampaignLog {
  /** ID of this campaign (one play-through); `GameStore` links games to it. */
  readonly campaignId: CampaignId;
  /** `CampaignDefinition.id` of the campaign being played. */
  readonly definitionId: CampaignDefinitionId;
  readonly difficulty: Difficulty;
  /** The current team in seat order; a replaced investigator moves to `formerInvestigators`. */
  readonly investigators: readonly CampaignInvestigator[];
  /**
   * Investigators no longer on the team: killed, insane or devoured ones, who never
   * come back, and living ones whose player left the campaign, who may rejoin
   * between scenarios (Rules Reference, "Joining or Leaving a Campaign").
   * Kept because the log still lists them and a joining player must pick an
   * investigator not used before in this campaign.
   */
  readonly formerInvestigators: readonly CampaignInvestigator[];
  /** Story records by key, e.g. `ghoulPriestDefeated`. */
  readonly story: Readonly<Record<string, StoryValue>>;
  /** The campaign's chaos bag; a multiset, so order carries no meaning. */
  readonly chaosBag: readonly ChaosToken[];
  /** The scenarios played so far with how each ended, in the order they were played. */
  readonly playedScenarios: readonly PlayedScenario[];
  /**
   * The interludes the players have read and written (`CompleteInterlude`), in that order; an
   * interlude of the definition after the last played scenario that is not listed here is still
   * due (`findDueInterlude`).
   */
  readonly playedInterludes: readonly InterludeId[];
  /** `ScenarioDefinition.id`s in campaign order. Empty only before `CampaignStarted`. */
  readonly scenarioIds: readonly ScenarioId[];
  /**
   * Index into `scenarioIds` of the scenario to play next; equal to its
   * length once the campaign is complete.
   */
  readonly position: number;
  /** How the campaign ended (`EndCampaign`); absent while it goes on. */
  readonly result?: CampaignResult;
}

/** Log before any `CampaignStarted` event. */
export function createEmptyLog(): CampaignLog {
  return {
    campaignId: campaignId(''),
    definitionId: campaignDefinitionId(''),
    difficulty: 'standard',
    investigators: [],
    formerInvestigators: [],
    story: {},
    chaosBag: [],
    playedScenarios: [],
    playedInterludes: [],
    scenarioIds: [],
    position: 0,
  };
}

/**
 * Whether `CampaignStarted` has been applied. Derived from the scenario
 * list because `StartCampaign` requires at least one scenario, so no extra
 * flag can drift out of sync.
 */
export function isStarted(log: CampaignLog): boolean {
  return log.scenarioIds.length > 0;
}

/** The current team member with card code `code`, if any. */
export function findInvestigator(
  log: CampaignLog,
  code: InvestigatorCode,
): CampaignInvestigator | undefined {
  return log.investigators.find((investigator) => investigator.code === code);
}

/** The XP an investigator can still spend. */
export function countAvailableXp(investigator: CampaignInvestigator): number {
  return investigator.xpEarned - investigator.xpSpent;
}

/** The trauma count of one kind. */
export function countTrauma(investigator: CampaignInvestigator, kind: TraumaKind): number {
  return kind === 'physical' ? investigator.physicalTrauma : investigator.mentalTrauma;
}

/** `investigator` with `delta` more trauma of `kind`. */
export function changeTrauma(
  investigator: CampaignInvestigator,
  kind: TraumaKind,
  delta: number,
): CampaignInvestigator {
  return kind === 'physical'
    ? { ...investigator, physicalTrauma: investigator.physicalTrauma + delta }
    : { ...investigator, mentalTrauma: investigator.mentalTrauma + delta };
}

/**
 * The fate trauma of `kind` leads to once it reaches the investigator's
 * health (physical) or sanity (mental), per the Rules Reference ("Trauma"),
 * or `undefined` while it is below.
 */
export function findTraumaFate(
  investigator: CampaignInvestigator,
  kind: TraumaKind,
): InvestigatorFate | undefined {
  const limit = kind === 'physical' ? investigator.health : investigator.sanity;
  if (countTrauma(investigator, kind) < limit) return undefined;
  return kind === 'physical' ? 'killed' : 'insane';
}

/** The ID of the scenario to play next, or `undefined` once the campaign is complete. */
export function findCurrentScenarioId(log: CampaignLog): ScenarioId | undefined {
  return log.scenarioIds[log.position];
}

/**
 * Whether `story` answers `condition` with yes. `undefined` when the record
 * has another kind than the condition asks about, a mistake in the scenario
 * data the caller rejects.
 */
export function storyHolds(
  story: CampaignLog['story'],
  condition: StoryCondition,
): boolean | undefined {
  const record = story[condition.key];
  switch (condition.kind) {
    case 'flag':
      if (!record) return condition.value === false;
      return record.kind === 'flag' ? record.value === condition.value : undefined;
    case 'atLeastNames': {
      const names = record ? namesListed(record) : [];
      return names === undefined ? undefined : names.length >= condition.count;
    }
    case 'atLeastCount':
      if (!record) return condition.count <= 0;
      return record.kind === 'count' ? record.value >= condition.count : undefined;
    case 'listsName': {
      const names = record ? namesListed(record) : [];
      return names === undefined ? undefined : names.includes(condition.name);
    }
    default:
      return assertNever(condition);
  }
}

/**
 * Whether `condition` holds for `facts`. `undefined` like `storyHolds` when a story record has
 * another kind than the condition asks about, which the caller rejects as
 * `storyConditionMismatch`.
 */
export function logConditionHolds(facts: LogFacts, condition: LogCondition): boolean | undefined {
  switch (condition.kind) {
    case 'story':
      return storyHolds(facts.story, condition.story);
    case 'players':
      return facts.playerCount >= condition.atLeast;
    case 'difficulty':
      return condition.in.includes(facts.difficulty);
    case 'chaosBag': {
      const held = (token: ChaosToken) => facts.chaosBag.filter((each) => each === token).length;
      if ('moreThan' in condition) return held(condition.token) > held(condition.moreThan);
      return 'atLeast' in condition
        ? held(condition.token) >= condition.atLeast
        : held(condition.token) === condition.count;
    }
    case 'supply':
      return facts.investigators.some(
        (investigator) =>
          investigator.fate === 'alive' && suppliesOf(investigator, condition.supply) > 0,
      );
    case 'earnedCard':
      return facts.investigators.some(
        (investigator) =>
          investigator.fate === 'alive' && investigator.earnedCards.includes(condition.card),
      );
    case 'standalone':
      return facts.investigators.length === 0;
    case 'played':
      return facts.playedScenarios.some(
        (played) => played.scenarioId === condition.scenario && played.replayed !== true,
      );
    case 'allOf': {
      const answers = condition.conditions.map((part) => logConditionHolds(facts, part));
      return answers.includes(undefined) ? undefined : answers.every((answer) => answer === true);
    }
    case 'anyOf': {
      const answers = condition.conditions.map((part) => logConditionHolds(facts, part));
      if (answers.includes(true)) return true;
      return answers.includes(undefined) ? undefined : false;
    }
    case 'atLeastOf': {
      const answers = condition.conditions.map((part) => logConditionHolds(facts, part));
      const held = answers.filter((answer) => answer === true).length;
      if (held >= condition.count) return true;
      const unknown = answers.filter((answer) => answer === undefined).length;
      return held + unknown >= condition.count ? undefined : false;
    }
    default:
      return assertNever(condition);
  }
}

/**
 * The story condition in `condition` that reads a record of another kind than it asks about
 * (`storyHolds` answers it `undefined`), for the `storyConditionMismatch` rejection to name; none
 * when every record fits.
 */
export function mismatchedStory(
  facts: LogFacts,
  condition: LogCondition,
): StoryCondition | undefined {
  switch (condition.kind) {
    case 'story':
      return storyHolds(facts.story, condition.story) === undefined ? condition.story : undefined;
    case 'allOf':
    case 'anyOf':
    case 'atLeastOf':
      return condition.conditions
        .map((part) => mismatchedStory(facts, part))
        .find((story) => story !== undefined);
    default:
      return undefined;
  }
}

/**
 * `logConditionHolds` for a game's setup or table: throws the game's `CommandRejected`
 * (`storyConditionMismatch`) where that answers `undefined`, a mistake in the scenario's data.
 */
export function logConditionAnswer(facts: LogFacts, condition: LogCondition): boolean {
  const holds = logConditionHolds(facts, condition);
  const mismatch = holds === undefined ? mismatchedStory(facts, condition) : undefined;
  if (mismatch !== undefined)
    throw new CommandRejected({
      code: 'storyConditionMismatch',
      key: mismatch.key,
      condition: mismatch.kind,
    });
  return holds === true;
}

/** The names a list record holds that are not crossed out; `undefined` for a record that is no list. */
function namesListed(record: StoryValue): readonly string[] | undefined {
  switch (record.kind) {
    case 'list':
      return record.entries;
    case 'crossableList':
      return record.entries.filter((entry) => !entry.crossedOut).map((entry) => entry.name);
    case 'flag':
    case 'count':
      return undefined;
    default:
      return assertNever(record);
  }
}
