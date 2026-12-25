import type {
  CampaignDefinition,
  CampaignDefinitionId,
  ScenarioId,
  SetupStep,
} from '@arkham/engine';

/**
 * A Return to scenario's setup: the Core Set scenario's `steps` with `change` applied to each
 * placing step, inside the branches of `when`, `choose` and `oneAtRandom` steps too, so a step the Core Set
 * setup nests (The Midnight Masks' Acolytes for 2 or more players) changes like a top-level one.
 * The Return to scenario cards list their exceptions to the Core Set setup the same way.
 */
export function returnToSetup(
  steps: readonly SetupStep[],
  change: (step: SetupStep) => SetupStep[],
): SetupStep[] {
  return steps.flatMap((step): SetupStep[] => {
    switch (step.kind) {
      case 'when':
        return [
          {
            ...step,
            then: returnToSetup(step.then, change),
            ...(step.otherwise && { otherwise: returnToSetup(step.otherwise, change) }),
          },
        ];
      case 'oneAtRandom':
        return [{ ...step, options: step.options.map((option) => returnToSetup(option, change)) }];
      case 'choose':
        return [
          {
            ...step,
            options: step.options.map((option) => ({
              ...option,
              steps: returnToSetup(option.steps, change),
            })),
          },
        ];
      default:
        return change(step);
    }
  });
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
