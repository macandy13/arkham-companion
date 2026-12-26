import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { returnToSets } from '../return_to_the_circle_undone/encounter_sets';
import { DEVOURER_BELOW_CODES } from '../the_devourer_below/cards';
import { RETURN_TO_THE_DEVOURER_BELOW_CODES } from '../return_to_the_devourer_below/cards';
import { theWitchingHour } from '../the_witching_hour/scenario';
import { RETURN_TO_THE_WITCHING_HOUR_CODES } from './cards';
import { returnToTheWitchingHourResolutions } from './resolutions';

const codes = RETURN_TO_THE_WITCHING_HOUR_CODES;
const newWoods = [codes.witchTree, codes.unmarkedGraveyard];
const newArkhamWoods = [codes.hiddenPath, codes.placeOfPower, codes.bootleggingOperation];
const devourerWoods = [
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsGreatWillow,
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsLakeside,
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsCorpseRiddenClearing,
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsWoodenBridge,
];
const setupKey = 'scenario.returnToTheWitchingHour.setup';

/** One of The Witching Hour's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'dealInFront':
      // "Include the 2 new Witch-Haunted Woods … for a total of 9 possibilities"; the 4 not
      // dealt are removed from the game, which leaving them out of every zone does.
      return [{ ...step, codes: [...step.codes, ...newWoods] }];
    case 'setAside':
      // "Remove Arkham Woods (Quiet Glade) from the game" and "set each of the new Arkham
      // Woods locations aside", with the new act 4 for act 3 to bring into play.
      return [
        {
          ...step,
          codes: [
            ...step.codes.filter((code) => code !== DEVOURER_BELOW_CODES.arkhamWoodsQuietGlade),
            ...newArkhamWoods,
            codes.aCircleUnbroken,
          ],
        },
        // "You may optionally gather the Arkham Woods locations included in the Return to the
        // Devourer Below and set those aside, as well, if your collection includes them."
        {
          kind: 'choose',
          key: `${setupKey}.devourerWoods`,
          options: [
            {
              key: `${setupKey}.withDevourerWoods`,
              steps: [{ kind: 'setAside', codes: devourerWoods }],
            },
            { key: `${setupKey}.withoutDevourerWoods`, steps: [] },
          ],
        },
      ];
    case 'buildEncounterDeck':
      return [{ ...step, sets: returnToSets(step.sets) }];
    default:
      return [step];
  }
}

/**
 * Return to The Witching Hour (Return to The Circle Undone, 2021): The Witching Hour with the
 * Return to box's exceptions, as its scenario card lists them. Five of nine Witch-Haunted Woods
 * are dealt, the three new Arkham Woods wait set aside instead of Quiet Glade, and the new sets
 * replace the City of Sins, Witchcraft and Ancient Evils. Both act 4s are in play once act 3
 * advances: the new one waits set aside until then and leads to the new R5. The players choose
 * whether Return to the Devourer Below's four Arkham Woods wait set aside too, as the card allows.
 * Chaos bag, reference card and agendas are The Witching Hour's.
 */
export const returnToTheWitchingHour: ScenarioDefinition = {
  ...theWitchingHour,
  id: scenarioId('return-to-the-witching-hour'),
  setup: returnToSetup(theWitchingHour.setup, returnToStep),
  resolutions: returnToTheWitchingHourResolutions,
};
