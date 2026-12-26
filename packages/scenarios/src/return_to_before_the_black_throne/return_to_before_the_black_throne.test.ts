import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  cosmosDeck,
  emptyState,
  execute,
  scenario,
  type CampaignLog,
  type CardCode,
  type CosmosInstruction,
  type GameState,
  type ResolutionId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  campaignMember,
  codesIn,
  investigators,
  investigatorSeats,
  makeCampaignLog,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  BLACK_THRONE_CODES,
  BLACK_THRONE_RESOLUTIONS,
  BLACK_THRONE_SETS,
  WHAT_MUST_BE_DONE_DECISION,
} from '../before_the_black_throne/cards';
import { COSMOS_MAP } from '../before_the_black_throne/scenario';
import { RETURN_TO_THE_CIRCLE_UNDONE_SETS } from '../return_to_the_circle_undone/encounter_sets';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import {
  RETURN_TO_BEFORE_THE_BLACK_THRONE_CODES,
  RETURN_TO_BEFORE_THE_BLACK_THRONE_RESOLUTIONS,
  returnToBeforeTheBlackThroneCards,
} from './cards';
import { returnToBeforeTheBlackThroneResolutions } from './resolutions';
import { returnToBeforeTheBlackThrone } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToBeforeTheBlackThroneCards, standardInvestigatorCards),
  scenario: returnToBeforeTheBlackThrone,
};
const returnTo = RETURN_TO_BEFORE_THE_BLACK_THRONE_CODES;

/**
 * A campaign game of Return to Before the Black Throne for two investigators whose log lists
 * `mementos` under "Mementos Discovered", past the setup steps done by hand.
 */
function started(mementos: readonly string[] = []): GameState {
  const story: CampaignLog['story'] = {
    [CIRCLE_STORY.mementosDiscovered]: { kind: 'list', entries: mementos },
  };
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators: investigatorSeats(2),
    campaign: makeCampaignLog({
      investigators: investigators(2).map(({ code, name, health, sanity }) =>
        campaignMember(code, name, health, sanity),
      ),
      story,
      scenarioIds: [returnToBeforeTheBlackThrone.id],
      position: 0,
    }),
  });
  const setUp = execute(ctx, emptyState(), setup).state;
  return runFrom(ctx, setUp, [
    answer('setupByHand:scenario.beforeTheBlackThrone.setup.emptySpace', 'done'),
    answer('setupByHand:scenario.beforeTheBlackThrone.setup.pathWinds', 'done'),
    answer('setupByHand:scenario.returnToBeforeTheBlackThrone.setup.nightgauntSteeds', 'done'),
  ]).state;
}

describe('Return to Before the Black Throne setup', () => {
  it('builds the act deck with What Must Be Done (v. II) as act 3', () => {
    expect(codesIn(started(), { kind: 'actDeck' }).at(-1)).toBe(returnTo.whatMustBeDoneTwo);
  });

  it('shuffles the three new Void locations into the Cosmos, one of them perhaps on the map already', () => {
    const state = started();
    const cosmos = [
      ...codesIn(state, { kind: 'scenarioDeck', deck: cosmosDeck }),
      ...codesIn(state, { kind: 'location', mapId: COSMOS_MAP }),
    ];

    expect(
      [returnTo.nightmareBreach, returnTo.interstellarAbyss, returnTo.windingGulf].map(
        (code) => cosmos.filter((each) => each === code).length,
      ),
    ).toEqual([1, 1, 1]);
  });

  it('asks the players to trade 2 of the reference card’s resources for the Nightgaunt Steeds', () => {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const setUp = execute(ctx, emptyState(), setup).state;

    expect(setUp.pending.map((decision) => decision.id)).toContain(
      'setupByHand:scenario.returnToBeforeTheBlackThrone.setup.nightgauntSteeds',
    );
  });

  it('builds the encounter deck with the Unspeakable Fate and Impending Evils instead of Inexorable Fate and Ancient Evils', () => {
    const setsInDeck = new Set(
      codesIn(started(), { kind: 'encounterDeck' }).map(
        (code) => cardStats(ctx.cards, cardCode(code)).encounterCode,
      ),
    );
    const sets = RETURN_TO_THE_CIRCLE_UNDONE_SETS;

    expect(
      [BLACK_THRONE_SETS.inexorableFate, BLACK_THRONE_SETS.ancientEvils].filter((set) =>
        setsInDeck.has(set),
      ),
    ).toEqual([]);
    expect(
      [sets.unspeakableFate, sets.impendingEvils].filter((set) => !setsInDeck.has(set)),
    ).toEqual([]);
  });
});

describe('Return to Before the Black Throne act 3 (v. II)', () => {
  const advanceToTheEnd = [
    { type: 'Advance', deck: 'act' },
    { type: 'Advance', deck: 'act' },
    { type: 'Advance', deck: 'act' },
  ] as const;

  it.each<{ mementos: string[]; offered: string[] }>([
    // One pipers memento is not enough: R2 needs two of the three (before_the_black_throne/cards.ts).
    {
      mementos: ['Strange Incantation', 'Bloody Tree Carvings', 'Mesmerizing Flute'],
      offered: ['incantation', 'blackBook'],
    },
    {
      mementos: [
        'Strange Incantation',
        'Bloody Tree Carvings',
        'Scrap of Torn Shadow',
        'Wisp of Spectral Mist',
      ],
      offered: ['barrier', 'incantation', 'blackBook'],
    },
    { mementos: ['Strange Incantation', 'Scrap of Torn Shadow'], offered: [] },
  ])('offers $offered when the investigators found $mementos', ({ mementos, offered }) => {
    const after = runFrom(ctx, started(mementos), advanceToTheEnd).state;

    expect(after.pending[0]?.options.map((option) => option.id) ?? []).toEqual(offered);
  });

  it('ends with Resolution 6 when the investigators bind Azathoth with the incantation and the carvings', () => {
    const after = runFrom(ctx, started(['Strange Incantation', 'Bloody Tree Carvings']), [
      ...advanceToTheEnd,
      answer(WHAT_MUST_BE_DONE_DECISION, 'incantation'),
    ]).state;

    expect(after.meta.resolution).toBe(RETURN_TO_BEFORE_THE_BLACK_THRONE_RESOLUTIONS.incantation);
  });

  it('ends with Resolution 4 without asking when only one of the two mementos was found', () => {
    const after = runFrom(ctx, started(['Strange Incantation']), advanceToTheEnd).state;

    expect(after.meta.resolution).toBe(BLACK_THRONE_RESOLUTIONS.theBlackBook);
  });
});

describe('Return to Before the Black Throne resolutions', () => {
  it('records that Azathoth slumbers, gives each investigator 5 experience, 1 physical and 1 mental trauma, and wins the campaign with Resolution 6', () => {
    const ending: ResolutionId = RETURN_TO_BEFORE_THE_BLACK_THRONE_RESOLUTIONS.incantation;
    const ended = runFrom(ctx, started(), [{ type: 'EndScenario', resolution: ending }]).state;
    const changes =
      campaign.proposeResolution(ctx, ended, returnToBeforeTheBlackThroneResolutions, {
        kind: 'resolution',
        id: ending,
      }) ?? [];
    const lines = changes.flatMap((change) => {
      if (change.kind !== 'command') return [];
      const { command } = change;
      switch (command.type) {
        case 'RecordStory':
          return [`RecordStory ${command.key}`];
        case 'AwardXp':
          return [`AwardXp ${command.code} ${command.amount}`];
        case 'AddTrauma':
          return [`AddTrauma ${command.code} ${command.amount} ${command.kind}`];
        case 'EndCampaign':
          return [`EndCampaign ${command.result}`];
        default:
          return [];
      }
    });

    expect(lines).toEqual([
      `RecordStory ${CIRCLE_STORY.azathothSlumbers}`,
      'AwardXp tank 5',
      'AwardXp seeker 5',
      'AddTrauma tank 1 physical',
      'AddTrauma seeker 1 physical',
      'AddTrauma tank 1 mental',
      'AddTrauma seeker 1 mental',
      'EndCampaign won',
    ]);
  });
});

describe("Return to Before the Black Throne's Cosmos locations", () => {
  it.each<{ name: string; location: CardCode; cosmos: CosmosInstruction }>([
    {
      name: 'Nightmare Breach: "in a direction of your choice, but only onto a spot where an empty space exists"',
      location: returnTo.nightmareBreach,
      cosmos: { connect: 'anyDirectionOntoEmptySpace' },
    },
    {
      name: 'Interstellar Abyss: "in the direction nearest to The Black Throne"',
      location: returnTo.interstellarAbyss,
      cosmos: { connect: { nearestTo: BLACK_THRONE_CODES.theBlackThrone } },
    },
    {
      name: 'Winding Gulf: "to the leftmost revealed location in a direction of your choice"',
      location: returnTo.windingGulf,
      cosmos: { connect: 'leftmostRevealed' },
    },
  ])('connects $name', ({ location, cosmos }) => {
    expect(cardStats(ctx.cards, location).cosmos).toEqual(cosmos);
  });
});
