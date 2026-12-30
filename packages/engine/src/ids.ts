/**
 * Branded ID types. They are plain strings at runtime; the brand only stops
 * mixing up e.g. a card instance ID with an investigator ID at compile time.
 */
/**
 * Adds a compile-time-only tag `B` to `T`. Also used outside IDs for open-ended
 * string sets such as `Trait`.
 */
export type Brand<T, B extends string> = T & { readonly __brand: B };

/** Unique ID of one physical card on the table (see architecture "Game state"). */
export type InstanceId = Brand<string, 'InstanceId'>;
/** ID of an `Investigator` in `GameState.investigators`. */
export type InvestigatorId = Brand<string, 'InvestigatorId'>;
/** ArkhamDB card code, e.g. '01111' for the Study; `CardStats.code` and `CardInstance.code`. */
export type CardCode = Brand<string, 'CardCode'>;
/**
 * ArkhamDB card code of an investigator card, e.g. '01001' for Roland Banks.
 * Unlike `InvestigatorId` it names the investigator, not one seat in one game,
 * so the campaign log keys its team by it. A `CardCode` with a second tag, so
 * it can look up its card in the `CardDb` but a plain card code is no
 * investigator code.
 */
export type InvestigatorCode = CardCode & { readonly __investigatorCode: true };
/**
 * The printed name of a card as a player says it ("Hallway", "Swarm of Rats"),
 * for what the views show and the matchers compare. A name is not an identity:
 * several copies of a card share it, so `InstanceId` stays the exact reference.
 * Compared with `comparableName` (case and a trailing full stop do not matter).
 */
export type CardName = Brand<string, 'CardName'>;
/**
 * Where a card side's picture is on ArkhamDB, relative to its host ('/bundles/cards/01111.png');
 * `CardStats.imageSrc` and `backImageSrc`. The engine only passes it on to the views: the app
 * fetches the picture on the player's device, so card art is never bundled.
 */
export type CardImagePath = Brand<string, 'CardImagePath'>;
/**
 * The name the players give a scenario counter ("Time", "Strength of the abyss"), its key in
 * `GameState.counters`. Typed by the players, so it is open-ended like a card name.
 */
export type CounterName = Brand<string, 'CounterName'>;
/** Brands `name`, trimmed, as a `CounterName`. */
export function counterName(name: string): CounterName {
  return name.trim() as CounterName;
}
/**
 * What a card says to remember about another card until the end of the scenario ("remember that
 * those enemies are 'Ichtaca's prey'"), kept in `CardInstance.flags` (`MarkCard`) and matched by
 * `CardFilter.marked`; each mark has a translation under `cardMarks.<mark>`.
 */
export type CardMark = Brand<string, 'CardMark'>;
/** Brands `mark` as a `CardMark`. */
export function cardMark(mark: string): CardMark {
  return mark as CardMark;
}
/** ArkhamDB encounter set code, e.g. 'rats'; `CardStats.encounterCode`. */
export type EncounterSetCode = Brand<string, 'EncounterSetCode'>;
/** `ScenarioDefinition.id`, e.g. 'the-gathering'; wherever a game or campaign refers to a scenario. */
export type ScenarioId = Brand<string, 'ScenarioId'>;
/**
 * A scenario's resolution as its campaign guide numbers it, e.g. 'R1': what
 * `ScenarioEnded` records in `GameMeta.resolution`, and the key of its steps
 * in `ScenarioResolutions.byId`.
 */
export type ResolutionId = Brand<string, 'ResolutionId'>;
/**
 * `InterludeDefinition.id`, e.g. 'armitages-fate': an interlude of a campaign, which
 * `CampaignLog.playedInterludes` lists once the players have read it.
 */
export type InterludeId = Brand<string, 'InterludeId'>;

/**
 * A supply an investigator can bring on an expedition (The Forgotten Age: 'provisions', 'rope'),
 * named by its campaign's definition; counted per investigator in `CampaignInvestigator.supplies`.
 */
export type SupplyId = Brand<string, 'SupplyId'>;
/** `CampaignDefinition.id`, e.g. 'night-of-the-zealot'; `CampaignLog.definitionId`. */
export type CampaignDefinitionId = Brand<string, 'CampaignDefinitionId'>;
/** UUID (v4) identifying one game; never device-bound so it stays valid for later cloud sync (architecture "Persistence"). */
export type GameId = Brand<string, 'GameId'>;
/**
 * ID of one campaign play-through (`CampaignLog.campaignId`), chosen by the
 * caller of `compileStart`; the games of a campaign carry it as
 * `GameSummary.campaignId`.
 */
export type CampaignId = Brand<string, 'CampaignId'>;
/** ID of a map in `Board.maps` (a scenario can have several). */
export type MapId = Brand<string, 'MapId'>;
/** ID of a pending `Decision`. */
export type DecisionId = Brand<string, 'DecisionId'>;
/**
 * ID of one answer of a `Decision` (`DecisionOption.id`), unique within it; `ResolveDecision.optionId`
 * names the answer picked. A fixed answer another module reads is a constant (`PASS_OPTION`), an
 * answer per card or investigator takes the target's ID (`targetOption`), and card data names its own.
 */
export type OptionId = Brand<string, 'OptionId'>;
/** ID of a `Reminder` in `GameMeta.reminders`, numbered by the engine as it adds one. */
export type ReminderId = Brand<string, 'ReminderId'>;
/**
 * Number of an entry in a scenario's codex in the campaign guide ("([codex] 6)"), read by
 * `ReadCodexEntry`. A number, not a string, because the cards print it as one.
 */
export type CodexEntry = Brand<number, 'CodexEntry'>;
/**
 * Number of a flashback in a campaign guide (The Innsmouth Conspiracy's "Read Flashback II in the
 * Campaign Guide"), read by `ReadFlashback`. The cards print it as a Roman numeral; the app keeps
 * the number and writes it out.
 */
export type FlashbackNumber = Brand<number, 'FlashbackNumber'>;

/** Constructors that tag a plain string with the matching ID brand. */
export const instanceId = (id: string) => id as InstanceId;
export const investigatorId = (id: string) => id as InvestigatorId;
export const reminderId = (id: string) => id as ReminderId;
export const investigatorCode = (code: string) => code as InvestigatorCode;
export const cardCode = (code: string) => code as CardCode;
export const cardName = (name: string) => name as CardName;
export const cardImagePath = (path: string) => path as CardImagePath;
export const encounterSetCode = (code: string) => code as EncounterSetCode;
export const scenarioId = (id: string) => id as ScenarioId;
export const resolutionId = (id: string) => id as ResolutionId;
export const interludeId = (id: string) => id as InterludeId;
export const supplyId = (id: string) => id as SupplyId;
export const campaignDefinitionId = (id: string) => id as CampaignDefinitionId;
export const gameId = (id: string) => id as GameId;
export const campaignId = (id: string) => id as CampaignId;
export const mapId = (id: string) => id as MapId;
export const decisionId = (id: string) => id as DecisionId;
export const optionId = (id: string) => id as OptionId;
/** The option of a decision that picks `target`, named by the target's own ID. */
export const targetOption = (target: InstanceId | InvestigatorId) => target as string as OptionId;
export const codexEntry = (entry: number) => entry as CodexEntry;
export const flashbackNumber = (flashback: number) => flashback as FlashbackNumber;
