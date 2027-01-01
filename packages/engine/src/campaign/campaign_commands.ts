import type {
  CampaignDefinitionId,
  CampaignId,
  CardCode,
  InterludeId,
  InvestigatorCode,
  ScenarioId,
  SupplyId,
} from '../ids';
import type { ChaosToken, Difficulty } from '../state';
import type {
  CampaignResult,
  InvestigatorFate,
  ScenarioOutcome,
  StoryValue,
  TraumaKind,
  XpAccount,
  XpEarnedFrom,
} from './campaign_log';

/**
 * Intents for the campaign aggregate, kept apart from the game's `Command`:
 * a campaign outlives each game and has its own event log. `handleCommand`
 * validates them against the `CampaignLog` and produces `CampaignEvent`s.
 */
export type CampaignCommand =
  | StartCampaign
  | RecordStory
  | AddChaosToken
  | RemoveChaosToken
  | AwardXp
  | SpendXp
  | AddTrauma
  | MarkKilled
  | MarkInsane
  | MarkDevoured
  | EarnCard
  | GainSupplies
  | UseSupplies
  | UseGroupSupplies
  | ReplaceInvestigator
  | LeaveCampaign
  | JoinCampaign
  | AdvanceScenario
  | PlayNextScenario
  | ReplayScenario
  | CompleteInterlude
  | EndCampaign
  | AdjustCampaign;

/** The `type` of every campaign command. */
export type CampaignCommandType = CampaignCommand['type'];

/**
 * Starts a campaign with 1–4 investigators, the starting chaos bag of the
 * chosen difficulty and the scenario order. `compileStart` builds it from
 * a `CampaignDefinition`. Produces `CampaignStarted`.
 */
export interface StartCampaign {
  readonly type: 'StartCampaign';
  readonly campaignId: CampaignId;
  /** `CampaignDefinition.id`. */
  readonly definitionId: CampaignDefinitionId;
  readonly difficulty: Difficulty;
  /** The team in seat order; the handler looks up their printed stats in the `CardDb`. */
  readonly investigators: readonly InvestigatorCode[];
  readonly chaosBag: readonly ChaosToken[];
  /** At least one `ScenarioDefinition.id`, in campaign order. */
  readonly scenarioIds: readonly ScenarioId[];
}

/**
 * Writes a story record, replacing any earlier value of the same kind
 * (crossing out a name or counting up is recording the new value). A record
 * never changes kind, which catches a resolution writing to the wrong key;
 * `AdjustCampaign` `removeStory` clears it first if it really must.
 * Produces `StoryRecorded`.
 */
export interface RecordStory {
  readonly type: 'RecordStory';
  readonly key: string;
  readonly value: StoryValue;
}

/** Adds one token to the campaign's chaos bag (a resolution or card effect). Produces `ChaosTokenAdded`. */
export interface AddChaosToken {
  readonly type: 'AddChaosToken';
  readonly token: ChaosToken;
}

/** Removes one copy of a token from the campaign's chaos bag. Produces `ChaosTokenRemoved`. */
export interface RemoveChaosToken {
  readonly type: 'RemoveChaosToken';
  readonly token: ChaosToken;
}

/**
 * Gives a living team member XP (positive integer). Produces `XpChanged` on `earned`, which keeps
 * `from`: what a resolution's table added up to `amount`.
 */
export interface AwardXp {
  readonly type: 'AwardXp';
  readonly code: InvestigatorCode;
  readonly amount: number;
  readonly from?: XpEarnedFrom;
}

/**
 * Records XP the players spent on deck upgrades (positive integer, at most
 * the XP still available). The upgrades themselves stay with the players
 * (architecture §8). Produces `XpChanged` on `spent`.
 */
export interface SpendXp {
  readonly type: 'SpendXp';
  readonly code: InvestigatorCode;
  readonly amount: number;
}

/**
 * Gives a living team member trauma (positive integer). Produces
 * `TraumaChanged`, then `InvestigatorFateChanged` when the trauma reaches
 * their health (killed) or sanity (insane), per the Rules Reference.
 */
export interface AddTrauma {
  readonly type: 'AddTrauma';
  readonly code: InvestigatorCode;
  readonly kind: TraumaKind;
  readonly amount: number;
}

/** A living team member is killed (a resolution or story effect). Produces `InvestigatorFateChanged`. */
export interface MarkKilled {
  readonly type: 'MarkKilled';
  readonly code: InvestigatorCode;
}

/** A living team member is driven insane. Produces `InvestigatorFateChanged`. */
export interface MarkInsane {
  readonly type: 'MarkInsane';
  readonly code: InvestigatorCode;
}

/** A living team member is devoured (2026 Core Set): out of the campaign like a killed one. Produces `InvestigatorFateChanged`. */
export interface MarkDevoured {
  readonly type: 'MarkDevoured';
  readonly code: InvestigatorCode;
}

/**
 * A living team member earns a story card ("the lead investigator earns the Lita Chantler card")
 * and may include it in their deck. Produces `CardEarned`.
 */
export interface EarnCard {
  readonly type: 'EarnCard';
  readonly code: InvestigatorCode;
  readonly card: CardCode;
}

/**
 * A living team member takes `count` more of `supply` on the expedition, bought in the prologue's
 * supply shop. Produces `SuppliesChanged`.
 */
export interface GainSupplies {
  readonly type: 'GainSupplies';
  readonly code: InvestigatorCode;
  readonly supply: SupplyId;
  readonly count: number;
}

/**
 * A living team member uses up `count` of the `supply` they carry and crosses it off ("each
 * investigator must use 1 provisions"); never more than they carry. Produces `SuppliesChanged`.
 */
export interface UseSupplies {
  readonly type: 'UseSupplies';
  readonly code: InvestigatorCode;
  readonly supply: SupplyId;
  readonly count: number;
}

/**
 * The group crosses off its share of a supply, split as the players chose: each of `uses` names a
 * living team member and how many of `supply` they cross off ("the investigators, as a group,
 * must cross off one provisions per investigator"). One command, so a proposal can offer each
 * split as one option. Never more than one carries. Produces one `SuppliesChanged` per use.
 */
export interface UseGroupSupplies {
  readonly type: 'UseGroupSupplies';
  readonly supply: SupplyId;
  readonly uses: readonly { readonly code: InvestigatorCode; readonly count: number }[];
}

/**
 * A player whose investigator was killed or driven insane picks a new one
 * (Rules Reference, "Campaign Play"). The new investigator takes the old
 * one's seat and starts without trauma or XP; the old one moves to
 * `formerInvestigators`. Produces `InvestigatorReplaced`.
 */
export interface ReplaceInvestigator {
  readonly type: 'ReplaceInvestigator';
  /** Code of the killed, insane or devoured team member. */
  readonly code: InvestigatorCode;
  /** The newcomer, looked up in the `CardDb` like the starting team. */
  readonly by: InvestigatorCode;
}

/** The team member `code` hands their seat to the newcomer `by` (`ReplaceInvestigator`). */
export function replaceInvestigator(
  code: InvestigatorCode,
  by: InvestigatorCode,
): ReplaceInvestigator {
  return { type: 'ReplaceInvestigator', code, by };
}

/**
 * A player leaves the campaign between scenarios (Rules Reference, "Joining or Leaving a
 * Campaign"): their team member moves to `formerInvestigators` with trauma, XP and story cards,
 * so a living one may rejoin (`JoinCampaign`). Rejects the last team member, since a campaign
 * needs one player. Produces `InvestigatorLeft`.
 */
export interface LeaveCampaign {
  readonly type: 'LeaveCampaign';
  readonly code: InvestigatorCode;
}

/**
 * A player joins the campaign between scenarios: with an investigator not used before in this
 * campaign, who starts without trauma or XP (looked up in the `CardDb` like the starting team), or
 * with one who left alive and returns with their log entry. Rejects a full team, a current team
 * member and a former one who was eliminated. Produces `InvestigatorJoined`.
 */
export interface JoinCampaign {
  readonly type: 'JoinCampaign';
  readonly code: InvestigatorCode;
}

/**
 * "Choose which scenario to play first" (The Dunwich Legacy's prologue): `scenarioId`, one of the
 * scenarios not yet reached, becomes the next one, and the others keep their order after it. A
 * `playNext` campaign step proposes it. Rejected for a scenario the campaign has reached already
 * or doesn't hold (`scenarioNotAhead`). Produces `ScenarioOrderChanged`, or nothing when it is
 * next already.
 */
export interface PlayNextScenario {
  readonly type: 'PlayNextScenario';
  readonly scenarioId: ScenarioId;
}

/**
 * The current scenario is resolved with `outcome`: it joins the played
 * scenarios, and the campaign moves on to the next one. `applyResolution`
 * sends it as the last step of a confirmed resolution; the handler only refuses it
 * past the last scenario. Produces `ScenarioPlayed` and
 * `ScenarioPositionChanged`.
 */
export interface AdvanceScenario {
  readonly type: 'AdvanceScenario';
  readonly outcome: ScenarioOutcome;
}

/**
 * "The investigators must replay this scenario" (Heart of the Elders, Part 1): the scenario
 * joins `CampaignLog.playedScenarios` as replayed with `outcome`, the resolution the players read,
 * and stays the one to play next. A resolution's `replay` step proposes it, and `applyResolution`
 * sends it instead of `AdvanceScenario`. Rejected once the campaign is complete. Produces
 * `ScenarioPlayed` with `replayed`.
 */
export interface ReplayScenario {
  readonly type: 'ReplayScenario';
  readonly outcome: ScenarioOutcome;
}

/**
 * The interlude `interludeId` has been read and written: it joins `CampaignLog.playedInterludes`,
 * so the campaign moves on to the next scenario. `applyInterlude` sends it as the last step of a
 * confirmed interlude; the handler refuses one already played. Produces `InterludePlayed`.
 */
export interface CompleteInterlude {
  readonly type: 'CompleteInterlude';
  readonly interludeId: InterludeId;
}

/**
 * The campaign ends with `result`, as the last scenario's resolution says. Sent before that
 * scenario's `AdvanceScenario`, like every resolution step. Produces `CampaignEnded`.
 */
export interface EndCampaign {
  readonly type: 'EndCampaign';
  readonly result: CampaignResult;
}

/**
 * A correction by the players ("assistant, not referee"), for what the
 * regular commands cannot undo: lowering XP or trauma, reviving an
 * investigator, deleting a story record or moving the scenario position.
 * Adding tokens, XP or records goes through the regular commands. Every
 * correction must leave the log consistent (`checkInvariants`); it
 * does not cascade, so e.g. raising trauma to the limit here is rejected
 * instead of killing the investigator - use `AddTrauma` for that.
 */
export interface AdjustCampaign {
  readonly type: 'AdjustCampaign';
  readonly adjustment: CampaignAdjustment;
}

/** The corrections an `AdjustCampaign` can make; each produces the matching regular event. */
export type CampaignAdjustment =
  | {
      readonly kind: 'xp';
      readonly code: InvestigatorCode;
      readonly account: XpAccount;
      readonly delta: number;
    }
  | {
      readonly kind: 'trauma';
      readonly code: InvestigatorCode;
      readonly trauma: TraumaKind;
      readonly delta: number;
    }
  | { readonly kind: 'fate'; readonly code: InvestigatorCode; readonly fate: InvestigatorFate }
  | { readonly kind: 'removeStory'; readonly key: string }
  | { readonly kind: 'position'; readonly position: number };
