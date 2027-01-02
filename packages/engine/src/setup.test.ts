import { describe, expect, it } from 'vitest';
import {
  type Difficulty,
  type Zone,
  CommandRejected,
  encounterDeck,
  encounterDeckName,
  namedEncounterDeck,
  sameZone,
  trait,
  emptyState,
  execute,
  blankAgenda,
  blankEnemy,
  blankAsset,
  blankLocation,
  blankTreachery,
  cardCode,
  counterName,
  decisionId,
  PlayTable,
  cardDbFrom,
  cardDbWith,
  encounterSetCode,
  scenarioId,
  scenario,
  instanceId,
  cardImagePath,
  investigatorCode,
  investigatorCardStats,
  investigatorId,
  mapId,
  fixed,
  perInvestigator,
  scenarioDeckName,
  spawnZone,
  type AddMapStep,
  type CampaignLog,
  type Key,
  type Rejection,
  type SetupStep,
  type StartScenario,
} from './index';
import {
  agnes,
  agnesMember,
  campaignContext,
  daisy,
  daisyMember,
  investigatorSeats,
  campaignMember,
  makeCampaignLog,
  makeDefinition,
  makeSetupOptions,
  rejectionOf,
  roland,
  rolandMember,
  skids,
  standardInvestigatorCards,
  wendy,
} from '../test/utils';
import type { InvestigatorSeat } from './setup';
import { zoneKey } from './zone';
import { heldTokens } from './tokens';

const main = mapId('main');
/** A card db with only the standard investigators, whom `makeSetupOptions` seats. */
const investigatorCards = cardDbFrom(standardInvestigatorCards);

/** A map step for `main` with the given locations (unrevealed) and no connections. */
function mainMap(...codes: string[]): AddMapStep {
  return {
    kind: 'addMap',
    mapId: main,
    name: 'Main',
    locations: codes.map((code) => ({ code: cardCode(code) })),
  };
}

describe('compileSetup', () => {
  it('copies identity, difficulty, seed and the chaos bag for the difficulty', () => {
    const def = makeDefinition({
      id: scenarioId('demo'),
      chaosBag: { easy: ['+1'], standard: [], hard: ['-4', 'skull'], expert: [] },
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions({ difficulty: 'hard', seed: 42 }),
    );

    expect(command).toMatchObject({
      type: 'StartScenario',
      scenarioId: 'demo',
      difficulty: 'hard',
      seed: 42,
      chaosBag: ['-4', 'skull'],
    });
  });

  it('puts agendas and acts into their decks in order, side a up', () => {
    const def = makeDefinition({
      agendaDeck: [cardCode('ag1'), cardCode('ag2')],
      actDeck: [cardCode('act1')],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards).toEqual([
      { id: 'ag1#1', code: 'ag1', zone: { kind: 'agendaDeck' }, faceUp: true },
      { id: 'ag2#1', code: 'ag2', zone: { kind: 'agendaDeck' }, faceUp: true },
      { id: 'act1#1', code: 'act1', zone: { kind: 'actDeck' }, faceUp: true },
    ]);
  });

  it('puts the agendas of a second agenda deck and a second act deck into decks numbered 2', () => {
    const def = makeDefinition({
      agendaDeck: [cardCode('ag1')],
      actDeck: [cardCode('act1')],
      furtherAgendaDecks: [[cardCode('second_deck_ag1')]],
      furtherActDecks: [[cardCode('second_deck_act1')]],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards).toEqual([
      { id: 'ag1#1', code: 'ag1', zone: { kind: 'agendaDeck' }, faceUp: true },
      { id: 'act1#1', code: 'act1', zone: { kind: 'actDeck' }, faceUp: true },
      {
        id: 'second_deck_ag1#1',
        code: 'second_deck_ag1',
        zone: { kind: 'agendaDeck', number: 2 },
        faceUp: true,
      },
      {
        id: 'second_deck_act1#1',
        code: 'second_deck_act1',
        zone: { kind: 'actDeck', number: 2 },
        faceUp: true,
      },
    ]);
  });

  it('sets cards aside and numbers copies of the same code', () => {
    const def = makeDefinition({
      setup: [{ kind: 'setAside', codes: [cardCode('x'), cardCode('x'), cardCode('y')] }],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards.map((c) => [c.id, c.zone.kind])).toEqual([
      ['x#1', 'setAside'],
      ['x#2', 'setAside'],
      ['y#1', 'setAside'],
    ]);
  });

  it.each([
    { seed: 1, order: ['cultist_c#1', 'cultist_b#1', 'cultist_a#1'] },
    { seed: 4, order: ['cultist_b#1', 'cultist_c#1', 'cultist_a#1'] },
  ])(
    'shuffles the Cultist deck to the order of seed $seed, leaving a set-aside card in place',
    ({ seed, order }) => {
      const def = makeDefinition({
        setup: [
          {
            kind: 'scenarioDeck',
            deck: scenarioDeckName('cultist'),
            codes: [cardCode('cultist_a'), cardCode('cultist_b'), cardCode('cultist_c')],
          },
          { kind: 'setAside', codes: [cardCode('masked_hunter')] },
          { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: scenarioDeckName('cultist') } },
        ],
      });

      const command = scenario.compileSetup(
        { cards: investigatorCards, scenario: def },
        makeSetupOptions({ seed }),
      );

      expect(command.cards.map((c) => [c.id, c.zone.kind])).toEqual([
        ...order.map((id) => [id, 'scenarioDeck']),
        ['masked_hunter#1', 'setAside'],
      ]);
    },
  );

  it('keeps a scenario deck in the order given when no step shuffles it', () => {
    const def = makeDefinition({
      setup: [
        {
          kind: 'scenarioDeck',
          deck: scenarioDeckName('cultist'),
          codes: [cardCode('cultist_a'), cardCode('cultist_b'), cardCode('cultist_c')],
        },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards.map((c) => c.id)).toEqual(['cultist_a#1', 'cultist_b#1', 'cultist_c#1']);
  });

  it.each([1, 2, 3, 4, 5])(
    'shuffles only the bottom two of the Cultist deck with seed %i, the top two staying on top',
    (seed) => {
      const def = makeDefinition({
        setup: [
          {
            kind: 'scenarioDeck',
            deck: scenarioDeckName('cultist'),
            codes: [
              cardCode('top_a'),
              cardCode('top_b'),
              cardCode('bottom_a'),
              cardCode('bottom_b'),
            ],
          },
          {
            kind: 'shuffle',
            zone: { kind: 'scenarioDeck', deck: scenarioDeckName('cultist') },
            bottom: 2,
          },
        ],
      });

      const ids = scenario
        .compileSetup({ cards: investigatorCards, scenario: def }, makeSetupOptions({ seed }))
        .cards.map((c) => c.id);

      expect(ids.slice(0, 2)).toEqual(['top_a#1', 'top_b#1']);
      expect([...ids.slice(2)].sort()).toEqual(['bottom_a#1', 'bottom_b#1']);
    },
  );

  it('shuffles the bottom two into both orders across seeds', () => {
    const bottoms = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
      scenario
        .compileSetup(
          {
            cards: investigatorCards,
            scenario: makeDefinition({
              setup: [
                {
                  kind: 'scenarioDeck',
                  deck: scenarioDeckName('cultist'),
                  codes: [cardCode('top_a'), cardCode('bottom_a'), cardCode('bottom_b')],
                },
                {
                  kind: 'shuffle',
                  zone: { kind: 'scenarioDeck', deck: scenarioDeckName('cultist') },
                  bottom: 2,
                },
              ],
            }),
          },
          makeSetupOptions({ seed }),
        )
        .cards.map((c) => c.id)
        .slice(1)
        .join(),
    );

    expect(new Set(bottoms)).toEqual(new Set(['bottom_a#1,bottom_b#1', 'bottom_b#1,bottom_a#1']));
  });

  it('spawns an enemy at a location', () => {
    const def = makeDefinition({
      setup: [mainMap('loc'), { kind: 'spawn', code: cardCode('enemy'), at: cardCode('loc') }],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards[1]).toEqual({
      id: 'enemy#1',
      code: 'enemy',
      zone: spawnZone(instanceId('loc#1')),
      faceUp: true,
    });
  });

  it('spawns an enemy with the doom its "after it enters play" ability places', () => {
    const def = makeDefinition({
      setup: [
        mainMap('loc'),
        { kind: 'spawn', code: cardCode('acolyte'), at: cardCode('loc'), tokens: { doom: 1 } },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards[1]).toMatchObject({ id: 'acolyte#1', tokens: { doom: 1 } });
  });

  it('seats investigators in the given order with the printed stats and picture of their card', () => {
    const roland = {
      code: investigatorCode('01001'),
      name: 'Roland Banks',
      health: 9,
      sanity: 5,
      skills: { willpower: 3, intellect: 3, combat: 4, agility: 2 },
    };
    const daisy = {
      code: investigatorCode('01002'),
      name: 'Daisy Walker',
      health: 5,
      sanity: 9,
      skills: { willpower: 3, intellect: 5, combat: 2, agility: 2 },
      imageSrc: cardImagePath('/bundles/cards/01002.png'),
    };
    const ctx = {
      cards: cardDbFrom([
        investigatorCardStats(roland),
        investigatorCardStats(daisy),
        ...standardInvestigatorCards,
      ]),
    };
    const seats = [
      { id: investigatorId('daisy'), code: daisy.code },
      { id: investigatorId('roland'), code: roland.code },
    ];

    const command = scenario.compileSetup(
      { ...ctx, scenario: makeDefinition() },
      makeSetupOptions({ investigators: seats }),
    );

    expect(command.investigators).toEqual([
      {
        id: 'daisy',
        code: daisy.code,
        name: 'Daisy Walker',
        seat: 0,
        health: 5,
        sanity: 9,
        tokens: { resource: 5 },
        skills: daisy.skills,
        imageSrc: '/bundles/cards/01002.png',
        status: 'active',
      },
      expect.objectContaining({ id: 'roland', name: 'Roland Banks', seat: 1 }),
    ]);
  });

  it('rejects a seat whose code has no investigator card', () => {
    const notACard = investigatorCode('not_a_card');
    const seats = [{ id: investigatorId('nobody'), code: notACard }];

    const rejection = rejectionOf(() =>
      scenario.compileSetup(
        { cards: investigatorCards, scenario: makeDefinition() },
        makeSetupOptions({ investigators: seats }),
      ),
    );

    expect(rejection).toEqual({ code: 'unknownInvestigatorCard', investigatorCode: notACard });
  });

  it('places investigators at a location and reveals it with its clues', () => {
    const ctx = {
      cards: cardDbFrom([
        blankLocation('start', { clues: perInvestigator(1) }),
        ...standardInvestigatorCards,
      ]),
    };
    const def = makeDefinition({
      setup: [mainMap('start'), { kind: 'moveInvestigators', to: cardCode('start') }],
    });

    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(2) }),
    );

    expect(command.investigators.map((inv) => inv.locationId)).toEqual(['start#1', 'start#1']);
    expect(command.cards[0]).toMatchObject({ faceUp: true, tokens: { clue: 2 } });
  });

  it('puts the Fishing Vessel into play at the dock with every investigator in it', () => {
    const ctx = {
      cards: cardDbFrom([
        blankLocation('dock'),
        blankAsset('fishing_vessel', { vehicle: {} }),
        ...standardInvestigatorCards,
      ]),
    };
    const def = makeDefinition({
      setup: [
        mainMap('dock'),
        { kind: 'spawn', code: cardCode('fishing_vessel'), at: cardCode('dock') },
        { kind: 'moveInvestigators', to: cardCode('dock'), inVehicle: cardCode('fishing_vessel') },
      ],
    });

    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(2) }),
    );

    expect(command.cards.find((card) => card.code === 'fishing_vessel')?.zone).toEqual({
      kind: 'atLocation',
      locationId: 'dock#1',
    });
    expect(
      command.investigators.map(({ locationId, vehicle }) => ({ locationId, vehicle })),
    ).toEqual([
      { locationId: 'dock#1', vehicle: 'fishing_vessel#1' },
      { locationId: 'dock#1', vehicle: 'fishing_vessel#1' },
    ]);
  });

  describe('two cars at the front road location, drawn from a shuffled deck (Horror in High Gear)', () => {
    const front = { column: 3, row: 0 };
    const roadDeck = scenarioDeckName('road');
    const roadCards = [
      blankLocation('rear_road'),
      blankLocation('front_road'),
      blankAsset('dawsons_car', { vehicle: { limit: 2 } }),
      blankAsset('harpers_car', { vehicle: { limit: 2 } }),
      ...standardInvestigatorCards,
    ];
    const ctx = { cards: cardDbFrom(roadCards) };
    /** The rear and front road locations dealt off the Road deck, then both cars at the front. */
    const roadWithCars: SetupStep[] = [
      {
        kind: 'scenarioDeck',
        deck: roadDeck,
        codes: [cardCode('rear_road'), cardCode('front_road')],
      },
      {
        kind: 'addMap',
        mapId: main,
        name: 'Road',
        locations: [],
        fromDeck: { deck: roadDeck, cells: [{ column: 0, row: 0 }, front] },
      },
      { kind: 'spawn', code: cardCode('dawsons_car'), at: { mapId: main, at: front } },
      { kind: 'spawn', code: cardCode('harpers_car'), at: { mapId: main, at: front } },
    ];

    it('spawns each car at the location in the front cell', () => {
      const command = scenario.compileSetup(
        { ...ctx, scenario: makeDefinition({ setup: roadWithCars }) },
        makeSetupOptions({ investigators: investigatorSeats(1) }),
      );

      expect(
        command.cards
          .filter((card) => card.code === 'dawsons_car' || card.code === 'harpers_car')
          .map((card) => card.zone),
      ).toEqual([
        { kind: 'atLocation', locationId: 'front_road#1' },
        { kind: 'atLocation', locationId: 'front_road#1' },
      ]);
    });

    it('seats each investigator in the car their seat names', () => {
      const def = makeDefinition({
        setup: [
          ...roadWithCars,
          {
            kind: 'moveInvestigators',
            to: { mapId: main, at: front },
            inVehicle: {
              bySeat: [cardCode('harpers_car'), cardCode('dawsons_car'), cardCode('harpers_car')],
            },
          },
        ],
      });

      const command = scenario.compileSetup(
        { ...ctx, scenario: def },
        makeSetupOptions({ investigators: investigatorSeats(3) }),
      );

      expect(command.investigators.map(({ vehicle }) => vehicle)).toEqual([
        'harpers_car#1',
        'dawsons_car#1',
        'harpers_car#1',
      ]);
    });

    it('refuses three investigators in a car with room for two', () => {
      const def = makeDefinition({
        setup: [
          ...roadWithCars,
          {
            kind: 'moveInvestigators',
            to: { mapId: main, at: front },
            inVehicle: {
              bySeat: [cardCode('dawsons_car'), cardCode('dawsons_car'), cardCode('dawsons_car')],
            },
          },
        ],
      });

      const rejection = rejectionOf(() =>
        scenario.compileSetup(
          { ...ctx, scenario: def },
          makeSetupOptions({ investigators: investigatorSeats(3) }),
        ),
      );

      expect(rejection).toEqual({ code: 'setupVehicleFull', cardCode: 'dawsons_car', limit: 2 });
    });

    it('leaves the investigators in no car once a later step moves them without one', () => {
      const def = makeDefinition({
        setup: [
          ...roadWithCars,
          {
            kind: 'moveInvestigators',
            to: { mapId: main, at: front },
            inVehicle: cardCode('dawsons_car'),
          },
          { kind: 'moveInvestigators', to: { mapId: main, at: { column: 0, row: 0 } } },
        ],
      });

      const command = scenario.compileSetup(
        { ...ctx, scenario: def },
        makeSetupOptions({ investigators: investigatorSeats(1) }),
      );

      expect(command.investigators[0]?.vehicle).toBeUndefined();
    });

    it('spawns two random enemies together at the rear cell, named twice', () => {
      const rear = { mapId: main, at: { column: 0, row: 0 } };
      const def = makeDefinition({
        setup: [
          ...roadWithCars,
          {
            kind: 'spawnAtRandom',
            codes: [cardCode('hit_van'), cardCode('pursuing_motorcar')],
            count: 2,
            at: [rear, rear],
          },
        ],
      });

      const command = scenario.compileSetup(
        {
          cards: cardDbFrom([...roadCards, blankEnemy('hit_van'), blankEnemy('pursuing_motorcar')]),
          scenario: def,
        },
        makeSetupOptions({ investigators: investigatorSeats(1) }),
      );

      expect(
        command.cards
          .filter((card) => card.code === 'hit_van' || card.code === 'pursuing_motorcar')
          .map((card) => card.zone),
      ).toEqual([
        { kind: 'atLocation', locationId: 'rear_road#1' },
        { kind: 'atLocation', locationId: 'rear_road#1' },
      ]);
    });
  });

  it('places investigators at the location drawn at random in a cell, and reveals it', () => {
    const leftmost = { column: 0, row: 0 };
    const def = makeDefinition({
      setup: [
        {
          kind: 'addMap',
          mapId: main,
          name: 'Main',
          locations: [],
          atRandom: {
            codes: [cardCode('car_a'), cardCode('car_b'), cardCode('car_c')],
            cells: [leftmost, { column: 3, row: 0 }],
          },
        },
        { kind: 'moveInvestigators', to: { mapId: main, at: leftmost } },
      ],
    });

    const cards = cardDbFrom([
      blankLocation('car_a'),
      blankLocation('car_b'),
      blankLocation('car_c'),
      ...standardInvestigatorCards,
    ]);

    const command = scenario.compileSetup(
      { cards, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(2) }),
    );

    const [atLeftmost] =
      Object.entries(command.maps?.[main]?.layout ?? {}).find(([, at]) => at.column === 0) ?? [];
    expect(command.investigators.map((inv) => inv.locationId)).toEqual([atLeftmost, atLeftmost]);
    expect(command.cards.find((card) => card.id === atLeftmost)?.faceUp).toBe(true);
  });

  it('rejects starting the investigators in a cell where no location is', () => {
    const def = makeDefinition({
      setup: [
        mainMap('start'),
        { kind: 'moveInvestigators', to: { mapId: main, at: { column: 6, row: 0 } } },
      ],
    });

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ cards: investigatorCards, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupCellEmpty', mapId: main, at: { column: 6, row: 0 } });
  });

  it('leaves investigators unplaced without a moveInvestigators step', () => {
    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: makeDefinition() },
      makeSetupOptions(),
    );

    expect(command.investigators[0]?.locationId).toBeUndefined();
  });

  it('places a fixed number of tokens and adds to tokens already there', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAside', codes: [cardCode('target')] },
        { kind: 'placeTokens', target: cardCode('target'), token: 'doom', amount: 1 },
        { kind: 'placeTokens', target: cardCode('target'), token: 'doom', amount: 2 },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards[0]?.tokens).toEqual({ doom: 3 });
  });

  it('partially floods the harbour and the slums on the map, but not the set-aside reef', () => {
    const def = makeDefinition({
      setup: [
        mainMap('harbour', 'slums', 'church'),
        { kind: 'setAside', codes: [cardCode('reef')] },
        {
          kind: 'flood',
          codes: [cardCode('harbour'), cardCode('slums'), cardCode('reef')],
          level: 'partial',
        },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards.map((card) => [card.code, card.flood])).toEqual([
      [cardCode('harbour'), 'partial'],
      [cardCode('slums'), 'partial'],
      [cardCode('church'), undefined],
      [cardCode('reef'), undefined],
    ]);
  });

  it('starts the game with 2 barriers between the harbour and the slums and 1 between the slums and the church', () => {
    const ctx = {
      cards: cardDbFrom([
        blankLocation('harbour'),
        blankLocation('slums'),
        blankLocation('church'),
        ...standardInvestigatorCards,
      ]),
    };
    const def = makeDefinition({
      setup: [
        {
          ...mainMap('harbour', 'slums', 'church'),
          connections: [
            { from: cardCode('harbour'), to: cardCode('slums') },
            { from: cardCode('slums'), to: cardCode('church') },
          ],
        },
        {
          kind: 'placeBarriers',
          barriers: [
            { between: [cardCode('harbour'), cardCode('slums')], count: 2 },
            { between: [cardCode('slums'), cardCode('church')], count: 1 },
          ],
        },
      ],
    });
    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    const { state } = execute({ ...ctx, scenario: def }, emptyState(), command);

    expect(state.board.barriers).toEqual([
      { between: ['harbour#1', 'slums#1'], count: 2 },
      { between: ['slums#1', 'church#1'], count: 1 },
    ]);
  });

  it('places no tokens with onlyOnTheMap on a card that waits set aside', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAside', codes: [cardCode('target')] },
        {
          kind: 'placeTokens',
          target: cardCode('target'),
          token: 'clue',
          amount: 1,
          onlyOnTheMap: true,
        },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards[0]?.tokens).toBeUndefined();
  });

  it('places tokens per investigator', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAside', codes: [cardCode('target')] },
        {
          kind: 'placeTokens',
          target: cardCode('target'),
          token: 'clue',
          amount: perInvestigator(2),
        },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(3) }),
    );

    expect(command.cards[0]?.tokens).toEqual({ clue: 6 });
  });

  describe('placing as many tokens as a count record of the log holds', () => {
    const harbingerDamage = {
      kind: 'placeTokens',
      target: cardCode('target'),
      token: 'damage',
      amount: { loggedCount: 'harbingerDamage' },
    } as const;
    const def = makeDefinition({
      setup: [{ kind: 'setAside', codes: [cardCode('target')] }, harbingerDamage],
    });

    it('places the 4 damage the log records', () => {
      const command = scenario.compileSetup(
        { cards: investigatorCards, scenario: def },
        {
          seed: 1,
          investigators: investigatorSeats(1),
          // The tank investigatorSeats(1) seats, on the campaign's team.
          campaign: makeCampaignLog({
            investigators: [campaignMember('tank', 'Tank', 8, 6)],
            story: { harbingerDamage: { kind: 'count', value: 4 } },
            scenarioIds: [def.id],
            position: 0,
          }),
        },
      );

      expect(command.cards[0]?.tokens).toEqual({ damage: 4 });
    });

    it('places no damage in a standalone game, which has no log', () => {
      const command = scenario.compileSetup(
        { cards: investigatorCards, scenario: def },
        makeSetupOptions(),
      );

      expect(command.cards[0]?.tokens?.damage ?? 0).toBe(0);
    });
  });

  it('rejects a step that targets a card no earlier step created', () => {
    const def = makeDefinition({ setup: [{ kind: 'moveInvestigators', to: cardCode('missing') }] });

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ cards: investigatorCards, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupTargetNotFound', cardCode: 'missing' });
  });

  it('rejects a step that targets a code with several instances', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAside', codes: [cardCode('twin'), cardCode('twin')] },
        { kind: 'placeTokens', target: cardCode('twin'), token: 'doom', amount: 1 },
      ],
    });

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ cards: investigatorCards, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupTargetAmbiguous', cardCode: 'twin' });
  });
});

describe('compileSetup addMap', () => {
  it('adds several maps, visible unless stated otherwise', () => {
    const def = makeDefinition({
      setup: [
        mainMap(),
        { kind: 'addMap', mapId: mapId('dream'), name: 'Dream', visible: false, locations: [] },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.maps).toEqual({
      main: { name: 'Main', visible: true, connections: [], layout: {} },
      dream: { name: 'Dream', visible: false, connections: [], layout: {} },
    });
  });

  it('lays the locations out in the cells the step gives them', () => {
    const ctx = {
      cards: cardDbFrom([blankLocation('a'), blankLocation('b'), ...standardInvestigatorCards]),
    };
    const def = makeDefinition({
      setup: [
        {
          ...mainMap(),
          locations: [{ code: cardCode('a'), at: { column: 0, row: 1 } }, { code: cardCode('b') }],
        },
      ],
    });

    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    expect(command.maps?.[main]?.layout).toEqual({ 'a#1': { column: 0, row: 1 } });
  });

  it('puts its locations onto the map unrevealed unless face up', () => {
    const ctx = { cards: cardDbFrom([blankLocation('b'), ...standardInvestigatorCards]) };
    const def = makeDefinition({
      setup: [
        {
          ...mainMap(),
          locations: [{ code: cardCode('a') }, { code: cardCode('b'), faceUp: true }],
        },
      ],
    });

    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    expect(command.cards).toEqual([
      { id: 'a#1', code: 'a', zone: { kind: 'location', mapId: main }, faceUp: false },
      { id: 'b#1', code: 'b', zone: { kind: 'location', mapId: main }, faceUp: true },
    ]);
  });

  it('places clues per investigator on a location put into play revealed', () => {
    const ctx = {
      cards: cardDbFrom([
        blankLocation('loc', { clues: perInvestigator(2) }),
        ...standardInvestigatorCards,
      ]),
    };
    const def = makeDefinition({
      setup: [{ ...mainMap(), locations: [{ code: cardCode('loc'), faceUp: true }] }],
    });

    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(2) }),
    );

    expect(command.cards[0]?.tokens).toEqual({ clue: 4 });
  });

  it('places no clue tokens on a revealed location without clues', () => {
    const ctx = {
      cards: cardDbFrom([
        blankLocation('loc', { clues: perInvestigator(0) }),
        ...standardInvestigatorCards,
      ]),
    };
    const def = makeDefinition({
      setup: [{ ...mainMap(), locations: [{ code: cardCode('loc'), faceUp: true }] }],
    });

    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    expect(command.cards[0]?.tokens).toBeUndefined();
  });

  it('connects its locations two-way by default and one-way on request', () => {
    const def = makeDefinition({
      setup: [
        {
          ...mainMap('a', 'b'),
          connections: [
            { from: cardCode('a'), to: cardCode('b') },
            { from: cardCode('b'), to: cardCode('a'), oneWay: true },
          ],
        },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.maps?.[main]?.connections).toEqual([
      { from: 'a#1', to: 'b#1', oneWay: false },
      { from: 'b#1', to: 'a#1', oneWay: true },
    ]);
  });

  it('resolves connection codes among its own locations only', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAside', codes: [cardCode('a')] },
        { ...mainMap('a', 'b'), connections: [{ from: cardCode('a'), to: cardCode('b') }] },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.maps?.[main]?.connections).toEqual([{ from: 'a#2', to: 'b#1', oneWay: false }]);
  });

  it('connects a location of the map to a card an earlier step set aside, for when it joins the map', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAside', codes: [cardCode('b')] },
        { ...mainMap('a'), connections: [{ from: cardCode('a'), to: cardCode('b') }] },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.maps?.[main]?.connections).toEqual([{ from: 'a#1', to: 'b#1', oneWay: false }]);
  });

  it('rejects a connection to a card no step placed', () => {
    const def = makeDefinition({
      setup: [{ ...mainMap('a'), connections: [{ from: cardCode('a'), to: cardCode('b') }] }],
    });

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ cards: investigatorCards, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupTargetNotFound', cardCode: 'b' });
  });
});

describe('compileSetup buildEncounterDeck', () => {
  const ghoul = blankEnemy('ghoul', { encounterCode: encounterSetCode('set1'), quantity: 3 });
  const curse = blankTreachery('curse', { encounterCode: encounterSetCode('set1'), quantity: 2 });
  const rat = blankEnemy('rat', { encounterCode: encounterSetCode('set2') });
  const room = blankLocation('room', { encounterCode: encounterSetCode('set1') });
  const plan = blankAgenda('plan', fixed(3), { encounterCode: encounterSetCode('set1') });
  const ctx = { cards: cardDbFrom([ghoul, curse, rat, room, plan, ...standardInvestigatorCards]) };

  function deckCodes(setup: SetupStep[]): string[] {
    const command = scenario.compileSetup(
      { ...ctx, scenario: makeDefinition({ setup }) },
      makeSetupOptions(),
    );
    return command.cards
      .filter((card) => card.zone.kind === 'encounterDeck')
      .map((card) => card.code);
  }

  it('adds every copy of the enemies and treacheries in the given sets', () => {
    const codes = deckCodes([
      { kind: 'buildEncounterDeck', sets: [encounterSetCode('set1'), encounterSetCode('set2')] },
    ]);

    expect(codes).toEqual(['ghoul', 'ghoul', 'ghoul', 'curse', 'curse', 'rat']);
  });

  it('leaves out copies that other steps put on the table, before or after the deck', () => {
    const codes = deckCodes([
      { kind: 'setAside', codes: [cardCode('ghoul')] },
      { kind: 'buildEncounterDeck', sets: [encounterSetCode('set1')] },
      { kind: 'setAside', codes: [cardCode('curse'), cardCode('curse')] },
    ]);

    expect(codes).toEqual(['ghoul', 'ghoul']);
  });

  it('leaves out every copy of an excluded code', () => {
    const codes = deckCodes([
      {
        kind: 'buildEncounterDeck',
        sets: [encounterSetCode('set1')],
        exclude: [cardCode('ghoul')],
      },
    ]);

    expect(codes).toEqual(['curse', 'curse']);
  });

  it('counts a card without a quantity as one copy', () => {
    const codes = deckCodes([{ kind: 'buildEncounterDeck', sets: [encounterSetCode('set2')] }]);

    expect(codes).toEqual(['rat']);
  });

  it('shuffles in a card of a set it does not gather', () => {
    const codes = deckCodes([
      { kind: 'buildEncounterDeck', sets: [encounterSetCode('set1')] },
      { kind: 'shuffleIntoEncounterDeck', codes: [cardCode('rat')] },
    ]);

    expect(codes).toEqual(['ghoul', 'ghoul', 'ghoul', 'curse', 'curse', 'rat']);
  });

  it('adds no extra copy for a shuffled-in card of a gathered set: still 3 ghouls', () => {
    const codes = deckCodes([
      { kind: 'buildEncounterDeck', sets: [encounterSetCode('set1')] },
      { kind: 'shuffleIntoEncounterDeck', codes: [cardCode('ghoul')] },
    ]);

    expect(codes.filter((code) => code === 'ghoul')).toHaveLength(3);
  });

  it('rejects an encounter set without cards', () => {
    const def = makeDefinition({
      setup: [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('typo')] }],
    });

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'unknownEncounterSet', encounterCode: 'typo' });
  });
});

describe('compileSetup with a spectral encounter deck beside the standard one', () => {
  const spectral = trait('Spectral');
  const wraith = blankEnemy('wraith', {
    encounterCode: encounterSetCode('haunting'),
    traits: [spectral],
    quantity: 2,
  });
  const spectralCurse = blankTreachery('spectral_curse', {
    encounterCode: encounterSetCode('haunting'),
    traits: [spectral],
  });
  const rat = blankEnemy('rat', { encounterCode: encounterSetCode('haunting'), quantity: 2 });
  const spectralTrap = blankTreachery('spectral_trap', { traits: [spectral] });
  const ctx = {
    cards: cardDbFrom([wraith, spectralCurse, rat, spectralTrap, ...standardInvestigatorCards]),
    scenario: makeDefinition({
      secondEncounterDeck: { name: encounterDeckName('spectral'), trait: spectral },
      setup: [
        { kind: 'buildEncounterDeck', sets: [encounterSetCode('haunting')] },
        { kind: 'shuffleIntoEncounterDeck', codes: [cardCode('spectral_trap')] },
      ],
    }),
  };
  const command = scenario.compileSetup(ctx, makeSetupOptions());
  const codesIn = (zone: Zone) =>
    command.cards.filter((card) => sameZone(card.zone, zone)).map((card) => card.code);

  it('builds the Spectral cards into the spectral deck, shuffled-in ones too', () => {
    expect(codesIn(namedEncounterDeck(encounterDeckName('spectral')))).toEqual([
      'wraith',
      'wraith',
      'spectral_curse',
      'spectral_trap',
    ]);
  });

  it('builds the other cards into the standard deck', () => {
    expect(codesIn(encounterDeck)).toEqual(['rat', 'rat']);
  });

  it('shuffles both decks as the scenario starts', () => {
    const { events } = execute(ctx, emptyState(), command);

    expect(events.flatMap((event) => (event.type === 'DeckShuffled' ? [event.zone] : []))).toEqual([
      encounterDeck,
      namedEncounterDeck(encounterDeckName('spectral')),
    ]);
  });
});

describe('compileSetup in a campaign', () => {
  const theGathering = scenarioId('the_gathering');
  const theMidnightMasks = scenarioId('the_midnight_masks');
  const rolandSeat = { id: investigatorId('roland'), code: roland.code };
  const daisySeat = { id: investigatorId('daisy'), code: daisy.code };
  /** The Midnight Masks, whose own bag the campaign's bag replaces. */
  const midnightMasks = {
    cards: campaignContext.cards,
    scenario: makeDefinition({
      id: theMidnightMasks,
      chaosBag: { easy: ['+1'], standard: ['0'], hard: ['-2'], expert: ['-3'] },
    }),
  };
  /** Roland and Daisy before The Midnight Masks, on hard, with a bag the first scenario changed. */
  const beforeMidnightMasks = makeCampaignLog({
    difficulty: 'hard',
    investigators: [rolandMember, daisyMember],
    chaosBag: ['-1', 'skull', 'cultist'],
    scenarioIds: [theGathering, theMidnightMasks],
    position: 1,
  });

  it('takes the difficulty and the chaos bag from the log and passes the log on', () => {
    const command = scenario.compileSetup(midnightMasks, {
      seed: 1,
      investigators: [rolandSeat, daisySeat],
      campaign: beforeMidnightMasks,
    });

    expect(command).toMatchObject({
      difficulty: 'hard',
      chaosBag: ['-1', 'skull', 'cultist'],
      campaign: beforeMidnightMasks,
    });
  });

  it('starts each investigator with damage for physical and horror for mental trauma', () => {
    const log = {
      ...beforeMidnightMasks,
      investigators: [
        { ...rolandMember, physicalTrauma: 2 },
        { ...daisyMember, mentalTrauma: 1 },
      ],
    };

    const command = scenario.compileSetup(midnightMasks, {
      seed: 1,
      investigators: [daisySeat, rolandSeat],
      campaign: log,
    });

    expect(command.investigators.map(({ code, tokens }) => [code, tokens])).toEqual([
      [daisy.code, { horror: 1, resource: 5 }],
      [roland.code, { damage: 2, resource: 5 }],
    ]);
  });

  it.each([
    [
      'a scenario other than the next one',
      { ...beforeMidnightMasks, position: 0 },
      [rolandSeat, daisySeat],
      { code: 'notNextCampaignScenario', scenarioId: theMidnightMasks, next: theGathering },
    ],
    [
      'a finished campaign',
      { ...beforeMidnightMasks, position: 2 },
      [rolandSeat, daisySeat],
      { code: 'notNextCampaignScenario', scenarioId: theMidnightMasks, next: undefined },
    ],
    [
      'an investigator who is not on the team',
      beforeMidnightMasks,
      [rolandSeat, daisySeat, { id: investigatorId('wendy'), code: wendy.code }],
      { code: 'notOnCampaignTeam', investigatorCode: wendy.code },
    ],
    [
      'a killed investigator',
      { ...beforeMidnightMasks, investigators: [rolandMember, { ...daisyMember, fate: 'killed' }] },
      [rolandSeat, daisySeat],
      { code: 'investigatorNeedsReplacement', investigatorCode: daisy.code, fate: 'killed' },
    ],
    [
      'an insane investigator',
      { ...beforeMidnightMasks, investigators: [{ ...rolandMember, fate: 'insane' }, daisyMember] },
      [rolandSeat, daisySeat],
      { code: 'investigatorNeedsReplacement', investigatorCode: roland.code, fate: 'insane' },
    ],
    [
      'a team without one of its members',
      beforeMidnightMasks,
      [rolandSeat],
      { code: 'campaignMemberNotSeated', investigatorCode: daisy.code },
    ],
  ] as const)('rejects %s', (_, log, seats, rejection) => {
    expect(
      rejectionOf(() =>
        scenario.compileSetup(midnightMasks, { seed: 1, investigators: seats, campaign: log }),
      ),
    ).toEqual(rejection);
  });
});

describe('compileSetup of a scenario played by stand-ins', () => {
  const prologue = scenarioId('prologue');
  /** A prologue that Agnes, Wendy or Skids play instead of the team. */
  const prologueCtx = {
    cards: campaignContext.cards,
    scenario: makeDefinition({ id: prologue, standIns: [agnes.code, wendy.code, skids.code] }),
  };
  const agnesSeat = { id: investigatorId('agnes'), code: agnes.code };
  const wendySeat = { id: investigatorId('wendy'), code: wendy.code };
  /** Agnes, with a physical trauma, and Daisy before the prologue; Agnes is a stand-in too. */
  const beforePrologue = makeCampaignLog({
    investigators: [{ ...agnesMember, physicalTrauma: 1 }, daisyMember],
    scenarioIds: [prologue],
    position: 0,
  });

  it("seats the stand-ins the players picked instead of the team, without Agnes's trauma", () => {
    const command = scenario.compileSetup(prologueCtx, {
      seed: 1,
      investigators: [wendySeat, agnesSeat],
      campaign: beforePrologue,
    });

    expect(command.investigators.map(({ code, tokens }) => [code, tokens])).toEqual([
      [wendy.code, { resource: 5 }],
      [agnes.code, { resource: 5 }],
    ]);
  });

  it('seats them in a standalone game too', () => {
    const command = scenario.compileSetup(prologueCtx, {
      seed: 1,
      investigators: [agnesSeat],
      difficulty: 'standard',
    });

    expect(command.investigators.map(({ code }) => code)).toEqual([agnes.code]);
  });

  it.each<[string, InvestigatorSeat[], Rejection]>([
    [
      'a team member who is no stand-in',
      [{ id: investigatorId('daisy'), code: daisy.code }, agnesSeat],
      { code: 'notAStandIn', investigatorCode: daisy.code },
    ],
    [
      'the same stand-in twice',
      [agnesSeat, { id: investigatorId('second_agnes'), code: agnes.code }],
      { code: 'notAStandIn', investigatorCode: agnes.code },
    ],
    [
      'fewer stand-ins than the team has players',
      [agnesSeat],
      { code: 'standInsForTeam', seats: 1, team: 2 },
    ],
  ])('rejects %s', (_, seats, rejection) => {
    expect(
      rejectionOf(() =>
        scenario.compileSetup(prologueCtx, {
          seed: 1,
          investigators: seats,
          campaign: beforePrologue,
        }),
      ),
    ).toEqual(rejection);
  });
});

describe('compileSetup with an investigator body (The City of Archives)', () => {
  const archives = scenarioId('archives');
  /** A Body of a Yithian: health 7, sanity 7, 2 in every skill. */
  const yithianBody = {
    code: investigatorCode('yithian_body'),
    name: 'Body of a Yithian',
    health: 7,
    sanity: 7,
    skills: { willpower: 2, intellect: 2, combat: 2, agility: 2 },
  };
  const archivesCtx = {
    cards: cardDbWith(campaignContext.cards, [investigatorCardStats(yithianBody)]),
    scenario: makeDefinition({ id: archives, investigatorBody: yithianBody.code }),
  };
  const rolandSeat = { id: investigatorId('roland'), code: roland.code };
  /** Roland, with 2 physical trauma, before The City of Archives. */
  const beforeArchives = makeCampaignLog({
    investigators: [{ ...rolandMember, physicalTrauma: 2 }],
    scenarioIds: [archives],
    position: 0,
  });

  it('seats Roland in the body’s health, sanity, skills and card, keeping his name, picture and trauma', () => {
    const [seated] = scenario.compileSetup(archivesCtx, {
      seed: 1,
      investigators: [rolandSeat],
      campaign: beforeArchives,
    }).investigators;

    expect(seated).toMatchObject({
      code: roland.code,
      body: yithianBody.code,
      name: 'Roland Banks',
      health: 7,
      sanity: 7,
      skills: { willpower: 2, intellect: 2, combat: 2, agility: 2 },
      tokens: { damage: 2, resource: 5 },
    });
    expect(seated?.imageSrc).toBe(roland.imageSrc);
  });

  it('rejects a body the cards lack', () => {
    const withoutBody = { ...archivesCtx, cards: campaignContext.cards };

    expect(
      rejectionOf(() =>
        scenario.compileSetup(withoutBody, {
          seed: 1,
          investigators: [rolandSeat],
          difficulty: 'standard',
        }),
      ),
    ).toEqual({ code: 'unknownInvestigatorCard', investigatorCode: 'yithian_body' });
  });
});

describe('compileSetup when on the campaign log', () => {
  const theMidnightMasks = scenarioId('the_midnight_masks');
  const rolandSeat = { id: investigatorId('roland'), code: roland.code };
  const yourHouse = blankLocation('your_house');
  const rivertown = blankLocation('rivertown');
  const ghoulPriest = blankEnemy('ghoul_priest', { encounterCode: encounterSetCode('ghouls') });
  const ghoul = blankEnemy('ghoul', { encounterCode: encounterSetCode('ghouls') });
  const cards = cardDbFrom([
    yourHouse,
    rivertown,
    ghoulPriest,
    ghoul,
    ...[roland].map(investigatorCardStats),
  ]);
  /** Roland alone before The Midnight Masks, with `story` in the log. */
  const logWith = (story: CampaignLog['story']) =>
    makeCampaignLog({
      investigators: [rolandMember],
      story,
      scenarioIds: [theMidnightMasks],
      position: 0,
    });
  /** Investigators start at their house if it still stands, else in Rivertown. */
  const startAtHouseIfStanding: SetupStep[] = [
    mainMap('your_house', 'rivertown'),
    {
      kind: 'when',
      condition: { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
      then: [{ kind: 'moveInvestigators', to: cardCode('your_house') }],
      otherwise: [{ kind: 'moveInvestigators', to: cardCode('rivertown') }],
    },
  ];
  const masksWith = (setup: SetupStep[]) => ({
    cards,
    scenario: makeDefinition({ id: theMidnightMasks, setup }),
  });

  it.each([
    [
      'the house still stands',
      { houseStillStanding: { kind: 'flag', value: true } },
      'your_house#1',
    ],
    [
      'the house burned down',
      { houseStillStanding: { kind: 'flag', value: false } },
      'rivertown#1',
    ],
    ['the log never mentions the house', {}, 'rivertown#1'],
  ] as const)('places the investigators by the log when %s', (_, story, start) => {
    const command = scenario.compileSetup(masksWith(startAtHouseIfStanding), {
      seed: 1,
      investigators: [rolandSeat],
      campaign: logWith(story),
    });

    expect(command.investigators[0]?.locationId).toBe(start);
  });

  it('takes the otherwise steps in a standalone game', () => {
    const command = scenario.compileSetup(masksWith(startAtHouseIfStanding), {
      difficulty: 'standard',
      seed: 1,
      investigators: [rolandSeat],
    });

    expect(command.investigators[0]?.locationId).toBe('rivertown#1');
  });

  it.each([
    { campaign: 'has completed The House Always Wins', completed: true, start: 'your_house#1' },
    { campaign: 'has completed no scenario', completed: false, start: 'rivertown#1' },
  ])(
    'places the investigators by the scenarios played when the campaign $campaign',
    ({ completed, start }) => {
      const houseAlwaysWins = scenarioId('the-house-always-wins');
      const startAtHouseAfterTheClub: SetupStep[] = [
        mainMap('your_house', 'rivertown'),
        {
          kind: 'when',
          condition: { kind: 'played', scenario: houseAlwaysWins },
          then: [{ kind: 'moveInvestigators', to: cardCode('your_house') }],
          otherwise: [{ kind: 'moveInvestigators', to: cardCode('rivertown') }],
        },
      ];
      const played = completed
        ? [{ scenarioId: houseAlwaysWins, outcome: { kind: 'noResolution' } } as const]
        : [];

      const command = scenario.compileSetup(masksWith(startAtHouseAfterTheClub), {
        seed: 1,
        investigators: [rolandSeat],
        campaign: { ...logWith({}), playedScenarios: played },
      });

      expect(command.investigators[0]?.locationId).toBe(start);
    },
  );

  it.each([
    ['still alive', true, ['ghoul_priest', 'ghoul']],
    ['defeated', false, ['ghoul']],
  ] as const)(
    'shuffles the Ghoul Priest into the encounter deck only while he is %s',
    (_, alive, deck) => {
      const setup: SetupStep[] = [
        {
          kind: 'when',
          condition: {
            kind: 'story',
            story: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
          },
          then: [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('ghouls')] }],
          otherwise: [
            {
              kind: 'buildEncounterDeck',
              sets: [encounterSetCode('ghouls')],
              exclude: [cardCode('ghoul_priest')],
            },
          ],
        },
      ];

      const command = scenario.compileSetup(masksWith(setup), {
        seed: 1,
        investigators: [rolandSeat],
        campaign: logWith({ ghoulPriestStillAlive: { kind: 'flag', value: alive } }),
      });

      expect(command.cards.map((card) => card.code)).toEqual(deck);
    },
  );

  it('rejects a condition on a record of another kind', () => {
    const rejection = rejectionOf(() =>
      scenario.compileSetup(masksWith(startAtHouseIfStanding), {
        seed: 1,
        investigators: [rolandSeat],
        campaign: logWith({ houseStillStanding: { kind: 'count', value: 1 } }),
      }),
    );

    expect(rejection).toEqual({
      code: 'storyConditionMismatch',
      key: 'houseStillStanding',
      condition: 'flag',
    });
  });
});

describe('compileSetup victoryDisplay', () => {
  const heartOfTheEldersPartTwo = scenarioId('heart_of_the_elders_part_two');
  const rolandSeat = { id: investigatorId('roland'), code: roland.code };
  const basilisk = blankEnemy('basilisk', {
    name: 'Basilisk',
    quantity: 2,
    encounterCode: encounterSetCode('heart'),
  });
  const pitViper = blankEnemy('pit_viper', { name: 'Pit Viper', quantity: 3 });
  const cards = cardDbFrom([basilisk, pitViper, investigatorCardStats(roland)]);
  /** Both Basilisks and a Pit Viper may come back from the jungle watches list, then the deck. */
  const jungleWatchesThenDeck: SetupStep[] = [
    {
      kind: 'victoryDisplay',
      codes: [cardCode('basilisk'), cardCode('pit_viper')],
      listedIn: 'theJungleWatches',
    },
    { kind: 'buildEncounterDeck', sets: [encounterSetCode('heart')] },
  ];
  /** The zones of the cards that `setup` puts on the table, for a log with `story`. */
  function zonesAfter(setup: SetupStep[], story: CampaignLog['story']): [string, string][] {
    const command = scenario.compileSetup(
      { cards, scenario: makeDefinition({ id: heartOfTheEldersPartTwo, setup }) },
      {
        seed: 1,
        investigators: [rolandSeat],
        campaign: makeCampaignLog({
          investigators: [rolandMember],
          story,
          scenarioIds: [heartOfTheEldersPartTwo],
          position: 0,
        }),
      },
    );
    return command.cards.map((card) => [card.id ?? card.code, card.zone.kind]);
  }

  it('puts one copy of each code into the victory display', () => {
    const zones = zonesAfter(
      [{ kind: 'victoryDisplay', codes: [cardCode('basilisk'), cardCode('pit_viper')] }],
      {},
    );

    expect(zones).toEqual([
      ['basilisk#1', 'victoryDisplay'],
      ['pit_viper#1', 'victoryDisplay'],
    ]);
  });

  it('puts a card in once for each time the log list names it, leaving the rest to the encounter deck', () => {
    const zones = zonesAfter(jungleWatchesThenDeck, {
      theJungleWatches: { kind: 'list', entries: ['Basilisk', 'Pit Viper'] },
    });

    expect(zones).toEqual([
      ['basilisk#1', 'victoryDisplay'],
      ['pit_viper#1', 'victoryDisplay'],
      ['basilisk#2', 'encounterDeck'],
    ]);
  });

  it('puts both Basilisks in when the list names Basilisk twice', () => {
    const zones = zonesAfter(jungleWatchesThenDeck, {
      theJungleWatches: { kind: 'list', entries: ['Basilisk', 'Basilisk'] },
    });

    expect(zones).toEqual([
      ['basilisk#1', 'victoryDisplay'],
      ['basilisk#2', 'victoryDisplay'],
    ]);
  });

  it('puts nothing in when the log has no such list, so both Basilisks go to the encounter deck', () => {
    expect(zonesAfter(jungleWatchesThenDeck, {})).toEqual([
      ['basilisk#1', 'encounterDeck'],
      ['basilisk#2', 'encounterDeck'],
    ]);
  });
});

describe('compileSetup location versions', () => {
  const rivertown = cardCode('rivertown');
  const downtownBank = cardCode('downtown_bank');
  const downtownAsylum = cardCode('downtown_asylum');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('rivertown'),
      blankLocation('downtown_bank'),
      blankLocation('downtown_asylum'),
      blankEnemy('acolyte'),
      ...standardInvestigatorCards,
    ]),
  };
  /**
   * Rivertown next to Downtown, one of its two versions; an Acolyte spawns at Downtown, which
   * gets 1 doom, and the investigators start there.
   */
  const def = makeDefinition({
    setup: [
      {
        ...mainMap(),
        locations: [
          { code: rivertown },
          { code: downtownBank, versions: [downtownAsylum], at: { column: 1, row: 0 } },
        ],
        connections: [{ from: rivertown, to: downtownBank }],
      },
      { kind: 'spawn', code: cardCode('acolyte'), at: downtownBank },
      { kind: 'placeTokens', target: downtownBank, token: 'doom', amount: 1 },
      { kind: 'moveInvestigators', to: downtownBank },
    ],
  });

  it.each([
    { seed: 1, downtown: 'downtown_bank#1' },
    { seed: 3, downtown: 'downtown_asylum#1' },
  ])('puts $downtown into play with seed $seed, in its place on the map', ({ seed, downtown }) => {
    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions({ seed }));

    expect(command.cards.map((card) => card.id)).toEqual(['rivertown#1', downtown, 'acolyte#1']);
    expect(command.maps?.[main]).toMatchObject({
      connections: [{ from: 'rivertown#1', to: downtown }],
      layout: { [downtown]: { column: 1, row: 0 } },
    });
    expect(command.cards[2]?.zone).toEqual({ kind: 'atLocation', locationId: downtown });
    expect(command.cards[1]?.tokens).toEqual({ doom: 1 });
    expect(command.investigators[0]?.locationId).toBe(downtown);
  });
});

describe('compileSetup dealBeneath', () => {
  const northside = cardCode('northside');
  const downtownBank = cardCode('downtown_bank');
  const downtownAsylum = cardCode('downtown_asylum');
  const suspectA = cardCode('suspect_a');
  const suspectB = cardCode('suspect_b');
  const suspects = encounterSetCode('suspects');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('northside'),
      blankLocation('downtown_bank'),
      blankLocation('downtown_asylum'),
      blankEnemy('suspect_a', { encounterCode: suspects }),
      blankEnemy('suspect_b', { encounterCode: suspects }),
      ...standardInvestigatorCards,
    ]),
  };
  /**
   * Northside and Downtown each get one of the two suspects face down; the suspects' set then
   * builds the encounter deck.
   */
  const def = makeDefinition({
    setup: [
      { ...mainMap(), locations: [{ code: northside }, { code: downtownBank }] },
      { kind: 'dealBeneath', codes: [suspectA, suspectB], beneath: [northside, downtownBank] },
      { kind: 'buildEncounterDeck', sets: [suspects] },
    ],
  });

  it.each([
    { seed: 1, underNorthside: 'suspect_b#1', underDowntown: 'suspect_a#1' },
    { seed: 3, underNorthside: 'suspect_a#1', underDowntown: 'suspect_b#1' },
  ])(
    'deals $underNorthside beneath Northside with seed $seed, face down, none into the deck',
    ({ seed, underNorthside, underDowntown }) => {
      const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions({ seed }));

      const beneath = command.cards.filter((card) => card.zone.kind === 'beneath');
      expect(beneath.map((card) => [card.id, card.zone, card.faceUp])).toEqual([
        [underNorthside, { kind: 'beneath', hostId: 'northside#1' }, false],
        [underDowntown, { kind: 'beneath', hostId: 'downtown_bank#1' }, false],
      ]);
      expect(command.cards.filter((card) => card.zone.kind === 'encounterDeck')).toEqual([]);
    },
  );

  it('deals beneath the version of a location the setup picked', () => {
    const versioned = makeDefinition({
      setup: [
        { ...mainMap(), locations: [{ code: downtownBank, versions: [downtownAsylum] }] },
        { kind: 'dealBeneath', codes: [suspectA], beneath: [downtownBank] },
      ],
    });

    const command = scenario.compileSetup(
      { ...ctx, scenario: versioned },
      makeSetupOptions({ seed: 3 }),
    );

    expect(command.cards.map((card) => [card.id, card.zone])).toEqual([
      ['downtown_asylum#1', { kind: 'location', mapId: main }],
      ['suspect_a#1', { kind: 'beneath', hostId: 'downtown_asylum#1' }],
    ]);
  });

  describe('with cards from the encounter deck, beneath each location but the commons', () => {
    const commons = cardCode('village_commons');
    const hiddenChamber = cardCode('hidden_chamber');
    const omens = encounterSetCode('omens');
    const villageCtx = {
      cards: cardDbFrom([
        blankLocation('village_commons'),
        blankLocation('northside'),
        blankLocation('downtown_bank'),
        blankLocation('hidden_chamber'),
        blankTreachery('omen_a', { encounterCode: omens }),
        blankTreachery('omen_b', { encounterCode: omens }),
        blankTreachery('omen_c', { encounterCode: omens }),
        ...standardInvestigatorCards,
      ]),
    };
    /** "Take The Hidden Chamber, along with the top card of the encounter deck … underneath each location in play except Village Commons." */
    const village = makeDefinition({
      setup: [
        {
          ...mainMap(),
          locations: [{ code: commons }, { code: northside }, { code: downtownBank }],
        },
        { kind: 'buildEncounterDeck', sets: [omens] },
        {
          kind: 'dealBeneath',
          codes: [hiddenChamber],
          fromEncounterDeck: 1,
          beneath: { eachLocationExcept: [commons] },
        },
      ],
    });

    it.each([1, 2, 3])(
      'deals the Hidden Chamber and 1 omen beneath Northside and Downtown, none beneath the commons, seed %i',
      (seed) => {
        const command = scenario.compileSetup(
          { ...villageCtx, scenario: village },
          makeSetupOptions({ seed }),
        );

        const beneath = command.cards.filter((card) => card.zone.kind === 'beneath');
        expect(
          beneath.map((card) => card.zone).sort((a, b) => zoneKey(a).localeCompare(zoneKey(b))),
        ).toEqual([
          { kind: 'beneath', hostId: 'downtown_bank#1' },
          { kind: 'beneath', hostId: 'northside#1' },
        ]);
        expect(beneath.map((card) => card.code)).toContain(hiddenChamber);
        expect(command.cards.filter((card) => card.zone.kind === 'encounterDeck')).toHaveLength(2);
      },
    );

    it.each([1, 2, 3])(
      'takes the omen from the main encounter deck, never the spectral deck, seed %i',
      (seed) => {
        const spectral = trait('Spectral');
        const hauntedVillageCtx = {
          cards: cardDbFrom([
            blankLocation('village_commons'),
            blankLocation('northside'),
            blankLocation('downtown_bank'),
            blankLocation('hidden_chamber'),
            blankTreachery('omen_a', { encounterCode: omens }),
            blankTreachery('spectral_omen', { encounterCode: omens, traits: [spectral] }),
            ...standardInvestigatorCards,
          ]),
        };
        const hauntedVillage = makeDefinition({
          ...village,
          secondEncounterDeck: { name: encounterDeckName('spectral'), trait: spectral },
        });

        const command = scenario.compileSetup(
          { ...hauntedVillageCtx, scenario: hauntedVillage },
          makeSetupOptions({ seed }),
        );

        expect(
          command.cards
            .filter((card) => card.zone.kind === 'beneath')
            .map((card) => card.code)
            .sort(),
        ).toEqual(['hidden_chamber', 'omen_a']);
        expect(
          command.cards
            .filter((card) =>
              sameZone(card.zone, namedEncounterDeck(encounterDeckName('spectral'))),
            )
            .map((card) => card.code),
        ).toEqual(['spectral_omen']);
      },
    );
  });

  it('rejects a deal with more cards than locations', () => {
    const uneven = makeDefinition({
      setup: [
        mainMap('northside'),
        { kind: 'dealBeneath', codes: [suspectA, suspectB], beneath: [northside] },
      ],
    });

    expect(
      rejectionOf(() => scenario.compileSetup({ ...ctx, scenario: uneven }, makeSetupOptions())),
    ).toEqual({
      code: 'setupDealMismatch',
      cards: 2,
      locations: 1,
    });
  });
});

describe('compileSetup random locations', () => {
  const path = cardCode('path');
  const glade = cardCode('glade');
  const cliff = cardCode('cliff');
  const thicket = cardCode('thicket');
  const house = cardCode('house');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('path'),
      blankLocation('glade'),
      blankLocation('cliff'),
      blankLocation('thicket'),
      blankLocation('house'),
      ...standardInvestigatorCards,
    ]),
  };
  /** The path, with 2 of 4 woods in two cells beside it; the path leads to each, glade to cliff. */
  const def = makeDefinition({
    setup: [
      {
        ...mainMap(),
        locations: [{ code: path, at: { column: 0, row: 0 } }],
        atRandom: {
          codes: [glade, cliff, thicket, house],
          cells: [
            { column: 1, row: 0 },
            { column: 2, row: 0 },
          ],
        },
        connections: [
          { from: path, to: glade },
          { from: path, to: cliff },
          { from: path, to: thicket },
          { from: path, to: house },
          { from: glade, to: cliff },
        ],
      },
      { kind: 'moveInvestigators', to: path },
    ],
  });

  it.each([
    { seed: 1, woods: ['thicket#1', 'house#1'], betweenWoods: [] },
    { seed: 5, woods: ['glade#1', 'cliff#1'], betweenWoods: [{ from: 'glade#1', to: 'cliff#1' }] },
  ])(
    'puts $woods into play with seed $seed, with the connections between them',
    ({ seed, woods, betweenWoods }) => {
      const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions({ seed }));

      expect(command.cards.map((card) => [card.id, card.faceUp])).toEqual([
        ['path#1', true],
        [woods[0], false],
        [woods[1], false],
      ]);
      expect(command.maps?.[main]?.connections).toEqual(
        [...woods.map((wood) => ({ from: 'path#1', to: wood })), ...betweenWoods].map(
          (connection) => ({ ...connection, oneWay: false }),
        ),
      );
      expect(command.maps?.[main]?.layout).toMatchObject({
        [woods[0] ?? '']: { column: 1, row: 0 },
        [woods[1] ?? '']: { column: 2, row: 0 },
      });
    },
  );
});

describe('compileSetup random locations with the rest set aside', () => {
  const river = cardCode('river');
  const stones = cardCode('stones');
  const clearing = cardCode('clearing');
  const spring = cardCode('spring');
  const willow = cardCode('willow');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('river'),
      blankLocation('stones'),
      blankLocation('clearing'),
      blankLocation('spring'),
      blankLocation('willow'),
      ...standardInvestigatorCards,
    ]),
  };
  /** The river, with 2 of 4 isles beside it and the other 2 set aside for a later card. */
  const def = makeDefinition({
    setup: [
      {
        ...mainMap(),
        locations: [{ code: river, at: { column: 0, row: 0 } }],
        atRandom: {
          codes: [stones, clearing, spring, willow],
          cells: [
            { column: 1, row: 0 },
            { column: 2, row: 0 },
          ],
          rest: 'setAside',
        },
      },
      { kind: 'moveInvestigators', to: river },
    ],
  });

  it.each([
    { seed: 1, isles: ['spring#1', 'willow#1'], setAside: ['stones#1', 'clearing#1'] },
    { seed: 5, isles: ['stones#1', 'clearing#1'], setAside: ['spring#1', 'willow#1'] },
  ])(
    'puts $isles into play and sets $setAside aside with seed $seed',
    ({ seed, isles, setAside }) => {
      const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions({ seed }));

      expect(command.cards.map((card) => [card.id, card.zone.kind])).toEqual([
        ['river#1', 'location'],
        [isles[0], 'location'],
        [isles[1], 'location'],
        [setAside[0], 'setAside'],
        [setAside[1], 'setAside'],
      ]);
    },
  );
});

describe('compileSetup oneAtRandom', () => {
  const ghoul = blankEnemy('ghoul', { encounterCode: encounterSetCode('ghouls') });
  const rat = blankEnemy('rat', { encounterCode: encounterSetCode('rats') });
  const ctx = { cards: cardDbFrom([ghoul, rat, ...standardInvestigatorCards]) };
  /** The encounter deck is the ghouls set or the rats set, never both. */
  const def = makeDefinition({
    setup: [
      {
        kind: 'oneAtRandom',
        options: [
          [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('ghouls')] }],
          [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('rats')] }],
        ],
      },
    ],
  });

  it.each([
    { seed: 1, deck: ['rat'] },
    { seed: 3, deck: ['ghoul'] },
  ])('builds the encounter deck from $deck with seed $seed', ({ seed, deck }) => {
    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions({ seed }));

    expect(command.cards.map((card) => card.code)).toEqual(deck);
  });
});

describe('compileSetup choose', () => {
  const ghoul = blankEnemy('ghoul', { encounterCode: encounterSetCode('ghouls') });
  const rat = blankEnemy('rat', { encounterCode: encounterSetCode('rats') });
  const ctx = { cards: cardDbFrom([ghoul, rat, ...standardInvestigatorCards]) };
  /** The players search by day (the ghouls set) or after dark (the rats set). */
  const searchTime: SetupStep = {
    kind: 'choose',
    key: 'setup.whenToSearch',
    options: [
      {
        key: 'setup.byDay',
        steps: [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('ghouls')] }],
      },
      {
        key: 'setup.afterDark',
        steps: [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('rats')] }],
      },
    ],
  };
  const def = makeDefinition({ setup: [searchTime] });

  it.each([
    { picked: 'setup.byDay', deck: ['ghoul'] },
    { picked: 'setup.afterDark', deck: ['rat'] },
  ])('builds the encounter deck from $deck when the players pick $picked', ({ picked, deck }) => {
    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ choices: { 'setup.whenToSearch': picked } }),
    );

    expect(command.cards.map((card) => card.code)).toEqual(deck);
  });

  it.each<{ case: string; choices: Readonly<Record<string, string>> }>([
    { case: 'no pick', choices: {} },
    { case: 'an option the question lacks', choices: { 'setup.whenToSearch': 'setup.atDusk' } },
  ])('rejects a setup with $case', ({ choices }) => {
    const rejection = rejectionOf(() =>
      scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions({ choices })),
    );

    expect(rejection).toEqual({
      code: 'setupChoiceMissing',
      question: 'setup.whenToSearch',
      options: ['setup.byDay', 'setup.afterDark'],
    });
  });

  it('lists the questions a setup asks, also those only some branches take', () => {
    const onHard: SetupStep = {
      kind: 'when',
      condition: { kind: 'difficulty', in: ['hard'] },
      then: [{ kind: 'choose', key: 'setup.whichDoor', options: [] }],
    };

    const questions = scenario.setupChoicesOf([searchTime, onHard]);

    expect(questions.map(({ key }) => key)).toEqual(['setup.whenToSearch', 'setup.whichDoor']);
  });
});

describe('compileSetup replaceDeckCard', () => {
  /** Agenda 1 is the plain predator or, at random, the new predator; agenda 2 stays. */
  const def = makeDefinition({
    agendaDeck: [cardCode('plain_predator'), cardCode('second_agenda')],
    setup: [
      {
        kind: 'oneAtRandom',
        options: [
          [{ kind: 'setAside', codes: [cardCode('masked_hunter')] }],
          [
            {
              kind: 'replaceDeckCard',
              code: cardCode('plain_predator'),
              with: cardCode('new_predator'),
            },
            { kind: 'setAside', codes: [cardCode('charnel_lord')] },
          ],
        ],
      },
    ],
  });

  it.each([
    { seed: 1, agenda: 'new_predator#1', setAside: 'charnel_lord#1' },
    { seed: 3, agenda: 'plain_predator#1', setAside: 'masked_hunter#1' },
  ])(
    'starts the agenda deck with $agenda and sets aside $setAside, seed $seed',
    ({ seed, agenda, setAside }) => {
      const command = scenario.compileSetup(
        { cards: investigatorCards, scenario: def },
        makeSetupOptions({ seed }),
      );

      expect(command.cards.map((card) => [card.id, card.zone.kind])).toEqual([
        [agenda, 'agendaDeck'],
        ['second_agenda#1', 'agendaDeck'],
        [setAside, 'setAside'],
      ]);
    },
  );

  it('rejects replacing an agenda the decks do not hold', () => {
    const missing = makeDefinition({
      agendaDeck: [cardCode('second_agenda')],
      setup: [
        {
          kind: 'replaceDeckCard',
          code: cardCode('plain_predator'),
          with: cardCode('new_predator'),
        },
      ],
    });

    expect(() =>
      scenario.compileSetup({ cards: investigatorCards, scenario: missing }, makeSetupOptions()),
    ).toThrow(CommandRejected);
  });
});

describe("compileSetup removeFromGame (Yig's Fury, The Depths of Yoth)", () => {
  const descentBegins = blankAgenda('the_descent_begins', fixed(3));
  const horrificDescent = blankAgenda('horrific_descent', fixed(3));
  const pitWarden = blankEnemy('pit_warden', {
    encounterCode: encounterSetCode('yoth'),
    quantity: 3,
  });
  const ctx = {
    cards: cardDbFrom([descentBegins, horrificDescent, pitWarden, ...standardInvestigatorCards]),
  };

  it('begins the game at agenda 2 once agenda 1 is removed from the game', () => {
    const def = makeDefinition({
      agendaDeck: [cardCode('the_descent_begins'), cardCode('horrific_descent')],
      setup: [{ kind: 'removeFromGame', codes: [cardCode('the_descent_begins')] }],
    });
    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    const { state } = execute({ ...ctx, scenario: def }, emptyState(), command);

    expect(state.agenda.current).toBe(instanceId('horrific_descent#1'));
    expect(state.cards[instanceId('the_descent_begins#1')]?.zone).toEqual({ kind: 'outOfGame' });
  });

  it('takes each copy of Pit Warden out of the gathered encounter cards', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'buildEncounterDeck', sets: [encounterSetCode('yoth')] },
        { kind: 'removeFromGame', codes: [cardCode('pit_warden')] },
      ],
    });

    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    expect(command.cards.map((card) => [card.id, card.zone.kind])).toEqual([
      ['pit_warden#1', 'outOfGame'],
      ['pit_warden#2', 'outOfGame'],
      ['pit_warden#3', 'outOfGame'],
    ]);
  });

  it('rejects removing a card no step placed', () => {
    const def = makeDefinition({
      setup: [{ kind: 'removeFromGame', codes: [cardCode('pit_warden')] }],
    });

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupTargetNotFound', cardCode: 'pit_warden' });
  });
});

describe('compileSetup attach', () => {
  it('attaches the vault to the set-aside devourer', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAside', codes: [cardCode('devourer')] },
        { kind: 'attach', code: cardCode('vault'), to: cardCode('devourer') },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.cards.map((card) => [card.id, card.zone])).toEqual([
      ['devourer#1', { kind: 'setAside' }],
      ['vault#1', { kind: 'attachedTo', hostId: 'devourer#1' }],
    ]);
  });

  it('rejects attaching to a card the setup has not placed', () => {
    const def = makeDefinition({
      setup: [{ kind: 'attach', code: cardCode('vault'), to: cardCode('devourer') }],
    });

    expect(() =>
      scenario.compileSetup({ cards: investigatorCards, scenario: def }, makeSetupOptions()),
    ).toThrow(CommandRejected);
  });
});

describe('compileSetup shuffle keeping some cards', () => {
  it('keeps the top 2 of the 4 shuffled cultists and takes the other 2 out of the game', () => {
    const def = makeDefinition({
      setup: [
        {
          kind: 'scenarioDeck',
          deck: scenarioDeckName('cultist'),
          codes: ['cultist_a', 'cultist_b', 'cultist_c', 'cultist_d'].map(cardCode),
        },
        {
          kind: 'shuffle',
          zone: { kind: 'scenarioDeck', deck: scenarioDeckName('cultist') },
          keep: 2,
        },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions({ seed: 1 }),
    );

    expect(command.cards.map((card) => card.zone.kind)).toEqual([
      'scenarioDeck',
      'scenarioDeck',
      'outOfGame',
      'outOfGame',
    ]);
  });
});

describe('compileSetup shuffle setting the rest aside', () => {
  it('keeps the top 2 of the 4 shuffled cultists and sets the other 2 aside', () => {
    const def = makeDefinition({
      setup: [
        {
          kind: 'scenarioDeck',
          deck: scenarioDeckName('cultist'),
          codes: ['cultist_a', 'cultist_b', 'cultist_c', 'cultist_d'].map(cardCode),
        },
        {
          kind: 'shuffle',
          zone: { kind: 'scenarioDeck', deck: scenarioDeckName('cultist') },
          keep: 2,
          rest: 'setAside',
        },
      ],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions({ seed: 1 }),
    );

    expect(command.cards.map((card) => card.zone.kind)).toEqual([
      'scenarioDeck',
      'scenarioDeck',
      'setAside',
      'setAside',
    ]);
  });
});

describe('compileSetup locations from the top of a scenario deck (Before the Black Throne)', () => {
  const cosmos = scenarioDeckName('cosmos');
  const ingress = cardCode('cosmic_ingress');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('cosmic_ingress'),
      blankLocation('dancers_mist'),
      blankLocation('cosmic_gate'),
      blankLocation('pathway_into_void'),
      ...standardInvestigatorCards,
    ]),
  };
  /** The Cosmos deck in a fixed order, then the Ingress with the deck's top 2 cards beside it. */
  function cosmosMap(cells: readonly { column: number; row: number }[]) {
    return makeDefinition({
      setup: [
        {
          kind: 'scenarioDeck',
          deck: cosmos,
          codes: ['dancers_mist', 'cosmic_gate', 'pathway_into_void'].map(cardCode),
        },
        {
          ...mainMap(),
          locations: [{ code: ingress, faceUp: true, at: { column: 0, row: 3 } }],
          fromDeck: { deck: cosmos, cells },
        },
      ],
    });
  }

  it('puts the top 2 cards of the Cosmos into play, unrevealed, in the two cells in order', () => {
    const def = cosmosMap([
      { column: 6, row: 0 },
      { column: 6, row: 6 },
    ]);

    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    expect(command.cards.map((card) => [card.id, card.zone, card.faceUp])).toEqual([
      ['dancers_mist#1', { kind: 'location', mapId: main }, false],
      ['cosmic_gate#1', { kind: 'location', mapId: main }, false],
      ['pathway_into_void#1', { kind: 'scenarioDeck', deck: cosmos }, false],
      ['cosmic_ingress#1', { kind: 'location', mapId: main }, true],
    ]);
    expect(command.maps?.[main]?.layout).toEqual({
      'cosmic_ingress#1': { column: 0, row: 3 },
      'dancers_mist#1': { column: 6, row: 0 },
      'cosmic_gate#1': { column: 6, row: 6 },
    });
  });

  it('refuses to put 4 cards from a Cosmos of 3 into play', () => {
    const def = cosmosMap([
      { column: 3, row: 0 },
      { column: 6, row: 0 },
      { column: 3, row: 6 },
      { column: 6, row: 6 },
    ]);

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupDeckTooSmall', deck: cosmos, needed: 4, cards: 3 });
  });
});

describe('compileSetup empty space (Before the Black Throne)', () => {
  it('starts the game with empty space in two cells', () => {
    const ctx = {
      cards: cardDbFrom([blankLocation('cosmic_ingress'), ...standardInvestigatorCards]),
    };
    const def = makeDefinition({
      setup: [
        {
          ...mainMap('cosmic_ingress'),
          emptySpace: [
            { column: 3, row: 3 },
            { column: 0, row: 6 },
          ],
        },
      ],
    });
    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    const { state } = execute({ ...ctx, scenario: def }, emptyState(), command);

    expect(state.board.maps[main]?.emptySpace).toEqual([
      { column: 3, row: 3 },
      { column: 0, row: 6 },
    ]);
  });
});

describe('compileSetup empty space where a location is', () => {
  const cosmos = scenarioDeckName('cosmos');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('cosmic_ingress'),
      blankLocation('dancers_mist'),
      ...standardInvestigatorCards,
    ]),
  };
  /** The Ingress at column 0, row 3 and the Cosmos's top card (Dancer's Mist) at column 6, row 0. */
  function cosmosWithEmptySpaceAt(cell: { column: number; row: number }) {
    return makeDefinition({
      setup: [
        { kind: 'scenarioDeck', deck: cosmos, codes: [cardCode('dancers_mist')] },
        {
          ...mainMap(),
          locations: [{ code: cardCode('cosmic_ingress'), at: { column: 0, row: 3 } }],
          fromDeck: { deck: cosmos, cells: [{ column: 6, row: 0 }] },
          emptySpace: [cell],
        },
      ],
    });
  }

  it.each([
    { name: 'the Ingress’s cell', cell: { column: 0, row: 3 } },
    { name: 'the cell of the card from the Cosmos', cell: { column: 6, row: 0 } },
  ])('refuses empty space in $name', ({ cell }) => {
    const def = cosmosWithEmptySpaceAt(cell);

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupCellTaken', at: cell });
  });
});

describe('compileSetup nextToDeck (Azathoth, Before the Black Throne)', () => {
  it('puts Azathoth into play next to the agenda deck, at no location', () => {
    const ctx = { cards: cardDbFrom([blankEnemy('azathoth'), ...standardInvestigatorCards]) };
    const def = makeDefinition({
      setup: [{ kind: 'nextToDeck', code: cardCode('azathoth'), deck: 'agenda' }],
    });

    const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions());

    const { state } = execute({ ...ctx, scenario: def }, emptyState(), command);

    expect(state.cards[instanceId('azathoth#1')]).toMatchObject({
      zone: { kind: 'nextToDeck', deck: 'agenda' },
      faceUp: true,
    });
  });
});

describe('compileSetup random start and exploration deck (The Depths of Yoth)', () => {
  const stepsOfYoth = cardCode('steps_of_yoth');
  const bridge = cardCode('bridge_over_n_kai');
  const cavern = cardCode('cavern_of_the_forgotten_age');
  const cityOfTheSerpents = cardCode('city_of_the_serpents');
  const exploration = scenarioDeckName('exploration');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('steps_of_yoth'),
      blankLocation('bridge_over_n_kai'),
      blankLocation('cavern_of_the_forgotten_age'),
      blankLocation('city_of_the_serpents'),
      ...standardInvestigatorCards,
    ]),
  };
  /**
   * One of the three other locations starts in play at random (a map location with the other two
   * as its versions), with the investigators there: `moveInvestigators` names the Bridge, and a
   * step naming a location's code follows the version picked. The exploration deck takes Steps of
   * Yoth and 1 of the 2 remaining, and the last one waits set aside.
   */
  const def = makeDefinition({
    setup: [
      {
        ...mainMap(),
        locations: [
          { code: bridge, versions: [cavern, cityOfTheSerpents], at: { column: 0, row: 0 } },
        ],
      },
      { kind: 'moveInvestigators', to: bridge },
      {
        kind: 'scenarioDeck',
        deck: exploration,
        codes: [bridge, cavern, cityOfTheSerpents],
        skipPlaced: true,
      },
      {
        kind: 'shuffle',
        zone: { kind: 'scenarioDeck', deck: exploration },
        keep: 1,
        rest: 'setAside',
      },
      { kind: 'scenarioDeck', deck: exploration, codes: [stepsOfYoth] },
      { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: exploration } },
    ],
  });

  it.each([
    {
      seed: 1,
      cards: [
        ['city_of_the_serpents#1', 'location'],
        ['steps_of_yoth#1', 'scenarioDeck'],
        ['bridge_over_n_kai#1', 'setAside'],
        ['cavern_of_the_forgotten_age#1', 'scenarioDeck'],
      ],
    },
    {
      seed: 3,
      cards: [
        ['bridge_over_n_kai#1', 'location'],
        ['steps_of_yoth#1', 'scenarioDeck'],
        ['city_of_the_serpents#1', 'setAside'],
        ['cavern_of_the_forgotten_age#1', 'scenarioDeck'],
      ],
    },
    {
      seed: 5,
      cards: [
        ['city_of_the_serpents#1', 'location'],
        ['cavern_of_the_forgotten_age#1', 'scenarioDeck'],
        ['bridge_over_n_kai#1', 'setAside'],
        ['steps_of_yoth#1', 'scenarioDeck'],
      ],
    },
  ])(
    'starts at one location, builds the deck of Steps of Yoth and one other and sets the last aside, with seed $seed',
    ({ seed, cards }) => {
      const command = scenario.compileSetup({ ...ctx, scenario: def }, makeSetupOptions({ seed }));

      expect(command.cards.map((card) => [card.id, card.zone.kind])).toEqual(cards);
    },
  );

  it('begins the investigators at the City of the Serpents, picked with seed 1, revealed', () => {
    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ seed: 1, investigators: investigatorSeats(2) }),
    );

    expect(command.investigators.map((inv) => inv.locationId)).toEqual([
      instanceId('city_of_the_serpents#1'),
      instanceId('city_of_the_serpents#1'),
    ]);
    expect(
      command.cards.find((card) => card.id === instanceId('city_of_the_serpents#1'))?.faceUp,
    ).toBe(true);
  });
});

describe('compileSetup addChaosTokens', () => {
  it('adds the tokens to the bag the scenario starts with', () => {
    const def = makeDefinition({
      chaosBag: { easy: [], standard: ['skull', 'autoFail'], hard: [], expert: [] },
      setup: [{ kind: 'addChaosTokens', tokens: ['elderThing'] }],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions({ difficulty: 'standard' }),
    );

    expect(command.chaosBag).toEqual(['skull', 'autoFail', 'elderThing']);
  });
});

describe('compileSetup addChaosTokens by difficulty', () => {
  /** "On Easy, add an elder thing token; on Hard, an elder thing, a tablet and a skull token." */
  const def = makeDefinition({
    chaosBag: { easy: ['+1'], standard: ['+1'], hard: ['+1'], expert: ['+1'] },
    setup: [
      {
        kind: 'addChaosTokens',
        tokens: {
          easy: ['elderThing'],
          standard: ['elderThing', 'tablet'],
          hard: ['elderThing', 'tablet', 'skull'],
          expert: ['elderThing', 'tablet', 'cultist', 'skull'],
        },
      },
    ],
  });

  it.each([
    { difficulty: 'easy' as const, bag: ['+1', 'elderThing'] },
    { difficulty: 'hard' as const, bag: ['+1', 'elderThing', 'tablet', 'skull'] },
  ])('adds the tokens listed for $difficulty', ({ difficulty, bag }) => {
    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions({ difficulty }),
    );

    expect(command.chaosBag).toEqual(bag);
  });
});

describe('compileSetup investigatorsStartWith', () => {
  it('gives each investigator 1 clue to begin the game with', () => {
    const def = makeDefinition({ setup: [{ kind: 'investigatorsStartWith', clues: 1 }] });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(2) }),
    );

    expect(command.investigators.map((investigator) => heldTokens(investigator, 'clue'))).toEqual([
      1, 1,
    ]);
  });
});

describe('compileSetup setAsideKeys', () => {
  it('sets the four keys aside as the game starts', () => {
    const def = makeDefinition({
      setup: [{ kind: 'setAsideKeys', keys: ['skull', 'cultist', 'tablet', 'elderThing'] }],
    });
    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    const { state } = execute({ cards: investigatorCards, scenario: def }, emptyState(), command);

    expect(state.keys).toEqual({
      skull: { kind: 'setAside' },
      cultist: { kind: 'setAside' },
      tablet: { kind: 'setAside' },
      elderThing: { kind: 'setAside' },
    });
  });

  it('sets the blue and green keys aside face up and the red, yellow and purple face down', () => {
    const def = makeDefinition({
      setup: [
        { kind: 'setAsideKeys', keys: ['blue', 'green'] },
        { kind: 'setAsideKeys', keys: ['red', 'yellow', 'purple'], faceDown: true },
      ],
    });
    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    const { state } = execute({ cards: investigatorCards, scenario: def }, emptyState(), command);

    expect(Object.keys(state.keys ?? {}).sort()).toEqual(
      ['blue', 'green', 'purple', 'red', 'yellow'].sort(),
    );
    expect([...(state.faceDownKeys ?? [])].sort()).toEqual(['purple', 'red', 'yellow']);
  });

  it('shuffles the face-down red, yellow and purple keys, so the seed decides their order', () => {
    const def = makeDefinition({
      setup: [{ kind: 'setAsideKeys', keys: ['red', 'yellow', 'purple'], faceDown: true }],
    });
    const orderWith = (seed: number) =>
      scenario
        .compileSetup({ cards: investigatorCards, scenario: def }, makeSetupOptions({ seed }))
        .faceDownKeys?.join(',');

    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(orderWith));

    expect(orders.size).toBeGreaterThan(1);
  });
});

describe('compileSetup setAsideKeys with one key on the starting location', () => {
  /** "After Unfamiliar Chamber is revealed: Randomly choose 1 of the set-aside facedown keys and place it on Unfamiliar Chamber." */
  const def = makeDefinition({
    setup: [
      mainMap('chamber'),
      {
        kind: 'setAsideKeys',
        keys: ['red', 'yellow', 'purple'],
        faceDown: true,
        oneOn: cardCode('chamber'),
      },
    ],
  });
  const ctx = {
    cards: cardDbFrom([blankLocation('chamber'), ...standardInvestigatorCards]),
    scenario: def,
  };

  it('starts the game with one of the three face-down keys on the chamber, still face down, the other two set aside', () => {
    const { state } = execute(ctx, emptyState(), scenario.compileSetup(ctx, makeSetupOptions()));
    const places = Object.values(state.keys ?? {});

    expect(places.filter((place) => place.kind === 'setAside')).toHaveLength(2);
    expect(places.filter((place) => place.kind === 'card')).toEqual([
      { kind: 'card', cardId: instanceId('chamber#1') },
    ]);
    expect([...(state.faceDownKeys ?? [])].sort()).toEqual(['purple', 'red', 'yellow']);
  });

  it('puts a key the seed decides on the chamber', () => {
    const keyOnTheChamber = (seed: number) =>
      scenario.compileSetup(ctx, makeSetupOptions({ seed })).keysOn?.[0]?.key;

    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(keyOnTheChamber)).size).toBeGreaterThan(1);
  });

  it('rejects a key for a cellar that no step put on the map', () => {
    const keyOnTheCellar = makeDefinition({
      setup: [
        mainMap('chamber'),
        { kind: 'setAsideKeys', keys: ['red'], faceDown: true, oneOn: cardCode('cellar') },
      ],
    });

    const rejection = rejectionOf(() =>
      scenario.compileSetup({ ...ctx, scenario: keyOnTheCellar }, makeSetupOptions()),
    );

    expect(rejection).toEqual({ code: 'setupTargetNotFound', cardCode: 'cellar' });
  });
});

describe('compileSetup setAsideKeys with the black key on the underlined hideout', () => {
  /** "Check the 'Possible Hideouts' section … for the location that is underlined. Place the black key on that location." */
  const def = makeDefinition({
    setup: [mainMap('jail'), { kind: 'setAsideKeys', keys: ['black'], on: cardCode('jail') }],
  });
  const ctx = {
    cards: cardDbFrom([blankLocation('jail'), ...standardInvestigatorCards]),
    scenario: def,
  };

  it('starts the game with the black key face up on the jail', () => {
    const { state } = execute(ctx, emptyState(), scenario.compileSetup(ctx, makeSetupOptions()));

    expect([state.keys, state.faceDownKeys ?? []]).toEqual([
      { black: { kind: 'card', cardId: instanceId('jail#1') } },
      [],
    ]);
  });
});

describe('compileSetup when at least some of several log entries hold', () => {
  const treasureHunt = scenarioId('treasure_hunt');
  const found = (key: string) =>
    ({ kind: 'story', story: { kind: 'flag', key, value: true } }) as const;
  const findings = [
    found('foundTheLantern'),
    found('foundTheRope'),
    found('foundTheMap'),
    found('foundTheCompass'),
  ];
  /** One key more for each of the four findings the log holds, up to three: purple, then white, then black. */
  const def = makeDefinition({
    id: treasureHunt,
    setup: [
      {
        kind: 'when',
        condition: { kind: 'atLeastOf', count: 1, conditions: findings },
        then: [{ kind: 'setAsideKeys', keys: ['purple'] }],
      },
      {
        kind: 'when',
        condition: { kind: 'atLeastOf', count: 2, conditions: findings },
        then: [{ kind: 'setAsideKeys', keys: ['white'] }],
      },
      {
        kind: 'when',
        condition: { kind: 'atLeastOf', count: 3, conditions: findings },
        then: [{ kind: 'setAsideKeys', keys: ['black'] }],
      },
    ],
  });
  const ctx = { cards: cardDbFrom([investigatorCardStats(roland)]), scenario: def };
  const yes = { kind: 'flag', value: true } as const;

  it.each<{ log: string; story: CampaignLog['story']; keys: readonly Key[] }>([
    { log: 'records none of the four', story: {}, keys: [] },
    { log: 'records only the lantern', story: { foundTheLantern: yes }, keys: ['purple'] },
    {
      log: 'records the rope, and the map as not found',
      story: { foundTheRope: yes, foundTheMap: { kind: 'flag', value: false } },
      keys: ['purple'],
    },
    {
      log: 'records the lantern and the compass',
      story: { foundTheLantern: yes, foundTheCompass: yes },
      keys: ['purple', 'white'],
    },
    {
      log: 'records three of the four',
      story: { foundTheLantern: yes, foundTheRope: yes, foundTheMap: yes },
      keys: ['purple', 'white', 'black'],
    },
    {
      log: 'records all four, still three keys',
      story: { foundTheLantern: yes, foundTheRope: yes, foundTheMap: yes, foundTheCompass: yes },
      keys: ['purple', 'white', 'black'],
    },
  ])('sets aside the keys $keys when the log $log', ({ story, keys }) => {
    const command = scenario.compileSetup(ctx, {
      seed: 1,
      investigators: [{ id: investigatorId('roland'), code: roland.code }],
      campaign: makeCampaignLog({
        investigators: [rolandMember],
        story,
        scenarioIds: [treasureHunt],
        position: 0,
      }),
    });

    expect([...(command.keys ?? [])].sort()).toEqual([...keys].sort());
  });
});

describe('compileSetup setAsideKeys taken by an investigator of the players’ choice', () => {
  /** "Choose an investigator to take control of the blue key", and of the red key (Into the Maelstrom). */
  const def = makeDefinition({
    setup: [{ kind: 'setAsideKeys', keys: ['blue', 'red'], takenByChoice: true }],
  });
  const ctx = { cards: investigatorCards, scenario: def };
  const twoInvestigators = makeSetupOptions({ investigators: investigatorSeats(2) });

  it('asks the group who takes the blue key and who the red key, naming tank and seeker, with both set aside face up until then', () => {
    const { state } = execute(ctx, emptyState(), scenario.compileSetup(ctx, twoInvestigators));

    expect(state.keys).toEqual({ blue: { kind: 'setAside' }, red: { kind: 'setAside' } });
    expect(state.faceDownKeys ?? []).toEqual([]);
    expect(
      state.pending.map(({ id, prompt, decider, options }) => ({
        id,
        prompt,
        decider,
        names: options.map((option) => option.label),
      })),
    ).toEqual([
      {
        id: decisionId('setupKeyTaker:blue'),
        prompt: 'keys.takeAtSetup.blue',
        decider: { kind: 'group' },
        names: ['tank', 'seeker'],
      },
      {
        id: decisionId('setupKeyTaker:red'),
        prompt: 'keys.takeAtSetup.red',
        decider: { kind: 'group' },
        names: ['tank', 'seeker'],
      },
    ]);
  });

  it('gives the blue key to seeker and the red key to tank as the group picks them', () => {
    const table = PlayTable.from(ctx, scenario.compileSetup(ctx, twoInvestigators));

    table.answerDecision(decisionId('setupKeyTaker:blue'), 'seeker');
    table.answerDecision(decisionId('setupKeyTaker:red'), 'tank');

    expect(table.state.keys).toEqual({
      blue: { kind: 'investigator', investigatorId: investigatorId('seeker') },
      red: { kind: 'investigator', investigatorId: investigatorId('tank') },
    });
    expect(table.state.pending).toEqual([]);
  });
});

describe('compileSetup startCounter (Current Depth, The Depths of Yoth)', () => {
  it('starts the game with the counter Current Depth at 1', () => {
    const def = makeDefinition({
      setup: [{ kind: 'startCounter', name: counterName('Current Depth'), value: 1 }],
    });
    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    const { state } = execute({ cards: investigatorCards, scenario: def }, emptyState(), command);

    expect(state.counters).toEqual([{ name: counterName('Current Depth'), value: 1 }]);
  });
});

describe('compileSetup byHand', () => {
  it('passes the words of a by-hand step on to the game, which asks the players', () => {
    const def = makeDefinition({
      setup: [{ kind: 'byHand', textKey: 'scenario.test.setup.discardTwo' }],
    });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.byHand).toEqual(['scenario.test.setup.discardTwo']);
  });

  it('passes none on for a setup without by-hand steps', () => {
    const def = makeDefinition({ setup: [{ kind: 'investigatorsStartWith', clues: 1 }] });

    const command = scenario.compileSetup(
      { cards: investigatorCards, scenario: def },
      makeSetupOptions(),
    );

    expect(command.byHand).toBeUndefined();
  });
});

describe('compileSetup spawnAtRandom', () => {
  const cultists = encounterSetCode('cultists');
  const zealot = blankEnemy('zealot', { encounterCode: cultists, quantity: 3 });
  const magician = blankEnemy('magician', { encounterCode: cultists });
  const ctx = {
    cards: cardDbFrom([
      zealot,
      magician,
      blankLocation('tunnel_a'),
      blankLocation('tunnel_b'),
      blankLocation('tunnel_c'),
      ...standardInvestigatorCards,
    ]),
  };
  /** 1 per investigator of the 3 Zealots and the Magician, each at a different tunnel. */
  const def = makeDefinition({
    setup: [
      mainMap('tunnel_a', 'tunnel_b', 'tunnel_c'),
      {
        kind: 'spawnAtRandom',
        codes: ['zealot', 'zealot', 'zealot', 'magician'].map(cardCode),
        count: perInvestigator(1),
        at: ['tunnel_a', 'tunnel_b', 'tunnel_c'].map(cardCode),
      },
      { kind: 'buildEncounterDeck', sets: [cultists] },
    ],
  });
  /** The locations the cultists spawn at with 2 investigators and `seed`. */
  const spawnedAt = (seed: number) =>
    scenario
      .compileSetup(
        { ...ctx, scenario: def },
        makeSetupOptions({ seed, investigators: investigatorSeats(2) }),
      )
      .cards.flatMap(({ zone }) => (zone.kind === 'atLocation' ? [zone.locationId] : []));

  it.each([1, 2, 3, 4, 5])(
    'spawns 2 cultists with 2 investigators, each at a different tunnel (seed %i)',
    (seed) => {
      const [first, second, ...more] = spawnedAt(seed);

      expect(first).toBeDefined();
      expect(second).toBeDefined();
      expect(first).not.toBe(second);
      expect(more).toEqual([]);
    },
  );

  it('leaves the spawned copies out of the encounter deck', () => {
    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(2) }),
    );

    expect(command.cards.filter((card) => card.zone.kind === 'encounterDeck')).toHaveLength(2);
  });

  it('gives each spawned zealot the doom it places as it enters play', () => {
    const withDoom = makeDefinition({
      setup: [
        mainMap('tunnel_a', 'tunnel_b', 'tunnel_c'),
        {
          kind: 'spawnAtRandom',
          codes: ['zealot', 'zealot', 'zealot'].map(cardCode),
          count: fixed(2),
          at: ['tunnel_a', 'tunnel_b', 'tunnel_c'].map(cardCode),
          tokens: { [cardCode('zealot')]: { doom: 1 } },
        },
      ],
    });

    const command = scenario.compileSetup({ ...ctx, scenario: withDoom }, makeSetupOptions());

    expect(
      command.cards.filter((card) => card.zone.kind === 'atLocation').map((card) => card.tokens),
    ).toEqual([{ doom: 1 }, { doom: 1 }]);
  });

  it('rejects spawning 2 cultists with only 1 tunnel to put them at', () => {
    const tooFew = makeDefinition({
      setup: [
        mainMap('tunnel_a'),
        {
          kind: 'spawnAtRandom',
          codes: ['zealot', 'zealot'].map(cardCode),
          count: fixed(2),
          at: [cardCode('tunnel_a')],
        },
      ],
    });

    expect(
      rejectionOf(() => scenario.compileSetup({ ...ctx, scenario: tooFew }, makeSetupOptions())),
    ).toEqual({ code: 'setupSpawnMismatch', count: 2, cards: 2, locations: 1 });
  });

  it('picks other tunnels with another seed', () => {
    expect(spawnedAt(1)).not.toEqual(spawnedAt(2));
  });
});

describe('compileSetup dealInFront', () => {
  const woods = ['woods_a', 'woods_b', 'woods_c', 'woods_d', 'woods_e', 'woods_f', 'woods_g'];
  const ctx = {
    cards: cardDbFrom([
      ...woods.map((code) => blankLocation(code, { clues: fixed(1) })),
      ...standardInvestigatorCards,
    ]),
  };
  /** The Witching Hour's deal: 5 of the 7 woods in front of the investigators, on an empty map. */
  const def = makeDefinition({
    setup: [
      { kind: 'addMap', mapId: main, name: 'Woods', locations: [] },
      { kind: 'dealInFront', mapId: main, codes: woods.map(cardCode), count: 5 },
    ],
  });
  /** The setup with `players` investigators (tank, seeker, rogue, mystic in player order) and `seed`. */
  const dealt = (players: number, seed = 1) =>
    scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ seed, investigators: investigatorSeats(players) }),
    );
  /** How many locations lie in front of each investigator. */
  const countsInFront = (players: number) => {
    const counts: Record<string, number> = {};
    for (const { inFrontOf } of dealt(players).cards)
      if (inFrontOf !== undefined) counts[inFrontOf] = (counts[inFrontOf] ?? 0) + 1;
    return counts;
  };

  it.each([
    { players: 1, inFront: { tank: 5 } },
    { players: 2, inFront: { tank: 3, seeker: 2 } },
    { players: 3, inFront: { tank: 2, seeker: 2, rogue: 1 } },
    { players: 4, inFront: { tank: 2, seeker: 1, rogue: 1, mystic: 1 } },
  ])(
    'deals 5 woods one each in player order with $players investigators',
    ({ players, inFront }) => {
      expect(countsInFront(players)).toEqual(inFront);
    },
  );

  it('puts the dealt woods on the map with no cell of its layout, and leaves the other 2 out', () => {
    const command = dealt(2);

    expect(command.cards.filter((card) => card.zone.kind === 'location')).toHaveLength(5);
    expect(command.cards.filter((card) => woods.includes(card.code))).toHaveLength(5);
    expect(command.maps?.[main]?.layout).toEqual({});
  });

  it.each([1, 2, 3, 4, 5])(
    'starts each investigator at one of the woods in front of them, revealed with its clue (seed %i)',
    (seed) => {
      const command = dealt(2, seed);

      for (const investigator of command.investigators) {
        const start = command.cards.find((card) => card.id === investigator.locationId);
        expect(start).toMatchObject({
          inFrontOf: investigator.id,
          faceUp: true,
          tokens: { clue: 1 },
        });
      }
      expect(command.cards.filter((card) => card.faceUp)).toHaveLength(2);
    },
  );

  it('deals other woods with another seed', () => {
    const codesDealt = (seed: number) => dealt(1, seed).cards.map((card) => card.code);

    expect(codesDealt(1)).not.toEqual(codesDealt(2));
  });

  it('rejects dealing 5 woods with only 2 named', () => {
    const tooFew = makeDefinition({
      setup: [
        { kind: 'addMap', mapId: main, name: 'Woods', locations: [] },
        { kind: 'dealInFront', mapId: main, codes: ['woods_a', 'woods_b'].map(cardCode), count: 5 },
      ],
    });

    expect(
      rejectionOf(() => scenario.compileSetup({ ...ctx, scenario: tooFew }, makeSetupOptions())),
    ).toEqual({ code: 'setupDealInFrontMismatch', count: 5, cards: 2 });
  });
});

describe('compileSetup when on the number of investigators', () => {
  const ctx = {
    cards: cardDbFrom([
      blankLocation('southside'),
      blankLocation('graveyard'),
      blankEnemy('acolyte', { quantity: 3 }),
      ...standardInvestigatorCards,
    ]),
  };
  /** One Acolyte at Southside with 2 or more investigators, another at the Graveyard with 3 or more. */
  const def = makeDefinition({
    setup: [
      mainMap('southside', 'graveyard'),
      {
        kind: 'when',
        condition: { kind: 'players', atLeast: 2 },
        then: [{ kind: 'spawn', code: cardCode('acolyte'), at: cardCode('southside') }],
      },
      {
        kind: 'when',
        condition: { kind: 'players', atLeast: 3 },
        then: [{ kind: 'spawn', code: cardCode('acolyte'), at: cardCode('graveyard') }],
      },
    ],
  });

  it.each([
    { players: 1, acolytes: [] },
    { players: 2, acolytes: ['southside#1'] },
    { players: 3, acolytes: ['southside#1', 'graveyard#1'] },
  ])('spawns Acolytes at $acolytes with $players investigators', ({ players, acolytes }) => {
    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ investigators: investigatorSeats(players) }),
    );

    expect(
      command.cards.filter((card) => card.code === 'acolyte').map((card) => card.zone),
    ).toEqual(acolytes.map((locationId) => ({ kind: 'atLocation', locationId })));
  });
});

describe('compileSetup when on the difficulty', () => {
  const ctx = {
    cards: cardDbFrom([
      blankLocation('water_street_dawn'),
      blankLocation('water_street_dusk'),
      ...standardInvestigatorCards,
    ]),
  };
  /** River of Blood: the Dawn location on Easy or Standard, the Dusk one on Hard or Expert. */
  const def = makeDefinition({
    setup: [
      {
        kind: 'when',
        condition: { kind: 'difficulty', in: ['hard', 'expert'] },
        then: [mainMap('water_street_dusk')],
        otherwise: [mainMap('water_street_dawn')],
      },
    ],
  });

  it.each<{ difficulty: Difficulty; inPlay: string }>([
    { difficulty: 'easy', inPlay: 'water_street_dawn' },
    { difficulty: 'standard', inPlay: 'water_street_dawn' },
    { difficulty: 'hard', inPlay: 'water_street_dusk' },
    { difficulty: 'expert', inPlay: 'water_street_dusk' },
  ])('puts $inPlay into play on $difficulty', ({ difficulty, inPlay }) => {
    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      makeSetupOptions({ difficulty }),
    );

    expect(
      command.cards.filter((card) => card.zone.kind === 'location').map((card) => card.code),
    ).toEqual([inPlay]);
  });
});

describe('compileSetup when on the chaos bag', () => {
  const bloodyScenario = scenarioId('bloody_scenario');
  const ctx = {
    cards: cardDbFrom([
      blankLocation('quiet_street'),
      blankLocation('bloody_street'),
      ...[roland].map(investigatorCardStats),
      ...standardInvestigatorCards,
    ]),
  };
  /** The bloody street when the bag holds exactly 2 blood tokens, else the quiet one. */
  const def = makeDefinition({
    id: bloodyScenario,
    chaosBag: { easy: ['0'], standard: ['0'], hard: ['blood', 'blood'], expert: ['blood'] },
    setup: [
      {
        kind: 'when',
        condition: { kind: 'chaosBag', token: 'blood', count: 2 },
        then: [mainMap('bloody_street')],
        otherwise: [mainMap('quiet_street')],
      },
    ],
  });
  const locationsInPlay = (command: StartScenario) =>
    command.cards.filter((card) => card.zone.kind === 'location').map((card) => card.code);

  it.each<{ difficulty: Difficulty; inPlay: string }>([
    { difficulty: 'standard', inPlay: 'quiet_street' },
    { difficulty: 'hard', inPlay: 'bloody_street' },
    { difficulty: 'expert', inPlay: 'quiet_street' },
  ])(
    'reads the standalone bag of $difficulty and puts $inPlay into play',
    ({ difficulty, inPlay }) => {
      const command = scenario.compileSetup(
        { ...ctx, scenario: def },
        makeSetupOptions({ difficulty }),
      );

      expect(locationsInPlay(command)).toEqual([inPlay]);
    },
  );

  it('reads the campaign bag, which holds 2 blood tokens on Standard', () => {
    const log = makeCampaignLog({
      investigators: [rolandMember],
      difficulty: 'standard',
      chaosBag: ['0', 'blood', 'blood'],
      scenarioIds: [bloodyScenario],
      position: 0,
    });

    const command = scenario.compileSetup(
      { ...ctx, scenario: def },
      {
        seed: 1,
        investigators: [{ id: investigatorId('roland'), code: roland.code }],
        campaign: log,
      },
    );

    expect(locationsInPlay(command)).toEqual(['bloody_street']);
  });
});

describe('pickReferenceSide', () => {
  it.each([
    ['easy', 'easyStandard'],
    ['standard', 'easyStandard'],
    ['hard', 'hardExpert'],
    ['expert', 'hardExpert'],
  ] as const)('reads the %s difficulty from the %s side', (difficulty, side) => {
    expect(scenario.pickReferenceSide(difficulty)).toBe(side);
  });
});

describe('storyReadsOfSetup', () => {
  const houseStanding = { kind: 'flag', key: 'houseStillStanding', value: true } as const;
  const ghoulPriestAlive = { kind: 'flag', key: 'ghoulPriestStillAlive', value: true } as const;
  const atYourHouse: SetupStep = { kind: 'moveInvestigators', to: cardCode('your_house') };
  const inRivertown: SetupStep = { kind: 'moveInvestigators', to: cardCode('rivertown') };
  const ghoulPriestShuffledIn: SetupStep = {
    kind: 'shuffleIntoEncounterDeck',
    codes: [cardCode('ghoul_priest')],
  };
  /** The Midnight Masks' reads: the house, then the Ghoul Priest. */
  const masksSetup: SetupStep[] = [
    {
      kind: 'when',
      condition: { kind: 'story', story: houseStanding },
      then: [atYourHouse],
      otherwise: [inRivertown],
    },
    { kind: 'setAside', codes: [cardCode('the_masked_hunter')] },
    {
      kind: 'when',
      condition: { kind: 'story', story: ghoulPriestAlive },
      then: [ghoulPriestShuffledIn],
    },
  ];
  /** Roland alone, with `story` in the log. */
  const rolandWith = (story: CampaignLog['story']) =>
    makeCampaignLog({ investigators: [rolandMember], story });

  it('answers each entry the setup reads from the log, with the steps it takes', () => {
    const log = rolandWith({
      houseStillStanding: { kind: 'flag', value: false },
      ghoulPriestStillAlive: { kind: 'flag', value: true },
    });

    expect(scenario.storyReadsOfSetup(masksSetup, log)).toEqual([
      { condition: houseStanding, holds: false, steps: [inRivertown] },
      { condition: ghoulPriestAlive, holds: true, steps: [ghoulPriestShuffledIn] },
    ]);
  });

  it('reads an entry the log lacks as no, with no steps when the read has no otherwise', () => {
    expect(scenario.storyReadsOfSetup(masksSetup, rolandWith({}))).toEqual([
      { condition: houseStanding, holds: false, steps: [inRivertown] },
      { condition: ghoulPriestAlive, holds: false, steps: [] },
    ]);
  });

  it.each([
    ['Roland alone skips it', [rolandMember], []],
    [
      'Roland and Daisy read it',
      [rolandMember, daisyMember],
      [{ condition: ghoulPriestAlive, holds: false, steps: [] }],
    ],
  ])('reads an entry inside a step for 2 or more investigators: %s', (_, team, reads) => {
    const forTwo: SetupStep[] = [
      {
        kind: 'when',
        condition: { kind: 'players', atLeast: 2 },
        then: [
          {
            kind: 'when',
            condition: { kind: 'story', story: ghoulPriestAlive },
            then: [ghoulPriestShuffledIn],
          },
        ],
      },
    ];

    expect(
      scenario.storyReadsOfSetup(forTwo, makeCampaignLog({ investigators: team, story: {} })),
    ).toEqual(reads);
  });

  it('refuses a flag read of a list entry', () => {
    const log = rolandWith({ houseStillStanding: { kind: 'list', entries: ['Your House'] } });

    expect(() => scenario.storyReadsOfSetup(masksSetup, log)).toThrow(CommandRejected);
  });
});

describe('compileSetup record', () => {
  const ichtaca = blankEnemy('ichtaca', { encounterCode: encounterSetCode('ichtaca') });
  const ctx = {
    cards: cardDbFrom([ichtaca, investigatorCardStats(roland), ...standardInvestigatorCards]),
  };
  const yes = { kind: 'flag', value: true } as const;
  const listenedToIchtaca = 'listenedToIchtaca';
  const forgingOwnPath = 'forgingOwnPath';
  /**
   * The players stop Ichtaca, remembering that they listened, and forge their own path for the
   * campaign; she is set aside once they listened.
   */
  const def = makeDefinition({
    id: scenarioId('threads'),
    setup: [
      {
        kind: 'choose',
        key: 'setup.ichtaca',
        options: [
          {
            key: 'setup.stopHer',
            steps: [
              { kind: 'record', key: listenedToIchtaca, value: yes, lasts: 'scenario' },
              { kind: 'record', key: forgingOwnPath, value: yes },
              { kind: 'addChaosTokens', tokens: ['cultist'], lasts: 'campaign' },
            ],
          },
          { key: 'setup.letHerGo', steps: [] },
        ],
      },
      {
        kind: 'when',
        condition: { kind: 'story', story: { kind: 'flag', key: listenedToIchtaca, value: true } },
        then: [{ kind: 'setAside', codes: [cardCode('ichtaca')] }],
      },
    ],
  });
  const stopHer = { 'setup.ichtaca': 'setup.stopHer' };
  const beforeThreads = makeCampaignLog({
    investigators: [rolandMember],
    chaosBag: ['0', 'skull'],
    scenarioIds: [scenarioId('threads')],
  });
  const startedIn = (options: Parameters<typeof scenario.compileSetup>[1]) =>
    execute(
      { ...ctx, scenario: def },
      emptyState(),
      scenario.compileSetup({ ...ctx, scenario: def }, options),
    ).state;

  it.each([
    { picked: 'setup.stopHer', setAside: ['ichtaca'] },
    { picked: 'setup.letHerGo', setAside: [] },
  ])(
    'lets a later when step read the record when the players pick $picked',
    ({ picked, setAside }) => {
      const command = scenario.compileSetup(
        { ...ctx, scenario: def },
        makeSetupOptions({ choices: { 'setup.ichtaca': picked } }),
      );

      expect(command.cards.map((card) => card.code)).toEqual(setAside);
    },
  );

  it('writes the campaign record and the cultist token into the game’s copy of the log for the resolution, not the remembered one', () => {
    const state = startedIn({
      seed: 1,
      investigators: [{ id: investigatorId('roland'), code: roland.code }],
      campaign: beforeThreads,
      choices: stopHer,
    });

    expect(state.campaign?.story[forgingOwnPath]).toEqual(yes);
    expect(state.campaign?.story[listenedToIchtaca]).toBeUndefined();
    expect(state.storyRecordedInGame).toEqual([forgingOwnPath]);
    expect(state.chaosBag).toEqual(['0', 'skull', 'cultist']);
    expect(state.chaosBagChanges).toEqual([{ token: 'cultist', change: 'add' }]);
  });

  it('leaves the standalone bag as it is and records nothing in a standalone game', () => {
    const state = startedIn(makeSetupOptions({ choices: stopHer }));

    expect(state.campaign).toBeUndefined();
    expect(state.chaosBag).not.toContain('cultist');
    expect(state.chaosBagChanges).toEqual([]);
  });
});

describe('compileSetup removeChaosTokens', () => {
  const ctx = { cards: cardDbFrom([investigatorCardStats(roland), ...standardInvestigatorCards]) };
  /**
   * "We should be wary of them": every cultist and tablet leaves, 1 elder thing joins; the scenario
   * also adds a cultist of its own. Standalone, the bag holds a 0, a cultist and a tablet.
   */
  const def = makeDefinition({
    id: scenarioId('threads'),
    chaosBag: { easy: [], standard: ['0', 'cultist', 'tablet'], hard: [], expert: [] },
    setup: [
      { kind: 'addChaosTokens', tokens: ['cultist'] },
      { kind: 'removeChaosTokens', tokens: ['cultist', 'tablet'], lasts: 'campaign' },
      { kind: 'addChaosTokens', tokens: ['elderThing'], lasts: 'campaign' },
    ],
  });
  const startedIn = (options: Parameters<typeof scenario.compileSetup>[1]) =>
    execute(
      { ...ctx, scenario: def },
      emptyState(),
      scenario.compileSetup({ ...ctx, scenario: def }, options),
    ).state;

  it('takes every cultist and tablet of the campaign’s bag out for the campaign before the elder thing joins, keeping the scenario’s own cultist', () => {
    const state = startedIn({
      seed: 1,
      investigators: [{ id: investigatorId('roland'), code: roland.code }],
      campaign: makeCampaignLog({
        investigators: [rolandMember],
        chaosBag: ['0', 'cultist', 'tablet', 'tablet', 'skull'],
        scenarioIds: [scenarioId('threads')],
      }),
    });

    expect(state.chaosBag).toEqual(['0', 'skull', 'cultist', 'elderThing']);
    expect(state.chaosBagChanges).toEqual([
      { token: 'cultist', change: 'remove' },
      { token: 'tablet', change: 'remove' },
      { token: 'tablet', change: 'remove' },
      { token: 'elderThing', change: 'add' },
    ]);
  });

  it('leaves the standalone bag as it is', () => {
    const state = startedIn(makeSetupOptions({}));

    expect(state.chaosBag).toEqual(['0', 'cultist', 'tablet', 'cultist']);
    expect(state.chaosBagChanges).toEqual([]);
  });
});

describe('setupChoicesOf with the players’ answers', () => {
  const yes = { kind: 'flag', value: true } as const;
  /** Standalone, the players pick who got the relic; hiding it with Harlan asks about their path. */
  const relic: SetupStep = {
    kind: 'choose',
    key: 'setup.relic',
    options: [
      { key: 'setup.museum', steps: [] },
      {
        key: 'setup.harlan',
        steps: [{ kind: 'record', key: 'gaveRelicToHarlan', value: yes }],
      },
    ],
  };
  const ownPath: SetupStep = {
    kind: 'when',
    condition: { kind: 'story', story: { kind: 'flag', key: 'gaveRelicToHarlan', value: true } },
    then: [
      {
        kind: 'choose',
        key: 'setup.ichtaca',
        options: [
          { key: 'setup.stopHer', steps: [] },
          {
            key: 'setup.letHerGo',
            steps: [
              {
                kind: 'choose',
                key: 'setup.ownPath',
                options: [{ key: 'setup.beWary', steps: [] }],
              },
            ],
          },
        ],
      },
    ],
  };
  const standalone = {
    story: {},
    playerCount: 1,
    difficulty: 'standard',
    chaosBag: [],
    investigators: [],
    playedScenarios: [],
  } as const;

  it.each<{ choices: Readonly<Record<string, string>>; asked: readonly string[] }>([
    { choices: {}, asked: ['setup.relic'] },
    { choices: { 'setup.relic': 'setup.harlan' }, asked: ['setup.relic', 'setup.ichtaca'] },
    {
      choices: { 'setup.relic': 'setup.harlan', 'setup.ichtaca': 'setup.letHerGo' },
      asked: ['setup.relic', 'setup.ichtaca', 'setup.ownPath'],
    },
  ])('asks $asked when the players answered $choices', ({ choices, asked }) => {
    const questions = scenario.setupChoicesOf([relic, ownPath], { facts: standalone, choices });

    expect(questions.map(({ key }) => key)).toEqual(asked);
  });

  it.each<{ log: string; story: CampaignLog['story']; asked: readonly string[] }>([
    { log: 'names Harlan', story: { gaveRelicToHarlan: yes }, asked: ['setup.ichtaca'] },
    { log: 'names no custody', story: {}, asked: [] },
  ])('asks $asked when the campaign log $log', ({ story, asked }) => {
    const questions = scenario.setupChoicesOf([ownPath], {
      facts: { ...standalone, story },
      choices: {},
    });

    expect(questions.map(({ key }) => key)).toEqual(asked);
  });
});
