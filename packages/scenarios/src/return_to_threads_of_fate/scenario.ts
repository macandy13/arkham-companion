import { setAsideHarbinger } from '../the_forgotten_age/harbinger';
import { scenarioId, type CardCode, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS } from '../return_to_the_forgotten_age/encounter_sets';
import { THREADS_OF_FATE_CODES } from '../threads_of_fate/cards';
import { threadsOfFate } from '../threads_of_fate/scenario';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES } from '../return_to_the_doom_of_eztli/cards';
import { RETURN_TO_THREADS_OF_FATE_CODES } from './cards';
import { returnToThreadsOfFateResolutions } from './resolutions';

const codes = RETURN_TO_THREADS_OF_FATE_CODES;
const setupKey = 'scenario.returnToThreadsOfFate.setup';

/** Puts `replacement` in place of the act `code` in whichever act deck holds it. */
function replace(code: CardCode, replacement: CardCode): SetupStep {
  return { kind: 'replaceDeckCard', code, with: replacement };
}

/**
 * The Harbinger of Valusia (The Sleeper Returns), set aside with its logged damage for the act 2s
 * that spawn it.
 */
const harbinger = setAsideHarbinger(RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia);

/**
 * The fourth, "g/h" act deck's versions, by the investigators' choice. Finding the source named
 * in the Advertiser's story: Search for the Source and 1 of the 2 Seeking Trouble at random.
 * Finding the root of the problem: Search for the Meaning and 1 of the 2 The Overgrown Estate at
 * random. Each act 2 leads to its own act 3 (its reverse side says "Advance to Act 3g – …"):
 * Impossible Pursuit after the one whose reverse side is the act's own, Discover the Truth after
 * the one whose reverse side is a card of its own. So the deck holds that act 3 only and advances
 * in order, and the cards an act's reverse side brings into play wait set aside. The Harbinger of
 * Valusia (The Sleeper Returns), which the Impossible Pursuit versions' act 2 searches the
 * collection for, waits set aside too (`harbinger`), so the players can put it into play from
 * there.
 */
const ghActDeck: SetupStep = {
  kind: 'choose',
  key: `${setupKey}.anotherExpedition`,
  options: [
    {
      key: `${setupKey}.findTheSource`,
      steps: [
        { kind: 'setAside', codes: [codes.merleGarvin] },
        {
          kind: 'oneAtRandom',
          options: [
            harbinger,
            [
              replace(codes.seekingTroubleHarbinger, codes.seekingTroubleDocks),
              replace(codes.impossiblePursuit, codes.discoverTheTruth),
              { kind: 'setAside', codes: [codes.loadingDocks] },
            ],
          ],
        },
      ],
    },
    {
      key: `${setupKey}.findTheRoot`,
      steps: [
        replace(codes.searchForTheSource, codes.searchForTheMeaning),
        { kind: 'setAside', codes: [codes.theHastingsEstate] },
        {
          kind: 'oneAtRandom',
          options: [
            [
              replace(codes.seekingTroubleHarbinger, codes.theOvergrownEstateHarbinger),
              ...harbinger,
            ],
            [
              replace(codes.seekingTroubleHarbinger, codes.theOvergrownEstateFreeman),
              replace(codes.impossiblePursuit, codes.discoverTheTruth),
              { kind: 'setAside', codes: [codes.clintonFreeman] },
            ],
          ],
        },
      ],
    },
  ],
};

/** One of Threads of Fate's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'setAside':
      // The setup's own set-aside cards (the Town Hall's step, not an act deck's branch) gain Veda
      // Whitsley, and the fourth deck is built right after the other three.
      return step.codes.includes(THREADS_OF_FATE_CODES.townHall)
        ? [{ ...step, codes: [...step.codes, codes.vedaWhitsley] }, ghActDeck]
        : [step];
    default:
      return [step];
  }
}

/**
 * Return to Threads of Fate (Return to The Forgotten Age, 2020): Threads of Fate with the Return
 * to box's exceptions, as its scenario card lists them. A fourth act deck, "g/h", runs beside the
 * other three ("Four Acts, Four Threads"), built from the investigators' choice (`ghActDeck`);
 * Veda Whitsley waits set aside; the Cult of Pnakotus replaces the Dark Cult. Agendas, reference
 * card and chaos bags are Threads of Fate's; the resolution adds the fourth thread
 * (`returnToThreadsOfFateResolutions`).
 */
export const returnToThreadsOfFate: ScenarioDefinition = {
  ...threadsOfFate,
  id: scenarioId('return-to-threads-of-fate'),
  furtherActDecks: [
    ...(threadsOfFate.furtherActDecks ?? []),
    [codes.searchForTheSource, codes.seekingTroubleHarbinger, codes.impossiblePursuit],
  ],
  setup: returnToSetup(threadsOfFate.setup, {
    setSwaps: RETURN_TO_THE_FORGOTTEN_AGE_SET_SWAPS,
    change: returnToStep,
  }),
  resolutions: returnToThreadsOfFateResolutions,
};
