import { describe, expect, it } from 'vitest';
import {
  blankAgenda,
  blankTreachery,
  encounterDeck,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type CardCode,
} from '@arkham/engine';
import { cardIn, deferredCommands } from '@arkham/engine/test/utils';
import {
  FRANK_ELWOODS_ROOM_DECISION,
  JOE_MAZUREWICZS_ROOM_DECISION,
  SECRET_NAME_CODES,
  secretNameCards,
} from './cards';

describe('The Secret Name haunted locations', () => {
  const alice = investigatorId('alice');
  const room = instanceId('room');

  it.each<{ name: string; code: CardCode; resources: number; actions: number }>([
    { name: 'Moldy Halls', code: SECRET_NAME_CODES.moldyHalls, resources: 0, actions: 2 },
    {
      name: 'Witch House Ruins',
      code: SECRET_NAME_CODES.witchHouseRuins,
      resources: 3,
      actions: 1,
    },
  ])(
    'leaves alice $resources resources and $actions actions after she fails to investigate the $name',
    ({ code, resources, actions }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(room, cardIn(secretNameCards, code), { revealed: true })
          .withInvestigator(alice, { locationId: room, tokens: { resource: 3 } })
          .withTurnOf(alice),
      );

      table.investigate(alice, { result: 'fail' });

      expect(table.board.investigator(alice)).toMatchObject({ resources, actions });
    },
  );
});

describe('The Secret Name haunted rooms that discard, ask or move', () => {
  const alice = investigatorId('alice');
  const room = instanceId('room');
  const agenda = instanceId('agenda');
  /** Alice, with the clues `clues`, in the room `code` on her turn, under a blank agenda. */
  const aliceIn = (code: CardCode, clues = 0) =>
    newGame()
      .withLocation(room, cardIn(secretNameCards, code), { revealed: true, clues: 0 })
      .withAgenda(agenda, blankAgenda('agenda', fixed(10)))
      .withInvestigator(alice, { locationId: room, tokens: { clue: clues } })
      .withTurnOf(alice);

  it('discards the top 2 encounter cards when alice fails to investigate Walter Gilman’s Room', () => {
    const table = PlayTable.start(
      aliceIn(SECRET_NAME_CODES.walterGilmansRoom)
        .withCard(instanceId('top'), blankTreachery('top'), encounterDeck)
        .withCard(instanceId('second'), blankTreachery('second'), encounterDeck)
        .withCard(instanceId('third'), blankTreachery('third'), encounterDeck),
    );

    table.investigate(alice, { result: 'fail' });

    expect(
      ['top', 'second', 'third'].map((id) => table.state.cards[instanceId(id)]?.zone.kind),
    ).toEqual(['encounterDiscard', 'encounterDiscard', 'encounterDeck']);
  });

  it('deals alice 1 horror when she fails to investigate Joe Mazurewicz’s Room and picks the horror', () => {
    const table = PlayTable.start(aliceIn(SECRET_NAME_CODES.joeMazurewiczsRoom));
    table.investigate(alice, { result: 'fail' });

    table.answerDecision(
      JOE_MAZUREWICZS_ROOM_DECISION,
      'scenario.theSecretName.joeMazurewiczsRoom.horror',
    );
    table.takeWounds(alice, { horror: 1 });

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('hands the asset discard to the players when alice fails to investigate Joe Mazurewicz’s Room and picks it', () => {
    const table = PlayTable.start(aliceIn(SECRET_NAME_CODES.joeMazurewiczsRoom));
    table.investigate(alice, { result: 'fail' });

    table.answerDecision(
      JOE_MAZUREWICZS_ROOM_DECISION,
      'scenario.theSecretName.joeMazurewiczsRoom.asset',
    );

    expect(table.board.investigator(alice).horror).toBe(0);
    expect(deferredCommands(table.events).map(({ type }) => type)).toEqual(['DiscardAsset']);
  });

  it.each([
    { option: 'clue', roomClues: 1, doom: 0 },
    { option: 'doom', roomClues: 0, doom: 1 },
  ])(
    'puts $roomClues clues on Frank Elwood’s Room and $doom doom on the agenda when alice, holding a clue, fails there and picks $option',
    ({ option, roomClues, doom }) => {
      const table = PlayTable.start(aliceIn(SECRET_NAME_CODES.frankElwoodsRoom, 1));
      table.investigate(alice, { result: 'fail' });

      table.answerDecision(
        FRANK_ELWOODS_ROOM_DECISION,
        `scenario.theSecretName.frankElwoodsRoom.${option}`,
      );

      expect(table.board.location(room).clues).toBe(roomClues);
      expect(table.state.cards[agenda]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  it('places 1 doom on the agenda without asking when alice, holding no clue, fails to investigate Frank Elwood’s Room', () => {
    const table = PlayTable.start(aliceIn(SECRET_NAME_CODES.frankElwoodsRoom));

    table.investigate(alice, { result: 'fail' });

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[agenda]?.tokens.doom).toBe(1);
  });

  it('leaves the agenda current with 1 doom of its threshold 1 after Frank Elwood’s Room places it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(room, cardIn(secretNameCards, SECRET_NAME_CODES.frankElwoodsRoom), {
          revealed: true,
        })
        .withAgenda(agenda, blankAgenda('agenda', fixed(1)))
        .withInvestigator(alice, { locationId: room })
        .withTurnOf(alice),
    );

    table.investigate(alice, { result: 'fail' });

    expect(table.state.cards[agenda]).toMatchObject({
      zone: { kind: 'agendaDeck' },
      tokens: { doom: 1 },
    });
    expect(table.state.pending).toEqual([]);
  });

  it('moves alice to Keziah’s Room when she fails to investigate Salem Gaol', () => {
    const keziahsRoom = instanceId('keziahs_room');
    const table = PlayTable.start(
      aliceIn(SECRET_NAME_CODES.salemGaol).withLocation(
        keziahsRoom,
        cardIn(secretNameCards, SECRET_NAME_CODES.keziahsRoom),
        { revealed: true },
      ),
    );

    table.investigate(alice, { result: 'fail' });

    expect(table.board.investigator(alice).at).toBe("Keziah's Room");
  });
});
