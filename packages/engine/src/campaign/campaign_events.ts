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
  CampaignInvestigator,
  CampaignResult,
  InvestigatorFate,
  ScenarioOutcome,
  StoryValue,
  TraumaKind,
  XpAccount,
  XpEarnedFrom,
} from './campaign_log';

/**
 * Facts of the campaign aggregate. Like the game's `Event`s they carry
 * everything `applyEvent` needs, so replaying a stored campaign log never
 * validates or looks anything up. Regular commands and `AdjustCampaign`
 * corrections produce the same events.
 */
export type CampaignEvent =
  | CampaignStarted
  | StoryRecorded
  | StoryRecordRemoved
  | ChaosTokenAdded
  | ChaosTokenRemoved
  | XpChanged
  | TraumaChanged
  | InvestigatorFateChanged
  | CardEarned
  | SuppliesChanged
  | InvestigatorReplaced
  | InvestigatorLeft
  | InvestigatorJoined
  | ScenarioPlayed
  | ScenarioPositionChanged
  | ScenarioOrderChanged
  | InterludePlayed
  | CampaignEnded;

/** A campaign began; replaces the whole log. Produced by `StartCampaign`. */
export interface CampaignStarted {
  readonly type: 'CampaignStarted';
  readonly campaignId: CampaignId;
  readonly definitionId: CampaignDefinitionId;
  readonly difficulty: Difficulty;
  /** Already in their starting state: no trauma, no XP, alive. */
  readonly investigators: readonly CampaignInvestigator[];
  readonly chaosBag: readonly ChaosToken[];
  readonly scenarioIds: readonly ScenarioId[];
}

/** A story record was written or overwritten. Produced by `RecordStory`. */
export interface StoryRecorded {
  readonly type: 'StoryRecorded';
  readonly key: string;
  readonly value: StoryValue;
}

/** A story record was deleted. Produced by `AdjustCampaign` `removeStory`. */
export interface StoryRecordRemoved {
  readonly type: 'StoryRecordRemoved';
  readonly key: string;
}

/** One token went into the chaos bag. Produced by `AddChaosToken`. */
export interface ChaosTokenAdded {
  readonly type: 'ChaosTokenAdded';
  readonly token: ChaosToken;
}

/** One copy of a token left the chaos bag. Produced by `RemoveChaosToken`. */
export interface ChaosTokenRemoved {
  readonly type: 'ChaosTokenRemoved';
  readonly token: ChaosToken;
}

/**
 * An XP total changed by `delta`. Produced by `AwardXp` (with its `from`, which replay never reads),
 * `SpendXp` and `AdjustCampaign` `xp`.
 */
export interface XpChanged {
  readonly type: 'XpChanged';
  readonly code: InvestigatorCode;
  readonly account: XpAccount;
  readonly delta: number;
  readonly from?: XpEarnedFrom;
}

/** A trauma count changed by `delta`. Produced by `AddTrauma` and `AdjustCampaign` `trauma`. */
export interface TraumaChanged {
  readonly type: 'TraumaChanged';
  readonly code: InvestigatorCode;
  readonly kind: TraumaKind;
  readonly delta: number;
}

/**
 * A team member's fate changed. Produced by `MarkKilled`, `MarkInsane`, `MarkDevoured`,
 * `AddTrauma` reaching the limit and `AdjustCampaign` `fate`.
 */
export interface InvestigatorFateChanged {
  readonly type: 'InvestigatorFateChanged';
  readonly code: InvestigatorCode;
  readonly fate: InvestigatorFate;
}

/** A team member earned a story card (`CampaignInvestigator.earnedCards`). Produced by `EarnCard`. */
export interface CardEarned {
  readonly type: 'CardEarned';
  readonly code: InvestigatorCode;
  readonly card: CardCode;
}

/**
 * A team member's count of `supply` changed by `delta` (`CampaignInvestigator.supplies`): more
 * from `GainSupplies`, fewer from `UseSupplies`.
 */
export interface SuppliesChanged {
  readonly type: 'SuppliesChanged';
  readonly code: InvestigatorCode;
  readonly supply: SupplyId;
  readonly delta: number;
}

/**
 * A killed, insane or devoured team member left the team for a new investigator in
 * the same seat. Produced by `ReplaceInvestigator`.
 */
export interface InvestigatorReplaced {
  readonly type: 'InvestigatorReplaced';
  /** Code of the investigator who moves to `formerInvestigators`. */
  readonly code: InvestigatorCode;
  /** The newcomer in their starting state. */
  readonly by: CampaignInvestigator;
}

/** A team member moved to `formerInvestigators`, their seat freed. Produced by `LeaveCampaign`. */
export interface InvestigatorLeft {
  readonly type: 'InvestigatorLeft';
  readonly code: InvestigatorCode;
}

/**
 * An investigator took the last seat of the team: a newcomer in their starting state, or a former
 * one, who leaves `formerInvestigators`, as they left. Produced by `JoinCampaign`.
 */
export interface InvestigatorJoined {
  readonly type: 'InvestigatorJoined';
  readonly investigator: CampaignInvestigator;
}

/**
 * A scenario was resolved and joins `CampaignLog.playedScenarios`. Produced by `AdvanceScenario`,
 * and by `ReplayScenario` with `replayed`, when the investigators must play it again.
 */
export interface ScenarioPlayed {
  readonly type: 'ScenarioPlayed';
  readonly scenarioId: ScenarioId;
  readonly outcome: ScenarioOutcome;
  readonly replayed?: true;
}

/** An interlude was read and joins `CampaignLog.playedInterludes`. Produced by `CompleteInterlude`. */
export interface InterludePlayed {
  readonly type: 'InterludePlayed';
  readonly interludeId: InterludeId;
}

/** The campaign ended with `result` (`CampaignLog.result`). Produced by `EndCampaign`. */
export interface CampaignEnded {
  readonly type: 'CampaignEnded';
  readonly result: CampaignResult;
}

/**
 * The scenarios ahead were put in a new order (`CampaignLog.scenarioIds`, the played ones and the
 * position unchanged). Produced by `PlayNextScenario`.
 */
export interface ScenarioOrderChanged {
  readonly type: 'ScenarioOrderChanged';
  readonly scenarioIds: readonly ScenarioId[];
}

/** The scenario position moved. Produced by `AdvanceScenario` and `AdjustCampaign` `position`. */
export interface ScenarioPositionChanged {
  readonly type: 'ScenarioPositionChanged';
  readonly position: number;
}
