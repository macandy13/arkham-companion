import type { SetupStep } from '@arkham/engine';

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
