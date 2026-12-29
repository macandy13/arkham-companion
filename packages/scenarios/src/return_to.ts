import type {
  CampaignDefinition,
  CampaignDefinitionId,
  EncounterSetCode,
  ScenarioId,
  SetupStep,
} from '@arkham/engine';

/**
 * What a Return to scenario changes in the original setup, as its scenario card lists it:
 * - `setSwaps`: the box's new encounter sets in place of the originals it replaces, in every
 *   encounter deck the setup builds (Return to The Forgotten Age's Return to Rainforest for
 *   Rainforest), which every scenario of the box shares;
 * - `addedSets`: the scenario's own Return to set, shuffled into the encounter deck too;
 * - `change`: the scenario's other exceptions, step by step. It sees an encounter deck step with
 *   the sets above already in place, so it lists only what is its own.
 */
export interface ReturnToChanges {
  readonly setSwaps?: ReadonlyMap<EncounterSetCode, EncounterSetCode>;
  readonly addedSets?: readonly EncounterSetCode[];
  readonly change?: (step: SetupStep) => SetupStep[];
}

/**
 * A Return to scenario's setup: the original scenario's `steps` with `changes` applied to each
 * placing step, inside the branches of `when`, `choose` and `oneAtRandom` steps too, so a step the
 * original setup nests (The Midnight Masks' Acolytes for 2 or more players) changes like a
 * top-level one.
 */
export function returnToSetup(steps: readonly SetupStep[], changes: ReturnToChanges): SetupStep[] {
  return steps.flatMap((step): SetupStep[] => {
    switch (step.kind) {
      case 'when':
        return [
          {
            ...step,
            then: returnToSetup(step.then, changes),
            ...(step.otherwise && { otherwise: returnToSetup(step.otherwise, changes) }),
          },
        ];
      case 'oneAtRandom':
        return [{ ...step, options: step.options.map((option) => returnToSetup(option, changes)) }];
      case 'choose':
        return [
          {
            ...step,
            options: step.options.map((option) => ({
              ...option,
              steps: returnToSetup(option.steps, changes),
            })),
          },
        ];
      case 'buildEncounterDeck':
        return (changes.change ?? keep)(withReturnToSets(step, changes));
      default:
        return (changes.change ?? keep)(step);
    }
  });
}

/** `step`'s sets with the box's swaps made and the scenario's own sets added. */
function withReturnToSets(
  step: Extract<SetupStep, { kind: 'buildEncounterDeck' }>,
  { setSwaps, addedSets = [] }: ReturnToChanges,
): SetupStep {
  return {
    ...step,
    sets: [...step.sets.map((set) => setSwaps?.get(set) ?? set), ...addedSets],
  };
}

function keep(step: SetupStep): SetupStep[] {
  return [step];
}

/**
 * A Return to box's campaign: `campaign` with each of its scenarios swapped for the Return to
 * version `versions` names (by the original's id), in the campaign's order and in each interlude's
 * `afterScenario`, so the interludes, the log and the chaos bag stay the campaign's own. The Return
 * to campaign guides keep the original interludes between their scenarios (Return to The Forgotten
 * Age reads Restless Nights after Return to The Untamed Wilds).
 */
export function returnToCampaign(
  campaign: CampaignDefinition,
  id: CampaignDefinitionId,
  versions: ReadonlyMap<ScenarioId, ScenarioId>,
): CampaignDefinition {
  const version = (scenario: ScenarioId) => versions.get(scenario) ?? scenario;
  return {
    ...campaign,
    id,
    scenarios: campaign.scenarios.map(version),
    ...(campaign.interludes && {
      interludes: campaign.interludes.map((interlude) => {
        const { afterScenario } = interlude;
        if (afterScenario === undefined) return interlude;
        return {
          ...interlude,
          afterScenario:
            typeof afterScenario === 'string' ? version(afterScenario) : afterScenario.map(version),
        };
      }),
    }),
  };
}
