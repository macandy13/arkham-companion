import {
  cardStats,
  scenarioId,
  type CardCode,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { DEVOURER_BELOW_CODES, DEVOURER_BELOW_SETS } from '../the_devourer_below/cards';
import { theDevourerBelow } from '../the_devourer_below/scenario';
import { GATHERING_SETS } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS } from '../the_midnight_masks/cards';
import { ZEALOT_STORY } from '../night_of_the_zealot/story';
import { RETURN_TO_THE_MIDNIGHT_MASKS_CODES } from '../return_to_the_midnight_masks/cards';
import {
  RETURN_TO_THE_DEVOURER_BELOW_CODES,
  RETURN_TO_THE_DEVOURER_BELOW_SETS,
  returnToTheDevourerBelowCards,
} from './cards';

const codes = RETURN_TO_THE_DEVOURER_BELOW_CODES;
const core = DEVOURER_BELOW_CODES;
const sets = RETURN_TO_THE_DEVOURER_BELOW_SETS;
const masks = RETURN_TO_THE_MIDNIGHT_MASKS_CODES;

/** The four new Arkham Woods, picked from with the Core Set's six. */
const newWoods: readonly CardCode[] = [
  codes.arkhamWoodsGreatWillow,
  codes.arkhamWoodsLakeside,
  codes.arkhamWoodsCorpseRiddenClearing,
  codes.arkhamWoodsWoodenBridge,
];

/** The Core Set encounter sets the Return to box replaces, each with its new set. */
const replacedSets = new Map([
  [GATHERING_SETS.ghouls, sets.ghoulsOfUmordhoth],
  [MIDNIGHT_MASKS_SETS.darkCult, sets.theDevourersCult],
]);

/**
 * Return to the Midnight Masks' unique enemies that can be recorded under "Cultists Who Got Away"
 * besides the Core Set's: its three Cultists and Narôgath. Each one listed is set aside like the
 * Core Set's, so act 1's reverse side spawns it at the Main Path.
 */
const setAsideReturnToCultists: readonly SetupStep[] = [
  masks.jeremiahPierce,
  masks.billyCooper,
  masks.almaHill,
  masks.narogath,
].map((code) => ({
  kind: 'when',
  condition: {
    kind: 'story',
    story: {
      kind: 'listsName',
      key: ZEALOT_STORY.cultistsWhoGotAway,
      name: cardStats(returnToTheDevourerBelowCards, code).name,
    },
  },
  then: [{ kind: 'setAside', codes: [code] }],
}));

/** One of The Devourer Below's setup steps as the Return to box changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      return step.atRandom === undefined
        ? [step]
        : [
            {
              ...step,
              atRandom: { ...step.atRandom, codes: [...step.atRandom.codes, ...newWoods] },
              connections: [
                ...(step.connections ?? []),
                // The Main Path "is connected to each other Woods location", the new ones too.
                ...newWoods.map((woods) => ({ from: core.mainPath, to: woods, oneWay: true })),
              ],
            },
          ];
    case 'setAside':
      return step.codes.includes(core.umordhoth)
        ? [
            step,
            { kind: 'attach', code: codes.vaultOfEarthlyDemise, to: core.umordhoth },
            ...setAsideReturnToCultists,
          ]
        : [step];
    case 'buildEncounterDeck':
      return step.sets.includes(DEVOURER_BELOW_SETS.theDevourerBelow)
        ? [
            {
              ...step,
              sets: [
                ...step.sets.map((set) => replacedSets.get(set) ?? set),
                sets.returnToTheDevourerBelow,
              ],
            },
          ]
        : [step];
    default:
      return [step];
  }
}

/**
 * Return to the Devourer Below (Return to the Night of the Zealot, 2017): The Devourer Below with
 * the Return to box's exceptions, as its scenario card lists them. The 4 Arkham Woods are picked
 * at random from 10, the Core Set's six and the four new ones; Ghouls of Umôrdhoth replaces
 * Ghouls and the Devourer's Cult the Dark Cult, besides the scenario's own new set; Return to the
 * Midnight Masks' Cultists and Narôgath are set aside when they got away, like the Core Set's.
 * The Vault of Earthly Demise, the scenario card's back, is attached to the set-aside Umôrdhoth:
 * it makes him stronger for each act left when he enters play. Chaos bags, reference card,
 * agendas, acts and resolutions are The Devourer Below's.
 */
export const returnToTheDevourerBelow: ScenarioDefinition = {
  ...theDevourerBelow,
  id: scenarioId('return-to-the-devourer-below'),
  setup: returnToSetup(theDevourerBelow.setup, { change: returnToStep }),
};
