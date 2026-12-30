import { describe, expect, it } from 'vitest';
import {
  targetOption,
  campaign,
  cardDbWith,
  emptyState,
  execute,
  keysOnCard,
  scenario,
  setAsideKeys,
  skillTestSuggestion,
  instanceId,
  investigatorId,
  type CampaignLog,
  type Command,
  type CardCode,
  type Difficulty,
  type GameState,
  type ScenarioOutcome,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  campaignMember,
  codesIn,
  investigators,
  investigatorSeats,
  makeCampaignLog,
  namesIn,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  CIRCLE_STORY,
  forTheGreaterGood,
  GREATER_GOOD_CODES,
  GREATER_GOOD_RESOLUTIONS,
  greaterGoodCards,
  LATER_CELLS,
  greaterGoodResolutions,
  SILVER_TWILIGHT_LODGE,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(greaterGoodCards, standardInvestigatorCards),
  scenario: forTheGreaterGood,
};
const codes = GREATER_GOOD_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const lodgeMap: Zone = { kind: 'location', mapId: SILVER_TWILIGHT_LODGE };
const setAsideZone: Zone = { kind: 'setAside' };

/** A log that says the investigators are members of the Lodge, and one that is silent on it. */
const membersLog: CampaignLog['story'] = {
  [CIRCLE_STORY.membersOfTheLodge]: { kind: 'flag', value: true },
};
const enemiesLog: CampaignLog['story'] = {
  [CIRCLE_STORY.enemiesOfTheLodge]: { kind: 'flag', value: true },
};

/**
 * A game of For the Greater Good with two players, tank and seeker: in a campaign whose log
 * holds `story`, or standalone on `difficulty` without one.
 */
function started({
  story,
  difficulty = 'standard',
}: { story?: CampaignLog['story']; difficulty?: Difficulty } = {}): GameState {
  const seats = investigatorSeats(2);
  const setup =
    story === undefined
      ? scenario.compileSetup(ctx, { seed: 1, difficulty, investigators: seats })
      : scenario.compileSetup(ctx, {
          seed: 1,
          investigators: seats,
          campaign: makeCampaignLog({
            investigators: investigators(2).map(({ code, name, health, sanity }) =>
              campaignMember(code, name, health, sanity),
            ),
            story,
            scenarioIds: [forTheGreaterGood.id],
            position: 0,
          }),
        });
  return execute(ctx, emptyState(), setup).state;
}

/** The names of the cards a pick decision offers, as a set. */
function optionNames(state: GameState, question: GameState['pending'][number]): Set<string> {
  return new Set(
    question.options.map(({ id }) => ctx.cards.get(state.cards[instanceId(id)]!.code)?.name ?? id),
  );
}

describe('For the Greater Good setup', () => {
  it.each<{
    log: string;
    story: CampaignLog['story'] | undefined;
    act: CardCode;
    front: CardCode[];
  }>([
    {
      log: 'members of the Lodge',
      story: membersLog,
      act: codes.warmWelcome,
      front: [codes.lodgeGatesExpected, codes.lobbyExpected, codes.lodgeCellarExpected],
    },
    {
      log: 'enemies of the Lodge',
      story: enemiesLog,
      act: codes.infiltratingTheLodge,
      front: [codes.lodgeGatesMembersOnly, codes.lobbyMembersOnly, codes.lodgeCellarMembersOnly],
    },
    {
      log: 'no log (standalone)',
      story: undefined,
      act: codes.infiltratingTheLodge,
      front: [codes.lodgeGatesMembersOnly, codes.lobbyMembersOnly, codes.lodgeCellarMembersOnly],
    },
  ])('starts $log on act 1 $act with the Lodge front $front', ({ story, act, front }) => {
    const state = started({ story });

    expect(codesIn(state, { kind: 'actDeck' })[0]).toBe(act);
    expect(codesIn(state, lodgeMap).sort()).toEqual(
      [...front, codes.lounge, codes.lodgeCatacombs].sort(),
    );
    expect(state.investigators.map(({ locationId }) => state.cards[locationId!]!.code)).toEqual([
      front[0],
      front[0],
    ]);
  });

  it.each<{ log: string; story: CampaignLog['story']; removed: string[]; kept: string[] }>([
    {
      log: 'members of the Lodge',
      story: membersLog,
      removed: [
        'Acolyte',
        'Wizard of the Order',
        'Knight of the Inner Circle',
        'Cell Keeper',
        'Nathan Wick',
      ],
      kept: ['Lodge Neophyte', 'Keeper of Secrets', 'Knight of the Outer Void', 'Lodge Jailor'],
    },
    {
      log: 'enemies of the Lodge',
      story: enemiesLog,
      removed: [
        'Lodge Neophyte',
        'Keeper of Secrets',
        'Knight of the Outer Void',
        'Lodge Jailor',
        'Nathan Wick',
      ],
      kept: ['Acolyte', 'Wizard of the Order', 'Knight of the Inner Circle', 'Cell Keeper'],
    },
  ])('builds the encounter deck for $log without $removed', ({ story, removed, kept }) => {
    const deck = new Set(namesIn(ctx.cards, started({ story }), { kind: 'encounterDeck' }));

    expect(removed.filter((name) => deck.has(name))).toEqual([]);
    expect(kept.filter((name) => !deck.has(name))).toEqual([]);
  });

  it('sets aside the five later locations, the Puzzle Box, the Summoned Beast, August Lindquist, Nathan Wick and the four keys', () => {
    const state = started();

    expect(codesIn(state, setAsideZone).sort()).toEqual(
      [
        codes.library,
        codes.vault,
        codes.innerSanctum,
        codes.ceremonyRoom,
        codes.holdingCells,
        codes.puzzleBox,
        codes.summonedBeast,
        codes.augustLindquist,
        codes.nathanWick,
      ].sort(),
    );
    expect(setAsideKeys(state)).toEqual(['skull', 'cultist', 'tablet', 'elderThing']);
  });
});

describe("For the Greater Good's locations being revealed", () => {
  it('puts the Vault and the Library into play when the Lounge is revealed, and August Lindquist in the Lounge with a key', () => {
    const initial = started();
    const state = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lounge) },
    ]).state;

    expect(codesIn(state, lodgeMap)).toEqual(expect.arrayContaining([codes.vault, codes.library]));
    expect(state.cards[onlyCopyOf(initial, codes.augustLindquist)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: onlyCopyOf(initial, codes.lounge),
    });
    expect(keysOnCard(state, onlyCopyOf(initial, codes.augustLindquist))).toHaveLength(1);
  });

  it('puts the Inner Sanctum and both Sanctum Doorways into play unrevealed when the Lodge Catacombs are revealed', () => {
    const initial = started();
    const state = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
    ]).state;
    const sanctums = [codes.innerSanctum, codes.ceremonyRoom, codes.holdingCells].map((code) =>
      onlyCopyOf(initial, code),
    );

    expect(sanctums.map((id) => [state.cards[id]?.zone, state.cards[id]?.faceUp])).toEqual(
      sanctums.map(() => [lodgeMap, false]),
    );
  });

  it.each<{ pile: string; before: Command[] }>([
    { pile: 'encounter deck', before: [] },
    {
      pile: 'encounter discard pile',
      before: [
        {
          type: 'MoveCard',
          cardId: instanceId(`${codes.wizardOfTheOrder}#1`),
          to: { kind: 'encounterDiscard' },
        },
      ],
    },
  ])(
    'spawns the Cultist the lead investigator picks from the $pile at the Holding Cells, engaging seeker who revealed them',
    ({ before }) => {
      const initial = started();
      const holdingCells = onlyCopyOf(initial, codes.holdingCells);
      const wizard = onlyCopyOf(initial, codes.wizardOfTheOrder);
      const asked = runFrom(ctx, initial, [
        ...before,
        { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
        {
          type: 'MoveInvestigator',
          investigatorId: seeker,
          to: holdingCells,
          ignoreConnections: true,
        },
      ]).state;
      const question = asked.pending[0];
      const state = runFrom(ctx, asked, [
        { type: 'ResolveDecision', decisionId: question!.id, optionId: targetOption(wizard) },
      ]).state;

      expect(question?.decider).toEqual({ kind: 'lead' });
      expect(optionNames(asked, question!)).toEqual(
        new Set(['Acolyte', 'Wizard of the Order', 'Knight of the Inner Circle', 'Cell Keeper']),
      );
      expect(state.cards[wizard]?.zone).toEqual({ kind: 'engaged', investigatorId: seeker });
    },
  );

  it('shuffles the encounter deck once the Holding Cells have spawned their Cultist', () => {
    const initial = started();
    const holdingCells = onlyCopyOf(initial, codes.holdingCells);
    const wizard = onlyCopyOf(initial, codes.wizardOfTheOrder);
    const asked = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
      {
        type: 'MoveInvestigator',
        investigatorId: seeker,
        to: holdingCells,
        ignoreConnections: true,
      },
    ]).state;
    const state = runFrom(ctx, asked, [
      { type: 'ResolveDecision', decisionId: asked.pending[0]!.id, optionId: targetOption(wizard) },
    ]).state;
    const deckWithoutWizard = (of: GameState) =>
      codesIn(of, { kind: 'encounterDeck' }).filter((code) => code !== codes.wizardOfTheOrder);

    expect(deckWithoutWizard(state)).not.toEqual(deckWithoutWizard(asked));
    expect([...deckWithoutWizard(state)].sort()).toEqual([...deckWithoutWizard(asked)].sort());
  });

  it.each<{ location: string; story: CampaignLog['story'] | undefined; code: CardCode }>([
    { location: 'the Lobby (Members Only)', story: undefined, code: codes.lobbyMembersOnly },
    {
      location: "the Lodge Cellar (We've Been Expecting You)",
      story: membersLog,
      code: codes.lodgeCellarExpected,
    },
  ])('places a random set-aside key on $location once it is revealed', ({ story, code }) => {
    const initial = started({ story });
    const state = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, code) },
    ]).state;

    expect(keysOnCard(state, onlyCopyOf(initial, code))).toHaveLength(1);
    expect(setAsideKeys(state)).toHaveLength(3);
  });

  it.each<{ location: string; revealing: CardCode[]; code: CardCode }>([
    { location: 'the Vault', revealing: [codes.lounge], code: codes.vault },
    { location: 'the Inner Sanctum', revealing: [codes.lodgeCatacombs], code: codes.innerSanctum },
  ])(
    'places a random set-aside key on $location once it is revealed after the room that brings it',
    ({ revealing, code }) => {
      const initial = started();
      const state = runFrom(ctx, initial, [
        ...revealing.map(
          (brings) =>
            ({ type: 'RevealLocation', locationId: onlyCopyOf(initial, brings) }) as const,
        ),
        { type: 'RevealLocation', locationId: onlyCopyOf(initial, code) },
      ]).state;

      expect(keysOnCard(state, onlyCopyOf(initial, code))).toHaveLength(1);
    },
  );
});

describe("For the Greater Good's act 1 advancing", () => {
  it('spawns Nathan Wick, Master of Initiation, in the Library with the Puzzle Box for members of the Lodge', () => {
    const initial = started({ story: membersLog });
    const state = runFrom(ctx, initial, [{ type: 'Advance', deck: 'act' }]).state;
    const nathan = state.cards[onlyCopyOf(initial, codes.nathanWick)];

    expect([nathan?.code, nathan?.zone]).toEqual([
      codes.nathanWick,
      { kind: 'atLocation', locationId: onlyCopyOf(initial, codes.library) },
    ]);
    expect(state.cards[onlyCopyOf(initial, codes.puzzleBox)]?.zone).toEqual({
      kind: 'attachedTo',
      hostId: onlyCopyOf(initial, codes.nathanWick),
    });
  });

  it('spawns Nathan Wick, Master of Indoctrination, in the Inner Sanctum with the Puzzle Box for intruders', () => {
    const initial = started();
    const state = runFrom(ctx, initial, [{ type: 'Advance', deck: 'act' }]).state;
    const nathan = state.cards[onlyCopyOf(initial, codes.nathanWick)];

    expect([nathan?.code, nathan?.zone]).toEqual([
      codes.nathanWickIndoctrination,
      { kind: 'atLocation', locationId: onlyCopyOf(initial, codes.innerSanctum) },
    ]);
    expect(state.cards[onlyCopyOf(initial, codes.puzzleBox)]?.zone).toEqual({
      kind: 'attachedTo',
      hostId: onlyCopyOf(initial, codes.nathanWick),
    });
  });
  it('leaves the Library where the Lounge put it when Warm Welcome advances', () => {
    const initial = started({ story: membersLog });
    const lounged = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lounge) },
    ]).state;
    const state = runFrom(ctx, lounged, [{ type: 'Advance', deck: 'act' }]).state;

    expect(state.cards[onlyCopyOf(initial, codes.nathanWick)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: onlyCopyOf(initial, codes.library),
    });
    expect(
      state.board.maps[SILVER_TWILIGHT_LODGE]?.layout[onlyCopyOf(initial, codes.library)],
    ).toEqual(LATER_CELLS.library);
  });
});

describe("For the Greater Good's enemies and agenda 2", () => {
  it.each<{ enemy: string; story: CampaignLog['story'] | undefined; code: CardCode }>([
    { enemy: 'the Cell Keeper', story: undefined, code: codes.cellKeeper },
    { enemy: 'the Lodge Jailor', story: membersLog, code: codes.lodgeJailor },
  ])('puts 2 doom and a random set-aside key on $enemy as it enters play', ({ story, code }) => {
    const initial = started({ story });
    const state = runFrom(ctx, initial, [
      {
        type: 'MoveCard',
        cardId: onlyCopyOf(initial, code),
        to: { kind: 'atLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
      },
    ]).state;

    expect([
      state.cards[onlyCopyOf(initial, code)]?.tokens.doom,
      keysOnCard(state, onlyCopyOf(initial, code)),
    ]).toEqual([2, [expect.any(String)]]);
  });

  it.each([
    { agenda: 'The Hierophant, where it stays aloof', engages: false },
    { agenda: 'Ends and Means, where it loses aloof', engages: true },
  ])(
    'has the Lodge Jailor in the Lodge Catacombs, a Sanctum, engage the tank moving in under $agenda: $engages',
    ({ engages }) => {
      const initial = started({ story: membersLog });
      const jailor = onlyCopyOf(initial, codes.lodgeJailor);
      const catacombs = onlyCopyOf(initial, codes.lodgeCatacombs);
      const toEndsAndMeans: Command = {
        type: 'Advance',
        deck: 'agenda',
        to: onlyCopyOf(initial, codes.endsAndMeans),
      };
      const state = runFrom(ctx, initial, [
        { type: 'MoveCard', cardId: jailor, to: { kind: 'atLocation', locationId: catacombs } },
        ...(engages ? [toEndsAndMeans] : []),
        { type: 'MoveInvestigator', investigatorId: tank, to: catacombs, ignoreConnections: true },
      ]).state;

      expect(state.cards[jailor]?.zone).toEqual(
        engages
          ? { kind: 'engaged', investigatorId: tank }
          : { kind: 'atLocation', locationId: catacombs },
      );
    },
  );

  it.each<{
    enemy: string;
    log: string;
    story: CampaignLog['story'] | undefined;
    code: CardCode;
    gates: CardCode;
  }>([
    {
      enemy: 'the Lodge Jailor',
      log: 'members of the Lodge',
      story: membersLog,
      code: codes.lodgeJailor,
      gates: codes.lodgeGatesExpected,
    },
    {
      enemy: 'the Cell Keeper',
      log: 'no log (standalone)',
      story: undefined,
      code: codes.cellKeeper,
      gates: codes.lodgeGatesMembersOnly,
    },
  ])(
    'discards $enemy a card effect spawns at the Lodge Gates ($log): enemies cannot spawn there',
    ({ story, code, gates }) => {
      const initial = started({ story });
      const enemyId = onlyCopyOf(initial, code);
      const state = runFrom(ctx, initial, [
        { type: 'SpawnEnemy', enemyId, at: onlyCopyOf(initial, gates) },
      ]).state;

      expect(state.cards[enemyId]?.zone).toEqual({ kind: 'encounterDiscard' });
    },
  );

  it('makes The Greater Good, the back of Ends and Means, both the act and the agenda', () => {
    const initial = started();
    const state = runFrom(ctx, initial, [
      { type: 'Advance', deck: 'agenda', to: onlyCopyOf(initial, codes.endsAndMeans) },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect([state.agenda.current, state.act.current, state.meta.ended]).toEqual([
      onlyCopyOf(initial, codes.endsAndMeans),
      onlyCopyOf(initial, codes.endsAndMeans),
      undefined,
    ]);
  });
});

describe("For the Greater Good's agenda 2 advancing to The Greater Good", () => {
  it("spawns the Summoned Beast at the Puzzle Box's location, with Nathan Wick in the Inner Sanctum, and removes the box without asking for a Sanctum location", () => {
    const initial = started();
    const state = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'agenda', to: onlyCopyOf(initial, codes.endsAndMeans) },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect([
      state.cards[onlyCopyOf(initial, codes.nathanWick)]?.zone,
      state.cards[onlyCopyOf(initial, codes.summonedBeast)]?.zone,
      state.cards[onlyCopyOf(initial, codes.puzzleBox)]?.zone,
      state.pending,
    ]).toEqual([
      { kind: 'atLocation', locationId: onlyCopyOf(initial, codes.innerSanctum) },
      { kind: 'atLocation', locationId: onlyCopyOf(initial, codes.innerSanctum) },
      { kind: 'outOfGame' },
      [],
    ]);
  });

  it('spawns the Summoned Beast at the Sanctum location the lead picks, the Holding Cells, while the Puzzle Box is still set aside', () => {
    const initial = started();
    const asked = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
      { type: 'Advance', deck: 'agenda', to: onlyCopyOf(initial, codes.endsAndMeans) },
      { type: 'Advance', deck: 'agenda' },
    ]).state;
    const question = asked.pending[0];
    const state = runFrom(ctx, asked, [
      {
        type: 'ResolveDecision',
        decisionId: question!.id,
        optionId: targetOption(onlyCopyOf(initial, codes.holdingCells)),
      },
    ]).state;

    expect(initial.cards[onlyCopyOf(initial, codes.puzzleBox)]?.zone).toEqual(setAsideZone);
    expect(question?.options.map(({ id }) => id)).toEqual([
      onlyCopyOf(initial, codes.lodgeCatacombs),
      onlyCopyOf(initial, codes.innerSanctum),
      onlyCopyOf(initial, codes.ceremonyRoom),
      onlyCopyOf(initial, codes.holdingCells),
    ]);
    expect(state.cards[onlyCopyOf(initial, codes.summonedBeast)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: onlyCopyOf(initial, codes.holdingCells),
    });
  });
});

describe('For the Greater Good ends', () => {
  it.each<{ log: string; story: CampaignLog['story'] | undefined; resolution: string }>([
    {
      log: 'members of the Lodge',
      story: membersLog,
      resolution: GREATER_GOOD_RESOLUTIONS.sanfordTakesNotice,
    },
    {
      log: 'enemies of the Lodge',
      story: enemiesLog,
      resolution: GREATER_GOOD_RESOLUTIONS.hiddenFromTheLodge,
    },
  ])('ends with $resolution when The Four Keys advances for $log', ({ story, resolution }) => {
    const initial = started({ story });
    const state = runFrom(ctx, initial, [
      { type: 'Advance', deck: 'act', to: onlyCopyOf(initial, codes.theFourKeys) },
      { type: 'Advance', deck: 'act' },
    ]).state;

    expect([state.meta.ended, state.meta.resolution]).toEqual([true, resolution]);
  });

  it('ends with R3 when the Summoned Beast is defeated', () => {
    const initial = started();
    const state = runFrom(ctx, initial, [
      {
        type: 'MoveCard',
        cardId: onlyCopyOf(initial, codes.summonedBeast),
        to: { kind: 'atLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
      },
      { type: 'DefeatEnemy', enemyId: onlyCopyOf(initial, codes.summonedBeast) },
    ]).state;

    expect([state.meta.ended, state.meta.resolution]).toEqual([
      true,
      GREATER_GOOD_RESOLUTIONS.guardianDefeated,
    ]);
  });
});

describe('For the Greater Good skull token', () => {
  /** The tank's intellect test against difficulty 2, revealing the skull. */
  function skullValue(state: GameState): number {
    const test = {
      investigatorId: tank,
      skill: 'intellect',
      difficulty: 2,
      locationId: state.investigators[0]?.locationId,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: ['skull'] });
    const step = suggestion.trace.find(({ source }) => source.kind === 'chaosToken');
    return step?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; value: number }>([
    { difficulty: 'standard', value: -2 },
    { difficulty: 'hard', value: -3 },
  ])(
    'makes the skull $value on $difficulty with 2 doom on the Cell Keeper and 1 on the Acolyte',
    ({ difficulty, value }) => {
      const initial = started({ difficulty });
      const lounge = { kind: 'atLocation', locationId: onlyCopyOf(initial, codes.lounge) } as const;
      const acolyte = Object.values(initial.cards).find((card) => card.code === codes.acolyte)!.id;
      const state = runFrom(ctx, initial, [
        // Each enters play with its own doom: 2 on the Cell Keeper, 1 on the Acolyte.
        { type: 'MoveCard', cardId: onlyCopyOf(initial, codes.cellKeeper), to: lounge },
        { type: 'MoveCard', cardId: acolyte, to: lounge },
      ]).state;

      expect(skullValue(state)).toBe(value);
    },
  );
});

describe('For the Greater Good reference card', () => {
  it.each<{
    side: 'easyStandard' | 'hardExpert';
    cultist: number;
    tablet: number;
    elderThing: number;
    tabletRevealsAnother: boolean;
  }>([
    { side: 'easyStandard', cultist: -2, tablet: -3, elderThing: -3, tabletRevealsAnother: false },
    { side: 'hardExpert', cultist: -2, tablet: -3, elderThing: -3, tabletRevealsAnother: true },
  ])(
    'reads the cultist $cultist, the tablet $tablet and the elder thing $elderThing on $side, the tablet revealing another: $tabletRevealsAnother',
    ({ side, cultist, tablet, elderThing, tabletRevealsAnother }) => {
      const tokens = forTheGreaterGood.reference?.[side];

      expect([
        tokens?.cultist?.modifier,
        tokens?.cultist?.revealsAnother !== undefined,
        tokens?.tablet?.modifier,
        tokens?.elderThing?.modifier,
        tokens?.tablet?.revealsAnother !== undefined,
      ]).toEqual([cultist, true, tablet, elderThing, tabletRevealsAnother]);
    },
  );

  it('has the Hard tablet reveal another token only while no Cultist enemy is in play', () => {
    const condition = forTheGreaterGood.reference?.hardExpert.tablet?.revealsAnother?.condition;

    expect(condition).toEqual({
      kind: 'countOf',
      of: { ref: 'eachEnemy', trait: 'Cultist' },
      max: 0,
    });
  });
});

describe('For the Greater Good resolutions', () => {
  type Changes = ReturnType<typeof campaign.proposeResolution>;
  /** The story keys the changes record as true. */
  const recordedIn = (changes: Changes) =>
    (changes ?? []).flatMap((change) =>
      change.kind === 'command' && change.command.type === 'RecordStory'
        ? [change.command.key]
        : [],
    );
  /** Whether the changes ask the players to upgrade their decks now, rather than after Interlude III. */
  const upgradesDecks = (changes: Changes) =>
    (changes ?? []).some(
      (change) =>
        change.kind === 'byHand' &&
        change.textKey === 'scenario.forTheGreaterGood.resolution.upgradeDecks',
    );
  const offersThePuzzleBox = (changes: Changes) =>
    (changes ?? []).some(
      (change) =>
        change.kind === 'choice' &&
        change.options.some(
          (option) => option.type === 'EarnCard' && option.card === codes.puzzleBox,
        ),
    );

  it.each<{
    ending: string;
    outcome: ScenarioOutcome;
    records: string[];
    puzzleBox: boolean;
    upgrades: boolean;
  }>([
    {
      ending: 'R1',
      outcome: { kind: 'resolution', id: GREATER_GOOD_RESOLUTIONS.sanfordTakesNotice },
      records: [CIRCLE_STORY.discoveredHowToOpenThePuzzleBox],
      puzzleBox: true,
      upgrades: false,
    },
    {
      ending: 'R2',
      outcome: { kind: 'resolution', id: GREATER_GOOD_RESOLUTIONS.hiddenFromTheLodge },
      records: [CIRCLE_STORY.discoveredHowToOpenThePuzzleBox],
      puzzleBox: true,
      upgrades: true,
    },
    {
      ending: 'R3',
      outcome: { kind: 'resolution', id: GREATER_GOOD_RESOLUTIONS.guardianDefeated },
      records: [CIRCLE_STORY.guardianOfTheTrapEmergedAndWasDefeated],
      puzzleBox: false,
      upgrades: true,
    },
    {
      ending: 'no resolution',
      outcome: { kind: 'noResolution' },
      records: [CIRCLE_STORY.guardianOfTheTrapEmerged],
      puzzleBox: false,
      upgrades: true,
    },
  ])(
    'records $records after $ending, the Puzzle Box offered: $puzzleBox, decks upgraded now: $upgrades',
    ({ outcome, records, puzzleBox, upgrades }) => {
      // The game ends the same way for each row; the outcome passed in picks the steps.
      const ended = runFrom(ctx, started(), [
        { type: 'EndScenario', resolution: GREATER_GOOD_RESOLUTIONS.guardianDefeated },
      ]).state;
      const changes = campaign.proposeResolution(ctx, ended, greaterGoodResolutions, outcome);

      expect([recordedIn(changes), offersThePuzzleBox(changes), upgradesDecks(changes)]).toEqual([
        records,
        puzzleBox,
        upgrades,
      ]);
    },
  );
});
