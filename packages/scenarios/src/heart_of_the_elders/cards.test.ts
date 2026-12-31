import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  encounterDeck,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  deferredCommands,
  logCarrying,
  pendingIds,
  takeWounds,
} from '@arkham/engine/test/utils';
import {
  ANTS_DECISION,
  HEART_OF_THE_ELDERS_CODES,
  heartOfTheEldersCards,
  STONE_ALTAR_DECISION,
} from './cards';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';

describe('Ants!', () => {
  const alice = investigatorId('alice');
  const jungle = instanceId('jungle');

  it('asks alice to discard once for each of the 2 points she failed by', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(jungle, blankLocation('jungle'), { revealed: true })
        .withInvestigator(alice, { locationId: jungle })
        .withCard(
          instanceId('ants'),
          cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.ants),
          encounterDeck,
        ),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Ants!'));
    table.resolveTest({ failedBy: 2 });
    const asked = pendingIds(table.state);
    table.answerDecision(ANTS_DECISION, 'scenario.heartOfTheEldersPartOne.ants.hand');
    table.answerDecision(ANTS_DECISION, 'scenario.heartOfTheEldersPartOne.ants.playArea');
    const deferred = deferredCommands(table.events).map(({ type }) => type);

    expect(asked).toEqual([ANTS_DECISION]);
    expect(deferred).toEqual(['DiscardFromHand', 'DiscardAsset']);
  });
});

describe('Stone Altar', () => {
  const alice = investigatorId('alice');
  const jungle = instanceId('jungle');
  const altar = instanceId('altar');

  /** The altar next to a jungle, without investigators. */
  const jungleAndAltar = newGame()
    .withLocation(jungle, blankLocation('jungle'), { revealed: true })
    .withLocation(altar, cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.stoneAltar), {
      revealed: true,
    })
    .withConnection(jungle, altar);

  /** Alice, on her turn in the jungle next to the altar with `actions` actions left, moves there. */
  const enteredWith = (actions: number) => {
    const table = PlayTable.start(jungleAndAltar.withInvestigator(alice, { locationId: jungle }));
    table.nextPhase();
    table.startTurn(alice);
    if (actions < 3) table.spendAction(alice, 3 - actions);
    table.moveTo(alice, altar);
    return table;
  };

  it.each([
    { before: 3, answer: 'loseAnAction', left: 1 },
    { before: 2, answer: 'loseAnAction', left: 0 },
    { before: 3, answer: 'noSymbol', left: 2 },
  ])(
    'leaves alice, who moved there with $before actions, $left actions and no horror for the answer $answer',
    ({ before, answer, left }) => {
      const table = enteredWith(before);

      table.answerDecision(
        STONE_ALTAR_DECISION,
        `scenario.heartOfTheEldersPartOne.stoneAltar.${answer}`,
      );

      expect(table.board.investigator(alice)).toMatchObject({ actions: left, horror: 0 });
    },
  );

  it('gives 1 horror for a symbol to alice, who moved there with her last action', () => {
    const table = enteredWith(1);

    table.answerDecision(
      STONE_ALTAR_DECISION,
      'scenario.heartOfTheEldersPartOne.stoneAltar.takeHorror',
    );
    table.play(takeWounds(altar, alice));

    expect(table.board.investigator(alice)).toMatchObject({ actions: 0, horror: 1 });
  });

  it('asks alice, not bob, and offers her the horror when she is moved there on bob’s turn, her own over with 3 actions unused', () => {
    const bob = investigatorId('bob');
    const table = PlayTable.start(
      jungleAndAltar
        .withInvestigator(alice, { locationId: jungle })
        .withInvestigator(bob, { locationId: jungle }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.startTurn(bob);

    table.moveTo(alice, altar, { free: true });

    expect(table.state.pending).toMatchObject([
      {
        id: STONE_ALTAR_DECISION,
        decider: { investigatorId: alice },
        options: [{ id: 'takeHorror' }, { id: 'noSymbol' }],
      },
    ]);
  });

  it.each([
    { before: 2, offered: ['loseAnAction', 'noSymbol'] },
    { before: 1, offered: ['takeHorror', 'noSymbol'] },
  ])('offers $offered to alice, who moved there with $before actions', ({ before, offered }) => {
    const table = enteredWith(before);

    expect(table.state.pending[0]?.options.map(({ id }) => id)).toEqual(offered);
  });
});

describe('Apex Strangleweed', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const jungle = instanceId('jungle');
  const strangleweed = instanceId('strangleweed');

  it.each([
    { carrier: 'alice', actions: 2, turnOf: alice },
    { carrier: 'bob', actions: 0, turnOf: undefined },
  ])(
    'leaves alice $actions actions after its attack of opportunity on her resource action when only $carrier has a pocketknife',
    ({ carrier, actions, turnOf }) => {
      const { pocketknife } = FORGOTTEN_AGE_SUPPLIES;
      const table = PlayTable.start(
        newGame()
          .withLocation(jungle, blankLocation('jungle'), { revealed: true })
          .withInvestigator(alice, { locationId: jungle, tokens: { resource: 0 } })
          .withInvestigator(bob, { locationId: jungle })
          .withCampaign(
            logCarrying({
              alice: carrier === 'alice' ? [pocketknife] : [],
              bob: carrier === 'bob' ? [pocketknife] : [],
            }),
          )
          .withCard(
            strangleweed,
            cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.apexStrangleweed),
            engagedWith(alice),
          )
          .withTurnOf(alice),
      );
      table.takeResource(alice);
      table.play(answer(`attackOfOpportunity:${strangleweed}`, 'attack'));

      expect(table.board.investigator(alice)).toMatchObject({ actions, resources: 1 });
      expect(table.state.meta.turn?.investigatorId).toBe(turnOf);
    },
  );
});
