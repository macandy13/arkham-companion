import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  byName,
  encounterDeck,
  encounterDiscard,
  engagedWith,
  explorationDeck,
  explore,
  instanceId,
  investigatorId,
  newGame,
  placeTokens,
  PlayTable,
  scenarioDeck,
  victoryDisplay,
  type Zone,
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
  PITFALL_DECISION,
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

describe('Pitfall', () => {
  const alice = investigatorId('alice');
  const jungle = instanceId('jungle');
  const pitfall = instanceId('pitfall');
  const pitfallKey = 'scenario.heartOfTheEldersPartOne.pitfall';
  const exploration = scenarioDeck(explorationDeck);
  const agility3 = [{ skillTest: { skill: 'agility', difficulty: 3 } }];

  /** Alice in the jungle, Pitfall on top of `deck`, with a spare card under it in each deck. */
  const pitfallOnTopOf = (deck: Zone) =>
    PlayTable.start(
      newGame()
        .withLocation(jungle, blankLocation('jungle'), { revealed: true })
        .withInvestigator(alice, { locationId: jungle })
        .withScenarioDecks([explorationDeck])
        .withCard(pitfall, cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.pitfall), deck)
        .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck)
        .withCard(instanceId('other_spare'), blankTreachery('other_spare'), exploration),
    );

  it('deals alice, who jumps and fails by 2, 2 damage and is discarded', () => {
    const table = pitfallOnTopOf(encounterDeck);

    table.drawEncounterCard(alice);
    table.resolveRevelation(pitfall);
    table.answerDecision(PITFALL_DECISION, `${pitfallKey}.jump`);
    expect(table.state.pending).toMatchObject(agility3);
    table.resolveTest({ failedBy: 2 });
    table.takeWounds(alice);

    expect(table.board.investigator(alice)).toMatchObject({ damage: 2, horror: 0 });
    expect(table.state.cards[pitfall]?.zone).toEqual(encounterDiscard);
  });

  it('is shuffled into the exploration deck without a test when alice picks that', () => {
    const table = pitfallOnTopOf(encounterDeck);

    table.drawEncounterCard(alice);
    table.resolveRevelation(pitfall);
    table.answerDecision(PITFALL_DECISION, `${pitfallKey}.shuffle`);

    expect(table.state.cards[pitfall]?.zone).toEqual(exploration);
    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: exploration }),
    );
    expect(table.state.pending).toEqual([]);
  });

  it('has alice test without a choice when her exploration drew it', () => {
    const table = pitfallOnTopOf(exploration);

    table.play(explore(alice, explorationDeck));
    table.resolveRevelation(pitfall);

    expect(table.state.pending).toMatchObject(agility3);
  });
});

describe('Basilisk', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const mouth = instanceId('mouth');
  const jungle = instanceId('jungle');
  const firstBasilisk = instanceId('first_basilisk');
  const secondBasilisk = instanceId('second_basilisk');
  const rat = instanceId('rat');
  const basiliskCard = cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.basilisk);

  /** Alice, the lead, and bob in the jungle, no way from there to the Mouth, where the first Basilisk and a rat are. */
  const basiliskAtTheMouth = newGame()
    .withLocation(mouth, cardIn(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.mouthOfKnYan), {
      revealed: true,
    })
    .withLocation(jungle, blankLocation('jungle'), { revealed: true })
    .withInvestigator(alice, { locationId: jungle })
    .withInvestigator(bob, { locationId: jungle })
    .withCard(firstBasilisk, basiliskCard, atLocation(mouth))
    .withCard(rat, blankEnemy('rat'), atLocation(mouth))
    .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck)
    .withCard(instanceId('other_spare'), blankTreachery('other_spare'), encounterDeck)
    .withCard(instanceId('last_spare'), blankTreachery('last_spare'), encounterDeck);
  const aPillarToken = placeTokens(mouth, 'resource', 1);

  it.each<{ where: string; zone: Zone }>([
    { where: 'the discard pile', zone: encounterDiscard },
    { where: 'the victory display', zone: victoryDisplay },
  ])(
    'is shuffled into the encounter deck as a pillar token is placed, not the one in $where',
    ({ zone }) => {
      const table = PlayTable.start(
        basiliskAtTheMouth.withCard(secondBasilisk, basiliskCard, zone),
      );

      table.play(aPillarToken);

      expect(table.state.cards[firstBasilisk]?.zone).toEqual(encounterDeck);
      expect(table.state.cards[secondBasilisk]?.zone).toEqual(zone);
      expect(table.state.cards[rat]?.zone).toEqual(atLocation(mouth));
      expect(table.events).toContainEqual(
        expect.objectContaining({ type: 'DeckShuffled', zone: encounterDeck }),
      );
    },
  );

  it('stays in play when a pillar token is placed on the jungle', () => {
    const table = PlayTable.start(basiliskAtTheMouth);

    table.play(placeTokens(jungle, 'resource', 1));

    expect(table.state.cards[firstBasilisk]?.zone).toEqual(atLocation(mouth));
  });

  it('has the lead pick between two, one engaged with bob, once per round for both together', () => {
    const table = PlayTable.start(
      basiliskAtTheMouth.withCard(secondBasilisk, basiliskCard, engagedWith(bob)),
    );

    table.nextPhase();
    table.play(aPillarToken);
    expect(table.state.pending).toMatchObject([{ decider: { kind: 'lead' } }]);
    table.answerOnly('Basilisk (jungle)');
    for (const investigator of [alice, bob]) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }
    table.nextPhase();
    expect(table.state.meta).toMatchObject({ round: 1, phase: 'enemy' });
    table.play(aPillarToken);

    expect(table.state.cards[secondBasilisk]?.zone).toEqual(encounterDeck);
    expect(table.state.cards[firstBasilisk]?.zone).toEqual(atLocation(mouth));
    expect(table.state.pending).toEqual([]);
  });

  it('is shuffled in by a pillar token again in the next round', () => {
    const table = PlayTable.start(
      basiliskAtTheMouth.withCard(secondBasilisk, basiliskCard, atLocation(mouth)),
    );
    const { round } = table.state.meta;

    table.play(aPillarToken);
    table.answerOnly("Basilisk (Mouth of K'n-yan) 1");
    while (table.state.meta.round === round) table.nextPhase();
    table.play(aPillarToken);

    expect(table.state.cards[secondBasilisk]?.zone).toEqual(encounterDeck);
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
