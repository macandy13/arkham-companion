import { CAMPAIGNS, playerCardDefs, SCENARIOS, type PlayableCampaign } from '@arkham/scenarios';
import type {
  CampaignDefinition,
  CampaignDefinitionId,
  CardCode,
  CardDb,
  ResolutionId,
  ScenarioDefinition,
  ScenarioId,
} from '@arkham/engine';
import { cardDbWith } from '@arkham/engine';
import { interludeTestCampaign } from './interlude_test_campaign';

/** A scenario's cards plus the player cards the players can attach (`playerCardDefs`). */
function withPlayerCards(cards: CardDb): CardDb {
  return cardDbWith(cards, playerCardDefs);
}

/** A scenario the wizard can start: its definition plus the card data the engine needs to run it. */
export interface ScenarioEntry {
  id: string;
  /** i18n key of the display name; scenario names are UI strings, not card text. */
  nameKey: string;
  definition: ScenarioDefinition;
  cards: CardDb;
  /** The packs holding its own cards when they are not its campaign's (`PlayableScenario.packCodes`). */
  packCodes?: readonly string[];
}

/** A campaign the wizard can start; it begins with the first scenario of `definition`. */
export interface CampaignEntry {
  id: string;
  nameKey: string;
  /** Scenario order and chaos bags; `StartCampaign` is compiled from it. */
  definition: CampaignDefinition;
  /**
   * Prefix of the i18n keys that put its story records into words on the log page: a list's
   * heading at `<storyKey>.<record>`, a flag's note at `<storyKey>.<record>.yes` or `.no`; an
   * interlude's name at `<storyKey>.interludes.<id>`.
   */
  storyKey: string;
  /**
   * ArkhamDB codes of the packs that contain the campaign (`PackDef.code`); the settings offer
   * only these packs for the collection, since the app plays no other campaign yet.
   */
  packCodes: readonly string[];
}

/**
 * Every playable scenario (`SCENARIOS`), with the player cards the players can attach. The wizard
 * only reads this list.
 */
export const scenarioCatalog: readonly ScenarioEntry[] = SCENARIOS.map(
  ({ definition, cards, textKey, packCodes }) => ({
    id: definition.id,
    nameKey: `scenarios.${textKey}`,
    definition,
    cards: withPlayerCards(cards),
    ...(packCodes === undefined ? {} : { packCodes }),
  }),
);

/** The wizard's entry of a playable campaign itself, without its Return to version. */
function campaignEntry({ definition, textKey, packCodes }: PlayableCampaign): CampaignEntry {
  return {
    id: definition.id,
    nameKey: `campaigns.${textKey}`,
    definition,
    storyKey: `story.${textKey}`,
    packCodes,
  };
}

/**
 * The campaigns the collection lists packs under (`CAMPAIGNS`), each once: a Return to version
 * shares its campaign's packs, so it has no place of its own there.
 */
export const collectionCampaigns: readonly CampaignEntry[] = CAMPAIGNS.map(campaignEntry);

/**
 * Every playable campaign the wizard can start: each of `CAMPAIGNS`, followed by its Return to
 * version (`PlayableCampaign.returnTo`), which keeps the campaign's log words.
 */
export const campaignCatalog: readonly CampaignEntry[] = CAMPAIGNS.flatMap((playable) => {
  const campaign = campaignEntry(playable);
  const { returnTo } = playable;
  return returnTo === undefined
    ? [campaign]
    : [
        campaign,
        {
          id: returnTo.definition.id,
          nameKey: `campaigns.${returnTo.textKey}`,
          definition: returnTo.definition,
          storyKey: campaign.storyKey,
          packCodes: returnTo.packCodes,
        },
      ];
});

/** The scenario with `id`, if the catalog has it. */
export function findScenario(id: ScenarioId): ScenarioEntry | undefined {
  return scenarioCatalog.find((entry) => entry.id === id);
}

/** The campaign whose scenarios include `id`, if the catalog has one; none for a standalone scenario. */
export function findCampaignOfScenario(id: ScenarioId): CampaignEntry | undefined {
  return campaignCatalog.find((entry) => entry.definition.scenarios.includes(id));
}

/**
 * The number the campaign guide gives resolution `id` ("R2" → "2"): ids are numbered like the
 * guide's, so the screens write the number.
 */
export function resolutionNumber(id: ResolutionId): string {
  return /\d+$/.exec(id)?.[0] ?? id;
}

/** Resolution `id`'s key in a row of resolutions, as the guide marks it: "R2". */
export function resolutionMark(id: ResolutionId): string {
  return `R${resolutionNumber(id)}`;
}

/**
 * Campaigns only the end-to-end tests open (`interludeTestCampaign`): in their build alone, and
 * never in `campaignCatalog`, so the wizard and the settings don't offer them.
 */
const testCampaigns: readonly CampaignEntry[] =
  import.meta.env.MODE === 'e2e' ? [interludeTestCampaign] : [];

/** The campaign with definition id `id`, if the catalog (or an E2E build's test campaigns) has it. */
export function findCampaign(id: CampaignDefinitionId): CampaignEntry | undefined {
  return [...campaignCatalog, ...testCampaigns].find((entry) => entry.id === id);
}

/**
 * The printed name of the scenario card `code`, such as a story card a campaign's investigator
 * earned, from whichever scenario of the catalog has it; the code itself if none does.
 */
export function scenarioCardName(code: CardCode): string {
  for (const entry of scenarioCatalog) {
    const card = entry.cards.get(code);
    if (card) return card.name;
  }
  return code;
}
