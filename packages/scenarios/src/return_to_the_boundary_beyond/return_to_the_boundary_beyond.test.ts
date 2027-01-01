import { describe, expect, it } from 'vitest';
import {
  atLocation,
  campaign,
  cardDbWith,
  emptyState,
  engagedWith,
  execute,
  explorationDeck,
  instanceId,
  investigatorId,
  PlayTable,
  scenario,
  scenarioDeck,
  victoryDisplay,
  type Adjustment,
  type CampaignLog,
  type ChaosToken,
  type GameState,
  type InstanceId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  daisyMember,
  deferredCommands,
  makeCampaignLog,
  namesIn,
  pendingIds,
  resolutionSummary,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  BOUNDARY_BEYOND_CODES,
  boundaryBeyondResolutions,
  MEXICO_CITY,
  RETURN_TO_THE_BOUNDARY_BEYOND_CODES,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheBoundaryBeyond,
  returnToTheBoundaryBeyondCards,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheBoundaryBeyondCards, zealotInvestigatorCards),
  scenario: returnToTheBoundaryBeyond,
};
const original = BOUNDARY_BEYOND_CODES;
const story = FORGOTTEN_AGE_STORY;
const returnTo = RETURN_TO_THE_BOUNDARY_BEYOND_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const exploration = scenarioDeck(explorationDeck);
const zocaloOrCoyoacan = 'setupByHand:scenario.theBoundaryBeyond.setup.zocaloOrCoyoacan';
const startsPoisoned = 'setupByHand:scenario.theBoundaryBeyond.setup.poisoned';

/** Roland's and Daisy's standalone game with `seed`, which picks the locations' versions. */
function started(seed: number): GameState {
  const setup = scenario.compileSetup(ctx, { seed, difficulty: 'standard', investigators });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    answer(zocaloOrCoyoacan, 'done'),
    answer(startsPoisoned, 'done'),
  );
}

/** The encounter deck's card names for a campaign whose bag is `chaosBag`. */
function encounterDeckFor(chaosBag: readonly ChaosToken[]): string[] {
  const campaign: CampaignLog = makeCampaignLog({
    investigators: [rolandMember, daisyMember],
    scenarioIds: [returnToTheBoundaryBeyond.id],
    chaosBag,
  });
  const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign });
  return namesIn(ctx.cards, execute(ctx, emptyState(), setup).state, { kind: 'encounterDeck' });
}

describe('Return to The Boundary Beyond setup', () => {
  it.each([
    {
      seed: 1,
      inPlay: [
        original.templeRuins,
        original.chapultepecPark,
        returnTo.coyoacan,
        returnTo.zocalo,
        returnTo.metropolitanCathedral,
        returnTo.xochimilco,
      ],
      start: returnTo.zocalo,
    },
    {
      seed: 3,
      inPlay: [
        returnTo.templeRuins,
        returnTo.chapultepecPark,
        original.coyoacan,
        original.zocalo,
        returnTo.metropolitanCathedral,
        original.xochimilco,
      ],
      start: original.zocalo,
    },
  ])(
    'puts the original or the new version of each Present-Day location into play at random (seed $seed), everyone in that Zócalo',
    ({ seed, inPlay, start }) => {
      const state = started(seed);

      expect(codesIn(state, { kind: 'location', mapId: MEXICO_CITY }).sort()).toEqual(
        [...inPlay].sort(),
      );
      expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
        instanceId(`${start}#1`),
        instanceId(`${start}#1`),
      ]);
    },
  );

  it('shuffles only the twelve Ancient locations into the exploration deck', () => {
    expect(namesIn(ctx.cards, started(1), exploration).sort()).toEqual([
      'Canals of Tenochtitlán',
      'Canals of Tenochtitlán',
      'Chapultepec Hill',
      'Chapultepec Hill',
      'Lake Xochimilco',
      'Lake Xochimilco',
      'Sacred Woods',
      'Sacred Woods',
      'Temples of Tenochtitlán',
      'Temples of Tenochtitlán',
      'Templo Mayor',
      'Templo Mayor',
    ]);
  });

  it('sets aside the new Harbinger of Valusia with Padma Amrita and the four Poisoned weaknesses', () => {
    expect(namesIn(ctx.cards, started(1), { kind: 'setAside' }).sort()).toEqual([
      'Harbinger of Valusia',
      'Padma Amrita',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
    ]);
    expect(codesIn(started(1), { kind: 'setAside' })).toContain(
      RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
    );
  });

  it('keeps every Window to Another Time and Timeline Destabilization in the encounter deck, the Temporal Hunters in place of Temporal Flux', () => {
    const deck = namesIn(ctx.cards, started(1), { kind: 'encounterDeck' });

    expect(deck.filter((name) => name === 'Window to Another Time')).toHaveLength(3);
    expect(deck.filter((name) => name === 'Timeline Destabilization')).toHaveLength(3);
    expect(deck).toContain('Tindalos Alpha');
    expect(deck).not.toContain('A Tear in Time');
  });

  it.each<{ bag: string; chaosBag: ChaosToken[]; joins: string; missing: string }>([
    {
      bag: '2 cultist tokens',
      chaosBag: ['0', 'cultist', 'cultist', 'tablet'],
      joins: 'Brotherhood Acolyte',
      missing: 'Acolyte',
    },
    {
      bag: '1 cultist and 2 tablet tokens',
      chaosBag: ['0', 'cultist', 'tablet', 'tablet'],
      joins: 'Vengeful Serpent',
      missing: 'Fang of Yig',
    },
  ])(
    'gathers the Return to set for a bag with $bag: $joins, no $missing',
    ({ chaosBag, joins, missing }) => {
      const deck = encounterDeckFor(chaosBag);

      expect(deck).toContain(joins);
      expect(deck).not.toContain(missing);
    },
  );
});

describe('Return to The Boundary Beyond Explore abilities', () => {
  // The setup table above shows which new versions these seeds put into play.
  const seedWithNewTempleRuins = 3;
  const seedWithNewChapultepecPark = 3;
  const seedWithNewXochimilco = 1;
  const seedWithNewZocalo = 1;
  const seedWithNewCathedral = 1;
  const seedWithNewCoyoacan = 1;

  /** Roland's turn in the game with `seed`, at `location`, `top` on the exploration deck. */
  function rolandsTurnAt(seed: number, location: InstanceId, top: InstanceId): PlayTable {
    const table = PlayTable.setUp(ctx, { seed, difficulty: 'standard', investigators });
    table.play(answer(zocaloOrCoyoacan, 'done'));
    table.play(answer(startsPoisoned, 'done'));
    table.play({ type: 'MoveCard', cardId: top, to: exploration, index: 0 });
    if (table.state.investigators[0]?.locationId !== location) {
      table.play({
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: location,
        ignoreConnections: true,
      });
    }
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('places the circle Templo Mayor on the new Temple Ruins after Roland investigates it successfully', () => {
    const templeRuins = instanceId(`${returnTo.templeRuins}#1`);
    const table = rolandsTurnAt(
      seedWithNewTempleRuins,
      templeRuins,
      instanceId(`${original.temploMayorSerpents}#1`),
    );

    table.investigate(roland);
    table.play(answer(`reaction:${templeRuins}:0`, 'use'));

    expect(table.state.cards[templeRuins]?.code).toBe(original.temploMayorSerpents);
  });

  it.each([
    {
      how: 'fights',
      reaction: 0,
      act: (table: PlayTable, enemy: InstanceId) => table.fight(roland, enemy),
    },
    {
      how: 'evades',
      reaction: 1,
      act: (table: PlayTable, enemy: InstanceId) => {
        table.engage(roland, enemy);
        table.evade(roland, enemy);
      },
    },
  ])(
    'places the heart Lake Xochimilco on the new Xochimilco after Roland successfully $how an enemy there',
    ({ reaction, act }) => {
      const xochimilco = instanceId(`${returnTo.xochimilco}#1`);
      const table = rolandsTurnAt(
        seedWithNewXochimilco,
        xochimilco,
        instanceId(`${original.lakeXochimilcoActions}#1`),
      );
      const padma = instanceId(`${original.padmaAmrita}#1`);
      table.play({ type: 'MoveCard', cardId: padma, to: atLocation(xochimilco) });

      act(table, padma);
      table.play(answer(`reaction:${xochimilco}:${reaction}`, 'use'));

      expect(table.state.cards[xochimilco]?.code).toBe(original.lakeXochimilcoActions);
    },
  );

  it('lets Roland explore from the new Chapultepec Park once he passes an agility test', () => {
    const park = instanceId(`${returnTo.chapultepecPark}#1`);
    const table = rolandsTurnAt(
      seedWithNewChapultepecPark,
      park,
      instanceId(`${original.chapultepecHillDiscard}#1`),
    );

    table.useCardAction(roland, park);
    table.resolveTest('pass');

    expect(table.state.cards[park]?.code).toBe(original.chapultepecHillDiscard);
  });

  it('deals Roland 1 damage after he fails the agility test of the new Chapultepec Park', () => {
    const park = instanceId(`${returnTo.chapultepecPark}#1`);
    const table = rolandsTurnAt(
      seedWithNewChapultepecPark,
      park,
      instanceId(`${original.chapultepecHillDiscard}#1`),
    );

    table.useCardAction(roland, park);
    table.resolveTest('fail');
    table.takeWounds(roland);

    expect(table.state.investigators[0]?.tokens.damage).toBe(1);
    expect(table.state.cards[park]?.code).toBe(returnTo.chapultepecPark);
  });

  it('gives Roland 2 resources for 1 horror in the new Cathedral', () => {
    const cathedral = instanceId(`${returnTo.metropolitanCathedral}#1`);
    const table = rolandsTurnAt(
      seedWithNewCathedral,
      cathedral,
      instanceId(`${original.sacredWoodsDeck}#1`),
    );

    const horrorForResources = 0;
    table.useCardAction(roland, cathedral, horrorForResources);
    table.takeWounds(roland);

    expect(table.state.investigators[0]?.tokens).toMatchObject({ horror: 1, resource: 7 });
  });

  it('has Roland take the new Cathedral’s 1 horror before the Serpent engaged with him attacks, the 2 resources after it', () => {
    const cathedral = instanceId(`${returnTo.metropolitanCathedral}#1`);
    const serpent = instanceId(`${original.serpentOfTenochtitlan}#1`);
    const table = rolandsTurnAt(
      seedWithNewCathedral,
      cathedral,
      instanceId(`${original.sacredWoodsDeck}#1`),
    );
    table.play({ type: 'MoveCard', cardId: serpent, to: engagedWith(roland) });

    const horrorForResources = 0;
    table.useCardAction(roland, cathedral, horrorForResources);
    table.takeWounds(roland);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${serpent}`]);
    expect(table.board.investigator(roland)).toMatchObject({ horror: 1, resources: 5 });
    table.play(answer(`attackOfOpportunity:${serpent}`, 'skip'));
    expect(table.board.investigator(roland).resources).toBe(7);
  });

  it('lets Roland explore from the new Zócalo for 4 skill icons, which he is told to discard before the Serpent engaged with him attacks', () => {
    const zocalo = instanceId(`${returnTo.zocalo}#1`);
    const serpent = instanceId(`${original.serpentOfTenochtitlan}#1`);
    const canals = original.canalsOfTenochtitlanResources;
    const table = rolandsTurnAt(seedWithNewZocalo, zocalo, instanceId(`${canals}#1`));

    table.play({ type: 'MoveCard', cardId: serpent, to: engagedWith(roland) });

    table.useCardAction(roland, zocalo);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardHandWorth', investigatorId: roland, atLeast: 4, of: 'skillIcons' },
    ]);
    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${serpent}`]);
    expect(table.state.cards[zocalo]?.code).toBe(returnTo.zocalo);
    table.play(answer(`attackOfOpportunity:${serpent}`, 'skip'));
    expect(table.state.cards[zocalo]?.code).toBe(canals);
  });

  it.each([
    { resources: 9, explores: false },
    { resources: 10, explores: true },
  ])(
    'lets Roland explore from the new Cathedral with $resources resources: $explores',
    ({ resources, explores }) => {
      const cathedral = instanceId(`${returnTo.metropolitanCathedral}#1`);
      const temples = original.templesOfTenochtitlanDoom;
      const table = rolandsTurnAt(seedWithNewCathedral, cathedral, instanceId(`${temples}#1`));
      const rolandsStartingResources = 5;
      table.gainResources(roland, resources - rolandsStartingResources);

      const exploreAction = 1;
      if (explores) table.useCardAction(roland, cathedral, exploreAction);
      else
        expect(() => table.useCardAction(roland, cathedral, exploreAction)).toThrow(
          `the condition of action ${exploreAction} of ${cathedral}`,
        );

      expect(table.state.cards[cathedral]?.code).toBe(
        explores ? temples : returnTo.metropolitanCathedral,
      );
    },
  );

  it.each([
    { damage: 2, horror: 2, explores: false },
    { damage: 3, horror: 2, explores: true },
    { damage: 1, horror: 4, explores: true },
  ])(
    'lets Roland explore from the new Coyoacán with $damage damage and $horror horror: $explores',
    ({ damage, horror, explores }) => {
      const coyoacan = instanceId(`${returnTo.coyoacan}#1`);
      const woods = original.sacredWoodsAssets;
      const table = rolandsTurnAt(seedWithNewCoyoacan, coyoacan, instanceId(`${woods}#1`));
      table.takeDamage(roland, damage);
      table.takeHorror(roland, horror);

      if (explores) table.useCardAction(roland, coyoacan);
      else
        expect(() => table.useCardAction(roland, coyoacan)).toThrow(
          `the condition of action 0 of ${coyoacan}`,
        );

      expect(table.state.cards[coyoacan]?.code).toBe(explores ? woods : returnTo.coyoacan);
    },
  );
});

describe('Return to The Boundary Beyond, the Harbinger of Valusia', () => {
  const harbinger = instanceId(`${RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia}#1`);
  /** A log that says the Harbinger is still alive with 2 damage, or crossed that out. */
  const logSaying = (alive: boolean): CampaignLog =>
    makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [returnToTheBoundaryBeyond.id],
      story: {
        [story.harbingerIsStillAlive]: { kind: 'flag', value: alive },
        [story.harbingerDamage]: { kind: 'count', value: 2 },
      },
    });
  /** Roland's and Daisy's campaign game set up from `log`. */
  function startedFrom(log: CampaignLog): GameState {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    return stateAfter(
      ctx,
      execute(ctx, emptyState(), setup).state,
      answer(zocaloOrCoyoacan, 'done'),
      answer(startsPoisoned, 'done'),
    );
  }
  /** The Harbinger's log lines the end of `game` proposes, once `adjustment` changed it. */
  function harbingerLines(game: GameState, adjustment?: Adjustment): string[] {
    const changed = adjustment ? stateAfter(ctx, game, { type: 'ManualAdjust', adjustment }) : game;
    return resolutionSummary(
      campaign.proposeResolution(
        ctx,
        { ...changed, meta: { ...changed.meta, ended: true } },
        boundaryBeyondResolutions,
        { kind: 'noResolution' },
      ),
    ).filter((line) => line.startsWith('harbinger') || line.endsWith('.harbinger'));
  }

  it.each<{ log: string; alive: boolean; damage: number }>([
    { log: 'still alive', alive: true, damage: 2 },
    { log: 'crossed out', alive: false, damage: 0 },
  ])('sets it aside with $damage damage when the log has it $log with 2', ({ alive, damage }) => {
    const set = startedFrom(logSaying(alive)).cards[harbinger];

    expect(set?.zone).toEqual({ kind: 'setAside' });
    expect(set?.tokens.damage ?? 0).toBe(damage);
  });

  it('keeps the 2 damage it waited set aside with, the agenda never bringing it out', () => {
    expect(harbingerLines(startedFrom(logSaying(true)))).toEqual([`${story.harbingerDamage}: 2`]);
  });

  it('replaces the 2 damage with the 5 on it after 3 more', () => {
    expect(
      harbingerLines(startedFrom(logSaying(true)), {
        kind: 'tokens',
        cardId: harbinger,
        token: 'damage',
        delta: 3,
      }),
    ).toEqual([`${story.harbingerDamage}: 5`]);
  });

  it('crosses out that it is still alive once it is in the victory display', () => {
    expect(
      harbingerLines(startedFrom(logSaying(true)), {
        kind: 'moveCard',
        cardId: harbinger,
        to: victoryDisplay,
      }),
    ).toEqual([`${story.harbingerIsStillAlive}: false`]);
  });

  it('records nothing when the log has it crossed out already', () => {
    expect(
      harbingerLines(startedFrom(logSaying(false)), {
        kind: 'tokens',
        cardId: harbinger,
        token: 'damage',
        delta: 5,
      }),
    ).toEqual([]);
  });
});
