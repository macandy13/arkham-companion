import { assertNever, sum, unique } from '@arkham/util';
import type { AbilityCondition, RepeatedRef } from '../abilities';
import type { CardCode, InvestigatorCode, ScenarioId, SupplyId } from '../ids';
import type { CardFilter } from '../lookup';
import type { ChaosToken, TokenKind } from '../state';
import { totalVictory } from '../victory';
import type { CampaignCommand } from './campaign_commands';
import type {
  CampaignResult,
  LogCondition,
  ScenarioOutcome,
  StoryValue,
  TraumaKind,
  XpEarnedFrom,
} from './campaign_log';
import { shopPoints, type SupplyShop } from './supply_shop';

/**
 * What a campaign step reads: the `game` that just ended (a resolution) or the campaign `log`
 * alone (an interlude, played between two scenarios). The steps are the same language either
 * way; only what names investigators, what conditions may ask and what counts a table differ.
 */
export type StepSource = 'game' | 'log';

/**
 * Whose campaign log entry a step changes. In a resolution:
 * - `each`: every investigator who played the scenario, defeated and resigned ones included;
 * - `lead`: the lead investigator at the scenario's end;
 * - `notResigned`: everyone who did not resign (The Gathering's R3: "each investigator who has
 *   not resigned is killed");
 * - `resigned`: everyone who resigned, the ones R3 leaves alive;
 * - `defeated`: everyone who was defeated, as an "Investigator Defeat" section reads ("each
 *   defeated investigator is killed", Blood Money), whatever ending the scenario reached.
 *
 * An interlude has no game to read a lead or a resignation from, so it names the living team:
 * `each`, or those of them who carry a supply or carry none of it (`SupplyTarget`).
 */
export type StepTarget<S extends StepSource = 'game'> = S extends 'game'
  ? 'each' | 'lead' | 'notResigned' | 'resigned' | 'defeated'
  : 'each' | SupplyTarget;

/**
 * The living team members who carry at least one of a supply (`carrying`), or none of it
 * (`lacking`), as Restless Nights asks: "each investigator without a blanket".
 */
export type SupplyTarget = { readonly carrying: SupplyId } | { readonly lacking: SupplyId };

/**
 * The trauma an `addTrauma` step deals: one kind, or `physicalOrMental` for the investigator to
 * pick ("suffers 1 physical or 1 mental trauma"), offered as a choice of the two for each.
 */
type StepTrauma = TraumaKind | 'physicalOrMental';

/**
 * What a `pickBySupply` step changes for the investigator the lead investigator picks: experience or
 * trauma, as an `awardXp` or `addTrauma` step does for its targets.
 */
type PickedChange =
  | { readonly kind: 'awardXp'; readonly amount: number }
  | { readonly kind: 'addTrauma'; readonly trauma: TraumaKind; readonly amount: number };

/**
 * What a `when` step asks: the table, the game's copy of the log and how the investigators left
 * the game (`AbilityCondition`) in a resolution, the log and the team's size in an interlude
 * (`LogCondition`).
 */
type StepCondition<S extends StepSource> = S extends 'game' ? AbilityCondition : LogCondition;

/**
 * One step of a resolution (`S` = `game`) or an interlude (`S` = `log`) as the campaign guide
 * prints it, as data on the scenario or campaign definition. `proposeSteps` turns the steps into
 * campaign commands for the players to confirm; only story keys, card codes and token names are
 * entered, never the guide's text. An investigator step changes the entry of each investigator
 * `to` names, or with `choose` of one of them the players pick ("choose an investigator to earn
 * …"), offered as a choice.
 */
export type CampaignStep<S extends StepSource> =
  | { readonly kind: 'record'; readonly key: string; readonly value: StoryValue }
  /**
   * The players record one of `values` as `key`, as something at the table decides (Smoke and
   * Mirrors: "draw one of them at random. If it is the harbinger…"): offered as a choice, the
   * first value picked until they change it.
   */
  | { readonly kind: 'recordChoice'; readonly key: string; readonly values: readonly StoryValue[] }
  | { readonly kind: 'addChaosToken'; readonly token: ChaosToken }
  | { readonly kind: 'removeChaosToken'; readonly token: ChaosToken }
  /**
   * Experience: `amount`, plus what a resolution's table adds: with `victoryDisplay`, the
   * scenario's victory points ("experience equal to the Victory X value of each card in the
   * victory display"), and 1 for each card `perCardIn` names ("1 bonus experience for each enemy
   * beneath the act").
   */
  | {
      readonly kind: 'awardXp';
      readonly to: StepTarget<S>;
      readonly amount: number;
      readonly choose?: true;
      readonly victoryDisplay?: GameOnly<S, boolean>;
      readonly perCardIn?: GameOnly<S, RepeatedRef>;
    }
  | {
      readonly kind: 'addTrauma';
      readonly to: StepTarget<S>;
      readonly trauma: StepTrauma;
      readonly amount: number;
      readonly choose?: true;
    }
  /** "… earns the Lita Chantler card". */
  | {
      readonly kind: 'earnCard';
      readonly to: StepTarget<S>;
      readonly card: CardCode;
      readonly choose?: true;
    }
  /** "Record 'Key of Eztli' in any one investigator's supplies" (`GainSupplies`, 1 each). */
  | {
      readonly kind: 'gainSupply';
      readonly to: StepTarget<S>;
      readonly supply: SupplyId;
      readonly choose?: true;
    }
  /**
   * Supplies crossed off (`UseSupplies`, a group's split `UseGroupSupplies`) by the investigators
   * `to` names who carry `supply`:
   * - `one`: 1 each, or with `choose` 1 by the one the players pick ("any one investigator must
   *   cross off one gasoline"); with nobody to do it nothing is proposed, so "if no gasoline was
   *   crossed off" is a `when` on the `supply` condition around it;
   * - `all`: everything each carries ("cross off all provisions and medicine");
   * - `perInvestigator`: the group crosses off one per investigator `to` names, from whoever
   *   carries them ("the investigators, as a group, must cross off one provisions per
   *   investigator"), and `short`'s steps follow once for each one they could not ("for each
   *   provisions they cannot cross off, choose an investigator to read Low on Rations").
   * Whoever carries none is passed over.
   */
  | {
      readonly kind: 'useSupplies';
      readonly to: StepTarget<S>;
      readonly supply: SupplyId;
      readonly count: 'one' | 'all' | 'perInvestigator';
      readonly choose?: true;
      readonly short?: readonly CampaignStep<S>[];
    }
  /**
   * The lead investigator picks one living investigator, whom `carrying` changes when they carry `supply`
   * and `lacking` when they carry none: Restless Nights' lookout "checks their supplies to see if
   * they have binoculars", earning experience with them and trauma without. Offered as a choice
   * of one change per investigator. Only an interlude picks so.
   */
  | {
      readonly kind: 'pickBySupply';
      readonly supply: LogOnly<S, SupplyId>;
      readonly carrying: PickedChange;
      readonly lacking: PickedChange;
    }
  | { readonly kind: 'markKilled'; readonly to: StepTarget<S> }
  | { readonly kind: 'markInsane'; readonly to: StepTarget<S> }
  /** "… is devoured" (2026 Core Set): out of the campaign like a killed investigator. */
  | { readonly kind: 'markDevoured'; readonly to: StepTarget<S> }
  /** "The investigators win!": the campaign ends with `result` (`EndCampaign`). */
  | { readonly kind: 'endCampaign'; readonly result: CampaignResult }
  /**
   * "Choose which scenario to play first": `scenario` becomes the next scenario, the rest keep
   * their order (`PlayNextScenario`). A `decide` step offers one per option (The Dunwich Legacy's
   * prologue: Extracurricular Activity or The House Always Wins).
   */
  | { readonly kind: 'playNext'; readonly scenario: ScenarioId }
  /**
   * "The investigators must replay this scenario. Do not record anything else in your Campaign
   * Log except for any trauma suffered" (Heart of the Elders, Part 1): proposes `ReplayScenario`,
   * so the scenario stays the one to play next, and `proposeResolution` then leaves out what the
   * game itself wrote (its records and chaos bag changes). The resolution's other steps are the
   * guide's to choose, so a replaying resolution lists only what survives the replay. `keep`
   * names what the guide keeps, the trauma, and makes the step a resolution's only.
   */
  | { readonly kind: 'replay'; readonly keep: GameOnly<S, 'trauma'> }
  /**
   * A step about the players' own cards, which the app doesn't track (earning a story asset,
   * upgrading decks): shown for the players to do by hand. `textKey` is the translation key of
   * what to do.
   */
  | { readonly kind: 'byHand'; readonly textKey: string }
  /**
   * `then` when `condition` holds, else `otherwise`. A resolution reads it on the ended game's
   * table outside any timing window, so it names cards by where they are (`eachInZone`,
   * `eachInPlay`, `onlyCopy`), or in the game's copy of the log (`story`); an interlude reads the
   * log and counts every seat of the team (`players`), as setup's `WhenStep` does.
   */
  | {
      readonly kind: 'when';
      readonly condition: StepCondition<S>;
      readonly then: readonly CampaignStep<S>[];
      readonly otherwise?: readonly CampaignStep<S>[];
    }
  /**
   * "Add the vengeance points in the victory display to Yig's Fury" (The Forgotten Age, at the end
   * of every scenario): raises the count record `key` by the scenario's vengeance
   * (`vengeancePoints`); nothing without vengeance. Only a resolution has a victory display.
   */
  | { readonly kind: 'addVengeance'; readonly key: GameOnly<S, string> }
  /**
   * "Record that X brood escaped into the wild. X is the total number of Brood of Yog-Sothoth
   * still in play or set aside" (Undimensioned and Unseen): writes how many copies of the card
   * `card` names are in play or set aside as the count record `key`, writing 0 when none are left
   * and replacing the number an earlier scenario wrote. Only a resolution has a table to count.
   */
  | {
      readonly kind: 'recordCopies';
      readonly key: GameOnly<S, string>;
      readonly card: GameOnly<S, CardFilter>;
    }
  /**
   * "Write in the log that the Harbinger is still alive, with the damage on it in parentheses"
   * (The Forgotten Age): writes the `token`s on the card `card` names, in play or set aside, as the
   * count record `key`, none included, replacing the number an earlier scenario wrote. Nothing is
   * written when no such card is there (defeated into the victory display, or never set out). Only
   * a resolution has a table to read.
   */
  | {
      readonly kind: 'recordTokensOn';
      readonly key: GameOnly<S, string>;
      readonly card: GameOnly<S, CardFilter>;
      readonly token: GameOnly<S, TokenKind>;
    }
  /**
   * "Record three tally marks under Yig's Fury": raises the count record `key` by `amount`. Two
   * raises of one record in a proposal add up: each writes the total so far.
   */
  | { readonly kind: 'addToCount'; readonly key: string; readonly amount: number }
  /**
   * "Under 'Mementos Discovered', record Gilman's Journal": adds `names` to the list record `key`,
   * keeping the names an earlier scenario wrote there and writing each name at most once. Two
   * adds to one record in a proposal build on each other, as `addToCount` does. `key` must name a list
   * record: a record of another kind reads as empty, and the list written over it is refused.
   */
  | { readonly kind: 'addToList'; readonly key: string; readonly names: readonly string[] }
  /**
   * Writes the printed names of the `names` cards whose condition holds as the list record `key`,
   * as in "record the name of each unique Cultist enemy in the victory display under 'Cultists We
   * Interrogated'". Records nothing when no condition holds. Only a resolution has cards to name.
   */
  | {
      readonly kind: 'recordNames';
      readonly key: string;
      readonly names: readonly {
        readonly code: CardCode;
        readonly when: GameOnly<S, StepCondition<S>>;
      }[];
    }
  /**
   * "Each investigator must choose supplies to bring": every living investigator shops in `shop`
   * with the points their team's size grants (a `supplyShop` change for each). Only an interlude
   * shops; The Forgotten Age's prologue is one.
   */
  | { readonly kind: 'supplyShop'; readonly shop: LogOnly<S, SupplyShop> }
  /**
   * "The investigators must decide (choose one)": the steps of the option the players pick.
   * `questionKey` and each `labelKey` are translation keys naming the choice, not its text. An
   * interlude asks it (`proposeInterlude`) and so does a resolution (`askResolution`), after the
   * players picked it: Union and Disillusion's Resolution 1 asks whether Carl Sanford is good.
   */
  | {
      readonly kind: 'decide';
      readonly questionKey: string;
      readonly options: readonly {
        readonly labelKey: string;
        readonly steps: readonly CampaignStep<S>[];
      }[];
    };

/** `T` in a resolution's steps, `never` (no such step) in an interlude's. */
type GameOnly<S extends StepSource, T> = S extends 'game' ? T : never;

/** `T` in an interlude's steps, `never` (no such step) in a resolution's. */
type LogOnly<S extends StepSource, T> = S extends 'log' ? T : never;

/**
 * One change `proposeSteps` proposes: a campaign command, a choice of one command among
 * `options` (the trauma of a defeat by damage and horror at once), a step the players do by
 * hand, or an investigator's supply shop. The players confirm or edit the list, picking an option for each choice, before the
 * commands go to `handleCommand`.
 */
export type ProposedChange =
  | { readonly kind: 'command'; readonly command: CampaignCommand }
  | { readonly kind: 'choice'; readonly options: readonly CampaignCommand[] }
  | { readonly kind: 'byHand'; readonly textKey: string }
  /**
   * The investigator `code` buys supplies in `shop` with `points`: the players pick them, and
   * the picks become `GainSupplies` (`purchaseCommands`); points left over are lost.
   */
  | {
      readonly kind: 'supplyShop';
      readonly code: InvestigatorCode;
      readonly shop: SupplyShop;
      readonly points: number;
    };

/** A `decide` step the players have not answered yet, as `proposeSteps` asks it. */
export interface StepQuestion {
  readonly questionKey: string;
  /** The options' `labelKey`s; the answer is an index into them. */
  readonly options: readonly string[];
}

/**
 * What the steps propose for the answers given so far: the next question while a `decide`
 * step is unanswered, else the changes to confirm.
 */
export type StepProposal =
  | { readonly kind: 'question'; readonly question: StepQuestion }
  | { readonly kind: 'changes'; readonly changes: readonly ProposedChange[] };

/**
 * What the steps read, from the ended game (`proposeResolution`) or the log
 * (`proposeInterlude`): whether a condition holds, whom a target names, what a table adds to an
 * experience award, the printed name of a card, how many of a supply an investigator carries and
 * the team's size.
 */
export interface StepReader<S extends StepSource> {
  holds(condition: StepCondition<S>): boolean;
  targets(to: StepTarget<S>): readonly InvestigatorCode[];
  carried(code: InvestigatorCode, supply: SupplyId): number;
  /** The team's size, every seat counting (a killed investigator's player stays to pick anew). */
  teamSize(): number;
  /** The vengeance points of the victory display; none without a table. */
  vengeance(): number;
  /**
   * The `token`s on the card `card` names, in play or set aside; `undefined` when no such card is
   * there, or without a table.
   */
  tokensOn(card: CardFilter, token: TokenKind): number | undefined;
  /** The copies of the card `card` names in play or set aside; none without a table. */
  copiesAtLarge(card: CardFilter): number;
  /** The count record `key` holds; 0 before it is written. */
  storyCount(key: string): number;
  /** The names the list record `key` holds, none when it holds no list. */
  storyNames(key: string): readonly string[];
  /**
   * What the table adds to an experience award: the cards of the victory display with their points
   * when the step counts them, and how many cards its `perCardIn` names; none without a table.
   */
  tableXp(step: Extract<CampaignStep<S>, { kind: 'awardXp' }>): Omit<XpEarnedFrom, 'printed'>;
  /** The resolution the players read, which a replay records; none outside a resolution. */
  outcome(): ScenarioOutcome | undefined;
  cardName(code: CardCode): string;
}

/**
 * The changes `steps` propose as `reader` reads them. `answers` are the players' picks for the
 * `decide` steps, in the order the guide asks them: a later question may depend on an earlier
 * answer, so the proposal stops at the first `decide` step without a valid answer and asks it.
 */
export function proposeSteps<S extends StepSource>(
  reader: StepReader<S>,
  steps: readonly CampaignStep<S>[],
  answers: readonly number[] = [],
): StepProposal {
  const { changes, question } = walkSteps(reader, steps, answers);
  return question ? { kind: 'question', question } : { kind: 'changes', changes };
}

/**
 * How far `proposeSteps` got through a list of steps, step by step: the changes of the steps it
 * walked, where each of the list's own (top-level) steps ends in them, and the question that
 * stopped it, if one did. The app walks an interlude this way to show each step's question and
 * changes right after the guide section that leads to it (`walkInterlude`).
 */
export interface StepWalk {
  readonly changes: readonly ProposedChange[];
  /**
   * For each top-level step walked, in order, how many of `changes` the steps up to it propose;
   * the last is the step that asks `question` when there is one.
   */
  readonly stepEnds: readonly number[];
  /** For each top-level step walked, how many of the answers the steps up to it take. */
  readonly answerEnds: readonly number[];
  readonly question?: StepQuestion;
}

/** `proposeSteps`, keeping the changes before a question and where each top-level step ends. */
export function walkSteps<S extends StepSource>(
  reader: StepReader<S>,
  steps: readonly CampaignStep<S>[],
  answers: readonly number[],
): StepWalk {
  const changes: ProposedChange[] = [];
  let answered = 0;
  // What the steps so far added to each count record, so a second raise builds on the first.
  const added = new Map<string, number>();
  const raise = (key: string, amount: number): void => {
    if (amount === 0) return;
    const total = (added.get(key) ?? 0) + amount;
    added.set(key, total);
    changes.push(
      command({
        type: 'RecordStory',
        key,
        value: { kind: 'count', value: reader.storyCount(key) + total },
      }),
    );
  };
  // What the steps so far added to each list record, so a second add keeps the first one's names.
  const listed = new Map<string, readonly string[]>();
  const addNames = (key: string, names: readonly string[]): void => {
    const before = listed.get(key) ?? reader.storyNames(key);
    const entries = unique([...before, ...names]);
    if (entries.length === before.length) return;
    listed.set(key, entries);
    changes.push(command({ type: 'RecordStory', key, value: { kind: 'list', entries } }));
  };

  // Returns the question that stops the walk, if any.
  function walk(list: readonly CampaignStep<S>[]): StepQuestion | undefined {
    for (const step of list) {
      const question = walkStep(step);
      if (question) return question;
    }
    return undefined;
  }

  function walkStep(step: CampaignStep<S>): StepQuestion | undefined {
    switch (step.kind) {
      case 'when':
        return walk(reader.holds(step.condition) ? step.then : (step.otherwise ?? []));
      case 'decide': {
        const option = step.options[answers[answered] ?? -1];
        if (option === undefined)
          return {
            questionKey: step.questionKey,
            options: step.options.map((each) => each.labelKey),
          };
        answered += 1;
        return walk(option.steps);
      }
      case 'useSupplies': {
        const { uses, short } = supplyUses(reader, step);
        changes.push(...uses);
        for (let missing = 0; missing < short; missing += 1) {
          const question = walk(step.short ?? []);
          if (question) return question;
        }
        return undefined;
      }
      case 'addVengeance':
        raise(step.key, reader.vengeance());
        return undefined;
      case 'addToCount':
        raise(step.key, step.amount);
        return undefined;
      case 'recordCopies':
        changes.push(
          command({
            type: 'RecordStory',
            key: step.key,
            value: { kind: 'count', value: reader.copiesAtLarge(step.card) },
          }),
        );
        return undefined;
      case 'recordTokensOn': {
        const tokens = reader.tokensOn(step.card, step.token);
        if (tokens !== undefined)
          changes.push(
            command({
              type: 'RecordStory',
              key: step.key,
              value: { kind: 'count', value: tokens },
            }),
          );
        return undefined;
      }
      case 'addToList':
        addNames(step.key, step.names);
        return undefined;
      default:
        changes.push(...proposeStep(reader, step));
        return undefined;
    }
  }

  const stepEnds: number[] = [];
  const answerEnds: number[] = [];
  for (const step of steps) {
    const question = walkStep(step);
    stepEnds.push(changes.length);
    answerEnds.push(answered);
    if (question) return { changes, stepEnds, answerEnds, question };
  }
  return { changes, stepEnds, answerEnds };
}

/**
 * What a `useSupplies` step crosses off, and how many of a group's share (`perInvestigator`)
 * nobody could. Who crosses off a group's share is the players' choice ("the investigators, as a
 * group, must cross off"), so when more than one split is possible each is an option
 * (`UseGroupSupplies`, the most even first); a forced split is proposed as it is.
 */
function supplyUses<S extends StepSource>(
  reader: StepReader<S>,
  step: Extract<CampaignStep<S>, { kind: 'useSupplies' }>,
): { uses: ProposedChange[]; short: number } {
  const targets = reader.targets(step.to);
  const carried = new Map(targets.map((code) => [code, reader.carried(code, step.supply)]));
  const carriers = targets.filter((code) => (carried.get(code) ?? 0) > 0);
  const use = (code: InvestigatorCode, count: number): CampaignCommand => ({
    type: 'UseSupplies',
    code,
    supply: step.supply,
    count,
  });
  switch (step.count) {
    case 'one': {
      const uses = carriers.map((code) => use(code, 1));
      if (!step.choose) return { uses: uses.map(command), short: 0 };
      return { uses: uses.length > 0 ? [{ kind: 'choice', options: uses }] : [], short: 0 };
    }
    case 'all':
      return {
        uses: carriers.map((code) => command(use(code, carried.get(code) ?? 0))),
        short: 0,
      };
    case 'perInvestigator': {
      const held = carriers.map((code) => ({ code, count: carried.get(code) ?? 0 }));
      const total = sum(held.map(({ count }) => count));
      const crossed = Math.min(targets.length, total);
      const short = targets.length - crossed;
      const splits = supplySplits(held, crossed);
      const [only, ...others] = splits;
      if (only === undefined || others.length === 0)
        return { uses: (only ?? []).map(({ code, count }) => command(use(code, count))), short };
      const options = splits.map((uses): CampaignCommand => ({
        type: 'UseGroupSupplies',
        supply: step.supply,
        uses,
      }));
      return { uses: [{ kind: 'choice', options }], short };
    }
    default:
      return assertNever(step.count);
  }
}

/** A share of a supply one investigator crosses off. */
type SupplyShare = { readonly code: InvestigatorCode; readonly count: number };

/**
 * Every way to cross off `amount` of a supply among the investigators `held` lists, each at most
 * what they carry, leaving out those who cross off none; the most even splits first (the smallest
 * largest share), so the first option feeds everyone from their own supplies.
 */
function supplySplits(held: readonly SupplyShare[], amount: number): SupplyShare[][] {
  const [first, ...rest] = held;
  if (first === undefined) return amount === 0 ? [[]] : [];
  const splits: SupplyShare[][] = [];
  for (let count = Math.min(first.count, amount); count >= 0; count--)
    for (const split of supplySplits(rest, amount - count))
      splits.push(count > 0 ? [{ code: first.code, count }, ...split] : split);
  const largest = (split: readonly SupplyShare[]) => Math.max(0, ...split.map((s) => s.count));
  return splits.sort((a, b) => largest(a) - largest(b));
}

function proposeStep<S extends StepSource>(
  reader: StepReader<S>,
  step: Exclude<
    CampaignStep<S>,
    {
      kind:
        | 'when'
        | 'decide'
        | 'useSupplies'
        | 'addVengeance'
        | 'recordTokensOn'
        | 'recordCopies'
        | 'addToCount'
        | 'addToList';
    }
  >,
): ProposedChange[] {
  switch (step.kind) {
    case 'record':
      return [command({ type: 'RecordStory', key: step.key, value: step.value })];
    case 'recordChoice':
      return [
        {
          kind: 'choice',
          options: step.values.map((value) => ({ type: 'RecordStory', key: step.key, value })),
        },
      ];
    case 'addChaosToken':
      return [command({ type: 'AddChaosToken', token: step.token })];
    case 'removeChaosToken':
      return [command({ type: 'RemoveChaosToken', token: step.token })];
    case 'awardXp': {
      const { victory, perCard } = reader.tableXp(step);
      const amount = step.amount + totalVictory(victory ?? []) + perCard;
      // `AwardXp` takes only positive amounts; earning nothing is no change to confirm.
      if (amount <= 0) return [];
      // A printed amount says where it came from; a step that counts the table keeps what it
      // counted, an empty victory display too, so the end-of-scenario summary can show the sum.
      const countsTable = step.victoryDisplay === true || step.perCardIn !== undefined;
      const from = countsTable
        ? { printed: step.amount, ...(step.victoryDisplay === true && { victory }), perCard }
        : undefined;
      return changesPerTarget(reader, step, (code) => ({
        type: 'AwardXp',
        code,
        amount,
        ...(from && { from }),
      }));
    }
    case 'addTrauma': {
      const { trauma, amount } = step;
      if (trauma !== 'physicalOrMental')
        return changesPerTarget(reader, step, (code) => traumaCommand(code, trauma, amount));
      const bothKinds = (code: InvestigatorCode): CampaignCommand[] => [
        traumaCommand(code, 'physical', amount),
        traumaCommand(code, 'mental', amount),
      ];
      const targets = reader.targets(step.to);
      // With `choose` one pick names both whom it hits and the kind; without, each investigator
      // picks their own kind.
      if (step.choose)
        return targets.length > 0 ? [{ kind: 'choice', options: targets.flatMap(bothKinds) }] : [];
      return targets.map((code) => ({ kind: 'choice', options: bothKinds(code) }));
    }
    case 'pickBySupply': {
      const options = reader
        .targets('each')
        .map((code) =>
          pickedCommand(code, reader.carried(code, step.supply) > 0 ? step.carrying : step.lacking),
        );
      return options.length > 0 ? [{ kind: 'choice', options }] : [];
    }
    case 'earnCard':
      return changesPerTarget(reader, step, (code) => ({
        type: 'EarnCard',
        code,
        card: step.card,
      }));
    case 'gainSupply':
      return changesPerTarget(reader, step, (code) => ({
        type: 'GainSupplies',
        code,
        supply: step.supply,
        count: 1,
      }));
    // A mark names its investigators outright: a choice of whom to eliminate would leave the
    // later steps unable to tell who is gone (`withoutChangesForEliminated`).
    case 'markKilled':
      return changesPerTarget(reader, { to: step.to }, (code) => ({ type: 'MarkKilled', code }));
    case 'markInsane':
      return changesPerTarget(reader, { to: step.to }, (code) => ({ type: 'MarkInsane', code }));
    case 'markDevoured':
      return changesPerTarget(reader, { to: step.to }, (code) => ({ type: 'MarkDevoured', code }));
    case 'endCampaign':
      return [command({ type: 'EndCampaign', result: step.result })];
    case 'playNext':
      return [command({ type: 'PlayNextScenario', scenarioId: step.scenario })];
    case 'replay': {
      const outcome = reader.outcome();
      return outcome ? [command({ type: 'ReplayScenario', outcome })] : [];
    }
    case 'byHand':
      return [{ kind: 'byHand', textKey: step.textKey }];
    case 'supplyShop': {
      const points = shopPoints(step.shop, reader.teamSize());
      return reader
        .targets('each')
        .map((code) => ({ kind: 'supplyShop', code, shop: step.shop, points }));
    }
    case 'recordNames': {
      const entries = step.names
        .filter(({ when }) => reader.holds(when))
        .map(({ code }) => reader.cardName(code));
      if (entries.length === 0) return [];
      return [command({ type: 'RecordStory', key: step.key, value: { kind: 'list', entries } })];
    }
    default:
      return assertNever(step);
  }
}

function traumaCommand(code: InvestigatorCode, kind: TraumaKind, amount: number): CampaignCommand {
  return { type: 'AddTrauma', code, kind, amount };
}

function pickedCommand(code: InvestigatorCode, change: PickedChange): CampaignCommand {
  switch (change.kind) {
    case 'awardXp':
      return { type: 'AwardXp', code, amount: change.amount };
    case 'addTrauma':
      return traumaCommand(code, change.trauma, change.amount);
    default:
      return assertNever(change);
  }
}

/** The step's command for each investigator it names, or a choice of one with `choose`. */
function changesPerTarget<S extends StepSource>(
  reader: StepReader<S>,
  step: { readonly to: StepTarget<S>; readonly choose?: true },
  commandFor: (code: InvestigatorCode) => CampaignCommand,
): ProposedChange[] {
  const commands = reader.targets(step.to).map(commandFor);
  if (!step.choose) return commands.map(command);
  return commands.length > 0 ? [{ kind: 'choice', options: commands }] : [];
}

/** `campaignCommand` as a proposed change, for a resolution or an interlude. */
export function command(campaignCommand: CampaignCommand): ProposedChange {
  return { kind: 'command', command: campaignCommand };
}
