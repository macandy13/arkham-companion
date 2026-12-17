import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  cardStats,
  checkInvariants,
  instanceId,
  investigatorId,
  mapId,
  perInvestigator,
  zoneKey,
  type Command,
  type GameState,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  runFrom,
  standardInvestigatorCards,
  startScenario,
  stateAfter,
} from '@arkham/engine/test/utils';
import { GATHERING_CODES as core } from '../the_gathering/cards';
import { RETURN_TO_THE_GATHERING_CODES as codes, returnToTheGatheringCards } from './cards';
import { returnToTheGathering } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheGatheringCards, standardInvestigatorCards),
  scenario: returnToTheGathering,
};
const house = mapId('house');

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

describe('Return to the Gathering setup', () => {
  it('replaces act 1 with Mysterious Gateway and keeps the Core Set agendas and acts 2 and 3', () => {
    const state = startScenario(ctx);

    expect(namesIn(state, { kind: 'agendaDeck' })).toEqual([
      "What's Going On?!",
      'Rise of the Ghouls',
      "They're Getting Out!",
    ]);
    expect(namesIn(state, { kind: 'actDeck' })).toEqual([
      'Mysterious Gateway',
      'The Barrier',
      'What Have You Done?',
    ]);
  });

  it('starts the investigators in the Study, next to the Guest Hall, Bedroom and Bathroom', () => {
    const state = startScenario(ctx, { playerCount: 2 });

    expect(namesIn(state, { kind: 'location', mapId: house })).toEqual([
      'Study',
      'Bedroom',
      'Guest Hall',
      'Bathroom',
    ]);
    expect(state.investigators.map((inv) => inv.locationId)).toEqual(['50013#1', '50013#1']);
    expect(state.cards[instanceId('50013#1')]).toMatchObject({ faceUp: true, tokens: { clue: 2 } });
  });

  it.each([
    { seed: 1, attic: codes.attic, cellar: codes.cellar },
    { seed: 3, attic: core.attic, cellar: core.cellar },
    { seed: 4, attic: codes.attic, cellar: core.cellar },
  ])('sets aside one Attic and one Cellar at random (seed $seed)', ({ seed, attic, cellar }) => {
    const state = startScenario(ctx, { seed });

    expect(codesIn(state, { kind: 'setAside' })).toEqual([
      attic,
      cellar,
      codes.hallway,
      core.parlor,
      codes.fieldOfGraves,
      codes.ghoulPits,
      core.ghoulPriest,
      core.litaChantler,
    ]);
  });

  it("shuffles Return to the Gathering's enemies and treacheries into the encounter deck", () => {
    const state = startScenario(ctx);

    const deck = codesIn(state, { kind: 'encounterDeck' });

    expect(deck.filter((code) => code.startsWith('500')).sort()).toEqual([
      '50022',
      '50023',
      ...['50024', '50024'],
      ...['50038', '50038', '50038'],
      '50039',
      ...['50040', '50040', '50040'],
    ]);
  });
});

describe('Return to the Gathering act 1, Mysterious Gateway', () => {
  const tank = investigatorId('tank');
  const seeker = investigatorId('seeker');
  const guestHall = instanceId('50014#1');
  const holeInTheWall = instanceId('50017#1');
  /** Both investigators walk into the Guest Hall, then act 1 advances (its clue cost is paid). */
  const toTheGuestHallAndAdvance: Command[] = [
    { type: 'MoveInvestigator', investigatorId: tank, to: guestHall },
    { type: 'MoveInvestigator', investigatorId: seeker, to: guestHall },
    { type: 'Advance', deck: 'act' },
  ];
  /** Seed 1 sets aside the Return to Attic and Cellar. */
  const start = () => startScenario(ctx, { playerCount: 2, seed: 1 });

  it('lets only the investigators in the Guest Hall spend its 3 clues per investigator', () => {
    expect(cardStats(ctx.cards, codes.mysteriousGateway).advance).toEqual({
      kind: 'spendClues',
      clues: perInvestigator(3),
      location: codes.guestHall,
    });
  });

  it('puts the Hole in the Wall into play and the lead picks who in the Guest Hall moves there', () => {
    const state = stateAfter(ctx, start(), ...toTheGuestHallAndAdvance);

    expect(state.cards[holeInTheWall]?.zone).toEqual({ kind: 'location', mapId: house });
    expect(state.pending[0]).toMatchObject({
      id: 'pick:50012#1',
      decider: { kind: 'lead' },
      options: [{ id: 'tank' }, { id: 'seeker' }],
    });
  });

  it('reveals the Hole in the Wall as the seeker enters, putting the Attic, Cellar and Parlor into play', () => {
    const state = stateAfter(
      ctx,
      start(),
      ...toTheGuestHallAndAdvance,
      answer('pick:50012#1', 'seeker'),
    );

    expect(state.investigators.map((inv) => inv.locationId)).toEqual([guestHall, holeInTheWall]);
    expect(state.cards[holeInTheWall]?.faceUp).toBe(true);
    expect(namesIn(state, { kind: 'location', mapId: house })).toEqual([
      'Study',
      'Bedroom',
      'Guest Hall',
      'Bathroom',
      'Hallway',
      'Attic',
      'Cellar',
      'Parlor',
    ]);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('has the seeker test willpower (4) and discard 1 random card for each point failed by', () => {
    const asked = stateAfter(
      ctx,
      start(),
      ...toTheGuestHallAndAdvance,
      answer('pick:50012#1', 'seeker'),
    );

    const { events } = runFrom(ctx, asked, [{ ...answer('test:50012#1', 'fail'), margin: 2 }]);

    expect(asked.pending[0]).toMatchObject({
      decider: { kind: 'investigator', investigatorId: 'seeker' },
      skillTest: { skill: 'willpower', difficulty: 4 },
    });
    const discardOne = {
      type: 'CommandDeferred',
      command: expect.objectContaining({
        type: 'DiscardFromHand',
        investigatorId: seeker,
        amount: 1,
        atRandom: true,
      }),
    };
    expect(events.filter((e) => e.type === 'CommandDeferred')).toEqual([discardOne, discardOne]);
  });
});

describe('Return to the Gathering house', () => {
  const tank = investigatorId('tank');
  const guestHall = instanceId('50014#1');
  /** Alone in the Guest Hall, the tank is moved into the Hole in the Wall without a pick. */
  const advanceGateway: Command[] = [
    { type: 'MoveInvestigator', investigatorId: tank, to: guestHall },
    { type: 'Advance', deck: 'act' },
    { ...answer('test:50012#1', 'pass'), margin: 0 },
  ];

  it.each([
    { into: 'the Attic', location: '50018#1', puts: 'Field of Graves' },
    { into: 'the Cellar', location: '50020#1', puts: 'Ghoul Pits' },
  ])('puts the $puts into play as the tank enters $into', ({ location, puts }) => {
    const inTheHallway = stateAfter(ctx, startScenario(ctx, { seed: 1 }), ...advanceGateway);

    const state = stateAfter(ctx, inTheHallway, {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: instanceId(location),
    });

    expect(namesIn(state, { kind: 'location', mapId: house })).toContain(puts);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('keeps the Field of Graves set aside when the Core Set Attic was chosen', () => {
    // Seed 3 sets aside the Core Set's Attic and Cellar.
    const state = stateAfter(ctx, startScenario(ctx, { seed: 3 }), ...advanceGateway, {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: instanceId('01113#1'),
    });

    expect(codesIn(state, { kind: 'setAside' })).toContain(codes.fieldOfGraves);
  });

  it('spawns the Ghoul Priest in the Hole in the Wall, engaging the tank there, as The Barrier advances', () => {
    const state = stateAfter(ctx, startScenario(ctx, { seed: 1 }), ...advanceGateway, {
      type: 'Advance',
      deck: 'act',
    });

    expect(state.cards[instanceId('01116#1')]?.zone).toEqual({
      kind: 'engaged',
      investigatorId: tank,
    });
    expect(state.investigators[0]?.locationId).toBe('50017#1');
  });
});
