import { describe, expect, it } from 'vitest';
import {
  attachAtRandom,
  attachedTo,
  attachHereOrNextDoor,
  PlayTable,
  blankLocation,
  blankTreachery,
  execute,
  instanceId,
  investigatorId,
  newGame,
  setAside,
  whenRevealed,
  type PickedAtRandom,
  type ResolveAtRandom,
} from './index';
import { encounterDraw } from './handle_encounter';
import { answer, rejectionFrom, resolveRevelation, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const attic = instanceId('attic');
const cellar = instanceId('cellar');
const parlor = instanceId('parlor');

/** Alice and bob in the hall, with the attic, the cellar and the parlor set aside. */
const threeSetAside = newGame()
  .withLocation(hall, blankLocation('hall'))
  .withInvestigator(alice, { locationId: hall })
  .withInvestigator(bob, { locationId: hall })
  .withCard(attic, blankLocation('attic'), setAside)
  .withCard(cellar, blankLocation('cellar'), setAside)
  .withCard(parlor, blankLocation('parlor'), setAside);

describe('PickAtRandom', () => {
  it.each([
    {
      what: 'a set-aside location',
      among: { cards: [attic, cellar, parlor] },
      set: [{ card: attic }, { card: cellar }, { card: parlor }],
    },
    {
      what: 'an investigator',
      among: { investigators: [alice, bob] },
      set: [{ investigator: alice }, { investigator: bob }],
    },
  ])('picks $what from the set only', ({ among, set }) => {
    const { context, state } = threeSetAside.start();

    const [picked] = execute(context, state, { type: 'PickAtRandom', among }).events.filter(
      (event): event is PickedAtRandom => event.type === 'PickedAtRandom',
    );

    expect(set).toContainEqual(picked!.picked);
  });

  it('picks the same card when replayed from the same state, and moves the RNG on', () => {
    const { context, state } = threeSetAside.start();
    const pick = { type: 'PickAtRandom', among: { cards: [attic, cellar, parlor] } } as const;

    const first = execute(context, state, pick);
    const again = execute(context, state, pick);

    expect(again.events).toEqual(first.events);
    expect(first.state.meta.rngState).not.toEqual(state.meta.rngState);
  });

  it('counts a card named twice once, so it is no likelier than the others', () => {
    const { context, state } = threeSetAside.start();

    const twice = execute(context, state, {
      type: 'PickAtRandom',
      among: { cards: [attic, attic, cellar] },
    });
    const once = execute(context, state, {
      type: 'PickAtRandom',
      among: { cards: [attic, cellar] },
    });

    expect(twice.events).toEqual(once.events);
  });

  it.each([
    { what: 'nothing', among: { cards: [] }, rejection: { code: 'nothingToPick' } },
    {
      what: 'a card the game lacks',
      among: { cards: [instanceId('vault')] },
      rejection: { code: 'unknownCard', cardId: 'vault' },
    },
  ])('refuses to pick from $what', ({ among, rejection }) => {
    const { context, state } = threeSetAside.start();

    expect(rejectionFrom(context, state, { type: 'PickAtRandom', among })).toEqual(rejection);
  });
});

describe('ResolveAtRandom with a count', () => {
  /** One option per set-aside location, each writing a note that names it. */
  const noteEach: ResolveAtRandom = {
    type: 'ResolveAtRandom',
    count: 2,
    options: [attic, cellar, parlor].map((card) => ({
      pick: { card },
      commands: [{ type: 'WriteNote', text: `picked ${card}` }],
    })),
  };

  it('picks 2 different options and runs their commands in the order they were picked', () => {
    const { context, state } = threeSetAside.start();

    const { events } = execute(context, state, noteEach);

    const picked = events.flatMap((event) =>
      event.type === 'PickedAtRandom' && 'card' in event.picked ? [event.picked.card] : [],
    );
    const notes = events.flatMap((event) => (event.type === 'NoteWritten' ? [event.text] : []));
    expect(new Set(picked).size).toBe(2);
    expect(notes).toEqual(picked.map((card) => `picked ${card}`));
  });
});

describe('a treachery that attaches to your location or a connecting one (attachHereOrNextDoor)', () => {
  const study = instanceId('study');
  const caveIn = instanceId('cave_in');
  /** "Attach to your location or a connecting location. Limit 1 per location." */
  const caveInCard = blankTreachery('cave_in', {
    limit: 'onePerLocation',
    abilities: [whenRevealed(attachHereOrNextDoor())],
  });

  it('offers alice in the hall the hall and the study next to it, not the attic beyond nor the cellar with a copy', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'))
        .withLocation(study, blankLocation('study'))
        .withLocation(attic, blankLocation('attic'))
        .withLocation(cellar, blankLocation('cellar'))
        .withConnection(hall, study)
        .withConnection(study, attic)
        .withConnection(hall, cellar)
        .withInvestigator(alice, { locationId: hall })
        .withCard(instanceId('cave_in_cellar'), caveInCard, attachedTo(cellar))
        .withCard(caveIn, caveInCard, { kind: 'encounterDeck' }),
    );
    table.play(encounterDraw(alice));
    table.play(resolveRevelation('cave_in'));

    expect(table.state.pending[0]).toMatchObject({
      decider: { investigatorId: alice },
      options: [{ id: hall }, { id: study }],
    });
    table.play(answer('pick:cave_in', 'study'));

    expect(table.state.cards[caveIn]?.zone).toEqual(attachedTo(study));
  });
});

describe('a treachery that attaches to a random location (attachAtRandom)', () => {
  const study = instanceId('study');
  const gate = instanceId('gate');
  const gateInHall = instanceId('gate_in_hall');
  const gateInStudy = instanceId('gate_in_study');
  /** "Revelation – Attach to a random location", at most one copy per location. */
  const gateCard = blankTreachery('gate', {
    limit: 'onePerLocation',
    abilities: [whenRevealed(attachAtRandom())],
  });

  it('attaches only to the location without a copy of the card yet', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'))
      .withLocation(study, blankLocation('study'))
      .withLocation(attic, blankLocation('attic'))
      .withInvestigator(alice, { locationId: hall })
      .withCard(gateInHall, gateCard, attachedTo(hall))
      .withCard(gateInStudy, gateCard, attachedTo(study))
      .withCard(gate, gateCard, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(context, state, encounterDraw(alice), resolveRevelation('gate'));

    expect(after.cards[gate]!.zone).toEqual(attachedTo(attic));
  });

  it('does nothing when every location already holds a copy', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'))
      .withInvestigator(alice, { locationId: hall })
      .withCard(gateInHall, gateCard, attachedTo(hall))
      .withCard(gate, gateCard, { kind: 'encounterDeck' })
      .withCard(instanceId('keeps_deck_from_reshuffling'), blankTreachery('filler'), {
        kind: 'encounterDeck',
      })
      .start();

    const after = stateAfter(context, state, encounterDraw(alice), resolveRevelation('gate'));

    expect(after.cards[gate]!.zone).toEqual({ kind: 'encounterDiscard' });
  });
});
