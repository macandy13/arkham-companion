import { describe, expect, it } from 'vitest';
import {
  atLocation,
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  namedEncounterDeck,
  nextToDeck,
  resolutionId,
  scenario,
  trait,
  zoneKey,
  type CampaignLog,
  type CardCode,
  type GameState,
  type InstanceId,
  type LocationSymbol,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  investigatorSeats,
  makeCampaignLog,
  onlyCopyOf,
  rolandMember,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { rolandBanks, zealotInvestigatorCards } from '../investigators';
import { RETURN_TO_THE_CIRCLE_UNDONE_SETS } from '../return_to_the_circle_undone/encounter_sets';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import {
  HERETICS,
  SPECTRAL_DECK,
  WAGES_OF_SIN_CODES,
  WAGES_OF_SIN_SETS,
} from '../the_wages_of_sin/cards';
import { HANGMANS_HILL, HERETICS_DECK } from '../the_wages_of_sin/scenario';
import {
  NEW_HERETICS,
  RETURN_TO_THE_WAGES_OF_SIN_CODES,
  RETURN_TO_THE_WAGES_OF_SIN_RESOLUTIONS,
  returnToTheWagesOfSinCards,
} from './cards';
import { returnToTheWagesOfSinResolutions } from './resolutions';
import { returnToTheWagesOfSin } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(
    cardDbWith(returnToTheWagesOfSinCards, standardInvestigatorCards),
    zealotInvestigatorCards,
  ),
  scenario: returnToTheWagesOfSin,
};
const codes = WAGES_OF_SIN_CODES;
const returnTo = RETURN_TO_THE_WAGES_OF_SIN_CODES;
const hill: Zone = { kind: 'location', mapId: HANGMANS_HILL };
const yes = { kind: 'flag', value: true } as const;

/** A standalone game of Return to The Wages of Sin for tank and seeker, shuffled by `seed`. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: investigatorSeats(2),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** A campaign game of Return to The Wages of Sin for Roland Banks alone, from a log with `story`. */
function startedFromLog(story: CampaignLog['story'], seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators: [{ id: investigatorId('roland'), code: rolandBanks.code }],
    campaign: makeCampaignLog({
      investigators: [rolandMember],
      story,
      scenarioIds: [returnToTheWagesOfSin.id],
      position: 0,
    }),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card codes in `zone`, top first. */
function codesIn(state: GameState, zone: Zone): CardCode[] {
  return (state.order[zoneKey(zone)] ?? []).map((id) => state.cards[id]!.code);
}

/** The location on Hangman's Hill printed with `name`, whichever version or side shows. */
function locationNamed(state: GameState, name: string): InstanceId {
  const id = (state.order[zoneKey(hill)] ?? []).find(
    (location) => cardStats(ctx.cards, state.cards[location]!.code).name === name,
  );
  if (id === undefined) throw new Error(`no ${name} on Hangman's Hill`);
  return id;
}

/** The first of seeds 1 to 8 whose setup picks `brook` as Hangman's Brook. */
function seedWithBrook(brook: CardCode): number {
  const seed = [1, 2, 3, 4, 5, 6, 7, 8].find((candidate) => {
    const state = started(candidate);
    return state.cards[locationNamed(state, "Hangman's Brook")]!.code === brook;
  });
  if (seed === undefined) throw new Error(`no seed picks ${brook}`);
  return seed;
}

describe('Return to The Wages of Sin setup', () => {
  it("puts either version of Hangman's Brook into play, both over a few seeds", () => {
    const picked = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
        const state = started(seed);
        return state.cards[locationNamed(state, "Hangman's Brook")]!.code;
      }),
    );

    expect([...picked].sort()).toEqual([codes.hangmansBrook, returnTo.hangmansBrook].sort());
  });

  it("starts each investigator at the new Hangman's Brook when setup picks it", () => {
    const state = started(seedWithBrook(returnTo.hangmansBrook));

    expect(
      state.investigators.map((investigator) => state.cards[investigator.locationId!]?.code),
    ).toEqual([returnTo.hangmansBrook, returnTo.hangmansBrook]);
  });

  it('keeps four of the eight Heretics, the new ones among them in some games', () => {
    const kept = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
      codesIn(started(seed), { kind: 'scenarioDeck', deck: HERETICS_DECK }),
    );

    expect(kept.map((heretics) => heretics.length)).toEqual([4, 4, 4, 4, 4, 4, 4, 4]);
    expect(kept.flat().filter((code) => ![...HERETICS, ...NEW_HERETICS].includes(code))).toEqual(
      [],
    );
    expect(kept.some((heretics) => heretics.some((code) => NEW_HERETICS.includes(code)))).toBe(
      true,
    );
  });

  it('sets Erynn MacAoidh aside and keeps the scenario card next to the agenda deck as the reminder of its Watcher rule', () => {
    const state = started();

    expect(codesIn(state, { kind: 'setAside' })).toContain(returnTo.erynnMacAoidh);
    expect(codesIn(state, nextToDeck('agenda'))).toEqual([returnTo.scenarioCard]);
  });

  it('shuffles the two Witchweed into the standard encounter deck', () => {
    const witchweed = codesIn(started(), { kind: 'encounterDeck' }).filter(
      (code) => code === returnTo.witchweed,
    );

    expect(witchweed).toHaveLength(2);
  });

  it('builds both encounter decks with the new sets instead of the City of Sins, Inexorable Fate, the Realm of Death, Trapped Spirits and Witchcraft', () => {
    const state = started();
    const setsInDecks = new Set(
      [
        ...codesIn(state, { kind: 'encounterDeck' }),
        ...codesIn(state, namedEncounterDeck(SPECTRAL_DECK)),
      ].map((code) => cardStats(ctx.cards, code).encounterCode),
    );
    const replaced = [
      WAGES_OF_SIN_SETS.cityOfSins,
      WAGES_OF_SIN_SETS.inexorableFate,
      WAGES_OF_SIN_SETS.realmOfDeath,
      WAGES_OF_SIN_SETS.trappedSpirits,
      WAGES_OF_SIN_SETS.witchcraft,
    ];
    const sets = RETURN_TO_THE_CIRCLE_UNDONE_SETS;

    expect(replaced.filter((set) => setsInDecks.has(set))).toEqual([]);
    expect(
      [sets.cityOfTheDamned, sets.unspeakableFate, sets.bloodthirstySpirits, sets.hexcraft].filter(
        (set) => !setsInDecks.has(set),
      ),
    ).toEqual([]);
  });

  it("plays the original acts and leaves the new ones out when Erynn doesn't want to meet", () => {
    const state = startedFromLog({});

    expect(codesIn(state, { kind: 'actDeck' })).toEqual([
      codes.inPursuitOfTheDead,
      codes.inPursuitOfTheLiving,
    ]);
    expect(
      Object.values(state.cards).filter((card) =>
        [returnTo.inPursuitOfAnswers, returnTo.inPursuitOfTheBeyond].includes(card.code),
      ),
    ).toEqual([]);
  });

  it('puts the new act 1 in place of the original and sets the new act 2 aside when Erynn wants to meet', () => {
    const state = startedFromLog({ [CIRCLE_STORY.erynnWantsToMeet]: yes });

    expect(codesIn(state, { kind: 'actDeck' })).toEqual([
      returnTo.inPursuitOfAnswers,
      codes.inPursuitOfTheLiving,
    ]);
    expect(codesIn(state, { kind: 'setAside' })).toContain(returnTo.inPursuitOfTheBeyond);
  });
});

describe("Return to The Wages of Sin's new act 1 advancing", () => {
  /** Roland's campaign game where Erynn wants to meet, before and after act 1 advanced. */
  function advanced(): { before: GameState; after: GameState } {
    const before = startedFromLog({ [CIRCLE_STORY.erynnWantsToMeet]: yes });
    return { before, after: runFrom(ctx, before, [{ type: 'Advance', deck: 'act' }]).state };
  }

  it.each([
    'The Gallows',
    "Heretics' Graves",
    'Chapel Attic',
    'Chapel Crypt',
    "Hangman's Brook",
    'Haunted Fields',
    'Abandoned Chapel',
  ])('adds 2 clues to %s for Roland alone, as to each location', (location) => {
    const { before, after } = advanced();
    const clues = (state: GameState) =>
      state.cards[locationNamed(state, location)]!.tokens.clue ?? 0;

    expect(clues(after) - clues(before)).toBe(2);
  });

  it('puts Erynn MacAoidh into play at the Haunted Fields and the new act 2 next to the act deck', () => {
    const { after } = advanced();

    expect(after.cards[onlyCopyOf(after, returnTo.erynnMacAoidh)]?.zone).toEqual(
      atLocation(locationNamed(after, 'Haunted Fields')),
    );
    expect(after.cards[onlyCopyOf(after, returnTo.inPursuitOfTheBeyond)]?.zone).toEqual(
      nextToDeck('act'),
    );
    expect(codesIn(after, { kind: 'actDeck' })).toEqual([codes.inPursuitOfTheLiving]);
  });
});

describe("Return to The Wages of Sin's new act 1 advancing after agenda 1", () => {
  it('puts Erynn MacAoidh into play at the Haunted Fields on its Spectral side after agenda 1 advanced', () => {
    const state = runFrom(ctx, startedFromLog({ [CIRCLE_STORY.erynnWantsToMeet]: yes }), [
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'act' },
    ]).state;
    const fields = locationNamed(state, 'Haunted Fields');

    expect(state.cards[fields]?.code).toBe(codes.hauntedFieldsSpectral);
    expect(state.cards[onlyCopyOf(state, returnTo.erynnMacAoidh)]?.zone).toEqual(
      atLocation(fields),
    );
  });
});

describe("Return to The Wages of Sin's agenda 1 advancing", () => {
  it("puts The Spectral Watcher into play at the new Hangman's Brook, engaged with the tank there", () => {
    const state = runFrom(ctx, started(seedWithBrook(returnTo.hangmansBrook)), [
      { type: 'Advance', deck: 'agenda' },
      answer(`engage:${codes.theSpectralWatcher}#1`, investigatorId('tank')),
    ]).state;

    expect(state.cards[instanceId(`${codes.theSpectralWatcher}#1`)]?.zone).toEqual({
      kind: 'engaged',
      investigatorId: investigatorId('tank'),
    });
    expect(state.cards[locationNamed(state, "Hangman's Brook")]?.code).toBe(
      returnTo.hangmansBrookSpectral,
    );
  });
});

describe('Return to The Wages of Sin resolutions', () => {
  type Changes = ReturnType<typeof campaign.proposeResolution>;
  /** The story records the changes write, by key. */
  const recordsOf = (changes: Changes) =>
    Object.fromEntries(
      (changes ?? []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'RecordStory'
          ? [[change.command.key, change.command.value]]
          : [],
      ),
    );

  it('records 1 heretic unleashed, the Bloody Tree Carvings and that Erynn joined the investigators, and offers her to one of them (R3)', () => {
    const ended = runFrom(ctx, started(), [
      { type: 'EndScenario', resolution: resolutionId('R3') },
    ]).state;
    const changes = campaign.proposeResolution(ctx, ended, returnToTheWagesOfSinResolutions, {
      kind: 'resolution',
      id: RETURN_TO_THE_WAGES_OF_SIN_RESOLUTIONS.erynnJoins,
    });

    expect(recordsOf(changes)).toEqual({
      [CIRCLE_STORY.hereticsUnleashed]: { kind: 'count', value: 1 },
      [CIRCLE_STORY.mementosDiscovered]: { kind: 'list', entries: ['Bloody Tree Carvings'] },
      [CIRCLE_STORY.erynnJoinedTheInvestigators]: yes,
    });
    expect((changes ?? []).filter((change) => change.kind === 'choice')).toEqual([
      {
        kind: 'choice',
        options: [
          { type: 'EarnCard', code: 'tank', card: returnTo.erynnMacAoidh },
          { type: 'EarnCard', code: 'seeker', card: returnTo.erynnMacAoidh },
        ],
      },
    ]);
  });

  it('records 4 heretics unleashed when the game ends on the new act 1', () => {
    const ended = runFrom(ctx, startedFromLog({ [CIRCLE_STORY.erynnWantsToMeet]: yes }), [
      { type: 'EndScenario', resolution: resolutionId('R2') },
    ]).state;
    const changes = campaign.proposeResolution(ctx, ended, returnToTheWagesOfSinResolutions, {
      kind: 'resolution',
      id: resolutionId('R2'),
    });

    expect(recordsOf(changes)[CIRCLE_STORY.hereticsUnleashed]).toEqual({ kind: 'count', value: 4 });
  });
});

describe("Return to The Wages of Sin's new Hangman's Brook", () => {
  it.each<{ side: string; code: CardCode }>([
    { side: 'front', code: returnTo.hangmansBrook },
    { side: 'Spectral side', code: returnTo.hangmansBrookSpectral },
  ])(
    'prints the tilde connecting to the circle and the plus on its $side, as its picture shows',
    ({ code }) => {
      const symbols: { symbol?: LocationSymbol; connectsTo?: readonly LocationSymbol[] } =
        cardStats(ctx.cards, code);

      expect([symbols.symbol, symbols.connectsTo]).toEqual(['tilde', ['circle', 'plus']]);
    },
  );

  it('prints shroud 3 and the Spectral trait on its Spectral side, which the ArkhamDB check leaves out', () => {
    const spectralSide = cardStats(ctx.cards, returnTo.hangmansBrookSpectral);

    expect([spectralSide.shroud, spectralSide.traits]).toEqual([3, [trait('Spectral')]]);
  });
});
