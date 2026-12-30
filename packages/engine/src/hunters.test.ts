import { optionId } from './ids';
import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  checkInvariants,
  decisionId,
  engagedWith,
  execute,
  instanceId,
  investigatorId,
  newGame,
  placeBreachesOn,
  thisLocation,
  trait,
  whenEntersLocation,
  zoneOf,
  type Command,
  type Decision,
  type GameBuilder,
  type Zone,
} from './index';
import { answer, rejectionFrom, stateAfter, withPendingDecisions } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');

const hunter = instanceId('hunter');

/** Every place of the map diagrams (named by letter in each test) is this location. */
const location = blankLocation('location');
const hunterGhoul = blankEnemy('hunter_ghoul', { keywords: [{ name: 'hunter' }] });
const mostCluesPreyHunter = blankEnemy('most_clues_prey_hunter', {
  keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Most clues' }],
});
const aloofHunter = blankEnemy('aloof_hunter', {
  keywords: [{ name: 'hunter' }, { name: 'aloof' }],
});
/** A hunter with "Forced – After this enemy enters a location: Place 1 breach on that location." */
const breachingHunter = blankEnemy('breaching_hunter', {
  keywords: [{ name: 'hunter' }],
  abilities: [whenEntersLocation(placeBreachesOn(thisLocation(), 1))],
});
/** An enemy without the hunter keyword. */
const plainGhoul = blankEnemy('plain_ghoul');

/** Unengaged at the place named `place` of the map diagram. */
const at = (place: string): Zone => atLocation(instanceId(place));
const moveHunters: Command = { type: 'MoveHunters' };

/** A table of unconnected places: each name is the instance ID of a `location`. */
function places(...names: string[]): GameBuilder {
  return names.reduce((game, name) => game.withLocation(instanceId(name), location), newGame());
}

/** The places `names` in a row, each joined to the next by an undirected connection. */
function line(...names: string[]): GameBuilder {
  return names
    .slice(1)
    .reduce(
      (game, name, i) => game.withConnection(instanceId(names[i] ?? name), instanceId(name)),
      places(...names),
    );
}

/** A diamond a-b-d and a-c-d: two equally short routes from a to d. */
const fork = places('a', 'b', 'c', 'd')
  .withConnection(instanceId('a'), instanceId('b'))
  .withConnection(instanceId('a'), instanceId('c'))
  .withConnection(instanceId('b'), instanceId('d'))
  .withConnection(instanceId('c'), instanceId('d'));

/** a joined to b and to c: investigators at b and c are equally near a hunter at a, apart. */
const split = places('a', 'b', 'c')
  .withConnection(instanceId('a'), instanceId('b'))
  .withConnection(instanceId('a'), instanceId('c'));

describe('MoveHunters', () => {
  it('moves a hunter one step along the path to the investigator', () => {
    const { context, state } = line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(hunter, hunterGhoul, at('a'))
      .start();

    const { state: after, events } = execute(context, state, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(at('b'));
    expect(events.map((e) => e.type)).toEqual(['CardMoved']);
  });

  it.each([
    {
      name: 'engages the investigator when it arrives',
      card: hunterGhoul,
      zone: engagedWith(alice),
    },
    { name: 'does not engage an aloof hunter on arrival', card: aloofHunter, zone: at('b') },
  ])('$name', ({ card, zone }) => {
    const { context, state } = line('a', 'b')
      .withInvestigator(alice, { locationId: instanceId('b') })
      .withCard(hunter, card, at('a'))
      .start();

    const { state: after } = execute(context, state, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(zone);
  });

  it.each([
    {
      name: 'shares a location with an investigator',
      table: line('a', 'b')
        .withInvestigator(alice, { locationId: instanceId('b') })
        .withInvestigator(bob, { locationId: instanceId('a') }),
    },
    {
      name: 'cannot reach anyone',
      table: places('a', 'b').withInvestigator(alice, { locationId: instanceId('b') }),
    },
    {
      name: 'is cut off by a one-way connection',
      table: places('a', 'b')
        .withConnection(instanceId('b'), instanceId('a'), { oneWay: true })
        .withInvestigator(alice, { locationId: instanceId('b') }),
    },
  ])('does not move a hunter that $name', ({ table }) => {
    const { context, state } = table.withCard(hunter, hunterGhoul, at('a')).start();

    expect(execute(context, state, moveHunters).events).toEqual([]);
  });

  it('does not move exhausted, engaged or non-hunter enemies', () => {
    const { context, state } = line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(instanceId('tired_hunter'), hunterGhoul, at('a'))
      .withCard(instanceId('engaged_hunter'), hunterGhoul, engagedWith(alice))
      .withCard(instanceId('plain_ghoul'), plainGhoul, at('a'))
      .start();
    const exhausted = stateAfter(context, state, {
      type: 'ExhaustCard',
      cardId: instanceId('tired_hunter'),
    });

    expect(execute(context, exhausted, moveHunters).events).toEqual([]);
  });

  it('heads for the nearest investigator', () => {
    const { context, state } = line('x', 'far', 'a', 'near')
      .withInvestigator(alice, { locationId: instanceId('x') })
      .withInvestigator(bob, { locationId: instanceId('near') })
      .withCard(hunter, hunterGhoul, at('a'))
      .start();

    const { state: after } = execute(context, state, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(engagedWith(bob));
  });

  it('moves the same way when equally near investigators share the first step', () => {
    const { context, state } = places('a', 'b', 'c', 'd')
      .withConnection(instanceId('a'), instanceId('b'))
      .withConnection(instanceId('b'), instanceId('c'))
      .withConnection(instanceId('b'), instanceId('d'))
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withInvestigator(bob, { locationId: instanceId('d') })
      .withCard(hunter, hunterGhoul, at('a'))
      .start();

    const { state: after, events } = execute(context, state, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(at('b'));
    expect(events.map((e) => e.type)).toEqual(['CardMoved']);
  });

  describe('ties', () => {
    it('asks for the destination when two shortest paths differ', () => {
      const { context, state } = fork
        .withInvestigator(alice, { locationId: instanceId('d') })
        .withCard(hunter, hunterGhoul, at('a'))
        .start();

      const { state: after } = execute(context, state, moveHunters);

      expect(zoneOf(after, hunter)).toEqual(at('a'));
      expect(after.pending).toMatchObject([
        {
          kind: 'chooseLocation',
          subject: hunter,
          decider: { kind: 'lead' },
          options: [{ target: 'b' }, { target: 'c' }],
        },
      ]);
    });

    it('rejects another hunter move while the question is open', () => {
      const { context, state } = fork
        .withInvestigator(alice, { locationId: instanceId('d') })
        .withCard(hunter, hunterGhoul, at('a'))
        .start();
      const asked = stateAfter(context, state, moveHunters);

      const rejection = rejectionFrom(context, asked, moveHunters);

      expect(rejection).toEqual({
        code: 'decisionPending',
        decisionId: decisionId('move:hunter'),
      });
    });

    it('moves the hunter to the location the players chose', () => {
      const { context, state } = fork
        .withInvestigator(alice, { locationId: instanceId('d') })
        .withCard(hunter, hunterGhoul, at('a'))
        .start();
      const asked = stateAfter(context, state, moveHunters);

      const after = stateAfter(context, asked, answer('move:hunter', 'c'));

      expect(zoneOf(after, hunter)).toEqual(at('c'));
      expect(after.pending).toEqual([]);
    });

    it('asks which investigator to hunt when equally near investigators lead apart', () => {
      const { context, state } = split
        .withInvestigator(alice, { locationId: instanceId('b') })
        .withInvestigator(bob, { locationId: instanceId('c') })
        .withCard(hunter, hunterGhoul, at('a'))
        .start();

      const { state: after } = execute(context, state, moveHunters);

      expect(after.pending).toMatchObject([
        {
          kind: 'chooseInvestigator',
          subject: hunter,
          decider: { kind: 'lead' },
          options: [{ target: alice }, { target: bob }],
        },
      ]);
    });

    it('engages the investigator the players chose when the hunter can reach them', () => {
      const { context, state } = split
        .withInvestigator(alice, { locationId: instanceId('b') })
        .withInvestigator(bob, { locationId: instanceId('c') })
        .withCard(hunter, hunterGhoul, at('a'))
        .start();
      const asked = stateAfter(context, state, moveHunters);

      const after = stateAfter(context, asked, answer('move:hunter:investigator', bob));

      expect(zoneOf(after, hunter)).toEqual(engagedWith(bob));
    });

    it('lets prey pick between equally near investigators', () => {
      const { context, state } = split
        .withInvestigator(alice, { locationId: instanceId('b'), tokens: { clue: 1 } })
        .withInvestigator(bob, { locationId: instanceId('c'), tokens: { clue: 2 } })
        .withCard(hunter, mostCluesPreyHunter, at('a'))
        .start();

      const { state: after } = execute(context, state, moveHunters);

      expect(zoneOf(after, hunter)).toEqual(engagedWith(bob));
    });

    it('asks the players to judge a prey the engine cannot read', () => {
      const handPreyHunter = blankEnemy('hand_prey_hunter', {
        keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Fewest cards in hand' }],
      });
      const { context, state } = split
        .withInvestigator(alice, { locationId: instanceId('b') })
        .withInvestigator(bob, { locationId: instanceId('c') })
        .withCard(hunter, handPreyHunter, at('a'))
        .start();

      const { state: after } = execute(context, state, moveHunters);

      expect(after.pending).toMatchObject([
        {
          kind: 'chooseInvestigator',
          prompt: 'decision.choosePrey',
          options: [{ target: alice }, { target: bob }],
        },
      ]);
    });

    it('asks for the destination after prey picked one investigator with two routes', () => {
      const { context, state } = fork
        .withInvestigator(alice, { locationId: instanceId('d'), tokens: { clue: 1 } })
        .withInvestigator(bob, { locationId: instanceId('d'), tokens: { clue: 1 } })
        .withCard(hunter, mostCluesPreyHunter, at('a'))
        .start();

      const { state: after } = execute(context, state, moveHunters);

      expect(after.pending).toMatchObject([{ kind: 'chooseLocation', subject: hunter }]);
    });
  });
});

describe('MoveHunters with "Prey – Bob only"', () => {
  const onlyBobHunter = blankEnemy('only_bob_hunter', {
    keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Bob only' }],
  });

  it('moves towards bob past a nearer alice', () => {
    const { context, state } = line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('b') })
      .withInvestigator(bob, { locationId: instanceId('c') })
      .withCard(hunter, onlyBobHunter, at('a'))
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(at('b'));
  });

  it('leaves alice at its location and moves on towards bob', () => {
    const { context, state } = line('a', 'b')
      .withInvestigator(alice, { locationId: instanceId('a') })
      .withInvestigator(bob, { locationId: instanceId('b') })
      .withCard(hunter, onlyBobHunter, at('a'))
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(engagedWith(bob));
  });

  it('stays once bob is defeated', () => {
    const { context, state } = line('a', 'b')
      .withInvestigator(alice, { locationId: instanceId('b') })
      .withInvestigator(bob, { status: 'defeated' })
      .withCard(hunter, onlyBobHunter, at('a'))
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(at('a'));
  });
});

describe('MoveHunters order', () => {
  const first = instanceId('first_hunter');
  const second = instanceId('second_hunter');
  /**
   * a - b - c with alice at c: the breaching hunter at a and a plain one at b both have a step to
   * take, and the breach placed on arrival could change what the next hunter does.
   */
  const twoHunters = () =>
    line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(first, breachingHunter, at('a'))
      .withCard(second, hunterGhoul, at('b'))
      .start();

  it("asks the lead for the order when one hunter's arrival sets off an ability, and moves none", () => {
    const { context, state } = twoHunters();

    const { state: after, events } = execute(context, state, moveHunters);

    expect(events.map((e) => e.type)).toEqual(['DecisionRequested']);
    expect(after.pending).toMatchObject([
      {
        id: 'hunterOrder',
        kind: 'chooseCard',
        decider: { kind: 'lead' },
        options: [
          { id: first, target: first },
          { id: second, target: second },
        ],
      },
    ]);
    expect(zoneOf(after, first)).toEqual(at('a'));
    expect(zoneOf(after, second)).toEqual(at('b'));
  });

  it('moves two plain hunters down the same corridor without asking, the first in card order first', () => {
    const { context, state } = line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(first, hunterGhoul, at('a'))
      .withCard(second, hunterGhoul, at('b'))
      .start();

    const { state: after, events } = execute(context, state, moveHunters);

    expect(after.pending).toEqual([]);
    expect(zoneOf(after, first)).toEqual(at('b'));
    expect(zoneOf(after, second)).toEqual(engagedWith(alice));
    expect(events.map((e) => e.type)).toEqual(['CardMoved', 'CardMoved', 'EnemyEngaged']);
  });

  it('moves two plain hunters into the same empty location without asking', () => {
    /** a and c both lead to b, b leads to d where alice is. */
    const { context, state } = places('a', 'b', 'c', 'd')
      .withConnection(instanceId('a'), instanceId('b'))
      .withConnection(instanceId('c'), instanceId('b'))
      .withConnection(instanceId('b'), instanceId('d'))
      .withInvestigator(alice, { locationId: instanceId('d') })
      .withCard(first, hunterGhoul, at('a'))
      .withCard(second, hunterGhoul, at('c'))
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(after.pending).toEqual([]);
    expect(zoneOf(after, first)).toEqual(at('b'));
    expect(zoneOf(after, second)).toEqual(at('b'));
  });

  it("asks when one hunter's step changes whom the other hunts", () => {
    const ghoulTrailer = instanceId('ghoul_trailer');
    const bobsGhoul = instanceId('bobs_ghoul');
    /** Hunts whichever investigator is nearest to another Ghoul enemy. */
    const trailingHunter = blankEnemy('trailing_hunter', {
      keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Nearest to another Ghoul enemy' }],
    });
    const bobOnlyGhoul = blankEnemy('bob_only_ghoul', {
      keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Bob only' }],
      traits: [trait('Ghoul')],
    });
    /**
     * The trailing hunter at a sits between alice at b and bob at c. The Ghoul at g is next to
     * alice and steps to h, next to bob: before its step alice is nearest to it, after it bob.
     */
    const { context, state } = places('a', 'b', 'c', 'g', 'h')
      .withConnection(instanceId('a'), instanceId('b'))
      .withConnection(instanceId('a'), instanceId('c'))
      .withConnection(instanceId('g'), instanceId('b'))
      .withConnection(instanceId('g'), instanceId('h'))
      .withConnection(instanceId('h'), instanceId('c'))
      .withInvestigator(alice, { locationId: instanceId('b') })
      .withInvestigator(bob, { locationId: instanceId('c') })
      .withCard(ghoulTrailer, trailingHunter, at('a'))
      .withCard(bobsGhoul, bobOnlyGhoul, at('g'))
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(after.pending.map((decision) => decision.id)).toEqual(['hunterOrder']);
    expect(zoneOf(after, ghoulTrailer)).toEqual(at('a'));
    expect(zoneOf(after, bobsGhoul)).toEqual(at('g'));
  });

  it("asks when a hunter's step changes only once two others have moved", () => {
    const ghoulTrailer = instanceId('ghoul_trailer');
    const firstGhoul = instanceId('first_ghoul');
    const secondGhoul = instanceId('second_ghoul');
    /** Hunts whichever investigator is nearest to another Ghoul enemy. */
    const trailingHunter = blankEnemy('trailing_hunter', {
      keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Nearest to another Ghoul enemy' }],
    });
    const bobOnlyGhoul = blankEnemy('bob_only_ghoul', {
      keywords: [{ name: 'hunter' }, { name: 'prey', detail: 'Bob only' }],
      traits: [trait('Ghoul')],
    });
    /**
     * The trailing hunter at a is 2 from alice at b (through p) and 2 from bob at c (through q).
     * Both Ghouls at g, next to alice, take their first step on the only short way to bob. While
     * either is still at g, alice is nearest to a Ghoul; once both have stepped, alice and bob are
     * both 2 away, and the trailing hunter would ask whom it hunts.
     */
    const { context, state } = places(
      'a',
      'p',
      'q',
      'b',
      'c',
      'g',
      'ghouls_first_step',
      'ghouls_second_step',
    )
      .withConnection(instanceId('a'), instanceId('p'))
      .withConnection(instanceId('p'), instanceId('b'))
      .withConnection(instanceId('a'), instanceId('q'))
      .withConnection(instanceId('q'), instanceId('c'))
      .withConnection(instanceId('g'), instanceId('b'))
      .withConnection(instanceId('g'), instanceId('ghouls_first_step'))
      .withConnection(instanceId('ghouls_first_step'), instanceId('ghouls_second_step'))
      .withConnection(instanceId('ghouls_second_step'), instanceId('c'))
      .withInvestigator(alice, { locationId: instanceId('b') })
      .withInvestigator(bob, { locationId: instanceId('c') })
      .withCard(ghoulTrailer, trailingHunter, at('a'))
      .withCard(firstGhoul, bobOnlyGhoul, at('g'))
      .withCard(secondGhoul, bobOnlyGhoul, at('g'))
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(after.pending.map((decision) => decision.id)).toEqual(['hunterOrder']);
    expect(zoneOf(after, ghoulTrailer)).toEqual(at('a'));
  });

  it('asks for the order of more than six hunters without comparing them', () => {
    const hunterNames = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
    /** Seven plain hunters at a, all heading for the empty b on their way to alice at c. */
    const { context, state } = hunterNames
      .reduce(
        (game, name) => game.withCard(instanceId(`hunter_${name}`), hunterGhoul, at('a')),
        line('a', 'b', 'c').withInvestigator(alice, { locationId: instanceId('c') }),
      )
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(after.pending.map((decision) => decision.id)).toEqual(['hunterOrder']);
  });

  it('rejects another hunter move while the order question is open', () => {
    const { context, state } = twoHunters();
    const asked = stateAfter(context, state, moveHunters);

    const rejection = rejectionFrom(context, asked, moveHunters);

    expect(rejection).toEqual({ code: 'decisionPending', decisionId: decisionId('hunterOrder') });
  });

  it('moves a single hunter directly when no other hunter would move', () => {
    const { context, state } = line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(first, hunterGhoul, at('a'))
      .withCard(second, hunterGhoul, engagedWith(alice))
      .start();

    const after = stateAfter(context, state, moveHunters);

    expect(zoneOf(after, first)).toEqual(at('b'));
    expect(after.pending).toEqual([]);
  });

  it('skips a hunter that has an open decision about itself', () => {
    const waiting = instanceId('waiting_hunter');
    const { context, state } = line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(waiting, hunterGhoul, at('a'))
      .withCard(second, hunterGhoul, at('b'))
      .start();
    const aboutWaiting: Decision = {
      id: decisionId('about_waiting_hunter'),
      kind: 'confirm',
      subject: waiting,
      prompt: 'Does the waiting hunter stay?',
      decider: { kind: 'group' },
      options: [{ id: optionId('yes'), label: 'Yes', commands: [] }],
    };
    const startHunting: Decision = {
      id: decisionId('start_hunting'),
      kind: 'confirm',
      prompt: 'Start hunting?',
      decider: { kind: 'group' },
      options: [{ id: optionId('yes'), label: 'Yes', commands: [moveHunters] }],
    };
    const asked = withPendingDecisions(state, aboutWaiting, startHunting);

    const after = stateAfter(context, asked, answer('start_hunting', 'yes'));

    expect(zoneOf(after, second)).toEqual(engagedWith(alice));
    expect(zoneOf(after, waiting)).toEqual(at('a'));
    expect(after.pending.map((decision) => decision.id)).toEqual(['about_waiting_hunter']);
  });

  it('considers only the listed hunters, as the answer to the order question does', () => {
    const { context, state } = twoHunters();

    const afterFirst = stateAfter(context, state, { type: 'MoveHunters', hunters: [first] });
    const afterBoth = stateAfter(context, afterFirst, { type: 'MoveHunters', hunters: [second] });

    expect(zoneOf(afterFirst, first)).toEqual(at('b'));
    expect(zoneOf(afterFirst, second)).toEqual(at('b'));
    expect(zoneOf(afterBoth, first)).toEqual(at('b'));
    expect(zoneOf(afterBoth, second)).toEqual(engagedWith(alice));
  });
});

describe('answering the hunter order', () => {
  const first = instanceId('first_hunter');
  const second = instanceId('second_hunter');
  const third = instanceId('third_hunter');
  /** a - b - c with alice at c: the breaching hunter at a and the plain one at b both have a step to take. */
  const twoHunters = () =>
    line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(first, breachingHunter, at('a'))
      .withCard(second, hunterGhoul, at('b'))
      .start();
  /** a - b - c - d with alice at d: the breaching hunter at a and the plain ones at b and c all have a step to take. */
  const threeHunters = () =>
    line('a', 'b', 'c', 'd')
      .withInvestigator(alice, { locationId: instanceId('d') })
      .withCard(first, breachingHunter, at('a'))
      .withCard(second, hunterGhoul, at('b'))
      .withCard(third, hunterGhoul, at('c'))
      .start();

  it('moves the chosen hunter, which engages on arrival, then the other one, which places its breach, in one event list', () => {
    const { context, state } = twoHunters();
    const asked = stateAfter(context, state, moveHunters);

    const { state: after, events } = execute(context, asked, answer('hunterOrder', second));

    expect(zoneOf(after, second)).toEqual(engagedWith(alice));
    expect(zoneOf(after, first)).toEqual(at('b'));
    expect(after.pending).toEqual([]);
    expect(events.map((e) => e.type)).toEqual([
      'DecisionResolved',
      'CardMoved',
      'EnemyEngaged',
      'CardMoved',
      'TokensChanged',
    ]);
  });

  it('lets the first hunter go first when the lead chooses it', () => {
    const { context, state } = twoHunters();
    const asked = stateAfter(context, state, moveHunters);

    const after = stateAfter(context, asked, answer('hunterOrder', first));

    expect(zoneOf(after, first)).toEqual(at('b'));
    expect(zoneOf(after, second)).toEqual(engagedWith(alice));
  });

  it('asks the order of the remaining hunters again after the first choice', () => {
    const { context, state } = threeHunters();
    const asked = stateAfter(context, state, moveHunters);

    const askedAgain = stateAfter(context, asked, answer('hunterOrder', second));

    expect(asked.pending[0]?.options.map((option) => option.id)).toEqual([first, second, third]);
    expect(zoneOf(askedAgain, second)).toEqual(at('c'));
    expect(zoneOf(askedAgain, first)).toEqual(at('a'));
    expect(askedAgain.pending[0]?.options.map((option) => option.id)).toEqual([first, third]);
  });

  it('moves every hunter exactly once after two rounds of questions', () => {
    const { context, state } = threeHunters();
    const asked = stateAfter(context, state, moveHunters);

    const after = stateAfter(
      context,
      asked,
      answer('hunterOrder', second),
      answer('hunterOrder', third),
    );

    expect(zoneOf(after, second)).toEqual(at('c'));
    expect(zoneOf(after, third)).toEqual(engagedWith(alice));
    expect(zoneOf(after, first)).toEqual(at('b'));
    expect(after.pending).toEqual([]);
  });

  it("resolves the chosen hunter's own tie decision before the other hunter moves", () => {
    const forked = instanceId('forked_hunter');
    const { context, state } = fork
      .withInvestigator(alice, { locationId: instanceId('d') })
      .withCard(forked, hunterGhoul, at('a'))
      .withCard(second, hunterGhoul, at('b'))
      .start();
    const asked = stateAfter(context, state, moveHunters);
    const tieAsked = stateAfter(context, asked, answer('hunterOrder', forked));

    const after = stateAfter(context, tieAsked, answer('move:forked_hunter', 'c'));

    expect(tieAsked.pending.map((decision) => decision.id)).toEqual(['move:forked_hunter']);
    expect(zoneOf(tieAsked, second)).toEqual(at('b'));
    expect(zoneOf(after, forked)).toEqual(at('c'));
    expect(zoneOf(after, second)).toEqual(engagedWith(alice));
  });
});

describe('MoveEnemy toward its prey', () => {
  it('moves a hunter one step along its own rule', () => {
    const { context, state } = line('a', 'b', 'c')
      .withInvestigator(alice, { locationId: instanceId('c') })
      .withCard(hunter, hunterGhoul, at('a'))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveEnemy',
      enemyId: hunter,
      toward: 'prey',
    });

    expect(zoneOf(after, hunter)).toEqual(at('b'));
  });

  it('asks the players when its own rule leaves a tie', () => {
    const { context, state } = fork
      .withInvestigator(alice, { locationId: instanceId('d') })
      .withCard(hunter, hunterGhoul, at('a'))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveEnemy',
      enemyId: hunter,
      toward: 'prey',
    });

    expect(after.pending.map((decision) => decision.id)).toEqual(['move:hunter']);
  });

  it('rejects a chosen step that does not lead towards its prey', () => {
    const { context, state } = fork
      .withInvestigator(alice, { locationId: instanceId('d') })
      .withCard(hunter, hunterGhoul, at('a'))
      .start();

    const rejection = rejectionFrom(context, state, {
      type: 'MoveEnemy',
      enemyId: hunter,
      toward: 'prey',
      to: instanceId('d'),
    });

    expect(rejection).toEqual({ code: 'enemyCannotMove', cardId: hunter, to: instanceId('d') });
  });
});

describe('MoveHunters routes', () => {
  it.each([
    {
      name: 'a line',
      table: line('a', 'b', 'c', 'd').withInvestigator(alice, { locationId: instanceId('d') }),
      zone: at('b'),
    },
    {
      name: 'a cycle where alice is one step away and bob two',
      table: line('a', 'b', 'c', 'd')
        .withConnection(instanceId('d'), instanceId('a'))
        .withInvestigator(alice, { locationId: instanceId('b') })
        .withInvestigator(bob, { locationId: instanceId('c') }),
      zone: engagedWith(alice),
    },
    {
      name: 'a one-way shortcut from the hunter to alice',
      table: line('a', 'b', 'c', 'd')
        .withConnection(instanceId('a'), instanceId('d'), { oneWay: true })
        .withInvestigator(alice, { locationId: instanceId('d') }),
      zone: engagedWith(alice),
    },
    {
      name: 'a map where bob cannot be reached',
      table: line('a', 'b')
        .withLocation(instanceId('e'), location)
        .withInvestigator(alice, { locationId: instanceId('b') })
        .withInvestigator(bob, { locationId: instanceId('e') }),
      zone: engagedWith(alice),
    },
  ])('on $name the hunter ends at $zone', ({ table, zone }) => {
    const { context, state: before } = table.withCard(hunter, hunterGhoul, at('a')).start();

    const after = stateAfter(context, before, moveHunters);

    expect(zoneOf(after, hunter)).toEqual(zone);
    expect(checkInvariants(after)).toEqual([]);
  });
});
