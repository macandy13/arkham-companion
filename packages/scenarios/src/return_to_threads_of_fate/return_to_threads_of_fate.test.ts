import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  emptyState,
  execute,
  investigatorId,
  scenario,
  type CardCode,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  daisyMember,
  makeCampaignLog,
  namesIn,
  resolutionSummary,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_STORY,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  RETURN_TO_THREADS_OF_FATE_CODES,
  returnToThreadsOfFate,
  returnToThreadsOfFateCards,
  returnToThreadsOfFateResolutions,
  THREADS_OF_FATE_CODES,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToThreadsOfFateCards, zealotInvestigatorCards),
  scenario: returnToThreadsOfFate,
};
const codes = RETURN_TO_THREADS_OF_FATE_CODES;
const original = THREADS_OF_FATE_CODES;
const story = FORGOTTEN_AGE_STORY;
const harbingerOfValusia = RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const setAside = { kind: 'setAside' } as const;
const fourthActDeck = { kind: 'actDeck', number: 4 } as const;
/** The players' answers to the setup's question for the "g/h" deck. */
type ExpeditionChoice =
  | 'scenario.returnToThreadsOfFate.setup.findTheSource'
  | 'scenario.returnToThreadsOfFate.setup.findTheRoot';

/**
 * Roland's and Daisy's game of Return to Threads of Fate, Roland leading, with the relic given to
 * Alejandro, stopping Ichtaca, searching for Alejandro alone and answering the "g/h" deck's
 * question with `expedition`, the setup's by-hand step done.
 */
function started(
  expedition: ExpeditionChoice = 'scenario.returnToThreadsOfFate.setup.findTheSource',
  seed = 1,
): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators: [
      { id: roland, code: rolandBanks.code },
      { id: daisy, code: daisyWalker.code },
    ],
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story: { [story.gaveRelicToAlejandro]: { kind: 'flag', value: true } },
      scenarioIds: [returnToThreadsOfFate.id],
    }),
    choices: {
      'scenario.threadsOfFate.setup.ichtaca': 'scenario.threadsOfFate.setup.stopHer',
      'scenario.threadsOfFate.setup.alejandro': 'scenario.threadsOfFate.setup.searchAlone',
      'scenario.returnToThreadsOfFate.setup.anotherExpedition': expedition,
    },
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    answer('setupByHand:scenario.threadsOfFate.setup.fromTheDecks', 'done'),
  );
}

/** The different "g/h" decks that setups with seeds 1 to 8 build for `expedition`, sorted. */
function fourthDecksBuilt(expedition: ExpeditionChoice): string[][] {
  const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
    codesIn(started(expedition, seed), fourthActDeck).join(' '),
  );
  return [...new Set(decks)].sort().map((deck) => deck.split(' '));
}

describe('Return to Threads of Fate setup', () => {
  it.each<{ expedition: ExpeditionChoice; versions: CardCode[][] }>([
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheSource',
      versions: [
        [codes.searchForTheSource, codes.seekingTroubleHarbinger, codes.impossiblePursuit],
        [codes.searchForTheSource, codes.seekingTroubleDocks, codes.discoverTheTruth],
      ],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheRoot',
      versions: [
        [codes.searchForTheMeaning, codes.theOvergrownEstateHarbinger, codes.impossiblePursuit],
        [codes.searchForTheMeaning, codes.theOvergrownEstateFreeman, codes.discoverTheTruth],
      ],
    },
  ])(
    'builds the fourth, "g/h" act deck of either of two versions for $expedition',
    ({ expedition, versions }) => {
      expect(fourthDecksBuilt(expedition)).toEqual(versions.map((deck) => [...deck]).sort());
    },
  );

  it.each<{ expedition: ExpeditionChoice; seed: number; act2: CardCode; waiting: CardCode[] }>([
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheSource',
      seed: 6,
      act2: codes.seekingTroubleDocks,
      waiting: [codes.merleGarvin, codes.loadingDocks],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheSource',
      seed: 1,
      act2: codes.seekingTroubleHarbinger,
      waiting: [codes.merleGarvin, harbingerOfValusia],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheRoot',
      seed: 6,
      act2: codes.theOvergrownEstateFreeman,
      waiting: [codes.theHastingsEstate, codes.clintonFreeman],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheRoot',
      seed: 1,
      act2: codes.theOvergrownEstateHarbinger,
      waiting: [codes.theHastingsEstate, harbingerOfValusia],
    },
  ])(
    'sets aside the cards the "g/h" acts bring into play: with $act2 (seed $seed), $waiting',
    ({ expedition, seed, act2, waiting }) => {
      const state = started(expedition, seed);

      expect(codesIn(state, fourthActDeck)).toContain(act2);
      for (const code of waiting) expect(codesIn(state, setAside)).toContain(code);
    },
  );

  it('sets aside Veda Whitsley with the Town Hall', () => {
    const state = started();

    expect(codesIn(state, setAside)).toContain(codes.vedaWhitsley);
    expect(codesIn(state, setAside)).toContain(original.townHall);
  });

  it('shuffles the Cult of Pnakotus in instead of the Dark Cult', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect(deck.filter((name) => name === 'Brotherhood Acolyte')).toHaveLength(3);
    expect(deck.filter((name) => name === 'Stolen Mind')).toHaveLength(1);
    expect(deck.filter((name) => name === 'From Another Time')).toHaveLength(2);
    expect(deck).not.toContain('Acolyte');
    expect(deck).not.toContain('Mysterious Chanting');
  });
});

describe('Return to Threads of Fate act 3s', () => {
  /**
   * Advances act deck `number` (1, the first, when left out) from its act 1 past its act 3, the
   * lead taking the first option of what a back asks (who gets Ichtaca, with everyone in Rivertown).
   */
  function completeDeck(game: GameState, number?: 2 | 3 | 4): GameState {
    const advance = { type: 'Advance', deck: 'act', ...(number && { number }) } as const;
    const answered = (state: GameState): GameState => {
      const asked = state.pending[0];
      const option = asked?.options[0];
      if (asked === undefined || option === undefined) return state;
      return answered(
        stateAfter(ctx, state, {
          type: 'ResolveDecision',
          decisionId: asked.id,
          optionId: option.id,
        }),
      );
    };
    return [advance, advance, advance].reduce(
      (state, command) => answered(stateAfter(ctx, state, command)),
      game,
    );
  }

  it('lets the game go on when the first three act decks are completed and the "g/h" deck is still in play', () => {
    const game = completeDeck(completeDeck(completeDeck(started()), 2), 3);

    expect(game.meta.ended).toBeUndefined();
    expect(codesIn(game, fourthActDeck)).toHaveLength(3);
  });

  it('ends the game with Resolution 1 when the "g/h" deck is completed last', () => {
    const ended = completeDeck(completeDeck(completeDeck(completeDeck(started()), 2), 3), 4);

    expect(ended.meta).toMatchObject({ ended: true, resolution: 'R1' });
  });
});

describe('Return to Threads of Fate resolution', () => {
  /** The game `started` (finding the source), ended once every act of the decks numbered `completed` left the game. */
  function endedHaving(completed: readonly (1 | 2 | 3 | 4)[]): GameState {
    const begun = started();
    const zones = completed.map((number) =>
      number === 1 ? ({ kind: 'actDeck' } as const) : ({ kind: 'actDeck', number } as const),
    );
    const acts = zones.flatMap((zone) => codesIn(begun, zone));
    const state = Object.values(begun.cards)
      .filter((card) => acts.includes(card.code))
      .reduce(
        (game, card) =>
          stateAfter(ctx, game, { type: 'MoveCard', cardId: card.id, to: { kind: 'outOfGame' } }),
        begun,
      );
    return { ...state, meta: { ...state.meta, ended: true } };
  }

  /** What Resolution 1 proposes for `game`, in short (`resolutionSummary`). */
  function proposed(game: GameState): string[] {
    return resolutionSummary(
      campaign.proposeResolution(ctx, game, returnToThreadsOfFateResolutions, {
        kind: 'noResolution',
      }),
    );
  }

  it('recruits the help of another expedition and offers Veda Whitsley when the "g/h" deck was completed, 3 experience each for its 3 acts', () => {
    expect(proposed(endedHaving([4]))).toEqual([
      // Stopping Ichtaca added a cultist token to the bag for the campaign.
      'AddChaosToken',
      `${story.relicIsMissing}: true`,
      `${story.alejandroIsMissing}: true`,
      `${story.ichtacaIsInTheDark}: true`,
      `${story.recruitedHelpOfAnotherExpedition}: true`,
      'choice of EarnCard',
      `EarnCard ${original.expeditionJournal}`,
      'scenario.returnToThreadsOfFate.resolution.harbinger',
      'AwardXp 3',
      'AwardXp 3',
      'scenario.returnToThreadsOfFate.resolution.actExperience',
    ]);
  });

  it('gives 1 experience for each act completed, of any stage, across all four decks', () => {
    expect(proposed(endedHaving([1, 2, 3, 4]))).toEqual(
      expect.arrayContaining(['AwardXp 12', 'AwardXp 12']),
    );
  });

  it('records nothing and offers no Veda Whitsley for the "g/h" deck still in play', () => {
    const summary = proposed(endedHaving([]));

    expect(summary).not.toContain(`${story.recruitedHelpOfAnotherExpedition}: true`);
    expect(summary).not.toContain('choice of EarnCard');
  });

  it('adds the Harbinger of Valusia’s Vengeance 5 to Yig’s Fury once it is in the victory display', () => {
    // Seed 1 picks the Seeking Trouble that spawns the Harbinger, which setup set aside.
    const begun = started('scenario.returnToThreadsOfFate.setup.findTheSource', 1);
    const harbinger = Object.values(begun.cards).find((card) => card.code === harbingerOfValusia);
    const defeated = stateAfter(ctx, begun, {
      type: 'MoveCard',
      cardId: harbinger!.id,
      to: { kind: 'victoryDisplay' },
    });

    expect(proposed({ ...defeated, meta: { ...defeated.meta, ended: true } })).toContain(
      `${story.yigsFury}: 5`,
    );
  });
});
